// What a weapon is, and how anything the AI answers is turned into one that works. Runs on the server only, so every screen gets the same numbers.
export const SHAPES = ['box', 'ball', 'cyl', 'cone', 'ring', 'tube', 'blade', 'capsule', 'spring', 'star', 'gear', 'spikes', 'eyes', 'teeth', 'wing'] as const
export const MATS = ['metal', 'wood', 'plastic', 'rubber', 'glass', 'stone', 'flesh', 'glow', 'fur', 'gold'] as const
export const STYLES = ['swing', 'smash', 'stab', 'spin', 'shoot'] as const
export const EFFECTS = ['none', 'fire', 'ice', 'electric', 'explode', 'poison', 'swarm', 'goo', 'loud', 'bounce'] as const
export type Shape = (typeof SHAPES)[number]; export type Mat = (typeof MATS)[number]; export type Style = (typeof STYLES)[number]; export type Effect = (typeof EFFECTS)[number]
export type V3 = [number, number, number]
export interface Part { s: Shape; size: V3; at: V3; q: [number, number, number, number]; c: string; m: Mat }
export interface Weapon {
  name: string; line: string; kill: string; parts: Part[]; style: Style; effect: Effect
  /** Kilos, 0 to 1 sharpness, damage of a clean hit, seconds per attack, how far the tip is from the hand. */
  mass: number; sharp: number; dmg: number; time: number; reach: number
  /** 1 to 10: how good the AI thinks the idea is. A better idea hits a little harder. */
  idea: number
  ammo: { s: Shape; c: string; m: Mat; r: number; n: number } | null
  swarm: string
}
type Raw = Record<string, unknown>
const num = (v: unknown, lo: number, hi: number, d: number) => { const n = typeof v === 'number' ? v : parseFloat(String(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => { const s = String(v ?? '').toLowerCase().trim() as T; return list.includes(s) ? s : d }
const color = (v: unknown, d = '#9a9a9a') => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : d)
const text = (v: unknown, n: number, d: string) => { const s = String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim(); return s ? (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s) : d }
const v3 = (v: unknown, lo: number, hi: number, d: number): V3 => { const a = Array.isArray(v) ? v : []; return [num(a[0], lo, hi, d), num(a[1], lo, hi, d), num(a[2], lo, hi, d)] }
const r4 = (n: number) => Math.round(n * 1e4) / 1e4
function quat(deg: V3): Part['q'] {
  const [x, y, z] = deg.map((d) => (d * Math.PI) / 360), c1 = Math.cos(x), c2 = Math.cos(y), c3 = Math.cos(z), s1 = Math.sin(x), s2 = Math.sin(y), s3 = Math.sin(z)
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3]
}
/** Half sizes of the upright box around a turned part. */
function half(p: Part): V3 {
  const [x, y, z, w] = p.q, [a, b, c] = p.size.map((n) => n / 2)
  const f = (i: number, j: number, k: number) => Math.abs(i) * a + Math.abs(j) * b + Math.abs(k) * c
  return [f(1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)), f(2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)), f(2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y))]
}
const MAX_PARTS = 16

export function clean(raw: unknown, typed: string): Weapon {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Raw
  const list = (Array.isArray(o.parts) ? o.parts : []).slice(0, MAX_PARTS) as Raw[]
  let parts: Part[] = list.filter((p) => p && typeof p === 'object').map((p) => {
    const s = pick(p.shape, SHAPES, 'box'), size = v3(p.size, 0.02, 1.8, 0.1)
    // Round things need some body to be seen; flat things may stay flat.
    if (s === 'ball' || s === 'spikes' || s === 'eyes') { const m = Math.max(...size); size.forEach((n, i) => { size[i] = Math.max(n, m * 0.45) }) }
    return { s, size, at: v3(p.at, -1.5, 2, 0), q: quat(v3(p.rot, -360, 360, 0)), c: color(p.color), m: pick(p.mat, MATS, 'plastic') }
  })
  if (!parts.length) parts = [{ s: 'cyl', size: [0.06, 0.8, 0.06], at: [0, 0.3, 0], q: [0, 0, 0, 1], c: '#8a5a33', m: 'wood' }, { s: 'ball', size: [0.3, 0.3, 0.3], at: [0, 0.8, 0], q: [0, 0, 0, 1], c: '#c23b3b', m: 'rubber' }]
  // Nothing floats: a part with a gap to all the others is pulled in until it touches the nearest one.
  const done: Part[] = [parts[0]]
  for (const p of parts.slice(1)) {
    const h = half(p); let best: V3 | null = null, far = Infinity
    for (const d of done) {
      const k = half(d), gap = [0, 1, 2].map((i) => { const g = p.at[i] - d.at[i], over = Math.abs(g) - (h[i] + k[i]) * 0.86; return over > 0 ? over * Math.sign(g) : 0 }) as V3, l = Math.hypot(...gap)
      if (l < far) { far = l; best = gap }
    }
    if (best && far > 0.005) p.at = [p.at[0] - best[0], p.at[1] - best[1], p.at[2] - best[2]]
    done.push(p)
  }
  // Same size range for everyone, with the hand near the bottom.
  const box = () => { const lo: V3 = [9, 9, 9], hi: V3 = [-9, -9, -9]; for (const p of parts) { const h = half(p); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.at[i] - h[i]); hi[i] = Math.max(hi[i], p.at[i] + h[i]) } } return { lo, hi } }
  let b = box()
  // Flat, wide things (a pizza, a door mat) go on a stick, or there would be nothing to swing.
  if (b.hi[1] - b.lo[1] < 0.5 * Math.max(b.hi[0] - b.lo[0], b.hi[2] - b.lo[2])) { const l = Math.max(0.6, (b.hi[0] - b.lo[0]) * 0.9); parts.unshift({ s: 'cyl', size: [0.06, l, 0.06], at: [(b.lo[0] + b.hi[0]) / 2, b.lo[1] - l / 2 + 0.03, (b.lo[2] + b.hi[2]) / 2], q: [0, 0, 0, 1], c: '#8a5a33', m: 'wood' }); parts = parts.slice(0, MAX_PARTS); b = box() }
  const cx = parts[0].at[0], cz = parts[0].at[2]; if (parts[0].s === 'cyl') for (const p of parts) { p.at[0] -= cx; p.at[2] -= cz } b = box()
  const tall = b.hi[1] - b.lo[1], wide = Math.max(b.hi[0] - b.lo[0], b.hi[2] - b.lo[2])
  const style = pick(o.style, STYLES, 'swing')
  let k = Math.min(1.75, Math.max(style === 'shoot' ? 0.7 : 1, tall)) / tall; if (wide * k > 0.8) k = Math.max(0.8 / wide, 0.7 / tall)
  // Still too wide: squeeze it sideways, so the fighter behind it can be seen.
  const thin = Math.min(1, 0.95 / (wide * k)); if (thin < 1) for (const p of parts) { p.at[0] *= thin; p.at[2] *= thin; p.size = p.size.map((n) => n * thin) as V3 }
  for (const p of parts) { p.at = p.at.map((n) => n * k) as V3; p.size = p.size.map((n) => Math.max(0.018, n * k)) as V3 }
  b = box(); const down = b.lo[1] + Math.min(0.16, (b.hi[1] - b.lo[1]) * 0.16)
  for (const p of parts) p.at[1] -= down
  b = box(); const reach = b.hi[1]
  for (const p of parts) { p.at = p.at.map(r4) as V3; p.size = p.size.map(r4) as V3; p.q = p.q.map(r4) as Part['q'] }

  const weight = num(o.weight, 1, 10, 4), sharp = num(o.sharp, 0, 10, 3) / 10, idea = Math.round(num(o.idea, 1, 10, 5)), effect = pick(o.effect, EFFECTS, 'none')
  const time = 0.62 + weight * 0.065 + (style === 'spin' ? 0.55 : style === 'smash' ? 0.12 : 0), a = (o.ammo && typeof o.ammo === 'object' ? o.ammo : {}) as Raw, n = Math.round(num(a.count, 1, 6, 1))
  // Damage per second comes out about the same for every weapon. Long reach, extra effects and hitting from afar cost some of it.
  const per = { swing: 1.12, smash: 1.12, stab: 1.3, spin: 0.52, shoot: 0.66 }[style] * (effect === 'none' ? 1.15 : 0.92) * (1.12 - 0.1 * reach) * (0.88 + idea * 0.024)
  return {
    name: text(o.name, 34, text(typed, 34, 'Mystery stick')), line: text(o.line, 110, 'No further questions.'), kill: text(o.kill, 44, 'beaten to death').replace(/[.!]+$/, '').replace(/^(was|were|got) /i, ''), parts, style, effect,
    mass: r4(1 + weight * 0.42), sharp, dmg: r4(7.4 * per * time), time: r4(time), reach: r4(reach), idea,
    ammo: style === 'shoot' ? { s: pick(a.shape, SHAPES, 'ball'), c: color(a.color, parts[parts.length - 1].c), m: pick(a.mat, MATS, 'metal'), r: r4(num(a.size, 0.06, 0.4, 0.14) / 2), n } : null,
    swarm: color(o.swarm, '#e8b21a'),
  }
}
