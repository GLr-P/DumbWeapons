import { beforeAll, expect, test } from 'vitest'
import { Fight, ready } from '../shared/sim.ts'
import { PRESETS } from '../shared/presets.ts'
import { clean } from '../shared/weapon.ts'
import { place } from '../shared/places.ts'
import { HILL, MODES, mode, type Rules } from '../shared/modes.ts'
import { quick } from '../server/ai.ts'
import { Game } from '../server/game.ts'
import type { State, ToClient } from '../shared/net.ts'
beforeAll(ready)
const W = PRESETS.map((p) => clean(p, p.name))
const go = (n: number, seed: number, rules: Rules, where = 'stadium') => { const f = new Fight(W.slice(0, n), seed, [], where, [], rules), seen = new Set<string>(), hits: [number, number][] = []; while (!f.over && f.t < 110) { f.step(); for (const e of f.ev) { seen.add(e.k); if (e.k === 'hit' && e.by >= 0 && e.by !== e.i) hits.push([e.by, e.i]) } f.ev.length = 0 } const r = { over: f.over, winner: f.winner, t: f.t, hold: f.hold, how: f.f.map((x) => x.how), x: f.pos(f.f[f.winner], 0)[0], seen, hits, won: f.f.map((_, i) => f.won(i)) }; f.free(); return r }
for (const m of MODES) test(`${m.id} ends, the same way on every screen`, () => {
  const rules: Rules = { mode: m.id, teams: m.id === 'teams' ? [0, 0, 1, 1] : m.id === 'boss' ? [0, 1, 0] : undefined, boss: m.id === 'boss' ? 1 : -1 }, a = go(Math.max(3, m.need), 11, rules), b = go(Math.max(3, m.need), 11, rules)
  expect(a.over).toBe(true); expect(b).toEqual(a); expect(a.won[a.winner]).toBe(true)
  if (m.id === 'teams') { expect(a.hits.some(([x, y]) => x < 2 === y < 2)).toBe(false); expect(a.won.filter(Boolean).length).toBe(2) }
  if (m.id === 'boss') expect(a.hits.some(([x, y]) => x !== 1 && y !== 1)).toBe(false)
  if (m.id === 'bomb') expect(a.seen.has('bomb')).toBe(true)
  if (m.id === 'hill' && a.how.filter((h) => !h).length > 1) expect(a.hold[a.winner]).toBeGreaterThanOrEqual(HILL.win)
}, 120_000)

const room = () => { let now = 0; const asked: string[] = [], last: Record<string, State> = {}, g = new Game('ABCD', (t, m: ToClient) => { if (m.t === 'state') last[t] = m.s }, async (t) => { asked.push(t); return PRESETS[0] }, () => now); g.join('aaaaaaaa', 'Alex'); g.join('bbbbbbbb', 'Dad'); return { g, asked, s: () => last.aaaaaaaa, pass: (ms: number) => { now += ms; g.tick() } } }
const flush = () => new Promise((r) => setTimeout(r))
const play = async (r: ReturnType<typeof room>, winner: number) => { r.pass(26_000); r.g.handle('aaaaaaaa', { t: 'weapon', i: 0, text: 'mop' }); r.g.handle('bbbbbbbb', { t: 'weapon', i: 1, text: 'hat' }); await flush(); expect(r.s().phase).toBe('fight'); for (const t of ['aaaaaaaa', 'bbbbbbbb']) r.g.handle(t, { t: 'done', round: r.s().round, winner }); expect(r.s().phase).toBe('over') }
test('only the host picks the game, and house robots fill up the teams', async () => {
  const r = room(); r.g.handle('bbbbbbbb', { t: 'mode', id: 'teams' }); expect(r.s().choice).toBe('mix'); r.g.handle('aaaaaaaa', { t: 'mode', id: 'nonsense' }); expect(r.s().choice).toBe('mix')
  r.g.handle('aaaaaaaa', { t: 'mode', id: 'teams' }); r.g.handle('aaaaaaaa', { t: 'start' }); expect(r.s().seats.filter(Boolean).length).toBe(4); expect(r.s().teams).toEqual([0, 0, 1, 1])
  await play(r, 1); expect(r.s().seats.map((s) => s!.wins)).toEqual([1, 1, 0, 0])
})
test('a boss round makes someone else the boss every time', async () => {
  const r = room(); r.g.handle('aaaaaaaa', { t: 'mode', id: 'boss' }); r.g.handle('aaaaaaaa', { t: 'start' }); expect(r.s().boss).toBe(0); await play(r, 1); expect(r.s().seats.map((s) => s?.wins)).toEqual([0, 1, 1, undefined]); r.g.handle('aaaaaaaa', { t: 'next' }); expect(r.s().boss).toBe(1)
})
test('theme night tells the AI the theme, for house robots too', async () => {
  const r = room(); r.g.handle('aaaaaaaa', { t: 'bot' }); r.g.handle('aaaaaaaa', { t: 'mode', id: 'theme' }); r.g.handle('aaaaaaaa', { t: 'start' }); const { theme } = r.s(); expect(theme).not.toBe(''); await play(r, 0); expect(r.asked.length).toBe(3); expect(r.asked.every((t) => t.includes(theme))).toBe(true)
})
test('a mix starts normal, changes every round and only picks what fits', async () => {
  for (let k = 0; k < 12; k++) { const r = room(); r.g.handle('aaaaaaaa', { t: 'start' }); expect(r.s().mode).toBe('classic'); let was = 'classic'; for (let i = 0; i < 4; i++) { await play(r, i % 2); r.g.handle('aaaaaaaa', { t: 'next' }); const m = mode(r.s().mode); expect(m.id).not.toBe(was); expect(m.need).toBe(2); if (m.edge) expect(place(r.s().place).room).toBeFalsy(); was = m.id } }
})
test('the home server only writes: name and jokes from the AI, the shape from the words, also at the second try', async () => {
  let n = 0; const say = (object: string) => async () => ({ response: n++ % 2 ? JSON.stringify({ name: 'Toast Malone', line: 'x', kill: 'y', idea: 7, object, moves: ['slam', 'chop'], effect: 'fire', weight: 6 }) : 'prediction aborted' })
  const w = clean(await quick('a shovel', say('shovel')), 'a shovel'); expect(n).toBe(2); expect(w.name).toBe('Toast Malone'); expect(w.effect).toBe('fire'); expect(w.moves).toEqual(['slam', 'chop']); expect(w.parts.length).toBeGreaterThan(2)
  const raw = await quick('my divorce', say('briefcase')) as { weapon: { base: string } }; expect(raw.weapon.base).toBe('briefcase'); const raw2 = await quick('a shovel', say('banana')) as { weapon: { base: string } }; expect(raw2.weapon.base).toBe('shovel')
})
test('everyone sees which AI builds what, and a slow one gets more time', async () => {
  let now = 0, say!: (by: string) => void; const last: Record<string, State> = {}, g = new Game('ABCD', (t, m: ToClient) => { if (m.t === 'state') last[t] = m.s }, (_, f) => { say = f; return new Promise(() => 0) }, () => now), s = () => last.aaaaaaaa, pass = (ms: number) => { now += ms; g.tick() }
  g.join('aaaaaaaa', 'Alex'); g.handle('aaaaaaaa', { t: 'bot' }); g.handle('aaaaaaaa', { t: 'mode', id: 'classic' }); g.handle('aaaaaaaa', { t: 'start' }); pass(26_000); g.handle('aaaaaaaa', { t: 'weapon', i: 0, text: 'a shovel' }); expect(s().phase).toBe('forge'); expect(s().by[1]).toBe('house')
  say('cloud gemma'); expect(s().by[0]).toBe('cloud gemma'); pass(40_000); say('server small'); expect(s().by[0]).toBe('server small'); pass(50_000); expect(s().phase).toBe('forge')
  pass(60_000); expect(s().phase).toBe('fight'); expect(s().by[0]).toBe('words'); expect(s().weapons[0]!.name.toLowerCase()).toContain('shovel')
})
