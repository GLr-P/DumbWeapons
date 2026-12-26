// The arena: a steel platform with a mirror shine, a shredder with a furnace under it, a barrier with glass, a crowd of robots, screens and stage lights.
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
const HEX = `
float hexEdge(vec2 p, out vec2 id) { const vec2 s = vec2(1., 1.7320508); vec2 a = mod(p, s) - s * .5, b = mod(p - s * .5, s) - s * .5, g = dot(a, a) < dot(b, b) ? a : b; id = floor((p - g) * 4. + .5); vec2 q = abs(g); return .5 - max(q.x, dot(q, s * .5)); }
`
function patch(m: THREE.MeshStandardMaterial, uniforms: Record<string, THREE.IUniform>, body: string, normal = '', light = '') {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec4 vM; uniform mat4 mirM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz; vM = mirM * vec4(vW, 1.);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec4 vM; uniform sampler2D blood, mir, platA, platB, wallA; uniform float time, busy, mirK, on; float ro, me; vec3 em;' + NOISE + HEX).replace('#include <color_fragment>', 'em = vec3(0.); ro = .6; me = 0.;' + body).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ro;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = me;').replace('#include <normal_fragment_maps>', normal).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += em;' + light)
  }
  m.customProgramCacheKey = () => body.length + 'a' + normal.length + 'b' + light.length; return m
}
/** Everything on the platform and the barrier that never changes, worked out once instead of for every pixel of every frame. */
const PLATE = `
      float r = length(vW.xz), an = atan(vW.z, vW.x); vec2 id; float d = hexEdge(vW.xz / .82, id) * .82; float pid = h3(vec3(id, 5.)), line = 1. - smoothstep(.006, .016, d);
      float ang = pid * 3.1416, gr = n3(vec3(vec2(vW.x * cos(ang) + vW.z * sin(ang), (vW.z * cos(ang) - vW.x * sin(ang)) * 22.) * 3.4, pid * 9.)), na = n3(vec3(vW.xz * 1.1, 2.)), nb = n3(vec3(vW.xz * 7., 4.));
      vec3 c = mix(vec3(.105, .118, .135), vec3(.19, .20, .215), pid) * (.72 + .34 * gr) * (.66 + .5 * na); me = .55; ro = .24 + .22 * gr + .2 * nb * na;
      float grit = step(.8, pid); vec2 tr = abs(fract(vW.xz * mat2(.707, .707, -.707, .707) * 9.) - .5); float dia = grit * smoothstep(.16, .1, min(tr.x, tr.y)) * smoothstep(.03, .05, d); c *= 1. + dia * .3;
      float worn = smoothstep(.34, .52, n3(vec3(vW.xz * 3.2, 7.)) * .7 + nb * .3);
      float teeth = step(0., cos(an * 18.)) * step(1.62, r) * step(r, 1.86), saw = max(step(1.44, r) * step(r, 1.62), teeth); float paint = max(saw, step(abs(r - 3.35), .035)) * worn;
      c = mix(c, vec3(.40, .38, .34), paint * .75); me = mix(me, 0., paint); ro = mix(ro, .55, paint);
      float hz = smoothstep(${(RADIUS - 0.5).toFixed(2)}, ${(RADIUS - 0.49).toFixed(2)}, r), st = smoothstep(.46, .5, abs(fract(an * 9.549 + r * .9) - .5) * 2. * .5 + .25); vec3 warn = mix(vec3(.025), vec3(.9, .5, .02), st) * (.55 + .55 * nb); c = mix(c, warn, hz * mix(.75, 1., worn)); me = mix(me, 0., hz); ro = mix(ro, .45, hz);
      float dr = smoothstep(.56, .54, r); if (dr > 0.) { float bar = step(.42, abs(fract(vW.x * 9.) - .5) * 2. * .9), rim = step(.47, r); c = mix(c, mix(vec3(.01), vec3(.3, .31, .32), max(bar, rim)), dr); hot = (1. - max(bar, rim)) * dr; line *= 1. - dr; }
      float lit = smoothstep(.028, .016, abs(r - 4.86)); c = mix(c, vec3(.02), smoothstep(.06, .05, abs(r - 4.86)));
      c = mix(c, vec3(.018), line); ro = mix(ro, .9, line);
`, PANEL = `vec2 f = vec2(abs(fract(a) - .5), vW.y); float id = h3(vec3(floor(a), 3., 1.)), n = n3(vec3(a * 9., vW.y * 5., 2.)), seam = smoothstep(.478, .488, f.x), brush = n3(vec3(a * 40., vW.y * 4., id * 9.));
      vec3 c = mix(vec3(.15, .19, .235), vec3(.21, .25, .29), id) * (.86 + .14 * brush) * (.8 + .3 * n); me = .7; ro = .34 + .2 * brush; float inset = step(f.x, .40) * step(-.32, vW.y) * step(vW.y, .52); float edge = inset * (1. - step(f.x, .388) * step(-.305, vW.y) * step(vW.y, .505)); c *= mix(1., .7, inset); c = mix(c, vec3(.03), max(seam, edge));
      float hz = step(.60, vW.y) * step(vW.y, .78); c = mix(c, mix(vec3(.02), vec3(.85, .47, .02), step(.5, fract(a * 4. + vW.y * 2.2))) * (.5 + .6 * n), hz); me = mix(me, 0., hz);
       float dr = n3(vec3(a * 14., vW.y * .3, 8.)); c = mix(c, vec3(.16, .004, .006), smoothstep(.72, .8, dr - vW.y * .13) * .75);`
const bake = (w: number, h: number, body: string) => ({ w, h, m: new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u;' + NOISE + HEX + 'void main() { float ro = .6, me = 0., hot = 0.; ' + body + ' }' }) })
/** An underground robot arena: a steel platform, a shredder with a furnace under it, glass, and a crowd that loves this. */
export class Chamber {
  private baked: THREE.WebGLRenderTarget[] = []
  group = new THREE.Group(); floor = new Floor(); busy = 0; cheer = 0; spot: THREE.SpotLight
  private rollers: THREE.InstancedMesh; private spin = 0; private glow: THREE.PointLight[] = []; private embers: THREE.Points; private lampMat: THREE.MeshBasicMaterial; private beams: THREE.Group[] = []; private plate: THREE.Mesh; private crowd: THREE.InstancedMesh; private eyes: THREE.InstancedMesh; private seats: { x: number; y: number; z: number; a: number; s: number; k: number }[] = []
  private u = { blood: { value: null as THREE.Texture | null }, mir: { value: null as THREE.Texture | null }, mirM: { value: new THREE.Matrix4() }, platA: { value: null as THREE.Texture | null }, platB: { value: null as THREE.Texture | null }, wallA: { value: null as THREE.Texture | null }, mirK: { value: 0 }, time: { value: 0 }, busy: { value: 0 }, on: { value: 1 } }
  private mirRt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType }); private mirCam = new THREE.PerspectiveCamera(); private board: HTMLCanvasElement; private boardTex: THREE.CanvasTexture; private said = ''; private odd = true
  constructor() {
    const g = this.group, u = this.u; u.blood.value = this.floor.rt.texture; u.mir.value = this.mirRt.texture
    const top = patch(new THREE.MeshStandardMaterial(), u, `
      float r = length(vW.xz), an = atan(vW.z, vW.x); vec2 fu = vW.xz / ${(SPAN * 1.01).toFixed(4)} + .5; vec4 A = texture2D(platA, fu), B = texture2D(platB, fu); vec3 c = A.rgb * A.rgb; ro = A.a; me = B.r; float line = B.g;
      em += vec3(1., .22, .03) * step(r, .5) * clamp(B.a, 0., 1.) * (.5 + busy) * (.6 + .4 * sin(time * 3. + vW.x * 9.)); em += vec3(.12, .75, 1.) * smoothstep(.028, .016, abs(r - 4.86)) * on * (1.7 + .5 * sin(an * 3. - time * 2.) + busy * 2.);
      vec2 bu = vec2(vW.x, -vW.z) / ${SPAN.toFixed(2)} + .5; vec4 b = texture2D(blood, bu); float w = smoothstep(.09, .3, b.r), thick = smoothstep(.2, 1.4, b.r);
      c = mix(c, vec3(.014, .012, .011), smoothstep(.0, 1.1, b.g) * .9); em *= 1. - smoothstep(.2, 1., b.g) * .7; c = mix(c, mix(vec3(.20, .003, .005), vec3(.055, .0, .002), thick), w); ro = mix(ro, .06, w); me = mix(me, 0., w); em *= 1. - w * .85;
      diffuseColor.rgb = c;`, `
      { vec2 e = vec2(1. / 1536., 0.); vec2 q = vec2(vW.x, -vW.z) / ${SPAN.toFixed(2)} + .5; vec4 a = vec4(texture2D(blood, q + e.xy).r, texture2D(blood, q - e.xy).r, texture2D(blood, q + e.yx).r, texture2D(blood, q - e.yx).r); a = smoothstep(.05, .9, a); float pid = B.b; vec2 t = (vec2(pid, fract(pid * 7.)) - .5) * .06; vec3 n = normalize(vec3((a.y - a.x) * 1.4 + t.x, 1., (a.z - a.w) * 1.4 + t.y)); normal = normalize((viewMatrix * vec4(n, 0.)).xyz); }`, `
      if (mirK > .5) { vec3 wn = inverseTransformDirection(normal, viewMatrix); vec2 m = vM.xy / vM.w + wn.xz * .22; float bl = .002 + ro * .012; vec3 s = texture2D(mir, m).rgb * .28 + (texture2D(mir, m + vec2(bl, bl * .6)).rgb + texture2D(mir, m + vec2(-bl, bl)).rgb + texture2D(mir, m + vec2(bl * .7, -bl)).rgb + texture2D(mir, m - vec2(bl, bl * .8)).rgb) * .18; float nv = clamp(dot(normal, normalize(vViewPosition)), 0., 1.); totalEmissiveRadiance += min(s, vec3(3.)) * (.10 + .75 * pow(1. - nv, 3.)) * smoothstep(.75, .1, ro) * mix(1., .55, line); }`)
    this.plate = new THREE.Mesh(new THREE.CircleGeometry(RADIUS, 96).rotateX(-Math.PI / 2), top); this.plate.receiveShadow = true; g.add(this.plate)
    const metal = '#8b9399', steel = new THREE.MeshStandardMaterial({ color: '#5d656b', metalness: 0.9, roughness: 0.36 }), dark = new THREE.MeshStandardMaterial({ color: '#1b1e22', metalness: 0.6, roughness: 0.5 })
    const rim = new THREE.Mesh(new THREE.TorusGeometry(RADIUS, 0.045, 10, 120).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: metal, metalness: 1, roughness: 0.25 })); rim.position.y = -0.03; g.add(rim)
    // The platform's side, lit from below by the furnace.
    const heat = (from: string) => `em += vec3(1., .20, .03) * pow(clamp((${from} - vW.y) * .5, 0., 1.), 2.6) * (.75 + .5 * n3(vec3(vW.xz * .8, time * .7)) + busy * .8);`
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(RADIUS, RADIUS - 0.1, 2.8, 96, 1, true).translate(0, -1.4, 0), patch(new THREE.MeshStandardMaterial(), u, `float a = atan(vW.z, vW.x) * 5.7; vec3 c = vec3(.13, .135, .14) * (.6 + .6 * n3(vec3(a * 2., vW.y * .7, 1.))); me = .6; ro = .45; float rib = smoothstep(.42, .46, abs(fract(a * .8) - .5)); c *= 1. - rib * .7; float d = n3(vec3(a * 5., vW.y * .35, 4.)) + vW.y * .2 - .25, w = smoothstep(.42, .5, d); c = mix(c, vec3(.22, .004, .006), w); ro = mix(ro, .12, w); me *= 1. - w; ${heat('-.5')} diffuseColor.rgb = c;`)))
    // What is under the rollers.
    g.add(new THREE.Mesh(new THREE.RingGeometry(RADIUS - 0.3, WALL + 0.2, 72, 1).rotateX(-Math.PI / 2).translate(0, -2.6, 0), patch(new THREE.MeshStandardMaterial(), u, `vec2 p = vW.xz; float n = n3(vec3(p * 1.5 + time * .12, time * .22)) * .6 + n3(vec3(p * 4.6 - time * .2, time * .4)) * .4; float crack = smoothstep(.42, .68, n); diffuseColor.rgb = vec3(.02); ro = .8; em = mix(vec3(.25, .02, .0), vec3(2.6, .75, .10), crack) * (.8 + busy * 1.1);`)))
    // Barrier: steel panels, a strip of light on top.
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(WALL + 0.1, WALL + 0.1, 3.75, 96, 1, true).translate(0, -0.775, 0), patch(new THREE.MeshStandardMaterial({ side: THREE.BackSide }), u, `float a = atan(vW.z, vW.x) * ${(24 / Math.PI / 2).toFixed(4)}; vec4 A = texture2D(wallA, vec2(a / 24. + .5, (vW.y + 2.65) / 3.75)); vec3 c = A.rgb * A.rgb; ro = A.a; me = .6 * smoothstep(.12, .0, c.r - c.b); float run = smoothstep(.55, .5, abs(vW.y - .92) * 14.); em += vec3(.10, .7, 1.) * run * on * (1.1 + 1.6 * smoothstep(.75, 1., sin(a * 2.618 - time * 2.4)) + busy * 1.5); ${heat('-.35')} diffuseColor.rgb = c;`)); wall.receiveShadow = true; g.add(wall)
    // Rollers: a shaft with rows of hooked teeth, lying across the pit all the way around.
    const N = 30, bits: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.2, 0.2, WALL - RADIUS, 12)]
    for (let r = 0; r < 9; r++) for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + r * 0.45, t = new THREE.ConeGeometry(0.075, 0.3, 4); t.rotateZ(-Math.PI / 2 - 0.45).translate(0.3, (r - 4) * 0.28, 0).rotateY(a); bits.push(t) }
    this.rollers = new THREE.InstancedMesh(mergeGeometries(bits.map((b) => (b.index ? b.toNonIndexed() : b)))!, new THREE.MeshStandardMaterial({ color: '#82868a', metalness: 0.85, roughness: 0.34, flatShading: true }), N); g.add(this.rollers); this.rollers.frustumCulled = false
    // Bulletproof glass on posts, with a rail.
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(WALL + 0.08, WALL + 0.08, 2.3, 72, 1, true).translate(0, 2.25, 0), new THREE.MeshStandardMaterial({ color: '#9fd8ea', metalness: 0.2, roughness: 0.06, transparent: true, opacity: 0.075, side: THREE.BackSide, depthWrite: false })); g.add(glass)
    const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 2.5, 0.14), steel, 24), m = new THREE.Matrix4(); for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * Math.PI * 2; post.setMatrixAt(i, m.makeRotationY(a).setPosition(Math.sin(a) * (WALL + 0.08), 2.25, Math.cos(a) * (WALL + 0.08))) } g.add(post)
    for (const [y, r] of [[1.1, 0.09], [3.45, 0.07]]) g.add(new THREE.Mesh(new THREE.TorusGeometry(WALL + 0.06, r, 8, 96).rotateX(Math.PI / 2).translate(0, y, 0), steel))
    // Stands.
    const step = ([[9, -0.4], [9, 0.55], [10.2, 0.55], [10.2, 1.45], [11.4, 1.45], [11.4, 2.35], [12.6, 2.35], [12.6, 3.25], [14.4, 3.25], [14.4, 10]] as const).map(([x, y]) => new THREE.Vector2(x, y))
    g.add(new THREE.Mesh(new THREE.LatheGeometry(step, 72), new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.85, side: THREE.DoubleSide })))
    for (const [r, y] of [[10.19, 1.4], [11.39, 2.3], [12.59, 3.2]]) g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 4, 90).rotateX(Math.PI / 2).translate(0, y, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.42, 0.1) })))
    // The crowd: other robots.
    for (const [r, y, n] of [[9.65, 0.55, 46], [10.85, 1.45, 52], [12.05, 2.35, 58]]) for (let i = 0; i < n; i++) { if (Math.random() < 0.1) continue; const a = ((i + Math.random() * 0.35) / n) * Math.PI * 2; this.seats.push({ x: Math.sin(a) * r, y, z: Math.cos(a) * r, a: a + Math.PI, s: 0.85 + Math.random() * 0.35, k: Math.random() * 7 }) }
    const part = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => { const q = geo.translate(x, y, z); return q.index ? q.toNonIndexed() : q }
    const fan = mergeGeometries([part(new THREE.BoxGeometry(0.44, 0.46, 0.26), 0, 0.5, 0), part(new THREE.BoxGeometry(0.3, 0.28, 0.28), 0, 0.93, 0.02), part(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 5), 0.1, 1.15, 0), part(new THREE.CapsuleGeometry(0.065, 0.4, 3, 6), -0.27, 0.55, 0.05), part(new THREE.CapsuleGeometry(0.065, 0.4, 3, 6), 0.27, 0.55, 0.05)])!
    this.crowd = new THREE.InstancedMesh(fan, new THREE.MeshStandardMaterial({ metalness: 0.5, roughness: 0.45 }), this.seats.length); this.eyes = new THREE.InstancedMesh(mergeGeometries([part(new THREE.BoxGeometry(0.07, 0.05, 0.02), -0.07, 0.95, 0.17), part(new THREE.BoxGeometry(0.07, 0.05, 0.02), 0.07, 0.95, 0.17)])!, new THREE.MeshBasicMaterial(), this.seats.length)
    const body = ['#5a636b', '#6b4a2a', '#3f5a6b', '#6b2f2a', '#4d6040', '#54466b'], eye = ['#35e0ff', '#ff7a2a', '#fff04a', '#ff3b6b', '#7dff5a'], c = new THREE.Color(); this.seats.forEach((_, i) => { this.crowd.setColorAt(i, c.set(body[i % 6])); this.eyes.setColorAt(i, c.set(eye[(i * 7) % 5]).multiplyScalar(1.8)) }); this.crowd.frustumCulled = this.eyes.frustumCulled = false; g.add(this.crowd, this.eyes)
    // Four big screens.
    this.board = document.createElement('canvas'); this.board.width = 512; this.board.height = 192; this.boardTex = new THREE.CanvasTexture(this.board); this.boardTex.colorSpace = THREE.SRGBColorSpace
    const led = new THREE.ShaderMaterial({ uniforms: { t: { value: this.boardTex }, time: u.time }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float time; void main() { vec2 g = u * vec2(128., 48.), c = (floor(g) + .5) / vec2(128., 48.), f = fract(g) - .5; vec3 k = texture2D(t, c).rgb; float d = smoothstep(.5, .3, length(f)); gl_FragColor = vec4(k * (.35 + .9 * d) * (1.5 + .25 * sin(u.y * 9. - time * 5.)), 1.); }' })
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.5, w = new THREE.Group(); w.position.set(Math.sin(a) * 13.2, 4.75, Math.cos(a) * 13.2); w.rotation.set(0.14, a + Math.PI, 0, 'YXZ'); w.add(new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.6, 0.25), dark)); const l = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.32), led); l.position.z = 0.14; w.add(l); g.add(w) }
    void document.fonts?.load('90px "Dela Gothic One"').then(() => this.say('DUMB WEAPONS'), () => 0); this.say('DUMB WEAPONS')
    // A steel ring hangs over the platform and carries the lights.
    this.lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 3.2, 2.9) }); const truss = new THREE.Group(); truss.position.y = 7.4; for (const [r, y] of [[4.3, 0], [4.9, 0], [4.6, 0.5]]) truss.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.045, 6, 72).rotateX(Math.PI / 2).translate(0, y, 0), steel))
    const strut = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 5), steel, 96); for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2, o = i % 2 ? 1 : -1; m.compose(new THREE.Vector3(Math.sin(a) * (4.6 + o * 0.15), 0.25, Math.cos(a) * (4.6 + o * 0.15)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-o * 0.54, 0, 0.35 * o))), new THREE.Vector3(1, 1, 1)); strut.setMatrixAt(i, m) } truss.add(strut)
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.3, k = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 6, 5), steel); k.position.set(Math.sin(a) * 4.6, 3.4, Math.cos(a) * 4.6); truss.add(k) }
    const shaft = (col: string, k: number) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(col).multiplyScalar(k) }, on: u.on, time: u.time }, vertexShader: 'varying vec3 n, v; varying vec2 q; void main() { q = uv; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec3 n, v; varying vec2 q; uniform vec3 c; uniform float on; void main() { float f = pow(abs(dot(normalize(n), normalize(v))), 2.2); gl_FragColor = vec4(c * f * q.y * q.y * on, 1.); }' })
    const cone = new THREE.CylinderGeometry(0.17, 1.15, 8.5, 28, 1, true).translate(0, -4.25, 0), can = new THREE.CylinderGeometry(0.15, 0.2, 0.42, 14).translate(0, 0.1, 0), lens = new THREE.CircleGeometry(0.17, 18).rotateX(Math.PI / 2).translate(0, -0.12, 0), warm = shaft('#ffe2b8', 0.15), cool = shaft('#59c8ff', 0.17), hot = shaft('#ff5a2a', 0.15)
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, o = new THREE.Group(); o.position.set(Math.sin(a) * 4.6, -0.15, Math.cos(a) * 4.6); o.rotation.order = 'YXZ'; o.rotation.y = a; o.add(new THREE.Mesh(can, dark), new THREE.Mesh(lens, this.lampMat), new THREE.Mesh(cone, [warm, cool, hot][i % 3])); this.beams.push(o); truss.add(o) } g.add(truss)
    this.spot = new THREE.SpotLight('#fff0dc', 190, 26, 0.72, 0.6, 1.75); this.spot.position.set(1.4, 10.6, 1.1); this.spot.target.position.set(0, 0, 0); this.spot.castShadow = true; this.spot.shadow.mapSize.set(2048, 2048); this.spot.shadow.camera.near = 3; this.spot.shadow.camera.far = 16; this.spot.shadow.bias = -0.0006; this.spot.shadow.normalBias = 0.02; this.spot.shadow.radius = 3; g.add(this.spot, this.spot.target)
    const blue = new THREE.DirectionalLight('#5fb4ff', 1.25), red = new THREE.DirectionalLight('#ff8450', 0.8); blue.position.set(-6, 4.5, -7); red.position.set(7, 3, 4); g.add(blue, red, new THREE.HemisphereLight('#a9c8dc', '#5a4a48', 0.55))
    { const l = new THREE.PointLight('#ff5a1e', 9, 4.8, 1.6); l.position.set(0, -1.1, 6.9); this.glow.push(l); g.add(l) }
    const n = 260, d = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const a = Math.random() * 7, r = RADIUS + 0.15 + Math.random() * 2.4; d.set([Math.cos(a) * r, Math.random(), Math.sin(a) * r, Math.random()], i * 4) }
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); eg.setAttribute('d', new THREE.BufferAttribute(d, 4))
    this.embers = new THREE.Points(eg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: u.time, busy: u.busy }, vertexShader: 'attribute vec4 d; uniform float time, busy; varying float k; void main() { float t = fract(d.y + time * (.05 + d.w * .09)); vec3 p = vec3(d.x, -2.4 + t * 6.5, d.z); p.x += sin(time * .9 + d.w * 40.) * .35 * t; p.z += cos(time * .7 + d.w * 60.) * .35 * t; k = (1. - t) * smoothstep(0., .08, t) * (.6 + busy); vec4 e = modelViewMatrix * vec4(p, 1.); gl_PointSize = (14. + d.w * 22.) / -e.z; gl_Position = projectionMatrix * e; }', fragmentShader: 'varying float k; void main() { float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(3.2, 1.0, .22) * k * smoothstep(.5, .1, r), 1.); }' })); this.embers.frustumCulled = false; g.add(this.embers); this.update(0, 0)
  }
  /** Paints the surfaces. Once, before the first frame. */
  paint(r: THREE.WebGLRenderer) {
    const big = Math.min(2048, r.capabilities.maxTextureSize), scene = new THREE.Scene(), cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad)
    const floor = `vec3 vW = vec3((u.x - .5) * ${(SPAN * 1.01).toFixed(4)}, 0., (u.y - .5) * ${(SPAN * 1.01).toFixed(4)});` + PLATE
    const jobs = [['platA', bake(big, big, floor + 'gl_FragColor = vec4(sqrt(c), ro);')], ['platB', bake(big, big, floor + 'gl_FragColor = vec4(me, line, pid, hot);')], ['wallA', bake(big * 2 > r.capabilities.maxTextureSize ? big : big * 2, 512, 'float a = (u.x - .5) * 24.; vec3 vW = vec3(0., u.y * 3.75 - 2.65, 0.);' + PANEL + 'gl_FragColor = vec4(sqrt(c), ro);')]] as const
    for (const [k, { w, h, m }] of jobs) { const t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 }); if (k === 'wallA') t.texture.wrapS = THREE.RepeatWrapping; m.blending = THREE.NoBlending; quad.material = m; r.setRenderTarget(t); r.render(scene, cam); this.u[k].value = t.texture; this.baked.push(t); m.dispose() }
    r.setRenderTarget(null); quad.geometry.dispose()
  }
  /** The fire lights up whoever is closest to the edge. */
  near(x: number, z: number, k: number) { const r = Math.hypot(x, z), p = this.glow[0].position; if (r > 1) { p.x += ((x / r) * 6.9 - p.x) * k; p.z += ((z / r) * 6.9 - p.z) * k } }
  /** Puts words on the big screens. */
  say(s: string) {
    if (s === this.said && s !== 'DUMB WEAPONS') return; this.said = s; const c = this.board.getContext('2d')!; c.fillStyle = '#050a12'; c.fillRect(0, 0, 512, 192); const l = s.length > 13 && s.includes(' ') ? [s.slice(0, s.lastIndexOf(' ', Math.ceil(s.length * 0.62))), s.slice(s.lastIndexOf(' ', Math.ceil(s.length * 0.62)) + 1)] : s.split(' ').length === 2 ? s.split(' ') : [s]
    c.textAlign = 'center'; c.textBaseline = 'middle'; let z = l.length > 1 ? 84 : 120; do c.font = `${z}px "Dela Gothic One", Impact, sans-serif`; while (Math.max(...l.map((x) => c.measureText(x).width)) > 480 && (z -= 4) > 20); l.forEach((x, i) => { c.fillStyle = i ? '#ff7a2a' : '#7fe4ff'; c.fillText(x, 256, 96 + (i - (l.length - 1) / 2) * z * 1.02) }); this.boardTex.needsUpdate = true
  }
  update(dt: number, t: number) {
    this.busy = Math.max(0, this.busy - dt * 0.8); this.spin += dt * (2.4 + this.busy * 14); this.u.time.value = t % 1000; this.u.busy.value = this.busy; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), n = this.rollers.count, one = new THREE.Vector3(1, 1, 1)
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; q.setFromEuler(new THREE.Euler(0, a, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, this.spin * (i % 2 ? 1 : -1) + i, 0))); const r = (WALL + RADIUS) / 2; m.compose(new THREE.Vector3(Math.sin(a) * r, -1.75, Math.cos(a) * r), q, one); this.rollers.setMatrixAt(i, m) }
    this.rollers.instanceMatrix.needsUpdate = true; for (const [i, l] of this.glow.entries()) l.intensity = 9 + Math.sin(t * 5 + i * 2) * 1.2 + this.busy * 18
    const joy = Math.min(1, this.cheer) + this.busy * 0.6, p = new THREE.Vector3(), e = new THREE.Euler(), s = new THREE.Vector3(); this.seats.forEach((o, i) => { p.set(o.x, o.y + Math.abs(Math.sin(t * (3 + joy * 5) + o.k)) * (0.025 + joy * 0.24), o.z); q.setFromEuler(e.set(0, o.a + Math.sin(t * 0.8 + o.k) * 0.2, Math.sin(t * 2 + o.k) * 0.05)); m.compose(p, q, s.setScalar(o.s)); this.crowd.setMatrixAt(i, m); this.eyes.setMatrixAt(i, m) }); this.crowd.instanceMatrix.needsUpdate = this.eyes.instanceMatrix.needsUpdate = true
    this.cheer = Math.max(0, this.cheer - dt * 0.5); this.beams.forEach((o, i) => { o.rotation.x = -0.18 + Math.sin(t * 0.55 + i * 1.7) * 0.34 - joy * 0.15; o.rotation.z = Math.sin(t * 0.43 + i * 2.6) * 0.3 })
  }
  /** Draws the arena upside down for the shine on the floor. k is how sharp, 0 is off. */
  mirror(r: THREE.WebGLRenderer, s: THREE.Scene, c: THREE.PerspectiveCamera, w: number, h: number, k: number) {
    this.u.mirK.value = k > 0 ? 1 : 0; if (!k || (this.odd = !this.odd)) return
    const W = Math.max(16, Math.round(w * k)), H = Math.max(16, Math.round(h * k)); if (this.mirRt.width !== W || this.mirRt.height !== H) this.mirRt.setSize(W, H)
    c.updateMatrixWorld(); const v = this.mirCam, at = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld), q = c.getWorldQuaternion(new THREE.Quaternion()), look = new THREE.Vector3(0, 0, -1).applyQuaternion(q).add(at), up = new THREE.Vector3(0, 1, 0).applyQuaternion(q)
    v.position.set(at.x, -at.y, at.z); v.up.set(up.x, -up.y, up.z); v.lookAt(look.x, -look.y, look.z); v.near = c.near; v.far = c.far; v.updateMatrixWorld(); v.projectionMatrix.copy(c.projectionMatrix)
    this.u.mirM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse)
    // Cut away everything below the floor.
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.0).applyMatrix4(v.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = v.projectionMatrix.elements, g = new THREE.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(g)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w
    const auto = r.shadowMap.autoUpdate, clear = r.getRenderTarget(); this.plate.visible = this.embers.visible = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.mirRt); r.render(s, v); r.setRenderTarget(clear); r.shadowMap.autoUpdate = auto; this.plate.visible = this.embers.visible = true
  }
  private lamps: { l: THREE.Light; k: number }[] | null = null
  /** Turns the house lights down. The fire in the pit stays on. */
  power(k: number) { if (!this.lamps) { this.lamps = []; this.group.traverse((o) => { if (o instanceof THREE.Light && !(o instanceof THREE.PointLight)) this.lamps!.push({ l: o, k: o.intensity }) }) } for (const o of this.lamps) o.l.intensity = o.k * k; this.lampMat.color.setRGB(3.4 * k, 3.2 * k, 2.9 * k); this.u.on.value = k > 0.5 ? 1 : 0.08 }
}
/** Soft boxes to reflect, so metal and wet blood shine. */
export function reflections(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), box = (c: string, k: number, x: number, y: number, z: number, w: number, h: number, d: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m) }
  const room = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: '#141a20', side: THREE.BackSide })); s.add(room)
  box('#fff2dd', 9, 0, 5.6, 0, 4.5, 0.2, 4.5); box('#59c8ff', 4.5, -9.6, 1.6, -3, 0.2, 2.4, 8); box('#59c8ff', 3, -3, 1.6, -9.6, 8, 2.4, 0.2); box('#ff8a4a', 4, 9.6, 0.6, 3, 0.2, 2, 8); box('#ffd9a8', 2.4, 2, 1.6, 9.6, 8, 2, 0.2); box('#ff5a1e', 0.9, 0, -5.8, 0, 16, 0.2, 16)
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.03).texture; p.dispose(); return t
}
