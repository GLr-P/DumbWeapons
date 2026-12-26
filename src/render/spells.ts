// What spells and beams look like: rune circles, black holes, pillars of light, shock waves. Only for show.
import * as THREE from 'three'
import { NOISE } from './stuff.ts'
type Kind = 'rune' | 'wave' | 'hole' | 'pillar'
const V = 'varying vec2 u; varying vec3 p; void main() { u = uv; p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }'
const BILL = 'varying vec2 u; varying vec3 p; void main() { u = uv; p = position; vec4 o = modelViewMatrix * vec4(0., 0., 0., 1.); o.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * o; }'
const HEAD = 'varying vec2 u; varying vec3 p; uniform vec3 c; uniform float t, k; ' + NOISE
const F: Record<Kind, string> = {
  // k runs 0 to 1 over its life.
  rune: `void main() { vec2 q = (u - .5) * 2.; float r = length(q), a = atan(q.y, q.x), w = .014, on = smoothstep(0., .18, k) * smoothstep(1., .8, k);
    float l = smoothstep(w, 0., abs(r - .95)) + smoothstep(w, 0., abs(r - .74)) + smoothstep(w, 0., abs(r - .36));
    float b = a + t * .9, s = b * 14. / 6.28318, id = floor(s), f = fract(s) - .5; float m = step(.77, r) * step(r, .92) * step(abs(f), .3); float g = step(.45, h3(vec3(id, floor((r - .77) * 34.), floor(f * 8.)))); l += m * g;
    float d = 9.; for (int i = 0; i < 6; i++) { float x = float(i) * 1.0472 - t * .6; vec2 n = vec2(cos(x), sin(x)); d = min(d, abs(dot(q, n) - .37)); } l += smoothstep(w, 0., d) * step(r, .74) * step(.36, r) * .8; l += exp(-r * 4.) * .5 + smoothstep(1., .2, r) * .08; gl_FragColor = vec4(c * l * on * 2.6, 0.); }`,
  wave: 'void main() { vec2 q = (u - .5) * 2.; float r = length(q), e = .15 + .85 * (1. - pow(1. - k, 2.2)), n = n3(vec3(q * 9., t * 3.)); float l = smoothstep(.2, 0., e - r) * step(r, e) * (.5 + n) + smoothstep(.02, 0., abs(r - e)); gl_FragColor = vec4(c * l * pow(1. - k, 1.3) * 3.4, 0.); }',
  hole: `void main() { vec2 q = (u - .5) * 2.; float r = length(q), a = atan(q.y, q.x), s = smoothstep(0., .2, k) * (1. - smoothstep(.9, 1., k)); r /= max(.01, s); float d = r + .05 * sin(a * 3. + t * 4.); float sw = n3(vec3(cos(a + 3. / (r + .2) + t * 5.) * 3., sin(a + 3. / (r + .2) + t * 5.) * 3., r * 6. - t * 3.));
    float ring = exp(-abs(d - .36) * 26.) * 2.6 + smoothstep(1., .36, r) * step(.36, r) * sw * 1.1; float hole = smoothstep(.36, .33, r); if (r > 1.) discard; gl_FragColor = vec4(c * ring * (1. - hole) * 1.7, max(hole, smoothstep(1., .3, r) * .5) * s); }`,
  pillar: 'void main() { float x = abs(u.x - .5) * 2., n = n3(vec3(u.x * 9., u.y * 30. - t * 34., t * 2.)); float w = 1. - k, l = smoothstep(w, w * .25, x + n * .2 * w); gl_FragColor = vec4((c * 2.6 + vec3(2.6) * smoothstep(w * .55, 0., x)) * l * w, 0.); }',
}
const blend = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const
const quad = new THREE.PlaneGeometry(1, 1), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), tube = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true)
export class Magic {
  group = new THREE.Group(); private l: { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; dur: number }[] = []
  private add(kind: Kind, x: number, y: number, z: number, w: number, h: number, c: string, dur: number) { const m = new THREE.Mesh(kind === 'rune' || kind === 'wave' ? flat : quad, new THREE.ShaderMaterial({ ...blend, uniforms: { c: { value: new THREE.Color(c) }, t: { value: 0 }, k: { value: 0 } }, vertexShader: kind === 'hole' || kind === 'pillar' ? BILL : V, fragmentShader: HEAD + F[kind] })); m.position.set(x, y, z); m.scale.set(w, h, kind === 'rune' || kind === 'wave' ? w : 1); m.renderOrder = 4; m.frustumCulled = false; this.group.add(m); this.l.push({ m, t: 0, dur }) }
  rune(x: number, z: number, size: number, c: string, dur: number) { this.add('rune', x, 0.03, z, size, 1, c, dur) }
  wave(x: number, z: number, size: number, c: string) { this.add('wave', x, 0.06, z, size, 1, c, 0.55) }
  hole(x: number, y: number, z: number, c: string, dur: number) { this.add('hole', x, y, z, 2.6, 2.6, c, dur) }
  pillar(x: number, z: number, c: string) { this.add('pillar', x, 4, z, 1.7, 8, c, 0.5) }
  update(dt: number) { this.l = this.l.filter((o) => { o.t += dt; if (o.t >= o.dur) { this.group.remove(o.m); o.m.material.dispose(); return false } o.m.material.uniforms.t.value = o.t; o.m.material.uniforms.k.value = o.t / o.dur; return true }) }
  clear() { this.update(1e9) }
}
const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3()
/** The ray of a beam weapon: a white core in a flickering colored sleeve. */
export class Beam {
  mesh = new THREE.Mesh(tube, new THREE.ShaderMaterial({ ...blend, uniforms: { c: { value: new THREE.Color() }, t: { value: 0 } }, vertexShader: 'varying float f; varying float y; void main() { vec4 w = modelViewMatrix * vec4(position, 1.); f = abs(dot(normalize(normalMatrix * normal), normalize(-w.xyz))); y = position.y; gl_Position = projectionMatrix * w; }', fragmentShader: 'varying float f, y; uniform vec3 c; uniform float t; void main() { float k = .8 + .2 * sin(y * 60. - t * 90.); gl_FragColor = vec4(c * pow(f, 1.6) * 3.2 * k + vec3(3.5) * smoothstep(.8, .97, f), 0.); }' }))
  constructor(c: string) { this.mesh.material.uniforms.c.value.set(c); this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 4 }
  set(o: { a: number[]; b: number[] } | null, t: number) { const m = this.mesh; m.visible = !!o; if (!o) return; d.set(o.b[0] - o.a[0], o.b[1] - o.a[1], o.b[2] - o.a[2]); const l = d.length() || 1, r = 0.055 + Math.random() * 0.018; m.position.set((o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2, (o.a[2] + o.b[2]) / 2); m.quaternion.setFromUnitVectors(up, d.divideScalar(l)); m.scale.set(r, l, r); m.material.uniforms.t.value = t }
  dispose() { this.mesh.material.dispose() }
}
