// The weapons test chamber: a tiled platform with a drain, a pit with shredding rollers around it, a tiled wall with windows where the staff watch.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RADIUS } from '../../shared/sim.ts'
import { NOISE } from './stuff.ts'
export const WALL = 8.3
const SPAN = RADIUS * 2
/** Blood and soot on the floor: a picture that keeps everything that ever landed on it. */
export class Floor {
  rt = new THREE.WebGLRenderTarget(1536, 1536, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false })
  private scene = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-RADIUS, RADIUS, RADIUS, -RADIUS, -1, 1); private mesh: THREE.InstancedMesh; private info: THREE.InstancedBufferAttribute; private n = 0; private fresh = true; private m = new THREE.Matrix4()
  constructor() {
    const g = new THREE.PlaneGeometry(1, 1); this.info = new THREE.InstancedBufferAttribute(new Float32Array(160 * 3), 3); g.setAttribute('info', this.info)
    const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: 'attribute vec3 info; varying vec3 i; varying vec2 p; void main() { i = info; p = position.xy * 2.; gl_Position = projectionMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 i; varying vec2 p; ${NOISE} void main() { float a = atan(p.y, p.x), r = length(p), n = n3(vec3(cos(a) * 1.7, sin(a) * 1.7, i.x * 91.)) , m = n3(vec3(cos(a) * 5., sin(a) * 5., i.x * 37.)), edge = .34 + .3 * n + .36 * m * m; float v = smoothstep(edge, edge * .35, r) * i.y; if (v < .004) discard; gl_FragColor = i.z > .5 ? vec4(0., v, 0., 1.) : vec4(v, 0., 0., 1.); }` })
    this.mesh = new THREE.InstancedMesh(g, mat, 160); this.mesh.frustumCulled = false; this.scene.add(this.mesh)
  }
  clear() { this.fresh = true; this.n = 0 }
  splat(x: number, z: number, size: number, amount: number, soot = false, dx = 0, dz = 0) {
    if (this.n >= 160) return
    const long = 1 + Math.min(2.2, Math.hypot(dx, dz) * 0.16), a = Math.atan2(-dz, dx)
    this.m.makeRotationZ(a).scale(new THREE.Vector3(size * long, size, 1)).setPosition(x, -z, 0); this.mesh.setMatrixAt(this.n, this.m); this.info.setXYZ(this.n, Math.random(), amount, soot ? 1 : 0); this.n++
  }
  flush(r: THREE.WebGLRenderer) {
    if (!this.n && !this.fresh) return
    this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = this.info.needsUpdate = true
    const auto = r.autoClear, c = r.getClearColor(new THREE.Color()), al = r.getClearAlpha(); r.autoClear = false; r.setRenderTarget(this.rt); if (this.fresh) { r.setClearColor(0, 0); r.clear(); this.fresh = false } if (this.n) r.render(this.scene, this.cam)
    r.setRenderTarget(null); r.setClearColor(c, al); r.autoClear = auto; this.n = 0
  }
}
const TILE = `
vec3 tiles(vec2 p, float s, out float line, out float id) { vec2 g = p / s, c = floor(g), f = abs(fract(g) - .5); line = smoothstep(.462, .485, max(f.x, f.y)); id = h3(vec3(c, 3.)); float grime = n3(vec3(p * 1.3, 1.)) * .6 + n3(vec3(p * 5., 2.)) * .4; vec3 t = mix(vec3(.40, .44, .43), vec3(.50, .53, .51), id); if (id > .985) t *= .8; t *= .74 + .4 * grime; return mix(t, vec3(.14, .145, .14), line); }
`
function patch(m: THREE.MeshStandardMaterial, uniforms: Record<string, THREE.IUniform>, body: string, normal = '') {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz; vL = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vL; uniform sampler2D blood; float ro;' + NOISE + TILE).replace('#include <color_fragment>', body).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ro;').replace('#include <normal_fragment_maps>', normal)
  }
  m.customProgramCacheKey = () => body.length + 'c' + normal.length; return m
}
export class Chamber {
  group = new THREE.Group(); floor = new Floor(); private rollers: THREE.InstancedMesh; private staff: THREE.Mesh[] = []; private spin = 0; busy = 0
  spot: THREE.SpotLight; private glow: THREE.PointLight[] = []; private dust: THREE.Points; private lampMat: THREE.MeshBasicMaterial; private shaft: THREE.Mesh
  constructor() {
    const g = this.group, blood = { value: this.floor.rt.texture }
    const top = patch(new THREE.MeshStandardMaterial(), { blood }, `
      float ln, id; vec3 c = tiles(vW.xz, .5, ln, id); float r = length(vW.xz); ro = mix(.2 + id * .14, .8, ln);
      float hz = smoothstep(${(RADIUS - 0.52).toFixed(2)}, ${(RADIUS - 0.5).toFixed(2)}, r); float st = step(.5, fract(atan(vW.z, vW.x) * 9.549 + r * .9)); vec3 warn = mix(vec3(.03), vec3(.86, .52, .02), st) * (.6 + .5 * n3(vW * 6.)); c = mix(c, warn, hz); ro = mix(ro, .5, hz);
      float dr = smoothstep(.44, .42, r); if (dr > 0.) { float rr = step(.5, fract(r * 9.)), sp = step(.93, abs(cos(atan(vW.z, vW.x) * 4.))); c = mix(c, mix(vec3(.012), vec3(.32, .33, .34), max(rr, sp)), dr); ro = mix(ro, .3, dr); }
      vec2 bu = vec2(vW.x, -vW.z) / ${SPAN.toFixed(2)} + .5; vec4 b = texture2D(blood, bu); float w = smoothstep(.10, .2, b.r), thick = smoothstep(.2, 1.6, b.r);
      c = mix(c, vec3(.02, .018, .016), smoothstep(.0, 1.1, b.g) * .85); c = mix(c, mix(vec3(.25, .004, .006), vec3(.07, .0, .002), thick), w); ro = mix(ro, .07, w);
      diffuseColor.rgb = c;`, `
      { vec2 e = vec2(1. / 1536., 0.); vec2 q = vec2(vW.x, -vW.z) / ${SPAN.toFixed(2)} + .5; vec4 a = vec4(texture2D(blood, q + e.xy).r, texture2D(blood, q - e.xy).r, texture2D(blood, q + e.yx).r, texture2D(blood, q - e.yx).r); a = smoothstep(.05, .9, a); vec3 n = normalize(vec3((a.y - a.x) * 1.4, 1., (a.z - a.w) * 1.4)); normal = normalize((viewMatrix * vec4(n, 0.)).xyz); }`)
    const plate = new THREE.Mesh(new THREE.CircleGeometry(RADIUS, 96).rotateX(-Math.PI / 2), top); plate.receiveShadow = true; g.add(plate)
    const side = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS, RADIUS - 0.1, 2.6, 96, 1, true).translate(0, -1.3, 0), patch(new THREE.MeshStandardMaterial(), { blood }, `ro = .5; vec3 c = vec3(.10, .105, .11); float a = atan(vW.z, vW.x) * 5.7; c *= .6 + .6 * n3(vec3(a * 2., vW.y * .7, 1.)); float d = n3(vec3(a * 5., vW.y * .35, 4.)) + vW.y * .2 - .25; float w = smoothstep(.42, .5, d); c = mix(c, vec3(.2, .004, .006), w); ro = mix(ro, .15, w); diffuseColor.rgb = c;`)); g.add(side)
    // Wall: glazed tiles below, dark concrete above, a rail between.
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(WALL + 0.1, WALL + 0.1, 11, 96, 1, true).translate(0, 3.3, 0), patch(new THREE.MeshStandardMaterial({ side: THREE.BackSide }), { blood }, `float ln, id; vec2 p = vec2(atan(vW.z, vW.x) * ${WALL.toFixed(1)}, vW.y); vec3 c = tiles(p, .42, ln, id) * vec3(.62, .74, .7); ro = mix(.22, .8, ln); float up = smoothstep(4.19, 4.21, vW.y); vec3 con = vec3(.16, .165, .17) * (.6 + .7 * n3(vec3(p * .8, 3.)) + .25 * n3(vec3(p * 9., 3.))); c = mix(c, con, up); ro = mix(ro, .95, up); float band = step(abs(vW.y - 1.05), .1); c = mix(c, vec3(.8, .47, .02) * .8, band * (1. - up)); float dr = n3(vec3(p.x * 5., p.y * .3, 8.)); c *= .62 + .5 * smoothstep(.2, .6, dr); c *= smoothstep(-2.4, 1.2, vW.y) * .8 + .2; diffuseColor.rgb = c;`)); wall.receiveShadow = true; g.add(wall)
    const steel = new THREE.MeshStandardMaterial({ color: '#5b6166', metalness: 0.9, roughness: 0.38 }), dark = new THREE.MeshStandardMaterial({ color: '#1b1d20', metalness: 0.4, roughness: 0.6 })
    const floor2 = new THREE.Mesh(new THREE.RingGeometry(RADIUS - 0.2, WALL + 0.2, 64).rotateX(-Math.PI / 2).translate(0, -2.5, 0), new THREE.MeshStandardMaterial({ color: '#240305', roughness: 0.12 })); g.add(floor2)
    // Rollers: a shaft with rows of hooked teeth, lying across the pit all the way around.
    const N = 30, bits: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.2, 0.2, WALL - RADIUS, 12)]
    for (let r = 0; r < 9; r++) for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + r * 0.45, t = new THREE.ConeGeometry(0.075, 0.3, 4); t.rotateZ(-Math.PI / 2 - 0.45).translate(0.3, (r - 4) * 0.28, 0).rotateY(a); bits.push(t) }
    this.rollers = new THREE.InstancedMesh(mergeGeometries(bits.map((b) => (b.index ? b.toNonIndexed() : b)))!, new THREE.MeshStandardMaterial({ color: '#82868a', metalness: 0.85, roughness: 0.34, flatShading: true }), N); g.add(this.rollers); this.rollers.frustumCulled = false
    // Windows with the people who signed off on this.
    const glass = new THREE.MeshStandardMaterial({ color: '#7fb6b0', emissive: '#ffd9a0', emissiveIntensity: 0.05, roughness: 0.05, transparent: true, opacity: 0.16 }), lit = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf94').multiplyScalar(0.62) }), who = new THREE.MeshBasicMaterial({ color: '#120d0a' })
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Group(), a = (i / 4) * Math.PI * 2 + 0.4; w.position.set(Math.sin(a) * (WALL - 0.02), 2.95, Math.cos(a) * (WALL - 0.02)); w.rotation.y = a + Math.PI
      w.add(new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.7, 0.16), steel)); const l = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.4), lit); l.position.z = 0.09; w.add(l)
      for (let k = 0; k < 3; k++) { if ((i * 5 + k * 3) % 4 === 1) continue; const p = new THREE.Shape(); p.absarc(0, 0.33, 0.14, -0.9, Math.PI + 0.9, false); p.quadraticCurveTo(-0.08, 0.17, -0.3, 0.08); p.quadraticCurveTo(-0.37, 0, -0.37, -0.55); p.lineTo(0.37, -0.55); p.quadraticCurveTo(0.37, 0, 0.3, 0.08); p.quadraticCurveTo(0.08, 0.17, 0.09, 0.24); const m = new THREE.Mesh(new THREE.ShapeGeometry(p, 10), who); m.position.set((k - 1) * 0.95 + (i % 2) * 0.2, -0.16, 0.1); w.add(m); this.staff.push(m) }
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.4), glass); gl.position.z = 0.13; w.add(gl); for (const x of [-0.55, 0.55]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.45, 0.08), steel); b.position.set(x, 0, 0.13); w.add(b) }
      g.add(w)
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 9, 14), i % 2 ? steel : dark); pipe.position.set(Math.sin(a + 0.78) * (WALL - 0.12), 3, Math.cos(a + 0.78) * (WALL - 0.12)); g.add(pipe)
    }
    // Operating lamp above the platform: this is where the light comes from.
    this.lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.5, 2.2) })
    const lamp = new THREE.Group(); lamp.position.y = 8.2; lamp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.9, 0.5, 40), dark)); for (let i = 0; i < 7; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24).rotateX(Math.PI / 2), this.lampMat); const a = i * 1.0472; if (i) d.position.set(Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15); d.position.y = -0.26; lamp.add(d) } g.add(lamp)
    this.spot = new THREE.SpotLight('#fff1dc', 150, 26, 0.76, 0.55, 1.75); this.spot.position.set(1.1, 10.6, 0.8); this.spot.target.position.set(0, 0, 0); this.spot.castShadow = true; this.spot.shadow.mapSize.set(2048, 2048); this.spot.shadow.camera.near = 3; this.spot.shadow.camera.far = 16; this.spot.shadow.bias = -0.0006; this.spot.shadow.normalBias = 0.02; this.spot.shadow.radius = 3; g.add(this.spot, this.spot.target)
    const back = new THREE.DirectionalLight('#6fb7ff', 0.8); back.position.set(-6, 5, -7); g.add(back, new THREE.HemisphereLight('#cfe6e4', '#5c5f5c', 0.4))
    
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2, l = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.06), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.35, 0.12) })); l.position.set(Math.sin(a) * (WALL - 0.02), -0.6, Math.cos(a) * (WALL - 0.02)); l.rotation.y = a; g.add(l) }
    const ring = new THREE.Group(); for (const a of [0.2, 1.45, 2.7, 3.95, 5.2]) { const l = new THREE.PointLight('#ff4326', 7, 3.6, 1.7); l.position.set(Math.sin(a) * 7.2, -1.0, Math.cos(a) * 7.2); ring.add(l); this.glow.push(l) } g.add(ring)
    const beam = this.shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 5.4, 8, 48, 1, true).translate(0, 4, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n, v; varying float y; void main() { y = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 n, v; varying float y; void main() { float f = pow(abs(dot(normalize(n), normalize(v))), 1.6); gl_FragColor = vec4(vec3(1., .93, .8) * f * y * y * .085, 1.); }' })); g.add(beam)
    const d = new Float32Array(360 * 3); for (let i = 0; i < 360; i++) { const a = Math.random() * 7, r = Math.sqrt(Math.random()) * 5; d.set([Math.cos(a) * r, Math.random() * 7, Math.sin(a) * r], i * 3) }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(d, 3)); this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#fff3dd', size: 0.018, transparent: true, opacity: 0.5, depthWrite: false })); g.add(this.dust); this.update(0, 0)
  }
  update(dt: number, t: number) {
    this.busy = Math.max(0, this.busy - dt * 0.8); this.spin += dt * (2.4 + this.busy * 14); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), n = this.rollers.count
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; e.set(Math.PI / 2, 0, -a, 'YXZ'); q.setFromEuler(new THREE.Euler(0, a, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, this.spin * (i % 2 ? 1 : -1) + i, 0))); const r = (WALL + RADIUS) / 2; m.compose(new THREE.Vector3(Math.sin(a) * r, -1.75, Math.cos(a) * r), q, new THREE.Vector3(1, 1, 1)); this.rollers.setMatrixAt(i, m) }
    this.rollers.instanceMatrix.needsUpdate = true; for (const l of this.glow) l.intensity = 7 + this.busy * 16
    this.staff.forEach((s, i) => { s.position.y = -0.16 + Math.max(0, Math.sin(t * 7 + i * 2)) * 0.05 * Math.min(1, this.cheer); s.rotation.z = Math.sin(t * 0.7 + i * 1.7) * 0.03 }); this.cheer = Math.max(0, this.cheer - dt * 0.5); this.dust.rotation.y = t * 0.02; this.dust.position.y = Math.sin(t * 0.2) * 0.2
  }
  cheer = 0
  private lamps: { l: THREE.Light; k: number }[] | null = null
  /** Turns the house lights down. The red lights in the pit stay on. */
  power(k: number) { if (!this.lamps) { this.lamps = []; this.group.traverse((o) => { if (o instanceof THREE.Light && !(o instanceof THREE.PointLight)) this.lamps!.push({ l: o, k: o.intensity }) }) } for (const o of this.lamps) o.l.intensity = o.k * k; this.lampMat.color.setRGB(2.6 * k, 2.5 * k, 2.2 * k); this.shaft.visible = k > 0.5 }
}
/** Soft boxes to reflect, so metal and wet blood shine. */
export function reflections(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), box = (c: string, k: number, x: number, y: number, z: number, w: number, h: number, d: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m) }
  const room = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: '#17201f', side: THREE.BackSide })); s.add(room)
  box('#fff2dd', 9, 0, 5.6, 0, 5, 0.2, 5); box('#ffcf94', 3, 0, 1, 9.6, 6, 2, 0.2); box('#ffcf94', 3, 0, 1, -9.6, 6, 2, 0.2); box('#8fd0ff', 2.6, 9.6, 2, 0, 0.2, 4, 5); box('#5a6664', 0.5, 0, -5.8, 0, 16, 0.2, 16)
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.03).texture; p.dispose(); return t
}
