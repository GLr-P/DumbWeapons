// The fight. Every screen runs this by itself from the same weapons and seed and must get the same result,
// so: only + - * / and Math.sqrt/abs/min/max/floor in here, no Math.sin or Math.random, and nothing from the drawing side.
import R from '@dimforge/rapier3d-deterministic-compat'
import type { Weapon, V3 } from './weapon.ts'

export const DT = 1 / 120, RADIUS = 5.6, CHEW = -1.55
export const ready = () => R.init()
export const PELVIS = 0, CHEST = 1, HEAD = 2, UARM_R = 3, FARM_R = 4, UARM_L = 5, FARM_L = 6, ULEG_R = 7, LLEG_R = 8, ULEG_L = 9, LLEG_L = 10, WEAPON = 11
export const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9, 4]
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
  | { k: 'slam'; at: V3; v: number }
export type How = 'beheaded' | 'halved' | 'popped' | 'exploded' | 'shattered' | 'bled out' | 'burned' | 'poisoned' | 'stung' | 'shredded' | 'beaten'
interface Attack { kind: 'swing' | 'smash' | 'stab' | 'spin' | 'shoot' | 'ram'; t: number; dur: number; hit: number[]; last: number; leap: boolean; fired: boolean; side: number }
export interface Fighter {
  i: number; w: Weapon; hp: number; b: R.RigidBody[]; j: (R.ImpulseJoint | null)[]; gone: boolean[]; limb: number[]
  /** 1 stands firm, 0 is limp. */
  up: number; down: number; atk: Attack | null; cd: number; fx: number; fz: number; foe: number; stride: number; side: number; think: number
  burn: number; ice: number; shock: number; poison: number; goo: number; swarm: number; bleed: number; lastBy: number; dead: boolean; deadAt: number; how: How | null
}
export interface Shot { b: R.RigidBody; i: number; t: number; w: Weapon; on: boolean }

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
const MOVES: Record<Attack['kind'], Key[]> = {
  swing: [GUARD, [0.36, [-0.95, 0.1, -0.35], [-0.8, 0.35, -0.6], [-0.7, 0.5, -0.75], -1], [0.5, [-0.5, 0, 0.9], [-0.3, 0, 1], [-0.5, 0.05, 0.9], 0], [0.62, [0.35, -0.1, 0.95], [0.9, -0.1, 0.5], [1, -0.1, 0.25], 0.9], [1, ...(GUARD.slice(1) as [V3, V3, V3, number])]],
  smash: [GUARD, [0.42, [-0.25, 1, -0.05], [0, 0.9, -0.5], [0, 0.35, -1], -0.2], [0.53, [-0.15, 0.6, 0.8], [0, 0.5, 0.9], [0, 0.9, 0.6], 0.1], [0.62, [-0.1, -0.25, 1], [0.05, -0.5, 0.9], [0, -0.4, 0.95], 0.3], [1, ...(GUARD.slice(1) as [V3, V3, V3, number])]],
  stab: [GUARD, [0.36, [-0.4, -0.35, -0.85], [-0.1, 0.05, 1], [0.05, 0.02, 1], -0.7], [0.5, [-0.1, 0, 1], [0.05, 0, 1], [0.03, 0, 1], 0.55], [0.68, [-0.1, 0, 1], [0.05, 0, 1], [0.03, 0, 1], 0.55], [1, ...(GUARD.slice(1) as [V3, V3, V3, number])]],
  spin: [GUARD, [0.2, [-1, 0, 0], [-1, 0, 0.1], [-1, 0.1, -0.1], 0], [0.9, [-1, 0, 0], [-1, 0, 0.1], [-1, 0, -0.1], 0], [1, ...(GUARD.slice(1) as [V3, V3, V3, number])]],
  shoot: [GUARD, [0.3, [-0.2, -0.1, 1], [0.1, 0.05, 1], [0, 0.03, 1], -0.1], [0.5, [-0.2, -0.05, 1], [0.1, 0.05, 1], [0, 0.03, 1], -0.1], [0.56, [-0.2, 0.25, 0.9], [0, 0.6, 0.8], [0, 0.6, 0.8], -0.3], [1, ...(GUARD.slice(1) as [V3, V3, V3, number])]],
  ram: [GUARD, [0.4, [-0.4, -0.6, -0.7], [-0.2, -0.8, -0.5], [0, 1, 0], 0], [0.7, [-0.4, -0.6, -0.8], [-0.2, -0.8, -0.6], [0, 1, 0], 0], [1, ...(GUARD.slice(1) as [V3, V3, V3, number])]],
}
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
function keyed(k: Key[], t: number): Key { for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const a = k[i - 1], b = k[i], u = (t - a[0]) / (b[0] - a[0]), s = u * u * (3 - 2 * u); return [t, mix(a[1], b[1], s), mix(a[2], b[2], s), mix(a[3], b[3], s), a[4] + (b[4] - a[4]) * s] } return k[k.length - 1] }

export class Fight {
  world: R.World; q: R.EventQueue; f: Fighter[] = []; shots: Shot[] = []; ev: Ev[] = []; t = 0
  over = false; winner = -1; overAt = 0
  private s: number; private own = new Map<number, [number, number]>(); private shotOf = new Map<number, Shot>(); private ground = -1; private v: { l: V3; a: V3 }[][] = []
  constructor(weapons: Weapon[], seed: number) {
    this.s = seed | 0; this.world = new R.World({ x: 0, y: -16, z: 0 }); this.world.timestep = DT; this.world.numSolverIterations = 6; this.q = new R.EventQueue(true)
    this.ground = this.world.createCollider(R.ColliderDesc.cylinder(1, RADIUS).setTranslation(0, -1, 0).setFriction(0.9).setCollisionGroups(0x80000fff | 0)).handle
    // Outer wall of the pit, so nobody leaves the room.
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI; this.world.createCollider(R.ColliderDesc.cuboid(1.2, 6, 0.3).setTranslation(sin(a) * 8.4, 3, cos(a) * 8.4).setRotation({ x: 0, y: sin(a / 2), z: 0, w: cos(a / 2) }).setFriction(0.1).setRestitution(0.4).setCollisionGroups(0x80000fff | 0)) }
    weapons.forEach((w, i) => this.add(w, i, weapons.length))
  }
  rnd() { this.s = (this.s + 0x6d2b79f5) | 0; let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  private groups(i: number) { return ((1 << (16 + i)) | (0x8fff & ~(1 << i))) | 0 }
  private add(w: Weapon, i: number, n: number) {
    const a = (i / n) * 2 * PI + 0.6, x = sin(a) * 3.4, z = cos(a) * 3.4, fx = -sin(a), fz = -cos(a), rot = facing(fx, fz), g = this.groups(i), b: R.RigidBody[] = []
    const C = R.ColliderDesc, shapes: (() => R.ColliderDesc)[][] = [
      [() => C.cuboid(0.15, 0.12, 0.11)], [() => C.cuboid(0.2, 0.2, 0.13)], [() => C.ball(0.17)],
      [() => C.capsule(0.09, 0.065)], [() => C.capsule(0.1, 0.062)], [() => C.capsule(0.09, 0.065)], [() => C.capsule(0.1, 0.062)],
      [() => C.capsule(0.13, 0.085)], [() => C.capsule(0.12, 0.07), () => C.cuboid(0.06, 0.04, 0.12).setTranslation(0, -0.23, 0.05)], [() => C.capsule(0.13, 0.085)], [() => C.capsule(0.12, 0.07), () => C.cuboid(0.06, 0.04, 0.12).setTranslation(0, -0.23, 0.05)],
    ]
    const mk = (p: V3, m: number, com: V3, I: number, damp: number) => this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p[0], p[1], p[2]).setRotation({ x: rot[0], y: rot[1], z: rot[2], w: rot[3] }).setAdditionalMassProperties(m, { x: com[0], y: com[1], z: com[2] }, { x: I, y: I, z: I }, { x: 0, y: 0, z: 0, w: 1 }).setAngularDamping(damp).setLinearDamping(0.05).setCanSleep(false))
    const put = (d: R.ColliderDesc, body: R.RigidBody, p: number) => { const c = this.world.createCollider(d.setDensity(0).setCollisionGroups(g).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), body); this.own.set(c.handle, [i, p]) }
    BODY.forEach((d, p) => { const o = turn(rot, d.at), body = mk([x + o[0], o[1], z + o[2]], d.m, [0, 0, 0], d.i, 1.2); for (const s of shapes[p]) put(s().setFriction(p >= ULEG_R ? 0.35 : 0.7).setRestitution(0.1), body, p); b.push(body) })
    const hand = b[FARM_R].translation(), h = turn(rot, HAND), mid = w.reach * 0.45
    const wb = mk([hand.x + h[0], hand.y + h[1], hand.z + h[2]], w.mass, [0, mid, 0], Math.max(0.05, (w.mass * w.reach * w.reach) / 9), 0.6)
    for (const p of w.parts) { const [a1, b1, c1] = p.size.map((s) => s / 2), d = p.s === 'ball' || p.s === 'spikes' || p.s === 'eyes' ? C.ball((a1 + b1 + c1) / 3) : C.cuboid(a1, b1, c1); put(d.setTranslation(...p.at).setRotation({ x: p.q[0], y: p.q[1], z: p.q[2], w: p.q[3] }).setFriction(0.4).setRestitution(0.2), wb, WEAPON) }
    b.push(wb)
    const o3 = (v: V3) => ({ x: v[0], y: v[1], z: v[2] }), j = b.map((body, p) => (p === 0 ? null : this.world.createImpulseJoint(p === WEAPON ? R.JointData.spherical(o3(HAND), o3([0, 0, 0])) : R.JointData.spherical(o3(BODY[p].par), o3(BODY[p].self)), b[PARENT[p]], body, true)))
    this.f.push({ i, w, hp: 100, b, j, gone: b.map(() => false), limb: [99, 70, 34, 26, 22, 26, 22, 34, 28, 34, 28, 999], up: 1, down: 0, atk: null, cd: 0.7 + this.rnd() * 0.5, fx, fz, foe: -1, stride: this.rnd() * 6, side: this.rnd() < 0.5 ? 1 : -1, think: 0, burn: 0, ice: 0, shock: 0, poison: 0, goo: 0, swarm: 0, bleed: 0, lastBy: -1, dead: false, deadAt: 0, how: null })
    this.v.push(b.map(() => ({ l: [0, 0, 0], a: [0, 0, 0] })))
  }
  /** Is this piece still connected to the hips? */
  on(f: Fighter, p: number): boolean { for (; p > 0; p = PARENT[p]) if (!f.j[p] || f.gone[p]) return false; return !f.gone[0] }
  armed(f: Fighter) { return this.on(f, WEAPON) }
  pos(f: Fighter, p: number): V3 { const t = f.b[p].translation(); return [t.x, t.y, t.z] }
  legs(f: Fighter) { return (this.on(f, LLEG_R) ? 1 : 0) + (this.on(f, LLEG_L) ? 1 : 0) }

  step() {
    this.t += DT
    for (const f of this.f) { if (!f.dead) { this.mind(f); this.status(f) } this.drive(f) }
    for (const s of this.shots) if (s.on && (s.t += DT) > 3) this.drop(s)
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
      const shoot = armed && f.w.style === 'shoot', want = shoot ? 3.6 : armed ? 0.42 + f.w.reach * 0.72 : 0.7
      const go = clamp((d - want) * 2.2, -1, 1), circle = f.atk ? 0.15 : 0.45
      let sp = (armed ? 3.3 : 4) * (1.12 - f.w.mass * 0.05); if (f.atk) sp *= f.atk.kind === 'spin' ? 1 : 0.8
      vx = (nx * go + nz * circle * f.side) * sp; vz = (nz * go - nx * circle * f.side) * sp
      // Keep off the edge, but not perfectly.
      const r = len(me[0], 0, me[2]); if (r > RADIUS - 2) { const k = (r - RADIUS + 2) * 3.2; vx -= (me[0] / r) * k; vz -= (me[2] / r) * k }
      f.cd -= DT * (f.ice > 0 ? 0.6 : 1)
      if (!f.atk && f.cd <= 0 && f.up > 0.75 && f.down <= 0 && f.shock <= 0 && d < (shoot ? 8 : want + 0.55)) {
        const kind = armed ? (!shoot && f.w.style !== 'spin' && this.rnd() < 0.28 ? (['swing', 'smash', 'stab'] as const)[Math.floor(this.rnd() * 3)] : f.w.style) : 'ram'
        const leap = legs === 2 && (kind === 'smash' || kind === 'swing' || kind === 'ram') && this.rnd() < 0.38
        f.atk = { kind, t: 0, dur: armed ? f.w.time : 0.7, hit: [], last: 0, leap, fired: false, side: this.rnd() < 0.5 ? 1 : -1 }
        this.ev.push({ k: 'swing', i: f.i, heavy: f.w.mass })
      }
      const a = f.atk
      if (a) {
        const was = a.t; a.t += (DT / a.dur) * (f.ice > 0 ? 0.65 : 1)
        const launch = a.kind === 'spin' ? 0.2 : 0.3
        if (was < launch && a.t >= launch) { const up = a.leap ? 4.6 : 0.6, fwd = a.kind === 'ram' ? 5.5 : a.leap ? 3.4 : a.kind === 'spin' ? 1 : 2.2; if (!shoot) for (let p = 0; p < 11; p++) if (this.on(f, p)) this.push(f, p, [nx * fwd, up, nz * fwd]) }
        if (a.kind === 'spin') { const w = 15 * DT * (a.t > 0.15 && a.t < 0.92 ? 1 : 0.4) * a.side, c = cos(w), s = sin(w), x = f.fx * c + f.fz * s; f.fz = f.fz * c - f.fx * s; f.fx = x; if (a.t - a.last > 0.22) { a.last = a.t; a.hit = [] } }
        if (a.kind === 'shoot' && !a.fired && a.t > 0.5) { a.fired = true; this.fire(f, o) }
        if (a.t >= 1) { f.atk = null; f.cd = 0.12 + this.rnd() * 0.4 }
      }
    }
    const grip = f.up * (f.goo > 0 ? 0.35 : 1) * (f.ice > 0 ? 0.55 : 1) * (legs === 2 ? 1 : legs ? 0.7 : 0.35)
    const low = me[1] < 1.35 && len(me[0], 0, me[2]) < RADIUS + 0.15
    if (low && f.up > 0.25) {
      const v = f.b[PELVIS].linvel(), k = 9 * DT * f.up, ax = clamp(vx * grip - v.x, -4, 4) * k, az = clamp(vz * grip - v.z, -4, 4) * k
      for (let p = 0; p < 12; p++) if (this.on(f, p)) this.push(f, p, [ax, 0, az])
      // Hold the hips up. Without a leg it hops, without both it drags itself along.
      let m = 0; for (let p = 0; p < 12; p++) if (this.on(f, p)) m += f.b[p].mass()
      f.stride += len(v.x, 0, v.z) * DT * 3.1 + DT * 0.6
      const hop = legs === 1 ? Math.max(0, sin(f.stride * 2.4)) * 0.14 : 0, h = (legs ? 0.96 : 0.36) + hop + sin(f.stride * 2) * 0.02 - (f.atk && f.atk.t < 0.35 ? 0.09 : 0)
      const F = clamp(16 + (h - me[1]) * 190 - v.y * 22, 0, 62) * m * DT * Math.min(1, f.up * 1.3)
      f.b[PELVIS].applyImpulse({ x: 0, y: F * 0.6, z: 0 }, true); if (this.on(f, CHEST)) f.b[CHEST].applyImpulse({ x: 0, y: F * 0.4, z: 0 }, true)
    }
    if (f.down > 0) { f.down -= DT; f.up = Math.max(0.03, f.up - DT * 9) } else f.up = Math.min(1, f.up + DT * 1.7)
  }
  private status(f: Fighter) {
    const tick = (k: 'burn' | 'poison' | 'swarm' | 'bleed', dps: number, how: How) => { if (f[k] > 0 && !f.dead) { f[k] -= DT; f.hp -= dps * DT; if (f.hp <= 0) this.die(f, f.lastBy, how, this.pos(f, CHEST)) } }
    tick('burn', 4, 'burned'); tick('poison', 3.6, 'poisoned'); tick('swarm', 3.2, 'stung'); tick('bleed', 3.2, 'bled out')
    f.ice -= DT; f.goo -= DT
    if (f.shock > 0) { f.shock -= DT; for (let p = 1; p < 11; p++) if (this.on(f, p)) { const k = BODY[p].i * 9; f.b[p].applyTorqueImpulse({ x: (this.rnd() - 0.5) * k, y: (this.rnd() - 0.5) * k, z: (this.rnd() - 0.5) * k }, true) } }
  }
  // ---- muscles ----
  private drive(f: Fighter) {
    const live = !f.dead, up = live ? f.up : 0, base = facing(f.fx, f.fz), legs = this.legs(f)
    const k = f.atk ? keyed(MOVES[f.atk.kind], Math.min(1, f.atk.t)) : GUARD, strike = !!f.atk && f.atk.t > 0.3 && f.atk.t < 0.75
    const v = f.b[PELVIS].linvel(), sp = Math.min(1, len(v.x, 0, v.z) / 3), fwd = clamp((v.x * f.fx + v.z * f.fz) / 3, -1, 1), air = live && this.pos(f, PELVIS)[1] > 1.2
    const s = sin(f.stride * 2.4), c = cos(f.stride * 2.4), flail = f.swarm > 0 || f.burn > 0.4 ? 1 : 0
    const lean = legs ? 0.1 + fwd * 0.14 + (f.atk?.kind === 'ram' ? 0.75 : strike ? 0.22 : 0) : 1.1
    const breathe = sin(this.t * 3 + f.i) * 0.04
    const set = (p: number, local: Q, w: number, zeta = 1) => { if (this.on(f, p) || (p === WEAPON && f.j[WEAPON])) this.torque(f.b[p], p === WEAPON ? 0 : BODY[p].i, mul(base, local), w * (p === WEAPON ? 1 : 1), zeta, up) }
    if (up > 0.02) {
      set(PELVIS, mul(rotY(k[4] * 0.35), rotX(lean * 0.4)), 24)
      set(CHEST, mul(rotY(k[4]), rotX(lean + breathe)), 26)
      set(HEAD, mul(rotY(k[4] * 0.2), rotX(lean * 0.35 - breathe)), 20)
      const tw = strike ? 44 : 28
      set(UARM_R, aim(k[1], -1), tw); set(FARM_R, aim(k[2], -1), tw)
      const wave = sin(this.t * 17 + f.i)
      set(UARM_L, aim(flail ? [0.6, 0.9 + wave * 0.5, 0.2] : air ? [0.9, 0.5, 0.2] : [0.55, -0.75, 0.3 - s * 0.35 * sp - k[4] * 0.25], -1), 22)
      set(FARM_L, aim(flail ? [0.3 - wave * 0.5, 1, 0.3] : air ? [0.8, 0.7, 0.4] : [0.05, 0.35, 0.9], -1), 22)
      const leg = (sw: number, li: number, o: number) => { const th = air ? -0.7 + o * 0.5 : -sw * 0.75 * sp * (fwd < -0.2 ? -1 : 1) - 0.12, kn = air ? 1.1 : 0.2 + Math.max(0, li) * 1.25 * sp; return [mul(rotY(o * 0.12), rotX(th)), mul(rotY(o * 0.12), rotX(th + kn))] as const }
      const [ur, lr] = leg(s, c, -1), [ul, ll] = leg(-s, -c, 1)
      if (legs) { set(ULEG_R, ur, 24); set(LLEG_R, lr, 24); set(ULEG_L, ul, 24); set(LLEG_L, ll, 24) }
      if (this.on(f, WEAPON)) { const w = f.w; this.torque(f.b[WEAPON], Math.max(0.05, (w.mass * w.reach * w.reach) / 9), mul(base, aim(k[3], 1)), strike ? 42 : 26, 1, up) }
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
  private fire(f: Fighter, o: V3) {
    const am = f.w.ammo, q = f.b[WEAPON].rotation(), t = f.b[WEAPON].translation(), tip = turn(q, [0, f.w.reach + 0.05, 0]); if (!am) return
    const at: V3 = [t.x + tip[0], t.y + tip[1], t.z + tip[2]]; let d: V3 = [o[0] - at[0], o[1] - at[1], o[2] - at[2]]; const l = len(...d) || 1, sp = 19
    d = [d[0] / l, d[1] / l + (l * 16) / (2 * sp * sp), d[2] / l]
    for (let n = 0; n < am.n; n++) {
      const s = am.n > 1 ? 0.13 : 0.05, v: V3 = [d[0] + (this.rnd() - 0.5) * 2 * s, d[1] + (this.rnd() - 0.5) * s, d[2] + (this.rnd() - 0.5) * 2 * s]
      const b = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...at).setLinvel(v[0] * sp, v[1] * sp, v[2] * sp).setAngvel({ x: this.rnd() * 9, y: this.rnd() * 9, z: this.rnd() * 9 }).setCcdEnabled(true).setCanSleep(false))
      const c = this.world.createCollider(R.ColliderDesc.ball(am.r).setDensity(0.6 / (4.19 * am.r * am.r * am.r)).setRestitution(0.5).setCollisionGroups(this.groups(f.i)).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), b), shot = { b, i: f.i, t: 0, w: f.w, on: true }
      this.shots.push(shot); this.shotOf.set(c.handle, shot)
    }
    this.ev.push({ k: 'shot', i: f.i, at, dir: d }); for (let p = 0; p < 11; p++) if (this.on(f, p)) this.push(f, p, [-d[0] * 0.7, 0.1, -d[2] * 0.7])
  }
  private drop(s: Shot) { if (!s.on) return; s.on = false; for (let i = 0; i < s.b.numColliders(); i++) this.shotOf.delete(s.b.collider(i).handle); this.world.removeRigidBody(s.b) }
  // ---- hitting ----
  private touch(a: number, b: number) {
    const sa = this.shotOf.get(a), sb = this.shotOf.get(b)
    if (sa || sb) {
      const s = (sa ?? sb)!, o = this.own.get(sa ? b : a); if (!s.on || !o) return
      const f = this.f[o[0]]; if (o[1] === WEAPON || f.gone[o[1]] || s.i === f.i) return
      const v = s.b.linvel(), t = s.b.translation(), l = len(v.x, v.y, v.z) || 1
      if (s.t < 1.2) this.hurt(f, o[1], this.f[s.i], [t.x, t.y, t.z], [v.x / l, v.y / l, v.z / l], (s.w.dmg / Math.max(1, s.w.ammo!.n * 0.72)) * 1.05, 0.8 / Math.sqrt(s.w.ammo!.n))
      if (s.w.effect !== 'bounce' || this.rnd() < 0.3) this.drop(s)
      return
    }
    const x = this.own.get(a), y = this.own.get(b)
    if (!x || !y) { const o = x ?? y; if (o && (a === this.ground || b === this.ground)) { const v = this.v[o[0]][o[1]].l; if (v[1] < -4.5 && !this.f[o[0]].gone[o[1]]) this.ev.push({ k: 'slam', at: this.pos(this.f[o[0]], o[1]), v: -v[1] }) } return }
    if (x[0] === y[0]) return
    if (x[1] === WEAPON && y[1] === WEAPON) {
      const at = this.tip(this.f[x[0]], 0.7), v = this.speed(x[0], WEAPON, at), u = this.speed(y[0], WEAPON, at), r = len(v[0] - u[0], v[1] - u[1], v[2] - u[2])
      if (r > 5) { this.ev.push({ k: 'clash', at, v: r }); for (const o of [x, y]) { const f = this.f[o[0]]; if (!f.dead && f.atk && f.atk.t < 0.55 && this.rnd() < 0.35) f.atk.t = 0.66 } } return
    }
    this.weaponHit(x, y); this.weaponHit(y, x)
  }
  private tip(f: Fighter, k: number): V3 { const t = f.b[WEAPON].translation(), o = turn(f.b[WEAPON].rotation(), [0, f.w.reach * k, 0]); return [t.x + o[0], t.y + o[1], t.z + o[2]] }
  private speed(i: number, p: number, at: V3): V3 { const { l, a } = this.v[i][p], t = this.f[i].b[p].translation(), x = at[0] - t.x, y = at[1] - t.y, z = at[2] - t.z; return [l[0] + a[1] * z - a[2] * y, l[1] + a[2] * x - a[0] * z, l[2] + a[0] * y - a[1] * x] }
  private weaponHit(from: [number, number], to: [number, number]) {
    const f = this.f[from[0]], o = this.f[to[0]], a = f.atk, ram = a?.kind === 'ram'
    if (f.dead || !a || o.gone[to[1]] || to[1] === WEAPON || a.hit.includes(o.i)) return
    if (ram ? from[1] > UARM_L : from[1] !== WEAPON || !this.armed(f)) return
    if (a.t < 0.28 || a.t > (a.kind === 'spin' ? 0.95 : 0.8)) return
    const at = this.pos(o, to[1]), v = this.speed(f.i, from[1], at), u = this.v[o.i][to[1]].l, r: V3 = [v[0] - u[0], v[1] - u[1], v[2] - u[2]], l = len(...r)
    if (l < 2.2) return
    a.hit.push(o.i)
    const k = clamp(l / 9, 0.55, 1.45) * (a.leap ? 1.25 : 1)
    // Mostly the way the weapon moved, partly straight away from the attacker.
    const d: V3 = [r[0] / l + f.fx * 0.7, r[1] / l * 0.5 + 0.25, r[2] / l + f.fz * 0.7], n = len(...d) || 1
    this.hurt(o, to[1], f, at, [d[0] / n, d[1] / n, d[2] / n], (ram ? 9 : f.w.dmg) * k, k)
  }
  private hurt(f: Fighter, part: number, by: Fighter, at: V3, dir: V3, dmg: number, force: number) {
    const w = by.w, fx = this.armed(by) || w.style === 'shoot' ? w.effect : 'none', sharp = this.armed(by) || w.style === 'shoot' ? w.sharp : 0
    dmg *= (part === HEAD ? 1.55 : part >= UARM_R ? 0.85 : 1) * (0.85 + this.rnd() * 0.3) * (this.t > 26 ? 1 + (this.t - 26) / 9 : 1)
    this.ev.push({ k: 'hit', i: f.i, by: by.i, part, at, dir, dmg, sharp, fx })
    const kick = (0.6 + w.mass * 0.15 + dmg * 0.03) * force * (1.25 - sharp * 0.45) * (fx === 'bounce' ? 2.1 : fx === 'loud' ? 1.5 : 1) * (f.dead ? 1.5 : 1)
    for (let p = 0; p < 11; p++) if (this.on(f, p) === this.on(f, part)) this.push(f, p, [dir[0] * kick, dir[1] * kick * 0.6 + kick * 0.22, dir[2] * kick])
    this.push(f, part, [dir[0] * kick * 1.6, dir[1] * kick * 1.6 + 0.8, dir[2] * kick * 1.6])
    if (fx === 'explode' || fx === 'loud') this.blast(at, by, fx)
    if (f.dead) { if (!f.gone[part] && f.j[part] && part && sharp > 0.4) this.cut(f, part); return }
    f.lastBy = by.i; f.hp -= dmg; f.limb[part] -= dmg * (1 + sharp * 2.6)
    f.up = Math.max(0.05, f.up - dmg / 48 - kick * 0.06); if (kick > 3.4 || dmg > 16 || f.up < 0.3) f.down = 0.35 + this.rnd() * 0.5 + (fx === 'bounce' ? 0.2 : 0)
    if (f.down > 0 || dmg > 12) { f.atk = null; f.cd = Math.max(f.cd, 0.25) }
    if (fx === 'fire') f.burn = 2.4; if (fx === 'ice') f.ice = 2.4; if (fx === 'electric') f.shock = 0.75; if (fx === 'poison') f.poison = 3; if (fx === 'swarm') f.swarm = 2.7; if (fx === 'goo') f.goo = 3
    if (f.hp <= 0) { this.die(f, by.i, this.ending(f, part, sharp, fx), at, part); return }
    const limb = part >= UARM_R && part < WEAPON
    if (limb && f.limb[part] <= 0 && f.j[part]) { this.cut(f, part); f.bleed += 3 }
  }
  private ending(f: Fighter, part: number, sharp: number, fx: string): How {
    if (fx === 'explode') return 'exploded'; if (fx === 'ice') return 'shattered'
    if (sharp > 0.42) return part === HEAD || this.rnd() < 0.5 ? (this.on(f, HEAD) ? 'beheaded' : 'halved') : 'halved'
    return part === HEAD || this.rnd() < 0.55 ? 'popped' : 'beaten'
  }
  private blast(at: V3, by: Fighter, fx: string) {
    this.ev.push({ k: 'blast', at, fx })
    for (const f of this.f) for (let p = 0; p < 12; p++) { if (f.gone[p]) continue; const t = this.pos(f, p), x = t[0] - at[0], y = t[1] - at[1] + 0.4, z = t[2] - at[2], d = len(x, y, z) || 1; if (d < 2.6) { const k = (2.6 - d) * (fx === 'loud' ? 0.8 : 1.35) * (f === by ? 0.35 : 1); this.push(f, p, [(x / d) * k, (y / d) * k, (z / d) * k]) } }
  }
  private cut(f: Fighter, p: number) {
    const j = f.j[p]; if (!j) return
    const o = turn(f.b[p].rotation(), p === WEAPON ? [0, 0, 0] : BODY[p].self), t = this.pos(f, p), at: V3 = [t[0] + o[0], t[1] + o[1], t[2] + o[2]]
    this.world.removeImpulseJoint(j, true); f.j[p] = null
    if (p === WEAPON) return
    this.ev.push({ k: 'cut', i: f.i, part: p, at }); const s = 2.2 + this.rnd() * 2; this.push(f, p, [(this.rnd() - 0.5) * s, s, (this.rnd() - 0.5) * s]); const k = BODY[p].i * 14
    f.b[p].applyTorqueImpulse({ x: (this.rnd() - 0.5) * k, y: (this.rnd() - 0.5) * k, z: (this.rnd() - 0.5) * k }, true)
  }
  private remove(f: Fighter, p: number) { if (f.gone[p]) return; for (let c = 1; c < 12; c++) if (f.j[c] && (c === p || PARENT[c] === p)) { this.world.removeImpulseJoint(f.j[c]!, true); f.j[c] = null } f.gone[p] = true; f.b[p].setEnabled(false) }
  private die(f: Fighter, by: number, how: How, at: V3, part = CHEST) {
    if (f.dead) return
    f.dead = true; f.hp = 0; f.deadAt = this.t; f.how = how; f.atk = null; this.ev.push({ k: 'die', i: f.i, by, how, at })
    if (how === 'beheaded') { this.cut(f, HEAD); this.push(f, HEAD, [0, 4, 0]) }
    if (how === 'halved') { this.cut(f, CHEST); this.push(f, CHEST, [(this.rnd() - 0.5) * 3, 4.5, (this.rnd() - 0.5) * 3]) }
    if (how === 'popped' && !f.gone[HEAD]) { this.ev.push({ k: 'pop', i: f.i, at: this.pos(f, HEAD) }); this.remove(f, HEAD) }
    if (how === 'exploded' || how === 'shattered') { const c = this.pos(f, CHEST); for (let p = 1; p < 11; p++) { this.cut(f, p); if (f.gone[p]) continue; const t = this.pos(f, p), k = how === 'exploded' ? 7 : 3.4; this.push(f, p, [(t[0] - c[0]) * k * 2 + (this.rnd() - 0.5) * k, k * (0.4 + this.rnd() * 0.8), (t[2] - c[2]) * k * 2 + (this.rnd() - 0.5) * k]) } }
    if (how === 'beaten') for (let p = 0; p < 3; p++) this.push(f, p, [0, 4, 0])
    if (part !== WEAPON && this.rnd() < 0.8) this.cut(f, WEAPON)
  }
  // ---- the pit ----
  private pit() {
    for (const f of this.f) for (let p = 0; p < 12; p++) if (!f.gone[p]) {
      const t = this.pos(f, p); if (t[1] > CHEW + (p === WEAPON ? 0.1 : 0)) continue
      if (!f.dead && p !== WEAPON && this.on(f, p)) { this.die(f, f.lastBy, 'shredded', t); }
      this.ev.push({ k: 'chew', i: f.i, part: p, at: t }); this.remove(f, p)
      // The rollers grab whatever is still attached.
      for (let c = 0; c < 11; c++) if (!f.gone[c] && this.pos(f, c)[1] < 0.6 && len(this.pos(f, c)[0], 0, this.pos(f, c)[2]) > RADIUS - 0.2) this.push(f, c, [0, -3.5, 0])
    }
    for (const s of this.shots) if (s.on && s.b.translation().y < CHEW) this.drop(s)
  }
  private finish() {
    if (this.over) return
    const left = this.f.filter((f) => !f.dead)
    // Nobody waits forever: after 55 seconds everyone is bleeding.
    if (this.t > 55 && left.length > 1) for (const f of left) f.bleed = Math.max(f.bleed, 1)
    if (left.length > 1) return
    this.over = true; this.overAt = this.t
    // If the last two went down together, whoever died later wins.
    this.winner = left.length ? left[0].i : this.f.reduce((a, b) => (b.deadAt > a.deadAt ? b : a)).i
  }
  free() { this.q.free(); this.world.free() }
}
