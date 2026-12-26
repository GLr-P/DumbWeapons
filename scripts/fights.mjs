// How fights go, without drawing: node scripts/fights.mjs [fights] [players] [twist,twist or each]. Length, who wins by weapon, how people die, and speed.
import { Fight, ready, DT } from '../shared/sim.ts'
import { PRESETS } from '../shared/presets.ts'
import { clean } from '../shared/weapon.ts'
await ready()
const TW = process.argv[4] ?? ''
if (TW === 'each') { const { TWISTS } = await import('../shared/twists.ts'), w = PRESETS.map((p) => clean(p, p.name)), W0 = w.length; for (const t of TWISTS) { const l = [], how = {}; for (let n = 0; n < 7; n++) { const f = new Fight([w[n % W0], w[(n * 3 + 5) % W0]], n * 31 + 7, [t.id]); while (!f.over && f.t < 100) { f.step(); for (const e of f.ev) if (e.k === 'die') how[e.how] = (how[e.how] ?? 0) + 1; f.ev.length = 0 } l.push(f.t); f.free() } l.sort((a, b) => a - b); console.log(t.id.padEnd(9), l.map((x) => x.toFixed(0)).join(' ').padEnd(24), JSON.stringify(how)) } process.exit() }
// Every attack against the same opponents, all else equal: node scripts/fights.mjs moves [part, like 0/3]
if (process.argv[2] === 'moves') { const { ATTACKS, TEMPERS } = await import('../shared/weapon.ts'), [part, of] = (process.argv[3] ?? '0/1').split('/').map(Number), mk = (moves, temper = 'showoff') => clean({ weapon: { base: 'mace', moves, temper, weight: 5, sharp: 4, ammo: 'brick', ammo_size: 0.2 }, idea: 5 }, 'x'), foes = [['slash', 'chop', 'stab'], ['shoot', 'burst', 'slash'], ['stab', 'uppercut', 'spin']].map((m) => mk(m)); for (const [i, m] of [...ATTACKS, ...TEMPERS].entries()) { if (i % of !== part) continue; let w = 0, t = 0; const n = 12; for (let k = 0; k < n; k++) { const me = TEMPERS.includes(m) ? mk(['slash', 'chop', 'stab'], m) : mk([m]), f = new Fight(k % 2 ? [me, foes[k % 3]] : [foes[k % 3], me], k * 97 + 5); while (!f.over && f.t < 95) { f.step(); f.ev.length = 0 } if (f.winner === (k % 2 ? 0 : 1)) w++; t += f.t; f.free() } console.log(m.padEnd(9), `${Math.round((w / n) * 100)}% wins, ${(t / n).toFixed(1)} s`) } process.exit() }
const N = +(process.argv[2] ?? 60), P = +(process.argv[3] ?? 2), W = PRESETS.map((p) => clean(p, p.name)), wins = {}, plays = {}, how = {}, times = [], first = [], end = Date.now() + 50_000; let cuts = 0, hits = 0, n = 0, steps = 0, bad = 0, ground = 0, seen = 0
const t0 = performance.now()
for (; n < N && Date.now() < end; n++) {
  const ids = Array.from({ length: P }, (_, k) => (n * (k * 2 + 1) + k * 5 + Math.floor(n / W.length) * k) % W.length), f = new Fight(ids.map((i) => W[i]), n * 7919 + 3, TW.split(',').filter(Boolean)); let h1 = 0
  while (!f.over && f.t < 100) { f.step(); steps++; for (const e of f.ev) { if (e.k === 'hit') { hits++; h1 ||= f.t } if (e.k === 'cut') cuts++; if (e.k === 'die') how[e.how] = (how[e.how] ?? 0) + 1 } f.ev.length = 0; if (steps % 30 === 0) for (const g of f.f) if (!g.dead) { seen++; const y = f.pos(g, 2)[1]; if (y < 1.1) ground++; if (!Number.isFinite(y) || y > 9) bad++ } }
  times.push(f.t); first.push(h1); ids.forEach((i, k) => { plays[i] = (plays[i] ?? 0) + 1; if (k === f.winner) wins[i] = (wins[i] ?? 0) + 1 }); f.free()
}
times.sort((a, b) => a - b); const ms = performance.now() - t0
console.log(`${n} fights, ${P} players. Length: shortest ${times[0].toFixed(1)}, middle ${times[n >> 1].toFixed(1)}, longest ${times[n - 1].toFixed(1)} s. First hit ${(first.reduce((a, b) => a + b, 0) / n).toFixed(1)} s`)
console.log(`per fight: ${(hits / n).toFixed(1)} hits, ${(cuts / n).toFixed(1)} cuts. On the ground ${((ground / seen) * 100).toFixed(0)}%. Broken positions ${bad}. ${(ms / (steps * DT) / 10).toFixed(1)}% of one core`)
console.log(how); console.log(W.map((w, i) => `${w.name}: ${wins[i] ?? 0}/${plays[i] ?? 0}`).join(' | '))
