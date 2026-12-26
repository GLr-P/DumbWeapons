// The things twists put in the room: the vacuum, landmines, anvils. All freed after a fight.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Fight } from '../../shared/sim.ts'
import { join, lathe } from './models.ts'
const std = (color: string, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness, roughness }), hot = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) })
export class Props {
  group = new THREE.Group(); private free: { dispose(): void }[] = []; private vac: THREE.Group | null = null; private saw: THREE.Object3D | null = null; private mines: { g: THREE.Group; l: THREE.Mesh }[] = []; private anvils = new Map<object, THREE.Mesh>(); private ag: THREE.BufferGeometry; private am: THREE.Material
  constructor(f: Fight) {
    const put = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); this.free.push(g, m); return o }
    if (f.vacuum) {
      const g = (this.vac = new THREE.Group()), s = (this.saw = new THREE.Group())
      put(g, lathe([[0, 0.02], [0.3, 0.02], [0.325, 0.05], [0.325, 0.12], [0.3, 0.155], [0, 0.165]], 40), std('#1b1d21', 0.3, 0.25)); put(g, new THREE.TorusGeometry(0.255, 0.012, 8, 40).rotateX(Math.PI / 2).translate(0, 0.16, 0), std('#c5ced4', 0.9, 0.25)); put(g, new THREE.CylinderGeometry(0.09, 0.1, 0.05, 24).translate(0, 0.18, 0.12), std('#c5ced4', 0.9, 0.3))
      // An angry face on the front bumper, and kitchen knives taped on.
      put(g, join([-1, 1].map((k) => new RoundedBoxGeometry(0.085, 0.03, 0.02, 2, 0.008).rotateZ(-k * 0.45).translate(k * 0.08, 0.1, 0.322))), hot(6, 0.4, 0.2))
      put(g, join([-0.5, 0.5].map((a) => new THREE.CylinderGeometry(0.004, 0.03, 0.3, 4).scale(1, 1, 0.25).rotateX(Math.PI / 2).translate(0, 0.12, 0.46).rotateY(a))), std('#dfe6ea', 1, 0.15)); put(g, join([-0.5, 0.5].map((a) => new THREE.BoxGeometry(0.1, 0.05, 0.04).translate(0, 0.12, 0.31).rotateY(a))), std('#b9b9ae', 0, 0.7))
      const disc = new THREE.Shape(); for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, r = i % 3 === 0 ? 0.44 : 0.385; disc[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r) }
      put(s, new THREE.ExtrudeGeometry(disc, { depth: 0.008, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.075, 0), std('#cdd4d8', 1, 0.2)); g.add(s); this.group.add(g)
    }
    for (const m of f.mines) { const g = new THREE.Group(); g.position.set(m.x, 0, m.z); put(g, lathe([[0, 0], [0.17, 0], [0.18, 0.025], [0.13, 0.06], [0, 0.065]], 28), std('#4c5636', 0.4, 0.5)); put(g, new THREE.CylinderGeometry(0.06, 0.07, 0.03, 20).translate(0, 0.075, 0), std('#23262b', 0.6, 0.4)); const l = put(g, new THREE.SphereGeometry(0.022, 12, 8).translate(0, 0.095, 0), hot(8, 0.4, 0.2)); this.group.add(g); this.mines.push({ g, l }) }
    this.ag = join([new RoundedBoxGeometry(0.62, 0.17, 0.26, 2, 0.02).translate(0, 0.42, 0), new THREE.ConeGeometry(0.125, 0.34, 16).rotateZ(Math.PI / 2).scale(1, 0.65, 1).translate(-0.46, 0.44, 0), new RoundedBoxGeometry(0.26, 0.24, 0.19, 2, 0.03).translate(0, 0.24, 0), new RoundedBoxGeometry(0.5, 0.13, 0.32, 2, 0.03).translate(0, 0.065, 0)]); this.am = std('#4a4f55', 0.85, 0.35); this.free.push(this.ag, this.am)
  }
  update(f: Fight, t: number, sd: number) {
    const v = f.vacuum; if (v && this.vac) { const p = v.b.translation(); this.vac.position.set(p.x, 0, p.z); let d = Math.atan2(v.vx, v.vz) - this.vac.rotation.y; d -= Math.round(d / 6.2832) * 6.2832; if (v.cd <= 0.5) this.vac.rotation.y += d * Math.min(1, sd * 8); this.saw!.rotation.y = -v.a * 2 }
    f.mines.forEach((m, i) => { this.mines[i].g.visible = m.on; this.mines[i].l.visible = Math.sin(t * 9 + i * 2) > 0 })
    for (const o of f.falling) if (o.what === 'anvil') { let a = this.anvils.get(o); if (!a) { a = new THREE.Mesh(this.ag, this.am); a.castShadow = true; a.rotation.y = o.x * 7; this.group.add(a); this.anvils.set(o, a) } const k = Math.min(1, o.t / 0.8), y = 9 * (1 - k * k); a.position.set(o.x, o.t > 2.6 ? -(o.t - 2.6) * 1.2 : y, o.z); a.visible = o.t < 3.2 }
    for (const [o, a] of this.anvils) if (!f.falling.includes(o as never)) { this.group.remove(a); this.anvils.delete(o) }
  }
  dispose() { for (const x of this.free) x.dispose() }
}
