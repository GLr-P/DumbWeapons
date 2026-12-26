// The fight. Every screen runs this by itself from the same weapons and seed and must get the same result,
// so: only + - * / and Math.sqrt/abs/min/max/floor in here, no Math.sin or Math.random, and nothing from the drawing side.
import R from '@dimforge/rapier3d-deterministic-compat'
import type { Weapon, V3, Ammo, Effect, Move, Temper } from './weapon.ts'
import type { Twist } from './twists.ts'

export const DT = 1 / 120, RADIUS = 5.6, CHEW = -1.55
export const ready = () => R.init()
export const PELVIS = 0, CHEST = 1, HEAD = 2, UARM_R = 3, FARM_R = 4, UARM_L = 5, FARM_L = 6, ULEG_R = 7, LLEG_R = 8, ULEG_L = 9, LLEG_L = 10, WEAPON = 11, OFF = 12, PET = 20
export const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9, 4, 6]
type Q = [number, number, number, number]
/** Rest position of each body, its mass, how hard it is to turn, where it joins its parent (from itself, from the parent). The right hand is on the minus x side. */
export const BODY: { at: V3; m: number; i: number; self: V3; par: V3 }[] = [
  { at: [0, 0.98, 0], m: 13, i: 0.3, self: [0, 0, 0], par: [0, 0, 0] },
  { at: [0, 1.3, 0], m: 17, i: 0.4, self: [0, -0.2, 0], par: [0, 0.12, 0] },
  { at: [0, 1.7, 0], m: 5, i: 0.06, self: [0, -0.17, 0], par: [0, 0.23, 0] },
  { at: [-0.26, 1.29, 0], m: 3, i: 0.05, self: [0, 0.14, 0], par: [-0.26, 0.13, 0] },
  { at: [-0.26, 1.0, 0], m: 2.4, i: 0.04, self: [0, 0.15, 0], par: [0, -0.14, 0] },
  { at: [0.26, 1.29, 0], m: 3, i: 0.05, self: [0, 0.14, 0], par: [0.26, 0.13, 0] },
  { at: [0.26, 1.0, 0], m: 2.4, i: 0.04, self: [0, 0.15, 0], par: [0, -0.14, 0] },
  { at: [-0.11, 0.7, 0], m: 6, i: 0.13, self: [0, 0.2, 0], par: [-0.11, -0.08, 0] },
  { at: [-0.11, 0.28, 0], m: 4.5, i: 0.11, self: [0, 0.22, 0], par: [0, -0.2, 0] },
  { at: [0.11, 0.7, 0], m: 6, i: 0.13, self: [0, 0.2, 0], par: [0.11, -0.08, 0] },
  { at: [0.11, 0.28, 0], m: 4.5, i: 0.11, self: [0, 0.22, 0], par: [0, -0.2, 0] },
]
const HAND: V3 = [0, -0.17, 0]

export type Ev =
  | { k: 'hit'; i: number; by: number; part: number; at: V3; dir: V3; dmg: number; sharp: number; fx: string }
  | { k: 'cut'; i: number; part: number; at: V3 }
  | { k: 'pop'; i: number; at: V3 }
  | { k: 'die'; i: number; by: number; how: How; at: V3 }
  | { k: 'chew'; i: number; part: number; at: V3 }
  | { k: 'clash'; at: V3; v: number }
  | { k: 'blast'; at: V3; fx: string }
  | { k: 'shot'; i: number; at: V3; dir: V3 }
  | { k: 'swing'; i: number; heavy: number }
  | { k: 'dodge'; i: number; at: V3 }
  | { k: 'slam'; at: V3; v: number }
  | { k: 'block'; i: number; at: V3; broke: boolean }
  | { k: 'plate'; i: number; part: number; at: V3 }
  | { k: 'cast'; i: number }
  | { k: 'warn'; at: V3 }
  | { k: 'fall'; what: 'anvil' | 'bolt'; at: V3 }
  | { k: 'spell'; i: number; kind: string; at: V3; fx: string; dur: number }
  | { k: 'boom'; kind: string; at: V3; fx: string }
  | { k: 'heal'; i: number }
  | { k: 'bite'; i: number; at: V3; fx: string }
  | { k: 'pethit'; i: number; at: V3; dead: boolean }
export type How = 'beheaded' | 'halved' | 'popped' | 'exploded' | 'shattered' | 'bled out' | 'burned' | 'poisoned' | 'stung' | 'shredded' | 'beaten'
type Kind = Move | 'ram'
interface Attack { kind: Kind; back: boolean; shots: number; t: number; dur: number; hit: number[]; hit2: number[]; last: number; leap: boolean; fired: boolean; side: number }
export interface Fighter {
  i: number; w: Weapon; hp: number; b: R.RigidBody[]; j: (R.ImpulseJoint | null)[]; gone: boolean[]; limb: number[]
  /** 1 stands firm, 0 is limp. */
  up: number; down: number; atk: Attack | null; cd: number; fx: number; fz: number; foe: number; stride: number; side: number; think: number
  burn: number; ice: number; shock: number; poison: number; goo: number; swarm: number; bleed: number; lastBy: number; dead: boolean; deadAt: number; how: How | null
  shield: number; plate: number[]; step: number; back: boolean; spat: number; cast: { t: number; done: boolean } | null; magic: number; pet: Pet | null; beam: { a: V3; b: V3 } | null
}
export interface Pet { b: R.RigidBody; hp: number; cd: number; t: number; fx: number; fz: number; dead: boolean; r: number }
interface Src { fx: Effect; sharp: number; mass: number }
export interface Vacuum { b: R.RigidBody; x: number; z: number; a: number; vx: number; vz: number; cd: number }
export interface Falling { what: 'anvil' | 'bolt'; x: number; z: number; t: number; done: boolean }
interface Zone { kind: 'rain' | 'strike' | 'pull'; t: number; next: number; at: V3; by: number }
export interface Shot { b: R.RigidBody; i: number; t: number; on: boolean; ammo: Ammo; dmg: number; src: Src; home: number; force: number; magic: boolean; life: number; splash: boolean }

// ---- exact maths ----
const PI = 3.141592653589793
function sin(x: number) { x = x / (2 * PI); x = (x - Math.floor(x + 0.5)) * 2 * PI; if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x; const y = x * x; return x * (1 - (y / 6) * (1 - (y / 20) * (1 - (y / 42) * (1 - y / 72)))) }
const cos = (x: number) => sin(x + PI / 2)
const len = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z)
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const mul = (a: Q, b: Q): Q => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]
const rotY = (a: number): Q => [0, sin(a / 2), 0, cos(a / 2)]
const rotX = (a: number): Q => [sin(a / 2), 0, 0, cos(a / 2)]
const turn = (q: Q | { x: number; y: number; z: number; w: number }, v: V3): V3 => {
  const [x, y, z, w] = Array.isArray(q) ? q : [q.x, q.y, q.z, q.w], a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0])
  return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]
}
/** Shortest turn that points straight up (s = 1) or straight down (s = -1) along d. */
function aim(d: V3, s: number): Q {
  const l = len(...d) || 1, x = d[0] / l, y = (d[1] / l) * s, z = d[2] / l, w = 1 + y
  if (w < 0.001) return [1, 0, 0, 0]
  const n = Math.sqrt(z * z + x * x + w * w); return [(z * s) / n, 0, (-x * s) / n, w / n]
}
const facing = (x: number, z: number): Q => { const y = Math.sqrt(Math.max(0, (1 - z) / 2)); return [0, x < 0 ? -y : y, 0, Math.sqrt(Math.max(0, (1 + z) / 2))] }

// ---- how attacks move: upper arm, forearm, weapon (directions seen from the fighter, forward is +z), chest twist ----
type Key = [number, V3, V3, V3, number]
const GUARD: Key = [0, [-0.35, -0.8, 0.45], [0.15, 0.2, 1], [0.1, 0.93, 0.4], -0.25]
const REST = GUARD.slice(1) as [V3, V3, V3, number]
const JAB: [V3, V3, V3, number] = [[-0.1, 0, 1], [0.05, 0, 1], [0.03, 0, 1], 0.55], PULL: [V3, V3, V3, number] = [[-0.4, -0.35, -0.85], [-0.1, 0.05, 1], [0.05, 0.02, 1], -0.6], HOLD: [V3, V3, V3, number] = [[-0.2, -0.05, 1], [0.1, 0.05, 1], [0, 0.03, 1], -0.1]
const MOVES: Record<Kind, Key[]> = {
  slash: [GUARD, [0.36, [-0.95, 0.1, -0.35], [-0.8, 0.35, -0.6], [-0.7, 0.5, -0.75], -1], [0.5, [-0.5, 0, 0.9], [-0.3, 0, 1], [-0.5, 0.05, 0.9], 0], [0.62, [0.35, -0.1, 0.95], [0.9, -0.1, 0.5], [1, -0.1, 0.25], 0.9], [1, ...REST]],
  leap: [GUARD, [0.36, [-0.95, 0.1, -0.35], [-0.8, 0.35, -0.6], [-0.7, 0.5, -0.75], -1], [0.5, [-0.5, 0, 0.9], [-0.3, 0, 1], [-0.5, 0.05, 0.9], 0], [0.62, [0.35, -0.1, 0.95], [0.9, -0.1, 0.5], [1, -0.1, 0.25], 0.9], [1, ...REST]],
  chop: [GUARD, [0.42, [-0.25, 1, -0.05], [0, 0.9, -0.5], [0, 0.35, -1], -0.2], [0.53, [-0.15, 0.6, 0.8], [0, 0.5, 0.9], [0, 0.9, 0.6], 0.1], [0.62, [-0.1, -0.25, 1], [0.05, -0.5, 0.9], [0, -0.4, 0.95], 0.3], [1, ...REST]],
  slam: [GUARD, [0.3, [-0.2, 1, -0.1], [0, 0.9, -0.5], [0, 0.35, -1], 0], [0.56, [-0.2, 1, -0.1], [0, 0.95, -0.3], [0, 0.5, -0.9], 0], [0.66, [-0.1, -0.35, 1], [0.05, -0.6, 0.8], [0, -0.55, 0.85], 0.2], [0.8, [-0.1, -0.35, 1], [0.05, -0.6, 0.8], [0, -0.55, 0.85], 0.2], [1, ...REST]],
  stab: [GUARD, [0.36, [-0.4, -0.35, -0.85], [-0.1, 0.05, 1], [0.05, 0.02, 1], -0.7], [0.5, [-0.1, 0, 1], [0.05, 0, 1], [0.03, 0, 1], 0.55], [0.68, [-0.1, 0, 1], [0.05, 0, 1], [0.03, 0, 1], 0.55], [1, ...REST]],
  uppercut: [GUARD, [0.34, [-0.35, -0.9, -0.5], [-0.1, -0.9, 0.15], [0, -0.85, 0.5], -0.7], [0.5, [-0.1, -0.2, 1], [0, 0.35, 1], [0, 0.25, 1], 0.2], [0.62, [-0.1, 0.85, 0.6], [0, 1, 0.3], [0, 1, -0.15], 0.5], [1, ...REST]],
  flurry: [GUARD, [0.14, ...PULL], [0.24, ...JAB], [0.36, ...PULL], [0.46, ...JAB], [0.58, ...PULL], [0.7, ...JAB], [1, ...REST]],
  spin: [GUARD, [0.2, [-1, 0, 0], [-1, 0, 0.1], [-1, 0.1, -0.1], 0], [0.9, [-1, 0, 0], [-1, 0, 0.1], [-1, 0, -0.1], 0], [1, ...REST]],
  grind: [GUARD, [0.24, [-0.15, -0.35, 1], [0.05, 0, 1], [0.02, 0.1, 1], 0.35], [0.85, [-0.1, -0.2, 1], [0.05, 0.05, 1], [0.02, 0.05, 1], 0.45], [1, ...REST]],
  shoot: [GUARD, [0.3, [-0.2, -0.1, 1], [0.1, 0.05, 1], [0, 0.03, 1], -0.1], [0.5, [-0.2, -0.05, 1], [0.1, 0.05, 1], [0, 0.03, 1], -0.1], [0.56, [-0.2, 0.25, 0.9], [0, 0.6, 0.8], [0, 0.6, 0.8], -0.3], [1, ...REST]],
  burst: [GUARD, [0.22, ...HOLD], [0.85, ...HOLD], [1, ...REST]],
  spray: [GUARD, [0.2, ...HOLD], [0.52, [-0.35, -0.05, 1], [-0.1, 0.05, 1], [-0.25, 0.03, 1], -0.35], [0.85, [0, -0.05, 1], [0.25, 0.05, 1], [0.25, 0.03, 1], 0.2], [1, ...REST]],
  lob: [GUARD, [0.36, [-0.3, -0.3, 0.8], [0, 0.6, 0.8], [0, 0.75, 0.7], -0.2], [0.52, [-0.2, 0, 1], [0, 0.7, 0.8], [0, 0.8, 0.65], 0], [0.62, [-0.25, -0.1, 0.8], [0, 0.95, 0.4], [0, 1, 0.2], -0.35], [1, ...REST]],
  beam: [GUARD, [0.3, [-0.3, -0.35, 0.9], [0.1, 0.05, 1], [0, 0.02, 1], -0.15], [0.85, [-0.3, -0.35, 0.9], [0.1, 0.05, 1], [0, 0.02, 1], 0.1], [1, ...REST]],
  ram: [GUARD, [0.4, [-0.4, -0.6, -0.7], [-0.2, -0.8, -0.5], [0, 1, 0], 0], [0.7, [-0.4, -0.6, -0.8], [-0.2, -0.8, -0.6], [0, 1, 0], 0], [1, ...REST]],
}
/** Backhand: the slash that comes back from the other side. */
const BACK: Key[] = [GUARD, [0.34, [0.3, -0.1, 0.8], [0.95, 0.25, 0.1], [0.9, 0.45, -0.3], 0.9], [0.5, [-0.1, 0, 1], [0.2, 0, 1], [0.2, 0.05, 1], 0.2], [0.62, [-0.9, 0, 0.45], [-0.95, 0.05, 0.4], [-1, 0.1, 0.2], -0.9], [1, ...REST]]
/** Both arms up. */
const CHEER: Key = [0, [-0.45, 0.9, 0.1], [-0.1, 1, 0.1], [0, 1, 0], 0]
/** Per move: how long it takes, how hard it hits (both times the weapon's own), and between which moments it can hit. */
const DO: Record<Kind, [number, number, number, number]> = {
  slash: [1, 1.27, 0.28, 0.8], chop: [1.15, 1.6, 0.28, 0.8], stab: [0.95, 3.2, 0.28, 0.8], spin: [1.7, 0.45, 0.18, 0.95], uppercut: [1.05, 2.6, 0.3, 0.8], flurry: [1.35, 1.95, 0.14, 0.82], slam: [1.5, 1.1, 0.5, 0.85], leap: [1.15, 1.26, 0.28, 0.8], grind: [1.5, 0.7, 0.24, 0.86],
  shoot: [1, 1.27, 0, 0], burst: [1.5, 0.47, 0, 0], spray: [1.6, 0.23, 0, 0], lob: [1.35, 3.2, 0, 0], beam: [1.75, 2.4, 0, 0], ram: [1, 1, 0.28, 0.8],
}
const FAR: readonly string[] = ['shoot', 'burst', 'spray', 'lob', 'beam']
/** Personality: seconds between combos, how much it circles, speed, chance to dodge, chance to jump in, how far it backs off between combos, how easily it falls. */
const TEMPER: Record<Temper, { rest: number; circle: number; speed: number; dodge: number; leap: number; gap: number; shaky: number }> = {
  rage: { rest: 0.05, circle: 0.2, speed: 1.12, dodge: 0, leap: 0.45, gap: 0, shaky: 1.1 }, calm: { rest: 0.3, circle: 0.6, speed: 1, dodge: 0.32, leap: 0.12, gap: 0.45, shaky: 1 }, sneaky: { rest: 0.16, circle: 1.15, speed: 1.15, dodge: 0.24, leap: 0.25, gap: 0.3, shaky: 1.1 },
  showoff: { rest: 0.2, circle: 0.5, speed: 1.04, dodge: 0.12, leap: 0.65, gap: 0.15, shaky: 1.05 }, brute: { rest: 0.2, circle: 0.2, speed: 0.88, dodge: 0, leap: 0.12, gap: 0, shaky: 0.62 }, coward: { rest: 0.14, circle: 0.7, speed: 1.12, dodge: 0.34, leap: 0.05, gap: 1.1, shaky: 1.1 },
}
/** The biggest pieces, for bumping into things. The small details are only for show. */
const solid = (l: Weapon['parts'], n: number) => l.map((p, i) => [p.size[0] * p.size[1] * p.size[2], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n).map(([, i]) => l[i])
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
function keyed(k: Key[], t: number): Key { for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const a = k[i - 1], b = k[i], u = (t - a[0]) / (b[0] - a[0]), s = u * u * (3 - 2 * u); return [t, mix(a[1], b[1], s), mix(a[2], b[2], s), mix(a[3], b[3], s), a[4] + (b[4] - a[4]) * s] } return k[k.length - 1] }

export class Fight {
  world: R.World; q: R.EventQueue; f: Fighter[] = []; shots: Shot[] = []; zones: Zone[] = []; ev: Ev[] = []; t = 0
  over = false; winner = -1; overAt = 0
  vacuum: Vacuum | null = null; mines: { x: number; z: number; on: boolean }[] = []; falling: Falling[] = []; private tw: Set<string>; private g = 16; private spite: { t: number; i: number }[] = []; private nextAnvil = 2; private nextBolt = 2.6; private ripped = false
  private s: number; private own = new Map<number, [number, number]>(); private shotOf = new Map<number, Shot>(); private ground = -1; private v: { l: V3; a: V3 }[][] = []
  constructor(weapons: Weapon[], seed: number, twists: readonly (Twist | string)[] = []) {
    this.tw = new Set(twists); if (this.tw.has('moon')) this.g = 5
    this.s = seed | 0; this.world = new R.World({ x: 0, y: -this.g, z: 0 }); this.world.timestep = DT; this.world.numSolverIterations = 6; this.q = new R.EventQueue(true)
    this.ground = this.world.createCollider(R.ColliderDesc.cylinder(1, RADIUS).setTranslation(0, -1, 0).setFriction(0.9).setCollisionGroups(0x80000fff | 0)).handle
    // Outer wall of the pit, so nobody leaves the room.
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI; this.world.createCollider(R.ColliderDesc.cuboid(1.2, 6, 0.3).setTranslation(sin(a) * 8.4, 3, cos(a) * 8.4).setRotation({ x: 0, y: sin(a / 2), z: 0, w: cos(a / 2) }).setFriction(0.1).setRestitution(0.4).setCollisionGroups(0x80000fff | 0)) }
    weapons.forEach((w, i) => this.add(w, i, weapons.length)); this.furnish()
  }
  rnd() { this.s = (this.s + 0x6d2b79f5) | 0; let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  private groups(i: number) { return ((1 << (16 + i)) | (0x8fff & ~(1 << i))) | 0 }
  private add(w: Weapon, i: number, n: number) {
    const a = (i / n) * 2 * PI + 0.6, x = sin(a) * 3.4, z = cos(a) * 3.4, fx = -sin(a), fz = -cos(a), rot = facing(fx, fz), g = this.groups(i), b: R.RigidBody[] = []
    const C = R.ColliderDesc, shapes: (() => R.ColliderDesc)[][] = [
      [() => C.cuboid(0.15, 0.12, 0.11)], [() => C.cuboid(0.2, 0.2, 0.13)], [() => (this.tw.has('heads') ? C.ball(0.3).setTranslation(0, 0.13, 0) : C.ball(0.17))],
      [() => C.capsule(0.09, 0.065)], [() => C.capsule(0.1, 0.062)], [() => C.capsule(0.09, 0.065)], [() => C.capsule(0.1, 0.062)],
      [() => C.capsule(0.13, 0.085)], [() => C.capsule(0.12, 0.07), () => C.cuboid(0.06, 0.04, 0.12).setTranslation(0, -0.23, 0.05)], [() => C.capsule(0.13, 0.085)], [() => C.capsule(0.12, 0.07), () => C.cuboid(0.06, 0.04, 0.12).setTranslation(0, -0.23, 0.05)],
    ]
    const mk = (p: V3, m: number, com: V3, I: number, damp: number) => this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p[0], p[1], p[2]).setRotation({ x: rot[0], y: rot[1], z: rot[2], w: rot[3] }).setAdditionalMassProperties(m, { x: com[0], y: com[1], z: com[2] }, { x: I, y: I, z: I }, { x: 0, y: 0, z: 0, w: 1 }).setAngularDamping(damp).setLinearDamping(0.05).setCanSleep(false))
    const put = (d: R.ColliderDesc, body: R.RigidBody, p: number) => { const c = this.world.createCollider(d.setDensity(0).setCollisionGroups(g).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), body); this.own.set(c.handle, [i, p]) }
    BODY.forEach((d, p) => { const o = turn(rot, d.at), body = mk([x + o[0], o[1], z + o[2]], d.m, [0, 0, 0], d.i, 1.2); for (const s of shapes[p]) put(s().setFriction(p >= ULEG_R ? 0.35 : 0.7).setRestitution(0.1), body, p); b.push(body) })
    const hand = b[FARM_R].translation(), h = turn(rot, HAND), mid = w.reach * 0.45
    const wb = mk([hand.x + h[0], hand.y + h[1], hand.z + h[2]], w.mass, [0, mid, 0], Math.max(0.05, (w.mass * w.reach * w.reach) / 9), 0.6)
    for (const p of solid(w.parts, 12)) { const [a1, b1, c1] = p.size.map((s) => s / 2), d = p.s === 'ball' || p.s === 'spikes' || p.s === 'eyes' ? C.ball((a1 + b1 + c1) / 3) : C.cuboid(a1, b1, c1); put(d.setTranslation(...p.at).setRotation({ x: p.q[0], y: p.q[1], z: p.q[2], w: p.q[3] }).setFriction(0.4).setRestitution(0.2), wb, WEAPON) }
    b.push(wb)
    const block = (parts: Weapon['parts'], body: R.RigidBody, id: number) => { for (const p of solid(parts, 8)) { const [a1, b1, c1] = p.size.map((s) => s / 2); put(C.cuboid(a1, b1, c1).setTranslation(...p.at).setRotation({ x: p.q[0], y: p.q[1], z: p.q[2], w: p.q[3] }).setFriction(0.4).setRestitution(0.2), body, id) } }
    if (w.off) { const l = b[FARM_L].translation(), h2 = turn(rot, HAND), o = w.off, m = o.kind === 'shield' ? 3 : 2, ob = mk([l.x + h2[0], l.y + h2[1], l.z + h2[2]], m, [0, o.kind === 'shield' ? 0 : o.reach * 0.45, 0], this.offI(w), 0.8); block(o.parts, ob, OFF); b.push(ob) }
    let pet: Pet | null = null
    if (w.pet) { const o = turn(rot, [0.9, 0, 0.1]), pb = mk([x + o[0], w.pet.move === 'fly' ? 1.5 : w.pet.r + 0.02, z + o[2]], 9, [0, 0, 0], 0.16, 1.5); put(C.ball(w.pet.r).setFriction(0.2), pb, PET); pet = { b: pb, hp: 26, cd: 1 + this.rnd(), t: this.rnd() * 5, fx, fz, dead: false, r: w.pet.r } }
    const o3 = (v: V3) => ({ x: v[0], y: v[1], z: v[2] }), j = b.map((body, p) => (p === 0 ? null : this.world.createImpulseJoint(p === WEAPON ? R.JointData.spherical(o3(HAND), o3([0, 0, 0])) : p === OFF ? R.JointData.spherical(o3(HAND), o3(w.off!.kind === 'shield' ? [0, 0, -0.07] : [0, 0, 0])) : R.JointData.spherical(o3(BODY[p].par), o3(BODY[p].self)), b[PARENT[p]], body, true)))
    this.f.push({ i, w, hp: 100, b, j, gone: b.map(() => false), limb: [999, 90, 46, 15, 12, 14, 11, 19, 14, 19, 14, 999, 999], spat: 0, up: 1, down: 0, atk: null, cd: 0.7 + this.rnd() * 0.5, fx, fz, foe: -1, stride: this.rnd() * 6, side: this.rnd() < 0.5 ? 1 : -1, think: 0, burn: 0, ice: 0, shock: 0, poison: 0, goo: 0, swarm: 0, bleed: 0, lastBy: -1, dead: false, deadAt: 0, how: null, shield: w.off?.kind === 'shield' ? w.off.hp : 0, plate: Array.from({ length: 13 }, (_, p) => (w.armor?.on.includes(p) ? w.armor.hp : 0)), step: 0, back: false, cast: null, magic: 1.8 + this.rnd() * 1.6, pet, beam: null })
    this.v.push(b.map(() => ({ l: [0, 0, 0], a: [0, 0, 0] })))
  }
  private offI(w: Weapon) { return w.off!.kind === 'shield' ? 0.12 : Math.max(0.04, (2 * w.off!.reach * w.off!.reach) / 9) }
  /** Is this piece still connected to the hips? */
  on(f: Fighter, p: number): boolean { for (; p > 0; p = PARENT[p]) if (!f.j[p] || f.gone[p]) return false; return !f.gone[0] }
  armed(f: Fighter) { return this.on(f, WEAPON) }
  pos(f: Fighter, p: number): V3 { const t = f.b[p].translation(); return [t.x, t.y, t.z] }
  legs(f: Fighter) { return (this.on(f, LLEG_R) ? 1 : 0) + (this.on(f, LLEG_L) ? 1 : 0) }

  step() {
    this.t += DT
    for (const f of this.f) { if (!f.dead) { this.mind(f); this.status(f) } else f.beam = null; this.drive(f); if (f.pet) this.petMind(f, f.pet) }
    this.room(); this.magic()
    for (const s of this.shots) if (s.on && (s.t += DT) > s.life) this.drop(s)
    for (const f of this.f) f.b.forEach((b, p) => { if (f.gone[p]) return; const l = b.linvel(), a = b.angvel(), v = this.v[f.i][p]; v.l = [l.x, l.y, l.z]; v.a = [a.x, a.y, a.z] })
    this.world.step(this.q)
    const pairs: [number, number][] = []
    this.q.drainCollisionEvents((a, b, start) => { if (start) pairs.push([a, b]) })
    for (const [a, b] of pairs) this.touch(a, b)
    this.pit(); this.finish()
  }
  // ---- deciding ----
  private mind(f: Fighter) {
    const me = this.pos(f, PELVIS)
    if (f.foe < 0 || this.f[f.foe].dead || (f.think -= DT) <= 0) {
      f.think = 1.5 + this.rnd(); let best = 1e9; f.foe = -1
      for (const o of this.f) if (o !== f && !o.dead) { const p = this.pos(o, PELVIS), d = len(p[0] - me[0], 0, p[2] - me[2]) + this.rnd() * 1.5; if (d < best) { best = d; f.foe = o.i } }
      if (this.rnd() < 0.4) f.side = -f.side
    }
    const armed = this.armed(f), legs = this.legs(f)
    let vx = 0, vz = 0
    if (f.foe >= 0) {
      const o = this.pos(this.f[f.foe], CHEST), dx = o[0] - me[0], dz = o[2] - me[2], d = len(dx, 0, dz) || 1, nx = dx / d, nz = dz / d
      const spin = f.atk?.kind === 'spin', rate = f.atk && !spin ? 5 : 9
      if (!spin && f.up > 0.3) { f.fx += (nx - f.fx) * rate * DT; f.fz += (nz - f.fz) * rate * DT; const l = len(f.fx, 0, f.fz); if (l < 0.05) { f.fx = nz; f.fz = -nx } else { f.fx /= l; f.fz /= l } }
      const tm = TEMPER[f.w.temper], next: Kind = f.atk ? f.atk.kind : armed ? f.w.moves[f.step % f.w.moves.length] : 'ram', shoot = armed && FAR.includes(next), near = shoot ? (next === 'spray' ? 2.1 : 3.6) : armed ? (next === 'grind' ? 0.3 : 0.42) + f.w.reach * 0.72 : 0.7, want = near + (f.cd > 0.1 && !f.atk && !shoot ? tm.gap : 0)
      const go = clamp((d - want) * 2.2, -1, 1), circle = f.atk ? 0.15 : tm.circle
      let sp = (armed ? 3.3 : 4) * tm.speed * (1.12 - f.w.mass * 0.05) * (1 - (f.w.armor?.weight ?? 0) * 0.14); if (f.atk) sp *= f.atk.kind === 'spin' ? 1 : 0.8
      vx = (nx * go + nz * circle * f.side) * sp; vz = (nz * go - nx * circle * f.side) * sp
      // Keep off the edge, but not perfectly.
      const r = len(me[0], 0, me[2]); if (r > RADIUS - 2) { const k = (r - RADIUS + 2) * 3.2; vx -= (me[0] / r) * k; vz -= (me[2] / r) * k }
      f.cd -= DT * (f.ice > 0 ? 0.6 : 1)
      if (f.w.spell && !f.cast && !f.atk && (f.magic -= DT) <= 0 && f.up > 0.8 && f.down <= 0 && f.shock <= 0 && d < 8 && this.on(f, UARM_L)) { f.cast = { t: 0, done: false }; f.magic = 4.4 + this.rnd() * 1.8; this.ev.push({ k: 'cast', i: f.i }) }
      if (f.cast) { f.cast.t += DT; if (!f.cast.done && f.cast.t > 0.45) { f.cast.done = true; this.spell(f, this.f[f.foe]) } if (f.cast.t > 0.75) f.cast = null }
      if (!f.atk && !f.cast && f.cd <= 0 && f.up > 0.75 && f.down <= 0 && f.shock <= 0 && d < (next === 'spray' ? 3 : shoot ? 8 : near + (next === 'slam' || next === 'leap' ? 1.1 : 0.55))) {
        const kind = next, leap = legs === 2 && (kind === 'slam' || kind === 'leap' || ((kind === 'chop' || kind === 'slash' || kind === 'ram') && this.rnd() < tm.leap)), foe = this.f[f.foe]
        f.back = kind === 'slash' && !f.back; f.atk = { kind, back: f.back, shots: 0, t: 0, dur: (armed ? f.w.time : 0.7) * DO[kind][0] * (this.tw.has('caffeine') ? 0.55 : 1), hit: [], hit2: [], last: 0, leap, fired: false, side: this.rnd() < 0.5 ? 1 : -1 }
        // The other one may see it coming and jump aside.
        if (!shoot && !foe.atk && foe.up > 0.8 && foe.down <= 0 && this.legs(foe) === 2 && foe.shock <= 0 && this.rnd() < TEMPER[foe.w.temper].dodge) { const k = this.rnd() < 0.5 ? 1 : -1; for (let p = 0; p < foe.b.length; p++) if (this.on(foe, p)) this.push(foe, p, [nx * 2.2 + nz * k * 3.4, 1.9, nz * 2.2 - nx * k * 3.4]); foe.cd = 0.1; this.ev.push({ k: 'dodge', i: foe.i, at: this.pos(foe, PELVIS) }) }
        this.ev.push({ k: 'swing', i: f.i, heavy: f.w.mass })
      }
      const a = f.atk
      if (a) {
        const was = a.t; a.t += (DT / a.dur) * (f.ice > 0 ? 0.65 : 1)
        const launch = a.kind === 'spin' ? 0.2 : 0.3
        if (was < launch && a.t >= launch) { const up = a.kind === 'slam' ? 5.6 : a.leap ? 4.6 : 0.6, fwd = a.kind === 'ram' ? 5.5 : a.kind === 'leap' ? 5 : a.leap ? 3.4 : a.kind === 'spin' ? 1 : 2.2; if (!shoot) for (let p = 0; p < 11; p++) if (this.on(f, p)) this.push(f, p, [nx * fwd, up, nz * fwd]) }
        if (a.kind === 'spin') { const w = 15 * DT * (a.t > 0.15 && a.t < 0.92 ? 1 : 0.4) * a.side, c = cos(w), s = sin(w), x = f.fx * c + f.fz * s; f.fz = f.fz * c - f.fx * s; f.fx = x; if (a.t - a.last > 0.22) { a.last = a.t; a.hit = []; a.hit2 = [] } }
        this.volley(f, a, o)
        if (a.kind === 'flurry' && a.shots < 2 && a.t > (a.shots ? 0.54 : 0.3)) { a.shots++; a.hit = []; a.hit2 = [] }
        if (a.kind === 'slam' && !a.fired && a.t > 0.68 && me[1] < 1.3) { a.fired = true; const t = this.tip(f, 0.8), l = len(t[0], 0, t[2]); if (armed && l < RADIUS) this.burst(f, [t[0], 0.05, t[2]], 1.7, f.w.dmg * 0.55, this.src(f), 'slam') }
        if (a.kind === 'grind' && armed && a.t > 0.24 && a.t < 0.86 && a.t - a.last > 0.07) this.grind(f, a)
        f.beam = null; if (a.kind === 'beam' && armed && a.t > 0.36 && a.t < 0.8) this.beam(f, a, o)
        if (a.t >= 1) { f.atk = null; f.cast = null; f.step++; const more = armed && f.step % f.w.moves.length !== 0; f.cd = more ? 0.03 + this.rnd() * 0.1 : tm.rest + 0.12 + this.rnd() * 0.35 }
      }
    }
    if (f.cd > 0 && this.tw.has('caffeine')) f.cd -= DT
    if (!f.atk) f.beam = null
    const grip = f.up * (f.goo > 0 ? 0.35 : 1) * (f.ice > 0 ? 0.55 : 1) * (legs === 2 ? 1 : legs ? 0.7 : 0.35)
    const low = me[1] < 1.35 && len(me[0], 0, me[2]) < RADIUS + 0.15
    if (low && f.up > 0.25) {
      const v = f.b[PELVIS].linvel(), k = (this.tw.has('ice') ? 2.2 : 9) * DT * f.up, ax = clamp(vx * grip - v.x, -4, 4) * k, az = clamp(vz * grip - v.z, -4, 4) * k
      for (let p = 0; p < f.b.length; p++) if (this.on(f, p)) this.push(f, p, [ax, 0, az])
      // Hold the hips up. Without a leg it hops, without both it drags itself along.
      let m = 0; for (let p = 0; p < f.b.length; p++) if (this.on(f, p)) m += f.b[p].mass()
      f.stride += len(v.x, 0, v.z) * DT * 3.1 + DT * 0.6
      const hop = legs === 1 ? Math.max(0, sin(f.stride * 2.4)) * 0.14 : 0, h = (legs ? 0.96 : 0.36) + hop + sin(f.stride * 2) * 0.02 + (this.over ? Math.max(0, sin(this.t * 9)) * 0.1 : 0) - (f.atk && f.atk.t < 0.35 ? 0.09 : 0)
      const F = clamp(this.g + (h - me[1]) * 190 - v.y * 22, 0, 62) * m * DT * Math.min(1, f.up * 1.3)
      f.b[PELVIS].applyImpulse({ x: 0, y: F * 0.6, z: 0 }, true); if (this.on(f, CHEST)) f.b[CHEST].applyImpulse({ x: 0, y: F * 0.4, z: 0 }, true)
    }
    if (f.down > 0) { f.down -= DT; f.up = Math.max(0.03, f.up - DT * 9) } else f.up = Math.min(1, f.up + DT * 1.7)
  }
  private status(f: Fighter) {
    const tick = (k: 'burn' | 'poison' | 'swarm' | 'bleed', dps: number, how: How) => { if (f[k] > 0 && !f.dead) { f[k] -= DT; f.hp -= dps * DT; if (f.hp <= 0) this.die(f, f.lastBy, how, this.pos(f, CHEST)) } }
    tick('burn', 2.3, 'burned'); tick('poison', 2.1, 'poisoned'); tick('swarm', 1.9, 'stung'); tick('bleed', 2.4, 'bled out')
    f.ice -= DT; f.goo -= DT
    if (f.shock > 0) { f.shock -= DT; for (let p = 1; p < 11; p++) if (this.on(f, p)) { const k = BODY[p].i * 9; f.b[p].applyTorqueImpulse({ x: (this.rnd() - 0.5) * k, y: (this.rnd() - 0.5) * k, z: (this.rnd() - 0.5) * k }, true) } }
  }
  // ---- muscles ----
  private drive(f: Fighter) {
    const live = !f.dead, up = live ? f.up : 0, base = facing(f.fx, f.fz), legs = this.legs(f)
    const won = this.over && live, poses = f.atk && (f.atk.back ? BACK : MOVES[f.atk.kind]), k = poses ? keyed(poses, Math.min(1, f.atk!.t)) : won ? CHEER : GUARD, strike = !!f.atk && f.atk.t > 0.3 && f.atk.t < 0.75
    const v = f.b[PELVIS].linvel(), sp = Math.min(1, len(v.x, 0, v.z) / 3), fwd = clamp((v.x * f.fx + v.z * f.fz) / 3, -1, 1), air = live && this.pos(f, PELVIS)[1] > 1.2
    const s = sin(f.stride * 2.4), c = cos(f.stride * 2.4), flail = f.swarm > 0 || f.burn > 0.4 ? 1 : 0
    const lean = legs ? 0.1 + fwd * 0.14 + (f.atk?.kind === 'ram' ? 0.75 : strike ? 0.22 : 0) : 1.1
    const breathe = sin(this.t * 3 + f.i) * 0.04
    const set = (p: number, local: Q, w: number, zeta = 1) => { if (this.on(f, p)) this.torque(f.b[p], BODY[p].i, mul(base, local), w, zeta, up) }
    if (up > 0.02) {
      set(PELVIS, mul(rotY(k[4] * 0.35), rotX(lean * 0.4)), 24)
      set(CHEST, mul(rotY(k[4]), rotX(lean + breathe)), 26)
      set(HEAD, mul(rotY(k[4] * 0.2), rotX(lean * 0.35 - breathe)), 20)
      const tw = strike ? 44 : 28
      set(UARM_R, aim(k[1], -1), tw); set(FARM_R, aim(k[2], -1), tw)
      const wave = sin(this.t * 17 + f.i), off = this.on(f, OFF) ? f.w.off! : null, magic = f.cast ? Math.min(1, f.cast.t * 4) : 0
      const m2 = off?.kind === 'weapon' ? (f.atk && !FAR.includes(f.atk.kind) ? keyed(MOVES[f.atk.kind], Math.max(0, Math.min(1, f.atk.t - 0.1))) : won ? CHEER : GUARD) : null, mir = (d: V3): V3 => [-d[0], d[1], d[2]]
      set(UARM_L, aim(won ? [0.5, 0.9 + sin(this.t * 9) * 0.25, 0.1] : magic ? [0.4, 0.75, 0.55] : m2 ? mir(m2[1]) : off ? [0.4, strike ? -0.7 : -0.45, 0.65] : flail ? [0.6, 0.9 + wave * 0.5, 0.2] : air ? [0.9, 0.5, 0.2] : [0.55, -0.75, 0.3 - s * 0.35 * sp - k[4] * 0.25], -1), 22)
      set(FARM_L, aim(won ? [0.1, 1, 0.1] : magic ? [0.1, 0.9, 0.5] : m2 ? mir(m2[2]) : off ? [strike ? 0.3 : -0.45, 0.3, 0.85] : flail ? [0.3 - wave * 0.5, 1, 0.3] : air ? [0.8, 0.7, 0.4] : [0.05, 0.35, 0.9], -1), 22)
      const leg = (sw: number, li: number, o: number) => { const th = air ? -0.7 + o * 0.5 : -sw * 0.75 * sp * (fwd < -0.2 ? -1 : 1) - 0.12, kn = air ? 1.1 : 0.2 + Math.max(0, li) * 1.25 * sp; return [mul(rotY(o * 0.12), rotX(th)), mul(rotY(o * 0.12), rotX(th + kn))] as const }
      const [ur, lr] = leg(s, c, -1), [ul, ll] = leg(-s, -c, 1)
      if (legs) { set(ULEG_R, ur, 24); set(LLEG_R, lr, 24); set(ULEG_L, ul, 24); set(LLEG_L, ll, 24) }
      if (this.on(f, WEAPON)) { const w = f.w; this.torque(f.b[WEAPON], Math.max(0.05, (w.mass * w.reach * w.reach) / 9), mul(base, aim(k[3], 1)), strike ? 42 : 26, 1, up) }
      if (off) this.torque(f.b[OFF], this.offI(f.w), mul(base, m2 ? aim(mir(m2[3]), 1) : rotY(strike ? 0.5 : -0.1)), 30, 1, up)
    }
    // Joints that bend too far push back, so limp bodies fold like bodies.
    for (let p = 1; p < 11; p++) if (f.j[p] && !f.gone[p] && !f.gone[PARENT[p]] && up < 0.5) {
      const a = turn(f.b[PARENT[p]].rotation(), [0, 1, 0]), b = turn(f.b[p].rotation(), [0, 1, 0]), d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], lim = p === HEAD || p === CHEST ? 0.62 : 0.05
      if (d < lim) { const x = b[1] * a[2] - b[2] * a[1], y = b[2] * a[0] - b[0] * a[2], z = b[0] * a[1] - b[1] * a[0], m = BODY[p].i * 170 * (lim - d) * DT; f.b[p].applyTorqueImpulse({ x: x * m, y: y * m, z: z * m }, true); f.b[PARENT[p]].applyTorqueImpulse({ x: -x * m, y: -y * m, z: -z * m }, true) }
    }
  }
  private torque(b: R.RigidBody, I: number, want: Q, w: number, zeta: number, k: number) {
    const r = b.rotation(), a = b.angvel(), e = mul(want, [-r.x, -r.y, -r.z, r.w]), s = (e[3] < 0 ? -2 : 2) * w * w * DT * I * k, d = 2 * zeta * w * DT * I * k
    b.applyTorqueImpulse({ x: e[0] * s - a.x * d, y: e[1] * s - a.y * d, z: e[2] * s - a.z * d }, true)
  }
  /** Changes speed by v, whatever the weight. */
  private push(f: Fighter, p: number, v: V3) { if (f.gone[p]) return; const m = f.b[p].mass(); f.b[p].applyImpulse({ x: v[0] * m, y: v[1] * m, z: v[2] * m }, true) }
  // ---- shooting ----
  /** Shots of the ranged moves, each at its moment. */
  private volley(f: Fighter, a: Attack, o: V3) {
    const [n, from, gap] = a.kind === 'shoot' ? [1, 0.5, 1] : a.kind === 'burst' ? [3, 0.3, 0.19] : a.kind === 'spray' ? [11, 0.24, 0.056] : a.kind === 'lob' ? [1, 0.53, 1] : [0, 0, 0]
    if (a.shots >= n || a.t < from + a.shots * gap || !this.armed(f)) return
    a.shots++; const am = f.w.ammo; if (!am) return
    const q = f.b[WEAPON].rotation(), t = f.b[WEAPON].translation(), tip = turn(q, [0, f.w.reach + 0.05, 0]), at: V3 = [t.x + tip[0], t.y + tip[1], t.z + tip[2]], hit = this.dmg(f, a)
    let d: V3 = [o[0] - at[0], o[1] - at[1], o[2] - at[2]]; const l = len(...d) || 1
    if (a.kind === 'lob') { const h = len(d[0], 0, d[2]) || 1, up = 0.9, T = Math.max(0.35, up), k = (0.94 + this.rnd() * 0.12) / T; this.launch(f, at, [d[0] * k, (d[1] - 0.5) / T + this.g * T * 0.5, d[2] * k], { ...am, r: am.r * 1.35 }, hit, this.src(f), 1.1, -1, false, 3, true); d = [d[0] / h, 0.6, d[2] / h] }
    else {
      const sp = a.kind === 'spray' ? 11 : 19, many = a.kind === 'shoot' ? am.n : 1, w = a.kind === 'spray' ? 0.2 : many > 1 ? 0.13 : a.kind === 'burst' ? 0.09 : 0.05; d = [d[0] / l, d[1] / l + (l * this.g) / (2 * sp * sp), d[2] / l]
      for (let i = 0; i < many; i++) this.launch(f, at, [(d[0] + (this.rnd() - 0.5) * 2 * w) * sp, (d[1] + (this.rnd() - 0.5) * w) * sp, (d[2] + (this.rnd() - 0.5) * 2 * w) * sp], a.kind === 'spray' ? { ...am, r: am.r * 0.7 } : am, hit / Math.max(1, many * 0.72), this.src(f), (a.kind === 'spray' ? 0.22 : a.kind === 'burst' ? 0.5 : 0.8) / Math.sqrt(many), -1, false, a.kind === 'spray' ? 0.42 : 3)
    }
    this.ev.push({ k: 'shot', i: f.i, at, dir: d }); const back = a.kind === 'spray' ? 0.08 : a.kind === 'burst' ? 0.35 : 0.7; for (let p = 0; p < 11; p++) if (this.on(f, p)) this.push(f, p, [-d[0] * back, 0.1 * back, -d[2] * back])
  }
  /** A clean hit of this attack. */
  private dmg(f: Fighter, a: Attack) { return a.kind === 'ram' ? 9 : f.w.dmg * DO[a.kind][0] * DO[a.kind][1] }
  /** Chainsaws and drills: hurts whatever is along the blade, again and again. */
  private grind(f: Fighter, a: Attack) {
    const t = this.tip(f, 1), m = this.tip(f, 0.45); let far = 0.3, who: Fighter | null = null, part = -1
    for (const e of this.f) if (e !== f && !e.dead) for (let p = 0; p < 11; p++) { if (!this.on(e, p)) continue; const c = this.pos(e, p); for (let k = 0; k < 4; k++) { const u = k / 3, d = len(m[0] + (t[0] - m[0]) * u - c[0], m[1] + (t[1] - m[1]) * u - c[1], m[2] + (t[2] - m[2]) * u - c[2]) - (p === CHEST ? 0.08 : 0); if (d < far) { far = d; who = e; part = p } } }
    if (!who) return; a.last = a.t; if (who.shield > 0 && this.on(who, OFF) && this.rnd() < 0.5) return this.block(who, this.dmg(f, a) * 0.6, this.pos(who, OFF))
    this.hurt(who, part, f, this.pos(who, part), [f.fx * 0.4, 0.3, f.fz * 0.4], this.dmg(f, a), 0.12, this.src(f))
  }
  private launch(f: Fighter, at: V3, v: V3, ammo: Ammo, dmg: number, src: Src, force: number, home = -1, magic = false, life = 3, splash = false) {
    const b = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...at).setLinvel(v[0], v[1], v[2]).setAngvel({ x: this.rnd() * 9, y: this.rnd() * 9, z: this.rnd() * 9 }).setCcdEnabled(true).setCanSleep(false).setGravityScale(home >= 0 ? 0 : 1))
    const c = this.world.createCollider(R.ColliderDesc.ball(ammo.r).setDensity(0.6 / (4.19 * ammo.r * ammo.r * ammo.r)).setRestitution(0.5).setCollisionGroups(this.groups(f.i)).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), b), shot: Shot = { b, i: f.i, t: 0, on: true, ammo, dmg, src, home, force, magic, life, splash }
    this.shots.push(shot); this.shotOf.set(c.handle, shot)
  }
  /** A straight ray from the weapon that keeps hurting whatever it touches first. */
  private beam(f: Fighter, a: Attack, o: V3) {
    const t = f.b[WEAPON].translation(), q = f.b[WEAPON].rotation(), tip = turn(q, [0, f.w.reach, 0]), at: V3 = [t.x + tip[0], t.y + tip[1], t.z + tip[2]], w = turn(q, [0, 1, 0]), sway = sin(a.t * 16 + f.i) * 0.09
    let d: V3 = [o[0] - at[0], o[1] - 0.1 + sway * 3 - at[1], o[2] - at[2]]; const l = len(...d) || 1; d = [d[0] / l * 0.8 + w[0] * 0.2 + sway * d[2] / l, d[1] / l * 0.8 + w[1] * 0.2, d[2] / l * 0.8 + w[2] * 0.2 - sway * d[0] / l]; const n = len(...d) || 1; d = [d[0] / n, d[1] / n, d[2] / n]
    let far = 9, who: Fighter | null = null, part = -1
    for (const e of this.f) if (e !== f && !e.dead) for (let p = 0; p < e.b.length; p++) { if (e.gone[p] || p === WEAPON || (p === OFF && (e.w.off!.kind !== 'shield' || !this.on(e, OFF)))) continue; const c = this.pos(e, p), x = c[0] - at[0], y = c[1] - at[1], z = c[2] - at[2], k = x * d[0] + y * d[1] + z * d[2]; if (k < 0 || k > far) continue; const m = len(x - d[0] * k, y - d[1] * k, z - d[2] * k); if (m < (p === OFF ? 0.26 : p === CHEST ? 0.21 : p <= HEAD ? 0.17 : 0.11)) { far = k; who = e; part = p } }
    const end: V3 = [at[0] + d[0] * far, at[1] + d[1] * far, at[2] + d[2] * far]; f.beam = { a: at, b: end }
    if (!who || a.t - a.last < 0.07) return
    a.last = a.t; if (part === OFF) return this.block(who, this.dmg(f, a) / 9, end)
    this.hurt(who, part, f, end, d, this.dmg(f, a) / 9, 0.22, this.src(f))
  }
  private src(f: Fighter): Src { return { fx: f.w.effect, sharp: f.w.sharp, mass: f.w.mass } }
  // ---- spells ----
  private spell(f: Fighter, o: Fighter) {
    const s = f.w.spell!, src: Src = { fx: s.effect, sharp: 0.3, mass: 3 }, c = this.pos(f, CHEST), t = this.pos(o, CHEST), hand = this.pos(f, FARM_L), at: V3 = s.kind === 'nova' || s.kind === 'heal' ? [c[0], 0.3, c[2]] : s.kind === 'bolt' ? [hand[0], hand[1] + 0.2, hand[2]] : [t[0], 0, t[2]]
    this.ev.push({ k: 'spell', i: f.i, kind: s.kind, at, fx: s.effect, dur: s.kind === 'rain' ? 1.5 : s.kind === 'pull' ? 1.3 : 0.6 })
    if (s.kind === 'bolt') for (const k of [-1, 0, 1]) { const x = t[0] - at[0], z = t[2] - at[2], l = len(x, 0, z) || 1; this.launch(f, [at[0], at[1] + 0.1, at[2]], [(x / l) * 6 + (z / l) * k * 5, 3 + this.rnd() * 2, (z / l) * 6 - (x / l) * k * 5], s.item, s.power / 2.6, src, 0.5, o.i, true) }
    else if (s.kind === 'heal') { f.hp = Math.min(100, f.hp + s.power * 1.1); f.burn = f.poison = f.swarm = f.bleed = 0; this.ev.push({ k: 'heal', i: f.i }) }
    else if (s.kind === 'nova') this.burst(f, [c[0], 0.6, c[2]], 3.1, s.power * 0.95, src, 'nova')
    else this.zones.push({ kind: s.kind, t: 0, next: 0, at, by: f.i })
  }
  private burst(f: Fighter, at: V3, range: number, dmg: number, src: Src, kind: string) {
    this.ev.push({ k: 'boom', kind, at, fx: src.fx })
    for (const e of this.f) if (e !== f && !e.dead) { const p = this.pos(e, CHEST), x = p[0] - at[0], z = p[2] - at[2], l = len(x, 0, z) || 1; if (l < range) this.hurt(e, this.rnd() < 0.5 ? CHEST : ULEG_R + Math.floor(this.rnd() * 4), f, p, [(x / l) * 0.8, 0.6, (z / l) * 0.8], dmg, 1.1, src) }
  }
  private magic() {
    for (const s of this.shots) if (s.on && s.home >= 0) {
      const o = this.f[s.home]; if (o.dead || s.t < 0.12) continue; const t = s.b.translation(), v = s.b.linvel(), c = this.pos(o, CHEST), x = c[0] - t.x, y = c[1] - t.y, z = c[2] - t.z, l = len(x, y, z) || 1, k = Math.min(1, DT * 7)
      s.b.setLinvel({ x: v.x + ((x / l) * 11 - v.x) * k, y: v.y + ((y / l) * 11 - v.y) * k, z: v.z + ((z / l) * 11 - v.z) * k }, true)
    }
    for (const z of this.zones) {
      const f = this.f[z.by], s = f.w.spell!, src: Src = { fx: s.effect, sharp: 0.3, mass: 3 }; z.t += DT
      if (z.kind === 'rain' && z.t > z.next && z.t < 1.4) { z.next = z.t + 0.17; this.launch(f, [z.at[0] + (this.rnd() - 0.5) * 2, 6.5, z.at[2] + (this.rnd() - 0.5) * 2], [0, -7, 0], { ...s.item, r: s.item.r * 1.5 }, s.power / 2.2, src, 0.7, -1, true) }
      if (z.kind === 'strike' && z.t >= 0.55) { this.burst(f, z.at, 1.25, s.power * 1.35, src, 'strike'); z.t = 99 }
      if (z.kind === 'pull') { for (const e of this.f) if (e !== f) for (let p = 0; p < e.b.length; p++) { if (e.gone[p]) continue; const c = this.pos(e, p), x = z.at[0] - c[0], y = 1.4 - c[1], w = z.at[2] - c[2], l = len(x, y, w) || 1; if (l < 3.4) this.push(e, p, [(x / l) * 30 * DT, (y / l) * 32 * DT, (w / l) * 30 * DT]) } if (z.t >= 1.3) { this.burst(f, [z.at[0], 1.2, z.at[2]], 2.2, s.power * 1.1, src, 'pull'); z.t = 99 } }
    }
    this.zones = this.zones.filter((z) => z.t < 2)
  }
  // ---- pets ----
  private petMind(f: Fighter, p: Pet) {
    if (p.dead) return
    const t = p.b.translation(), v = p.b.linvel(), fly = f.w.pet!.move === 'fly', hop = f.w.pet!.move === 'hop'; p.t += DT; p.cd -= DT
    if (t.y < CHEW) { this.ev.push({ k: 'chew', i: f.i, part: PET, at: [t.x, t.y, t.z] }); p.dead = true; p.b.setEnabled(false); return }
    const foe = !f.dead && f.foe >= 0 ? this.f[f.foe] : null; let vx = 0, vz = 0
    if (foe && !foe.dead) {
      const c = this.pos(foe, CHEST), x = c[0] - t.x, z = c[2] - t.z, d = len(x, 0, z) || 1, sp = p.cd > 0.5 ? 1.8 : 4.6, dir = p.cd > 0.75 ? -0.5 : 1; p.fx += (x / d - p.fx) * 8 * DT; p.fz += (z / d - p.fz) * 8 * DT; const l = len(p.fx, 0, p.fz) || 1; p.fx /= l; p.fz /= l
      vx = (x / d) * sp * dir + (z / d) * 1.2; vz = (z / d) * sp * dir - (x / d) * 1.2
      if (d < 0.5 + p.r && p.cd <= 0) {
        p.cd = 1.15 + this.rnd() * 0.5; const list = fly ? [HEAD, CHEST, UARM_L, UARM_R] : [LLEG_L, LLEG_R, ULEG_L, ULEG_R], part = list[Math.floor(this.rnd() * 4)], n = this.on(foe, part) ? part : CHEST, at = this.pos(foe, n)
        this.ev.push({ k: 'bite', i: f.i, at, fx: f.w.pet!.effect }); this.hurt(foe, n, f, at, [x / d, 0.2, z / d], f.w.pet!.dmg, 0.45, { fx: f.w.pet!.effect, sharp: 0.45, mass: 1 }); p.b.applyImpulse({ x: (x / d) * 14, y: 22, z: (z / d) * 14 }, true)
      }
    }
    const r = len(t.x, 0, t.z); if (r > RADIUS - 1.2) { const k = (r - RADIUS + 1.2) * 5; vx -= (t.x / r) * k; vz -= (t.z / r) * k }
    const low = t.y < p.r + 0.12 && r < RADIUS, m = 9 * DT
    if (fly) { p.b.applyImpulse({ x: (vx - v.x) * 4 * m, y: (16 + (1.5 + sin(p.t * 4) * 0.12 - t.y) * 40 - v.y * 7) * m, z: (vz - v.z) * 4 * m }, true) }
    else if (low) { p.b.applyImpulse({ x: (vx - v.x) * 9 * m, y: 0, z: (vz - v.z) * 9 * m }, true); if (hop && foe && sin(p.t * 9) > 0.6) p.b.applyImpulse({ x: 0, y: 26, z: 0 }, true) }
    this.torque(p.b, 0.16, facing(p.fx, p.fz), 16, 1, 1)
  }
  private hurtPet(f: Fighter, dmg: number, at: V3, d: V3) { const p = f.pet; if (!p || p.dead) return; p.hp -= dmg; p.cd = Math.max(p.cd, 0.8); const k = 9 * 3.5; p.b.applyImpulse({ x: d[0] * k, y: d[1] * k + 20, z: d[2] * k }, true); if (p.hp <= 0) { p.dead = true; p.b.setEnabled(false) } this.ev.push({ k: 'pethit', i: f.i, at, dead: p.dead }) }
  private block(o: Fighter, dmg: number, at: V3) { o.shield -= dmg; const broke = o.shield <= 0; this.ev.push({ k: 'block', i: o.i, at, broke }); if (broke && o.j[OFF]) { this.cut(o, OFF); this.push(o, OFF, [(this.rnd() - 0.5) * 6, 5, (this.rnd() - 0.5) * 6]) } }
  private drop(s: Shot) { if (!s.on) return; s.on = false; for (let i = 0; i < s.b.numColliders(); i++) this.shotOf.delete(s.b.collider(i).handle); this.world.removeRigidBody(s.b) }
  // ---- hitting ----
  private touch(a: number, b: number) {
    const sa = this.shotOf.get(a), sb = this.shotOf.get(b)
    if (sa || sb) {
      const s = (sa ?? sb)!, o = this.own.get(sa ? b : a); if (!s.on) return
      // Something heavy that was thrown bursts on whatever it lands on.
      if (s.splash) { const t = s.b.translation(), v = s.b.linvel(), l = len(v.x, v.y, v.z) || 1; if (o && o[0] === s.i) return; if (o && o[1] < WEAPON && !this.f[o[0]].gone[o[1]]) this.hurt(this.f[o[0]], o[1], this.f[s.i], [t.x, t.y, t.z], [v.x / l, v.y / l, v.z / l], s.dmg, s.force, s.src); else this.burst(this.f[s.i], [t.x, t.y, t.z], 1.3, s.dmg * 0.5, s.src, 'lob'); this.drop(s); return }
      if (!o) return
      const f = this.f[o[0]]; if (s.i === f.i) return
      if (o[1] === PET || (o[1] === OFF && f.shield > 0)) { const t = s.b.translation(), v = s.b.linvel(), l = len(v.x, v.y, v.z) || 1; if (o[1] === PET) this.hurtPet(f, s.dmg, [t.x, t.y, t.z], [v.x / l, v.y / l, v.z / l]); else this.block(f, s.dmg, [t.x, t.y, t.z]); this.drop(s); return }
      if (o[1] >= WEAPON || f.gone[o[1]]) return
      const v = s.b.linvel(), t = s.b.translation(), l = len(v.x, v.y, v.z) || 1
      if (s.t < (s.magic ? 3 : 1.2)) this.hurt(f, o[1], this.f[s.i], [t.x, t.y, t.z], [v.x / l, v.y / l, v.z / l], s.dmg, s.force, s.src)
      if (s.splash || s.magic || s.src.fx !== 'bounce' || this.rnd() < 0.3) this.drop(s)
      return
    }
    const x = this.own.get(a), y = this.own.get(b)
    if (!x || !y) { const o = x ?? y; if (o && o[1] !== PET && (a === this.ground || b === this.ground)) { const v = this.v[o[0]][o[1]].l; if (o[1] !== PET && v[1] < -4.5 && !this.f[o[0]].gone[o[1]]) this.ev.push({ k: 'slam', at: this.pos(this.f[o[0]], o[1]), v: -v[1] }) } return }
    if (x[0] === y[0]) return
    for (const [p, q] of [[x, y], [y, x]]) if (q[1] === OFF && this.f[q[0]].shield > 0 && p[1] !== PET) return this.parry(p, q)
    if (x[1] === PET && y[1] === PET) return
    if (x[1] === WEAPON && y[1] === WEAPON) {
      const at = this.tip(this.f[x[0]], 0.7), v = this.speed(x[0], WEAPON, at), u = this.speed(y[0], WEAPON, at), r = len(v[0] - u[0], v[1] - u[1], v[2] - u[2])
      if (r > 5) { this.ev.push({ k: 'clash', at, v: r }); for (const o of [x, y]) { const f = this.f[o[0]]; if (!f.dead && f.atk && f.atk.t < 0.55 && this.rnd() < 0.35) f.atk.t = 0.66 } } return
    }
    this.weaponHit(x, y); this.weaponHit(y, x)
  }
  private tip(f: Fighter, k: number): V3 { const t = f.b[WEAPON].translation(), o = turn(f.b[WEAPON].rotation(), [0, f.w.reach * k, 0]); return [t.x + o[0], t.y + o[1], t.z + o[2]] }
  private speed(i: number, p: number, at: V3): V3 { const { l, a } = this.v[i][p], t = this.f[i].b[p].translation(), x = at[0] - t.x, y = at[1] - t.y, z = at[2] - t.z; return [l[0] + a[1] * z - a[2] * y, l[1] + a[2] * x - a[0] * z, l[2] + a[0] * y - a[1] * x] }
  private parry(p: [number, number], q: [number, number]) {
    const f = this.f[p[0]], o = this.f[q[0]], a = f.atk; if (f.dead || o.dead || !a || (p[1] !== WEAPON && p[1] !== OFF) || a.t < DO[a.kind][2] || a.t > DO[a.kind][3] || a.kind === 'grind' || FAR.includes(a.kind)) return
    const hit = p[1] === OFF ? a.hit2 : a.hit; if (hit.includes(o.i) || !this.on(o, OFF) || this.rnd() < 0.2) return
    hit.push(o.i); const at = this.pos(o, OFF); this.block(o, p[1] === OFF ? f.w.off!.dmg : this.dmg(f, a), at); const k = 0.5 + f.w.mass * 0.12; for (let i = 0; i < 11; i++) if (this.on(o, i)) this.push(o, i, [f.fx * k, 0.1, f.fz * k]); if (a.kind !== 'spin' && this.rnd() < 0.5) a.t = Math.max(a.t, 0.68)
  }
  private weaponHit(from: [number, number], to: [number, number]) {
    const f = this.f[from[0]], o = this.f[to[0]], a = f.atk, ram = a?.kind === 'ram'
    const second = from[1] === OFF, hit = second ? a?.hit2 : a?.hit
    if (from[1] === PET || f.dead || !a || !hit || (to[1] !== PET && o.gone[to[1]]) || to[1] === WEAPON || to[1] === OFF) return
    if (to[1] === PET ? hit.includes(PET + o.i) : hit.includes(o.i)) return
    if (ram ? from[1] > UARM_L : second ? f.w.off!.kind !== 'weapon' || !this.on(f, OFF) : from[1] !== WEAPON || !this.armed(f)) return
    if (a.t < DO[a.kind][2] || a.t > DO[a.kind][3] || a.kind === 'grind' || FAR.includes(a.kind)) return
    if (to[1] === PET) { if (!o.pet || o.pet.dead) return; const t = o.pet.b.translation(); hit.push(PET + o.i); return this.hurtPet(o, second ? f.w.off!.dmg : this.dmg(f, a), [t.x, t.y, t.z], [f.fx, 0.4, f.fz]) }
    const at = this.pos(o, to[1]), v = this.speed(f.i, from[1], at), u = this.v[o.i][to[1]].l, r: V3 = [v[0] - u[0], v[1] - u[1], v[2] - u[2]], l = len(...r)
    if (l < 2.2) return
    hit.push(o.i)
    const k = clamp(l / 9, 0.55, 1.45) * (a.leap && a.kind !== 'leap' && a.kind !== 'slam' ? 1.25 : 1)
    // Mostly the way the weapon moved, partly straight away from the attacker.
    const d: V3 = [r[0] / l + f.fx * 0.7, r[1] / l * 0.5 + 0.25 + (a.kind === 'uppercut' ? 1.5 : 0), r[2] / l + f.fz * 0.7], n = len(...d) || 1
    this.hurt(o, to[1], f, at, [d[0] / n, d[1] / n, d[2] / n], (second ? f.w.off!.dmg : this.dmg(f, a)) * k, (second ? 0.6 : a.kind === 'uppercut' ? 1.35 : a.kind === 'flurry' ? 0.55 : 1) * k, ram ? { fx: 'none', sharp: 0, mass: 2 } : second ? { fx: f.w.off!.effect, sharp: f.w.off!.sharp, mass: 2 } : this.src(f))
  }
  private hurt(f: Fighter, part: number, by: Fighter | null, at: V3, dir: V3, dmg: number, force: number, src: Src) {
    const { fx, sharp, mass } = src
    dmg *= (part === HEAD ? 1.55 : part >= UARM_R ? 0.85 : 1) * (0.85 + this.rnd() * 0.3) * (this.t > 45 ? 1 + (this.t - 45) / 9 : 1)
    if (this.tw.has('glass')) dmg *= 2; if (part === HEAD && this.tw.has('heads')) dmg *= 1.25; if (this.tw.has('moon')) force *= 1.35
    if (by && !by.dead && !f.dead && this.tw.has('drain')) { by.hp = Math.min(100, by.hp + dmg * 0.35); if (dmg > 9) this.ev.push({ k: 'heal', i: by.i }) }
    // Armor takes half of it, until that plate comes off.
    if (f.plate[part] > 0 && !f.dead) { dmg *= 0.5; f.plate[part] -= dmg; if (f.plate[part] <= 0) this.ev.push({ k: 'plate', i: f.i, part, at }) }
    this.ev.push({ k: 'hit', i: f.i, by: by?.i ?? -1, part, at, dir, dmg, sharp, fx })
    const kick = (0.6 + mass * 0.15 + dmg * 0.03) * force * (1.25 - sharp * 0.45) * (fx === 'bounce' ? 2.1 : fx === 'loud' ? 1.5 : 1) * (f.dead ? 1.5 : 1)
    for (let p = 0; p < 11; p++) if (this.on(f, p) === this.on(f, part)) this.push(f, p, [dir[0] * kick, dir[1] * kick * 0.6 + kick * 0.22, dir[2] * kick])
    this.push(f, part, [dir[0] * kick * 1.6, dir[1] * kick * 1.6 + 0.8, dir[2] * kick * 1.6])
    if (fx === 'explode' || fx === 'loud') this.blast(at, by, fx)
    if (f.dead) { if (!f.gone[part] && f.j[part] && part && sharp > 0.4) this.cut(f, part); return }
    // Arms and legs come off long before the robot gives up.
    if (this.over) return
    if (by) f.lastBy = by.i; f.hp -= dmg * (part >= UARM_R ? 0.3 : part === HEAD ? 0.55 : 0.5); f.limb[part] -= dmg * (1 + sharp * 1.7)
    f.up = Math.max(0.05, f.up - (dmg / 48 + kick * 0.06) * TEMPER[f.w.temper].shaky); if (kick > 3.4 / TEMPER[f.w.temper].shaky || dmg > 16 / TEMPER[f.w.temper].shaky || f.up < 0.3) f.down = 0.35 + this.rnd() * 0.5 + (fx === 'bounce' ? 0.2 : 0)
    if (f.down > 0 || dmg > 12) { f.atk = null; f.cd = Math.max(f.cd, 0.25) }
    if (fx === 'fire') f.burn = 2.4; if (fx === 'ice') f.ice = 2.4; if (fx === 'electric') f.shock = 0.75; if (fx === 'poison') f.poison = 3; if (fx === 'swarm') f.swarm = 2.7; if (fx === 'goo') f.goo = 3; if (fx === 'drain' && by && !by.dead) { by.hp = Math.min(100, by.hp + dmg * 0.24); this.ev.push({ k: 'heal', i: by.i }) }
    if (f.hp <= 0) { this.die(f, by?.i ?? -1, this.ending(f, part, sharp, fx), at, part); return }
    if (dmg > 6 && this.tw.has('butter') && this.armed(f) && this.rnd() < 0.3) { this.cut(f, WEAPON); this.push(f, WEAPON, [(this.rnd() - 0.5) * 7, 6, (this.rnd() - 0.5) * 7]); this.ev.push({ k: 'clash', at, v: 6 }) }
    const limb = part >= UARM_R && part < WEAPON
    if (limb && f.limb[part] <= 0 && f.j[part]) { this.cut(f, part); f.bleed += 1.2 }
  }
  private ending(f: Fighter, part: number, sharp: number, fx: string): How {
    if (fx === 'explode') return 'exploded'; if (fx === 'ice') return 'shattered'
    if (sharp > 0.42) return part === HEAD || this.rnd() < 0.5 ? (this.on(f, HEAD) ? 'beheaded' : 'halved') : 'halved'
    return part === HEAD || this.rnd() < 0.55 ? 'popped' : 'beaten'
  }
  private blast(at: V3, by: Fighter | null, fx: string) {
    this.ev.push({ k: 'blast', at, fx })
    for (const f of this.f) for (let p = 0; p < f.b.length; p++) { if (f.gone[p]) continue; const t = this.pos(f, p), x = t[0] - at[0], y = t[1] - at[1] + 0.4, z = t[2] - at[2], d = len(x, y, z) || 1; if (d < 2.6) { const k = (2.6 - d) * (fx === 'loud' ? 0.8 : 1.35) * (f === by ? 0.35 : 1); this.push(f, p, [(x / d) * k, (y / d) * k, (z / d) * k]) } }
  }
  private cut(f: Fighter, p: number) {
    const j = f.j[p]; if (!j) return
    const o = turn(f.b[p].rotation(), p >= WEAPON ? [0, 0, 0] : BODY[p].self), t = this.pos(f, p), at: V3 = [t[0] + o[0], t[1] + o[1], t[2] + o[2]]
    this.world.removeImpulseJoint(j, true); f.j[p] = null
    if (p >= WEAPON) return
    this.ev.push({ k: 'cut', i: f.i, part: p, at }); const s = 2.2 + this.rnd() * 2; this.push(f, p, [(this.rnd() - 0.5) * s, s, (this.rnd() - 0.5) * s]); const k = BODY[p].i * 14
    f.b[p].applyTorqueImpulse({ x: (this.rnd() - 0.5) * k, y: (this.rnd() - 0.5) * k, z: (this.rnd() - 0.5) * k }, true)
  }
  private remove(f: Fighter, p: number) { if (f.gone[p]) return; for (let c = 1; c < f.b.length; c++) if (f.j[c] && (c === p || PARENT[c] === p)) { this.world.removeImpulseJoint(f.j[c]!, true); f.j[c] = null } f.gone[p] = true; f.b[p].setEnabled(false) }
  private die(f: Fighter, by: number, how: How, at: V3, part = CHEST) {
    if (f.dead) return
    f.dead = true; f.cast = null; f.hp = 0; f.deadAt = this.t; f.how = how; f.atk = null; if (this.tw.has('spite')) this.spite.push({ t: this.t + 0.7, i: f.i }); this.ev.push({ k: 'die', i: f.i, by, how, at })
    if (how === 'beheaded') { this.cut(f, HEAD); this.push(f, HEAD, [0, 4, 0]) }
    if (how === 'halved') { this.cut(f, CHEST); this.push(f, CHEST, [(this.rnd() - 0.5) * 3, 4.5, (this.rnd() - 0.5) * 3]) }
    if (how === 'popped' && !f.gone[HEAD]) { this.ev.push({ k: 'pop', i: f.i, at: this.pos(f, HEAD) }); this.remove(f, HEAD) }
    if (how === 'exploded' || how === 'shattered') { const c = this.pos(f, CHEST); for (let p = 1; p < 11; p++) { this.cut(f, p); if (f.gone[p]) continue; const t = this.pos(f, p), k = how === 'exploded' ? 7 : 3.4; this.push(f, p, [(t[0] - c[0]) * k * 2 + (this.rnd() - 0.5) * k, k * (0.4 + this.rnd() * 0.8), (t[2] - c[2]) * k * 2 + (this.rnd() - 0.5) * k]) } }
    if (how === 'beaten') for (let p = 0; p < 3; p++) this.push(f, p, [0, 4, 0])
    if (part !== WEAPON && this.rnd() < 0.8) { this.cut(f, WEAPON); if (f.j[OFF]) this.cut(f, OFF) }
  }
  // ---- twists ----
  private furnish() {
    if (this.tw.has('roomba')) { const b = this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.09, 0)); this.world.createCollider(R.ColliderDesc.cylinder(0.08, 0.32).setFriction(0.2).setCollisionGroups(0x80000fff | 0), b); this.vacuum = { b, x: 0, z: 0, a: 0, vx: 0, vz: 0, cd: 1 } }
    if (this.tw.has('mines')) for (let i = 0; i < 7; i++) { const a = ((i + this.rnd() * 0.7) / 7) * 2 * PI, r = 0.7 + this.rnd() * 3.9; this.mines.push({ x: sin(a) * r, z: cos(a) * r, on: true }) }
  }
  /** Everything the room itself does to people. */
  private room() {
    if (!this.ripped && this.t > 0.3) { this.ripped = true; for (const f of this.f) { if (this.tw.has('leg')) this.cut(f, this.rnd() < 0.5 ? ULEG_R : ULEG_L); if (this.tw.has('arm')) this.cut(f, UARM_L) } }
    const plain: Src = { fx: 'none', sharp: 0, mass: 5 }, up: V3 = [0, 1, 0]
    if (this.tw.has('pit')) for (const f of this.f) for (let p = 0; p < f.b.length; p++) if (!f.gone[p]) { const c = this.pos(f, p), r = len(c[0], 0, c[2]); if (r > 0.3 && c[1] > -0.5) this.push(f, p, [(c[0] / r) * 6 * DT, 0, (c[2] / r) * 6 * DT]) }
    const v = this.vacuum
    if (v) {
      let best = 1e9, tx = 0, tz = 0; for (const f of this.f) if (!f.dead) { const c = this.pos(f, PELVIS), d = len(c[0] - v.x, 0, c[2] - v.z); if (d < best) { best = d; tx = c[0]; tz = c[2] } }
      const x = tx - v.x, z = tz - v.z, l = len(x, 0, z) || 1, flee = v.cd > 0.5 ? -0.8 : 1, k = 3.2 * DT; v.vx += ((x / l) * 3.1 * flee - v.vx) * k; v.vz += ((z / l) * 3.1 * flee - v.vz) * k; v.x += v.vx * DT; v.z += v.vz * DT; v.a += 14 * DT; v.cd -= DT
      const r = len(v.x, 0, v.z), lim = RADIUS - 0.45; if (r > lim) { v.x *= lim / r; v.z *= lim / r; v.vx = -v.vx * 0.5; v.vz = -v.vz * 0.5 } v.b.setNextKinematicTranslation({ x: v.x, y: 0.09, z: v.z })
      if (v.cd <= 0 && !this.over) for (const f of this.f) { if (f.dead) continue; const p = [LLEG_R, LLEG_L, ULEG_R, ULEG_L, PELVIS].find((q) => { if (!this.on(f, q)) return false; const c = this.pos(f, q); return c[1] < 0.55 && len(c[0] - v.x, 0, c[2] - v.z) < 0.55 }); if (p === undefined) continue; const c = this.pos(f, p), at: V3 = [c[0], Math.max(0.1, c[1] - 0.15), c[2]]; v.cd = 1.25; this.hurt(f, p, null, at, [(c[0] - v.x) * 1.5, 0.5, (c[2] - v.z) * 1.5], 8, 0.7, { fx: 'none', sharp: 0.75, mass: 2 }); break }
    }
    for (const m of this.mines) if (m.on && this.t > 1 && this.f.some((f) => !f.dead && f.b.some((_, p) => { if (f.gone[p] || p >= WEAPON) return false; const c = this.pos(f, p); return c[1] < 0.5 && len(c[0] - m.x, 0, c[2] - m.z) < 0.3 }))) { m.on = false; this.boom([m.x, 0.1, m.z], 1.5, 15) }
    for (const s of this.spite) if (this.t >= s.t && s.t > 0) { s.t = 0; const f = this.f[s.i]; if (!f.gone[CHEST]) this.boom(this.pos(f, CHEST), 2.3, 17) }
    const aim = (what: Falling['what'], wild: number) => { const l = this.f.filter((f) => !f.dead); if (this.over || !l.length) return; const c = this.pos(l[Math.floor(this.rnd() * l.length)], PELVIS), x = c[0] + (this.rnd() - 0.5) * wild, z = c[2] + (this.rnd() - 0.5) * wild; if (len(x, 0, z) > RADIUS - 0.4) return; this.falling.push({ what, x, z, t: 0, done: false }); this.ev.push({ k: 'warn', at: [x, 0, z] }) }
    if (this.tw.has('anvils') && this.t > this.nextAnvil) { this.nextAnvil = this.t + 1.1 + this.rnd() * 0.9; aim('anvil', 1.3) }
    if (this.tw.has('storm') && this.t > this.nextBolt) { this.nextBolt = this.t + 2 + this.rnd() * 1.2; aim('bolt', 0.7) }
    for (const o of this.falling) {
      o.t += DT; if (o.done || o.t < 0.8) continue
      o.done = true; this.ev.push({ k: 'fall', what: o.what, at: [o.x, 0, o.z] }); if (this.over) continue
      for (const f of this.f) { const c = this.pos(f, CHEST); if (f.dead || len(c[0] - o.x, 0, c[2] - o.z) > (o.what === 'anvil' ? 0.55 : 0.85)) continue; const p = this.on(f, HEAD) ? HEAD : CHEST; this.hurt(f, p, null, this.pos(f, p), up, o.what === 'anvil' ? 15 : 8, 0.5, o.what === 'anvil' ? plain : { fx: 'electric', sharp: 0, mass: 1 }) }
    }
    if (this.falling.length > 14) this.falling.shift()
  }
  private boom(at: V3, range: number, dmg: number) {
    this.blast(at, null, 'explode'); if (this.over) return
    for (const f of this.f) { const c = this.pos(f, PELVIS), x = c[0] - at[0], z = c[2] - at[2], l = len(x, 0, z) || 1; if (f.dead || l > range) continue; const legs = [LLEG_R, LLEG_L, ULEG_R, ULEG_L].filter((p) => this.on(f, p)), p = at[1] < 0.3 && legs.length ? legs[Math.floor(this.rnd() * legs.length)] : CHEST; this.hurt(f, p, null, this.pos(f, p), [(x / l) * 0.7, 0.8, (z / l) * 0.7], dmg * (1.2 - (l / range) * 0.5), 0.9, { fx: 'fire', sharp: 0.3, mass: 4 }) }
  }
  // ---- the pit ----
  private pit() {
    for (const f of this.f) if (f.spat > 0) { f.spat -= DT; const c = this.pos(f, CHEST), r = len(c[0], 0, c[2]) || 1; if (c[1] > 0.35 && r > RADIUS - 1.6) for (let p = 0; p < f.b.length; p++) if (this.on(f, p)) this.push(f, p, [(-c[0] / r) * 15 * DT, 0, (-c[2] / r) * 15 * DT]) }
    for (const f of this.f) for (let p = 0; p < f.b.length; p++) if (!f.gone[p]) {
      const t = this.pos(f, p); if (t[1] > CHEW + (p >= WEAPON ? 0.1 : 0)) continue
      if (!f.dead && this.on(f, p)) {
        if (f.spat > 0) continue
        // It eats one arm or leg and throws the rest back. Without any left, that was it. The winner is only thrown back.
        const limbs = [LLEG_R, LLEG_L, FARM_L, ULEG_R, ULEG_L, UARM_L, FARM_R, UARM_R].filter((q) => this.on(f, q)), q = p >= UARM_R && p < WEAPON ? p : limbs[0]; if (!this.over) f.hp -= 9
        if (this.over || (q !== undefined && f.hp > 0)) {
          const c = this.pos(f, q ?? p); if (!this.over && q !== undefined) { this.cut(f, q); f.bleed += 1 } for (let k = 0; k < 11; k++) if (!this.on(f, k) && !f.gone[k] && (k === q || PARENT[k] === q)) { this.ev.push({ k: 'chew', i: f.i, part: k, at: this.pos(f, k) }); this.remove(f, k) }
          const r = len(c[0], 0, c[2]) || 1; for (let k = 0; k < f.b.length; k++) if (this.on(f, k)) f.b[k].setLinvel({ x: (-c[0] / r) * 0.8, y: 10.6, z: (-c[2] / r) * 0.8 }, true)
          f.spat = 1.5; f.down = 1.1; f.up = 0.05; f.atk = null; continue
        }
        this.die(f, f.lastBy, 'shredded', t)
      }
      this.ev.push({ k: 'chew', i: f.i, part: p, at: t }); this.remove(f, p)
      // The rollers grab whatever is still attached.
      for (let c = 0; c < 11; c++) if (!f.gone[c] && this.pos(f, c)[1] < 0.6 && len(this.pos(f, c)[0], 0, this.pos(f, c)[2]) > RADIUS - 0.2) this.push(f, c, [0, -3.5, 0])
    }
    for (const s of this.shots) if (s.on && s.b.translation().y < CHEW) this.drop(s)
  }
  private finish() {
    if (this.over) return
    const left = this.f.filter((f) => !f.dead)
    // Nobody waits forever: after 75 seconds everyone is bleeding.
    if (this.t > 75 && left.length > 1) for (const f of left) f.bleed = Math.max(f.bleed, 1)
    if (left.length > 1 || (left.length && this.spite.some((s) => s.t > 0))) return
    this.over = true; this.overAt = this.t; for (const f of this.f) f.burn = f.poison = f.swarm = f.bleed = 0
    // If the last two went down together, whoever died later wins.
    this.winner = left.length ? left[0].i : this.f.reduce((a, b) => (b.deadAt > a.deadAt ? b : a)).i
  }
  free() { this.q.free(); this.world.free() }
}
