export type SoundKind = 'move' | 'capture' | 'check' | 'castle' | 'promote' | 'gameEnd' | 'badge';

const KINDS: SoundKind[] = ['move', 'capture', 'check', 'castle', 'promote', 'gameEnd', 'badge'];

export function soundFor(san: string, isGameEnd: boolean): SoundKind {
  if (isGameEnd || san.includes('#')) return 'gameEnd';
  if (san.includes('+')) return 'check';
  if (san.includes('=')) return 'promote';
  if (san.startsWith('O-O')) return 'castle';
  if (san.includes('x')) return 'capture';
  return 'move';
}

let context: AudioContext | undefined;
let master: GainNode | undefined;
let volume = 0.7;
const buffers = new Map<SoundKind, Promise<AudioBuffer | undefined>>();

function audio(): { ctx: AudioContext; out: GainNode } {
  if (!context || !master) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = volume;
    // overlapping sounds on rapid moves must not clip
    const limiter = new DynamicsCompressorNode(context, { threshold: -6, knee: 0, ratio: 20, attack: 0.002, release: 0.1 });
    master.connect(limiter).connect(context.destination);
  }
  return { ctx: context, out: master };
}

function load(kind: SoundKind): Promise<AudioBuffer | undefined> {
  let pending = buffers.get(kind);
  if (!pending) {
    const { ctx } = audio();
    pending = fetch(`${import.meta.env.BASE_URL}sounds/${kind}.ogg`)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`${kind}.ogg: HTTP ${res.status}`))))
      .then((data) => ctx.decodeAudioData(data))
      .catch((error: unknown) => {
        console.warn('sound unavailable', error);
        return undefined;
      });
    buffers.set(kind, pending);
  }
  return pending;
}

export function preloadSounds(): void {
  for (const kind of KINDS) void load(kind);
}

export function setVolume(v: number): void {
  volume = Math.min(1, Math.max(0, v));
  if (master && context) master.gain.setValueAtTime(volume, context.currentTime);
}

export function spacer(gapMs: number): (nowMs: number) => boolean {
  let last = -Infinity;
  return (nowMs) => {
    if (nowMs - last < gapMs) return false;
    last = nowMs;
    return true;
  };
}

// scrubbing the graph fires a move per frame; one sound per gap, the previous one fades out
const moveGate = spacer(120);
const FADE = 0.03;
let voice: GainNode | undefined;

export function playSound(kind: SoundKind): void {
  if (volume === 0) return;
  if (kind !== 'badge' && !moveGate(performance.now())) return;
  const { ctx, out } = audio();
  if (ctx.state === 'suspended') void ctx.resume();
  void load(kind).then((buffer) => {
    if (!buffer) return;
    if (voice) {
      voice.gain.setValueAtTime(voice.gain.value, ctx.currentTime);
      voice.gain.linearRampToValueAtTime(0, ctx.currentTime + FADE);
    }
    const gain = ctx.createGain();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gain).connect(out);
    source.start();
    if (kind !== 'badge') voice = gain;
  });
}
