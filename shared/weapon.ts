// What a loadout is (weapon, second hand, armor, pet, spell), and how anything the AI answers is turned into one that works. Runs on the server only, so every screen gets the same numbers.
import type { Pic } from './cut.ts'
import { BACKS, BASES, HATS, SHIELDS, build, find, isAnimal, known, put, qmul, quat, walker, type Base } from './kit.ts'
export const SHAPES = ['box', 'ball', 'cyl', 'cone', 'ring', 'tube', 'blade', 'capsule', 'spring', 'star', 'gear', 'spikes', 'eyes', 'teeth', 'wing', 'crystal', 'skull', 'bone', 'chain', 'flame', 'hook', 'bowl', 'horn', 'lathe', 'cut', 'tubing'] as const
export const MATS = ['metal', 'wood', 'plastic', 'rubber', 'glass', 'stone', 'flesh', 'glow', 'fur', 'gold'] as const
/** How an attack looks. They are done in the order the weapon lists them. */
export const ATTACKS = ['slash', 'chop', 'stab', 'spin', 'uppercut', 'flurry', 'slam', 'leap', 'grind', 'throw', 'yank', 'kick', 'dive', 'guard', 'suplex', 'wave', 'shoot', 'burst', 'spray', 'lob', 'beam', 'barrage', 'snipe', 'trap'] as const
export const FAR: readonly string[] = ['shoot', 'burst', 'spray', 'lob', 'beam', 'barrage', 'snipe', 'trap']
export const TEMPERS = ['rage', 'calm', 'sneaky', 'showoff', 'brute', 'coward'] as const
export const PLACES = ['head', 'tip', 'body', 'sides', 'bottom', 'all over'] as const
export const STYLES = ['swing', 'smash', 'stab', 'spin', 'shoot', 'beam'] as const
export const EFFECTS = ['none', 'fire', 'ice', 'electric', 'explode', 'poison', 'swarm', 'goo', 'loud', 'bounce', 'drain'] as const
export const SPELLS = ['bolt', 'rain', 'nova', 'strike', 'pull', 'heal'] as const
export const MOVES = ['walk', 'hop', 'fly'] as const
export const PIECES = ['head', 'chest', 'shoulders', 'arms', 'legs'] as const
export type Shape = (typeof SHAPES)[number]; export type Mat = (typeof MATS)[number]; export type Style = (typeof STYLES)[number]; export type Effect = (typeof EFFECTS)[number]; export type Move = (typeof ATTACKS)[number]; export type Temper = (typeof TEMPERS)[number]
export type V3 = [number, number, number]
/** pts: only for the freeform shapes, as fractions of size. lathe: [radius, height]. cut: [x, y] of an outline. tubing: a path [x, y, z]. r: how thick a tubing is at both ends, as a fraction of its longest side. */
export interface Part { s: Shape; size: V3; at: V3; q: [number, number, number, number]; c: string; m: Mat; pts?: number[][]; r?: [number, number] }
/** parts: the full model, if it is more than one simple shape. */
export interface Ammo { s: Shape; c: string; m: Mat; r: number; n: number; parts?: Part[] }
export interface Off { kind: 'shield' | 'weapon'; name: string; parts: Part[]; hp: number; dmg: number; reach: number; sharp: number; effect: Effect }
/** on: which body pieces have a plate. hat sits on the head, back on the back; both only for show. */
export interface Armor { name: string; c: string; c2: string; m: Mat; weight: number; hp: number; on: number[]; pieces: string[]; hat: Part[]; back: Part[] }
export interface Pet { name: string; parts: Part[]; move: (typeof MOVES)[number]; r: number; dmg: number; effect: Effect }
export interface Spell { name: string; kind: (typeof SPELLS)[number]; effect: Effect; c: string; item: Ammo; power: number }
export interface Weapon {
  name: string; line: string; kill: string; parts: Part[]; moves: Move[]; temper: Temper; effect: Effect
  /** Kilos, 0 to 1 sharpness, damage of a clean hit and seconds for one plain attack (sim.ts changes both per move), how far the tip is from the hand. */
  mass: number; sharp: number; dmg: number; time: number; reach: number
  /** 0 stiff to 1 floppy: how much it bends when it is swung. Only for show. */
  soft: number
  /** 1 to 10: how good the AI thinks the idea is. A better idea hits a little harder. */
  idea: number
  ammo: Ammo | null; swarm: string; glow: string
  off: Off | null; armor: Armor | null; pet: Pet | null; spell: Spell | null
  /** Painted: the parts are only drawn where the picture can't be loaded, and the fight uses the boxes measured from the picture. */
  pic?: Pic
}
/** Damage goes down a little with reach. */
const far4 = (reach: number) => 1.12 - 0.1 * reach
/** Puts a painted picture on a finished weapon. */
export function wear(w: Weapon, pic: Pic, reach: number): Weapon { const k = far4(reach) / far4(w.reach); return { ...w, pic, reach, dmg: r4(w.dmg * k), off: w.off && { ...w.off, dmg: r4(w.off.dmg * k) } } }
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
/** Half sizes of the upright box around a turned part. */
function half(p: Part): V3 {
  const [x, y, z, w] = p.q, [a, b, c] = p.size.map((n) => n / 2)
  const f = (i: number, j: number, k: number) => Math.abs(i) * a + Math.abs(j) * b + Math.abs(k) * c
  return [f(1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)), f(2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)), f(2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y))]
}
const MAX_PARTS = 16, PLAIN: Part['q'] = [0, 0, 0, 1]
const WORDS: Record<string, string> = { revolve: 'lathe', turned: 'lathe', spun: 'lathe', polygon: 'cut', extrude: 'cut', outline: 'cut', silhouette: 'cut', sheet: 'cut', path: 'tubing', bent: 'tubing', wire: 'tubing', cable: 'tubing', curve: 'tubing', rope: 'tubing' }
const spun = (q: Part['q'], v: V3): V3 => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a] }
/** The three freeform shapes: ["lathe",[[radius,y],...],at,turn,color,mat], ["cut",[[x,y],...],thickness,at,turn,color,mat], ["tubing",[[x,y,z],...],[start,end],color,mat]. */
function free(p: unknown[]): Part[] | null {
  const word = String(p[0] ?? '').toLowerCase().trim(), s = WORDS[word] ?? word; if (s !== 'lathe' && s !== 'cut' && s !== 'tubing') return null
  const list = p.find((x) => Array.isArray(x) && x.length > 1 && x.every(Array.isArray)) as unknown[][] | undefined; if (!list) return []
  const flat = p.filter((x): x is unknown[] => Array.isArray(x) && !x.some(Array.isArray)), text = p.slice(1).filter((x) => typeof x === 'string'), n = p.find((x) => typeof x === 'number'), c = color(text[0]), m = pick(text[1], MATS, 'plastic')
  const pts = list.slice(0, 28).map((q) => [num(q[0], -2, 2, 0), num(q[1], -2, 2, 0), num(q[2], -2, 2, 0)]), wide = s === 'tubing' ? (flat[0] ?? [n ?? 0.03, n ?? 0.03]) : [], threes = flat.filter((q) => q.length === 3), at = s === 'tubing' ? ([0, 0, 0] as V3) : v3(threes[0], -1.5, 2, 0), q = s === 'tubing' ? PLAIN : quat(v3(threes[1], -360, 360, 0))
  if (s === 'cut' && pts.length < 3) return []
  const r0 = num(wide[0], 0.004, 0.3, 0.03), r1 = num(wide[1] ?? wide[0], 0.004, 0.3, r0), pad = s === 'tubing' ? Math.max(r0, r1) : 0
  if (s === 'lathe') for (const o of pts) { o[0] = Math.abs(o[0]); o[2] = 0 } if (s === 'cut') for (const o of pts) o[2] = 0
  const lo = [0, 1, 2].map((i) => Math.min(...pts.map((o) => o[i])) - pad), hi = [0, 1, 2].map((i) => Math.max(...pts.map((o) => o[i])) + pad)
  if (s === 'lathe') { hi[0] = hi[2] = Math.max(0.01, hi[0]); lo[0] = lo[2] = -hi[0] } if (s === 'cut') { const t = num(n ?? flat.find((x) => x.length === 1)?.[0], 0.012, 0.6, 0.05); lo[2] = -t / 2; hi[2] = t / 2 }
  const size = lo.map((a, i) => Math.max(0.012, hi[i] - a)) as V3, mid = lo.map((a, i) => (a + hi[i]) / 2) as V3, o = spun(q, mid), big = Math.max(...size)
  return [{ s, size, at: [at[0] + o[0], at[1] + o[1], at[2] + o[2]], q, c, m, pts: pts.map((k) => (s === 'lathe' ? [r4(k[0] / size[0]), r4((k[1] - mid[1]) / size[1])] : s === 'cut' ? [r4((k[0] - mid[0]) / size[0]), r4((k[1] - mid[1]) / size[1])] : k.map((v, i) => r4((v - mid[i]) / size[i])))), ...(s === 'tubing' ? { r: [r4(r0 / big), r4(r1 / big)] as [number, number] } : {}) }]
}
/** Reads a list of parts, either as objects or in the short form ["box",[size],[at],[turn],"#color","mat"]. Nothing floats: a part with a gap to all others is pulled in until it touches the nearest one. */
function read(v: unknown, max = MAX_PARTS, make?: Make): Part[] {
  let borrowed = 0
  const parts = (Array.isArray(v) ? v : []).slice(0, max).flatMap((p: unknown): Part[] => {
    if (Array.isArray(p)) { const f = free(p); if (f) return f }
    const l = Array.isArray(p) ? p : [], lists = l.filter(Array.isArray), words = l.filter((x) => typeof x === 'string')
    // The turn is often left out, so go by what things are and not by where they are.
    const o = Array.isArray(p) ? { shape: words[0], size: lists[0], at: lists[1], rot: lists[2], color: words[1], mat: words[2] } : obj(p); if (!o) return []
    // A finished model from the box as one part of something bigger: ["goose",0.4,[at],[turn]].
    const word = String(o.shape ?? '').toLowerCase().trim(); if (make && !(SHAPES as readonly string[]).includes(word) && !SAME[word] && borrowed < 3) { const t = make(word, words.filter((w) => /^#/.test(String(w)))); if (t) { borrowed++; const k = l.find((x) => typeof x === 'number'), spot = typeof k === 'number' ? lists[0] : lists[1], way = typeof k === 'number' ? lists[1] : lists[2], big = typeof k === 'number' ? k : Array.isArray(lists[0]) ? Math.max(...lists[0].map((n) => num(n, 0, 2, 0))) : 0.4; return put(t.parts, num(big, 0.08, 1.4, 0.4), v3(spot, -1.5, 2, 0), v3(way, -360, 360, 0)).map((q) => ({ ...q, whole: borrowed })) } }
    const s = pick(o.shape, SHAPES, 'box'), size = v3(o.size, 0.02, 1.8, 0.1), rot = v3(o.rot, -360, 360, 0)
    if (s === 'box' && SAME[String(o.shape).toLowerCase()] === 'disc') return [{ s: 'cyl', size: [size[0], size[2], size[1]], at: v3(o.at, -1.5, 2, 0), q: quat([rot[0] + 90, rot[1], rot[2]]), c: color(o.color), m: pick(o.mat, MATS, 'plastic') }]
    // Round things need some body to be seen; flat things may stay flat.
    if (['ball', 'spikes', 'eyes', 'skull', 'crystal'].includes(s)) { const m = Math.max(...size); size.forEach((n, i) => { size[i] = Math.max(n, m * 0.45) }) }
    return [{ s, size, at: v3(o.at, -1.5, 2, 0), q: quat(rot), c: color(o.color), m: pick(o.mat, MATS, 'plastic') }]
  })
  const done = parts.slice(0, 1)
  for (const p of parts.slice(1)) {
    // Models from the box are already in one piece.
    if ((p as { whole?: number }).whole) { delete (p as { whole?: number }).whole; done.push(p); continue }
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

// ---- building with the parts box ----
type Make = (name: unknown, colors?: unknown) => { parts: Part[]; animal: boolean } | null
const colors = (v: unknown) => (Array.isArray(v) ? v.slice(0, 3).map((c) => (c ? color(c, '') || null : null)) : [])
/** Looks a thing up: first what the AI built itself, then the box. Comes out 1 big with its middle at zero. */
function maker(own: unknown, tinted: boolean): Make {
  const mine = new Map<string, Part[]>(); for (const [k, v] of Object.entries(obj(own) ?? {}).slice(0, 4)) { const l = read(Array.isArray(v) && typeof v[0] === 'string' ? [v] : v, 14); if (l.length) mine.set(k.toLowerCase().trim(), l) }
  return (name, c) => {
    const s = String(name ?? '').toLowerCase().trim(); let l = mine.get(s) ?? (mine.size && !known(s) ? [...mine].find(([k]) => s.includes(k) || k.includes(s))?.[1] : undefined), animal = false
    if (l) l = structuredClone(l); else { const k = known(s); if (!k) return null; animal = isAnimal(k.key); l = build(k.v[1](), k.v[0], tinted ? colors(c) : []) }
    const b = box(l), k = 1 / Math.max(...b.size); return { parts: put(l, k, [(-(b.lo[0] + b.hi[0]) / 2) * k, (-(b.lo[1] + b.hi[1]) / 2) * k, (-(b.lo[2] + b.hi[2]) / 2) * k]), animal }
  }
}
/** Models keep their own colors unless the player's words are about color or material. */
const COLORED = new RegExp(`\\b(${Object.keys(NAMES).join('|')}|frozen|icy?|fire|flaming|lava|candy|neon|rainbow|diamond|ruby|emerald|chrome|wood(en)?|stone|glass|metal|zombie|ghost|evil|dark|shadow|toxic|radioactive|holy|rotten|burnt|chocolate|galaxy|space|painted|colou?red)`, 'i')
const MAX_KIT = 90
/** A weapon type with things stuck to it, or any thing at all held in the hand. */
function assemble(w: Raw, make: Make): { parts: Part[]; base: Base; reach: number; far: boolean } | null {
  const added = (Array.isArray(w.with) ? w.with : []).slice(0, 4).flatMap((x: unknown) => { const l = Array.isArray(x) ? x : obj(x) ? [obj(x)!.thing, obj(x)!.where, obj(x)!.size, obj(x)!.colors] : []; const t = make(l[0], l[3]); return t ? [{ ...t, where: pick(l[1], PLACES, 'tip'), size: num(l[2], 0.08, 0.8, 0) }] : [] })
  const named = Object.hasOwn(BASES, String(w.base)) ? { key: String(w.base), v: BASES[String(w.base)] } : null, thing = named ? null : make(w.base, w.colors), b0 = named ?? find(w.base, BASES); let key = b0?.key ?? 'stick', parts: Part[]
  if (thing && !(b0 && /sword|gun|hammer|saw$/.test(b0.key))) {
    // A long thing is swung as it is. Anything else goes on a stick.
    const t = box(thing.parts).size, long = t[1] > 1.7 * Math.max(t[0], t[2]); key = 'stick'
    parts = long ? put(thing.parts, 1.15, [0, 0.42, 0]) : [...build(BASES.stick.bits(), BASES.stick.colors), ...put(thing.parts, 0.6, [0, 0.98, 0])]
  } else { if (!b0) return null; const c = colors(w.colors); if (added.some((a) => a.where === 'head') && !FAR.some((m) => b0.v.moves.includes(m))) key = b0.key === 'flail' || b0.key === 'rope' ? 'rope' : 'stick'; parts = build(BASES[key].bits(), key === b0.key ? b0.v.colors : BASES[key].colors, key === b0.key ? c : []) }
  const b = BASES[key], ranged = FAR.some((m) => b.moves.includes(m)) && key !== 'staff' && key !== 'wand'; let top = b.tip
  for (const a of added) {
    // On a gun that is being aimed, up is -z and forward is +y.
    if (a.where === 'tip' && (key === 'stick' || key === 'rope') && !thing) a.where = 'head'
    const turn: V3 = ranged ? [-90, 0, 0] : [0, 0, 0], big = a.size || { head: 0.55, tip: 0.36, body: 0.3, sides: 0.26, bottom: 0.2, 'all over': 0.15 }[a.where], g = (k: number, x: number, y: number, z: number, r: V3 = turn) => { if (parts.length < MAX_KIT) parts.push(...put(a.parts, k, [x, y, z], r)) }
    if (a.where === 'head' || a.where === 'tip') { const k = a.where === 'head' ? Math.max(0.42, big) : big; g(k, 0, top + k * 0.36, 0); top += k * 0.8 }
    else if (a.where === 'body') g(big, 0, b.body, ranged ? -(b.thick + big * 0.38) : b.thick + big * 0.3)
    else if (a.where === 'sides') { g(big, b.thick + big * 0.42, b.body, 0); g(big, -(b.thick + big * 0.42), b.body, 0) }
    else if (a.where === 'bottom') g(big, 0, -0.2 - big * 0.3, 0)
    else for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; g(Math.min(0.2, big), s * b.thick * 0.9, 0.28 + (i / 4) * (b.tip - 0.4), (i % 3) * 0.05 - 0.03, [0, s * 50, s * -25]) }
  }
  parts = parts.slice(0, MAX_KIT); const all = box(parts); if (all.hi[1] > 1.72) { const k = Math.max(0.72, 1.72 / all.hi[1]); scale(parts, k) }
  return { parts: round(parts), base: b, reach: r4(Math.min(1.75, Math.max(0.55, box(parts).hi[1]))), far: ranged }
}
/** A weapon the AI drew itself. The hand is at zero and the dangerous end points up; it is only made to fit. */
function sculpted(v: unknown, make: Make, moves: unknown): { parts: Part[]; base: Base; reach: number; far: boolean } | null {
  const parts = read(v, 26, make); if (parts.length < 2) return null; parts.length = Math.min(parts.length, MAX_KIT)
  let b = box(parts); const far = Array.isArray(moves) && moves.length > 0 && moves.filter((m) => FAR.includes(m)).length * 2 >= moves.length, long = b.size[1], wide = Math.max(b.size[0], b.size[2]), want = Math.min(1.7, Math.max(far ? 0.75 : 1, long))
  // Drawn lying on its side: stand it up.
  if (wide > long * 1.6) { const side = b.size[0] >= b.size[2]; if (side) { const q = quat([0, 0, 90]); for (const p of parts) { p.at = spun(q, p.at); p.q = qmul(q, p.q) } } else { const q = quat([-90, 0, 0]); for (const p of parts) { p.at = spun(q, p.at); p.q = qmul(q, p.q) } } b = box(parts) }
  let k = want / b.size[1]; const w = Math.max(b.size[0], b.size[2]) * k; if (w > 0.95) k *= Math.max(0.72, 0.95 / w); scale(parts, k); b = box(parts)
  // A hand in the middle of nowhere would look wrong: the grip has to be in the lower half, inside the thing.
  if (b.lo[1] > -0.02 || b.lo[1] < -0.45 * b.size[1]) move(parts, 0, -b.lo[1] - Math.min(0.17, b.size[1] * 0.16), 0)
  if (b.lo[0] > 0.03 || b.hi[0] < -0.03) move(parts, -(b.lo[0] + b.hi[0]) / 2, 0, 0); if (b.lo[2] > 0.06 || b.hi[2] < -0.06) move(parts, 0, 0, -(b.lo[2] + b.hi[2]) / 2)
  b = box(parts); return { parts: round(parts), base: { ...BASES.stick, moves: far ? 'shoot,burst,shoot' : 'slash,chop,stab' }, reach: r4(Math.min(1.75, Math.max(0.55, b.hi[1]))), far }
}
/** Old and ready-made weapons only say a style. */
const COMBO: Record<Style, string> = { swing: 'slash,slash,chop', smash: 'chop,slam,slash', stab: 'stab,stab,flurry', spin: 'spin,chop,spin', shoot: 'shoot,shoot,burst', beam: 'beam,beam' }
const STYLE_TEMPER: Record<Style, Temper> = { swing: 'showoff', smash: 'brute', stab: 'rage', spin: 'rage', shoot: 'calm', beam: 'sneaky' }

const ASKED = /shield|armou?r|\bpet\b|spell|magic|wizard|witch|knight|dual|\btwo\b|\band\b|\bwith\b|\bwho\b|[,+&]/i
/** A model from the box to throw around. */
export function item(name: string, r: number): Ammo { const t = maker(null, false)(name)!, p = t.parts; return { s: 'ball', c: p[0].c, m: p[0].m, r, n: 1, parts: round(put(p, r * 2.5, [0, 0, 0])) } }
/** The AI likes to add things nobody asked for. Leaves the clothes and at most one more. */
export function trim(raw: unknown, typed: string): unknown { const o = obj(raw); if (!o || ASKED.test(typed)) return raw; const r = { ...o }, off = obj(o.off); if (off && off.kind !== 'weapon') delete r.off; let had = false; for (const k of ['pet', 'spell', 'off']) if (r[k]) { if (had) delete r[k]; had = true } return r }

export function clean(raw: unknown, typed: string): Weapon {
  const o = obj(raw) ?? {}, make = maker(o.make, COLORED.test(typed)), rw = obj(o.weapon), kit = rw && (sculpted(rw.model, make, rw.moves) ?? assemble(rw, make) ?? assemble({ ...rw, base: 'stick', with: [[known(typed)?.key ?? known(o.name)?.key ?? (Array.isArray(rw.with) && Array.isArray(rw.with[0]) ? rw.with[0][0] : 'brick'), 'head', 0.55]] }, make))
  let parts = kit ? kit.parts : read(o.parts); if (!parts.length) parts = [{ s: 'cyl', size: [0.06, 0.8, 0.06], at: [0, 0.3, 0], q: PLAIN, c: '#8a5a33', m: 'wood' }, { s: 'ball', size: [0.3, 0.3, 0.3], at: [0, 0.8, 0], q: PLAIN, c: '#c23b3b', m: 'rubber' }]
  const style = pick(o.style, STYLES, 'swing'), reach = kit ? kit.reach : held(parts, style === 'shoot' || style === 'beam' ? 0.7 : 1, 1.75)
  const weight = num(rw?.weight ?? o.weight, 1, 10, kit?.base.weight ?? 4), sharp = num(rw?.sharp ?? o.sharp, 0, 10, kit?.base.sharp ?? 3) / 10, idea = Math.round(num(o.idea, 1, 10, 5)), effect = pick(rw?.effect ?? o.effect, EFFECTS, 'none')
  const asked = (Array.isArray(rw?.moves) ? rw.moves : []).map((m) => String(m).toLowerCase()).filter((m): m is Move => (ATTACKS as readonly string[]).includes(m)).slice(0, 4), thrown = rw?.ammo ? make(rw.ammo, rw.ammo_colors) : null
  let moves = asked; const own = (kit ? kit.base.moves : COMBO[style]).split(',') as Move[]
  // A gun shoots, a sword without ammo doesn't.
  if (kit?.far && !moves.some((m) => FAR.includes(m))) moves = [own[0], ...moves]; if (kit && !kit.far && !thrown && !FAR.some((m) => kit.base.moves.includes(m))) moves = moves.filter((m) => !FAR.includes(m)); if (!moves.length) moves = own; moves = moves.slice(0, 4)
  const far = moves.filter((m) => FAR.includes(m)).length / moves.length, temper = pick(rw?.temper, TEMPERS, kit ? 'showoff' : STYLE_TEMPER[style]), last = parts[parts.length - 1].c
  let share = 1

  let off: Off | null = null; const ro = obj(o.off), op = ro ? read(ro.parts, 9) : [], sk = ro && !op.length ? find(ro.base, SHIELDS) : null, bk = ro && !op.length && !sk ? find(ro.base, BASES) : null, tk = ro && !op.length ? make(ro.base, ro.colors) : null
  if (ro && !op.length) {
    // A real shield, any flat or fat thing used as one, or a small second weapon.
    if (sk) op.push(...build(sk.v[1](), sk.v[0], colors(ro.colors))); else if (ro.kind === 'weapon' && bk) op.push(...build(bk.v.bits(), bk.v.colors, colors(ro.colors))); else if (tk) op.push(...tk.parts)
    if (op.length) for (const x of (Array.isArray(ro.with) ? ro.with : []).slice(0, 2)) { const t = make(Array.isArray(x) ? x[0] : x); if (t) op.push(...put(t.parts, ro.kind === 'weapon' ? 0.24 : 0.34, ro.kind === 'weapon' ? [0, 0.7, 0] : [0, 0, 0.15])) }
  }
  if (ro && op.length) {
    const kind = pick(ro.kind, ['shield', 'weapon'] as const, 'shield'), fx = pick(ro.effect, EFFECTS, 'none'); let far2 = 0.3
    if (kind === 'shield') {
      // Built lying down: stand it up.
      const b = box(op); if (b.size[1] < b.size[2] * 0.6) for (const p of op) { const [x, y, z, w] = p.q, k = Math.SQRT1_2; p.at = [p.at[0], -p.at[2], p.at[1]]; p.q = [k * (x + w), k * (y - z), k * (z + y), k * (w - x)] }
      fitted(op, 0.7, 0.85, 0.36, 0.62, false)
    } else far2 = held(op, 0.6, 0.85)
    off = { kind, name: text(ro.name, 30, kind === 'shield' ? 'Shield' : 'Spare'), parts: op.slice(0, 50), hp: 34, dmg: 0, reach: far2, sharp: num(ro.sharp, 0, 10, 4) / 10, effect: fx }; share *= kind === 'shield' ? 0.8 : 0.86
  }
  let armor: Armor | null = null; const ra = obj(o.armor)
  if (ra) {
    const want = (Array.isArray(ra.pieces) ? ra.pieces : ['chest', 'shoulders']).map((p) => pick(p, PIECES, 'chest')).slice(0, 6), pieces = [...new Set(want)], w = num(ra.weight, 1, 10, 5) / 10, hat = read(ra.hat, 6), back = read(ra.back, 6), hk = find(ra.hat, HATS), wk = find(ra.back, BACKS), ht = hk ? null : make(ra.hat), bt = wk ? null : make(ra.back)
    if (hk) hat.push(...build(hk.v[1](), hk.v[0], colors(ra.hat_colors))); else if (ht) hat.push(...put(ht.parts, 0.5, [0, 0, 0])); if (wk) back.push(...build(wk.v[1](), wk.v[0], colors(ra.back_colors))); else if (bt) back.push(...put(bt.parts, 0.7, [0, 0, 0], [0, 180, 0]))
    if (hat.length) { if (hk) round(hat); else fitted(hat, 0.62, 0.5, 0.62, 0.2, true) } if (back.length) { if (wk) round(back); else fitted(back, 1.3, 1, 0.5, 0.3, false) }
    armor = { name: text(ra.name, 30, 'Armor'), c: color(ra.color, '#8b949a'), c2: color(ra.trim, '#d9a441'), m: pick(ra.mat, MATS, 'metal'), weight: w, hp: r4(4 + w * 9), on: pieces.flatMap((p) => COVER[p]), pieces, hat, back }; share *= 1 - 0.035 * pieces.length * (0.5 + w)
  }
  let pet: Pet | null = null; const rp = obj(o.pet), pp = rp ? read(rp.parts, 10) : []
  if (rp && !pp.length) { const t = make(rp.is, rp.colors), hw = find(rp.wear, HATS); if (t) { const b = box(t.parts), top = b.hi[1]; pp.push(...(t.animal || Object.keys(obj(o.make) ?? {}).some((k) => k.toLowerCase() === String(rp.is).toLowerCase()) ? t.parts : walker(t.parts))); if (hw) { let hx = 0, hz = 0; for (const p of t.parts) if (p.s === 'eyes') { hx = p.at[0]; hz = p.at[2] - p.size[2] * 0.6 } pp.push(...put(build(hw.v[1](), hw.v[0]), 0.62, [hx, top - 0.05, hz])) } } }
  if (rp && pp.length) { fitted(pp, 0.8, 0.72, 0.84, 0.6, false); const r = r4(Math.min(0.3, Math.max(0.16, box(pp).size[1] / 2))); pet = { name: text(rp.name, 30, 'Pet'), parts: pp, move: pick(rp.move, MOVES, 'walk'), r, dmg: 0, effect: pick(rp.effect, EFFECTS, 'none') }; share *= 0.84 }
  /** Something to throw: a thing from the box, or one plain shape. */
  const thing = (v: unknown, c: string, r: number, n = 1): Ammo => { const t = typeof v === 'string' ? make(v) : null; if (!t) return ammo(v, c); const p = t.parts; return { s: 'ball', c: p[0].c, m: p[0].m, r, n, parts: round(put(p, r * 2.5, [0, 0, 0])) } }
  let spell: Spell | null = null; const rs = obj(o.spell)
  if (rs) { const c = color(rs.color, '#8a5cff'); spell = { name: text(rs.name, 30, 'Spell'), kind: pick(rs.kind, SPELLS, 'bolt'), effect: pick(rs.effect, EFFECTS, 'none'), c, item: thing(rs.item, c, 0.17), power: 0 }; share *= 0.84 }

  const time = 0.62 + weight * 0.065
  // Damage per second comes out about the same for every loadout. Long reach, extra effects, hitting from afar and every extra item cost some of it.
  const per = (effect === 'none' ? 1.15 : 0.92) * far4(reach) * (kit ? 1 : 0.98) * (0.88 + idea * 0.024)
  if (off?.kind === 'weapon') off.dmg = r4(7.4 * per * time * share * 0.42); if (pet) pet.dmg = r4(2.7 * (pet.effect === 'none' ? 1.2 : 1)); if (spell) spell.power = r4(spell.effect === 'none' ? 9.5 : 7.8)
  return {
    name: text(o.name, 34, text(typed, 34, 'Mystery stick')), line: text(o.line, 110, 'No further questions.'), kill: text(o.kill, 44, 'beaten to scrap').replace(/[.!]+$/, '').replace(/^(was|were|got) /i, ''), parts, moves, temper, effect,
    mass: r4(1 + weight * 0.42), sharp: moves[0] === 'beam' ? Math.max(0.7, sharp) : sharp, dmg: r4(7.4 * per * time * share), time: r4(time), reach, idea, soft: r4(num(rw?.soft, 0, 10, /^(whip|rope|sock|flail|hose|nunchucks)$/.test(String(rw?.base)) ? 9 : 1) / 10),
    ammo: far ? (thrown ? thing(rw!.ammo, last, r4(num(rw!.ammo_size, 0.12, 0.44, 0.22) / 2)) : kit ? { s: 'ball', c: color(rw!.beam ?? rw!.ammo_color, parts[parts.length - 1].c), m: kit.far && !/hose|flame/.test(String(rw!.base)) ? 'metal' : 'glow', r: 0.055, n: 1 } : ammo(o.ammo, last)) : null, swarm: color(o.swarm, '#e8b21a'), glow: color(rw?.beam ?? o.beam, effect === 'ice' ? '#7fd4ff' : effect === 'poison' ? '#8dff3a' : '#ff3b2a'), off, armor, pet, spell,
  }
}
