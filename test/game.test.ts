import { beforeAll, expect, test } from 'vitest'
import { Fight, ready } from '../shared/sim.ts'
import { PRESETS } from '../shared/presets.ts'
import { clean } from '../shared/weapon.ts'
import { Game } from '../server/game.ts'
import type { State, ToClient } from '../shared/net.ts'
beforeAll(ready)
const W = PRESETS.map((p) => clean(p, p.name))
const run = (ids: number[], seed: number) => { const f = new Fight(ids.map((i) => W[i]), seed); while (!f.over && f.t < 100) { f.step(); f.ev.length = 0 } const r = { w: f.winner, t: f.t, p: f.f.flatMap((g) => g.b.map((b) => b.translation().x)) }; f.free(); return r }
test('the same fight always ends the same', () => { for (const [ids, s] of [[[0, 10], 5], [[1, 8, 4, 7], 9]] as [number[], number][]) { const a = run(ids, s), b = run(ids, s); expect(b).toEqual(a); expect(a.t).toBeLessThan(90) } }, 60_000)
test('a flat pizza gets a handle and stays big', () => { const w = clean({ parts: [{ shape: 'cyl', size: [0.7, 0.04, 0.7], at: [0, 0.5, 0] }, { shape: 'ball', size: [0.1, 0.1, 0.1], at: [0.2, 0.55, 0] }] }, 'pizza'); expect(w.parts.length).toBe(3); expect(w.reach).toBeGreaterThan(0.6); expect(w.parts[1].size[0]).toBeGreaterThan(0.4) })
test('anything the AI says becomes a usable weapon', () => {
  for (const raw of [null, 'x', {}, { parts: 'no' }, { parts: [null, 5, { shape: 'dragon', size: [NaN, -4, 1e9], at: ['a'], color: 'red' }] }, { name: '<b>'.repeat(50), parts: Array.from({ length: 60 }, () => ({ shape: 'box', size: [9, 9, 9], at: [99, 99, 99] })), style: 'shoot' }]) {
    const w = clean(raw, 'stick'); expect(w.parts.length).toBeGreaterThan(0); expect(w.parts.length).toBeLessThanOrEqual(16); for (const n of [w.mass, w.dmg, w.time, w.reach, ...w.parts.flatMap((p) => [...p.size, ...p.at, ...p.q])]) expect(Number.isFinite(n)).toBe(true); expect(w.reach).toBeGreaterThan(0.3); expect(w.reach).toBeLessThan(2); expect(w.name).not.toContain('<')
    const f = new Fight([w, W[0]], 1); for (let i = 0; i < 240; i++) f.step(); expect(Number.isFinite(f.pos(f.f[0], 0)[1])).toBe(true); f.free()
  }
})
const room = (forge: (t: string) => Promise<unknown>) => { let now = 0; const last: Record<string, State> = {}, no: string[] = [], g = new Game('ABCD', (t, m: ToClient) => { if (m.t === 'state') last[t] = m.s; if (m.t === 'no') no.push(m.why) }, forge, () => now); return { g, last, no, pass: (ms: number) => { now += ms; g.tick() } } }
const tick = () => new Promise((r) => setTimeout(r, 0))
test('a match runs to three wins', async () => {
  const { g, last } = room(async () => PRESETS[0]); g.join('aaaaaaaa', 'Alex'); g.join('bbbbbbbb', 'Dad'); g.handle('bbbbbbbb', { t: 'start' }); expect(g.phase).toBe('lobby'); g.handle('aaaaaaaa', { t: 'start' })
  for (let r = 1; r <= 3; r++) { expect(g.phase).toBe('type'); g.handle('aaaaaaaa', { t: 'weapon', i: 1, text: 'not mine' }); expect(g.seats[1]!.ready).toBe(false); g.handle('aaaaaaaa', { t: 'weapon', i: 0, text: 'fish' }); g.handle('bbbbbbbb', { t: 'weapon', i: 1, text: 'cat' }); await tick(); expect(last.bbbbbbbb.phase).toBe('fight'); expect(last.bbbbbbbb.weapons.filter(Boolean).length).toBe(2); g.handle('aaaaaaaa', { t: 'done', round: r, winner: 0 }); expect(g.phase).toBe('fight'); g.handle('bbbbbbbb', { t: 'done', round: r, winner: 0 }); expect(g.phase).toBe('over'); if (r < 3) g.handle('bbbbbbbb', { t: 'next' }) }
  expect(g.champion()).toBe(true); g.handle('bbbbbbbb', { t: 'next' }); expect(g.phase).toBe('over'); g.handle('aaaaaaaa', { t: 'start' }); expect(g.phase).toBe('type'); expect(g.seats[0]!.wins).toBe(0)
})
test('no AI, slow typers and people who leave never block a round', async () => {
  const { g, pass } = room(async () => { throw new Error('neurons') }); g.join('aaaaaaaa', 'Alex'); g.join('bbbbbbbb', 'Dad'); g.handle('aaaaaaaa', { t: 'start' }); g.handle('aaaaaaaa', { t: 'weapon', i: 0, text: 'soup' }); await tick(); expect(g.phase).toBe('type'); pass(80_000); expect(g.phase).toBe('fight'); expect(g.seats[0]!.weapon!.name).toBe('soup')
  g.leave('bbbbbbbb', false); g.handle('aaaaaaaa', { t: 'done', round: 1, winner: 1 }); expect(g.phase).toBe('over'); g.join('bbbbbbbb', 'Dad'); expect(g.seats[1]!.wins).toBe(1); g.leave('bbbbbbbb', true); expect(g.phase).toBe('lobby')
})
test('two people on one device, a house dummy, and a full room', () => {
  const { g, last } = room(async () => PRESETS[0]); g.join('aaaaaaaa', 'Alex'); g.handle('aaaaaaaa', { t: 'add', name: 'Alex' }); g.handle('aaaaaaaa', { t: 'bot' }); g.handle('aaaaaaaa', { t: 'bot' }); expect(g.seats.map((s) => s!.name)).toEqual(['Alex', 'Alex 2', 'Unit 4', 'Gary']); expect(g.join('cccccccc', 'Late')).toBe('full'); g.handle('aaaaaaaa', { t: 'kick', i: 2 }); expect(g.seats[2]).toBe(null); g.handle('aaaaaaaa', { t: 'start' }); expect(g.phase).toBe('type'); g.handle('aaaaaaaa', { t: 'weapon', i: 0, text: 'a' }); expect(last.aaaaaaaa.phase).toBe('type')
})
