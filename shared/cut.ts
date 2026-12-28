// Cuts a painted weapon out of its picture and measures it. The server and every screen run this on the same bytes, with whole pictures of 96 x 96 squares, so all get the same outline.
import type { Part, V3 } from './weapon.ts'
/** A picture on a weapon. id: where to get it. n: squares per side. s: metres per square. at: the hand, in squares from the top left. aims: a gun, drawn pointing right. solid: what the fight hits with. */
export interface Pic { id: string; n: number; s: number; at: [number, number]; aims: boolean; solid: Part[] }
const ZIG = 64
/** Reads only the average color of every 8 x 8 square of a plain (baseline) JPEG. Many times cheaper than decoding it, and the same on every machine. */
export function squares(d: Uint8Array): { n: number; rgb: Uint8Array } {
  const u16 = (p: number) => (d[p] << 8) | d[p + 1], q0: number[] = [], huff: Uint16Array[] = []; let p = 2, w = 0, h = 0, every = 0
  const comps: { id: number; h: number; v: number; q: number; dc: number; ac: number; last: number; out: Float32Array; w: number }[] = []
  if (u16(0) !== 0xffd8) throw new Error('not a JPEG')
  for (;;) {
    if (p + 4 > d.length || d[p] !== 0xff) throw new Error('broken JPEG'); const m = d[p + 1], len = u16(p + 2); let a = p + 4; const end = p + 2 + len
    if (m === 0xdb) while (a < end) { const t = d[a++], big = t >> 4; q0[t & 15] = big ? u16(a) : d[a]; a += big ? 128 : 64 }
    else if (m === 0xc0 || m === 0xc1) { h = u16(a + 1); w = u16(a + 3); for (let i = 0; i < d[a + 5]; i++) { const o = a + 6 + i * 3; comps.push({ id: d[o], h: d[o + 1] >> 4, v: d[o + 1] & 15, q: d[o + 2], dc: 0, ac: 0, last: 0, out: new Float32Array(0), w: 0 }) } }
    else if (m === 0xc2) throw new Error('progressive JPEG')
    else if (m === 0xc4) while (a < end) {
      // For every possible next 16 bits: how long the code is and what it means.
      const id = d[a++], t = new Uint16Array(65536); let code = 0, s = a + 16; for (let l = 1; l <= 16; l++) { for (let i = 0; i < d[a + l - 1]; i++) { t.fill((l << 8) | d[s++], code << (16 - l), (code + 1) << (16 - l)); code++ } code <<= 1 } a = s; huff[id] = t
    } else if (m === 0xdd) every = u16(a)
    else if (m === 0xda) { for (let i = 0; i < d[a]; i++) { const c = comps.find((x) => x.id === d[a + 1 + i * 2]); if (c) { c.dc = d[a + 2 + i * 2] >> 4; c.ac = d[a + 2 + i * 2] & 15 } } p = end; break }
    p = end
  }
  if (w !== h || w % 8 || w < 256 || w > 1024 || comps.length !== 3) throw new Error(`odd picture ${w}x${h}`)
  const H = Math.max(...comps.map((c) => c.h)), V = Math.max(...comps.map((c) => c.v)), mx = Math.ceil(w / 8 / H), my = Math.ceil(h / 8 / V); for (const c of comps) { c.w = mx * c.h; c.out = new Float32Array(c.w * my * c.v) }
  let bits = 0, have = 0
  const fill = () => { while (have <= 16) { let b = p < d.length ? d[p] : 0; if (b === 0xff) { if (d[p + 1] === 0) p += 2; else b = 0 } else p++; bits = ((bits << 8) | b) & 0xffffffff; have += 8 } }
  for (let y = 0, k = 0; y < my; y++) for (let x = 0; x < mx; x++, k++) {
    if (every && k && k % every === 0) { bits = have = 0; while (p < d.length && !(d[p] === 0xff && d[p + 1] >= 0xd0 && d[p + 1] <= 0xd7)) p++; p += 2; for (const c of comps) c.last = 0 }
    for (const c of comps) { const dc = huff[c.dc], ac = huff[16 + c.ac]; for (let v = 0; v < c.v; v++) for (let u = 0; u < c.h; u++) {
      fill(); let t = dc[(bits >>> (have - 16)) & 0xffff], s = t & 255; have -= t >> 8
      if (s) { fill(); have -= s; const r = (bits >>> have) & ((1 << s) - 1); c.last += r < 1 << (s - 1) ? r - (1 << s) + 1 : r }
      c.out[(y * c.v + v) * c.w + x * c.h + u] = (c.last * q0[c.q]) / 8
      for (let i = 1; i < ZIG; i++) { fill(); t = ac[(bits >>> (have - 16)) & 0xffff]; if (!t) throw new Error('broken JPEG'); have -= t >> 8; s = t & 15; const r = (t >> 4) & 15; if (!s) { if (r < 15) break; i += 15; continue } i += r; fill(); have -= s }
    } }
  }
  const n = w / 8, rgb = new Uint8Array(n * n * 3), [Y, B, R] = comps, get = (c: (typeof comps)[0], x: number, y: number) => c.out[Math.floor((y * c.v) / V) * c.w + Math.floor((x * c.h) / H)], b8 = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const l = get(Y, x, y) + 128, b = get(B, x, y), r = get(R, x, y); rgb.set([b8(l + 1.402 * r), b8(l - 0.344136 * b - 0.714136 * r), b8(l + 1.772 * b)], (y * n + x) * 3) }
  return { n, rgb }
}
/** How far a color is from the background, 0 to about 1. Shade doesn't count, so shadows on the background are still background, but anything darker than `dark` is a black part that mirrors it. */
export function apart(r: number, g: number, b: number, k: V3, dark: number): number { const m = Math.max(r, g, b); if (m < dark) return 1; const x = r / m - k[0], y = g / m - k[1], z = b / m - k[2]; return Math.sqrt(x * x + y * y + z * z) }
export interface Cut { n: number; rgb: Uint8Array; key: V3; dark: number
  /** 0 background, 1 weapon, 2 a rod that joins two pieces. */
  on: Uint8Array; box: [number, number, number, number] }
/** Which squares belong to the weapon. Throws when the picture can't be used. */
export function cut(jpeg: Uint8Array): Cut {
  const { n, rgb } = squares(jpeg), key: V3 = [0, 0, 0], ring: number[] = []; for (let i = 0; i < n; i++) ring.push(i, i * n, i * n + n - 1)
  // The middle value, so a weapon that touches the edge doesn't spoil it.
  for (let c = 0; c < 3; c++) key[c] = ring.map((i) => rgb[i * 3 + c] / Math.max(1, rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2])).sort((a, b) => a - b)[ring.length >> 1]
  const dark = 0.42 * ring.map((i) => Math.max(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2])).sort((a, b) => a - b)[ring.length >> 1]
  if (Math.min(...key) > 0.6) throw new Error('no colored background')
  const far = (i: number) => apart(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2], key, dark); if (ring.filter((i) => far(i) > 0.3).length > ring.length * 0.2) throw new Error('the background is not plain')
  const on = new Uint8Array(n * n), id = new Int16Array(n * n), groups: number[][] = []; for (let i = 0; i < n * n; i++) on[i] = far(i) > 0.3 ? 1 : 0
  for (let s = 0; s < n * n; s++) if (on[s] && !id[s]) { const q = [s]; id[s] = groups.length + 1; for (let k = 0; k < q.length; k++) { const x = q[k] % n, y = (q[k] - x) / n; for (let v = Math.max(0, y - 1); v <= Math.min(n - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(n - 1, x + 1); u++) { const j = v * n + u; if (on[j] && !id[j]) { id[j] = id[s]; q.push(j) } } } groups.push(q) }
  groups.sort((a, b) => b.length - a.length); const main = groups[0] ?? []; if (main.length < n * n * 0.015) throw new Error('nothing to cut out')
  // Loose pieces: the big ones get a rod, crumbs go.
  let kept = 0; const whole = [...main]
  for (const g of groups.slice(1)) {
    if (g.length < main.length * 0.012 || g.length < 6 || kept++ >= 6) { for (const i of g) on[i] = 0; continue }
    let best = Infinity, a = 0, b = 0; for (const i of g) for (const j of whole) { const x = (i % n) - (j % n), y = Math.floor(i / n) - Math.floor(j / n), l = x * x + y * y; if (l < best) { best = l; a = i; b = j } }
    const x0 = a % n, y0 = Math.floor(a / n), x1 = b % n, y1 = Math.floor(b / n), steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 1; k < steps; k++) { const i = Math.round(y0 + ((y1 - y0) * k) / steps) * n + Math.round(x0 + ((x1 - x0) * k) / steps); if (!on[i]) on[i] = 2 } whole.push(...g)
  }
  let x0 = n, x1 = 0, y0 = n, y1 = 0; for (const i of whole) { const x = i % n, y = Math.floor(i / n); x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1) }
  if (whole.length > n * n * 0.7) throw new Error('no outline'); if (x1 - x0 < n * 0.06 || Math.max(x1 - x0, y1 - y0) < n * 0.3) throw new Error('too small')
  return { n, rgb, key, dark, on, box: [x0, y0, x1, y1] }
}
/** Half the depth of something this wide, in squares. */
export const FAT = 9
const r4 = (n: number) => Math.round(n * 1e4) / 1e4, BANDS = 8
/** Where the hand goes, how big it is, and boxes for the fight. weight: 1 to 10, heavy things are a bit bigger. */
export function measure(c: Cut, id: string, aims: boolean, weight: number): { pic: Pic; reach: number } {
  const { n, on, rgb } = c, [x0, y0, x1, y1] = c.box, W = x1 - x0, H = y1 - y0
  /** The filled stretches of one line, from a to b. */
  const runs = (line: (k: number) => number, a: number, b: number, least = 1) => { const out: [number, number][] = []; let s = -1; for (let k = a; k <= b; k++) { const v = k < b && line(k) >= least; if (v && s < 0) s = k; if (!v && s >= 0) { out.push([s, k]); s = -1 } } return out }
  const col = (x: number, a: number, b: number) => { let t = 0; for (let y = a; y < b; y++) if (on[y * n + x]) t++; return t }, row = (y: number, a: number, b: number) => { let t = 0; for (let x = a; x < b; x++) if (on[y * n + x]) t++; return t }
  let s: number, hx: number, hy: number
  if (aims) {
    s = Math.min((1.22 + weight * 0.03) / W, 0.88 / H); if (W * s < 0.75) s = Math.min(0.75 / W, 1 / H)
    // The grip is what hangs down furthest at the back.
    const low = Math.max(1, Math.round(H * 0.14)), grip = runs((x) => col(x, y1 - low, y1), x0, x1)[0] ?? [x0, x1]; hx = (grip[0] + grip[1]) / 2; if ((x1 - hx) * s < 0.5) hx = x1 - 0.5 / s; hy = y1 - Math.min(0.11 / s, H * 0.3)
  } else {
    s = (1.14 + weight * 0.035) / H; if (W * s > 0.95) s = Math.max(0.95 / W, 0.85 / H)
    hy = y1 - Math.min(0.17 / s, H * 0.18); const r = runs((x) => (on[Math.min(n - 1, Math.floor(hy)) * n + x] ? 1 : 0), x0, x1).sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0]; hx = r ? (r[0] + r[1]) / 2 : (x0 + x1) / 2
  }
  const solid: Part[] = [], [a0, a1] = aims ? [x0, x1] : [y0, y1], [b0, b1] = aims ? [y0, y1] : [x0, x1]
  for (let k = 0; k < BANDS; k++) {
    const p = Math.round(a0 + ((a1 - a0) * k) / BANDS), q = Math.round(a0 + ((a1 - a0) * (k + 1)) / BANDS); if (q <= p) continue
    for (const [u, v] of runs((i) => (aims ? row(i, p, q) : col(i, p, q)), b0, b1, Math.max(1, (q - p) * 0.4))) {
      if (v - u < 2 && solid.length > 5) continue; const l = Math.max(0.03, (q - p) * s), wide = Math.max(0.03, (v - u) * s), deep = Math.max(0.03, 2 * s * Math.min(FAT, (v - u) * 0.35)), mid = (p + q) / 2, m = (u + v) / 2
      const i = (aims ? Math.floor(m) * n + Math.floor(mid) : Math.floor(mid) * n + Math.floor(m)) * 3, size: V3 = aims ? [deep, l, wide] : [wide, l, deep], at: V3 = aims ? [0, (mid - hx) * s, (m - hy) * s] : [(m - hx) * s, (hy - mid) * s, 0]
      solid.push({ s: 'box', size: size.map(r4) as V3, at: at.map(r4) as V3, q: [0, 0, 0, 1], c: '#' + [0, 1, 2].map((j) => rgb[i + j].toString(16).padStart(2, '0')).join(''), m: 'plastic' })
    }
  }
  if (!solid.length) throw new Error('nothing solid')
  // The fight takes the 12 biggest.
  solid.sort((a, b) => b.size[0] * b.size[1] * b.size[2] - a.size[0] * a.size[1] * a.size[2]); solid.length = Math.min(solid.length, 12)
  return { pic: { id, n, s: Math.round(s * 1e6) / 1e6, at: [r4(hx), r4(hy)], aims, solid }, reach: r4(Math.min(1.75, Math.max(0.5, (aims ? x1 - hx : hy - y0) * s))) }
}
