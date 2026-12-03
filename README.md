# ChessAnalyzer

Client-only chess game review and analysis board. Stockfish runs in the browser; no backend.

## Develop

```sh
npm install
npm run dev
npm test
```

The dev and preview servers send COOP/COEP headers so the threaded Stockfish builds can use SharedArrayBuffer.

## License

GPL-3.0-or-later. Third-party assets and their licenses are listed in [ASSETS.md](ASSETS.md).
