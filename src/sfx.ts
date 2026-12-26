// All sounds are made here, from noise and tones. Nothing plays before the first tap.
let ac: AudioContext | null = null, out: GainNode, noise: AudioBuffer, motor: GainNode | null = null
const KEY = 'dumb.sound'; let on = true; try { on = localStorage.getItem(KEY) !== 'off' } catch { /* private mode */ }
/** Slow motion makes everything deeper. */
let rate = 1
export const setRate = (r: number) => { rate = 0.45 + 0.55 * Math.min(1, r) }
export const soundOn = () => on
export function setSound(v: boolean) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off') } catch { /* private mode */ } level() }
let quiet = false; const level = () => { if (ac) out.gain.value = on && !quiet ? 0.55 : 0 }
/** Silent while another window plays the sound. */
export function hush(v: boolean) { if (v !== quiet) { quiet = v; level() } }
export const running = () => ac?.state === 'running'
export function wake() {
  if (!ac) {
    ac = new AudioContext(); const c = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = on ? 0.55 : 0; out.connect(c).connect(ac.destination)
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    // The rollers grumble under everything.
    const b = ac.createBufferSource(), f = ac.createBiquadFilter(), l = ac.createOscillator(), lg = ac.createGain(); motor = ac.createGain(); motor.gain.value = 0.05; b.buffer = noise; b.loop = true; b.playbackRate.value = 0.3; f.type = 'lowpass'; f.frequency.value = 160; l.frequency.value = 9; l.type = 'sawtooth'; lg.gain.value = 50; l.connect(lg).connect(f.frequency); b.connect(f).connect(motor).connect(out); b.start(); l.start()
  }
  if (ac.state === 'suspended') void ac.resume()
}
function tone(f: number, to: number, t: number, v: number, type: OscillatorType = 'triangle', at = 0) {
  if (!ac || !on) return
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + at; t /= rate; f *= rate; to *= rate
  o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + t); g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v, s + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, s + t); o.connect(g).connect(out); o.start(s); o.stop(s + t + 0.02)
}
function hiss(f: number, q: number, t: number, v: number, type: BiquadFilterType = 'bandpass', to = f, at = 0) {
  if (!ac || !on) return
  const b = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(), s = ac.currentTime + at; t /= rate; f *= rate; to *= rate
  b.buffer = noise; b.loop = true; k.type = type; k.Q.value = q; k.frequency.setValueAtTime(f, s); k.frequency.exponentialRampToValueAtTime(Math.max(30, to), s + t); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(0.0001, s + t); b.connect(k).connect(g).connect(out); b.start(s, Math.random()); b.stop(s + t)
}
const last: Record<string, number> = {}
const soon = (k: string, ms: number) => { const n = performance.now(); if (n - (last[k] ?? -1e9) < ms) return true; last[k] = n; return false }
const wet = (v: number, at = 0) => { for (let i = 0; i < 4; i++) hiss(500 + Math.random() * 1100, 3.5, 0.05 + Math.random() * 0.07, v * (0.5 + Math.random() * 0.5), 'bandpass', 180, at + i * 0.028) }
export const sfx = {
  whoosh: (heavy: number) => { if (!soon('wh', 90)) hiss(1300 - heavy * 130, 1.3, 0.2 + heavy * 0.025, 0.1 + heavy * 0.012, 'bandpass', 380) },
  thud: (p: number) => { if (soon('th', 40)) return; const v = Math.min(0.8, 0.25 + p * 0.022); tone(170, 42, 0.17, v, 'sine'); hiss(700, 0.8, 0.09, v * 0.7, 'lowpass', 150); wet(v * 0.3) },
  slice: (p: number) => { if (soon('sl', 40)) return; hiss(5600, 2.2, 0.11, 0.18 + p * 0.008, 'bandpass', 1500); wet(0.34); tone(120, 50, 0.1, 0.3, 'sine') },
  cut: () => { wet(0.6); hiss(2600, 6, 0.05, 0.5); tone(700, 160, 0.06, 0.24, 'square'); hiss(900, 1, 0.5, 0.22, 'bandpass', 2400, 0.05) },
  pop: () => { tone(320, 40, 0.16, 0.8, 'sine'); wet(0.8); wet(0.5, 0.09); hiss(3000, 0.6, 0.2, 0.4, 'lowpass', 300) },
  chew: () => { if (soon('ch', 110)) return; for (let i = 0; i < 6; i++) { hiss(300 + Math.random() * 1500, 4, 0.06, 0.45, 'bandpass', 160, i * 0.045); tone(90 + Math.random() * 60, 45, 0.05, 0.3, 'sawtooth', i * 0.045) } },
  clash: (v: number) => { if (soon('cl', 60)) return; const f = 1700 + Math.random() * 1500; tone(f, f * 0.95, 0.3, 0.16); tone(f * 1.51, f * 1.4, 0.2, 0.1); tone(f * 2.76, f * 2.5, 0.12, 0.08); hiss(4200, 1.5, 0.05, Math.min(0.4, v * 0.02)) },
  boom: () => { if (soon('bo', 60)) return; tone(130, 26, 0.6, 0.9, 'sine'); hiss(1200, 0.5, 0.7, 0.7, 'lowpass', 70) },
  honk: () => { if (soon('ho', 90)) return; for (const f of [311, 392, 466]) tone(f, f * 0.93, 0.3, 0.16, 'sawtooth') },
  zap: () => { if (soon('za', 90)) return; for (let i = 0; i < 5; i++) { tone(1900 * Math.random() + 300, 180, 0.05, 0.16, 'sawtooth', i * 0.04); hiss(5000, 2, 0.03, 0.2, 'highpass', 4000, i * 0.04) } },
  fire: () => { if (!soon('fi', 200)) hiss(500, 0.6, 0.5, 0.4, 'bandpass', 1400) }, ice: () => { if (soon('ic', 90)) return; for (let i = 0; i < 5; i++) tone(2400 + Math.random() * 2600, 2000, 0.14, 0.07, 'sine', i * 0.025) },
  boing: () => { if (!soon('bg', 90)) { tone(140, 560, 0.16, 0.35, 'triangle'); tone(560, 200, 0.24, 0.2, 'triangle', 0.15) } }, buzz: () => { if (!soon('bz', 240)) tone(190 + Math.random() * 60, 230, 0.28, 0.09, 'sawtooth') }, splat: () => { if (!soon('sp', 90)) wet(0.5) },
  shot: () => { if (soon('sh', 50)) return; tone(240, 60, 0.12, 0.4, 'square'); hiss(1800, 0.7, 0.12, 0.4, 'lowpass', 300) }, slam: (v: number) => { if (!soon('sm', 110)) { tone(95, 38, 0.15, Math.min(0.5, v * 0.06), 'sine'); hiss(300, 0.8, 0.08, 0.2, 'lowpass', 100) } },
  // Robots complain in beeps.
  scream: () => { if (soon('sc', 300)) return; const f = 420 + Math.random() * 300; for (let i = 0; i < 6; i++) { const n = f * (1.7 - i * 0.2) * (0.85 + Math.random() * 0.35); tone(n, n * 0.8, 0.07, 0.08, 'square', i * 0.06) } tone(f * 0.7, f * 0.25, 0.4, 0.08, 'sawtooth', 0.34) },
  clank: () => { if (soon('ck', 60)) return; const f = 620 + Math.random() * 500; tone(f, f * 0.93, 0.22, 0.16); tone(f * 1.83, f * 1.7, 0.12, 0.1); hiss(2600, 2, 0.04, 0.25) },
  block: (broke: boolean) => { if (soon('bk', 50)) return; tone(330, 310, 0.5, 0.3); tone(330 * 2.3, 700, 0.3, 0.14); hiss(3200, 1, 0.07, 0.4); if (broke) { hiss(1800, 0.6, 0.35, 0.6, 'lowpass', 200); tone(200, 50, 0.3, 0.5, 'square') } },
  charge: () => { if (soon('cg', 90)) return; tone(180, 1100, 0.45, 0.12, 'sawtooth'); tone(270, 1660, 0.45, 0.08, 'sine'); hiss(500, 3, 0.45, 0.14, 'bandpass', 4000) },
  magic: (k: string) => { if (soon('mg', 60)) return; const l = k === 'pull' ? [220, 165, 110, 82] : k === 'heal' ? [523, 659, 784, 1046] : [880, 1174, 1568, 1760]; l.forEach((f, i) => tone(f, f * (k === 'pull' ? 0.5 : 1.04), k === 'pull' ? 0.7 : 0.3, 0.12, 'triangle', i * 0.05)); hiss(k === 'pull' ? 300 : 3000, 2, 0.5, 0.2, 'bandpass', k === 'pull' ? 60 : 900) },
  heal: () => { if (!soon('hl', 400)) [659, 988].forEach((f, i) => tone(f, f, 0.25, 0.08, 'sine', i * 0.08)) },
  beam: () => { if (soon('bm', 90)) return; const f = 150 + Math.random() * 20; tone(f, f, 0.14, 0.16, 'sawtooth'); tone(f * 6, f * 6.3, 0.14, 0.05, 'square'); hiss(3400, 3, 0.13, 0.12) },
  bite: () => { if (soon('bi', 60)) return; hiss(2600, 3, 0.05, 0.4); hiss(1600, 3, 0.05, 0.35, 'bandpass', 500, 0.07) }, squeak: () => { if (!soon('sq', 160)) { tone(900, 1700, 0.08, 0.14, 'square'); tone(1700, 700, 0.12, 0.1, 'square', 0.08) } },
  crackle: () => { if (!soon('cr', 200)) for (let i = 0; i < 4; i++) hiss(5200, 3, 0.02, 0.14, 'highpass', 4000, i * 0.03) },
  vacuum: () => { if (!soon('vc', 180)) { const f = 210 + Math.random() * 14; tone(f, f, 0.24, 0.045, 'sawtooth'); hiss(2400, 1.5, 0.24, 0.035) } },
  card: () => { tone(196, 392, 0.12, 0.2, 'square'); tone(98, 98, 0.5, 0.3, 'sawtooth', 0.1); hiss(1800, 1, 0.2, 0.2) },
  tick: () => tone(900, 700, 0.05, 0.12, 'square'), show: () => { tone(98, 98, 0.5, 0.35, 'sawtooth'); tone(147, 147, 0.5, 0.2, 'sawtooth'); hiss(400, 0.7, 0.35, 0.35, 'lowpass', 80) }, fight: () => { for (const f of [523, 659]) tone(f, f, 0.7, 0.18, 'square'); hiss(6000, 1, 0.4, 0.1, 'highpass') },
  win: () => [392, 392, 392, 523].forEach((f, i) => { tone(f, f, i === 3 ? 0.6 : 0.12, 0.2, 'square', i * 0.13); tone(f / 2, f / 2, i === 3 ? 0.6 : 0.12, 0.16, 'sawtooth', i * 0.13) }),
  slow: () => tone(210, 38, 1.1, 0.4, 'sine'),
}
export const setMotor = (k: number) => { if (motor && ac) motor.gain.setTargetAtTime(k, ac.currentTime, 0.2) }
