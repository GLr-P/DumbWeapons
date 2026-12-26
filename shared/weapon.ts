// What a loadout is (weapon, second hand, armor, pet, spell), and how anything the AI answers is turned into one that works. Runs on the server only, so every screen gets the same numbers.
export const SHAPES = ['box', 'ball', 'cyl', 'cone', 'ring', 'tube', 'blade', 'capsule', 'spring', 'star', 'gear', 'spikes', 'eyes', 'teeth', 'wing', 'crystal', 'skull', 'bone', 'chain', 'flame', 'hook', 'bowl', 'horn'] as const
export const MATS = ['metal', 'wood', 'plastic', 'rubber', 'glass', 'stone', 'flesh', 'glow', 'fur', 'gold'] as const
export const STYLES = ['swing', 'smash', 'stab', 'spin', 'shoot', 'beam'] as const
export const EFFECTS = ['none', 'fire', 'ice', 'electric', 'explode', 'poison', 'swarm', 'goo', 'loud', 'bounce', 'drain'] as const
export const SPELLS = ['bolt', 'rain', 'nova', 'strike', 'pull', 'heal'] as const
export const MOVES = ['walk', 'hop', 'fly'] as const
export const PIECES = ['head', 'chest', 'shoulders', 'arms', 'legs'] as const
export type Shape = (typeof SHAPES)[number]; export type Mat = (typeof MATS)[number]; export type Style = (typeof STYLES)[number]; export type Effect = (typeof EFFECTS)[number]
export type V3 = [number, number, number]
export interface Part { s: Shape; size: V3; at: V3; q: [number, number, number, number]; c: string; m: Mat }
export interface Ammo { s: Shape; c: string; m: Mat; r: number; n: number }
export interface Off { kind: 'shield' | 'weapon'; name: string; parts: Part[]; hp: number; dmg: number; reach: number; sharp: number; effect: Effect }
/** on: which body pieces have a plate. hat sits on the head, back on the back; both only for show. */
export interface Armor { name: string; c: string; c2: string; m: Mat; weight: number; hp: number; on: number[]; pieces: string[]; hat: Part[]; back: Part[] }
export interface Pet { name: string; parts: Part[]; move: (typeof MOVES)[number]; r: number; dmg: number; effect: Effect }
export interface Spell { name: string; kind: (typeof SPELLS)[number]; effect: Effect; c: string; item: Ammo; power: number }
export interface Weapon {
  name: string; line: string; kill: string; parts: Part[]; style: Style; effect: Effect
  /** Kilos, 0 to 1 sharpness, damage of a clean hit, seconds per attack, how far the tip is from the hand. */
  mass: number; sharp: number; dmg: number; time: number; reach: number
  /** 1 to 10: how good the AI thinks the idea is. A better idea hits a little harder. */
  idea: number
  ammo: Ammo | null; swarm: string; glow: string
  off: Off | null; armor: Armor | null; pet: Pet | null; spell: Spell | null
}
type Raw = Record<string, unknown>
const obj = (v: unknown): Raw | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : null)
const num = (v: unknown, lo: number, hi: number, d: number) => { const n = typeof v === 'number' ? v : parseFloat(String(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
/** What the AI says when it forgets the lists. */
const SAME: Record<string, string> = { sphere: 'ball', orb: 'ball', dome: 'ball', cylinder: 'cyl', pole: 'cyl', stick: 'cyl', rod: 'cyl', disc: 'disc', disk: 'disc', circle: 'disc', plate: 'disc', cube: 'box', rectangle: 'box', square: 'box', plane: 'box', pyramid: 'cone', triangle: 'cone', spike: 'cone', torus: 'ring', donut: 'ring', wheel: 'ring', pipe: 'tube', barrel: 'tube', sword: 'blade', knife: 'blade', eye: 'eyes', tooth: 'teeth', fang: 'teeth', wings: 'wing', fin: 'wing', gem: 'crystal', fire: 'flame', claw: 'hook', cup: 'bowl', steel: 'metal', iron: 'metal', silver: 'metal', chrome: 'metal', brass: 'gold', cloth: 'fur', fabric: 'fur', bread: 'fur', wool: 'fur', hair: 'fur', paper: 'plastic', leather: 'rubber', skin: 'flesh', meat: 'flesh', food: 'flesh', cheese: 'flesh', bone: 'bone', rock: 'stone', brick: 'stone', light: 'glow', energy: 'glow', laser: 'glow', ice: 'glass', helmet: 'head', hat: 'head', torso: 'chest', body: 'chest', shoulder: 'shoulders', arm: 'arms', hands: 'arms', gloves: 'arms', leg: 'legs', boots: 'legs', feet: 'legs' }
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => { const s = String(v ?? '').toLowerCase().trim() as T; return list.includes(s) ? s : list.includes(SAME[s] as T) ? (SAME[s] as T) : d }
const NAMES: Record<string, string> = { red: '#d3202a', crimson: '#a01020', blood: '#8a0410', orange: '#f07a1c', amber: '#ffb000', yellow: '#f2cf1f', gold: '#d9a441', golden: '#d99a3a', honey: '#e8a020', butter: '#f6dc7a', mustard: '#d6a51d', green: '#3f9b3a', lime: '#9be01f', olive: '#6f7a2a', teal: '#1d9a94', cyan: '#2fd6e8', blue: '#2a6fd3', navy: '#1d2f5f', purple: '#7a35c8', violet: '#8a5cff', magenta: '#e02fb0', pink: '#ff7ab8', brown: '#7a4a26', tan: '#cfa878', beige: '#e3d3ae', cream: '#f3e7c4', white: '#f2f2ee', ivory: '#efe8d2', gray: '#8a9094', grey: '#8a9094', silver: '#c5ced4', steel: '#9aa4aa', black: '#1a1a1d', rust: '#a5502a', copper: '#b8703a' }
/** A color code, a short code, or a name like "golden brown" (the last word counts most). */
const color = (v: unknown, d = '#9a9a9a') => { const s = String(v ?? '').toLowerCase().trim(); if (/^#[0-9a-f]{6}/.test(s)) return s.slice(0, 7); if (/^#[0-9a-f]{3}$/.test(s)) return '#' + [...s.slice(1)].map((c) => c + c).join(''); for (const w of s.split(/[^a-z]+/).reverse()) if (NAMES[w]) return NAMES[w]; return d }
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
const MAX_PARTS = 16, PLAIN: Part['q'] = [0, 0, 0, 1]
/** Reads a list of parts, either as objects or in the short form ["box",[size],[at],[turn],"#color","mat"]. Nothing floats: a part with a gap to all others is pulled in until it touches the nearest one. */
function read(v: unknown, max = MAX_PARTS): Part[] {
  const parts = (Array.isArray(v) ? v : []).slice(0, max).flatMap((p: unknown): Part[] => {
    const l = Array.isArray(p) ? p : [], lists = l.filter(Array.isArray), words = l.filter((x) => typeof x === 'string')
    // The turn is often left out, so go by what things are and not by where they are.
    const o = Array.isArray(p) ? { shape: words[0], size: lists[0], at: lists[1], rot: lists[2], color: words[1], mat: words[2] } : obj(p); if (!o) return []
    const s = pick(o.shape, SHAPES, 'box'), size = v3(o.size, 0.02, 1.8, 0.1), rot = v3(o.rot, -360, 360, 0)
    if (s === 'box' && SAME[String(o.shape).toLowerCase()] === 'disc') return [{ s: 'cyl', size: [size[0], size[2], size[1]], at: v3(o.at, -1.5, 2, 0), q: quat([rot[0] + 90, rot[1], rot[2]]), c: color(o.color), m: pick(o.mat, MATS, 'plastic') }]
    // Round things need some body to be seen; flat things may stay flat.
    if (['ball', 'spikes', 'eyes', 'skull', 'crystal'].includes(s)) { const m = Math.max(...size); size.forEach((n, i) => { size[i] = Math.max(n, m * 0.45) }) }
    return [{ s, size, at: v3(o.at, -1.5, 2, 0), q: quat(rot), c: color(o.color), m: pick(o.mat, MATS, 'plastic') }]
  })
  const done = parts.slice(0, 1)
  for (const p of parts.slice(1)) {
    const h = half(p); let best: V3 | null = null, far = Infinity
    for (const d of done) { const k = half(d), gap = [0, 1, 2].map((i) => { const g = p.at[i] - d.at[i], over = Math.abs(g) - (h[i] + k[i]) * 0.86; return over > 0 ? over * Math.sign(g) : 0 }) as V3, l = Math.hypot(...gap); if (l < far) { far = l; best = gap } }
    if (best && far > 0.005) p.at = [p.at[0] - best[0], p.at[1] - best[1], p.at[2] - best[2]]
    done.push(p)
  }
  return parts
}
function box(parts: Part[]) { const lo: V3 = [9, 9, 9], hi: V3 = [-9, -9, -9]; for (const p of parts) { const h = half(p); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.at[i] - h[i]); hi[i] = Math.max(hi[i], p.at[i] + h[i]) } } return { lo, hi, size: [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]] as V3 } }
const scale = (parts: Part[], k: number) => { for (const p of parts) { p.at = p.at.map((n) => n * k) as V3; p.size = p.size.map((n) => Math.max(0.014, n * k)) as V3 } }
const move = (parts: Part[], x: number, y: number, z: number) => { for (const p of parts) p.at = [p.at[0] + x, p.at[1] + y, p.at[2] + z] }
const round = (parts: Part[]) => { for (const p of parts) { p.at = p.at.map(r4) as V3; p.size = p.size.map(r4) as V3; p.q = p.q.map(r4) as Part['q'] } return parts }
/** Something held in a hand: long enough to swing, not so wide that it hides the fighter, hand near the bottom. */
function held(parts: Part[], min: number, max: number) {
  let b = box(parts)
  // Flat, wide things (a pizza, a door mat) go on a stick, or there would be nothing to swing.
  if (b.size[1] < 0.5 * Math.max(b.size[0], b.size[2])) { const l = Math.max(0.6, b.size[0] * 0.9); parts.unshift({ s: 'cyl', size: [0.06, l, 0.06], at: [(b.lo[0] + b.hi[0]) / 2, b.lo[1] - l / 2 + 0.03, (b.lo[2] + b.hi[2]) / 2], q: PLAIN, c: '#8a5a33', m: 'wood' }); parts.length = Math.min(parts.length, MAX_PARTS) }
  if (parts[0].s === 'cyl') move(parts, -parts[0].at[0], 0, -parts[0].at[2])
  b = box(parts); const tall = b.size[1], wide = Math.max(b.size[0], b.size[2])
  let k = Math.min(max, Math.max(min, tall)) / tall; if (wide * k > 0.8) k = Math.max(0.8 / wide, (min * 0.7) / tall)
  // Still too wide: squeeze it sideways.
  const thin = Math.min(1, 0.95 / (wide * k)); if (thin < 1) for (const p of parts) { p.at[0] *= thin; p.at[2] *= thin; p.size = p.size.map((n) => n * thin) as V3 }
  scale(parts, k); b = box(parts); move(parts, 0, -b.lo[1] - Math.min(0.16, b.size[1] * 0.16), 0); round(parts); return r4(box(parts).hi[1])
}
/** Something that must fit in a box, with its middle (or its bottom) at zero. */
function fitted(parts: Part[], w: number, h: number, d: number, least: number, bottom: boolean) { let b = box(parts); const k = Math.min(w / b.size[0], h / b.size[1], d / b.size[2], Math.max(1, least / Math.max(...b.size))); scale(parts, k); b = box(parts); move(parts, -(b.lo[0] + b.hi[0]) / 2, bottom ? -b.lo[1] : -(b.lo[1] + b.hi[1]) / 2, -(b.lo[2] + b.hi[2]) / 2); return round(parts) }
const ammo = (v: unknown, c: string): Ammo => { const a = obj(v) ?? {}; return { s: pick(a.shape, SHAPES, 'ball'), c: color(a.color, c), m: pick(a.mat, MATS, 'metal'), r: r4(num(a.size, 0.06, 0.4, 0.14) / 2), n: Math.round(num(a.count, 1, 6, 1)) } }
/** Which physics pieces each armor piece covers (numbers from sim.ts). */
const COVER: Record<string, number[]> = { head: [2], chest: [0, 1], shoulders: [3, 5], arms: [4, 6], legs: [7, 8, 9, 10] }

export function clean(raw: unknown, typed: string): Weapon {
  const o = obj(raw) ?? {}
  let parts = read(o.parts); if (!parts.length) parts = [{ s: 'cyl', size: [0.06, 0.8, 0.06], at: [0, 0.3, 0], q: PLAIN, c: '#8a5a33', m: 'wood' }, { s: 'ball', size: [0.3, 0.3, 0.3], at: [0, 0.8, 0], q: PLAIN, c: '#c23b3b', m: 'rubber' }]
  const style = pick(o.style, STYLES, 'swing'), far = style === 'shoot' || style === 'beam', reach = held(parts, far ? 0.7 : 1, 1.75)
  const weight = num(o.weight, 1, 10, 4), sharp = num(o.sharp, 0, 10, 3) / 10, idea = Math.round(num(o.idea, 1, 10, 5)), effect = pick(o.effect, EFFECTS, 'none'), last = parts[parts.length - 1].c
  let share = 1

  let off: Off | null = null; const ro = obj(o.off), op = ro ? read(ro.parts, 9) : []
  if (ro && op.length) {
    const kind = pick(ro.kind, ['shield', 'weapon'] as const, 'shield'), fx = pick(ro.effect, EFFECTS, 'none'); let far2 = 0.3
    if (kind === 'shield') {
      // Built lying down: stand it up.
      const b = box(op); if (b.size[1] < b.size[2] * 0.6) for (const p of op) { const [x, y, z, w] = p.q, k = Math.SQRT1_2; p.at = [p.at[0], -p.at[2], p.at[1]]; p.q = [k * (x + w), k * (y - z), k * (z + y), k * (w - x)] }
      fitted(op, 0.7, 0.85, 0.36, 0.62, false)
    } else far2 = held(op, 0.6, 0.85)
    off = { kind, name: text(ro.name, 30, kind === 'shield' ? 'Shield' : 'Spare'), parts: op, hp: 34, dmg: 0, reach: far2, sharp: num(ro.sharp, 0, 10, 4) / 10, effect: fx }; share *= kind === 'shield' ? 0.8 : 0.86
  }
  let armor: Armor | null = null; const ra = obj(o.armor)
  if (ra) {
    const want = (Array.isArray(ra.pieces) ? ra.pieces : ['chest', 'shoulders']).map((p) => pick(p, PIECES, 'chest')).slice(0, 6), pieces = [...new Set(want)], w = num(ra.weight, 1, 10, 5) / 10, hat = read(ra.hat, 6), back = read(ra.back, 6)
    if (hat.length) fitted(hat, 0.62, 0.5, 0.62, 0.2, true); if (back.length) fitted(back, 1.3, 1, 0.5, 0.3, false)
    armor = { name: text(ra.name, 30, 'Armor'), c: color(ra.color, '#8b949a'), c2: color(ra.trim, '#d9a441'), m: pick(ra.mat, MATS, 'metal'), weight: w, hp: r4(4 + w * 9), on: pieces.flatMap((p) => COVER[p]), pieces, hat, back }; share *= 1 - 0.035 * pieces.length * (0.5 + w)
  }
  let pet: Pet | null = null; const rp = obj(o.pet), pp = rp ? read(rp.parts, 10) : []
  if (rp && pp.length) { fitted(pp, 0.62, 0.62, 0.72, 0.5, false); const r = r4(Math.min(0.3, Math.max(0.16, box(pp).size[1] / 2))); pet = { name: text(rp.name, 30, 'Pet'), parts: pp, move: pick(rp.move, MOVES, 'walk'), r, dmg: 0, effect: pick(rp.effect, EFFECTS, 'none') }; share *= 0.84 }
  let spell: Spell | null = null; const rs = obj(o.spell)
  if (rs) { const c = color(rs.color, '#8a5cff'); spell = { name: text(rs.name, 30, 'Spell'), kind: pick(rs.kind, SPELLS, 'bolt'), effect: pick(rs.effect, EFFECTS, 'none'), c, item: ammo(rs.item, c), power: 0 }; share *= 0.84 }

  const time = 0.62 + weight * 0.065 + (style === 'spin' ? 0.55 : style === 'smash' ? 0.12 : style === 'beam' ? 0.5 : 0)
  // Damage per second comes out about the same for every loadout. Long reach, extra effects, hitting from afar and every extra item cost some of it.
  const per = { swing: 1.12, smash: 1.12, stab: 1.75, spin: 0.52, shoot: 0.76, beam: 0.5 }[style] * (effect === 'none' ? 1.15 : 0.92) * (1.12 - 0.1 * reach) * (0.88 + idea * 0.024)
  if (off?.kind === 'weapon') off.dmg = r4(7.4 * per * time * share * 0.42); if (pet) pet.dmg = r4(2.7 * (pet.effect === 'none' ? 1.2 : 1)); if (spell) spell.power = r4(spell.effect === 'none' ? 9.5 : 7.8)
  return {
    name: text(o.name, 34, text(typed, 34, 'Mystery stick')), line: text(o.line, 110, 'No further questions.'), kill: text(o.kill, 44, 'beaten to scrap').replace(/[.!]+$/, '').replace(/^(was|were|got) /i, ''), parts, style, effect,
    mass: r4(1 + weight * 0.42), sharp: style === 'beam' ? Math.max(0.7, sharp) : sharp, dmg: r4(7.4 * per * time * share), time: r4(time), reach, idea,
    ammo: style === 'shoot' ? ammo(o.ammo, last) : null, swarm: color(o.swarm, '#e8b21a'), glow: color(o.beam, effect === 'ice' ? '#7fd4ff' : effect === 'poison' ? '#8dff3a' : '#ff3b2a'), off, armor, pet, spell,
  }
}
