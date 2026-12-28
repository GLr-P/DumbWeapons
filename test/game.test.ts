import { beforeAll, expect, test } from 'vitest'
import { Fight, ready } from '../shared/sim.ts'
import { PRESETS } from '../shared/presets.ts'
import { ATTACKS, clean, FAR, TEMPERS } from '../shared/weapon.ts'
import { ANIMALS, BASES, THINGS } from '../shared/kit.ts'
import { Game } from '../server/game.ts'
import { create, forge } from '../server/ai.ts'
import { wordy } from '../server/words.ts'
import { TWISTS, deal, twist } from '../shared/twists.ts'
import { PLACES } from '../shared/places.ts'
import { count, KEYS, tidyLook } from '../shared/look.ts'
import type { State, ToClient } from '../shared/net.ts'
beforeAll(ready)
const W = PRESETS.map((p) => clean(p, p.name))
const run = (ids: number[], seed: number) => { const f = new Fight(ids.map((i) => W[i]), seed); while (!f.over && f.t < 100) { f.step(); f.ev.length = 0 } const r = { w: f.winner, t: f.t, p: f.f.flatMap((g) => g.b.map((b) => b.translation().x)) }; f.free(); return r }
test('the same fight always ends the same', () => { for (const [ids, s] of [[[0, 10], 5], [[1, 8, 4, 7], 9]] as [number[], number][]) { const a = run(ids, s), b = run(ids, s); expect(b).toEqual(a); expect(a.t).toBeLessThan(90) } }, 200_000)
test('a flat pizza gets a handle and stays big', () => { const w = clean({ parts: [{ shape: 'cyl', size: [0.7, 0.04, 0.7], at: [0, 0.5, 0] }, { shape: 'ball', size: [0.1, 0.1, 0.1], at: [0.2, 0.55, 0] }] }, 'pizza'); expect(w.parts.length).toBe(3); expect(w.reach).toBeGreaterThan(0.6); expect(w.parts[1].size[0]).toBeGreaterThan(0.4) })
test('anything the AI says becomes a usable weapon', () => {
  for (const raw of [null, 'x', {}, { parts: 'no' }, { parts: [null, 5, { shape: 'dragon', size: [NaN, -4, 1e9], at: ['a'], color: 'red' }] }, { name: '<b>'.repeat(50), parts: Array.from({ length: 60 }, () => ({ shape: 'box', size: [9, 9, 9], at: [99, 99, 99] })), style: 'shoot' }]) {
    const w = clean(raw, 'stick'); expect(w.parts.length).toBeGreaterThan(0); expect(w.parts.length).toBeLessThanOrEqual(16); for (const n of [w.mass, w.dmg, w.time, w.reach, ...w.parts.flatMap((p) => [...p.size, ...p.at, ...p.q])]) expect(Number.isFinite(n)).toBe(true); expect(w.reach).toBeGreaterThan(0.3); expect(w.reach).toBeLessThan(2); expect(w.name).not.toContain('<')
    const f = new Fight([w, W[0]], 1); for (let i = 0; i < 240; i++) f.step(); expect(Number.isFinite(f.pos(f.f[0], 0)[1])).toBe(true); f.free()
  }
})
test('a full loadout works even when the AI is sloppy', () => {
  const w = clean({ name: 'Deli', style: 'shoot', parts: [['sphere', [0.2, 0.2, 0.2], [0, 0.5, 0], '#8b4513', 'flesh'], ['cylinder', [0.1, 0.6, 0.1], [0, 0.2, 0], [0, 0, 0], 'golden brown', 'wood']], off: { kind: 'shield', parts: [['cyl', [0.6, 0.05, 0.6], [0, 0, 0], [0, 0, 0], '#f4a460', 'bread']] }, armor: { color: 'golden brown', trim: 'honey', pieces: ['chest', 'helmet'] }, pet: { move: 'hop', parts: [['ball', [0.4, 0.4, 0.4], [0, 0, 0], '#ffffff', 'fur']] }, spell: { kind: 'rain', color: 'brown', item: { shape: 'box' } } }, 'x')
  expect(w.parts[0].s).toBe('ball'); expect(w.parts[0].c).toBe('#8b4513'); expect(w.armor!.c).toBe('#7a4a26'); expect(w.armor!.pieces).toEqual(['chest', 'head']); const d = w.off!.parts[0]; expect(d.size[0]).toBeGreaterThan(0.55); expect(Math.abs(d.q[0])).toBeCloseTo(0.707, 2)
  const seen = new Set<string>(), f = new Fight([w, W[0]], 4); while (!f.over && f.t < 60) { f.step(); for (const e of f.ev) seen.add(e.k === 'spell' ? 'spell ' + e.kind : e.k); f.ev.length = 0 } f.free(); for (const k of ['spell rain', 'bite', 'shot', 'die']) expect([...seen]).toContain(k)
})
test('every style, spell, pet and item survives a fight', () => {
  const p = [['cyl', [0.07, 0.9, 0.07], [0, 0.3, 0], [0, 0, 0], '#8a5a33', 'wood'], ['ball', [0.4, 0.4, 0.4], [0, 0.9, 0], [0, 0, 0], '#c23b3b', 'rubber']]; for (const [n, kind] of ['bolt', 'rain', 'nova', 'strike', 'pull', 'heal'].entries()) for (const [m, effect] of ['none', 'explode', 'drain'].entries()) { const w = clean({ parts: p, style: ['swing', 'smash', 'stab', 'spin', 'shoot', 'beam'][(n + m) % 6], effect, spell: { kind, effect }, pet: { move: ['walk', 'hop', 'fly'][m], effect, parts: p }, off: { kind: m ? 'weapon' : 'shield', effect, parts: p }, armor: { pieces: ['head', 'chest', 'arms', 'legs', 'shoulders'] } }, 'x'), f = new Fight([w, w, W[n]], n * 7 + m); for (let i = 0; i < 1500 && !f.over; i++) { f.step(); f.ev.length = 0 } for (const g of f.f) for (let b = 0; b < 3; b++) if (!g.gone[b]) expect(Math.abs(f.pos(g, b)[1])).toBeLessThan(14); f.free() }
}, 200_000)
test('every attack and personality works, and the parts box always gives a weapon', () => {
  const base = (i: number) => Object.keys(BASES)[(i * 2) % Object.keys(BASES).length]; ATTACKS.forEach((m, i) => { const w = clean({ weapon: { base: base(i), moves: [m], temper: TEMPERS[i % 6], ammo: 'goose' } }, 'x'); expect(w.moves).toEqual(FAR.includes(m) || !FAR.some((f) => BASES[base(i)].moves.startsWith(f)) ? [m] : w.moves); const f = new Fight([w, W[i % W.length]], i + 1), seen = new Set<string>(); while (!f.over && f.t < 70) { f.step(); for (const e of f.ev) if (e.k === 'hit' && e.by === 0) seen.add('hit'); f.ev.length = 0 } expect(f.over).toBe(true); expect(seen.has('hit'), m).toBe(true); f.free() })
  for (const base of [...Object.keys(BASES), ...Object.keys(THINGS), ...Object.keys(ANIMALS), 'a thing nobody knows', '', null]) { const w = clean({ weapon: { base, with: [['crab', 'head', 0.5], ['nonsense', 'body', 0.3], ['bee', 'all over']] }, off: { kind: 'shield', base }, pet: { is: base }, armor: { hat: base, back: base } }, 'x'); expect(w.parts.length).toBeGreaterThan(2); expect(w.parts.length).toBeLessThanOrEqual(90); expect(w.reach).toBeGreaterThan(0.5); expect(w.reach).toBeLessThanOrEqual(1.75); for (const p of w.parts) for (const n of [...p.size, ...p.at, ...p.q]) expect(Number.isFinite(n)).toBe(true) }
}, 200_000)
const room = (forge: (t: string) => Promise<unknown>) => { let now = 0; const last: Record<string, State> = {}, no: string[] = [], g = new Game('ABCD', (t, m: ToClient) => { if (m.t === 'state') last[t] = m.s; if (m.t === 'no') no.push(m.why) }, forge, () => now); return { g, last, no, pass: (ms: number) => { now += ms; g.tick() } } }
const tick = () => new Promise((r) => setTimeout(r, 0))
/** Everyone takes the first card. */
const vote = (g: Game) => { expect(g.phase).toBe('pick'); g.seats.forEach((s, i) => { if (s && !s.bot && s.here) g.handle(s.token, { t: 'vote', i, k: 0 }) }) }
test('a match runs to three wins', async () => {
  const { g, last } = room(async () => PRESETS[0]); g.join('aaaaaaaa', 'Alex'); g.join('bbbbbbbb', 'Dad'); g.handle('bbbbbbbb', { t: 'start' }); expect(g.phase).toBe('lobby'); g.handle('aaaaaaaa', { t: 'start' })
  for (let r = 1; r <= 3; r++) { const card = g.offer[0]; expect(new Set(g.offer).size).toBe(5); g.handle('aaaaaaaa', { t: 'vote', i: 1, k: 2 }); expect(g.seats[1]!.vote).toBe(-1); vote(g); expect(g.twists).toEqual([card]); expect(g.phase).toBe('type'); g.handle('aaaaaaaa', { t: 'weapon', i: 1, text: 'not mine' }); expect(g.seats[1]!.ready).toBe(false); g.handle('aaaaaaaa', { t: 'weapon', i: 0, text: 'fish' }); g.handle('bbbbbbbb', { t: 'weapon', i: 1, text: 'cat' }); await tick(); expect(last.bbbbbbbb.phase).toBe('fight'); expect(last.bbbbbbbb.weapons.filter(Boolean).length).toBe(2); g.handle('aaaaaaaa', { t: 'done', round: r, winner: 0 }); expect(g.phase).toBe('fight'); g.handle('bbbbbbbb', { t: 'done', round: r, winner: 0 }); expect(g.phase).toBe('over'); if (r < 3) g.handle('bbbbbbbb', { t: 'next' }) }
  expect(g.champion()).toBe(true); g.handle('bbbbbbbb', { t: 'next' }); expect(g.phase).toBe('over'); g.handle('aaaaaaaa', { t: 'start' }); expect(g.phase).toBe('pick'); expect(g.twists).toEqual([]); expect(g.seats[0]!.wins).toBe(0)
})
test('no AI, slow typers and people who leave never block a round', async () => {
  const { g, pass } = room(async () => { throw new Error('neurons') }); g.join('aaaaaaaa', 'Alex'); g.join('bbbbbbbb', 'Dad'); g.handle('aaaaaaaa', { t: 'start' }); expect(g.phase).toBe('pick'); pass(26_000); expect(g.twists.length).toBe(1); g.handle('aaaaaaaa', { t: 'weapon', i: 0, text: 'soup' }); await tick(); expect(g.phase).toBe('type'); pass(80_000); expect(g.phase).toBe('fight'); expect(g.seats[0]!.weapon!.name).toMatch(/soup/i)
  g.leave('bbbbbbbb', false); g.handle('aaaaaaaa', { t: 'done', round: 1, winner: 1 }); expect(g.phase).toBe('over'); g.join('bbbbbbbb', 'Dad'); expect(g.seats[1]!.wins).toBe(1); g.leave('bbbbbbbb', true); expect(g.phase).toBe('lobby')
})
test('two people on one device, a house dummy, and a full room', () => {
  const { g, last } = room(async () => PRESETS[0]); g.join('aaaaaaaa', 'Alex'); g.handle('aaaaaaaa', { t: 'add', name: 'Alex' }); g.handle('aaaaaaaa', { t: 'bot' }); g.handle('aaaaaaaa', { t: 'bot' }); expect(g.seats.map((s) => s!.name)).toEqual(['Alex', 'Alex 2', 'Unit 4', 'Gary']); expect(g.join('cccccccc', 'Late')).toBe('full'); g.handle('aaaaaaaa', { t: 'kick', i: 2 }); expect(g.seats[2]).toBe(null); g.handle('aaaaaaaa', { t: 'start' }); vote(g); expect(g.phase).toBe('type'); g.handle('aaaaaaaa', { t: 'weapon', i: 0, text: 'a' }); expect(last.aaaaaaaa.phase).toBe('type')
})
test('every twist works, alone and all at once, and stays the same on every screen', () => {
  const go = (tw: string[], seed: number) => { const f = new Fight([W[0], W[10], W[4]], seed, tw); while (!f.over && f.t < 95) { f.step(); f.ev.length = 0 } for (const g of f.f) for (let p = 0; p < 3; p++) if (!g.gone[p]) expect(Math.abs(f.pos(g, p)[1])).toBeLessThan(14); const r = [f.winner, f.t, f.pos(f.f[f.winner], 0)[0]]; expect(f.over).toBe(true); f.free(); return r }
  TWISTS.forEach((t, i) => go([t.id], i + 1)); const all = TWISTS.map((t) => t.id); expect(go(all, 5)).toEqual(go(all, 5)); expect(go(['roomba', 'anvils'], 8)).toEqual(go(['roomba', 'anvils'], 8))
}, 240_000)
test('a big screen sees the match, takes no seat, and never keeps a room busy', async () => {
  const { g, last, pass } = room(async () => PRESETS[0]); expect(g.watch('tvtvtvtv')).toBe(null); expect(last.tvtvtvtv.phase).toBe('lobby'); g.join('aaaaaaaa', 'Alex'); g.join('bbbbbbbb', 'Dad'); expect(last.tvtvtvtv.seats.filter(Boolean).length).toBe(2); g.handle('tvtvtvtv', { t: 'start' }); expect(g.phase).toBe('lobby')
  g.handle('aaaaaaaa', { t: 'start' }); g.handle('tvtvtvtv', { t: 'vote', i: 0, k: 1 }); expect(g.seats[0]!.vote).toBe(-1); vote(g); g.handle('aaaaaaaa', { t: 'weapon', i: 0, text: 'fish' }); g.handle('bbbbbbbb', { t: 'weapon', i: 1, text: 'cat' }); await tick(); expect(last.tvtvtvtv.phase).toBe('fight')
  g.handle('tvtvtvtv', { t: 'done', round: 1, winner: 1 }); expect(g.phase).toBe('fight'); pass(10_000); expect(last.tvtvtvtv.winner).toBe(1)
  g.leave('aaaaaaaa', false); g.leave('bbbbbbbb', false); pass(1000); pass(95_000); expect(last.tvtvtvtv.phase).toBe('lobby'); expect(g.join('cccccccc', 'New')).toBe(null); g.leave('tvtvtvtv', true); expect(g.watchers.size).toBe(0)
})
test('the winner loses nothing after the fight, not even in the shredder', () => {
  const w = PRESETS.map((p) => clean(p, p.name)), f = new Fight([w[13], w[12]], 410, ['pit']); while (!f.over && f.t < 150) f.step()
  const hp = f.f.map((x) => x.hp), on = () => f.f[f.winner].b.map((_, p) => f['on'](f.f[f.winner], p)).join(), had = on(); let fell = false; for (let i = 0; i < 720; i++) { f.step(); fell ||= f.f[f.winner].spat > 0 }
  expect(fell).toBe(true); expect(f.f.map((x) => x.hp)).toEqual(hp); expect(on()).toBe(had); f.free()
}, 200_000)

test('every place works and stays the same on every screen', () => {
  const go = (id: string, seed: number) => { const f = new Fight([W[0], W[10]], seed, [], id); while (!f.over && f.t < 100) { f.step(); f.ev.length = 0 } expect(f.over, id).toBe(true); const r = [f.winner, f.t, f.pos(f.f[f.winner], 0)[0]]; f.free(); return r }
  PLACES.forEach((p, i) => { expect(go(p.id, i + 2)).toEqual(go(p.id, i + 2)) })
}, 240_000)
test('cards mix boons and curses, and looks from outside are always valid', () => {
  for (let i = 0; i < 40; i++) { const l = deal(['leg']), good = l.filter((x) => twist(x)!.good).length; expect(new Set(l).size).toBe(5); expect(l).not.toContain('leg'); expect(good).toBeGreaterThanOrEqual(2); expect(good).toBeLessThanOrEqual(3) }
  for (const raw of [null, 'x', { paint: -1, head: 1e9, body: NaN, skin: '2', dance: 1.5 }]) { const l = tidyLook(raw, 3); for (const k of KEYS) { expect(l[k]).toBeGreaterThanOrEqual(0); expect(l[k]).toBeLessThan(count(k)) } }
  const { g, last } = room(async () => PRESETS[0]); g.join('aaaaaaaa', 'Alex', { head: 4 }); g.join('bbbbbbbb', 'Dad'); g.handle('bbbbbbbb', { t: 'look', i: 0, look: { head: 1 } }); expect(last.aaaaaaaa.seats[0]!.look.head).toBe(4); g.handle('aaaaaaaa', { t: 'look', i: 0, look: { head: 9 } }); expect(last.bbbbbbbb.seats[0]!.look.head).toBe(9)
})
test('the AI is asked, a bad answer gets a second try, and an empty budget stops at once', async () => {
  const good = { response: { look: 'x', weapon: Object.assign(Array(6).fill(['box', [1, 1, 1]]), { moves: ['chop'] }) } }, ask = async (l: unknown[]) => { const used: string[] = []; const r = await forge({ run: async (m) => { used.push(m); const x = l.shift(); if (x instanceof Error) throw x; return x } }, 'fish').catch(() => 'failed'); return [r, used] as const }
  const big = { response: { weapon: { base: 'axe' } } }, [a, one] = await ask([good, good]); expect((a as { weapon: { model: unknown[] } }).weapon.model.length).toBe(6); expect(one.length).toBe(2); const [b, two] = await ask([new Error('busy'), big]); expect(b).toEqual(big.response); expect(two[0]).not.toBe(two[1]); const [c, three] = await ask([new Error('4006: neurons'), good]); expect(c).toBe('failed'); expect(three.length).toBe(1)
})
test('without AI the weapon is still made of the words, with a funny name', () => {
  const has = (t: string, ...k: string[]) => { const o = wordy(t, () => 0.3) as { name: string; weapon: { base: string; with: [string][]; ammo?: string; effect: string } }, all = [o.weapon.base, ...o.weapon.with.map((x) => x[0]), o.weapon.ammo, o.weapon.effect]; for (const x of k) expect(all, t).toContain(x); expect(o.name.toLowerCase()).not.toBe(t); expect(clean(o, t).parts.length).toBeGreaterThan(2); return o }
  has('a trombone full of bees', 'trombone', 'bee', 'swarm'); has('wet spaghetti whip', 'rope', 'spaghetti', 'goo'); expect(has('a gun that shoots cats', 'rifle', 'cat').weapon.ammo).toBe('cat'); has('sword made of bacon', 'sword', 'bacon'); has('a very angry printer', 'printer'); has('goose', 'goose'); has('frozen lasagna', 'lasagna', 'ice'); has('toaster on a chain', 'toaster', 'flail'); has('blorp', 'fist')
})
test('nobody leaves the map, however hard they are hit', () => {
  for (const [k, p] of PLACES.entries()) { const f = new Fight([W[k], W[(k + 5) % 16]], k * 31 + 5, ['moon'], p.id); let out = 0, top = 0, low = 9; while (f.t < 3.5) { if (Math.floor(f.t * 60) % 70 === 0) for (const g of f.f) for (let i = 0; i < 11; i++) if (!g.gone[i]) g.b[i].setLinvel({ x: k % 2 ? 90 : -60, y: 40, z: 70 }, true); f.step(); f.ev.length = 0; for (const g of f.f) for (let i = 0; i < g.b.length; i++) if (!g.gone[i]) { const c = f.pos(g, i); out = Math.max(out, p.room ? Math.max(Math.abs(c[0]), Math.abs(c[2])) : Math.hypot(c[0], c[2])); top = Math.max(top, c[1]); low = Math.min(low, c[1]) } } f.free(); expect(out, p.id).toBeLessThan(p.room ? p.size : 8.1); expect(top).toBeLessThan(4.7); if (p.room) expect(low).toBeGreaterThan(0) }
}, 30_000)
test('every weapon is invented and drawn by the AI, not picked from the box', async () => {
  const part = (y: number) => ['box', [0.2, 0.3, 0.2], [0, y, 0], [0, 0, 0], '#aa3333', 'metal'], asked: string[] = []
  const o = (await create('a shovel that shoots cats', async (r) => { const s = r.messages[1].content; asked.push(s); return { response: JSON.stringify(asked.length === 1 ? { name: 'Shovel Meow', look: 'a shovel', weapon: { base: 'sword', moves: ['shoot', 'chop'], ammo: 'cat' } } : s.startsWith('weapon') ? { weapon: [0, 0.2, 0.4, 0.6, 0.8].map(part) } : { cat: [part(0), part(0.2)] }) } })) as { weapon: { base?: string; model: unknown[] }; make: Record<string, unknown> }
  expect(o.weapon.base).toBeUndefined(); expect(o.weapon.model.length).toBe(5); expect(o.make.cat).toBeTruthy(); expect(asked.join('\n')).toContain('shovel: [['); expect(clean(o, 'x').parts.length).toBe(5)
})
