// Turns a picture on a plain background into a solid, rounded object and shows it from several sides:
// node scripts/lab/puff.mjs shots/pics/bees.webp shots/puff.jpg
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { chromium } from 'playwright-core'
const [src, out] = process.argv.slice(2), S = 768, N = 256
const t0 = performance.now()
const { data } = await sharp(src).resize(S, S).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
// background: every near-white area that is big enough
const seen = new Uint8Array(S * S), white = i => Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) > 236
for (let s = 0; s < S * S; s++) if (!seen[s] && white(s)) {
  const q = [s]; seen[s] = 1
  for (let k = 0; k < q.length; k++) { const p = q[k], x = p % S
    for (const n of [x ? p - 1 : -1, x < S - 1 ? p + 1 : -1, p - S, p + S]) if (n >= 0 && n < S * S && !seen[n] && white(n)) { seen[n] = 1; q.push(n) } }
  if (q.length > 250) for (const p of q) data[p * 4 + 3] = 0
}
// drop crumbs that touch nothing
{ const m = new Uint8Array(S * S); let best = 0; const groups = []
  for (let s = 0; s < S * S; s++) if (!m[s] && data[s * 4 + 3]) { const q = [s]; m[s] = 1
    for (let k = 0; k < q.length; k++) { const p = q[k], x = p % S; for (const n of [x ? p - 1 : -1, x < S - 1 ? p + 1 : -1, p - S, p + S]) if (n >= 0 && n < S * S && !m[n] && data[n * 4 + 3]) { m[n] = 1; q.push(n) } }
    groups.push(q); best = Math.max(best, q.length) }
  for (const q of groups) if (q.length < best * .004) for (const p of q) data[p * 4 + 3] = 0 }
// peel off the pale rim, then let the inside colors run outward so no background is left at the edge
const near = p => [p - 1, p + 1, p - S, p + S].filter(n => n >= 0 && n < S * S)
const on = p => data[p * 4 + 3] > 0
for (let k = 0; k < 4; k++) { const off = []; for (let p = 0; p < S * S; p++) if (on(p) && near(p).some(n => !on(n))) off.push(p); for (const p of off) data[p * 4 + 3] = 0 }
const solid = Buffer.from(data.filter((_, i) => i % 4 === 3))
for (let k = 0; k < 14; k++) { const add = []; for (let p = 0; p < S * S; p++) if (!on(p)) { const n = near(p).filter(on); if (n.length) add.push([p, [0, 1, 2].map(c => n.reduce((t, i) => t + data[i * 4 + c], 0) / n.length)]) }
  for (const [p, c] of add) { data.set(c, p * 4); data[p * 4 + 3] = 255 } }
const alpha = await sharp(solid, { raw: { width: S, height: S, channels: 1 } }).blur(1).resize(N, N).extractChannel(0).raw().toBuffer()
// round it like a balloon: a pipe comes out as a pipe, a plate as a cushion
let u = new Float32Array(N * N)
for (let k = 0; k < 1500; k++) for (let c = 0; c < 2; c++) for (let y = 1; y < N - 1; y++) for (let x = 1 + (y + c) % 2; x < N - 1; x += 2) { const i = y * N + x; if (alpha[i] > 127) { const v = (u[i - 1] + u[i + 1] + u[i - N] + u[i + N] + 2) / 4; u[i] += 1.9 * (v - u[i]) } }
const h = Array.from(u, v => +Math.min(Math.sqrt(Math.max(v, 0)), 34).toFixed(2))
console.log('shape made in', Math.round(performance.now() - t0), 'ms')
const png = await sharp(data, { raw: { width: S, height: S, channels: 4 } }).png().toBuffer()
const page = `<body style="margin:0"><script type="importmap">{"imports":{"three":"/three.module.js"}}</script><script type="module">
import * as T from 'three'
const N=${N},h=${JSON.stringify(h)},r=new T.WebGLRenderer({antialias:true});r.setSize(1600,440);r.shadowMap.enabled=true;document.body.append(r.domElement)
const s=new T.Scene();s.background=new T.Color('#39424e');s.add(new T.HemisphereLight('#fff','#667',2.2));const l=new T.DirectionalLight('#fff',3);l.position.set(2,4,5);s.add(l);const b=new T.DirectionalLight('#8cf',2);b.position.set(-4,2,-4);s.add(b)
const map=await new T.TextureLoader().loadAsync('/t.png');map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
const g=side=>{const p=[],uv=[],ix=[];for(let y=0;y<N;y++)for(let x=0;x<N;x++){p.push((x-N/2)/N*2,(N/2-y)/N*2,side*h[y*N+x]/N*2);uv.push((x+.5)/N,1-(y+.5)/N)}
for(let y=0;y<N-1;y++)for(let x=0;x<N-1;x++){const a=y*N+x,q=[a,a+1,a+N,a+N+1];if(q.some(i=>h[i]>0))side>0?ix.push(a,a+N,a+1,a+1,a+N,a+N+1):ix.push(a,a+1,a+N,a+1,a+N+1,a+N)}
const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(p,3));o.setAttribute('uv',new T.Float32BufferAttribute(uv,2));o.setIndex(ix);o.computeVertexNormals();return o}
const m=new T.MeshStandardMaterial({map,alphaTest:.5,roughness:.45,metalness:.1}),f=g(1),k=g(-1);console.log('triangles',(f.index.count+k.index.count)/3)
;[0,40,75,140,200].forEach((d,i)=>{const o=new T.Group();o.add(new T.Mesh(f,m),new T.Mesh(k,m));o.rotation.y=d*Math.PI/180;o.position.x=(i-2)*2;s.add(o)})
const c=new T.OrthographicCamera(-5,5,1.375,-1.375,.1,50);c.position.set(0,2,10);c.lookAt(0,0,0);r.render(s,c);document.title='ok'
</script>`
const srv = createServer((q, a) => { const p = q.url; if (p === '/') { a.setHeader('Content-Type', 'text/html'); a.end(page) } else if (p === '/t.png') a.end(png); else { a.setHeader('Content-Type', 'text/javascript'); try { a.end(readFileSync('node_modules/three/build/' + p.slice(1).replace(/[^\w.]/g, ''))) } catch { a.statusCode = 404; a.end() } } }).listen(4311)
const br = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu'] })
const pg = await br.newPage({ viewport: { width: 1600, height: 440 } }); pg.on('console', m => console.log(m.text())); pg.on('pageerror', e => console.log(String(e)))
await pg.goto('http://localhost:4311/'); await pg.waitForFunction(() => document.title === 'ok', null, { timeout: 20000 })
await pg.screenshot({ path: out, type: 'jpeg', quality: 90 }); await br.close(); srv.close()
