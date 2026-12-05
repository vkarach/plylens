"""Mean per-move accuracy by rating band from a lichess .pgn.zst dump (games with %eval)."""
import io
import math
import re
import statistics
import sys
from collections import defaultdict

import zstandard

EVAL = re.compile(r"\[%eval (#?-?\d+(?:\.\d+)?)\]")
TAG = re.compile(r'\[(\w+) "([^"]*)"\]')
BAND = 100
LO, HI = 400, 2700
MIN_PLIES = 20


def win(token):
    if token.startswith("#"):
        return 100.0 if int(token[1:]) > 0 else 0.0
    cp = max(-1000.0, min(1000.0, float(token) * 100))
    return 50 + 50 * (2 / (1 + math.exp(-0.00368208 * cp)) - 1)


def move_accuracy(before, after):
    if after >= before:
        return 100.0
    return max(0.0, min(100.0, 103.1668 * math.exp(-0.04354 * (before - after)) - 3.1669 + 1))


def estimated_seconds(tc):
    if "+" not in tc:
        return 0
    base, inc = tc.split("+")
    return int(base) + 40 * int(inc)


def games(stream):
    headers, movetext = {}, None
    for line in stream:
        if line.startswith("[Event "):
            headers = {}
            movetext = None
        if line.startswith("["):
            m = TAG.match(line)
            if m:
                headers[m.group(1)] = m.group(2)
        elif line.startswith("1.") and "%eval" in line:
            yield headers, line


def sides(headers, movetext):
    if headers.get("Termination") != "Normal":
        return
    if estimated_seconds(headers.get("TimeControl", "")) < 180:
        return
    try:
        elo = (int(headers["WhiteElo"]), int(headers["BlackElo"]))
    except (KeyError, ValueError):
        return
    evals = EVAL.findall(movetext)
    if len(evals) < MIN_PLIES:
        return
    wins = [win(e) for e in evals]
    wins.insert(0, win("0.2"))
    acc = ([], [])
    for i in range(len(wins) - 1):
        before, after = (wins[i], wins[i + 1]) if i % 2 == 0 else (100 - wins[i], 100 - wins[i + 1])
        acc[i % 2].append(move_accuracy(before, after))
    for s in (0, 1):
        xs = acc[s]
        if len(xs) >= MIN_PLIES // 2:
            mean = sum(xs) / len(xs)
            harm = len(xs) / sum(1 / max(1.0, x) for x in xs)
            yield elo[s], {"mean": mean, "harm": harm, "loss": 100 - mean, "bad": sum(x < 60 for x in xs) / len(xs) * 100}


EDGES = (20, 40, 60, 80, 90, 97, 99.999)


def bin_of(x):
    for i, edge in enumerate(EDGES):
        if x < edge:
            return i
    return len(EDGES)


def move_bins(movetext):
    evals = EVAL.findall(movetext)
    wins = [win("0.2")] + [win(e) for e in evals]
    out = ([0] * (len(EDGES) + 1), [0] * (len(EDGES) + 1))
    for i in range(len(wins) - 1):
        before, after = (wins[i], wins[i + 1]) if i % 2 == 0 else (100 - wins[i], 100 - wins[i + 1])
        out[i % 2][bin_of(move_accuracy(before, after))] += 1
    return out


def dump_bins(path, hist_out, test_out):
    hist = defaultdict(lambda: [0] * (len(EDGES) + 1))
    test = open(test_out, "w")
    reader = zstandard.ZstdDecompressor().stream_reader(open(path, "rb"))
    text = io.TextIOWrapper(reader, encoding="utf-8", errors="replace")
    seen = 0
    try:
        for headers, movetext in games(text):
            if headers.get("Termination") != "Normal" or estimated_seconds(headers.get("TimeControl", "")) < 180:
                continue
            try:
                elo = (int(headers["WhiteElo"]), int(headers["BlackElo"]))
            except (KeyError, ValueError):
                continue
            counts = move_bins(movetext)
            if sum(counts[0]) + sum(counts[1]) < MIN_PLIES:
                continue
            seen += 1
            for s in (0, 1):
                if not LO <= elo[s] < HI or sum(counts[s]) < MIN_PLIES // 2:
                    continue
                if seen % 2 == 0:
                    h = hist[elo[s] // BAND * BAND]
                    for i, c in enumerate(counts[s]):
                        h[i] += c
                else:
                    test.write(f"{elo[s]}," + ",".join(map(str, counts[s])) + chr(10))
            if seen % 20000 == 0:
                print(f"games: {seen}", file=sys.stderr)
    except zstandard.ZstdError:
        pass
    with open(hist_out, "w") as f:
        f.write("band," + ",".join(f"b{i}" for i in range(len(EDGES) + 1)) + chr(10))
        for band in sorted(hist):
            f.write(f"{band}," + ",".join(map(str, hist[band])) + chr(10))


def main(path, raw=None):
    if raw == "--bins":
        return dump_bins(path, sys.argv[3], sys.argv[4])
    buckets = defaultdict(lambda: defaultdict(list))
    seen = 0
    rows = open(raw, 'w') if raw else None
    reader = zstandard.ZstdDecompressor().stream_reader(open(path, "rb"))
    text = io.TextIOWrapper(reader, encoding="utf-8", errors="replace")
    try:
        for headers, movetext in games(text):
            seen += 1
            for elo, acc in sides(headers, movetext):
                if LO <= elo < HI:
                    if rows:
                        rows.write(f"{elo},{acc['mean']:.3f},{acc['harm']:.3f},{acc['bad']:.3f}" + chr(10))
                    for k, v in acc.items():
                        buckets[elo // BAND * BAND][k].append(v)
            if seen % 20000 == 0:
                print(f"games with evals: {seen}", file=sys.stderr)
    except zstandard.ZstdError:
        pass
    print("metric,band,n,mean,median,stdev")
    for metric in ("mean", "harm", "loss", "bad"):
        for band in sorted(buckets):
            xs = buckets[band][metric]
            print(f"{metric},{band},{len(xs)},{statistics.mean(xs):.2f},{statistics.median(xs):.2f},{statistics.pstdev(xs):.2f}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
