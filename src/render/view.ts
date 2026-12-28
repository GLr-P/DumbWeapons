// Shows a fight: moves the models to where the physics says they are, turns events into gore and sound, slows time and points the camera.
import * as THREE from 'three'
import { Fight, DT, PARENT, BODY, HEAD, CHEST, PELVIS, FARM_R, FARM_L, WEAPON, OFF, PET, RADIUS, dance, type Ev, type Fighter } from '../../shared/sim.ts'
import type { Rules } from '../../shared/modes.ts'
import { PAINTS, tidyLook, type Look } from '../../shared/look.ts'
import { place, type Place } from '../../shared/places.ts'
import type { Ammo, Weapon, V3 } from '../../shared/weapon.ts'
import { Arm } from './models.ts'
import { Robot } from './robot.ts'
import { Beam, Magic } from './spells.ts'
import { Props } from './props.ts'
import { Chamber, WALL, reflections } from './chamber.ts'
import { Scene as Scenery } from './places.ts'
import { Gore } from './gore.ts'
import { Post } from './post.ts'
import { wound } from './stuff.ts'
import { sfx, setRate, setMotor } from '../sfx.ts'

const EMPTY = new THREE.Group(), PETS = 13, FLOATS = 14 * 7
/** The color of a player's name on the page: their paint, a bit lighter when it is nearly black. */
export const hue = (l: Look | undefined) => (l ? (l.paint === 9 ? '#93a0b8' : PAINTS[l.paint]) : '#888')
const P = (v: V3) => ({ x: v[0], y: v[1], z: v[2] }), R = Math.random, a3 = new THREE.Vector3(), a3b = new THREE.Vector3(), b3 = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0)
/** A robot with everything it carries. */
class Kit {
  bot: Robot; arm: Arm; off: Arm | null; pet: Arm | null; beam: Beam | null; all: THREE.Object3D[]; 
  constructor(w: Weapon, look: Look, number: number) {
    this.bot = new Robot(look, number, w.armor); this.arm = new Arm(w.parts, false, w.pic); this.off = w.off && new Arm(w.off.parts); this.pet = w.pet && new Arm(w.pet.parts, w.pet.move === 'fly'); this.beam = w.moves.includes('beam') ? new Beam(w.glow) : null
    this.all = [...this.bot.parts, this.arm.group, ...(this.off ? [this.off.group] : []), ...(this.pet ? [this.pet.group] : []), ...(this.beam ? [this.beam.mesh] : [])]
  }
  /** The model of a physics piece. */
  piece(p: number): THREE.Object3D { return p === WEAPON ? this.arm.group : p === OFF ? this.off?.group ?? EMPTY : p === PETS ? this.pet?.group ?? EMPTY : this.bot.parts[p] }
  flap(t: number) { for (const w of this.pet?.wings ?? []) w.o.quaternion.setFromAxisAngle(b3.set(0, 0, 1), Math.sin(t * 22) * 0.55 * w.s) }
  dispose() { this.bot.dispose(); this.arm.dispose(); this.off?.dispose(); this.pet?.dispose(); this.beam?.dispose() }
}
const SWISH: Record<string, string> = { fire: '#ff7a1e', ice: '#7fdcff', electric: '#8fb4ff', explode: '#ffb02e', poison: '#8dff3a', swarm: '#ffd23a', goo: '#ff6ad0', loud: '#ffffff', bounce: '#ff8ad8', drain: '#ff2a4a' }
const ROWS = 14, FINE = 4
/** The swish behind a weapon: a smooth curve through where it has been. */
function swish(p: Float32Array, out: Float32Array) {
  let o = 0; for (let i = 0; i < ROWS - 1; i++) for (let s = 0; s < FINE; s++) { const t = s / FINE, a = Math.max(0, i - 1) * 6, b = i * 6, c = (i + 1) * 6, d = Math.min(ROWS - 1, i + 2) * 6; for (let k = 0; k < 6; k++) out[o++] = 0.5 * (2 * p[b + k] + (p[c + k] - p[a + k]) * t + (2 * p[a + k] - 5 * p[b + k] + 4 * p[c + k] - p[d + k]) * t * t + (3 * p[b + k] - p[a + k] - 3 * p[c + k] + p[d + k]) * t * t * t) }
  for (let k = 0; k < 6; k++) out[o++] = p[(ROWS - 1) * 6 + k]
}
interface Body { kit: Kit; look: Look; sight: THREE.Mesh | null; bubble: THREE.Mesh | null; bend: THREE.Vector3; bv: THREE.Vector3; old: THREE.Vector3; bot: Robot; arm: Arm; pre: Float32Array; now: Float32Array; pain: number; bleed: { p: number; a: THREE.Vector3; t: number }[]; bees: { a: number; r: number; h: number; s: number }[]; trail: THREE.Mesh; tn: number; tp: Float32Array }
/** Fights play a bit slower than real time, so people can see what happens. Only the playback: the fight itself stays the same. */
const PACE = 0.78
export class View {
  camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60); scene = new THREE.Scene(); chamber = new Chamber(); gore = new Gore(this.chamber.floor); fight: Fight | null = null
  /** Moves the picture aside for a menu, as part of the screen: right and up. */
  aside: [number, number] = [0, 0]; private off = [0, 0]
  speed = 1; quiet = false; mode: 'watch' | 'show' | 'idle' = 'idle'
  onEnd: ((winner: number) => void) | null = null; onKill: ((i: number, by: number, how: string) => void) | null = null
  private r: THREE.WebGLRenderer; private post: Post; private b: Body[] = []; private acc = 0; private t = 0; private stop = 0; private slow = 0; private slowTo = 1; private shake = 0; private kick = 0; private ended = false; private after = 0
  private look = new THREE.Vector3(0, 1, 0); private from = new THREE.Vector3(0, 4, 9); private ang = 0.5; private focus: { i: number; p: number; t: number } | null = null
  private scenery: Scenery | null = null; private where: Place = place('stadium'); private calmTill = 0
  private stage: { kit: Kit; g: THREE.Group; t: number; w: Weapon; dance: number } | null = null; private magic = new Magic(); private props: Props | null = null; private big = 1; private tint: Record<string, string> = {}; private loose: { o: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3; r: number; rest: boolean }[] = []; private rounds = new Map<string, { a: Arm; r: number }>(); private shots = new Map<object, { g: THREE.Group; pre: V3; now: V3; magic: string }>(); private flash: THREE.PointLight; private cw = 0; private ch = 0; private beeMesh: THREE.InstancedMesh
  constructor(canvas: HTMLCanvasElement) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace
    this.post = new Post(r); this.post.mood = { shade: '#12203a', dark: 0.6 }; this.scene.background = new THREE.Color('#05070b'); this.scene.environment = reflections(r); this.scene.environmentIntensity = 0.38; this.scene.fog = new THREE.Fog('#0a1220', 13, 34)
    this.flash = new THREE.PointLight('#ffb35a', 0, 9, 1.6); this.beeMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 8, 6).scale(0.8, 0.8, 1.5), new THREE.MeshStandardMaterial({ roughness: 0.4 }), 240); this.beeMesh.setColorAt(0, new THREE.Color(1, 1, 1)); this.beeMesh.count = 0; this.beeMesh.frustumCulled = false
    this.chamber.paint(this.r)
    this.scene.add(this.chamber.group, this.gore.group, this.magic.group, this.flash, this.beeMesh); this.size()
  }
  /** Draws less, while a big screen on the same computer needs the graphics card. */
  /** On weak graphics: no small lamps, and smaller shadows. */
  private lite() { const low = this.post.low, px = this.post.high < 1100 ? 1024 : 2048; this.scene.traverse((o) => { if (o instanceof THREE.PointLight && o !== this.flash) o.visible = !low; if ((o instanceof THREE.SpotLight || o instanceof THREE.DirectionalLight) && o.castShadow && o.shadow.mapSize.x !== px) { o.shadow.mapSize.set(px, px); o.shadow.map?.dispose(); o.shadow.map = null } }) }
  calm(on: boolean) { const n = on ? 3 : 0; if (this.post.least !== n) { this.post.least = n; this.size() } }
  size() { const c = this.r.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; this.cw = w; this.ch = h; this.post.size(w, h); if (this.scene) this.lite(); this.camera.aspect = w / h; this.camera.fov = w / h < 0.8 ? 54 : 40; this.camera.updateProjectionMatrix() }
  // ---- fights ----
  /** Moves everything to another place. */
  go(id: string) {
    const p = place(id); if (p.id === this.where.id) return; this.where = p; if (this.scenery) { this.scene.remove(this.scenery.group); this.scenery.dispose(); this.scenery = null }
    const home = p.id === 'stadium', s = home ? null : (this.scenery = new Scenery(p, this.chamber.floor.rt.texture)); this.chamber.group.visible = home; if (s) this.scene.add(s.group); (this.scene.background as THREE.Color).set(s?.back ?? '#05070b'); const [c, a, b] = s?.fog ?? ['#0a1220', 13, 34], fog = this.scene.fog as THREE.Fog; fog.color.set(c); fog.near = a; fog.far = b; this.scene.environmentIntensity = s?.env ?? 0.38
    this.gore.shape = { size: p.size, boxy: !!p.room, wall: home ? WALL : p.room ? p.size : 13 }; this.gore.clear(); this.chamber.floor.clear(); this.post.mood = home || p.id === 'volcano' || p.id === 'moon' ? { shade: '#12203a', dark: 0.6 } : p.id === 'restaurant' ? { shade: '#2a1410', dark: 0.5 } : { shade: '#1a2a3a', dark: 0.32 }
  }
  start(ws: Weapon[], looks: (Look | number)[], seed: number, twists: string[] = [], where = 'stadium', rules: Rules = {}) {
    this.end(); this.go(where); this.lite(); this.gore.clear(); this.chamber.floor.clear(); this.chamber.say('DUMB WEAPONS'); const L = looks.map((l, i) => (typeof l === 'number' ? tidyLook(null, l) : tidyLook(l, i))), f = (this.fight = new Fight(ws, seed, twists, where, L.map((l) => l.dance), rules)); this.big = twists.includes('heads') ? 1.75 : 1; this.lights(twists.includes('dark')); this.props = new Props(f); this.props.trail = (p) => { this.gore.puff(p, { c: '#ff7a1c', hdr: 3, size: 0.5, grow: -0.4, life: 0.35, add: true, spread: 0.12 }, 2); this.gore.puff(p, { c: '#2a2422', size: 0.3, grow: 0.8, life: 0.8, spread: 0.1 }) }; this.props.gone = (p, snow) => { if (this.where.room && this.where.id !== 'bowling') { this.gore.chunk('bit', p, 10, 4, 0.05); this.gore.puff(p, { c: '#8d918c', size: 0.5, grow: 1.2, life: 0.5, speed: 2 }, 8); this.snd(() => sfx.slam(8)) } else if (snow) this.gore.puff(p, { c: '#eef5fb', size: 0.5, grow: 1.2, life: 0.7, speed: 2 }, 8) }; this.scene.add(this.props.group); this.ended = false; this.after = 0; this.acc = 0; this.slow = this.stop = 0; this.slowTo = 1; this.focus = null; this.mode = 'watch'; this.ang = R() * 6
    f.f.forEach((g, i) => {
      const kit = new Kit(ws[i], L[i], typeof looks[i] === 'number' ? (looks[i] as number) : i), { bot, arm } = kit; this.scene.add(...kit.all)
      const tg = new THREE.BufferGeometry(), N = (ROWS - 1) * FINE + 1; tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); tg.setAttribute('k', new THREE.BufferAttribute(new Float32Array(Array.from({ length: N * 2 }, (_, j) => 1 - Math.floor(j / 2) / (N - 1))), 1)); tg.setAttribute('e', new THREE.BufferAttribute(new Float32Array(Array.from({ length: N * 2 }, (_, j) => 1 - (j % 2))), 1)); const ix: number[] = []; for (let j = 0; j < N - 1; j++) ix.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); tg.setIndex(ix)
      const trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, c: { value: new THREE.Color(SWISH[g.w.effect] ?? '#cfe4ff') } }, vertexShader: 'attribute float k, e; varying float v, w; void main() { v = k; w = e; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float v, w; uniform float a; uniform vec3 c; void main() { float f = v * v * (w * w * .8 + .9 * smoothstep(.86, 1., w)); gl_FragColor = vec4(mix(c, vec3(1.), .25 * w * v) * f * a * 2.4, 1.); }' })); trail.frustumCulled = false; this.scene.add(trail)
      const sight = g.w.moves.includes('snipe') ? new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 0.3, 0.25), transparent: true, opacity: 0.8 })) : null, bubble = g.bubble > 0 ? new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec3 n, e, p; void main() { p = position; vec4 w = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -w.xyz; gl_Position = projectionMatrix * w; }', fragmentShader: 'varying vec3 n, e, p; uniform float t, k; void main() { float f = pow(1. - abs(dot(normalize(n), normalize(e))), 2.2); vec3 c = .6 + .5 * cos(6.2832 * (vec3(0., .33, .67) + p.y * .7 + f * .8 + sin(p.x * 5. + t) * .1)); gl_FragColor = vec4(c * (.25 + f * 1.4), (.06 + f * .75) * (.45 + .55 * k)); }' })) : null
      if (sight) { sight.visible = false; this.scene.add(sight) } if (bubble) { bubble.renderOrder = 3; this.scene.add(bubble) }
      const b: Body = { kit, look: L[i], sight, bubble, bend: new THREE.Vector3(), bv: new THREE.Vector3(), old: new THREE.Vector3(), bot, arm, pre: new Float32Array(FLOATS), now: new Float32Array(FLOATS), pain: 0, bleed: [], bees: Array.from({ length: 26 }, () => ({ a: R() * 7, r: 0.12 + R() * 0.38, h: R(), s: 5 + R() * 8 })), trail, tn: 0, tp: new Float32Array(ROWS * 6) }; this.b.push(b); this.grab(g, b); b.pre.set(b.now)
    })
    this.post.prepare(this.scene, this.camera)
  }
  private lights(off: boolean) { this.chamber.power(off ? 0.045 : 1); this.scenery?.power(off ? 0.06 : 1); this.scene.environmentIntensity = (this.scenery?.env ?? 0.38) * (off ? 0.13 : 1) }
  end() {
    if (this.props) { this.scene.remove(this.props.group); this.props.dispose(); this.props = null } this.lights(false)
    for (const b of this.b) { this.scene.remove(...b.kit.all, b.trail); for (const o of [b.trail, b.sight, b.bubble]) if (o) { this.scene.remove(o); o.geometry.dispose(); (o.material as THREE.Material).dispose() } b.kit.dispose() }
    for (const l of this.loose) this.scene.remove(l.o); this.loose = []; this.magic.clear()
    for (const s of this.shots.values()) this.scene.remove(s.g); this.shots.clear(); for (const o of this.rounds.values()) o.a.dispose(); this.rounds.clear(); this.b = []; this.fight?.free(); this.fight = null; this.unshow()
  }
  /** What a weapon or spell throws. Built once per fight, every shot is a cheap copy. */
  private round(i: number, magic: boolean, a: Ammo) { const k = `${i}${magic}`; let o = this.rounds.get(k); if (!o) { o = { r: a.r, a: new Arm(a.parts?.length ? a.parts : [{ s: a.s, size: a.s === 'blade' ? [a.r, a.r * 3.2, a.r * 0.3] : [a.r * 2, a.r * 2, a.r * 2], at: [0, 0, 0], q: [0, 0, 0, 1], c: a.c, m: a.m }]) }; this.rounds.set(k, o) } const g = o.a.group.clone(); g.scale.setScalar(a.r / o.r); return g }
  private grab(f: Fighter, b: Body) { b.pre.set(b.now); f.b.forEach((r, p) => { if (f.gone[p]) return; const t = r.translation(), q = r.rotation(); b.now.set([t.x, t.y, t.z, q.x, q.y, q.z, q.w], p * 7) }); if (f.pet && !f.pet.dead) { const t = f.pet.b.translation(), q = f.pet.b.rotation(); b.now.set([t.x, t.y, t.z, q.x, q.y, q.z, q.w], PETS * 7) } }
  /** One robot with its whole loadout under the lamp, before the fight. */
  show(w: Weapon, look: Look | number = 0, where = 'stadium', number = typeof look === 'number' ? look : 0) { this.unshow(); this.go(where); this.gore.clear(); this.mode = 'show'; const kit = new Kit(w, typeof look === 'number' ? tidyLook(null, look) : look, number), g = new THREE.Group(); g.add(...kit.all); this.scene.add(g); this.stage = { kit, g, t: 0, w, dance: -1 }; this.pose(this.stage) }
  /** The dressing room: the robot alone, doing its victory dance now and then. */
  dress(w: Weapon, look: Look, number: number, moving: boolean) { const t = this.mode === 'show' && this.stage?.dance !== -1 ? this.stage?.t ?? 9 : 9, y = this.stage?.g.rotation.y; if (this.fight) this.end(); this.show(w, look, 'stadium', number); this.stage!.kit.arm.group.visible = false; this.stage!.t = t; this.stage!.dance = moving ? look.dance : -2; if (y !== undefined) this.stage!.g.rotation.y = y; this.pose(this.stage!) }
  unshow() { if (this.stage) { this.scene.remove(this.stage.g); this.stage.kit.dispose(); this.stage = null } }
  private pose(s: { kit: Kit; t: number; w: Weapon; dance: number }) {
    const t = s.t, br = Math.sin(t * 2.2) * 0.03, down = b3.set(0, -1, 0).clone(), at: THREE.Vector3[] = [], q: THREE.Quaternion[] = [], dir = (x: number, y: number, z: number) => new THREE.Quaternion().setFromUnitVectors(down, a3.set(x, y, z).normalize())
    const turn = [new THREE.Quaternion(), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.04 + br, 0.12, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.02 - br, Math.sin(t * 1.4) * 0.25, 0)), dir(-0.55, -0.8, 0.12 + br), dir(-0.35, 0.1 + br, 0.95), s.w.off?.kind === 'shield' ? dir(0.35, -0.75, 0.5) : dir(0.55, -0.8, 0.12 - br), s.w.off?.kind === 'shield' ? dir(-0.1, 0.2, 0.95) : dir(0.35, 0.1 - br, 0.95), dir(-0.22, -1, 0.1), dir(-0.06, -1, -0.08), dir(0.22, -1, 0.04), dir(0.06, -1, -0.1)]; let hop = 0
    if (s.dance >= 0) { const d = dance(s.dance, t); turn[1] = new THREE.Quaternion().setFromEuler(new THREE.Euler(d.lean, d.twist, 0)); turn[3] = dir(...d.r[0]); turn[4] = dir(...d.r[1]); turn[5] = dir(...d.l[0]); turn[6] = dir(...d.l[1]); hop = Math.max(0, Math.sin(t * 9)) * 0.1 * d.hop }
    for (let p = 0; p < 11; p++) { q[p] = turn[p]; at[p] = p ? at[PARENT[p]].clone().add(new THREE.Vector3(...BODY[p].par).applyQuaternion(q[PARENT[p]])).sub(new THREE.Vector3(...BODY[p].self).applyQuaternion(q[p])) : new THREE.Vector3(0, 0.975 + hop, 0); s.kit.bot.parts[p].position.copy(at[p]); s.kit.bot.parts[p].quaternion.copy(q[p]) }
    const hand = (f: number, g: THREE.Object3D | undefined, z: number, tilt: number) => { if (!g) return; g.quaternion.setFromEuler(new THREE.Euler(0.12, 0, tilt)); g.position.copy(at[f]).add(a3.set(0, -0.17, 0).applyQuaternion(q[f])).add(a3.set(0, 0, z).applyQuaternion(g.quaternion)) }
    hand(FARM_R, s.kit.arm.group, 0, 0.62 + br); if (s.w.pic?.aims) s.kit.arm.group.quaternion.multiply(qa.setFromAxisAngle(UP, Math.PI / 2)); hand(FARM_L, s.kit.off?.group, s.w.off?.kind === 'shield' ? 0.07 : 0, s.w.off?.kind === 'shield' ? 0 : -0.3 - br)
    if (s.kit.pet && s.w.pet) { s.kit.pet.group.position.set(s.w.pet.move === 'fly' ? 0.72 : 0.85, s.w.pet.move === 'fly' ? 1.75 + Math.sin(t * 4) * 0.06 : s.w.pet.r + Math.max(0, Math.sin(t * 7)) * (s.w.pet.move === 'hop' ? 0.12 : 0.03), 0.3); s.kit.pet.group.rotation.y = Math.sin(t * 2) * 0.3; if (s.w.pet.move === 'fly') s.kit.flap(t) }
    s.kit.bot.face01(0, false, s.dance === -1 && t > 2.2 && t < 3.6, t, 2.6)
  }
  /** Where a fighter's head is on the screen, for the name tag. */
  tag(i: number): { x: number; y: number } | null { const f = this.fight?.f[i], b = this.b[i]; if (!f || !b || f.dead) return null; a3.fromArray(b.now, HEAD * 7); a3.y += this.big > 1 ? 0.62 : 0.42; a3.project(this.camera); return a3.z > 1 ? null : { x: (a3.x / 2 + 0.5) * this.cw, y: (0.5 - a3.y / 2) * this.ch } }
  private snd(f: () => void) { if (!this.quiet) f() }

  frame(dt: number) {
    const c = this.r.domElement; if (c.clientWidth !== this.cw || c.clientHeight !== this.ch) this.size()
    if (this.fight && this.mode === 'watch' && !this.quiet && this.post.watch(dt)) this.size()
    for (const b of this.b) b.arm.color(); this.stage?.kit.arm.color()
    dt = Math.min(dt, 0.05); this.t += dt; let k = this.speed * (this.fight ? PACE : 1)
    if (this.stop > 0) { this.stop -= dt; k *= 0.03 } else if (this.slow > 0) { this.slow -= dt; k *= this.slowTo }
    else this.slowTo = 1
    this.now += (k - this.now) * Math.min(1, dt * (k < this.now ? 60 : 9)); const sd = dt * this.now; setRate(this.now)
    if (this.fight && this.mode === 'watch') this.run(sd)
    this.gore.newBolts(); this.live(sd); this.gore.update(sd); this.magic.update(sd); this.debris(sd); this.chamber.floor.flush(this.r); if (this.scenery) this.scenery.update(sd, this.t, this.camera.position, this.fight?.falling); else this.chamber.update(sd, this.t)
    this.flash.intensity *= Math.max(0, 1 - dt * 9); this.shake *= Math.max(0, 1 - dt * 5); this.kick *= Math.max(0, 1 - dt * 6); this.post.kick = this.kick
    if (this.fight && !this.scenery) { let r = 0; for (const g of this.fight.f) if (!g.gone[CHEST]) { const p = this.b[g.i].now, l = Math.hypot(p[CHEST * 7], p[CHEST * 7 + 2]); if (l > r) { r = l; a3.set(p[CHEST * 7], 0, p[CHEST * 7 + 2]) } } this.chamber.near(a3.x, a3.z, Math.min(1, dt * 5)) }
    this.aim(dt); this.off.forEach((o, i) => { this.off[i] = o + (this.aside[i] - o) * Math.min(1, dt * 4) }); this.camera.setViewOffset(this.cw, this.ch, -this.off[0] * this.cw, this.off[1] * this.ch, this.cw, this.ch); if (!this.scenery) this.chamber.mirror(this.r, this.scene, this.camera, this.post.wide, this.post.high, this.post.shine); this.post.render(this.scene, this.camera); setMotor(this.quiet || this.scenery ? 0 : 0.05 + this.chamber.busy * 0.25)
  }
  private now = 1
  private run(sd: number) {
    const f = this.fight!; this.acc += sd; let n = 0
    while (this.acc >= DT && n++ < 10) { this.acc -= DT; f.step(); f.f.forEach((g, i) => this.grab(g, this.b[i])); for (const s of f.shots) if (s.on) { const t = s.b.translation(), o = this.shots.get(s); if (o) { o.pre = o.now; o.now = [t.x, t.y, t.z] } else { const g = this.round(s.i, s.magic, s.ammo); this.scene.add(g); this.shots.set(s, { g, pre: [t.x, t.y, t.z], now: [t.x, t.y, t.z], magic: s.magic ? f.f[s.i].w.spell!.c : '' }) } } for (const e of f.ev) this.event(e); f.ev.length = 0 }
    if (n > 10) this.acc = 0
    this.props?.update(f, f.t, sd); if (f.vacuum) this.snd(sfx.vacuum)
    if (f.over && !this.ended && (this.after += sd) > 1.5) { this.ended = true; this.chamber.cheer = 4; this.chamber.say('WINNER'); this.onEnd?.(f.winner) }
    const u = this.acc / DT
    f.f.forEach((g, i) => {
      const b = this.b[i]; for (let p = 0; p <= PETS; p++) { const o = b.kit.piece(p), k = p * 7, no = p === PETS ? !g.pet || g.pet.dead : p >= g.b.length || g.gone[p]; o.visible = !no; if (no) continue; o.position.fromArray(b.pre, k).lerp(a3.fromArray(b.now, k), u); o.quaternion.copy(qa.fromArray(b.pre, k + 3).slerp(qb.fromArray(b.now, k + 3), u)); if (p === HEAD && this.big > 1) { o.scale.setScalar(this.big); o.position.add(a3.set(0, 0.13, 0).applyQuaternion(o.quaternion)) } o.updateMatrixWorld() }
      b.pain = Math.max(g.shock > 0 || g.swarm > 0 || g.burn > 0 ? 0.8 : g.hp < 30 ? 0.35 : 0, b.pain - sd * 1.6); { const off = g.dead ? f.t - g.deadAt : 0; b.bot.face01(Math.min(1, b.pain), g.dead, f.won(i), this.t, g.dead ? (off > 1.4 ? 0.04 : R() < 0.5 ? 2.4 : 0.1) : g.hp < 30 && R() < 0.15 ? 0.4 : g.cast ? 6 : 2.6) } b.kit.beam?.set(g.beam, this.t); if (g.pet && g.w.pet!.move === 'fly') b.kit.flap(f.t)
      if (b.sight) { const s = g.sight; b.sight.visible = !!s && Math.sin(f.t * 60) > -0.6; if (s) { a3.set(...s.a); b3.set(...s.b); const l = a3.distanceTo(b3); b.sight.position.copy(a3).lerp(b3, 0.5); b.sight.quaternion.setFromUnitVectors(UP, b3.sub(a3).normalize()); b.sight.scale.set(0.006, l, 0.006) } }
      if (b.bubble) { b.bubble.visible = g.bubble > 0 && !g.dead; b.bubble.position.fromArray(b.now, CHEST * 7); b.bubble.position.y -= 0.28; const w = Math.sin(this.t * 3 + i) * 0.03; b.bubble.scale.set(0.82 + w, 1.08 - w, 0.82 + w); const u2 = (b.bubble.material as THREE.ShaderMaterial).uniforms; u2.t.value = this.t; u2.k.value = g.bubble / 26 }
      // Smear behind a moving weapon.
      if (g.w.soft > 0.25 && !g.gone[WEAPON] && sd > 0) {
        // Floppy things lag behind the hand and wobble back.
        const e = b.arm.group, at = a3.set(0, g.w.reach * 0.7, 0).applyMatrix4(e.matrixWorld), v = b3.copy(at).sub(b.old).divideScalar(Math.max(sd, 0.004)); if (b.old.lengthSq() < 0.01) v.set(0, 0, 0); b.old.copy(at); v.y += 1.6; v.applyQuaternion(qa.copy(e.quaternion).invert()); const lim = (n: number) => Math.max(-1.1, Math.min(1.1, n)), kx = lim(-v.x * 0.13) * g.w.soft, kz = lim(-v.z * 0.13) * g.w.soft, st = Math.min(sd, 0.02)
        b.bv.x += ((kx - b.bend.x) * 170 - b.bv.x * 9) * st; b.bv.y += ((kz - b.bend.y) * 170 - b.bv.y * 9) * st; b.bend.x = lim(b.bend.x + b.bv.x * st); b.bend.y = lim(b.bend.y + b.bv.y * st); b.bend.z = 1; for (const m of b.arm.mats) m.u.bend.value.copy(b.bend)
      }
      const w = g.w, tip = a3.set(0, w.reach, 0).applyMatrix4(b.arm.group.matrixWorld), mid = b3.set(0, w.reach * 0.45, 0).applyMatrix4(b.arm.group.matrixWorld), tp = b.tp
      if (sd > 0) { if (!b.tn) for (let j = 0; j < 14; j++) tp.set([tip.x, tip.y, tip.z, mid.x, mid.y, mid.z], j * 6); b.tn = 1; tp.copyWithin(6, 0, 13 * 6); tp.set([tip.x, tip.y, tip.z, mid.x, mid.y, mid.z], 0); const v = Math.hypot(tp[0] - tp[12], tp[1] - tp[13], tp[2] - tp[14]) / Math.max(0.004, sd * 2), m = b.trail.material as THREE.ShaderMaterial; m.uniforms.a.value += (Math.min(0.3, Math.max(0, v - 6) * 0.03) * (g.gone[WEAPON] ? 0 : 1) - m.uniforms.a.value) * 0.4; const pa = b.trail.geometry.attributes.position as THREE.BufferAttribute; swish(tp, pa.array as Float32Array); pa.needsUpdate = true }
    })
    for (const [s, o] of this.shots) { if (!(s as { on: boolean }).on) { this.scene.remove(o.g); this.shots.delete(s); continue } o.g.position.set(o.pre[0] + (o.now[0] - o.pre[0]) * u, o.pre[1] + (o.now[1] - o.pre[1]) * u, o.pre[2] + (o.now[2] - o.pre[2]) * u); const v = a3.set(o.now[0] - o.pre[0], o.now[1] - o.pre[1], o.now[2] - o.pre[2]); if (v.lengthSq() > 1e-6) o.g.quaternion.setFromUnitVectors(b3.set(0, 1, 0), v.normalize()); if (o.magic && sd > 0) { this.gore.puff(o.g.position, { c: o.magic, hdr: 3, size: 0.3, grow: -0.4, life: 0.3, add: true, spread: 0.04 }, 2) } }
  }
  /** Armor plates that came off. */
  private debris(sd: number) { for (const l of this.loose) { if (l.rest) continue; const p = l.o.position; l.v.y -= 14 * sd; p.addScaledVector(l.v, sd); l.o.quaternion.premultiply(qa.setFromAxisAngle(a3.copy(l.w).normalize(), l.w.length() * sd)); const boxy = this.where.room, r = boxy ? Math.max(Math.abs(p.x), Math.abs(p.z)) : Math.hypot(p.x, p.z), W = boxy ? this.where.size - 0.15 : 7.4; if (r < this.where.size && p.y < l.r && p.y > -0.5) { p.y = l.r; if (Math.abs(l.v.y) > 1.5) this.snd(() => sfx.clank()); l.v.y *= -0.35; l.v.x *= 0.6; l.v.z *= 0.6; l.w.multiplyScalar(0.5); if (l.v.length() < 0.4) l.rest = true } if (r > W) { l.v.x *= -0.3; l.v.z *= -0.3; p.x *= W / r; p.z *= W / r } if (p.y < -2.4) { l.rest = true; l.o.visible = false } } }
  private world(b: Body, p: number, v: THREE.Vector3, o = new THREE.Vector3()) { return o.copy(v).applyMatrix4(b.kit.piece(p).matrixWorld) }
  /** Things that keep going: open wounds, fire, sparks, bees. */
  private live(sd: number) {
    const g = this.gore, f = this.fight; let bees = 0; if (!f || sd <= 0) { this.beeMesh.count = 0; return }
    const put = (x: number, y: number, z: number, c: THREE.Color) => { if (bees >= 240) return; const m = new THREE.Matrix4().makeRotationY(R() * 6).setPosition(x, y, z); this.beeMesh.setMatrixAt(bees, m); this.beeMesh.setColorAt(bees++, c) }
    f.f.forEach((a, i) => {
      const b = this.b[i], chest = a.gone[CHEST] ? null : this.world(b, CHEST, a3.set(0, 0, 0)), e = a.w.effect
      for (const w of b.bleed) { w.t += sd; if (w.t > 7 || a.gone[w.p]) continue; const beat = Math.max(0, Math.sin(w.t * 11)) ** 2, k = Math.max(0.05, 1 - w.t / 7), at = this.world(b, w.p, w.a), d = b3.copy(w.a).normalize().applyQuaternion(b.bot.parts[w.p].quaternion), n = sd * (110 + 800 * beat) * k * g.calm; for (let j = 0; j < n || R() < n - j; j++) g.drop(P([at.x, at.y, at.z]), d.x * (1.5 + beat * 3.6 * k) + (R() - 0.5) * 0.8, d.y * (1.5 + beat * 3.6 * k) + 0.6 + (R() - 0.5) * 0.8, d.z * (1.5 + beat * 3.6 * k) + (R() - 0.5) * 0.8, 0.004 + R() * R() * 0.013) }
      const burn = a.burn > 0 || (a.dead && a.how === 'burned' && f.t - a.deadAt < 4), many = (n: number) => Math.floor(sd * n + R())
      for (let p = 0; p < 11; p++) { if (a.gone[p]) continue; if (burn) { b.bot.each(p, (m) => { m.u.char.value = Math.min(0.75, m.u.char.value + sd * 0.35) }); for (let n = many(9); n > 0; n--) { const o = b.bot.parts[p].position; g.puff(o, { c: '#ff7a1c', hdr: 2.6, size: 0.2, grow: 0.15, life: 0.35, add: true, vy: 1.8, spread: 0.1 }); if (R() < 0.18) g.puff(o, { c: '#141210', size: 0.25, grow: 0.7, life: 0.9, vy: 1.7, spread: 0.1 }) } } const fr = a.ice > 0 || a.how === 'shattered' ? 0.75 : 0; b.bot.each(p, (m) => { m.u.frost.value += (fr - m.u.frost.value) * Math.min(1, sd * 4); m.u.flash.value = Math.max(0, m.u.flash.value - sd * 7) }) }
      if (a.shock > 0) for (let j = 0; j < 4; j++) { const p = 1 + Math.floor(R() * 10), q = PARENT[p]; if (!a.gone[p] && !a.gone[q]) g.bolt(b.bot.parts[p].position, b.bot.parts[q].position, 0.3) }
      if (a.cast && !a.gone[FARM_L]) { const h = this.world(b, FARM_L, a3.set(0, -0.2, 0)), c = a.w.spell!.c; g.puff(h, { c, hdr: 3.5, size: 0.16, grow: 0.5, life: 0.2, add: true, spread: 0.05 }, 2); for (let n = many(60); n > 0; n--) { const u = R() * 6.28, r = 0.5; g.puff({ x: h.x + Math.cos(u) * r, y: h.y + (R() - 0.5) * 0.6, z: h.z + Math.sin(u) * r }, { c, hdr: 2.5, size: 0.07, life: 0.25, add: true }) } }
      if (a.beam) { const e = P(a.beam.b), h = new THREE.Color(a.w.glow); g.tint = [h.r * 9 + 1, h.g * 9 + 1, h.b * 9 + 1]; g.sparks(e, many(120), 5); g.puff(e, { c: a.w.glow, hdr: 4, size: 0.3, grow: 0.6, life: 0.12, add: true }); g.puff(P(a.beam.a), { c: a.w.glow, hdr: 4, size: 0.28, life: 0.08, add: true }); this.light(a.beam.b, a.w.glow, 26); this.snd(sfx.beam) }
      if (a.w.pet && a.pet && !a.pet.dead && a.w.pet.effect !== 'none') { const o = b.kit.piece(PETS).position, c = { fire: '#ff7a1c', ice: '#bfe4f5', electric: '#6fb8ff', poison: '#6fd01a' }[a.w.pet.effect as string]; if (c && many(12)) g.puff(o, { c, hdr: 2, size: 0.14, grow: 0.1, life: 0.35, add: true, vy: 0.6, spread: 0.14 }) }
      // A broken robot smokes and sparks.
      if ((a.hp < 35 || (a.dead && f.t - a.deadAt < 6)) && chest) { if (many(5)) g.puff(chest, { c: '#1b1c1e', size: 0.2, grow: 0.6, life: 1, vy: 1, spread: 0.12 }); if (many(1.6)) { g.tint = [9, 6, 2.4]; g.sparks(chest, 7, 3); this.snd(sfx.crackle) } }
      if (a.poison > 0 && !a.gone[HEAD]) { const h = this.world(b, HEAD, a3.set(0, -0.08, 0.17)), d = b3.set(0, 0, 1).applyQuaternion(b.bot.parts[HEAD].quaternion); for (let n = many(70); n > 0; n--) g.drop(P([h.x, h.y, h.z]), d.x * 2.4 + (R() - 0.5), 0.6 + R(), d.z * 2.4 + (R() - 0.5), 0.008 + R() * 0.014, 3) }
      if (a.swarm > 0 && chest) { const c = new THREE.Color(f.f[a.lastBy]?.w.swarm ?? '#e8b21a'), k = new THREE.Color('#151008'); b.bees.forEach((z, j) => { z.a += sd * z.s; put(chest.x + Math.cos(z.a) * z.r, chest.y - 0.3 + z.h * 0.9 + Math.sin(z.a * 2.3) * 0.08, chest.z + Math.sin(z.a * 1.1) * z.r, j % 3 ? c : k) }); this.snd(sfx.buzz) }
      // The weapon shows what it does before it hits anyone.
      if (!a.gone[WEAPON] && e !== 'none') { const tip = this.world(b, WEAPON, a3.set((R() - 0.5) * 0.25, a.w.reach * (0.55 + R() * 0.45), (R() - 0.5) * 0.25)), t = P([tip.x, tip.y, tip.z]); if (e === 'fire') for (let n = many(26); n > 0; n--) g.puff(t, { c: '#ff7a1c', hdr: 2.4, size: 0.2, grow: 0.1, life: 0.35, add: true, vy: 1.5, spread: 0.08 }); if (e === 'ice' && many(14)) g.puff(t, { c: '#bfe4f5', size: 0.22, grow: 0.4, life: 0.9, vy: -0.4, spread: 0.1 }); if (e === 'electric' && R() < 0.4) { const o = this.world(b, WEAPON, b3.set(0, a.w.reach * 0.5, 0)); g.bolt(t, o, 0.22) } if (e === 'poison' && many(8)) g.drop(t, 0, 0, 0, 0.012, 3); if (e === 'goo' && many(12)) g.drop(t, 0, 0, 0, 0.014, 2); if (e === 'explode' && many(20)) { g.tint = [9, 5, 1.6]; g.sparks(t, 1, 2) } if (e === 'swarm') { const c = new THREE.Color(a.w.swarm); b.bees.slice(0, 9).forEach((z) => { z.a += sd * z.s * 0.6; const o = this.world(b, WEAPON, b3.set(Math.cos(z.a) * z.r * 0.7, a.w.reach * 0.75 + Math.sin(z.a * 1.7) * 0.2, Math.sin(z.a) * z.r * 0.7)); put(o.x, o.y, o.z, c) }) } }
    })
    this.beeMesh.count = bees; this.beeMesh.instanceMatrix.needsUpdate = true; if (this.beeMesh.instanceColor) this.beeMesh.instanceColor.needsUpdate = true
  }
  private hurtAt(b: Body, p: number, at: V3, dir: V3, r: number) { const o = b.bot.parts[p]; o.updateMatrixWorld(); const l = o.worldToLocal(a3.set(at[0] - dir[0] * 0.14, at[1] - dir[1] * 0.14 + (R() - 0.5) * 0.12, at[2] - dir[2] * 0.14)), lim = p === CHEST ? 0.2 : p === HEAD ? 0.16 : p === PELVIS ? 0.15 : 0.09; if (l.length() > lim) l.setLength(lim); b.bot.each(p, (m) => wound(m, l, r)) }
  private event(e: Ev) {
    const g = this.gore, f = this.fight!
    if (e.k === 'swing') return this.snd(() => sfx.whoosh(e.heavy))
    if (e.k === 'dodge') { this.snd(() => sfx.whoosh(1)); for (let i = 0; i < 4; i++) g.puff({ x: e.at[0], y: 0.05, z: e.at[2] }, { c: '#8d918c', size: 0.22, grow: 0.7, life: 0.4, speed: 0.9, spread: 0.16 }); return }
    if (e.k === 'slam') { this.snd(() => sfx.slam(e.v)); for (let i = 0; i < 3; i++) g.puff({ x: e.at[0], y: 0.05, z: e.at[2] }, { c: '#6d706c', size: 0.3, grow: 0.8, life: 0.5, speed: 0.8, spread: 0.1 }); return }
    if (e.k === 'clash') { g.tint = [9, 5, 1.6]; g.sparks(P(e.at), 26, 5); this.light(e.at, '#ffd08a', 30); this.snd(() => sfx.clash(e.v)); return }
    if (e.k === 'shot') { g.puff(P(e.at), { c: '#ffb04a', hdr: 4, size: 0.4, grow: 1, life: 0.09, add: true }, 2); g.puff(P(e.at), { c: '#77746e', size: 0.22, grow: 0.9, life: 0.6, speed: 0.7, spread: 0.05 }, 4); this.light(e.at, '#ffb35a', 40); this.snd(sfx.shot); return }
    if (e.k === 'blast') {
      if (e.fx === 'loud') { for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; g.puff(P(e.at), { c: '#cfe0e6', size: 0.3, grow: 1.4, life: 0.28, speed: 0, spread: 0.02 }); const s = g; s.drop(P(e.at), Math.cos(a) * 9, 0.6, Math.sin(a) * 9, 0.006, 1) } g.tint = [2, 2.4, 3]; this.snd(sfx.honk); this.shake = Math.max(this.shake, 0.12); return }
      g.puff(P(e.at), { c: '#ff9a3a', hdr: 3, size: 0.8, grow: 3.5, life: 0.2, add: true, spread: 0.25, speed: 2 }, 6); g.puff(P(e.at), { c: '#ff5a14', hdr: 3, size: 0.6, grow: 2.4, life: 0.5, add: true, spread: 0.3, speed: 3.4 }, 16); g.puff(P(e.at), { c: '#4a4642', size: 0.55, grow: 1.4, life: 1.2, speed: 2.4, vy: 1, spread: 0.4 }, 10); g.tint = [9, 5, 1.6]; g.sparks(P(e.at), 60, 11); this.chamber.floor.splat(e.at[0], e.at[2], 2.6, 0.7, true); this.light(e.at, '#ff9a4a', 70); this.shake = 0.4; this.kick = 1; this.snd(sfx.boom); return
    }
    if (e.k === 'bomb') { g.tint = [9, 4, 1]; g.sparks(P(e.at), 30, 5); this.light(e.at, '#ff7a2a', 50); return this.snd(sfx.card) }
    if (e.k === 'warn') { this.magic.rune(e.at[0], e.at[2], 1.3, '#ff3b2a', 0.95); return }
    if (e.k === 'toss') return this.snd(() => { sfx.whoosh(3); sfx.whoosh(1) })
    if (e.k === 'parry') { g.tint = [9, 7, 3]; g.sparks(P(e.at), 40, 7); g.puff(P(e.at), { c: '#ffe9a8', hdr: 4, size: 0.5, grow: 2.4, life: 0.12, add: true }); this.light(e.at, '#ffe0a8', 60); this.snd(() => sfx.clash(12)); return }
    if (e.k === 'grab') return this.snd(sfx.scream)
    if (e.k === 'ripple') { const c = this.dust(); for (let i = 0; i < 3; i++) g.puff({ x: e.at[0] + (R() - 0.5) * 0.5, y: 0.08, z: e.at[2] + (R() - 0.5) * 0.5 }, { c, size: 0.3, grow: 0.7, life: 0.4, vy: 2.6, speed: 0.6, spread: 0.12 }); g.chunk('bit', { x: e.at[0], y: 0.1, z: e.at[2] }, 1, 2.6, 0.035); this.shake = Math.max(this.shake, 0.09); this.snd(() => sfx.slam(5)); return }
    if (e.k === 'bubble') { g.puff(P(e.at), { c: '#bfe8ff', hdr: 2, size: 0.3, grow: 1.6, life: 0.2, add: true }, 2); this.snd(sfx.boing); if (e.broke) { for (let i = 0; i < 26; i++) g.puff({ x: e.at[0] + (R() - 0.5), y: e.at[1] + (R() - 0.5) * 1.4, z: e.at[2] + (R() - 0.5) }, { c: ['#9fe8ff', '#ffb0f0', '#fff0a8'][i % 3], hdr: 2, size: 0.09, life: 0.5, add: true, speed: 1.6, g: 3 }); this.snd(sfx.pop) } return }
    if (e.k === 'revive') { this.magic.pillar(e.at[0], e.at[2], '#ffd84a'); this.magic.wave(e.at[0], e.at[2], 4, '#ffd84a'); this.light(e.at, '#ffd84a', 90); this.snd(sfx.heal); this.snd(sfx.card); this.onKill?.(e.i, -1, 'revive'); this.chamber.say('NOT DEAD YET'); return }
    if (e.k === 'lucky') { for (let i = 0; i < 16; i++) g.puff(P(e.at), { c: ['#ffd84a', '#7dff5a', '#ff6ad0'][i % 3], hdr: 3, size: 0.14, life: 0.6, add: true, speed: 3.4, spread: 0.1 }); this.light(e.at, '#ffe07a', 80); this.snd(sfx.card); this.shake = Math.max(this.shake, 0.2); return }
    if (e.k === 'pack') { for (let i = 0; i < 12; i++) g.puff(P(e.at), { c: '#4dff8a', hdr: 2.4, size: 0.12, life: 0.7, add: true, vy: 1.6, spread: 0.3 }); this.snd(sfx.heal); return }
    if (e.k === 'roll') return this.snd(() => sfx.slam(6))
    if (e.k === 'thorn') { const c = '#5fae3a'; g.puff(P(e.at), { c, hdr: 1.6, size: 0.1, life: 0.3, speed: 2.6 }, 5); this.b[e.i].pain = 1; return }
    if (e.k === 'fall') {
      const [x, , z] = e.at, p = { x, y: 0.1, z }; this.shake = Math.max(this.shake, 0.22)
      if (e.what === 'shark') { this.splash(p, 40); this.snd(sfx.bite); this.snd(sfx.splat); return }
      if (e.what === 'meteor') { this.magic.wave(x, z, 4, '#ff8a3a'); g.chunk('bit', p, 16, 6, 0.06); this.kick = 1; return }
      if (e.what === 'geyser') { this.magic.pillar(x, z, '#ff6a1a'); for (let i = 0; i < 26; i++) g.puff({ x: x + (R() - 0.5) * 0.5, y: 0.1 + R() * 0.6, z: z + (R() - 0.5) * 0.5 }, { c: i % 3 ? '#ff5a14' : '#ffb03a', hdr: 3, size: 0.4, grow: 0.8, life: 0.6, add: true, vy: 5 + R() * 5, speed: 0.8 }); g.tint = [9, 3, 0.6]; g.sparks(p, 50, 9); g.puff(p, { c: '#241a17', size: 0.5, grow: 1.4, life: 1.3, vy: 2, speed: 1.2 }, 6); this.chamber.floor.splat(x, z, 1.4, 0.8, true); this.light([x, 1, z], '#ff7a2a', 110); this.snd(sfx.fire); this.snd(sfx.boom); return }
      if (e.what === 'anvil') { this.snd(() => sfx.clank()); this.snd(() => sfx.slam(9)); g.puff(p, { c: '#6d706c', size: 0.4, grow: 1.2, life: 0.6, speed: 2.4, spread: 0.2 }, 10); g.tint = [9, 5, 1.6]; g.sparks(p, 24, 5) }
      else { this.magic.pillar(x, z, '#8fd0ff'); for (let i = 0; i < 5; i++) g.bolt({ x: x + (R() - 0.5), y: 8, z: z + (R() - 0.5) }, { x: x + (R() - 0.5) * 0.7, y: 0.05, z: z + (R() - 0.5) * 0.7 }, 0.7); g.tint = [3, 6, 11]; g.sparks(p, 50, 7); this.light([x, 1, z], '#8fd0ff', 130); this.kick = 1; this.chamber.floor.splat(x, z, 1, 0.7, true); this.snd(sfx.zap); this.snd(sfx.boom) } return
    }
    const b = this.b['i' in e ? e.i : 0]
    if (e.k === 'hit') {
      const by = this.b[e.by], p = P(e.at), d = P(e.dir), big = e.dmg > 11; b.pain = 1; this.hurtAt(b, e.part, e.at, e.dir, 0.05 + Math.min(0.13, e.dmg * 0.006) + e.sharp * 0.03); b.bot.each(e.part, (m) => { m.u.flash.value = 0.5 })
      g.spray(p, d, 26 + e.dmg * 5 + e.sharp * 40, 3 + e.dmg * 0.13, e.sharp > 0.4 ? 0.35 : 0.6); if (big) g.chunk('gear', p, 1 + Math.floor(e.dmg / 9), 3, 0.028); if (big && R() < 0.5) g.chunk('cable', p, 1, 3, 0.02); g.tint = [9, 6, 2.4]; g.sparks(p, 4 + Math.floor(e.dmg * 0.8), 4)
      if (by && f.f[e.by].atk && !/shoot|burst|spray|lob|beam|barrage|snipe|trap/.test(f.f[e.by].atk!.kind)) for (const m of by.arm.mats) m.u.gore.value = Math.min(1, m.u.gore.value + 0.05 + e.dmg * 0.006)
      // Time only stops for the few hits that really deserve it.
      if (e.dmg > 26 && this.t > this.calmTill) { this.stop = 0.06; this.calmTill = this.t + 5 } this.shake = Math.max(this.shake, 0.04 + e.dmg * 0.007); if (e.dmg > 18) this.kick = Math.max(this.kick, 0.5); this.snd(() => (e.sharp > 0.4 ? sfx.slice(e.dmg) : sfx.thud(e.dmg))); if (e.dmg > 15 || R() < 0.12) this.snd(sfx.scream)
      const x = e.fx; if (x === 'fire') { g.puff(p, { c: '#ff7a1c', hdr: 3, size: 0.4, grow: 1, life: 0.4, add: true, speed: 2 }, 10); this.light(e.at, '#ff8a3a', 50); this.snd(sfx.fire) } if (x === 'ice') { g.chunk('ice', p, 7, 3.4, 0.03); g.puff(p, { c: '#cfeaf5', size: 0.3, grow: 1, life: 0.6, speed: 1 }, 6); this.snd(sfx.ice) } if (x === 'electric') { g.tint = [2, 5, 11]; g.sparks(p, 30, 6); this.light(e.at, '#7fc4ff', 90); this.snd(sfx.zap) } if (x === 'goo') { g.spray(p, d, 60, 3, 0.8, 1.3, 2); this.snd(sfx.splat) } if (x === 'poison') { g.spray(p, d, 30, 3, 0.7, 1, 3); this.snd(sfx.splat) } if (x === 'bounce') this.snd(sfx.boing)
      return
    }
    if (e.k === 'cut') {
      this.chamber.cheer = Math.max(this.chamber.cheer, 1); b.bot.cut(e.part); const par = PARENT[e.part], icy = f.f[e.i].how === 'shattered'; const s = new THREE.Vector3(...BODY[e.part].self), q = new THREE.Vector3(...BODY[e.part].par); b.bleed.push({ p: par, a: q, t: icy ? 5 : 0 }, { p: e.part, a: s, t: 3 })
      b.bot.each(e.part, (m) => wound(m, s, 0.12)); b.bot.each(par, (m) => wound(m, q, 0.13)); g.spray(P(e.at), { x: 0, y: 0.8, z: 0 }, e.part < 3 ? 260 : 130, 4.4, 0.7, 1.15); g.chunk('gear', P(e.at), e.part < 3 ? 7 : 3, 2.6, 0.034); g.chunk('bolt', P(e.at), 4, 2.6, 0.014); g.chunk('cable', P(e.at), 3, 2.6, 0.02); g.tint = [9, 6, 2.4]; g.sparks(P(e.at), 40, 6); if (icy) g.chunk('ice', P(e.at), 6, 3.5, 0.045)
      this.snd(sfx.cut); this.shake = Math.max(this.shake, 0.16); if (!f.f[e.i].dead) this.snd(sfx.scream); return
    }
    if (e.k === 'plate') { const o = b.bot.plates.get(e.part); g.tint = [9, 5, 1.6]; g.sparks(P(e.at), 22, 5); this.snd(() => sfx.clank()); if (o?.parent) { this.scene.attach(o); const c = this.world(b, e.part, a3.set(0, 0, 0)); this.loose.push({ o, v: new THREE.Vector3(e.at[0] - c.x, 0, e.at[2] - c.z).normalize().multiplyScalar(2 + R() * 2).setY(3 + R() * 2.5), w: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(20), r: 0.13, rest: false }) } return }
    if (e.k === 'block') { const w = f.f[e.i].w.off!, c = w.parts[0].c; g.tint = [9, 6, 2.4]; g.sparks(P(e.at), e.broke ? 70 : 34, 6); g.puff(P(e.at), { c: '#ffffff', hdr: 3, size: 0.5, grow: 2, life: 0.1, add: true }); this.light(e.at, '#ffe0a8', 40); this.snd(() => sfx.block(e.broke)); if (w.effect === 'bounce') this.snd(sfx.boing); if (e.broke) { g.chunk('bit', P(e.at), 14, 4, 0.04); g.puff(P(e.at), { c, size: 0.4, grow: 1.4, life: 0.4, speed: 2 }, 5); this.shake = 0.2 } return }
    if (e.k === 'cast') return this.snd(sfx.charge)
    if (e.k === 'heal') { const c = this.world(b, CHEST, a3.set(0, -0.2, 0)); for (let i = 0; i < 10; i++) g.puff(c, { c: '#4dff8a', hdr: 2.6, size: 0.12, life: 0.8, add: true, vy: 1.4, spread: 0.3 }); this.snd(sfx.heal); return }
    if (e.k === 'spell') {
      const c = f.f[e.i].w.spell!.c, [x, y, z] = e.at; this.tint[e.kind] = c; this.light([x, y + 1, z], c, 40); this.snd(() => sfx.magic(e.kind))
      if (e.kind === 'heal') this.magic.rune(x, z, 2, c, 0.9); if (e.kind === 'nova') this.magic.rune(x, z, 2.4, c, 0.5); if (e.kind === 'strike') this.magic.rune(x, z, 2.6, c, 0.75); if (e.kind === 'rain') this.magic.rune(x, z, 3.4, c, 1.9); if (e.kind === 'pull') { this.magic.hole(x, 1.4, z, c, e.dur); this.magic.rune(x, z, 3, c, e.dur) } return
    }
    if (e.k === 'boom') {
      const c = this.tint[e.kind] ?? '#ffffff', p = P(e.at), h = new THREE.Color(c); this.magic.wave(e.at[0], e.at[2], e.kind === 'nova' ? 7 : 5, c); this.light([e.at[0], 1, e.at[2]], c, 90); this.shake = Math.max(this.shake, 0.3); this.kick = 1
      if (e.kind === 'strike') { this.magic.pillar(e.at[0], e.at[2], c); this.chamber.floor.splat(e.at[0], e.at[2], 1.5, 0.7, true) }
      g.puff(p, { c, hdr: 3, size: 0.5, grow: 2, life: 0.35, add: true, speed: 4, spread: 0.3 }, 16); g.tint = [h.r * 9 + 1, h.g * 9 + 1, h.b * 9 + 1]; g.sparks(p, 50, 9)
      if (e.fx === 'fire' || e.fx === 'explode') { g.puff(p, { c: '#ff5a14', hdr: 3, size: 0.5, grow: 2, life: 0.5, add: true, spread: 0.3, speed: 3.4 }, 12); g.puff(p, { c: '#4a4642', size: 0.5, grow: 1.2, life: 1.1, speed: 2, vy: 0.8, spread: 0.3 }, 10) } if (e.fx === 'ice') { g.chunk('ice', p, 20, 5, 0.045); this.snd(sfx.ice) } if (e.fx === 'electric') { for (let i = 0; i < 9; i++) { const a = R() * 6.28; g.bolt({ x: p.x, y: e.kind === 'strike' ? 7 : p.y, z: p.z }, { x: p.x + Math.cos(a) * 1.6, y: 0.05, z: p.z + Math.sin(a) * 1.6 }, 0.5) } this.snd(sfx.zap) } if (e.fx === 'poison' || e.fx === 'goo') g.spray(p, { x: 0, y: 0.8, z: 0 }, 120, 5, 1, 1.3, e.fx === 'goo' ? 2 : 3); this.snd(e.fx === 'loud' ? sfx.honk : sfx.boom); return
    }
    if (e.k === 'bite') { this.snd(sfx.bite); g.spray(P(e.at), { x: 0, y: 0.5, z: 0 }, 24, 2.6, 0.8); return }
    if (e.k === 'pethit') { const p = P(e.at); g.spray(p, { x: 0, y: 0.7, z: 0 }, e.dead ? 150 : 24, e.dead ? 4.5 : 2.5, 0.9); if (e.dead) { g.chunk('gear', p, 6, 4, 0.03); g.chunk('cable', p, 4, 4, 0.02); g.chunk('bit', p, 6, 4, 0.03); g.tint = [9, 5, 1.6]; g.sparks(p, 30, 6); this.shake = Math.max(this.shake, 0.12); this.snd(sfx.pop) } this.snd(sfx.squeak); return }
    if (e.k === 'pop') { g.tint = [9, 6, 2.4]; g.sparks(P(e.at), 60, 9); g.spray(P(e.at), { x: 0, y: 0.6, z: 0 }, 420, 5.5, 1, 1.25); g.chunk('gear', P(e.at), 16, 4.2, 0.045); g.chunk('bolt', P(e.at), 8, 4.5, 0.02); g.chunk('cable', P(e.at), 6, 4, 0.025); b.bot.cut(HEAD); b.bleed.push({ p: CHEST, a: new THREE.Vector3(...BODY[HEAD].par), t: 0 }); this.snd(sfx.pop); this.shake = 0.35; this.kick = 1; return }
    if (e.k === 'chew') { this.chamber.busy = 1; if (this.scenery) { this.scenery.bite(e.at[0], e.at[2]); this.splash({ x: e.at[0], y: -0.7, z: e.at[2] }, 26) } if (e.part >= WEAPON && e.part !== PET) { g.chunk('bit', P(e.at), 14, 5, 0.05); g.tint = [9, 5, 1.6]; g.sparks(P(e.at), 60, 8) } else { const n = e.part < 2 ? 330 : 90; g.spray(P([e.at[0], e.at[1] + 0.3, e.at[2]]), { x: -e.at[0] * 0.05, y: 1.25, z: -e.at[2] * 0.05 }, n, 8.5, 0.32, 1.5); g.chunk('gear', P(e.at), e.part < 2 ? 12 : 3, 6.4, 0.05); g.chunk('bolt', P(e.at), 2, 6, 0.02) } this.shake = Math.max(this.shake, 0.2); this.snd(this.scenery ? sfx.bite : sfx.chew); if (this.where.id === 'lake') this.snd(sfx.splat); if (this.where.id === 'volcano') this.snd(sfx.fire); return }
    if (e.k === 'die') {
      const last = f.f.filter((x) => !x.dead).length <= 1; this.focus = { i: e.i, p: CHEST, t: last ? 1.9 : 0.9 }; this.kick = 1; this.slowdown(last ? 1.5 : 0.35, last ? 0.16 : 0.45); if (last) this.snd(sfx.slow); this.snd(sfx.scream); this.onKill?.(e.i, e.by, e.how); this.chamber.cheer = 2; this.chamber.say(e.how.toUpperCase())
      if (e.how === 'exploded') { g.spray(P(e.at), { x: 0, y: 0.7, z: 0 }, 600, 7, 1, 1.4); g.chunk('gear', P(e.at), 30, 6, 0.055); g.chunk('bolt', P(e.at), 10, 6, 0.02) } if (e.how === 'shattered') { g.chunk('ice', P(e.at), 50, 5, 0.06); this.snd(sfx.ice) } if (e.how === 'bled out') g.spray(P(e.at), { x: 0, y: 0.3, z: 0 }, 120, 2.4, 1)
    }
  }
  private dust() { return { lake: '#8a6a48', mountain: '#eef5fb', volcano: '#4a3a34', moon: '#a8a6a2', restaurant: '#7a4a2a', bowling: '#b08858' }[this.where.id] ?? '#8d918c' }
  /** What comes up when something hits whatever is below the edge. */
  private splash(p: { x: number; y: number; z: number }, n: number) {
    const id = this.where.id, g = this.gore; if (id === 'volcano') { g.tint = [9, 3, 0.6]; g.sparks(p, n * 2, 9); g.puff(p, { c: '#ff5a14', hdr: 3, size: 0.4, grow: 0.8, life: 0.6, add: true, vy: 3, speed: 2 }, n >> 1); g.puff(p, { c: '#241a17', size: 0.4, grow: 1.2, life: 1.2, vy: 1.6, speed: 1 }, 6) }
    else for (let i = 0; i < n; i++) g.puff(p, { c: id === 'lake' ? (i % 2 ? '#dff0f2' : '#6fa3a8') : this.dust(), size: 0.16 + R() * 0.2, grow: 0.5, life: 0.5 + R() * 0.4, vy: 2 + R() * 3.4, speed: 1.6, spread: 0.3, g: 7 })
  }
  private light(at: V3, c: string, k: number) { this.flash.position.set(at[0], at[1] + 0.3, at[2]); this.flash.color.set(c); this.flash.intensity = Math.max(this.flash.intensity, k) }
  private slowdown(t: number, k: number) { if (k <= this.slowTo) { this.slow = Math.max(this.slow, t); this.slowTo = k } }
  private aim(dt: number) {
    const f = this.fight, wide = this.camera.aspect < 0.8 ? 1.5 : 1; let want = 1, at = b3.set(0, 1, 0), dist = 9, high = 3.4, rate = 2.4
    if (this.mode === 'show' && this.stage) {
      const s = this.stage; s.t += dt; this.pose(s); if (s.dance === -1) s.g.rotation.y = -0.55 + s.t * 0.24; else s.g.rotation.y = -0.15 + Math.sin(s.t * 0.5) * 0.55; if (s.t < 0.3) s.g.position.y = (1 - s.t / 0.3) ** 2 * 1.5; else if (s.g.position.y) { s.g.position.y = 0; this.shake = 0.12; for (let i = 0; i < 14; i++) this.gore.puff({ x: (R() - 0.5) * 0.9, y: 0.05, z: (R() - 0.5) * 0.6 }, { c: '#6d706c', size: 0.3, grow: 0.9, life: 0.7, speed: 1.2 }) } s.g.updateMatrixWorld()
      // Starts close to the face, pulls back to show the whole kit.
      const k = 1 - Math.max(0, 1 - Math.max(0, s.t - 0.7) / 0.9) ** 3, far = (1.75 + (this.stage.w.reach > 1.35 ? 3.05 : 2.75) * k) * (this.camera.aspect < 0.8 ? 1.12 : 1); this.camera.position.set(-0.25 + 0.15 * k, 1.75 - 0.3 * k, far); this.camera.lookAt(-0.1 * k, 1.5 - 0.37 * k, 0); this.camera.position.y += (R() - 0.5) * this.shake; this.from.copy(this.camera.position); this.look.set(0, 1.2, 0); if (s.dance !== -1) { { const far = this.cw < 620 ? 6.6 : 3.6; this.camera.position.set(0, 1.35, far); this.camera.lookAt(0, this.cw < 620 ? 1.12 : 0.98, 0) } } return
    }
    if (f) {
      const alive = f.f.filter((g) => !g.dead), who = (alive.length ? alive : f.f).filter((g) => !g.gone[CHEST]); let x0 = 9, x1 = -9, y0 = 9, y1 = -9, z0 = 9, z1 = -9; for (const g of who) { a3.fromArray(this.b[g.i].now, CHEST * 7); x0 = Math.min(x0, a3.x); x1 = Math.max(x1, a3.x); y0 = Math.min(y0, a3.y); y1 = Math.max(y1, a3.y); z0 = Math.min(z0, a3.z); z1 = Math.max(z1, a3.z) } if (who.length) at.set((x0 + x1) / 2, Math.max(0.5, ((Math.max(0, y0) + y1) / 2) * 0.85), (z0 + z1) / 2)
      // Someone flew off: look at the pair from the side instead of along the line between them.
      if (who.length === 2) { const p = this.b[who[0].i].now, q = this.b[who[1].i].now, k = CHEST * 7, dx = q[k] - p[k], dz = q[k + 2] - p[k + 2], l = Math.hypot(dx, dz); if (l > 2.2) { const c = Math.sin(this.ang) * dx / l + Math.cos(this.ang) * dz / l, s = Math.cos(this.ang) * dx / l - Math.sin(this.ang) * dz / l; if (Math.abs(c) > 0.25) this.ang -= dt * Math.sign(c * s || 1) * Math.min(1.1, (l - 2.2) * 0.45) * Math.abs(c) } }
      let spread = 0.8; for (const g of who) spread = Math.max(spread, a3.fromArray(this.b[g.i].now, CHEST * 7).distanceTo(at)); dist = 2.7 + spread * 1.6; high = 0.95 + spread * 0.6; rate = 2.4 + Math.min(4, Math.max(0, spread - 1.4) * 2.2)
      if (this.focus && (this.focus.t -= dt) > 0) { const g = f.f[this.focus.i]; const p = this.b[g.i].now; at.lerp(a3.fromArray(p, this.focus.p * 7).setY(Math.max(-0.2, p[this.focus.p * 7 + 1])), 0.75); dist = 3.6; high = 1.5 + (p[8] < 0 ? 1.6 : 0); rate = 6 }
      else if (f.over && f.winner >= 0 && this.ended) { at.fromArray(this.b[f.winner].now, CHEST * 7); dist = 3.4; high = 0.9 }
      want = this.now < 0.5 ? 0.5 : 0.14
    } else want = 0.05
    this.ang += dt * want; dist *= wide; const r = Math.min(7.7, dist); a3.set(at.x + Math.sin(this.ang) * r, Math.max(0.6, at.y + high * (dist > 7.7 ? 1 + (dist - 7.7) * 0.22 : 1)), at.z + Math.cos(this.ang) * r); const l = Math.hypot(a3.x, a3.z); if (l > 7.7) { a3.x *= 7.7 / l; a3.z *= 7.7 / l }
    const k = 1 - Math.exp(-dt * rate); this.wide(dt, f); this.from.lerp(a3, k); this.look.lerp(at, 1 - Math.exp(-dt * rate * 1.6)); this.camera.position.copy(this.from); const s = this.shake; this.camera.position.x += (R() - 0.5) * s; this.camera.position.y += (R() - 0.5) * s; this.camera.lookAt(this.look); this.camera.rotateZ((R() - 0.5) * s * 0.1)
  }
  /** Opens the lens when somebody would be out of the picture, closes it slowly afterwards. */
  private wide(dt: number, f: Fight | null) {
    const base = this.camera.aspect < 0.8 ? 54 : 40; let need = base
    if (f && !f.over) { const c = this.camera; c.updateMatrixWorld(); for (const g of f.f) { if (g.dead || g.gone[CHEST]) continue; a3b.fromArray(this.b[g.i].now, CHEST * 7).applyMatrix4(c.matrixWorldInverse); const d = Math.max(1, -a3b.z), t = Math.max((Math.abs(a3b.x) + 0.6) / d / c.aspect, (Math.abs(a3b.y) + 0.9) / d); need = Math.max(need, Math.atan(t * 1.08) * 114.6) } }
    need = Math.min(base + (this.camera.aspect < 0.8 ? 50 : 34), need); const was = this.camera.fov, to = was + (need - was) * Math.min(1, dt * (need > was ? 14 : 1.2)); if (Math.abs(to - was) > 0.01) { this.camera.fov = to; this.camera.updateProjectionMatrix() }
  }
  /** For the tests and for tuning. */
  get info() { return { calls: this.r.info.render.calls, tris: this.r.info.render.triangles, radius: RADIUS } }
}
