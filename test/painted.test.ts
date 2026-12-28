// @ts-ignore only the tests run in Node
import { readFileSync } from 'node:fs'
import { beforeAll, expect, test } from 'vitest'
import { Fight, ready } from '../shared/sim.ts'
import { PRESETS } from '../shared/presets.ts'
import { clean, wear, type Weapon } from '../shared/weapon.ts'
import { cut, measure, squares } from '../shared/cut.ts'
import { Game, type Art } from '../server/game.ts'
import { aimed, create, described } from '../server/ai.ts'
import { backdrop, brief } from '../server/paint.ts'
import type { State, ToClient } from '../shared/net.ts'
beforeAll(ready)
const file = (n: string) => new Uint8Array(readFileSync(new URL(`./${n}.jpg`, import.meta.url))), gun = file('gun'), seat = file('seat'), W = PRESETS.map((p) => clean(p, p.name))
test('a picture is read, cut out and measured, always the same way', () => {
  const { n, rgb } = squares(seat); expect(n).toBe(96); expect(rgb[0]).toBeGreaterThan(180); expect(rgb[1]).toBeLessThan(60)
  const a = measure(cut(seat), 'x', false, 5), b = measure(cut(seat), 'x', false, 5); expect(a).toEqual(b); expect(a.reach).toBeGreaterThan(1); expect(a.reach).toBeLessThan(1.6)
  // The handle is in the hand, the seat is above it, wide and flat.
  const low = a.pic.solid.filter((p) => p.at[1] < 0.15), high = a.pic.solid.filter((p) => p.at[1] > 0.6); expect(low.length).toBeGreaterThan(0); for (const p of low) { expect(p.size[0]).toBeLessThan(0.35); expect(Math.abs(p.at[0])).toBeLessThan(0.1) } expect(Math.max(...high.map((p) => p.size[0]))).toBeGreaterThan(0.5)
})
test('a gun is turned: barrel up, grip in the hand and to the front', () => {
  const { pic, reach } = measure(cut(gun), 'x', true, 5); expect(pic.aims).toBe(true); expect(reach).toBeGreaterThan(0.8); expect(pic.solid.length).toBeLessThanOrEqual(12); const top = pic.solid.reduce((a, b) => (b.at[1] > a.at[1] ? b : a)); expect(top.at[2]).toBeLessThan(-0.1); expect(Math.min(...pic.solid.map((p) => p.at[1]))).toBeLessThan(-0.1); for (const p of pic.solid) expect(p.at[0]).toBe(0)
})
test('pictures that are no use are refused', () => { for (const b of [new Uint8Array(0), new Uint8Array([0xff, 0xd8, 0xff]), new TextEncoder().encode('<html>'), seat.slice(0, 400)]) expect(() => cut(b)).toThrow(); expect(() => cut(seat.slice(0, 9000))).not.toThrow(/undefined/) })
test('painted weapons fight, and every screen sees the same fight', () => {
  const a = measure(cut(seat), 'a', false, 6), b = measure(cut(gun), 'b', true, 4), S = wear(W[0], a.pic, a.reach), G = wear(W[5], b.pic, b.reach); expect(S.reach).toBe(a.reach); expect(S.dmg / W[0].dmg).toBeGreaterThan(0.85); expect(S.dmg / W[0].dmg).toBeLessThan(1.15)
  const run = (ws: Weapon[]) => { const f = new Fight(ws, 11); while (!f.over && f.t < 95) { f.step(); f.ev.length = 0 } const r = [f.winner, f.t, f.pos(f.f[f.winner], 0)]; expect(f.over).toBe(true); f.free(); return r }
  // What travels to the screens is JSON.
  expect(run(JSON.parse(JSON.stringify([S, G])))).toEqual(run([S, G]))
  // The fight goes by the boxes from the picture, not by the parts that are only a backup.
  expect(run([{ ...S, parts: W[3].parts }, G])).toEqual(run([S, G]))
}, 120_000)
const tick = () => new Promise((r) => setTimeout(r, 0)), GOOD: Art = { by: 'cloud painter', fit: (w) => measure(cut(seat), 'f'.repeat(32), false, w) }
const play = async (art: Promise<Art | null> | undefined, wait = 0) => {
  let now = 0; const last: Record<string, State> = {}, g = new Game('ABCD', (t, m: ToClient) => { if (m.t === 'state') last[t] = m.s }, async (_, say) => { say('pc gemma'); return { ...PRESETS[0], art } }, () => now); g.join('aaaaaaaa', 'Alex'); g.handle('aaaaaaaa', { t: 'bot' }); g.handle('aaaaaaaa', { t: 'start' }); g.handle('aaaaaaaa', { t: 'vote', i: 0, k: 0 }); g.twists = []
  g.handle('aaaaaaaa', { t: 'weapon', i: 0, text: 'fish' }); await tick(); await tick(); if (wait) { expect(last.aaaaaaaa.phase).toBe('forge'); expect(last.aaaaaaaa.art[0]).toBe('...'); now += wait; g.tick() } return { g, s: last.aaaaaaaa }
}
test('a room gives the weapon its picture and says who painted it', async () => { const { g, s } = await play(Promise.resolve(GOOD)); expect(s.phase).toBe('fight'); expect(s.weapons[0]!.pic!.id).toBe('f'.repeat(32)); expect(s.art[0]).toBe('cloud painter'); expect(s.by[0]).toBe('pc gemma'); expect(s.pics).toEqual(g.pics()); expect(JSON.stringify(s)).not.toContain('"art":{') })
test('without a picture it is the drawn weapon, exactly as before', async () => {
  const plain = JSON.stringify((await play(undefined)).s.weapons[0])
  for (const art of [() => Promise.resolve(null), () => Promise.reject(new Error('4006 neurons')), () => Promise.resolve({ by: 'x', fit: () => { throw new Error('odd') } })]) { const { s } = await play(art()); expect(s.phase).toBe('fight'); expect(JSON.stringify(s.weapons[0])).toBe(plain); expect(s.art[0]).toBe(''); expect(s.pics).toEqual([]) }
  const { s } = await play(new Promise(() => 0), 60_000); expect(s.phase).toBe('fight'); expect(JSON.stringify(s.weapons[0])).toBe(plain); expect(s.art[0]).toBe('')
})
test('the painter gets a background the weapon does not have, and hears about guns', async () => {
  expect(backdrop('a grey shovel')).toBe('bright magenta'); expect(backdrop('a pink flamingo')).toBe('bright green'); expect(backdrop('a purple frog')).toBe('bright blue'); expect(brief('a cannon', true)).toContain('to the right'); expect(brief('a mop', false)).toContain('upright')
  expect(aimed(['shoot', 'chop'])).toBe(true); expect(aimed(['chop'])).toBe(false); expect(aimed(null)).toBe(false); expect(described({ look: 'a big grey spoon' }, 'spoon')).toContain('big grey'); expect(described(null, 'fish (it must also clearly fit the theme "Space")')).toBe('fish, Space style')
  // With a picture nothing is drawn, without one everything is as it was. Attacks stay the same.
  for (const pic of ['P', undefined]) { const seen: unknown[] = [], part = (y: number) => ['box', [0.2, 0.3, 0.2], [0, y, 0]], o = (await create('hose', async (r) => ({ response: r.messages[1].content.startsWith('weapon') ? { weapon: [0, 0.2, 0.4, 0.6, 0.8].map(part) } : { look: 'a garden hose', weapon: { moves: ['beam'] } } }), (l, a) => { seen.push(l, a); return pic })) as { art: string; weapon: { model: unknown[] } }; expect(o.weapon.model.length).toBe(pic ? 2 : 5); expect(o.art).toBe(pic); expect(clean(o, 'hose').moves).toEqual(['beam']); expect(seen).toEqual(['a garden hose (hose)', true]) }
})
