// A painted weapon as a solid thing: the picture cut out along its outline, blown up like a balloon, the back mirrored from the front.
import * as THREE from 'three'
import { apart, cut, FAT, type Pic } from '../../shared/cut.ts'
import { stuff, type Stuff } from './stuff.ts'
interface Shape { image: ImageData; geo: THREE.BufferGeometry }
const gone = new Set<string>(), got = new Map<string, Promise<Shape | null>>(), here = new Map<string, Shape>()
/** Fetches a picture, once. Pictures of earlier rounds are let go. */
export function fetchPic(room: string, id: string): Promise<Shape | null> {
  let p = got.get(id); if (p) return p
  p = (async () => { for (let k = 0; k < 3; k++) { try { const r = await fetch(`/pic/${room}/${id}`, { signal: AbortSignal.timeout(9000) }); if (r.status === 404) return null; if (r.ok) return await load(id, new Uint8Array(await r.arrayBuffer())) } catch (e) { console.warn('picture', String(e)) } await new Promise((f) => setTimeout(f, 500)) } return null })()
  got.set(id, p); void p.then((s) => { if (!s) gone.add(id) }); return p
}
/** There is no picture and there won't be one. */
export const picGone = (id: string) => gone.has(id) || !got.has(id)
export function keepPics(ids: string[]) { for (const id of [...got.keys()]) if (!ids.includes(id)) { got.delete(id); here.get(id)?.geo.dispose(); here.delete(id) } }
/** From the bytes of a picture to something that can be drawn at once. */
export async function load(id: string, bytes: Uint8Array): Promise<Shape> {
  const c = cut(bytes), { n } = c, bmp = await createImageBitmap(new Blob([bytes as BlobPart], { type: 'image/jpeg' })), S = 768, el = document.createElement('canvas'); el.width = el.height = S; const x = el.getContext('2d', { willReadFrequently: true })!; x.drawImage(bmp, 0, 0, S, S); bmp.close()
  const image = x.getImageData(0, 0, S, S), d = image.data, f = S / n, near = grow(c.on, n), ok = new Uint8Array(S * S)
  // 2: surely the weapon, 1: its edge, still tinted by the background.
  for (let y = 0, i = 0; y < S; y++) for (let u = 0; u < S; u++, i++) { const k = Math.floor(y / f) * n + Math.floor(u / f); if (!near[k]) continue; const a = apart(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], c.key, c.dark); ok[i] = a > 0.3 ? 2 : 0 }
  let edge: number[] = []; const solid = new Uint8Array(S * S), by = (i: number) => [i - 1, i + 1, i - S, i + S]
  for (let i = 0; i < S * S; i++) if (ok[i]) solid[i] = 1
  // The outermost pixels are mixed with the background: take their color from further inside.
  for (let k = 0; k < 3; k++) { const off: number[] = []; for (let i = S; i < S * S - S; i++) if (ok[i] === 2 && by(i).some((j) => ok[j] !== 2)) off.push(i); for (const i of off) ok[i] = 1 }
  for (let i = 0; i < S * S; i++) if (ok[i] === 2) edge.push(i)
  for (let k = 0; k < 14; k++) { const next: number[] = []; for (const i of edge) for (const j of by(i)) if (j >= 0 && j < S * S && ok[j] !== 2 && ok[j] !== 3) { ok[j] = 3; d[j * 4] = d[i * 4]; d[j * 4 + 1] = d[i * 4 + 1]; d[j * 4 + 2] = d[i * 4 + 2]; next.push(j) } edge = next }
  for (let i = 0; i < S * S; i++) { const k = Math.floor(Math.floor(i / S) / f) * n + Math.floor((i % S) / f); if (c.on[k] === 2 && !solid[i]) { solid[i] = 1; if (ok[i] !== 3) d.set([52, 54, 60], i * 4) } d[i * 4 + 3] = solid[i] ? 255 : 0 }
  // The balloon: a pipe comes out as a pipe, a plate as a cushion.
  const u = new Float32Array((n + 1) * (n + 1)), w = n + 1, full = (a: number, b: number) => a >= 0 && b >= 0 && a < n && b < n && c.on[b * n + a] > 0, inside = new Uint8Array(w * w)
  for (let b = 1; b < n; b++) for (let a = 1; a < n; a++) if (full(a, b) && full(a - 1, b) && full(a, b - 1) && full(a - 1, b - 1)) inside[b * w + a] = 1
  for (let k = 0; k < 260; k++) for (let b = 1; b < n; b++) for (let a = 1; a < n; a++) { const i = b * w + a; if (inside[i]) u[i] += 1.8 * ((u[i - 1] + u[i + 1] + u[i - w] + u[i + w] + 2) / 4 - u[i]) }
  let h: Float32Array = Float32Array.from(u, (v) => { const t = Math.sqrt(Math.max(0, v)); return FAT * Math.tanh(t / FAT) })
  // Thin things (antennas, a fishing line) keep a little body, and stairs in the outline are smoothed.
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) if (full(a, b) || full(a - 1, b) || full(a, b - 1) || full(a - 1, b - 1)) h[b * w + a] = Math.max(h[b * w + a], 0.45)
  for (let k = 0; k < 2; k++) { const o = h.slice(); for (let b = 1; b < n; b++) for (let a = 1; a < n; a++) { const i = b * w + a; if (h[i] > 0) o[i] = h[i] * 0.5 + (h[i - 1] + h[i + 1] + h[i - w] + h[i + w]) * 0.125 } h = o }
  const pos: number[] = [], uv: number[] = [], ix: number[] = [], num = new Int32Array(w * w * 2).fill(-1), corner = (a: number, b: number, side: number) => { const i = b * w + a, z = h[i], k = (z > 0 && side < 0 ? w * w : 0) + i; if (num[k] < 0) { num[k] = pos.length / 3; pos.push(a, b, z * side); uv.push(a / n, 1 - b / n) } return num[k] }
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { if (!near[b * n + a]) continue; for (const side of [1, -1]) { const p = corner(a, b, side), q = corner(a + 1, b, side), r = corner(a, b + 1, side), t = corner(a + 1, b + 1, side); if (side > 0) ix.push(p, r, q, q, r, t); else ix.push(p, q, r, q, t, r) } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); const s = { image, geo }; here.set(id, s); if (!got.has(id)) got.set(id, Promise.resolve(s)); return s
}
const grow = (on: Uint8Array, n: number) => { const o = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (on[y * n + x]) for (let v = Math.max(0, y - 1); v <= Math.min(n - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(n - 1, x + 1); u++) o[v * n + u] = 1; return o }
/** The weapon itself, with the hand at zero and its far end up. Null while the picture isn't here. */
export function painted(pic: Pic): { mesh: THREE.Mesh; mat: Stuff; map: THREE.Texture } | null {
  const s = here.get(pic.id); if (!s) return null
  // Grid to weapon: a gun is drawn pointing right, which becomes up, and its grip points to the front.
  const { s: k, at: [hx, hy] } = pic, m = new THREE.Matrix4(); if (pic.aims) m.set(0, 0, -k, 0, k, 0, 0, -hx * k, 0, k, 0, -hy * k, 0, 0, 0, 1); else m.set(k, 0, 0, -hx * k, 0, -k, 0, hy * k, 0, 0, k, 0, 0, 0, 0, 1)
  const geo = s.geo.clone().applyMatrix4(m); geo.computeVertexNormals()
  const map = new THREE.DataTexture(new Uint8Array(s.image.data.buffer), s.image.width, s.image.height); map.flipY = true; map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.anisotropy = 4; map.needsUpdate = true
  const mat = stuff('#ffffff', 'plastic'); mat.map = map; mat.alphaTest = 0.5; mat.roughness = 0.42; mat.color.set('#b4b4b4'); mat.emissive.set('#ffffff'); mat.emissiveMap = map; mat.emissiveIntensity = 0.3; const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; return { mesh, mat, map }
}
