// Two people play a round in real Chrome, one on a PC and one on a phone: node scripts/e2e.mjs [address] [words for player 1] [words for player 2]
// Fails on console errors, or when the two screens disagree about who won. Pictures go to shots/e2e-*.png.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
fs.mkdirSync('shots', { recursive: true })
const [base = 'http://localhost:5199', one = 'a shotgun that fires crabs', two = 'my dads toolbox'] = process.argv.slice(2), problems = [], ok = (n) => console.log('  ok  ' + n), check = (v, n) => { if (!v) throw new Error('FAILED: ' + n); ok(n) }
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
async function open(who, phone, path = '/') {
  const c = await b.newContext(phone ? { viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 760 } }), p = await c.newPage()
  p.on('pageerror', (e) => problems.push(`${who}: ${e.message}`)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && problems.push(`${who}: ${m.text().slice(0, 300)}`)); p.setDefaultTimeout(25_000); await p.goto(base + path); await p.waitForFunction(() => window.view?.fight); return p
}
const shot = (p, n) => p.screenshot({ path: `shots/e2e-${n}.png` })
try {
  const a = await open('pc', false); await a.waitForTimeout(2500); await shot(a, 'home'); await a.getByRole('button', { name: 'Make a room' }).click(); check(await a.getByRole('alert').isVisible(), 'a name is asked for'); await a.getByLabel('Your name').fill('Alex'); await a.getByRole('button', { name: 'Make a room' }).click(); await a.getByText('Room', { exact: false }).first().waitFor(); await a.getByText('Empty spot').first().waitFor(); const code = new URL(a.url()).searchParams.get('r'); ok('room ' + code)
  const d = await open('phone', true, '/?r=' + code); await d.waitForTimeout(600); await shot(d, 'phone-join'); await d.getByLabel('Your name').fill('Dad'); await d.getByRole('button', { name: 'Join room ' + code }).click(); await a.getByText('Dad').first().waitFor(); ok('both are in the room'); await a.waitForTimeout(300); await shot(a, 'lobby'); await shot(d, 'phone-lobby')
  await a.getByRole('button', { name: 'Start' }).click(); await d.getByLabel('Your weapon').waitFor(); await shot(d, 'phone-type'); const t = Date.now(); await a.getByLabel('Your weapon').fill(one); await a.getByRole('button', { name: 'Build it' }).click(); await d.getByLabel('Your weapon').fill(two); await shot(a, 'waiting'); await d.getByRole('button', { name: 'Build it' }).click()
  await a.locator('.card').waitFor({ timeout: 50_000 }); ok(`weapons made in ${((Date.now() - t) / 1000).toFixed(1)} s`); await a.waitForTimeout(1300); await shot(a, 'card1'); await shot(d, 'phone-card1'); await a.waitForTimeout(3600); await shot(a, 'card2'); await shot(d, 'phone-card2')
  await a.locator('.hud').waitFor(); for (let i = 1; i < 4; i++) { await a.waitForTimeout(1500); await shot(a, 'fight' + i); await shot(d, 'phone-fight' + i) }
  await Promise.all([a, d].map((p) => p.locator('.over').waitFor({ timeout: 60_000 }))); const w = await Promise.all([a, d].map((p) => p.evaluate(() => ({ w: window.view.fight.winner, t: window.view.fight.overAt, x: window.view.fight.f.map((f) => f.hp) })))); check(JSON.stringify(w[0]) === JSON.stringify(w[1]), 'both screens saw the same fight: ' + JSON.stringify(w[0])); await a.waitForTimeout(500); await shot(a, 'over'); await shot(d, 'phone-over'); console.log('  ' + (await a.locator('.over').innerText()).replace(/\n+/g, ' | '))
  await d.getByRole('button', { name: 'Next round' }).click(); await a.getByLabel('Your weapon').waitFor(); ok('next round starts'); await d.reload(); await d.waitForFunction(() => window.view); ok('reload does not break the page')
  check(!problems.length, 'no errors in the console')
} catch (e) { console.log(String(e).slice(0, 600)); process.exitCode = 1 } finally { if (problems.length) console.log(problems.join('\n')); await b.close() }
