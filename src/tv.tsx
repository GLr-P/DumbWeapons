// The big screen: a window with no controls that watches a room. Opens at /?tv (makes a room) or /?tv=ABCD.
import { useEffect, useState } from 'preact/hooks'
import { SEATS, WINS, type State } from '../shared/net.ts'
import { MIX, mode } from '../shared/modes.ts'
import { hue } from './render/view.ts'
import { hush, running, soundOn, wake } from './sfx.ts'

const q = new URLSearchParams(location.search)
export const TV = q.has('tv'), tvCode = /^[A-Za-z]{4}$/.test(q.get('tv') ?? '') ? q.get('tv')!.toUpperCase() : null
if (TV) document.documentElement.classList.add('tv')

/** Opens the big screen in its own window, on the second display when there is one and the browser lets us. */
export function openTv(code = '') {
  const w = window.open(`/?tv${code && '=' + code}`, 'dumbtv', 'popup,width=1280,height=720'); if (!w) { location.href = `/?tv${code && '=' + code}`; return }
  type Wide = { currentScreen: unknown; screens: { availLeft: number; availTop: number; availWidth: number; availHeight: number }[] }
  const g = window as unknown as { getScreenDetails?: () => Promise<Wide> }; if (!g.getScreenDetails || !(screen as unknown as { isExtended?: boolean }).isExtended) return
  g.getScreenDetails().then((d) => { const o = d.screens.find((s) => s !== d.currentScreen); if (o) { w.moveTo(o.availLeft, o.availTop); w.resizeTo(o.availWidth, o.availHeight) } }).catch(() => 0)
}

/** Two windows on one computer would play every sound twice. While the big screen has sound, the other one is silent and draws less. */
export function shareSound(calm: (on: boolean) => void) {
  if (typeof BroadcastChannel === 'undefined') return
  const c = new BroadcastChannel('dumb.tv')
  if (TV) { const say = () => c.postMessage(soundOn() && running() ? 'loud' : 'on'); setInterval(say, 1000); addEventListener('pagehide', () => c.postMessage('off')); return }
  let t: ReturnType<typeof setTimeout>; const off = () => { hush(false); calm(false) }
  c.onmessage = (e) => { clearTimeout(t); if (e.data === 'off') return off(); hush(e.data === 'loud'); calm(true); t = setTimeout(off, 4000) }
}

/** Keeps the screen on, hides the mouse, and asks for the one click a browser wants before it plays sound. */
export function Remote() {
  const [ok, setOk] = useState(false), [full, setFull] = useState(false)
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>; const root = document.documentElement, move = () => { root.classList.remove('idle'); clearTimeout(t); t = setTimeout(() => root.classList.add('idle'), 2500) }
    const awake = () => { if (!document.hidden) void (navigator as { wakeLock?: { request(k: 'screen'): Promise<unknown> } }).wakeLock?.request('screen').catch(() => 0) }
    const go = () => { wake(); setTimeout(() => setOk(running()), 200) }, fs = () => setFull(!!document.fullscreenElement)
    move(); awake(); go(); addEventListener('mousemove', move); addEventListener('pointerdown', go); addEventListener('keydown', go); document.addEventListener('visibilitychange', awake); document.addEventListener('fullscreenchange', fs)
    return () => { clearTimeout(t); removeEventListener('mousemove', move); removeEventListener('pointerdown', go); removeEventListener('keydown', go); document.removeEventListener('visibilitychange', awake); document.removeEventListener('fullscreenchange', fs) }
  }, [])
  const toggle = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.().catch(() => 0) }
  return <button class={'full' + (ok ? '' : ' ask')} onClick={toggle}>{full ? 'Exit full screen' : ok ? 'Full screen' : 'Click for sound and full screen'}</button>
}

function Code({ url }: { url: string }) {
  const [d, setD] = useState<[number, string]>([0, ''])
  useEffect(() => { void import('qrcode-generator').then((m) => { const c = m.default(0, 'M'); c.addData(url); c.make(); const n = c.getModuleCount(); let p = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (c.isDark(y, x)) p += `M${x + 3} ${y + 3}h1v1h-1z`; setD([n + 6, p]) }) }, [url])
  return <svg class="qr" viewBox={`0 0 ${d[0] || 1} ${d[0] || 1}`} role="img" aria-label="Code to scan with a phone" shape-rendering="crispEdges"><path d={d[1]} fill="#0b0d0d" /></svg>
}
export const Score = ({ s }: { s: State }) => <ul class="score">{s.seats.map((x, i) => x && <li key={i} style={{ '--c': hue(x.look) }}><b>{x.name}</b><span class="pips">{Array.from({ length: WINS }, (_, k) => <i key={k} class={k < x.wins ? 'on' : ''} />)}</span></li>)}</ul>

export function TvLobby({ s }: { s: State }) {
  const n = s.seats.filter(Boolean).length
  return <main class="tvlobby">
    <h1>Dumb Weapons</h1>
    <div class="join"><Code url={`${location.origin}/?r=${s.code}`} /><div><p>Scan to join, or go to</p><p class="url">{location.host}</p><p>Room code</p><p class="big">{s.code}</p></div></div>
    <ol>{Array.from({ length: SEATS }, (_, i) => { const x = s.seats[i]; return <li key={i} class={x ? '' : 'empty'} style={x ? { '--c': hue(x.look) } : {}}><i class="dot" />{x?.name ?? 'Empty spot'}</li> })}</ol>
    <p class="game"><b>{(s.choice === MIX.id ? MIX : mode(s.choice)).name}</b>{(s.choice === MIX.id ? MIX : mode(s.choice)).text}</p>
    <p>{n < 2 ? 'Needs 2 fighters' : `${s.seats[s.host]?.name ?? 'Someone'} starts the match`}</p>
  </main>
}
