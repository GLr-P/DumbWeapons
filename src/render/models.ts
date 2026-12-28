// Everything the AI builds: weapons, shields, pets and hats, from the parts it chose. The robots are in robot.ts.
import * as THREE from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Part, Shape } from '../../shared/weapon.ts'
import { stuff, type Stuff } from './stuff.ts'
import { painted, picGone } from './painted.ts'
import type { Pic } from '../../shared/cut.ts'

export const lathe = (pts: [number, number][], n = 22) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(26).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), n)
export const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, sx = 1, sy = sx, sz = sx) => g.scale(sx, sy, sz).translate(x, y, z)
export const join = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map((g) => { const f = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(f.attributes)) if (!['position', 'normal'].includes(k)) f.deleteAttribute(k); return f }))!
export const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => at(new THREE.SphereGeometry(r, 24, 18), x, y, z, sx, sy, sz)

// ---- weapons ----
export const outline = (pts: [number, number][], depth: number, bevel = 0) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1 })
class Helix extends THREE.Curve<THREE.Vector3> { getPoint(t: number, o = new THREE.Vector3()) { const a = t * Math.PI * 2 * 7; return o.set(Math.cos(a) * 0.42, t - 0.5, Math.sin(a) * 0.42) } }
/** A bent tube that gets thinner towards its end. */
export function taper(pts: [number, number, number][], r0: number, r1: number) { const N = 22, K = 10, c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, N, 1, K), p = g.attributes.position, o = new THREE.Vector3(); for (let i = 0; i <= N; i++) { c.getPointAt(i / N, o); const r = r0 + (r1 - r0) * (i / N); for (let j = 0; j <= K; j++) { const n = i * (K + 1) + j; p.setXYZ(n, o.x + (p.getX(n) - o.x) * r, o.y + (p.getY(n) - o.y) * r, o.z + (p.getZ(n) - o.z) * r) } } g.computeVertexNormals(); return join([g, new THREE.SphereGeometry(r0, 10, 8).translate(...pts[0])]) }
const FORMS: Record<Exclude<Shape, 'eyes' | 'box' | 'capsule' | 'lathe' | 'cut' | 'tubing'>, () => THREE.BufferGeometry> = {
  ball: () => new THREE.SphereGeometry(0.5, 28, 20), cyl: () => join([new THREE.CylinderGeometry(0.47, 0.47, 1, 26), new THREE.CylinderGeometry(0.5, 0.5, 0.94, 26)]), cone: () => new THREE.ConeGeometry(0.5, 1, 26), ring: () => new THREE.TorusGeometry(0.42, 0.08, 12, 34),
  tube: () => new THREE.LatheGeometry([[0.36, -0.5], [0.5, -0.5], [0.5, 0.5], [0.36, 0.5], [0.36, -0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 24),
  blade: () => { const g = new THREE.BufferGeometry(), v: number[] = [], P: Record<string, number[]> = { a: [-0.42, -0.5, 0], b: [0, -0.5, 0.5], c: [0.42, -0.5, 0], d: [0, -0.5, -0.5], e: [-0.5, 0.22, 0], f: [0, 0.22, 0.42], g: [0.5, 0.22, 0], h: [0, 0.22, -0.42], t: [0, 0.5, 0] }; for (const s of ['abf', 'afe', 'bcg', 'bgf', 'cdh', 'chg', 'dae', 'deh', 'eft', 'fgt', 'ght', 'het', 'acb', 'adc']) for (const k of s) v.push(...P[k]); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g },
  spring: () => new THREE.TubeGeometry(new Helix(), 150, 0.075, 7),
  star: () => outline(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.2 : 0.46; return [Math.cos(a) * r, Math.sin(a) * r] as [number, number] }), 0.5, 0.05),
  gear: () => outline(Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2, r = i % 4 < 2 ? 0.48 : 0.36; return [Math.cos(a) * r, Math.sin(a) * r] as [number, number] }), 0.5, 0.02),
  spikes: () => { const l: THREE.BufferGeometry[] = [new THREE.SphereGeometry(0.34, 20, 14)], up = new THREE.Vector3(0, 1, 0); for (let i = 0; i < 34; i++) { const y = 1 - (2 * (i + 0.5)) / 34, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); l.push(new THREE.ConeGeometry(0.055, 0.2, 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)).translate(d.x * 0.41, d.y * 0.41, d.z * 0.41)) } return join(l) },
  teeth: () => join(Array.from({ length: 7 }, (_, i) => new THREE.ConeGeometry(0.075, 1, 4).translate((i - 3) / 7, 0, 0))),
  crystal: () => join([[0, 0, 0, 1], [0.24, -0.12, 0.35, 0.7], [-0.22, -0.18, -0.4, 0.6], [0.05, -0.2, 0.2, 0.55]].map(([x, y, t, k], i) => new THREE.CylinderGeometry(0.17 * k, 0.15 * k, 0.7 * k, 6).translate(0, 0, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(-t)).translate(x, y, i === 3 ? 0.18 : 0)).concat([[0, 0.45, 0, 1], [0.33, 0.13, 0.35, 0.7], [-0.31, 0.06, -0.4, 0.6]].map(([x, y, t, k]) => new THREE.ConeGeometry(0.17 * k, 0.22 * k, 6).rotateZ(-t).translate(x, y, 0)))),
  skull: () => join([new THREE.SphereGeometry(0.42, 22, 16).scale(0.92, 0.95, 1).translate(0, 0.1, -0.03), new RoundedBoxGeometry(0.42, 0.26, 0.4, 3, 0.07).translate(0, -0.3, 0.14), ...[-0.12, -0.04, 0.04, 0.12].map((x) => new RoundedBoxGeometry(0.06, 0.12, 0.05, 2, 0.015).translate(x, -0.42, 0.34)), ...[-1, 1].map((k) => new THREE.TorusGeometry(0.13, 0.045, 8, 18).translate(k * 0.17, 0.02, 0.35)), new THREE.ConeGeometry(0.05, 0.1, 3).translate(0, -0.12, 0.4)]),
  bone: () => join([new THREE.CylinderGeometry(0.12, 0.12, 0.7, 12), ...[-1, 1].flatMap((y) => [-1, 1].map((x) => new THREE.SphereGeometry(0.17, 14, 10).translate(x * 0.13, y * 0.36, 0)))]),
  chain: () => join(Array.from({ length: 6 }, (_, i) => new THREE.TorusGeometry(0.3, 0.09, 8, 18).scale(1, 0.42, 0.7).rotateY((i % 2) * Math.PI / 2).translate(0, (i - 2.5) * 0.165, 0))),
  flame: () => join([lathe([[0, -0.5], [0.22, -0.42], [0.32, -0.2], [0.24, 0.08], [0.1, 0.3], [0, 0.5]], 14), lathe([[0, -0.4], [0.14, -0.32], [0.17, -0.12], [0.08, 0.12], [0, 0.26]], 10).rotateZ(-0.35).translate(0.24, 0.02, 0), lathe([[0, -0.4], [0.13, -0.32], [0.15, -0.14], [0.07, 0.06], [0, 0.2]], 10).rotateZ(0.4).translate(-0.24, -0.04, 0.05)]),
  hook: () => taper([[0, -0.5, 0], [0, 0.05, 0], [0.05, 0.36, 0], [0.32, 0.48, 0], [0.52, 0.28, 0], [0.5, 0.05, 0]], 0.1, 0.02), horn: () => taper([[0, -0.5, 0], [0.02, -0.2, 0], [0.12, 0.1, 0], [0.32, 0.34, 0], [0.6, 0.46, 0]], 0.17, 0.008),
  bowl: () => lathe([[0, -0.4], [0.28, -0.38], [0.46, -0.1], [0.5, 0.4], [0.46, 0.4], [0.42, -0.06], [0.25, -0.31], [0, -0.33]], 28),
  wing: () => { const s = new THREE.Shape(); s.moveTo(-0.5, 0.1); s.quadraticCurveTo(-0.2, 0.55, 0.5, 0.48); s.quadraticCurveTo(0.42, 0.3, 0.28, 0.2); s.quadraticCurveTo(0.34, 0.08, 0.12, -0.02); s.quadraticCurveTo(0.16, -0.16, -0.06, -0.24); s.quadraticCurveTo(-0.1, -0.42, -0.42, -0.5); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.2, bevelSegments: 2, curveSegments: 8 }) },
}
const forms = new Map<string, THREE.BufferGeometry>()
/** Small balls and rods get by with fewer corners. */
const SMALL: Partial<Record<Shape, () => THREE.BufferGeometry>> = { ball: () => new THREE.SphereGeometry(0.5, 12, 9), cyl: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 12), cone: () => new THREE.ConeGeometry(0.5, 1, 12), ring: () => new THREE.TorusGeometry(0.42, 0.08, 8, 20) }
function form(s: Shape, size: THREE.Vector3): THREE.BufferGeometry {
  const big = Math.max(size.x, size.y, size.z)
  // Boxes and capsules keep round edges at any size, so they are made to measure.
  if (s === 'box') return new RoundedBoxGeometry(size.x, size.y, size.z, big < 0.12 ? 1 : 3, Math.min(size.x, size.y, size.z) * 0.18)
  if (s === 'capsule') { const r = Math.min((size.x + size.z) / 4, size.y / 2), n = big < 0.2 ? 5 : 10; return new THREE.CapsuleGeometry(r, Math.max(0.001, size.y - 2 * r), n, n * 2 + 4).scale(size.x / 2 / r, 1, size.z / 2 / r) }
  const low = big < 0.14 && SMALL[s], key = low ? s + '-' : s; let g = forms.get(key)
  if (!g) { g = low ? low() : FORMS[s as keyof typeof FORMS](); g.computeBoundingBox(); const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3()), d = b.getSize(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z).scale(1 / d.x, 1 / d.y, 1 / d.z); forms.set(key, g) }
  return g.clone().scale(size.x, size.y, size.z)
}
/** Shapes drawn point by point. */
function drawn(p: Part): THREE.BufferGeometry {
  const [w, h, d] = p.size, l = p.pts ?? []
  if (p.s === 'lathe') { const q = l.map(([r, y]) => new THREE.Vector2(Math.max(0, r * w), y * h)); if (q[0].y > q[q.length - 1].y) q.reverse(); if (q[0].x > 0.004) q.unshift(new THREE.Vector2(0, q[0].y)); const e = q[q.length - 1]; if (e.x > 0.004) q.push(new THREE.Vector2(0, e.y)); return toCreasedNormals(new THREE.LatheGeometry(q, 22), 0.7) }
  if (p.s === 'cut') { const b = Math.min(0.012, d * 0.28); let q = l.map(([x, y]) => new THREE.Vector2(x * w, y * h)); if (THREE.ShapeUtils.isClockWise(q)) q = q.reverse(); return new THREE.ExtrudeGeometry(new THREE.Shape(q), { depth: Math.max(0.002, d - b * 2), bevelEnabled: true, bevelSize: b * 0.8, bevelThickness: b, bevelSegments: 1, bevelOffset: -b * 0.8, steps: 1 }).translate(0, 0, -d / 2 + b) }
  const big = Math.max(w, h, d), [a, b] = p.r ?? [0.03, 0.03]; return taper(l.map(([x, y, z]) => [x * w, y * h, z * d]), a * big, b * big)
}
/** One part as loose pieces, each with its color and material. */
function pieces(p: Part): [THREE.BufferGeometry, string, Part['m']][] {
  const size = new THREE.Vector3(...p.size); if (p.pts) return [[drawn(p), p.c, p.m]]; if (p.s !== 'eyes') return [[form(p.s, size), p.c, p.m]]
  const r = Math.min(size.x / 4, Math.max(size.y, size.z) / 2)
  return [-1, 1].flatMap((s): [THREE.BufferGeometry, string, Part['m']][] => [[new THREE.SphereGeometry(r, 18, 14).translate((s * size.x) / 4, 0, 0), '#fbfaf4', 'plastic'], [new THREE.SphereGeometry(r * 0.48, 12, 10).scale(1, 1, 0.5).translate((s * size.x) / 4 - s * r * 0.15, -r * 0.1, r * 0.88), '#0b0b0c', 'plastic']])
}
/** Anything made of parts, as one mesh per material, so a detailed weapon costs as little to draw as a plain one. With flap, wings stay loose. */
export class Arm {
  group = new THREE.Group(); mats: Stuff[] = []; wings: { o: THREE.Mesh; s: number }[] = []
  private pic: Pic | null; private map: THREE.Texture | null = null; private since = performance.now()
  /** With pic: painted. Its parts are what is shown if the picture can't be had. */
  constructor(parts: Part[], flap = false, pic: Pic | null = null) { this.pic = pic; if (!pic || !this.color()) { this.build(parts, flap); this.group.children.forEach((o) => { o.visible = !pic }) } }
  /** Swaps the parts for the picture as soon as it is there. Nothing is shown for the first moments, so the weapon doesn't change in front of everybody. */
  color(): boolean {
    if (!this.pic || this.map) return true; const p = painted(this.pic)
    if (!p) { if (picGone(this.pic.id) || performance.now() - this.since > 4000) for (const o of this.group.children) o.visible = true; return false }
    this.dispose(); this.group.clear(); this.mats = [p.mat]; this.map = p.map; this.group.add(p.mesh); return true
  }
  private build(parts: Part[], flap: boolean) {
    const heap = new Map<string, THREE.BufferGeometry[]>(), at = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color()
    parts.forEach((p, i) => {
      at.compose(new THREE.Vector3(...p.at), new THREE.Quaternion(...p.q), one); const loose = flap && p.s === 'wing'
      for (const [g, c, m] of pieces(p)) {
        const f = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(f.attributes)) if (k !== 'position' && k !== 'normal') f.deleteAttribute(k)
        f.applyMatrix4(at); if (p.s === 'blade') f.computeVertexNormals(); col.set(c); const n = f.attributes.position.count, a = new Float32Array(n * 3); for (let j = 0; j < n; j++) a.set([col.r, col.g, col.b], j * 3); f.setAttribute('color', new THREE.BufferAttribute(a, 3))
        const key = loose ? `${m} ${i} ${p.at[0] < 0 ? -1 : 1}` : m; heap.set(key, [...(heap.get(key) ?? []), f])
      }
    })
    for (const [k, l] of heap) { const [m, i, s] = k.split(' '), mat = stuff('#ffffff', m as Part['m'], true), o = new THREE.Mesh(mergeGeometries(l)!, mat); o.castShadow = o.receiveShadow = true; this.group.add(o); this.mats.push(mat); if (i) this.wings.push({ o, s: +s }) }
  }
  dispose() { this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() }); for (const m of this.mats) m.dispose(); this.map?.dispose() }
}
