// The fighters: battle robots built around the physics pieces. Painted panels over a dark frame, pistons, a glowing core and a face on a screen.
// The player picks head, body, paint and face (shared/look.ts). When a piece comes off, torn metal and cables show at both ends.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { BODY, PARENT, HEAD, CHEST } from '../../shared/sim.ts'
import type { Armor } from '../../shared/weapon.ts'
import { LIGHTS, PAINTS, type Look } from '../../shared/look.ts'
import { Arm, ball, join, lathe, outline, taper } from './models.ts'
import { stuff, type Stuff } from './stuff.ts'

type Kind = 'paint' | 'frame' | 'steel' | 'dark' | 'glow' | 'plain'
/** "#rrggbb" for parts with a color of their own, like toast. */
type Bits = Partial<Record<Kind | `#${string}`, THREE.BufferGeometry[]>>
type P2 = [number, number]
const TAU = Math.PI * 2
const rb = (w: number, h: number, d: number, x = 0, y = 0, z = 0, r = 0.014) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)).translate(x, y, z)
const rod = (r: number, l: number, x = 0, y = 0, z = 0, n = 14) => new THREE.CylinderGeometry(r, r, l, n).translate(x, y, z)
const axle = (r: number, l: number, x = 0, y = 0, z = 0, n = 20) => new THREE.CylinderGeometry(r, r, l, n).rotateZ(Math.PI / 2).translate(x, y, z)
const hoop = (r: number, t: number, x = 0, y = 0, z = 0) => new THREE.TorusGeometry(r, t, 8, 28).translate(x, y, z)
/** A bevelled armor panel: an outline seen from the front, standing on z. */
const panel = (pts: P2[], depth: number, z = 0, bevel = 0.012) => outline(pts, Math.max(0.002, depth - bevel * 2), bevel).translate(0, 0, z - depth / 2 + bevel)
const both = (pts: P2[]): P2[] => [...pts, ...[...pts].reverse().map(([x, y]) => [-x, y] as P2)]
/** Like lathe, for outlines written from the top down. */
const shell = (pts: P2[], n: number) => lathe([...pts].reverse(), n)
const flip = (pts: P2[]): P2[] => pts.map(([x, y]) => [-x, y] as P2).reverse()
/** A piston: thick sleeve and thin shiny rod. */
const piston = (b: Bits, x: number, z: number, y0: number, y1: number, r = 0.014) => { const l = y1 - y0; (b.dark ??= []).push(rod(r, l * 0.55, x, y0 + l * 0.275, z)); (b.steel ??= []).push(rod(r * 0.55, l * 0.6, x, y1 - l * 0.3, z), new THREE.SphereGeometry(r * 1.1, 10, 8).translate(x, y1, z), new THREE.SphereGeometry(r * 1.1, 10, 8).translate(x, y0, z)) }

// ---- body ----
function pelvis(): Bits {
  const b: Bits = { frame: [rb(0.2, 0.12, 0.13, 0, -0.01, 0, 0.03), rod(0.055, 0.1, 0, 0.09, 0)], paint: [panel(both([[0, 0.075], [0.1, 0.075], [0.125, 0.03], [0.06, -0.1], [0, -0.125]]), 0.05, 0.075), panel(both([[0, 0.07], [0.1, 0.07], [0.11, 0], [0.05, -0.09], [0, -0.1]]), 0.04, -0.075)], steel: [axle(0.052, 0.3, 0, -0.075, 0), hoop(0.03, 0.007, 0.158, -0.075, 0).rotateY(0)], dark: [axle(0.066, 0.06, 0.12, -0.075, 0), axle(0.066, 0.06, -0.12, -0.075, 0)], glow: [rb(0.05, 0.012, 0.01, 0, 0.03, 0.102, 0.004)] }
  for (const s of [-1, 1]) b.paint!.push(panel([[0, 0.05], [0.09, 0.03], [0.075, -0.09], [0.02, -0.12]].map(([x, y]) => [x, y] as P2), 0.03, 0).rotateY((s * Math.PI) / 2).translate(s * 0.175, 0.01, s * 0.045)); return b
}
const CORE = [0.142, 0.178, 0.19, 0.1]
function chest(v: number, body: number): Bits {
  const b: Bits = { frame: [...(body === 3 ? [rod(0.03, 0.4, 0, 0, -0.05)] : [lathe([[0, -0.21], [0.075, -0.2], [0.085, -0.1], [0.12, 0.02], [0.14, 0.12], [0.1, 0.19], [0, 0.2]]).scale(1.25, 1, 0.78)]), axle(0.05, 0.46, 0, 0.13, 0)], dark: [], steel: [], paint: [], glow: [] }
  // Waist: stacked rings with pistons, so it looks like it can turn.
  for (let i = 0; i < 4; i++) b.dark!.push(new THREE.TorusGeometry(0.09 + i * 0.005, 0.015, 8, 26).rotateX(Math.PI / 2).scale(1.15, 1.25, 0.8).translate(0, -0.2 + i * 0.034, 0))
  for (const s of [-1, 1]) { piston(b, s * 0.125, 0.03, -0.21, -0.02); piston(b, s * 0.09, -0.07, -0.21, 0) }
  const pec: P2[][] = [
    [[0.022, 0.165], [0.13, 0.185], [0.215, 0.14], [0.205, 0.03], [0.12, -0.045], [0.05, -0.02], [0.06, 0.06], [0.022, 0.1]],
    [[0.015, 0.19], [0.17, 0.17], [0.2, 0.06], [0.16, -0.055], [0.075, -0.06], [0.082, 0.05], [0.015, 0.11]],
    [[0.02, 0.15], [0.1, 0.205], [0.22, 0.165], [0.17, 0.06], [0.19, -0.02], [0.06, -0.07], [0.066, 0.04], [0.02, 0.09]],
    [[0.012, 0.2], [0.12, 0.17], [0.235, 0.19], [0.18, 0.02], [0.07, -0.085], [0.07, 0.05], [0.012, 0.12]],
  ]
  if (body === 1) {
    b.paint!.push(rb(0.4, 0.2, 0.09, 0, 0.09, 0.115, 0.022), rb(0.32, 0.09, 0.07, 0, -0.065, 0.1, 0.02), rb(0.4, 0.26, 0.07, 0, 0.07, -0.12, 0.022)); b.dark!.push(...[-1, 1].map((s) => rb(0.05, 0.22, 0.17, s * 0.19, 0.06, 0, 0.012)))
    for (const x of [-0.175, 0.175]) for (const y of [0.165, 0.015]) b.steel!.push(new THREE.SphereGeometry(0.013, 10, 8).translate(x, y, 0.16)); b.steel!.push(rb(0.41, 0.022, 0.1, 0, -0.018, 0.115, 0.006))
  } else if (body === 2) {
    b.paint!.push(shell([[0.13, 0.2], [0.19, 0.165], [0.222, 0.05], [0.2, -0.07], [0.14, -0.13]], 30).scale(1, 1, 0.84)); b.steel!.push(...[[0.125, 0.208], [-0.05, 0.208]].map(([y, r]) => new THREE.TorusGeometry(r, 0.011, 8, 40).rotateX(Math.PI / 2).scale(1, 1.3, 0.84).translate(0, y, 0)))
    for (let i = 0; i < 12; i++) b.dark!.push(new THREE.SphereGeometry(0.008, 8, 6).translate(Math.sin((i / 12) * TAU) * 0.218, 0.125, Math.cos((i / 12) * TAU) * 0.183))
  } else if (body === 3) {
    // A rib cage around the glowing core.
    for (let i = 0; i < 5; i++) { const y = 0.165 - i * 0.055, r = [0.13, 0.165, 0.18, 0.172, 0.14][i]; for (const s of [-1, 1]) b.paint!.push(taper([[s * 0.02, y + 0.015, -0.1], [s * r * 0.8, y + 0.02, -0.085], [s * r, y, 0.02], [s * r * 0.72, y - 0.025, 0.115], [s * 0.03, y - 0.03, 0.145]], 0.014, 0.011)) }
    b.paint!.push(panel(both([[0, 0.17], [0.022, 0.16], [0.016, -0.05], [0, -0.09]]), 0.02, 0.148, 0.005), ...[-1, 1].map((s) => taper([[s * 0.02, 0.175, 0.13], [s * 0.12, 0.2, 0.09], [s * 0.24, 0.17, 0.01]], 0.016, 0.02))); for (let i = 0; i < 8; i++) b.paint!.push(rb(0.05, 0.03, 0.05, 0, 0.18 - i * 0.05, -0.085, 0.012)); b.dark!.push(rb(0.09, 0.06, 0.012, 0.115, 0.085, 0.142, 0.006).rotateY(0))
  } else for (const p of [pec[v], flip(pec[v])]) { const s = p === pec[v] ? 1 : -1; b.paint!.push(panel(p, 0.075, 0, 0.016).rotateY(s * 0.24).rotateX(-0.1).translate(s * 0.01, 0, 0.118)); b.paint!.push(panel(p.map(([x, y]) => [x * 0.95, y * 0.9] as P2), 0.05, 0, 0.012).rotateY(-s * 0.2).translate(s * 0.01, 0.01, -0.115)) }
  // Core.
  const cy = 0.035, cz = CORE[body]; b.steel!.push(hoop(0.052, 0.012, 0, cy, cz)); b.dark!.push(new THREE.CylinderGeometry(0.052, 0.06, 0.05, 28).rotateX(Math.PI / 2).translate(0, cy, cz - 0.03))
  b.glow!.push(v === 1 ? new THREE.SphereGeometry(0.036, 18, 12).scale(1, 1, 0.5).translate(0, cy, cz) : v === 2 ? new THREE.CylinderGeometry(0.036, 0.036, 0.02, 6).rotateX(Math.PI / 2).translate(0, cy, cz) : v === 3 ? new THREE.OctahedronGeometry(0.038).scale(0.85, 1.2, 0.5).translate(0, cy, cz) : new THREE.CylinderGeometry(0.036, 0.036, 0.02, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, cy, cz))
  // Belly plates, collar and backpack.
  if (!body) b.paint!.push(panel(both([[0, -0.052], [0.05, -0.075], [0.06, -0.125], [0, -0.145]]), 0.03, 0.105)); b.dark!.push(rb(0.15, 0.2, 0.08, 0, 0.09, -0.15, 0.02)); b.steel!.push(new THREE.CylinderGeometry(0.07, 0.088, 0.045, 22).translate(0, 0.205, 0), rod(0.045, 0.1, 0, 0.25, 0))
  for (const s of [-1, 1]) { b.steel!.push(new THREE.CylinderGeometry(0.026, 0.036, 0.09, 16, 1, true).rotateX(0.5).translate(s * 0.045, -0.01, -0.21), rod(0.024, 0.15, s * 0.05, 0.12, -0.195)); b.glow!.push(new THREE.CylinderGeometry(0.02, 0.02, 0.01, 14).rotateX(0.5).translate(s * 0.045, -0.025, -0.215)); for (let i = 0; i < (body ? 0 : 3); i++) b.glow!.push(rb(0.05, 0.007, 0.008, s * 0.12, 0.125 - i * 0.022, 0.162 - i * 0.002, 0.003).rotateY(0)) }
  return b
}
/** A bone with knobs at both ends. */
const bone = (r: number, y0: number, y1: number, x = 0) => [rod(r, y1 - y0, x, (y0 + y1) / 2, 0), ...[y0, y1].flatMap((y) => [-1, 1].map((k) => ball(r * 1.25, x + k * r * 0.85, y, 0)))]
/** A padded sleeve out of rings. */
const hose = (r: number, y0: number, y1: number, n: number) => Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n, h = (y1 - y0) / n; return new THREE.TorusGeometry(r * (0.82 + 0.18 * Math.sin(u * Math.PI)), h * 0.62, 10, 24).rotateX(Math.PI / 2).translate(0, y0 + u * (y1 - y0), 0) })
/** Arms and legs of the other bodies replace the painted panels. */
function limb(b: Bits, body: number, kind: 'upper' | 'fore' | 'thigh' | 'shin', s: number): Bits {
  if (!body) return b
  if (body === 3) { b.paint = kind === 'upper' ? [...bone(0.024, -0.1, 0.1), ball(0.055, 0, 0.13, 0)] : kind === 'fore' ? [...bone(0.014, -0.1, 0.11, 0.022), ...bone(0.014, -0.1, 0.11, -0.022)] : kind === 'thigh' ? [...bone(0.031, -0.15, 0.15), ball(0.06, 0, 0.19, 0)] : [...bone(0.026, -0.15, 0.15), ball(0.05, 0, 0.22, 0.03), rb(0.1, 0.03, 0.2, 0, -0.215, 0.06, 0.014)]; b.frame = kind === 'fore' ? [rb(0.075, 0.075, 0.07, 0, -0.165, 0, 0.018)] : [] }
  if (body === 1) b.paint = kind === 'upper' ? [rb(0.16, 0.15, 0.2, s * 0.03, 0.15, 0, 0.03), rb(0.1, 0.15, 0.12, s * 0.01, -0.02, 0, 0.02)] : kind === 'fore' ? [rb(0.135, 0.2, 0.14, 0, 0.02, 0, 0.025), rb(0.15, 0.04, 0.155, 0, -0.085, 0, 0.012)] : kind === 'thigh' ? [rb(0.17, 0.26, 0.19, 0, 0.02, 0, 0.03)] : [rb(0.16, 0.28, 0.17, 0, 0.0, 0.015, 0.03), rb(0.13, 0.09, 0.07, 0, 0.215, 0.07, 0.02), rb(0.17, 0.07, 0.24, 0, -0.22, 0.05, 0.025)]
  if (body === 2) b.paint = kind === 'upper' ? [new THREE.SphereGeometry(0.115, 24, 16).translate(s * 0.012, 0.125, 0), ...hose(0.058, -0.11, 0.04, 4)] : kind === 'fore' ? [...hose(0.062, -0.1, 0.11, 5)] : kind === 'thigh' ? [...hose(0.088, -0.13, 0.17, 6)] : [...hose(0.072, -0.14, 0.13, 6), ball(0.06, 0, 0.22, 0.04), new THREE.SphereGeometry(0.095, 24, 12, 0, TAU, 0, 1.6).scale(0.85, 0.75, 1.35).translate(0, -0.27, 0.05)]
  return b
}
function upperArm(v: number, s: number): Bits {
  const b: Bits = { frame: [rod(0.034, 0.24, 0, 0, 0), new THREE.SphereGeometry(0.066, 20, 14).translate(0, 0.13, 0)], steel: [axle(0.03, 0.13, 0, 0.13, 0), axle(0.036, 0.09, 0, -0.14, 0)], dark: [axle(0.045, 0.06, 0, -0.14, 0)], paint: [], glow: [] }
  piston(b, -s * 0.02, -0.045, -0.12, 0.09, 0.012)
  const cap = [
    () => [new THREE.SphereGeometry(0.108, 24, 14, 0, TAU, 0, 1.45).scale(1, 0.95, 1.05).rotateZ(-s * 0.35).translate(s * 0.012, 0.125, 0)],
    () => [rb(0.13, 0.13, 0.19, s * 0.025, 0.155, 0, 0.035), rb(0.05, 0.07, 0.15, s * 0.085, 0.15, 0, 0.018)],
    () => [new THREE.CylinderGeometry(0.035, 0.115, 0.13, 6).rotateZ(-s * 0.5).translate(s * 0.028, 0.16, 0)],
    () => [new THREE.SphereGeometry(0.1, 22, 12, 0, TAU, 0, 1.4).rotateZ(-s * 0.35).translate(s * 0.01, 0.13, 0), taper([[s * 0.05, 0.19, 0], [s * 0.12, 0.25, 0], [s * 0.15, 0.36, 0]], 0.034, 0.003)],
  ][v]; b.paint!.push(...cap(), panel(both([[0, 0.05], [0.042, 0.045], [0.05, -0.05], [0.028, -0.115], [0, -0.12]]), 0.05, 0).rotateY((s * Math.PI) / 2).translate(s * 0.04, 0, 0)); b.glow!.push(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 16).rotateZ(Math.PI / 2).translate(s * 0.069, -0.02, 0)); return b
}
function foreArm(v: number, s: number): Bits {
  const b: Bits = { frame: [rod(0.03, 0.24, 0, 0.01, 0), rb(0.075, 0.075, 0.07, 0, -0.165, 0, 0.018)], steel: [axle(0.028, 0.1, 0, 0.15, 0), hoop(0.04, 0.009).rotateX(Math.PI / 2).translate(0, -0.12, 0)], dark: [], paint: [shell([[0.04, 0.12], [0.062, 0.1], [0.068, 0.02], [0.05, -0.1], [0.036, -0.105]], v === 2 ? 6 : 20)], glow: [rb(0.008, 0.12, 0.018, s * 0.062, 0.02, 0, 0.003)] }
  // Fingers closed around whatever it holds.
  for (let i = 0; i < 4; i++) for (const [y, z, r] of [[-0.185, 0.045, 0.9], [-0.215, 0.03, 2.2]] as const) b.dark!.push(new THREE.CapsuleGeometry(0.0115, 0.028, 3, 8).rotateX(r).translate((i - 1.5) * 0.021, y, z)); b.dark!.push(new THREE.CapsuleGeometry(0.013, 0.04, 3, 8).rotateZ(s * 0.6).translate(-s * 0.045, -0.17, 0.025))
  if (v === 0 || v === 3) b.paint!.push(panel([[0, 0.12], [0.06, 0.16], [0.03, 0], [0, -0.05]], 0.014, 0, 0.004).rotateY(Math.PI / 2 * -1).translate(s * 0.05, 0.02, -0.03)); return b
}
function thigh(v: number, s: number): Bits {
  const b: Bits = { frame: [rod(0.045, 0.36), new THREE.SphereGeometry(0.075, 20, 14).translate(0, 0.19, 0)], steel: [axle(0.05, 0.12, 0, -0.2, 0)], dark: [axle(0.062, 0.07, 0, -0.2, 0)], paint: [], glow: [new THREE.CylinderGeometry(0.02, 0.02, 0.012, 16).rotateZ(Math.PI / 2).translate(s * 0.094, 0.1, 0)] }
  piston(b, 0, -0.07, -0.17, 0.14, 0.018)
  b.paint!.push(shell([[0.055, 0.17], [0.09, 0.16], [0.099, 0.06], [0.08, -0.08], [0.062, -0.14], [0.05, -0.14]], v === 2 ? 6 : 22).scale(0.95, 1, 1).translate(0, 0, 0.004), panel(both([[0, 0.13], [0.045, 0.11], [0.055, 0], [0.025, -0.13], [0, -0.14]]), 0.028, 0.092)); return b
}
function shin(v: number, s: number): Bits {
  const b: Bits = { frame: [rod(0.036, 0.4, 0, 0, 0), new THREE.SphereGeometry(0.048, 16, 12).translate(0, -0.19, 0)], steel: [axle(0.04, 0.13, 0, 0.22, 0), axle(0.028, 0.11, 0, -0.19, 0)], dark: [rb(0.11, 0.05, 0.13, 0, -0.245, 0.11, 0.02), rb(0.1, 0.06, 0.09, 0, -0.24, -0.02, 0.02)], paint: [], glow: [rb(0.012, 0.1, 0.01, 0, 0.0, 0.092, 0.003)] }
  piston(b, 0, -0.055, -0.17, 0.13, 0.015); void s
  b.paint!.push(panel(both([[0, 0.17], [0.045, 0.155], [0.07, 0.07], [0.052, -0.09], [0.035, -0.15], [0, -0.16]]), 0.055, 0.06, 0.014), shell([[0.045, 0.12], [0.072, 0.09], [0.07, 0], [0.05, -0.12], [0.04, -0.12]], v === 2 ? 6 : 20).scale(0.95, 1, 0.9), panel(both([[0, 0.285], [0.035, 0.27], [0.048, 0.22], [0.03, 0.175], [0, 0.165]]), 0.04, 0.075), rb(0.12, 0.05, 0.1, 0, -0.215, 0.065, 0.02).rotateX(0)); return b
}
// ---- heads ----
interface Head { b: Bits; screen: THREE.BufferGeometry }
/** A curved piece of screen: angle across, height, distance. */
const screen = (r: number, a: number, h: number, y: number, z: number) => new THREE.CylinderGeometry(r, r, h, 28, 1, true, -a / 2, a).translate(0, y, z)
const HEADS: (() => Head)[] = [
  // 0: racing helmet with a tall fin.
  () => ({ screen: screen(0.158, 2.1, 0.115, 0.03, 0.012), b: { frame: [lathe([[0, -0.16], [0.07, -0.155], [0.1, -0.1], [0.138, 0], [0.138, 0.06], [0, 0.1]])], paint: [new THREE.SphereGeometry(0.163, 32, 18, 0, TAU, 0, 1.32).scale(1, 0.95, 1.06).translate(0, 0.045, -0.01), panel([[-0.17, 0.02], [-0.19, 0.17], [-0.05, 0.215], [0.09, 0.17], [0.13, 0.1], [0, 0.14]], 0.03, 0, 0.008).rotateY(-Math.PI / 2).translate(0, 0.02, 0.01), panel(both([[0, -0.045], [0.075, -0.035], [0.095, -0.075], [0.045, -0.155], [0, -0.16]]), 0.05, 0.118), ...[-1, 1].map((s) => rb(0.05, 0.13, 0.13, s * 0.135, -0.01, -0.03, 0.02))], steel: [axle(0.045, 0.34, 0, 0.01, -0.03)], glow: [-1, 1].map((s) => new THREE.CylinderGeometry(0.024, 0.024, 0.01, 18).rotateZ(Math.PI / 2).translate(s * 0.172, 0.01, -0.03)), dark: [0, 1, 2].map((i) => rb(0.05 - i * 0.008, 0.008, 0.01, 0, -0.085 - i * 0.02, 0.146, 0.002)) } }),
  // 1: one big eye in a round shell.
  () => ({ screen: new THREE.SphereGeometry(0.105, 30, 18, 0, TAU, 0, 1.25).rotateX(Math.PI / 2).translate(0, 0.02, 0.075), b: { frame: [ball(0.15, 0, 0.015, 0)], paint: [new THREE.SphereGeometry(0.17, 32, 20, 0, TAU, 0, 1.2).rotateX(-Math.PI / 2).translate(0, 0.02, 0.005), new THREE.SphereGeometry(0.172, 30, 12, 0, TAU, 0, 0.95).translate(0, 0.024, 0), panel(both([[0, -0.1], [0.08, -0.09], [0.06, -0.165], [0, -0.17]]), 0.12, 0.04)], steel: [hoop(0.122, 0.02, 0, 0.02, 0.105), axle(0.06, 0.345, 0, 0.02, 0)], dark: [axle(0.04, 0.37, 0, 0.02, 0), rod(0.008, 0.2, 0.15, 0.17, -0.03), rod(0.005, 0.12, 0.125, 0.14, -0.05)], glow: [new THREE.SphereGeometry(0.015, 12, 10).translate(0.15, 0.275, -0.03)] } }),
  // 2: angular samurai helmet with a crest.
  () => ({ screen: screen(0.15, 1.9, 0.1, 0.02, 0.022), b: { frame: [lathe([[0, -0.15], [0.08, -0.14], [0.13, -0.05], [0.135, 0.06], [0, 0.1]], 8)], paint: [new THREE.CylinderGeometry(0.075, 0.172, 0.12, 8).rotateY(Math.PI / 8).translate(0, 0.13, -0.005), new THREE.CylinderGeometry(0.178, 0.205, 0.035, 8, 1, false).rotateY(Math.PI / 8).translate(0, 0.075, -0.012), panel(both([[0, -0.05], [0.1, -0.03], [0.085, -0.1], [0.03, -0.165], [0, -0.17]]), 0.06, 0.1), ...[-1, 1].map((s) => panel([[0, 0.08], [0.1, 0.06], [0.12, -0.08], [0.03, -0.1]].map(([x, y]) => [x, y] as P2), 0.02, 0, 0.006).rotateY(s * 1.25 + (s < 0 ? Math.PI : 0)).translate(s * 0.165, -0.01, -0.04))], steel: [panel([[0.012, 0], [0.05, 0.05], [0.19, 0.15], [0.21, 0.24], [0.1, 0.15], [0, 0.06], [-0.1, 0.15], [-0.21, 0.24], [-0.19, 0.15], [-0.05, 0.05], [-0.012, 0]], 0.018, 0, 0.005).translate(0, 0.09, 0.16)], glow: [new THREE.CylinderGeometry(0.02, 0.02, 0.014, 6).rotateX(Math.PI / 2).translate(0, 0.125, 0.172)], dark: [rb(0.11, 0.012, 0.01, 0, -0.085, 0.131, 0.003), rb(0.08, 0.012, 0.01, 0, -0.112, 0.131, 0.003)] } }),
  // 3: horned demon with a narrow mask.
  () => ({ screen: screen(0.146, 2.0, 0.095, 0.025, 0.018), b: { frame: [lathe([[0, -0.17], [0.05, -0.16], [0.1, -0.08], [0.135, 0.02], [0.13, 0.08], [0, 0.12]])], paint: [new THREE.SphereGeometry(0.155, 28, 16, 0, TAU, 0, 1.3).scale(1, 1.12, 1.05).translate(0, 0.035, -0.008), panel(both([[0, 0.115], [0.035, 0.12], [0.022, 0.035], [0, 0.01]]), 0.03, 0.16, 0.007), panel(both([[0, -0.06], [0.045, -0.03], [0.115, -0.05], [0.075, -0.12], [0.025, -0.2], [0, -0.205]]), 0.05, 0.11)], steel: [-1, 1].map((s) => taper([[s * 0.11, 0.09, 0.02], [s * 0.19, 0.13, 0.03], [s * 0.235, 0.22, 0.05], [s * 0.2, 0.33, 0.09]], 0.036, 0.003)), dark: [...[-1, 1].map((s) => axle(0.04, 0.03, s * 0.14, 0, -0.02)), ...[-0.04, -0.02, 0, 0.02, 0.04].map((x) => rb(0.008, 0.045, 0.01, x, -0.1, 0.137, 0.002))], glow: [-1, 1].map((s) => rb(0.01, 0.06, 0.012, s * 0.098, -0.075, 0.105, 0.003)) } }),
  // 4: a television with rabbit ears. Two knobs and a speaker next to the picture.
  () => ({ screen: screen(0.34, 0.68, 0.17, 0.035, -0.178), b: { frame: [rb(0.27, 0.215, 0.05, -0.0, 0.03, 0.125, 0.02), rod(0.05, 0.08, 0, -0.13, 0)], paint: [rb(0.36, 0.275, 0.27, 0, 0.03, -0.02, 0.035), rb(0.2, 0.16, 0.08, 0, 0.03, -0.17, 0.03)], dark: [...[0, 1, 2].map((i) => rb(0.05, 0.007, 0.01, 0.145, -0.02 - i * 0.02, 0.116, 0.002)), ball(0.035, 0, 0.175, -0.02, 1.3, 0.7, 1), ...[-1, 1].map((s) => rb(0.04, 0.03, 0.12, s * 0.11, -0.125, -0.01, 0.01))], steel: [...[-1, 1].map((s) => taper([[s * 0.01, 0.18, -0.02], [s * 0.09, 0.29, -0.03], [s * 0.17, 0.4, -0.04]], 0.006, 0.004)), ...[0.115, 0.06].map((y) => new THREE.CylinderGeometry(0.018, 0.02, 0.022, 14).rotateX(Math.PI / 2).translate(0.15, y, 0.122))], glow: [-1, 1].map((s) => ball(0.012, s * 0.17, 0.4, -0.04)) } }),
  // 5: a bucket, upside down, with a slot to look through.
  () => ({ screen: screen(0.166, 2.0, 0.075, 0.01, 0.004), b: { frame: [rod(0.06, 0.1, 0, -0.14, 0), new THREE.CylinderGeometry(0.163, 0.163, 0.1, 30).translate(0, 0.01, 0)], paint: [new THREE.CylinderGeometry(0.128, 0.158, 0.17, 34).translate(0, 0.14, 0), new THREE.CylinderGeometry(0.168, 0.18, 0.1, 34, 1, false).translate(0, -0.085, 0), rb(0.03, 0.09, 0.02, -0.162, 0.01, 0.07, 0.006), rb(0.03, 0.09, 0.02, 0.162, 0.01, 0.07, 0.006), new THREE.CylinderGeometry(0.166, 0.17, 0.09, 30, 1, true, Math.PI * 0.42, Math.PI * 1.16).translate(0, 0.01, 0)], steel: [new THREE.TorusGeometry(0.181, 0.01, 8, 40).rotateX(Math.PI / 2).translate(0, -0.132, 0), new THREE.TorusGeometry(0.129, 0.007, 8, 34).rotateX(Math.PI / 2).translate(0, 0.222, 0), ...[-1, 1].map((s) => new THREE.CylinderGeometry(0.022, 0.022, 0.014, 14).rotateZ(Math.PI / 2).translate(s * 0.184, -0.08, 0)), taper([[-0.188, -0.08, 0], [-0.17, -0.09, 0.14], [0, -0.12, 0.215], [0.17, -0.09, 0.14], [0.188, -0.08, 0]], 0.006, 0.006)], '#e9e4d6': [rod(0.014, 0.09, 0, 0, 0).rotateZ(Math.PI / 2).translate(0, -0.121, 0.214)], glow: [rb(0.05, 0.01, 0.01, 0, -0.078, 0.178, 0.003)] } }),
  // 6: a toaster with two slices looking out.
  () => ({ screen: screen(0.4, 0.62, 0.1, 0.03, -0.262), b: { frame: [rod(0.055, 0.08, 0, -0.14, 0)], paint: [rb(0.35, 0.235, 0.24, 0, 0.02, 0, 0.055)], steel: [rb(0.36, 0.03, 0.25, 0, -0.095, 0, 0.012), rb(0.28, 0.008, 0.19, 0, 0.139, 0, 0.003), rb(0.018, 0.12, 0.02, 0.178, 0.04, 0, 0.005)], dark: [rb(0.235, 0.012, 0.045, 0, 0.143, 0.05, 0.004), rb(0.235, 0.012, 0.045, 0, 0.143, -0.05, 0.004), rb(0.045, 0.028, 0.05, 0.195, 0.085, 0, 0.01), rb(0.27, 0.12, 0.02, 0, 0.03, 0.115, 0.012)], '#c98a42': [rb(0.19, 0.15, 0.024, -0.005, 0.18, 0.05, 0.011), rb(0.19, 0.15, 0.024, 0.01, 0.155, -0.05, 0.011)], '#8a5220': [-1, 1].map((k) => rb(0.2, 0.02, 0.028, k < 0 ? 0.01 : -0.005, k < 0 ? 0.228 : 0.253, k * 0.05, 0.009)), glow: [rb(0.22, 0.006, 0.02, 0, 0.148, 0.05, 0.002), rb(0.22, 0.006, 0.02, 0, 0.148, -0.05, 0.002), new THREE.CylinderGeometry(0.014, 0.014, 0.012, 14).rotateX(Math.PI / 2).translate(0.125, -0.055, 0.122)] } }),
  // 7: a diving helmet: portholes with bolts, an air hose at the back.
  () => ({ screen: new THREE.SphereGeometry(0.118, 30, 18, 0, TAU, 0, 1.1).rotateX(Math.PI / 2).translate(0, 0.02, 0.062), b: { frame: [ball(0.16, 0, 0.02, -0.005)], paint: [new THREE.SphereGeometry(0.18, 34, 22, 0, TAU, 0, 2.52).rotateX(-Math.PI / 2 - 0.0).translate(0, 0.02, -0.005), new THREE.CylinderGeometry(0.13, 0.19, 0.06, 30).translate(0, -0.145, 0)], steel: [hoop(0.112, 0.02, 0, 0.02, 0.14), new THREE.TorusGeometry(0.192, 0.012, 8, 36).rotateX(Math.PI / 2).translate(0, -0.17, 0), ...[-1, 1].map((s) => new THREE.TorusGeometry(0.05, 0.014, 8, 22).rotateY(Math.PI / 2).translate(s * 0.176, 0.03, -0.01)), ...Array.from({ length: 8 }, (_, i) => ball(0.011, Math.cos((i / 8) * TAU + 0.4) * 0.113, 0.02 + Math.sin((i / 8) * TAU + 0.4) * 0.113, 0.16)), rod(0.028, 0.05, 0, 0.205, -0.01)], dark: [...[-1, 1].map((s) => new THREE.CylinderGeometry(0.046, 0.046, 0.02, 20).rotateZ(Math.PI / 2).translate(s * 0.17, 0.03, -0.01)), taper([[0.05, 0.1, -0.16], [0.09, 0.05, -0.24], [0.07, -0.1, -0.24], [0.05, -0.2, -0.2]], 0.018, 0.018)], glow: [ball(0.018, 0, 0.24, -0.01)] } }),
  // 8: a cat.
  () => ({ screen: screen(0.166, 2.0, 0.115, 0.045, 0.004), b: { frame: [rod(0.055, 0.08, 0, -0.14, 0), new THREE.CylinderGeometry(0.158, 0.158, 0.13, 30).translate(0, 0.045, 0)], paint: [new THREE.SphereGeometry(0.175, 34, 16, 0, TAU, 0, 1.17).scale(1.02, 0.95, 1).translate(0, 0.037, 0), new THREE.SphereGeometry(0.175, 34, 16, 0, TAU, 1.72, 0.95).scale(1.02, 0.95, 1).translate(0, 0.03, 0), new THREE.CylinderGeometry(0.17, 0.17, 0.12, 30, 1, true, Math.PI * 0.35, Math.PI * 1.3).translate(0, 0.045, 0), ...[-1, 1].map((s) => new THREE.ConeGeometry(0.07, 0.15, 4).rotateY(Math.PI / 4).scale(1, 1, 0.55).rotateZ(-s * 0.32).translate(s * 0.105, 0.225, -0.01)), ...[-1, 1].map((s) => ball(0.045, s * 0.034, -0.06, 0.15, 1, 0.75, 0.8))], '#f29bb0': [...[-1, 1].map((s) => new THREE.ConeGeometry(0.043, 0.1, 4).rotateY(Math.PI / 4).scale(1, 1, 0.4).rotateZ(-s * 0.32).translate(s * 0.103, 0.215, 0.018)), ball(0.02, 0, -0.03, 0.182, 1.3, 0.8, 0.8)], steel: [-1, 1].flatMap((s) => [-0.012, 0.014, 0.04].map((y) => taper([[s * 0.05, -0.06 + y * 0.4, 0.165], [s * 0.14, -0.06 + y * 1.2, 0.18], [s * 0.24, -0.07 + y * 2.4, 0.15]], 0.004, 0.0015))), dark: [], glow: [new THREE.TorusGeometry(0.115, 0.008, 8, 30).rotateX(Math.PI / 2).translate(0, -0.13, 0)] } }),
  // 9: a pumpkin, carved.
  () => ({ screen: screen(0.186, 2.1, 0.16, 0.015, 0.0), b: { frame: [ball(0.17, 0, 0.02, 0, 1, 0.85, 1), rod(0.05, 0.08, 0, -0.14, 0)], paint: Array.from({ length: 11 }, (_, i) => { const a = ((i + 0.5) / 11) * TAU; return Math.cos(a) > 0.55 ? new THREE.TorusGeometry(0.128, 0.05, 10, 14, 1.0).rotateZ(0.62).rotateY(-Math.PI / 2 + a + Math.PI).translate(Math.sin(a) * 0.02, 0.02, Math.cos(a) * 0.02) : ball(0.13, 0, 0, 0, 0.52, 1.22, 0.62).translate(0, 0, 0.098).rotateY(a).translate(0, 0.02, 0) }), '#4c7a2c': [taper([[0, 0.15, 0], [0.01, 0.21, 0], [0.05, 0.255, 0.01]], 0.03, 0.02)], '#7fae3e': [taper([[0.02, 0.18, 0.02], [0.1, 0.22, 0.05], [0.13, 0.17, 0.1], [0.17, 0.19, 0.11]], 0.007, 0.003)], dark: [], steel: [], glow: [new THREE.TorusGeometry(0.1, 0.008, 8, 30).rotateX(Math.PI / 2).translate(0, -0.128, 0)] } }),
  // 10: a light bulb in its socket. The glass is the face.
  () => ({ screen: lathe([[0.075, -0.1], [0.09, -0.05], [0.155, 0.05], [0.165, 0.12], [0.12, 0.205], [0, 0.245]], 34), b: { frame: [rod(0.05, 0.06, 0, -0.155, 0)], paint: [new THREE.CylinderGeometry(0.085, 0.1, 0.035, 26).translate(0, -0.1, 0)], steel: [0, 1, 2].map((i) => new THREE.TorusGeometry(0.082 - i * 0.006, 0.011, 8, 28).rotateX(Math.PI / 2).translate(0, -0.125 - i * 0.02, 0)), dark: [], glow: [taper([[-0.045, 0.27, 0], [-0.03, 0.31, 0], [0, 0.29, 0], [0.03, 0.31, 0], [0.045, 0.27, 0]], 0.006, 0.006), new THREE.TorusGeometry(0.095, 0.006, 8, 28).rotateX(Math.PI / 2).translate(0, -0.082, 0)] } }),
  // 11: a microwave. Door on the left, buttons on the right.
  () => ({ screen: screen(0.6, 0.38, 0.14, 0.035, -0.442).translate(-0.045, 0, 0), b: { frame: [rod(0.055, 0.08, 0, -0.135, 0), rb(0.255, 0.18, 0.02, -0.045, 0.035, 0.132, 0.01)], paint: [rb(0.4, 0.24, 0.27, 0, 0.03, 0, 0.022)], steel: [rod(0.008, 0.16, 0.093, 0.035, 0.165), ...[-0.03, 0.1].map((y) => rb(0.012, 0.012, 0.03, 0.093, y, 0.15, 0.003)), ...[-1, 1].map((s) => rod(0.02, 0.02, s * 0.15, -0.098, 0.08))], dark: [rb(0.085, 0.2, 0.014, 0.145, 0.035, 0.132, 0.006), ...[0, 1, 2, 3].map((i) => rb(0.006, 0.1, 0.12, 0.2, 0.03, -0.05 + i * 0.03, 0.001))], '#d8dde0': [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => rb(0.017, 0.017, 0.012, 0.121 + x * 0.024, 0.05 - y * 0.026, 0.138, 0.003))), glow: [rb(0.064, 0.026, 0.01, 0.145, 0.102, 0.138, 0.003), rb(0.03, 0.012, 0.01, 0.145, -0.04, 0.138, 0.003)] } }),
]
/** Heads with a round window: the face is drawn from where a point is, not from the picture's edges. */
const ROUND: Record<number, [number, number, number]> = { 1: [0.1, 0.02, 0], 7: [0.1, 0.02, 0], 10: [0.13, 0.1, 0] }
/** What each head does when the player keeps "its own" face. */
const OWN = [0, 1, 2, 3, 5, 3, 4, 1, 6, 7, 4, 5]
const face = (v: number, mood: number, c: THREE.Color) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { c: { value: c }, t: { value: 0 }, pain: { value: 0 }, dead: { value: 0 }, joy: { value: 0 }, v: { value: OWN[v] }, mood: { value: mood }, disc: { value: new THREE.Vector3(...(ROUND[v] ?? [0, 0, 0])) } }, vertexShader: 'varying vec2 u; varying vec3 n, e, p; void main() { u = uv; p = position; vec4 w = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -w.xyz; gl_Position = projectionMatrix * w; }',
  fragmentShader: `varying vec2 u; varying vec3 n, e, p; uniform vec3 c; uniform float t, pain, dead, joy; uniform int v, mood; uniform vec3 disc;
float seg(vec2 q, vec2 a, vec2 b, float r) { vec2 d = b - a; return length(q - a - d * clamp(dot(q - a, d) / dot(d, d), 0., 1.)) - r; }
void main() {
  // q: across -1..1, up -1..1 on the screen.
  bool rnd = disc.x > 0., one = rnd && mood == 0 && v == 1 || mood == 6; vec2 q = rnd ? (p.xy - vec2(0., disc.y)) / disc.x : vec2((u.x - .5) * 2. * 1.5, (u.y - .5) * 2.); if (rnd && mood != 0 && !one || rnd && v != 1) q *= 1.25;
  float s = sign(q.x), blink = step(.965, fract(t * .23 + float(v) * .3)), d = 9.; vec2 m = vec2(abs(q.x), q.y), k = m - vec2(.55, 0.);
  if (dead > .5) { vec2 o = one ? q : k; float l = one ? .42 : .3; d = min(seg(o, vec2(-l), vec2(l), .07), seg(o, vec2(-l, l), vec2(l, -l), .07)); }
  else if (one) { vec2 o = q - vec2(sin(t * 1.3) * .12, sin(t * .9) * .06); float r = length(o); d = pain > .5 ? min(seg(o, vec2(-.4, .3), vec2(.2, 0.), .08), seg(o, vec2(-.4, -.3), vec2(.2, 0.), .08)) : max(min(abs(r - .52) - .07, r - .24), blink > .5 ? abs(o.y) - .06 : o.y - .34); }
  else if (pain > .5) d = min(seg(k, vec2(.26, .34), vec2(-.2, 0.), .075), seg(k, vec2(.26, -.34), vec2(-.2, 0.), .075));
  else if (joy > .5) { vec2 o = m - vec2(.55, -.15); d = max(abs(length(o) - .3) - .08, -o.y); }
  else if (mood == 1) { vec2 o = m - vec2(.5, .22); d = max(abs(length(o) - .22) - .075, -o.y); vec2 w = q - vec2(0., -.12); d = min(d, max(abs(length(w * vec2(.62, 1.)) - .5) - .09, w.y + .12)); d = max(d, -max(abs(fract(q.x * 3.5) - .5) - .06, q.y + .16)); }
  else if (mood == 2) { vec2 o = k; d = max(length(o * vec2(.85, 1.1)) - .4, o.y - .02 - o.x * .75); d = min(d, seg(m, vec2(.08, .16), vec2(.9, .72), .07)); }
  else if (mood == 3) { vec2 o = k; d = max(length(o) - .36, o.y + .02); d = min(d, seg(o, vec2(-.4, .03), vec2(.4, .03), .055)); d = max(d, -(length(o - vec2(0., -.12)) - .1)); d = min(d, seg(o, vec2(-.2, -.56), vec2(.2, -.56), .025)); }
  else if (mood == 4) { vec2 o = (k - vec2(0., .06)) * (1.9 + .16 * sin(t * 7.)); o.x = abs(o.x); d = o.y + o.x > 1. ? length(o - vec2(.25, .75)) - .3535 : min(length(o - vec2(0., 1.)), length(o - .5 * max(o.x + o.y, 0.))) * sign(o.x - o.y); vec2 h = vec2(abs(k.x), k.y + .45) * 1.35; d = h.y + h.x > 1. ? length(h - vec2(.25, .75)) - .3535 : sqrt(min(dot(h - vec2(0., 1.), h - vec2(0., 1.)), dot(h - .5 * max(h.x + h.y, 0.), h - .5 * max(h.x + h.y, 0.)))) * sign(h.x - h.y); d /= 1.35 + .1 * sin(t * 7.); }
  else if (mood == 5) { vec2 o = q - vec2(s * .55, 0.); float r = length(o), a = atan(o.y, o.x * s) / 6.2832; d = max(abs(fract(r * 5. - a - t * .9) - .5) * .2 - .045, r - .44); }
  else if (mood == 7) { d = max(length(k) - .3, k.y - .1 + k.x * .55); float f = fract(t * .9 + step(0., q.x) * .5); d = min(d, max(abs(k.x + .02) - .075 * (1. - f * .3), max(k.y + .3, -k.y - .3 - f * .75))); d = min(d, max(abs(length(q - vec2(0., -.78)) - .22) - .045, -(q.y + .78))); }
  else if (v == 0) { vec2 o = m - vec2(.58, 0.); d = max(max(abs(o.x) - .36, abs(o.y) - .36), o.y - .06 - o.x * .55); }
  else if (v == 2) { vec2 o = m - vec2(.6, 0.); o.y -= o.x * .32; d = max(abs(o.x) - .42, abs(o.y) - .17); d = min(d, length(q - vec2(0., .5)) - .1); }
  else if (v == 3) { vec2 o = m - vec2(.55, .02); d = max(length(o - vec2(0., -.3)) - .52, -(length(o - vec2(-.12, .5)) - .56)); }
  else if (v == 4) { d = length((m - vec2(.42, .15)) * vec2(1., .72)) - .17; vec2 w = q - vec2(0., -.3); d = min(d, max(abs(length(w * vec2(.8, 1.)) - .3) - .055, w.y + .05)); }
  else if (v == 5) { d = max(abs(m.x - .5) - .2, abs(q.y - .2) - .24); d = min(d, max(abs(q.x) - .42, abs(q.y + .5) - .09)); }
  else if (v == 6) { vec2 o = m - vec2(.52, .08); d = max(max(length(o - vec2(0., -.28)) - .52, length(o - vec2(0., .28)) - .52), -(max(abs(o.x) - .055, abs(o.y) - .3))); }
  else { vec2 o = m - vec2(.55, .3); d = max(-o.y - .14, dot(vec2(abs(o.x), o.y), vec2(.8, .6)) - .17); float z = abs(fract(q.x * 2.6) - .5) * .42; d = min(d, max(abs(q.x) - 1., abs(q.y + .42 - q.x * q.x * .3 + z * .5 - .1) - .17 + z * .32)); d = min(d, max(-(q.y - .02) - .1, dot(vec2(abs(q.x), q.y - .02), vec2(.85, .5)) - .06)); }
  if (dead < .5 && !one && pain < .5 && joy < .5 && mood < 4 && v != 7) d = mix(d, max(d, abs(q.y - .1) - .07), blink);
  if (rnd && p.z < 0.) d = 9.;
  float on = smoothstep(.05, -.02, d), halo = exp(-max(d, 0.) * 5.) * .22, line = .82 + .18 * sin(gl_FragCoord.y * 2.2), jit = dead > .5 ? step(.35, fract(sin(floor(t * 14.)) * 43.7)) * .7 : 1.;
  float f = pow(1. - abs(dot(normalize(n), normalize(e))), 3.); vec3 tone = mix(c, vec3(1., .16, .08), pain * .7); gl_FragColor = vec4(vec3(.004, .006, .008) + f * vec3(.12, .15, .17) + tone * (on * 3.4 + halo) * line * jit, 1.);
}` })

// ---- torn ends ----
const torn = new THREE.MeshStandardMaterial({ color: '#4b5054', metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide }), goo = new THREE.MeshStandardMaterial({ color: '#5c0208', roughness: 0.1 }), hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 1.2, 0.2) }), WIRES = ['#c91f2a', '#e2b714', '#2a6fd3', '#e8e8e8', '#1c1c1e'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 }))
function stump(r: number, dir: number, seed: number, guts: boolean) {
  const g = new THREE.Group(), rnd = (i: number) => { const x = Math.sin(seed * 91.7 + i * 47.3) * 43758.5; return x - Math.floor(x) }, add = (q: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(q, m); o.castShadow = true; g.add(o) }
  add(new THREE.SphereGeometry(r * 0.86, 16, 10).scale(1, 0.4, 1), goo)
  // Ragged edge, bent outwards.
  const e: THREE.BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + rnd(i) * 0.3, h = r * (0.5 + rnd(i + 9) * 0.9); e.push(new THREE.ConeGeometry(r * 0.3, h, 3).scale(1, 1, 0.3).rotateX(dir > 0 ? 0.35 : Math.PI - 0.35).translate(0, (dir * h) / 2, r * 0.9).rotateY(a)) } add(join(e), torn); add(rod(r * 0.24, r * 1.5, 0, dir * r * 0.6, 0, 8), torn); add(new THREE.CylinderGeometry(r * 0.25, r * 0.25, 0.006, 8).translate(0, dir * r * 1.35, 0), hot)
  const n = guts ? 9 : 4; for (let i = 0; i < n; i++) { const a = rnd(i + 20) * TAU, l = (guts ? 0.16 : r * 1.4) * (0.7 + rnd(i + 30)), w = r * (0.25 + rnd(i + 40) * 0.5), c = new THREE.CatmullRomCurve3([[Math.cos(a) * w, 0, Math.sin(a) * w], [Math.cos(a) * w * 1.5, dir * l * 0.5, Math.sin(a) * w * 1.5], [Math.cos(a + 0.8) * w * 2, dir * l, Math.sin(a + 0.8) * w * 2], [Math.cos(a + 1.6) * w * 2.3, dir * l * (guts ? 1.3 : 0.8), Math.sin(a + 1.6) * w * 2.3]].map((p) => new THREE.Vector3(...(p as [number, number, number])))); add(new THREE.TubeGeometry(c, 14, guts ? 0.0095 + rnd(i) * 0.008 : 0.0065, 6), WIRES[i % 5]) }
  g.visible = false; return g
}
const CUT_R = [0, 0.09, 0.05, 0.055, 0.045, 0.055, 0.045, 0.07, 0.055, 0.07, 0.055]

let mark: THREE.CanvasTexture[] = []
/** Player number, stencilled on the chest and the back. */
function stencil(v: number) {
  if (mark[v]) return mark[v]
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#f4f1e6'; x.font = "900 92px 'Dela Gothic One', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`${v + 1}`, 64, 68); x.globalCompositeOperation = 'destination-out'; x.fillRect(0, 58, 128, 6); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (mark[v] = t)
}
/** Frame, steel and dark parts are one mesh with colors in it, so a robot costs less to draw. */
const METAL: Partial<Record<Kind, string>> = { frame: '#23262b', steel: '#b4bcc2', dark: '#15171a' }
const tint = (q: THREE.BufferGeometry, color: string) => { const g = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
const cache = new Map<string, [Kind, THREE.BufferGeometry][]>()
const bits = (key: string, f: () => Bits) => { let l = cache.get(key); if (!l) { const l0 = (Object.entries(f()) as [Kind, THREE.BufferGeometry[]][]).filter(([, g]) => g.length); const own = l0.filter(([k]) => k[0] === '#').flatMap(([k, g]) => g.map((q) => tint(q, k))); const metal = l0.filter(([k]) => METAL[k]).flatMap(([k, g]) => g.map((q) => tint(q, METAL[k]!))); l = l0.filter(([k]) => !METAL[k] && k[0] !== '#').map(([k, g]) => [k, join(g)]); if (own.length) l.push(['plain', mergeGeometries(own)!]); if (metal.length) l.push(['frame', mergeGeometries(metal)!]); cache.set(key, l) } return l }
export class Robot {
  parts: THREE.Group[] = []; mats: Stuff[][] = []; stumps: [THREE.Group, THREE.Group][] = []; plates = new Map<number, THREE.Group>(); core: THREE.Color
  private glows: Stuff[] = []; private face: THREE.ShaderMaterial; private extra: { dispose(): void }[] = []
  constructor(look: Look, number: number, armor: Armor | null) {
    const color = PAINTS[look.paint], glow = LIGHTS[look.light], h = look.head, v = h % 4, B = look.body, id = B ? 'b' + B : `${v}`; this.core = new THREE.Color(glow); const mk = (k: Kind) => { const m = stuff(k === 'paint' ? color : k === 'glow' ? glow : '#ffffff', k === 'paint' ? 'paint' : k === 'glow' ? 'glow' : k === 'plain' ? 'plastic' : 'metal', k === 'frame' || k === 'plain', k === 'paint' ? look.skin : 0); if (k === 'glow') this.glows.push(m); if (k === 'frame') m.roughness = 0.4; return m }
    const make: [string, () => Bits][] = [['p', pelvis], ['c' + id, () => chest(v, B)], ['h' + h, () => HEADS[h]().b], ...([['ur', 'upper', upperArm, -1], ['fr', 'fore', foreArm, -1], ['ul', 'upper', upperArm, 1], ['fl', 'fore', foreArm, 1], ['tr', 'thigh', thigh, -1], ['sr', 'shin', shin, -1], ['tl', 'thigh', thigh, 1], ['sl', 'shin', shin, 1]] as const).map(([k, kind, f, s]): [string, () => Bits] => [k + id, () => limb(f(v, s), B, kind, s)])]
    make.forEach(([key, f]) => { const g = new THREE.Group(), ms: Stuff[] = []; for (const [k, q] of bits(key, f)) { const m = mk(k), o = new THREE.Mesh(q, m); o.castShadow = k !== 'glow'; o.receiveShadow = true; g.add(o); ms.push(m) } this.parts.push(g); this.mats.push(ms) })
    this.face = face(h, look.face, this.core); const sg = HEADS[h]().screen, sm = new THREE.Mesh(sg, this.face); this.parts[HEAD].add(sm); this.extra.push(sg, this.face)
    const sticker = new THREE.MeshStandardMaterial({ map: stencil(number % 4), roughness: 0.5, transparent: true, polygonOffset: true, polygonOffsetFactor: -4 }), dg = new THREE.PlaneGeometry(0.085, 0.085); this.extra.push(sticker, dg)
    const st = new THREE.Mesh(dg, sticker); { const [x, y, z] = [[0.125, 0.085, 0.158], [0.13, 0.1, 0.163], [0.118, 0.085, 0.166], [0.115, 0.085, 0.152]][B]; st.position.set(x, y, z) } st.rotation.set(B ? 0 : -0.1, B === 2 ? 0.56 : B ? 0 : 0.24, 0); if (B === 3) st.scale.setScalar(0.66); this.parts[CHEST].add(st)
    for (let p = 1; p < 11; p++) {
      const own = stump(CUT_R[p], p === 1 ? -1 : 1, p, p === 1), par = stump(CUT_R[p], p < 3 ? 1 : -1, p + 20, p === 1); own.position.set(...BODY[p].self); par.position.set(...BODY[p].par)
      if (p === 1) own.position.y = -0.17; if (p === 2) { own.position.y = -0.12; own.scale.y = -1; par.position.y += 0.03 } if (p === 3 || p === 5) par.rotation.z = p === 3 ? -Math.PI / 2 : Math.PI / 2
      this.parts[p].add(own); this.parts[PARENT[p]].add(par); this.stumps[p] = [own, par]
    }
    if (armor) this.wear(armor)
  }
  /** Extra plates over the panels. Each one is its own group, so it can fly off. */
  private wear(a: Armor) {
    const put = (p: number, main: THREE.BufferGeometry[], trim: THREE.BufferGeometry[]) => { const g = this.plates.get(p) ?? new THREE.Group(); for (const [l, c] of [[main, a.c], [trim, a.c2]] as const) if (l.length) { const m = stuff(c, a.m), q = join(l), o = new THREE.Mesh(q, m); o.castShadow = o.receiveShadow = true; g.add(o); this.mats[p].push(m); this.extra.push(q) } this.plates.set(p, g); this.parts[p].add(g) }
    const t = 0.02 + a.weight * 0.025
    if (a.pieces.includes('chest')) { const o = both([[0, 0.17], [0.09, 0.215], [0.215, 0.17], [0.225, 0.03], [0.15, -0.09], [0, -0.13]]); put(1, [panel(o, t + 0.02, 0.19, 0.014), panel(o, t + 0.02, -0.215, 0.014), ...[-1, 1].map((s) => rb(0.05, 0.05, 0.4, s * 0.13, 0.205, -0.01, 0.018))], [panel(both([[0, 0.11], [0.03, 0.08], [0.03, -0.05], [0, -0.09]]), 0.02, 0.215 + t / 2, 0.006), ...[-1, 1].flatMap((s) => [0.13, 0.02].map((y) => new THREE.SphereGeometry(0.014, 10, 8).translate(s * 0.17, y, 0.202 + t / 2)))]); put(0, [panel(both([[0, 0.09], [0.13, 0.08], [0.15, -0.06], [0.05, -0.16], [0, -0.17]]), t + 0.01, 0.125), panel(both([[0, 0.09], [0.13, 0.08], [0.14, -0.08], [0, -0.13]]), t + 0.01, -0.125)], [new THREE.TorusGeometry(0.155, 0.018, 8, 28).rotateX(Math.PI / 2).scale(1, 1.4, 0.82).translate(0, 0.075, 0)]) }
    if (a.pieces.includes('shoulders')) for (const [p, s] of [[3, -1], [5, 1]]) put(p, [0, 1].map((i) => new THREE.SphereGeometry(0.14 - i * 0.012, 26, 12, 0, TAU, 0, 1.15).scale(1.05, 0.9, 1.12).rotateZ(-s * (0.5 + i * 0.25)).translate(s * (0.035 + i * 0.02), 0.135 - i * 0.055, 0)), [taper([[s * 0.1, 0.22, 0], [s * 0.15, 0.29, 0], [s * 0.17, 0.4, 0]], 0.03 + a.weight * 0.012, 0.004)])
    if (a.pieces.includes('arms')) for (const p of [4, 6]) put(p, [shell([[0.055, 0.14], [0.085, 0.125], [0.09, 0.02], [0.066, -0.1], [0.05, -0.105]], 22)], [0.1, -0.075].map((y) => new THREE.TorusGeometry(y > 0 ? 0.087 : 0.073, 0.011, 8, 24).rotateX(Math.PI / 2).translate(0, y, 0)))
    if (a.pieces.includes('legs')) { for (const p of [7, 9]) put(p, [panel(both([[0, 0.17], [0.075, 0.14], [0.085, 0], [0.05, -0.12], [0, -0.15]]), t + 0.03, 0.115)], [rb(0.05, 0.014, 0.014, 0, 0.06, 0.142 + t / 2, 0.004)]); for (const p of [8, 10]) put(p, [panel(both([[0, 0.18], [0.075, 0.15], [0.085, 0], [0.055, -0.15], [0, -0.17]]), t + 0.03, 0.1)], [new THREE.ConeGeometry(0.045, 0.1, 6).rotateX(1.2).translate(0, 0.235, 0.125)]) }
    if (a.pieces.includes('head')) put(2, [new THREE.SphereGeometry(0.188, 30, 14, 0, TAU, 0, 1.28).scale(1, 1, 1.05).translate(0, 0.045, -0.012), ...[-1, 1].map((s) => rb(0.035, 0.17, 0.11, s * 0.175, -0.04, -0.005, 0.014))], [new THREE.TorusGeometry(0.184, 0.013, 8, 34).rotateX(Math.PI / 2).scale(1, 1, 1.05).translate(0, 0.098, -0.012)])
    for (const [list, p, x, y, z] of [[a.hat, HEAD, 0, 0.165, -0.01], [a.back, CHEST, 0, 0.08, -0.25]] as const) if (list.length) { const h = new Arm(list); h.group.position.set(x, y, z); this.parts[p].add(h.group); this.mats[p].push(...h.mats); this.extra.push(h) }
  }
  face01(pain: number, dead: boolean, joy: boolean, t: number, power: number) { const u = this.face.uniforms; u.pain.value = pain > 0.45 ? 1 : 0; u.dead.value = dead ? 1 : 0; u.joy.value = joy ? 1 : 0; u.t.value = t; for (const g of this.glows) g.emissiveIntensity = power }
  cut(p: number) { for (const s of this.stumps[p] ?? []) s.visible = true }
  each(p: number, f: (m: Stuff) => void) { this.mats[p]?.forEach(f) }
  dispose() { for (const l of this.mats) for (const m of l) m.dispose(); for (const x of this.extra) x.dispose(); for (const s of this.stumps) for (const g of s ?? []) g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() }) }
}
