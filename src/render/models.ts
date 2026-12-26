// The fighters (test dummies, each built around its physics pieces) and the weapons (built from the parts the AI chose).
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { BODY, PARENT } from '../../shared/sim.ts'
import type { Part, Shape, Weapon } from '../../shared/weapon.ts'
import { stuff, type Stuff } from './stuff.ts'

const lathe = (pts: [number, number][], n = 22) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(26).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), n)
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, sx = 1, sy = sx, sz = sx) => g.scale(sx, sy, sz).translate(x, y, z)
const join = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map((g) => { const f = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(f.attributes)) if (!['position', 'normal'].includes(k)) f.deleteAttribute(k); return f }))!
const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => at(new THREE.SphereGeometry(r, 24, 18), x, y, z, sx, sy, sz)

const SKIN = '#e6cfae', DARK = '#26272b'
type Bit = { g: THREE.BufferGeometry; c: 'suit' | 'skin' | 'dark' }
const SHAPE: (() => Bit[])[] = [
  () => [{ g: ball(0.17, 0, -0.01, 0, 1, 0.86, 0.74), c: 'suit' }, { g: at(new THREE.TorusGeometry(0.152, 0.02, 8, 30).rotateX(Math.PI / 2), 0, 0.08, 0, 1, 1.6, 0.74), c: 'dark' }],
  () => [{ g: lathe([[0, -0.22], [0.12, -0.21], [0.145, -0.1], [0.185, 0.04], [0.2, 0.13], [0.15, 0.21], [0.07, 0.235], [0, 0.24]]).scale(1.06, 1, 0.72), c: 'suit' }, { g: at(new THREE.CylinderGeometry(0.06, 0.068, 0.12, 18), 0, 0.26, 0), c: 'skin' }],
  () => [{ g: join([ball(0.168, 0, 0.02, 0, 0.94, 1.02, 0.98), ball(0.1, 0, -0.085, 0.045, 1.06, 0.72, 0.95), ball(0.03, 0, -0.005, 0.175, 0.8, 1, 0.9), ball(0.035, 0.16, 0, 0, 0.5, 1, 0.8), ball(0.035, -0.16, 0, 0, 0.5, 1, 0.8)]), c: 'skin' }],
  ...[0, 1].flatMap((side) => [
    () => [{ g: lathe([[0, 0.205], [0.055, 0.19], [0.078, 0.13], [0.07, 0.02], [0.058, -0.1], [0.05, -0.15], [0, -0.165]]), c: 'suit' }] as Bit[],
    () => [{ g: lathe([[0, 0.17], [0.05, 0.15], [0.06, 0.07], [0.047, -0.06], [0.038, -0.12], [0, -0.125]]), c: 'skin' }, { g: join([at(new RoundedBoxGeometry(0.09, 0.1, 0.1, 3, 0.03), 0, -0.175, 0), at(new THREE.CapsuleGeometry(0.018, 0.04, 4, 8).rotateX(1.2), side ? -0.035 : 0.035, -0.15, 0.05)]), c: 'dark' }] as Bit[],
  ]),
  ...[0, 1].flatMap(() => [
    () => [{ g: lathe([[0, 0.24], [0.075, 0.22], [0.105, 0.13], [0.092, 0], [0.07, -0.14], [0.06, -0.2], [0, -0.225]]), c: 'suit' }] as Bit[],
    () => [{ g: lathe([[0, 0.25], [0.06, 0.225], [0.076, 0.12], [0.06, -0.04], [0.045, -0.16], [0, -0.18]]), c: 'suit' }, { g: join([at(new THREE.CylinderGeometry(0.062, 0.068, 0.12, 16), 0, -0.15, 0), at(new RoundedBoxGeometry(0.115, 0.085, 0.25, 4, 0.036), 0, -0.232, 0.045)]), c: 'dark' }] as Bit[],
  ]),
]
let made: Bit[][] | null = null
const lump = (r: number, seed: number) => { const g = new THREE.IcosahedronGeometry(r, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.2 * Math.sin(x * 60 / (r * 9) + seed) * Math.cos(z * 50 / (r * 9) + seed * 2) + 0.12 * Math.sin(y * 90 / (r * 9) + seed); p.setXYZ(i, x * k, y * k, z * k) } const m = mergeVertices(g.deleteAttribute('normal').deleteAttribute('uv')); m.computeVertexNormals(); return m }
const meat = new THREE.MeshStandardMaterial({ color: '#7a0810', roughness: 0.16 }), bone = new THREE.MeshStandardMaterial({ color: '#efe3c8', roughness: 0.4 }), gut = new THREE.MeshStandardMaterial({ color: '#b5474f', roughness: 0.14 })
/** Raw end of a cut: meat, a snapped bone, and for the waist everything that was inside. y is the way it sticks out. */
function stump(r: number, y: number, guts: boolean) {
  const g = new THREE.Group(), m = new THREE.Mesh(lump(r, r * 77 + y), meat); m.scale.set(1.04, 0.45, guts ? 0.75 : 1.04); g.add(m)
  const b = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.26, r * 0.32, r * 1.1, 7), bone); b.position.y = y * r * 0.5; b.rotation.z = 0.12; g.add(b)
  if (guts) for (let i = 0; i < 4; i++) { const a = i * 1.7, l = 0.16 + (i % 3) * 0.09, c = new THREE.CatmullRomCurve3([[0, 0, 0], [Math.cos(a) * 0.07, y * l * 0.35, Math.sin(a) * 0.06], [Math.cos(a + 1.5) * 0.05, y * l * 0.7, Math.sin(a + 1.5) * 0.05], [Math.cos(a + 2.6) * 0.1, y * l, Math.sin(a + 2.6) * 0.07]].map((p) => new THREE.Vector3(...(p as [number, number, number])))); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 18, 0.021, 7), gut)) }
  g.visible = false; g.traverse((o) => { o.castShadow = true }); return g
}
const CUT_R = [0, 0.125, 0.066, 0.066, 0.052, 0.066, 0.052, 0.09, 0.066, 0.09, 0.066]

/** Crash test mark, for the chest and the back. */
let mark: THREE.CanvasTexture | null = null
function target() {
  if (mark) return mark
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.translate(64, 64)
  for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#111' : '#ffd21a'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 58, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2); x.fill() }
  x.lineWidth = 8; x.strokeStyle = '#111'; x.beginPath(); x.arc(0, 0, 58, 0, 7); x.stroke(); mark = new THREE.CanvasTexture(c); mark.colorSpace = THREE.SRGBColorSpace; mark.anisotropy = 4; return mark
}
export class Doll {
  parts: THREE.Group[] = []; mats: Stuff[][] = []; stumps: [THREE.Group, THREE.Group][] = []
  private pupils: THREE.Mesh[] = []; private brows: THREE.Mesh[] = []; private mouth: THREE.Mesh; private crosses: THREE.Group; private eyes = new THREE.Group()
  constructor(color: string) {
    made ??= SHAPE.map((f) => f())
    for (let p = 0; p < 11; p++) {
      const g = new THREE.Group(), ms: Stuff[] = []
      for (const b of made[p]) { const m = stuff(b.c === 'suit' ? color : b.c === 'skin' ? SKIN : DARK, b.c === 'suit' ? 'plastic' : b.c === 'skin' ? 'skin' : 'rubber'), o = new THREE.Mesh(b.g, m); o.castShadow = o.receiveShadow = true; g.add(o); ms.push(m) }
      this.parts.push(g); this.mats.push(ms)
    }
    for (const s of [1, -1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.062, 28), new THREE.MeshStandardMaterial({ map: target(), roughness: 0.4, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); d.position.set(0, 0.07, s * 0.146); if (s < 0) d.rotation.y = Math.PI; d.rotation.x = -0.1 * s; this.parts[1].add(d) }
    for (let p = 1; p < 11; p++) {
      const own = stump(CUT_R[p], 1, false), par = stump(CUT_R[p] * 1.04, p === 1 ? 1 : p === 2 ? 1 : -1, p === 1)
      if (p === 1) { own.clear(); own.add(...stump(CUT_R[1], -1, true).children) }
      own.position.set(...BODY[p].self); if (p === 1) own.position.y = -0.2; par.position.set(...BODY[p].par); if (p === 2) par.position.y += 0.07; if (p === 2) own.position.y += 0.03
      if (p === 3 || p === 5) par.rotation.z = p === 3 ? -Math.PI / 2 : Math.PI / 2
      this.parts[p].add(own); this.parts[PARENT[p]].add(par); this.stumps[p] = [own, par]
    }
    // Face.
    const white = new THREE.MeshStandardMaterial({ color: '#fbfaf4', roughness: 0.12 }), black = new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.2 }), h = this.parts[2]
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.043, 18, 14), white); e.position.set(s * 0.06, 0.045, 0.135); this.eyes.add(e)
      const u = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 10), black); u.position.set(s * 0.057, 0.043, 0.169); u.scale.z = 0.5; this.eyes.add(u); this.pupils.push(u)
      const b = new THREE.Mesh(new RoundedBoxGeometry(0.085, 0.022, 0.03, 2, 0.008), black); b.position.set(s * 0.062, 0.1, 0.158); b.rotation.z = s * 0.38; h.add(b); this.brows.push(b)
    }
    h.add(this.eyes)
    this.mouth = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 10), new THREE.MeshStandardMaterial({ color: '#2a0508', roughness: 0.5 })); this.mouth.position.set(0, -0.08, 0.133); this.mouth.scale.set(1, 0.25, 0.4); h.add(this.mouth)
    this.crosses = new THREE.Group(); for (const s of [-1, 1]) for (const r of [-1, 1]) { const x = new THREE.Mesh(new RoundedBoxGeometry(0.085, 0.02, 0.02, 2, 0.006), black); x.position.set(s * 0.06, 0.045, 0.162); x.rotation.z = r * 0.78; this.crosses.add(x) }
    this.crosses.visible = false; h.add(this.crosses)
  }
  /** pain 0..1, dead: crossed out eyes. */
  face(pain: number, dead: boolean, t: number) {
    this.eyes.visible = !dead; this.crosses.visible = dead
    const o = dead ? 0.55 : pain; this.mouth.scale.set(1 - o * 0.25, 0.22 + o * 0.95, 0.4)
    this.brows.forEach((b, i) => { const s = i ? 1 : -1; b.rotation.z = s * (0.38 - o * 0.85); b.position.y = 0.1 + o * 0.025 })
    this.pupils.forEach((p, i) => { const s = i ? 1 : -1; p.scale.setScalar(1 - pain * 0.45); p.position.x = s * 0.057 + Math.sin(t * 1.7) * 0.005 })
  }
  cut(p: number) { for (const s of this.stumps[p] ?? []) s.visible = true }
  each(p: number, f: (m: Stuff) => void) { this.mats[p]?.forEach(f) }
  dispose() { for (const l of this.mats) for (const m of l) m.dispose() }
}

// ---- weapons ----
const outline = (pts: [number, number][], depth: number, bevel = 0) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1 })
class Helix extends THREE.Curve<THREE.Vector3> { getPoint(t: number, o = new THREE.Vector3()) { const a = t * Math.PI * 2 * 7; return o.set(Math.cos(a) * 0.42, t - 0.5, Math.sin(a) * 0.42) } }
const FORMS: Record<Exclude<Shape, 'eyes' | 'box' | 'capsule'>, () => THREE.BufferGeometry> = {
  ball: () => new THREE.SphereGeometry(0.5, 28, 20), cyl: () => join([new THREE.CylinderGeometry(0.47, 0.47, 1, 26), new THREE.CylinderGeometry(0.5, 0.5, 0.94, 26)]), cone: () => new THREE.ConeGeometry(0.5, 1, 26), ring: () => new THREE.TorusGeometry(0.42, 0.08, 12, 34),
  tube: () => new THREE.LatheGeometry([[0.36, -0.5], [0.5, -0.5], [0.5, 0.5], [0.36, 0.5], [0.36, -0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 24),
  blade: () => { const g = new THREE.BufferGeometry(), v: number[] = [], P: Record<string, number[]> = { a: [-0.42, -0.5, 0], b: [0, -0.5, 0.5], c: [0.42, -0.5, 0], d: [0, -0.5, -0.5], e: [-0.5, 0.22, 0], f: [0, 0.22, 0.42], g: [0.5, 0.22, 0], h: [0, 0.22, -0.42], t: [0, 0.5, 0] }; for (const s of ['abf', 'afe', 'bcg', 'bgf', 'cdh', 'chg', 'dae', 'deh', 'eft', 'fgt', 'ght', 'het', 'acb', 'adc']) for (const k of s) v.push(...P[k]); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g },
  spring: () => new THREE.TubeGeometry(new Helix(), 150, 0.075, 7),
  star: () => outline(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.2 : 0.46; return [Math.cos(a) * r, Math.sin(a) * r] as [number, number] }), 0.5, 0.05),
  gear: () => outline(Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2, r = i % 4 < 2 ? 0.48 : 0.36; return [Math.cos(a) * r, Math.sin(a) * r] as [number, number] }), 0.5, 0.02),
  spikes: () => { const l: THREE.BufferGeometry[] = [new THREE.SphereGeometry(0.34, 20, 14)], up = new THREE.Vector3(0, 1, 0); for (let i = 0; i < 34; i++) { const y = 1 - (2 * (i + 0.5)) / 34, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); l.push(new THREE.ConeGeometry(0.055, 0.2, 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)).translate(d.x * 0.41, d.y * 0.41, d.z * 0.41)) } return join(l) },
  teeth: () => join(Array.from({ length: 7 }, (_, i) => new THREE.ConeGeometry(0.075, 1, 4).translate((i - 3) / 7, 0, 0))),
  wing: () => { const s = new THREE.Shape(); s.moveTo(-0.5, 0.1); s.quadraticCurveTo(-0.2, 0.55, 0.5, 0.48); s.quadraticCurveTo(0.42, 0.3, 0.28, 0.2); s.quadraticCurveTo(0.34, 0.08, 0.12, -0.02); s.quadraticCurveTo(0.16, -0.16, -0.06, -0.24); s.quadraticCurveTo(-0.1, -0.42, -0.42, -0.5); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.2, bevelSegments: 2, curveSegments: 8 }) },
}
const forms = new Map<string, THREE.BufferGeometry>()
function form(s: Shape, size: THREE.Vector3): THREE.BufferGeometry {
  // Boxes and capsules keep round edges at any size, so they are made to measure.
  if (s === 'box') return new RoundedBoxGeometry(size.x, size.y, size.z, 3, Math.min(size.x, size.y, size.z) * 0.18)
  if (s === 'capsule') { const r = Math.min((size.x + size.z) / 4, size.y / 2); return new THREE.CapsuleGeometry(r, Math.max(0.001, size.y - 2 * r), 10, 24).scale(size.x / 2 / r, 1, size.z / 2 / r) }
  let g = forms.get(s)
  if (!g) { g = FORMS[s as keyof typeof FORMS](); g.computeBoundingBox(); const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3()), d = b.getSize(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z).scale(1 / d.x, 1 / d.y, 1 / d.z); forms.set(s, g) }
  return g.clone().scale(size.x, size.y, size.z)
}
export function partMesh(p: Pick<Part, 's' | 'size' | 'at' | 'q' | 'c' | 'm'>, into: THREE.Group, mats: Stuff[]) {
  const place = new THREE.Matrix4().compose(new THREE.Vector3(...p.at), new THREE.Quaternion(...p.q), new THREE.Vector3(1, 1, 1)), size = new THREE.Vector3(...p.size)
  const add = (g: THREE.BufferGeometry, c: string, m: Part['m']) => { g.applyMatrix4(place); const k = stuff(c, m), o = new THREE.Mesh(g, k); o.castShadow = o.receiveShadow = true; if (p.s === 'blade') k.flatShading = true; into.add(o); mats.push(k) }
  if (p.s === 'eyes') { const r = Math.min(size.x / 4, Math.max(size.y, size.z) / 2); for (const s of [-1, 1]) { add(new THREE.SphereGeometry(r, 18, 14).translate((s * size.x) / 4, 0, 0), '#fbfaf4', 'plastic'); add(new THREE.SphereGeometry(r * 0.48, 12, 10).scale(1, 1, 0.5).translate((s * size.x) / 4 - s * r * 0.15, -r * 0.1, r * 0.88), '#0b0b0c', 'plastic') } } else add(form(p.s, size), p.c, p.m)
}
export class Arm {
  group = new THREE.Group(); mats: Stuff[] = []
  constructor(w: Weapon) { for (const p of w.parts) partMesh(p, this.group, this.mats) }
  dispose() { this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() }); for (const m of this.mats) m.dispose() }
}
