// Everything that flies: blood, meat, bone, sparks, fire, smoke, ice, bees. Only for show, the fight doesn't know about any of it.
import * as THREE from 'three'
import { RADIUS } from '../../shared/sim.ts'
import { WALL, type Floor } from './chamber.ts'
/** Where the ground ends and what is around it. */
export interface Shape { size: number; boxy: boolean; wall: number }
import { NOISE } from './stuff.ts'
import { join } from './models.ts'
const R = Math.random, D = 2600, C = 260, S = 900, W = 220
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color()
export type V = { x: number; y: number; z: number }
export interface Puff { c: string; hdr?: number; size: number; grow?: number; life: number; add?: boolean; vy?: number; spread?: number; speed?: number; drag?: number; g?: number }
export type Chunk = 'gear' | 'bolt' | 'cable' | 'ice' | 'bit'
export class Gore {
  group = new THREE.Group(); calm = 1; shape: Shape = { size: RADIUS, boxy: false, wall: WALL }
  private far(x: number, z: number) { return this.shape.boxy ? Math.max(Math.abs(x), Math.abs(z)) : Math.hypot(x, z) }
  private d = new Float32Array(D * 9); private dn = 0; private drops: THREE.InstancedMesh
  private c: { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; w: THREE.Vector3; s: number; t: number; rest: boolean; k: Chunk }[] = []; private chunks: Record<Chunk, THREE.InstancedMesh>
  private s = new Float32Array(S * 14); private sn = 0; private sprites: THREE.InstancedMesh; private sa: THREE.InstancedBufferAttribute; private sb: THREE.InstancedBufferAttribute
  private wall: THREE.InstancedMesh; private wn = 0; private wi: THREE.InstancedBufferAttribute
  private bolts: THREE.LineSegments; private bn = 0
  private floor: Floor
  constructor(floor: Floor) {
    this.floor = floor
    this.drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.1, color: '#ffffff', emissive: '#300002', emissiveIntensity: 0.35 }), D); this.drops.setColorAt(0, col.set('#8a0410')); this.drops.castShadow = true
    const mk = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.InstancedMesh(g, m, C); o.castShadow = true; o.frustumCulled = false; o.count = 0; this.group.add(o); return o }
    // What robots are full of.
    const teeth = Array.from({ length: 10 }, (_, i) => new THREE.BoxGeometry(0.36, 0.6, 0.5).translate(1.05, 0, 0).rotateY((i / 10) * Math.PI * 2)), steel = (c: string, r = 0.3) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.9, roughness: r })
    class Curl extends THREE.Curve<THREE.Vector3> { getPoint(t: number, o = new THREE.Vector3()) { return o.set(Math.sin(t * 5) * 0.9, (t - 0.5) * 3.4, Math.cos(t * 7) * 0.7) } }
    this.chunks = { gear: mk(join([new THREE.CylinderGeometry(1, 1, 0.5, 18, 1, true), new THREE.RingGeometry(0.4, 1, 18).rotateX(-Math.PI / 2).translate(0, 0.25, 0), new THREE.RingGeometry(0.4, 1, 18).rotateX(Math.PI / 2).translate(0, -0.25, 0), new THREE.CylinderGeometry(0.4, 0.4, 0.5, 12, 1, true), ...teeth]), steel('#a8a298')), bolt: mk(join([new THREE.CylinderGeometry(0.35, 0.35, 2, 8), new THREE.CylinderGeometry(0.75, 0.75, 0.6, 6).translate(0, 1.1, 0)]), steel('#8f979d')), cable: mk(new THREE.TubeGeometry(new Curl(), 18, 0.24, 6), new THREE.MeshStandardMaterial({ color: '#c4202a', roughness: 0.4 })), ice: mk(new THREE.OctahedronGeometry(1.2, 0), new THREE.MeshStandardMaterial({ color: '#bfe8ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.75, flatShading: true })), bit: mk(new THREE.BoxGeometry(1.6, 0.3, 1.1), steel('#7f858a', 0.4)) }
    const quad = new THREE.PlaneGeometry(1, 1); this.sa = new THREE.InstancedBufferAttribute(new Float32Array(S * 4), 4); this.sb = new THREE.InstancedBufferAttribute(new Float32Array(S * 4), 4); quad.setAttribute('a', this.sa); quad.setAttribute('b', this.sb)
    this.sprites = new THREE.InstancedMesh(quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec4 a, b; varying vec4 c; varying vec2 u; varying float add, sd; void main() { c = vec4(b.rgb, abs(b.a)); add = step(b.a, 0.); u = position.xy * 2.; sd = fract(a.x * 7.3 + a.z * 3.1) * 40.; vec4 p = viewMatrix * vec4(a.xyz, 1.); p.xy += position.xy * a.w; gl_Position = projectionMatrix * p; }', fragmentShader: `varying vec4 c; varying vec2 u; varying float add, sd; ${NOISE} void main() { float r = length(u), n = n3(vec3(u * 2.2, sd)); float k = smoothstep(1., .1, r + (n - .5) * .9) * c.a; if (k < .004) discard; gl_FragColor = vec4(c.rgb * k, k * (1. - add)); }` }), S)
    const wg = new THREE.PlaneGeometry(1, 1); this.wi = new THREE.InstancedBufferAttribute(new Float32Array(W), 1); wg.setAttribute('sd', this.wi)
    const wm = new THREE.MeshStandardMaterial({ color: '#5c0408', roughness: 0.12, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    wm.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sd; varying float vS; varying vec2 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = sd; vU = position.xy * 2.;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS; varying vec2 vU;' + NOISE).replace('#include <color_fragment>', 'vec2 q = vU; q.y -= .35; float a = atan(q.y, q.x), e = .2 + .3 * n3(vec3(cos(a) * 3., sin(a) * 3., vS * 50.)); float run = q.y < 0. ? smoothstep(.62, .8, n3(vec3(vU.x * 9., vS * 30., 1.))) * step(-1.3 * n3(vec3(floor(vU.x * 9.), vS * 9., 2.)), q.y) * step(abs(vU.x), .4) : 0.; float k = max(smoothstep(e, e * .8, length(q)), run); if (k < .5) discard;') }
    this.wall = new THREE.InstancedMesh(wg, wm, W); this.wall.count = 0
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(600 * 3), 3)); this.bolts = new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ color: new THREE.Color(3, 6, 12) }))
    for (const o of [this.drops, this.sprites, this.wall, this.bolts]) { o.frustumCulled = false; this.group.add(o) } this.sprites.renderOrder = 5; this.drops.count = this.sprites.count = 0
  }
  clear() { this.dn = this.sn = this.wn = 0; this.wall.count = 0; this.c = [] }
  drop(p: V, vx: number, vy: number, vz: number, size: number, c = 0) { if (this.dn >= D) return; const o = this.dn++ * 9; this.d.set([p.x, p.y, p.z, vx, vy, vz, size, c, 0], o) }
  /** A burst of blood. dir is where most of it goes. */
  spray(p: V, dir: V, n: number, speed: number, cone = 0.6, size = 1, c = 0) {
    n = Math.round(n * this.calm)
    for (let i = 0; i < n; i++) { const k = speed * (0.25 + R() * R() * 1.1), j = cone * 2 * speed * (0.3 + R() * 0.5); this.drop({ x: p.x + (R() - 0.5) * 0.1, y: p.y + (R() - 0.5) * 0.1, z: p.z + (R() - 0.5) * 0.1 }, dir.x * k + (R() - 0.5) * j, dir.y * k + (R() - 0.3) * j * 0.8, dir.z * k + (R() - 0.5) * j, (0.005 + R() * R() * R() * 0.026) * size, c) }
    if (c === 0) for (let i = 0; i < n / 14; i++) this.puff(p, { c: '#6d0208', size: 0.25 * size, grow: 1.6, life: 0.45, spread: 0.12, speed: speed * 0.12, vy: 0.4 })
  }
  chunk(k: Chunk, p: V, n: number, speed: number, size: number) { for (let i = 0; i < n; i++) { if (this.c.length >= C) this.c.shift(); this.c.push({ k, p: new THREE.Vector3(p.x + (R() - 0.5) * 0.2, p.y + (R() - 0.5) * 0.2, p.z + (R() - 0.5) * 0.2), v: new THREE.Vector3((R() - 0.5) * speed * 1.6, (0.35 + R()) * speed * 0.8, (R() - 0.5) * speed * 1.6), q: new THREE.Quaternion().random(), w: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(26), s: size * (0.5 + R() * 0.8), t: 0, rest: false }) } }
  puff(p: V, o: Puff, n = 1) { for (let i = 0; i < n; i++) { if (this.sn >= S) return; const a = R() * 6.283, b = R() * 2 - 1, r = Math.sqrt(1 - b * b), k = (o.speed ?? 0) * (0.4 + R() * 0.8), sp = o.spread ?? 0; col.set(o.c); const h = o.hdr ?? 1, l = o.life * (0.7 + R() * 0.6); this.s.set([p.x + (R() - 0.5) * sp * 2, p.y + (R() - 0.5) * sp * 2, p.z + (R() - 0.5) * sp * 2, Math.cos(a) * r * k, b * k + (o.vy ?? 0), Math.sin(a) * r * k, o.size * (0.7 + R() * 0.6), o.grow ?? 0, l, l, col.r * h, col.g * h, col.b * h, (o.add ? -1 : 1) * (1 + (o.g ?? 0))], this.sn++ * 14) } }
  sparks(p: V, n: number, speed: number, c: [number, number, number] = [9, 5, 1.6]) { for (let i = 0; i < n; i++) { const a = R() * 6.283, k = speed * (0.3 + R()); this.drop(p, Math.cos(a) * k * R(), k * (R() - 0.2), Math.sin(a) * k * R(), 0.006 + R() * 0.006, 1); this.tint = c } }
  tint: [number, number, number] = [9, 5, 1.6]
  bolt(a: V, b: V, wild = 0.18) { const p = this.bolts.geometry.attributes.position as THREE.BufferAttribute; let x = a.x, y = a.y, z = a.z; for (let i = 1; i <= 8; i++) { if (this.bn >= 598) return; const k = i / 8, w = i === 8 ? 0 : wild, u = a.x + (b.x - a.x) * k + (R() - 0.5) * w, v = a.y + (b.y - a.y) * k + (R() - 0.5) * w, t = a.z + (b.z - a.z) * k + (R() - 0.5) * w; p.setXYZ(this.bn++, x, y, z); p.setXYZ(this.bn++, u, v, t); x = u; y = v; z = t } }
  /** Bolts live for one frame: call before drawing new ones. */
  newBolts() { this.bn = 0 }
  update(dt: number) {
    // drops: blood 0, spark 1, water or goo 2 (green), poison 3
    const d = this.d; let n = 0
    for (let i = 0; i < this.dn; i++) {
      const o = i * 9, k = d[o + 7]; d[o + 8] += dt; d[o + 4] -= (k === 1 ? 9 : 14) * dt; const dr = 1 - dt * (k === 1 ? 1.5 : 0.5); d[o + 3] *= dr; d[o + 5] *= dr
      d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt
      const x = d[o], y = d[o + 1], z = d[o + 2], r = this.far(x, z); let dead = y < -2.4 || d[o + 8] > (k === 1 ? 0.7 : 4)
      if (y < 0.01 && r < this.shape.size && y > -0.6) { if (k === 0) this.floor.splat(x, z, d[o + 6] * (13 + R() * 14), 0.32 + R() * 0.4, false, d[o + 3], d[o + 5]); if (k === 1 && R() < 0.6) { d[o + 1] = 0.02; d[o + 4] *= -0.45 } else dead = true }
      if (r > this.shape.wall && y > -1) { if (k === 0 && d[o + 6] > 0.012) this.stain(x, y, z, d[o + 6] * (12 + R() * 14)); dead = true }
      if (dead) continue
      if (n !== i) d.copyWithin(n * 9, o, o + 9)
      const s = d[n * 9 + 6], v = v1.set(d[n * 9 + 3], d[n * 9 + 4], d[n * 9 + 5]), l = v.length(), long = Math.min(k === 1 ? 12 : 7, 1 + l * (k === 1 ? 0.9 : 0.75)); q4.setFromUnitVectors(up, v.divideScalar(l || 1)); const thin = 1 / Math.sqrt(long * 0.6 + 0.4); m4.compose(v2.set(x, y, z), q4, v1.set(s * thin, s * long * thin, s * thin)); this.drops.setMatrixAt(n, m4)
      if (k === 1) col.setRGB(...this.tint); else if (k === 0) col.setRGB(0.3, 0.004, 0.008); else if (k === 2) col.setRGB(0.3, 0.75, 0.1); else col.setRGB(0.2, 0.55, 0.02); this.drops.setColorAt(n, col); n++
    }
    this.dn = this.drops.count = n; this.drops.instanceMatrix.needsUpdate = true; if (this.drops.instanceColor) this.drops.instanceColor.needsUpdate = true
    const count: Record<Chunk, number> = { gear: 0, bolt: 0, cable: 0, ice: 0, bit: 0 }
    this.c = this.c.filter((c) => c.p.y > -2.3 && !(c.k === 'ice' && c.t > 5))
    for (const c of this.c) {
      c.t += dt
      if (!c.rest) {
        c.v.y -= 14 * dt; c.p.addScaledVector(c.v, dt); q4.setFromAxisAngle(v1.copy(c.w).normalize(), c.w.length() * dt); c.q.premultiply(q4); const r = this.far(c.p.x, c.p.z), W1 = this.shape.wall
        if (c.k !== 'ice' && c.k !== 'bit' && c.t < 1.2 && R() < dt * 20) this.drop(c.p, c.v.x * 0.4, c.v.y * 0.4, c.v.z * 0.4, 0.008 + R() * 0.012)
        if (c.p.y < c.s * 0.7 && r < this.shape.size && c.p.y > -0.5) { c.p.y = c.s * 0.7; if (c.k === 'gear' || c.k === 'cable') this.floor.splat(c.p.x, c.p.z, c.s * (3.5 + R() * 4), 0.5, false, c.v.x, c.v.z); c.v.y *= c.k === 'gear' ? -0.45 : -0.32; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.5); if (c.v.length() < 0.5) c.rest = true }
        if (r > W1 - c.s) { const k = (W1 - c.s) / r; c.p.x *= k; c.p.z *= k; if (c.k === 'gear' && Math.hypot(c.v.x, c.v.z) > 1.5) this.stain(c.p.x, c.p.y, c.p.z, c.s * 9); c.v.x *= -0.25; c.v.z *= -0.25 }
      }
      const s = c.k === 'ice' ? c.s * Math.min(1, 5 - c.t) : c.s; m4.compose(c.p, c.q, v1.setScalar(Math.max(0.001, s))); this.chunks[c.k].setMatrixAt(count[c.k]++, m4)
    }
    for (const k of Object.keys(count) as Chunk[]) { this.chunks[k].count = count[k]; this.chunks[k].instanceMatrix.needsUpdate = true }
    const s = this.s; n = 0
    for (let i = 0; i < this.sn; i++) { const o = i * 14; s[o + 8] -= dt; if (s[o + 8] <= 0) continue; const dr = Math.max(0, 1 - dt * 2.4); s[o + 3] *= dr; s[o + 4] *= dr; s[o + 5] *= dr; s[o] += s[o + 3] * dt; s[o + 1] += s[o + 4] * dt; s[o + 2] += s[o + 5] * dt; s[o + 6] += s[o + 7] * dt; if (n !== i) s.copyWithin(n * 14, o, o + 14); const e = n * 14, k = s[e + 8] / s[e + 9], add = s[e + 13] < 0; this.sa.setXYZW(n, s[e], s[e + 1], s[e + 2], s[e + 6]); this.sb.setXYZW(n, s[e + 10], s[e + 11], s[e + 12], (add ? -1 : 1) * Math.min(1, k * 1.8) * (add ? 0.9 : 0.55)); n++ }
    this.sn = this.sprites.count = n; this.sa.needsUpdate = this.sb.needsUpdate = true
    this.bolts.geometry.setDrawRange(0, this.bn); this.bolts.geometry.attributes.position.needsUpdate = true; this.bolts.visible = this.bn > 0
  }
  private stain(x: number, y: number, z: number, size: number) { if (y < -0.8 || y > (this.shape.boxy ? 4 : 6) || this.shape.wall > 9) return; const i = this.wn++ % W; let a = Math.atan2(x, z); const b = this.shape.boxy, w = this.shape.wall - 0.015, s = b && Math.abs(x) > Math.abs(z); if (b) a = s ? (x > 0 ? 1 : -1) * Math.PI / 2 : z > 0 ? 0 : Math.PI; m4.compose(b ? v2.set(s ? Math.sign(x) * w : x, y - size * 0.3, s ? z : Math.sign(z) * w) : v2.set(Math.sin(a) * (WALL - 0.02), y - size * 0.3, Math.cos(a) * (WALL - 0.02)), q4.setFromAxisAngle(up, a + Math.PI), v1.set(size, size * 1.5, 1)); this.wall.setMatrixAt(i, m4); this.wi.setX(i, R()); this.wall.count = Math.min(W, this.wn); this.wall.instanceMatrix.needsUpdate = this.wi.needsUpdate = true }
}
