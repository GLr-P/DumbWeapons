// Only for scripts/kit.mjs: every thing in the parts box on one picture.
import * as THREE from 'three'
import { Arm } from './render/models.ts'
import { reflections } from './render/chamber.ts'
import * as K from '../shared/kit.ts'
import { cut, measure } from '../shared/cut.ts'
import { wear, type Weapon } from '../shared/weapon.ts'
import { load } from './render/painted.ts'
export { keepPics } from './render/painted.ts'
/** For scripts/painted.mjs: a weapon with a picture from a file (as base64). */
export async function dressed(w: Weapon, b64: string, id: string, aims: boolean) { const b = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), t = performance.now(); await load(id, b); const ms = Math.round(performance.now() - t), { pic, reach } = measure(cut(b), id, aims, (w.mass - 1) / 0.42); return { w: wear(w, pic, reach), ms } }
export function sheet(which: keyof typeof K, from = 0, n = 48, cols = 8) {
  const all = Object.entries(K[which] as unknown as Record<string, unknown>).slice(from, from + n), rows = Math.ceil(all.length / cols), W = cols * 190, H = rows * 190
  document.body.innerHTML = ''; document.body.style.cssText = `margin:0;overflow:hidden;background:#3a4448;width:${W}px;height:${H}px`; const c = document.createElement('canvas'); document.body.append(c)
  const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; const s = new THREE.Scene(); s.environment = reflections(r); s.environmentIntensity = 0.9; const l = new THREE.DirectionalLight('#fff', 3); l.position.set(2, 4, 5); s.add(l)
  const u = 1.55, cam = new THREE.OrthographicCamera(0, cols * u, 0, -rows * u, -10, 20)
  all.forEach(([k, v], i) => { const b = Array.isArray(v) ? { colors: v[0] as string[], bits: v[1] as () => never[] } : (v as K.Base), g = new Arm(K.build(b.bits(), b.colors)).group, o = new THREE.Group(); o.add(g); const box = new THREE.Box3().setFromObject(g), z = box.getSize(new THREE.Vector3()), m = box.getCenter(new THREE.Vector3()); g.position.copy(m).negate(); o.scale.setScalar(Math.min(1, 1.35 / Math.max(z.x, z.y, z.z))); o.rotation.set(0.32, which === 'BASES' ? -0.25 : -0.6, 0); o.position.set((i % cols + 0.5) * u, -(Math.floor(i / cols) + 0.47) * u, 0); s.add(o)
    const t = document.createElement('div'); t.textContent = k; t.style.cssText = `position:absolute;left:${(i % cols) * 190 + 4}px;top:${Math.floor(i / cols) * 190 + 172}px;color:#fff;font:14px sans-serif`; document.body.append(t) })
  r.render(s, cam); return [W, H]
}
