// The one material everything solid uses: a base look (metal, wood, fur...) plus blood, burns and frost that can be added while it moves.
import * as THREE from 'three'
import type { Mat } from '../../shared/weapon.ts'
export const NOISE = `
float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
`
const WOUNDS = 7
export interface Stuff extends THREE.MeshStandardMaterial { u: { wounds: { value: THREE.Vector4[] }; gore: { value: number }; char: { value: number }; frost: { value: number }; flash: { value: number }; bend: { value: THREE.Vector3 } }; next: number }
const KIND: Record<Mat | 'paint', number> = { metal: 0, wood: 1, plastic: 2, rubber: 3, glass: 4, stone: 5, flesh: 6, glow: 7, fur: 8, gold: 9, paint: 10 }
const LOOK: Record<Mat | 'paint', [number, number]> = { metal: [0.92, 0.3], wood: [0, 0.62], plastic: [0, 0.28], rubber: [0, 0.75], glass: [0.1, 0.04], stone: [0, 0.9], flesh: [0, 0.38], glow: [0, 0.5], fur: [0, 0.95], gold: [1, 0.2], paint: [0.35, 0.24] }
/** With mixed, every corner brings its own color. */
export function stuff(color: string, mat: Mat | 'paint', mixed = false, skin = 0): Stuff {
  const m = new THREE.MeshStandardMaterial({ color, metalness: LOOK[mat][0], roughness: LOOK[mat][1], vertexColors: mixed }) as Stuff
  if (mat === 'glow') { m.emissive.set(color); m.emissiveIntensity = 2.6; if (mixed) m.emissive.set('#ffffff') }
  if (mat === 'glass') { m.transparent = true; m.opacity = 0.72 }
  m.next = 0
  m.u = { wounds: { value: Array.from({ length: WOUNDS }, () => new THREE.Vector4(0, 0, 0, 0)) }, gore: { value: 0 }, char: { value: 0 }, frost: { value: 0 }, flash: { value: 0 }, bend: { value: new THREE.Vector3() } }
  const kind = { value: KIND[mat] }, base = new THREE.Color(color), light = base.r * 0.3 + base.g * 0.6 + base.b * 0.1 > 0.28, pattern = { value: skin }, second = { value: light ? new THREE.Color('#17191d') : new THREE.Color('#efe9da') }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.u, { kind, pattern, second })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform vec3 bend;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; if (bend.z > 0.) { float up = max(0., position.y - .12), k = up * up; transformed.xz += bend.xy * k; transformed.y -= dot(bend.xy, bend.xy) * k * up * .5; }')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; uniform vec4 wounds[${WOUNDS}]; uniform float gore, char, frost, flash; uniform int kind, pattern; uniform vec3 second; float wet, shiny;` + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float na = n3(vP * 9.), nb = n3(vP * 34. + 7.), rough2 = 0.; wet = 0.; shiny = 0.;
      if (kind == 10 && pattern > 0) {
        vec3 own = diffuseColor.rgb, g = vP * 13.;
        if (pattern == 1) own = mix(own, second, smoothstep(.46, .5, abs(fract((vP.x + vP.y * 1.3 + vP.z * .4) * 8.) - .5) * 2.) * .92);
        if (pattern == 2) own = mix(own, second, 1. - smoothstep(.27, .31, length(fract(g + .5) - .5)));
        if (pattern == 3) { float f = vP.y * 5.5 + .15 - n3(vec3(vP.x * 26., vP.y * 7., vP.z * 26.)) * 1.5; own = mix(own, vec3(.85, .1, .01), 1. - smoothstep(-.42, -.36, f)); own = mix(own, vec3(1., .42, .02), 1. - smoothstep(-.7, -.64, f)); own = mix(own, vec3(1., .85, .2), 1. - smoothstep(-.98, -.92, f)); }
        if (pattern == 4) { float a = n3(vP * 15. + 2.), b = n3(vP * 17. + 31.); own = mix(own, own * .38, smoothstep(.52, .54, a)); own = mix(own, own * .3 + vec3(.3, .28, .2), smoothstep(.6, .62, b)); }
        if (pattern == 5) { float r = smoothstep(.42, .56, n3(vP * 12.) * .7 + n3(vP * 40.) * .3); own = mix(own * .85, mix(vec3(.24, .07, .02), vec3(.46, .17, .05), nb), r); rough2 = r * .6; shiny = -r; }
        if (pattern == 6) { own = vec3(1., .62, .16); shiny = 1.; }
        if (pattern == 7) { vec3 c = floor(vP * 15. + .001); own = mix(own, second, step(.5, fract((c.x + c.y + c.z) * .5))); }
        diffuseColor.rgb = own;
      }
      if (kind == 1) { float g = n3(vec3(vP.x * 60., vP.y * 5., vP.z * 60.)); diffuseColor.rgb *= .66 + .5 * g; }
      else if (kind == 5) { diffuseColor.rgb *= .62 + .6 * nb * .6 + .25 * na; }
      else if (kind == 8) { float g = n3(vec3(vP.x * 130., vP.y * 26., vP.z * 130.)); diffuseColor.rgb *= .55 + .7 * g; }
      else if (kind == 6) { diffuseColor.rgb *= .8 + .35 * na; rough2 = nb * .25; }
      else if (kind == 0 || kind == 9) { rough2 = n3(vec3(vP.x * 70., vP.y * 9., vP.z * 70.)) * .22; diffuseColor.rgb *= .9 + .12 * na; }
      else if (kind == 10) { float sc = smoothstep(.71, .76, n3(vec3(vP.x * 13., vP.y * 90., vP.z * 13.) + 3.)) * smoothstep(.42, .6, na); diffuseColor.rgb *= .88 + .2 * na; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .44, .46), sc * .75); rough2 += nb * .1 + sc * .2; }
      else if (kind != 7) { rough2 = nb * .08; }
      float hole = 0.;
      float bl = smoothstep(.62, .5, 1. - gore * .62 + (na - .5) * .75 + (nb - .5) * .2) * step(.01, gore);
      for (int i = 0; i < ${WOUNDS}; i++) { vec4 w = wounds[i]; if (w.w <= 0.) continue; vec3 q = vP - w.xyz; if (q.y < 0.) q.y *= .42; float d = length(q) + (na - .5) * w.w * 1.1 + (nb - .5) * w.w * .5; bl = max(bl, 1. - smoothstep(w.w * .75, w.w * .92, d)); if (kind == 10) hole = max(hole, 1. - smoothstep(w.w * .22, w.w * .3, d)); }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.018, .014, .012) + nb * .03, clamp(char * 1.6 - na * .8, 0., 1.) * .95);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .82, .95) + nb * .2, clamp(frost * 1.5 - na * .6, 0., 1.) * .85);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .004, .008) * (.55 + .8 * na), bl); bl *= 1. - hole; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.025, .024, .026), hole); wet = bl; diffuseColor.a = max(diffuseColor.a, bl);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness + rough2, .13, wet);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(metalness + shiny * .62, 0., 1.) * (1. - wet);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance *= vColor.rgb;\n#endif\ntotalEmissiveRadiance *= 1. - wet * .75; totalEmissiveRadiance += vec3(1., .85, .8) * flash; totalEmissiveRadiance += vec3(1., .22, .02) * smoothstep(.55, .9, n3(vP * 22.)) * char * 1.2;')
  }
  m.customProgramCacheKey = () => 'stuff'
  return m
}
/** Leaves a bleeding patch at a point given in the piece's own space. */
export function wound(m: Stuff, p: THREE.Vector3, r: number) { m.u.wounds.value[m.next % WOUNDS].set(p.x, p.y, p.z, r); m.next++ }
