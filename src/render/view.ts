// Shows a fight: moves the models to where the physics says they are, turns events into gore and sound, slows time and points the camera.
import * as THREE from 'three'
import { Fight, DT, PARENT, BODY, HEAD, CHEST, PELVIS, WEAPON, RADIUS, type Ev, type Fighter } from '../../shared/sim.ts'
import type { Weapon, V3 } from '../../shared/weapon.ts'
import { Arm, Doll, partMesh } from './models.ts'
import { Chamber, reflections } from './chamber.ts'
import { Gore } from './gore.ts'
import { Post } from './post.ts'
import { wound, type Stuff } from './stuff.ts'
import { sfx, setRate, setMotor } from '../sfx.ts'

export const COLORS = ['#f4c20d', '#1fa2d8', '#78b82a', '#a45cf0']
const P = (v: V3) => ({ x: v[0], y: v[1], z: v[2] }), R = Math.random, a3 = new THREE.Vector3(), b3 = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion()
interface Body { doll: Doll; arm: Arm; pre: Float32Array; now: Float32Array; pain: number; bleed: { p: number; a: THREE.Vector3; t: number }[]; bees: { a: number; r: number; h: number; s: number }[]; trail: THREE.Mesh; tn: number; tp: Float32Array }
export class View {
  camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60); scene = new THREE.Scene(); chamber = new Chamber(); gore = new Gore(this.chamber.floor); fight: Fight | null = null
  /** Moves the picture aside for a menu, as part of the screen: right and up. */
  aside: [number, number] = [0, 0]; private off = [0, 0]
  speed = 1; quiet = false; mode: 'watch' | 'show' | 'idle' = 'idle'
  onEnd: ((winner: number) => void) | null = null; onKill: ((i: number, by: number, how: string) => void) | null = null
  private r: THREE.WebGLRenderer; private post: Post; private b: Body[] = []; private acc = 0; private t = 0; private stop = 0; private slow = 0; private slowTo = 1; private shake = 0; private kick = 0; private ended = false; private after = 0
  private look = new THREE.Vector3(0, 1, 0); private from = new THREE.Vector3(0, 4, 9); private ang = 0.5; private focus: { i: number; p: number; t: number } | null = null
  private stage: { arm: Arm; t: number } | null = null; private shots = new Map<object, { g: THREE.Group; m: Stuff[]; pre: V3; now: V3 }>(); private flash: THREE.PointLight; private cw = 0; private ch = 0; private beeMesh: THREE.InstancedMesh
  constructor(canvas: HTMLCanvasElement) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace
    this.post = new Post(r); this.post.mood = { shade: '#12262a', dark: 0.62 }; this.scene.background = new THREE.Color('#07090a'); this.scene.environment = reflections(r); this.scene.environmentIntensity = 0.38; this.scene.fog = new THREE.Fog('#0b1112', 14, 34)
    this.flash = new THREE.PointLight('#ffb35a', 0, 9, 1.6); this.beeMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 8, 6).scale(0.8, 0.8, 1.5), new THREE.MeshStandardMaterial({ roughness: 0.4 }), 240); this.beeMesh.setColorAt(0, new THREE.Color(1, 1, 1)); this.beeMesh.count = 0; this.beeMesh.frustumCulled = false
    this.scene.add(this.chamber.group, this.gore.group, this.flash, this.beeMesh); this.size()
  }
  size() { const c = this.r.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; this.cw = w; this.ch = h; this.post.size(w, h); this.camera.aspect = w / h; this.camera.fov = w / h < 0.8 ? 54 : 40; this.camera.updateProjectionMatrix() }
  // ---- fights ----
  start(ws: Weapon[], colors: number[], seed: number) {
    this.end(); this.gore.clear(); this.chamber.floor.clear(); const f = (this.fight = new Fight(ws, seed)); this.ended = false; this.after = 0; this.acc = 0; this.slow = this.stop = 0; this.slowTo = 1; this.focus = null; this.mode = 'watch'; this.ang = R() * 6
    f.f.forEach((g, i) => {
      const doll = new Doll(COLORS[colors[i] % COLORS.length]), arm = new Arm(ws[i]); for (const p of doll.parts) this.scene.add(p); this.scene.add(arm.group)
      const tg = new THREE.BufferGeometry(), N = 14; tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); tg.setAttribute('k', new THREE.BufferAttribute(new Float32Array(Array.from({ length: N * 2 }, (_, j) => 1 - Math.floor(j / 2) / (N - 1))), 1)); const ix: number[] = []; for (let j = 0; j < N - 1; j++) ix.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); tg.setIndex(ix)
      const trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 0 } }, vertexShader: 'attribute float k; varying float v; void main() { v = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float v; uniform float a; void main() { gl_FragColor = vec4(vec3(.9, .95, 1.), v * v * a); }' })); trail.frustumCulled = false; this.scene.add(trail)
      const b: Body = { doll, arm, pre: new Float32Array(84), now: new Float32Array(84), pain: 0, bleed: [], bees: Array.from({ length: 26 }, () => ({ a: R() * 7, r: 0.12 + R() * 0.38, h: R(), s: 5 + R() * 8 })), trail, tn: 0, tp: new Float32Array(N * 6) }; this.b.push(b); this.grab(g, b); b.pre.set(b.now)
    })
    this.post.prepare(this.scene, this.camera)
  }
  end() {
    for (const b of this.b) { for (const p of b.doll.parts) this.scene.remove(p); this.scene.remove(b.arm.group, b.trail); b.trail.geometry.dispose(); (b.trail.material as THREE.Material).dispose(); b.doll.dispose(); b.arm.dispose() }
    for (const s of this.shots.values()) this.freeShot(s); this.shots.clear(); this.b = []; this.fight?.free(); this.fight = null; this.unshow()
  }
  private freeShot(s: { g: THREE.Group; m: Stuff[] }) { this.scene.remove(s.g); s.g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() }); s.m.forEach((m) => m.dispose()) }
  private grab(f: Fighter, b: Body) { b.pre.set(b.now); f.b.forEach((r, p) => { if (f.gone[p]) return; const t = r.translation(), q = r.rotation(); b.now.set([t.x, t.y, t.z, q.x, q.y, q.z, q.w], p * 7) }) }
  /** One weapon turning under the lamp, before the fight. */
  show(w: Weapon) { this.unshow(); this.mode = 'show'; const arm = new Arm(w); this.scene.add(arm.group); this.stage = { arm, t: 0 } }
  unshow() { if (this.stage) { this.scene.remove(this.stage.arm.group); this.stage.arm.dispose(); this.stage = null } }
  /** Where a fighter's head is on the screen, for the name tag. */
  tag(i: number): { x: number; y: number } | null { const f = this.fight?.f[i], b = this.b[i]; if (!f || !b || f.dead) return null; a3.fromArray(b.now, HEAD * 7); a3.y += 0.42; a3.project(this.camera); return a3.z > 1 ? null : { x: (a3.x / 2 + 0.5) * this.cw, y: (0.5 - a3.y / 2) * this.ch } }
  private snd(f: () => void) { if (!this.quiet) f() }

  frame(dt: number) {
    const c = this.r.domElement; if (c.clientWidth !== this.cw || c.clientHeight !== this.ch) this.size()
    if (this.fight && this.mode === 'watch' && this.post.watch(dt)) this.size()
    dt = Math.min(dt, 0.05); this.t += dt; let k = this.speed
    if (this.stop > 0) { this.stop -= dt; k *= 0.03 } else if (this.slow > 0) { this.slow -= dt; k *= this.slowTo }
    else this.slowTo = 1
    this.now += (k - this.now) * Math.min(1, dt * (k < this.now ? 60 : 5)); const sd = dt * this.now; setRate(this.now)
    if (this.fight && this.mode === 'watch') this.run(sd)
    this.gore.newBolts(); this.live(sd); this.gore.update(sd); this.chamber.floor.flush(this.r); this.chamber.update(sd, this.t)
    this.flash.intensity *= Math.max(0, 1 - dt * 9); this.shake *= Math.max(0, 1 - dt * 5); this.kick *= Math.max(0, 1 - dt * 6); this.post.kick = this.kick
    this.aim(dt); this.off.forEach((o, i) => { this.off[i] = o + (this.aside[i] - o) * Math.min(1, dt * 4) }); this.camera.setViewOffset(this.cw, this.ch, -this.off[0] * this.cw, this.off[1] * this.ch, this.cw, this.ch); this.post.render(this.scene, this.camera); setMotor(this.quiet ? 0 : 0.05 + this.chamber.busy * 0.25)
  }
  private now = 1
  private run(sd: number) {
    const f = this.fight!; this.acc += sd; let n = 0
    while (this.acc >= DT && n++ < 10) { this.acc -= DT; f.step(); f.f.forEach((g, i) => this.grab(g, this.b[i])); for (const s of f.shots) if (s.on) { const t = s.b.translation(), o = this.shots.get(s); if (o) { o.pre = o.now; o.now = [t.x, t.y, t.z] } else if (s.w.ammo) { const g = new THREE.Group(), m: Stuff[] = [], a = s.w.ammo; partMesh({ s: a.s, size: a.s === 'blade' ? [a.r, a.r * 3.2, a.r * 0.3] : [a.r * 2, a.r * 2, a.r * 2], at: [0, 0, 0], q: [0, 0, 0, 1], c: a.c, m: a.m }, g, m); this.scene.add(g); this.shots.set(s, { g, m, pre: [t.x, t.y, t.z], now: [t.x, t.y, t.z] }) } } for (const e of f.ev) this.event(e); f.ev.length = 0 }
    if (n > 10) this.acc = 0
    if (f.over && !this.ended && (this.after += sd) > 1.5) { this.ended = true; this.chamber.cheer = 3; this.onEnd?.(f.winner) }
    const u = this.acc / DT
    f.f.forEach((g, i) => {
      const b = this.b[i]; for (let p = 0; p < 12; p++) { const o = p === WEAPON ? b.arm.group : b.doll.parts[p], k = p * 7; o.visible = !g.gone[p]; if (g.gone[p]) continue; o.position.fromArray(b.pre, k).lerp(a3.fromArray(b.now, k), u); o.quaternion.copy(qa.fromArray(b.pre, k + 3).slerp(qb.fromArray(b.now, k + 3), u)); o.updateMatrixWorld() }
      b.pain = Math.max(g.shock > 0 || g.swarm > 0 || g.burn > 0 ? 0.8 : g.hp < 30 ? 0.35 : 0, b.pain - sd * 1.6); b.doll.face(Math.min(1, b.pain), g.dead, this.t)
      // Smear behind a moving weapon.
      const w = g.w, tip = a3.set(0, w.reach, 0).applyMatrix4(b.arm.group.matrixWorld), mid = b3.set(0, w.reach * 0.45, 0).applyMatrix4(b.arm.group.matrixWorld), tp = b.tp
      if (sd > 0) { if (!b.tn) for (let j = 0; j < 14; j++) tp.set([tip.x, tip.y, tip.z, mid.x, mid.y, mid.z], j * 6); b.tn = 1; tp.copyWithin(6, 0, 13 * 6); tp.set([tip.x, tip.y, tip.z, mid.x, mid.y, mid.z], 0); const v = Math.hypot(tp[0] - tp[12], tp[1] - tp[13], tp[2] - tp[14]) / Math.max(0.004, sd * 2), m = b.trail.material as THREE.ShaderMaterial; m.uniforms.a.value += (Math.min(0.3, Math.max(0, v - 6) * 0.03) * (g.gone[WEAPON] ? 0 : 1) - m.uniforms.a.value) * 0.4; (b.trail.geometry.attributes.position as THREE.BufferAttribute).copyArray(tp).needsUpdate = true }
    })
    for (const [s, o] of this.shots) { if (!(s as { on: boolean }).on) { this.freeShot(o); this.shots.delete(s); continue } o.g.position.set(o.pre[0] + (o.now[0] - o.pre[0]) * u, o.pre[1] + (o.now[1] - o.pre[1]) * u, o.pre[2] + (o.now[2] - o.pre[2]) * u); const v = a3.set(o.now[0] - o.pre[0], o.now[1] - o.pre[1], o.now[2] - o.pre[2]); if (v.lengthSq() > 1e-6) o.g.quaternion.setFromUnitVectors(b3.set(0, 1, 0), v.normalize()) }
  }
  private world(b: Body, p: number, v: THREE.Vector3, o = new THREE.Vector3()) { return o.copy(v).applyMatrix4((p === WEAPON ? b.arm.group : b.doll.parts[p]).matrixWorld) }
  /** Things that keep going: open wounds, fire, sparks, bees. */
  private live(sd: number) {
    const g = this.gore, f = this.fight; let bees = 0; if (!f || sd <= 0) { this.beeMesh.count = 0; return }
    const put = (x: number, y: number, z: number, c: THREE.Color) => { if (bees >= 240) return; const m = new THREE.Matrix4().makeRotationY(R() * 6).setPosition(x, y, z); this.beeMesh.setMatrixAt(bees, m); this.beeMesh.setColorAt(bees++, c) }
    f.f.forEach((a, i) => {
      const b = this.b[i], chest = a.gone[CHEST] ? null : this.world(b, CHEST, a3.set(0, 0, 0)), e = a.w.effect
      for (const w of b.bleed) { w.t += sd; if (w.t > 7 || a.gone[w.p]) continue; const beat = Math.max(0, Math.sin(w.t * 11)) ** 2, k = Math.max(0.05, 1 - w.t / 7), at = this.world(b, w.p, w.a), d = b3.copy(w.a).normalize().applyQuaternion(b.doll.parts[w.p].quaternion), n = sd * (110 + 800 * beat) * k * g.calm; for (let j = 0; j < n || R() < n - j; j++) g.drop(P([at.x, at.y, at.z]), d.x * (1.5 + beat * 3.6 * k) + (R() - 0.5) * 0.8, d.y * (1.5 + beat * 3.6 * k) + 0.6 + (R() - 0.5) * 0.8, d.z * (1.5 + beat * 3.6 * k) + (R() - 0.5) * 0.8, 0.004 + R() * R() * 0.013) }
      const burn = a.burn > 0 || (a.dead && a.how === 'burned' && f.t - a.deadAt < 4), many = (n: number) => Math.floor(sd * n + R())
      for (let p = 0; p < 11; p++) { if (a.gone[p]) continue; if (burn) { b.doll.each(p, (m) => { m.u.char.value = Math.min(0.75, m.u.char.value + sd * 0.35) }); for (let n = many(9); n > 0; n--) { const o = b.doll.parts[p].position; g.puff(o, { c: '#ff7a1c', hdr: 2.6, size: 0.2, grow: 0.15, life: 0.35, add: true, vy: 1.8, spread: 0.1 }); if (R() < 0.18) g.puff(o, { c: '#141210', size: 0.25, grow: 0.7, life: 0.9, vy: 1.7, spread: 0.1 }) } } const fr = a.ice > 0 || a.how === 'shattered' ? 0.75 : 0; b.doll.each(p, (m) => { m.u.frost.value += (fr - m.u.frost.value) * Math.min(1, sd * 4); m.u.flash.value = Math.max(0, m.u.flash.value - sd * 7) }) }
      if (a.shock > 0) for (let j = 0; j < 4; j++) { const p = 1 + Math.floor(R() * 10), q = PARENT[p]; if (!a.gone[p] && !a.gone[q]) g.bolt(b.doll.parts[p].position, b.doll.parts[q].position, 0.3) }
      if (a.poison > 0 && !a.gone[HEAD]) { const h = this.world(b, HEAD, a3.set(0, -0.08, 0.17)), d = b3.set(0, 0, 1).applyQuaternion(b.doll.parts[HEAD].quaternion); for (let n = many(70); n > 0; n--) g.drop(P([h.x, h.y, h.z]), d.x * 2.4 + (R() - 0.5), 0.6 + R(), d.z * 2.4 + (R() - 0.5), 0.008 + R() * 0.014, 3) }
      if (a.swarm > 0 && chest) { const c = new THREE.Color(f.f[a.lastBy]?.w.swarm ?? '#e8b21a'), k = new THREE.Color('#151008'); b.bees.forEach((z, j) => { z.a += sd * z.s; put(chest.x + Math.cos(z.a) * z.r, chest.y - 0.3 + z.h * 0.9 + Math.sin(z.a * 2.3) * 0.08, chest.z + Math.sin(z.a * 1.1) * z.r, j % 3 ? c : k) }); this.snd(sfx.buzz) }
      // The weapon shows what it does before it hits anyone.
      if (!a.gone[WEAPON] && e !== 'none') { const tip = this.world(b, WEAPON, a3.set((R() - 0.5) * 0.25, a.w.reach * (0.55 + R() * 0.45), (R() - 0.5) * 0.25)), t = P([tip.x, tip.y, tip.z]); if (e === 'fire') for (let n = many(26); n > 0; n--) g.puff(t, { c: '#ff7a1c', hdr: 2.4, size: 0.2, grow: 0.1, life: 0.35, add: true, vy: 1.5, spread: 0.08 }); if (e === 'ice' && many(14)) g.puff(t, { c: '#bfe4f5', size: 0.22, grow: 0.4, life: 0.9, vy: -0.4, spread: 0.1 }); if (e === 'electric' && R() < 0.4) { const o = this.world(b, WEAPON, b3.set(0, a.w.reach * 0.5, 0)); g.bolt(t, o, 0.22) } if (e === 'poison' && many(8)) g.drop(t, 0, 0, 0, 0.012, 3); if (e === 'goo' && many(12)) g.drop(t, 0, 0, 0, 0.014, 2); if (e === 'explode' && many(20)) { g.tint = [9, 5, 1.6]; g.sparks(t, 1, 2) } if (e === 'swarm') { const c = new THREE.Color(a.w.swarm); b.bees.slice(0, 9).forEach((z) => { z.a += sd * z.s * 0.6; const o = this.world(b, WEAPON, b3.set(Math.cos(z.a) * z.r * 0.7, a.w.reach * 0.75 + Math.sin(z.a * 1.7) * 0.2, Math.sin(z.a) * z.r * 0.7)); put(o.x, o.y, o.z, c) }) } }
    })
    this.beeMesh.count = bees; this.beeMesh.instanceMatrix.needsUpdate = true; if (this.beeMesh.instanceColor) this.beeMesh.instanceColor.needsUpdate = true
  }
  private hurtAt(b: Body, p: number, at: V3, dir: V3, r: number) { const o = b.doll.parts[p]; o.updateMatrixWorld(); const l = o.worldToLocal(a3.set(at[0] - dir[0] * 0.14, at[1] - dir[1] * 0.14 + (R() - 0.5) * 0.12, at[2] - dir[2] * 0.14)), lim = p === CHEST ? 0.2 : p === HEAD ? 0.16 : p === PELVIS ? 0.15 : 0.09; if (l.length() > lim) l.setLength(lim); b.doll.each(p, (m) => wound(m, l, r)) }
  private event(e: Ev) {
    const g = this.gore, f = this.fight!
    if (e.k === 'swing') return this.snd(() => sfx.whoosh(e.heavy))
    if (e.k === 'slam') { this.snd(() => sfx.slam(e.v)); for (let i = 0; i < 3; i++) g.puff({ x: e.at[0], y: 0.05, z: e.at[2] }, { c: '#6d706c', size: 0.3, grow: 0.8, life: 0.5, speed: 0.8, spread: 0.1 }); return }
    if (e.k === 'clash') { g.tint = [9, 5, 1.6]; g.sparks(P(e.at), 26, 5); this.light(e.at, '#ffd08a', 30); this.snd(() => sfx.clash(e.v)); return }
    if (e.k === 'shot') { g.puff(P(e.at), { c: '#ffb04a', hdr: 4, size: 0.4, grow: 1, life: 0.09, add: true }, 2); g.puff(P(e.at), { c: '#77746e', size: 0.22, grow: 0.9, life: 0.6, speed: 0.7, spread: 0.05 }, 4); this.light(e.at, '#ffb35a', 40); this.snd(sfx.shot); return }
    if (e.k === 'blast') {
      if (e.fx === 'loud') { for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; g.puff(P(e.at), { c: '#cfe0e6', size: 0.3, grow: 1.4, life: 0.28, speed: 0, spread: 0.02 }); const s = g; s.drop(P(e.at), Math.cos(a) * 9, 0.6, Math.sin(a) * 9, 0.006, 1) } g.tint = [2, 2.4, 3]; this.snd(sfx.honk); this.shake = Math.max(this.shake, 0.12); return }
      g.puff(P(e.at), { c: '#ff9a3a', hdr: 3, size: 0.8, grow: 3.5, life: 0.2, add: true, spread: 0.25, speed: 2 }, 6); g.puff(P(e.at), { c: '#ff5a14', hdr: 3, size: 0.6, grow: 2.4, life: 0.5, add: true, spread: 0.3, speed: 3.4 }, 16); g.puff(P(e.at), { c: '#1b1917', size: 0.7, grow: 1.6, life: 1.6, speed: 2, vy: 0.8, spread: 0.3 }, 18); g.tint = [9, 5, 1.6]; g.sparks(P(e.at), 60, 11); this.chamber.floor.splat(e.at[0], e.at[2], 2.6, 0.7, true); this.light(e.at, '#ff9a4a', 70); this.shake = 0.4; this.kick = 1; this.snd(sfx.boom); return
    }
    const b = this.b[e.i]
    if (e.k === 'hit') {
      const by = this.b[e.by], p = P(e.at), d = P(e.dir), big = e.dmg > 11; b.pain = 1; this.hurtAt(b, e.part, e.at, e.dir, 0.05 + Math.min(0.13, e.dmg * 0.006) + e.sharp * 0.03); b.doll.each(e.part, (m) => { m.u.flash.value = 0.5 })
      g.spray(p, d, 26 + e.dmg * 5 + e.sharp * 40, 3 + e.dmg * 0.13, e.sharp > 0.4 ? 0.35 : 0.6); if (big) g.chunk('meat', p, 1 + Math.floor(e.dmg / 9), 3, 0.028); if (big && e.part === HEAD && R() < 0.5) g.chunk('bone', p, 2, 3, 0.012)
      if (f.f[e.by].w.style !== 'shoot') for (const m of by.arm.mats) m.u.gore.value = Math.min(1, m.u.gore.value + 0.05 + e.dmg * 0.006)
      this.stop = big ? 0.07 : 0.03; this.shake = Math.max(this.shake, 0.04 + e.dmg * 0.007); if (big) this.kick = Math.max(this.kick, 0.5); this.snd(() => (e.sharp > 0.4 ? sfx.slice(e.dmg) : sfx.thud(e.dmg))); if (e.dmg > 15 || R() < 0.12) this.snd(sfx.scream)
      const x = e.fx; if (x === 'fire') { g.puff(p, { c: '#ff7a1c', hdr: 3, size: 0.4, grow: 1, life: 0.4, add: true, speed: 2 }, 10); this.light(e.at, '#ff8a3a', 50); this.snd(sfx.fire) } if (x === 'ice') { g.chunk('ice', p, 7, 3.4, 0.03); g.puff(p, { c: '#cfeaf5', size: 0.3, grow: 1, life: 0.6, speed: 1 }, 6); this.snd(sfx.ice) } if (x === 'electric') { g.tint = [2, 5, 11]; g.sparks(p, 30, 6); this.light(e.at, '#7fc4ff', 90); this.snd(sfx.zap) } if (x === 'goo') { g.spray(p, d, 60, 3, 0.8, 1.3, 2); this.snd(sfx.splat) } if (x === 'poison') { g.spray(p, d, 30, 3, 0.7, 1, 3); this.snd(sfx.splat) } if (x === 'bounce') this.snd(sfx.boing)
      return
    }
    if (e.k === 'cut') {
      b.doll.cut(e.part); const par = PARENT[e.part], icy = f.f[e.i].how === 'shattered'; const s = new THREE.Vector3(...BODY[e.part].self), q = new THREE.Vector3(...BODY[e.part].par); b.bleed.push({ p: par, a: q, t: icy ? 5 : 0 }, { p: e.part, a: s, t: 3 })
      b.doll.each(e.part, (m) => wound(m, s, 0.12)); b.doll.each(par, (m) => wound(m, q, 0.13)); g.spray(P(e.at), { x: 0, y: 0.8, z: 0 }, e.part < 3 ? 260 : 130, 4.4, 0.7, 1.15); g.chunk('meat', P(e.at), e.part < 3 ? 7 : 3, 2.6, 0.034); g.chunk('bone', P(e.at), 2, 2.4, 0.014); if (icy) g.chunk('ice', P(e.at), 6, 3.5, 0.045)
      this.snd(sfx.cut); this.shake = Math.max(this.shake, 0.16); if (!f.f[e.i].dead) { this.slowdown(0.35, 0.3); this.snd(sfx.scream) } return
    }
    if (e.k === 'pop') { g.spray(P(e.at), { x: 0, y: 0.6, z: 0 }, 420, 5.5, 1, 1.25); g.chunk('meat', P(e.at), 16, 4.2, 0.045); g.chunk('bone', P(e.at), 8, 4.5, 0.02); g.chunk('eye', P(e.at), 2, 3.4, 0.043); b.doll.cut(HEAD); b.bleed.push({ p: CHEST, a: new THREE.Vector3(...BODY[HEAD].par), t: 0 }); this.snd(sfx.pop); this.shake = 0.35; this.kick = 1; return }
    if (e.k === 'chew') { this.chamber.busy = 1; if (e.part === WEAPON) { g.chunk('bit', P(e.at), 14, 5, 0.05); g.tint = [9, 5, 1.6]; g.sparks(P(e.at), 60, 8) } else { const n = e.part < 2 ? 330 : 90; g.spray(P([e.at[0], e.at[1] + 0.3, e.at[2]]), { x: -e.at[0] * 0.05, y: 1.25, z: -e.at[2] * 0.05 }, n, 8.5, 0.32, 1.5); g.chunk('meat', P(e.at), e.part < 2 ? 12 : 3, 6.4, 0.05); g.chunk('bone', P(e.at), 2, 6, 0.02) } this.shake = Math.max(this.shake, 0.2); this.snd(sfx.chew); return }
    if (e.k === 'die') {
      this.focus = { i: e.i, p: CHEST, t: 2.2 }; this.kick = 1; const last = f.f.filter((x) => !x.dead).length <= 1; this.slowdown(last ? 2.1 : 0.9, last ? 0.13 : 0.22); this.snd(sfx.slow); this.snd(sfx.scream); this.onKill?.(e.i, e.by, e.how)
      if (e.how === 'exploded') { g.spray(P(e.at), { x: 0, y: 0.7, z: 0 }, 600, 7, 1, 1.4); g.chunk('meat', P(e.at), 30, 6, 0.055); g.chunk('bone', P(e.at), 10, 6, 0.02) } if (e.how === 'shattered') { g.chunk('ice', P(e.at), 50, 5, 0.06); this.snd(sfx.ice) } if (e.how === 'bled out') g.spray(P(e.at), { x: 0, y: 0.3, z: 0 }, 120, 2.4, 1)
    }
  }
  private light(at: V3, c: string, k: number) { this.flash.position.set(at[0], at[1] + 0.3, at[2]); this.flash.color.set(c); this.flash.intensity = Math.max(this.flash.intensity, k) }
  private slowdown(t: number, k: number) { if (k <= this.slowTo) { this.slow = Math.max(this.slow, t); this.slowTo = k } }
  private aim(dt: number) {
    const f = this.fight, wide = this.camera.aspect < 0.8 ? 1.5 : 1; let want = 1, at = b3.set(0, 1, 0), dist = 9, high = 3.4, rate = 2.4
    if (this.mode === 'show' && this.stage) {
      const s = this.stage; s.t += dt; const g = s.arm.group, box = this.cam(g); g.rotation.set(0, s.t * 1.5 - 0.7, 0.28); const k = Math.min(1, s.t * 3.4), e = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; g.scale.setScalar(Math.max(0.01, e)); g.position.set(0, 1.12 - box * 0.5, 0); g.updateMatrixWorld()
      this.camera.position.set(0.35, 1.7, 2.35 * wide); this.camera.lookAt(0, this.camera.aspect < 0.8 ? 0.95 : 1.0, 0); this.from.copy(this.camera.position); this.look.set(0, 1.2, 0); return
    }
    if (f) {
      const alive = f.f.filter((g) => !g.dead), who = alive.length ? alive : f.f; at.set(0, 0, 0); let n = 0; for (const g of who) { if (g.gone[CHEST]) continue; at.add(a3.fromArray(this.b[g.i].now, CHEST * 7)); n++ } if (n) at.divideScalar(n); at.y = Math.max(0.5, at.y * 0.85)
      let spread = 0.8; for (const g of who) if (!g.gone[CHEST]) spread = Math.max(spread, a3.fromArray(this.b[g.i].now, CHEST * 7).distanceTo(at)); dist = 3.5 + spread * 1.75; high = 1.3 + spread * 0.75
      if (this.focus && (this.focus.t -= dt) > 0) { const g = f.f[this.focus.i]; const p = this.b[g.i].now; at.lerp(a3.fromArray(p, this.focus.p * 7).setY(Math.max(-0.2, p[this.focus.p * 7 + 1])), 0.75); dist = 3.6; high = 1.5 + (p[8] < 0 ? 1.6 : 0); rate = 6 }
      else if (f.over && f.winner >= 0 && this.ended) { at.fromArray(this.b[f.winner].now, CHEST * 7); dist = 3.4; high = 0.9 }
      want = this.now < 0.5 ? 0.5 : 0.14
    } else want = 0.05
    this.ang += dt * want; dist *= wide; const r = Math.min(7.7, dist); a3.set(at.x + Math.sin(this.ang) * r, Math.max(0.6, at.y + high * (dist > 7.7 ? 1 + (dist - 7.7) * 0.22 : 1)), at.z + Math.cos(this.ang) * r); const l = Math.hypot(a3.x, a3.z); if (l > 7.7) { a3.x *= 7.7 / l; a3.z *= 7.7 / l }
    const k = 1 - Math.exp(-dt * rate); this.from.lerp(a3, k); this.look.lerp(at, 1 - Math.exp(-dt * rate * 1.6)); this.camera.position.copy(this.from); const s = this.shake; this.camera.position.x += (R() - 0.5) * s; this.camera.position.y += (R() - 0.5) * s; this.camera.lookAt(this.look); this.camera.rotateZ((R() - 0.5) * s * 0.1)
  }
  private cam(g: THREE.Object3D) { let b = g.userData.tall as number | undefined; if (!b) { b = new THREE.Box3().setFromObject(g).max.y; g.userData.tall = b } return b }
  /** For the tests and for tuning. */
  get info() { return { calls: this.r.info.render.calls, tris: this.r.info.render.triangles, radius: RADIUS } }
}
