// Pictures from pics.ts (port 5201) for a few ideas, side by side: node scripts/lab/pics.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
const ideas = ['a trombone full of bees', 'a shovel', 'wifi router', 'a gun that shoots cats', 'divorce lawyer', 'garden gnome with a grudge', 'a fishing rod with a shark', 'haunted toilet seat']
const ask = i => `A funny handheld melee weapon made from: ${i}. One single solid object, seen exactly from the side, standing upright, with a sturdy handle at the bottom and the big funny part on top. The whole object is visible and centered. Chunky stylized 3D game prop, bright colors, soft even light, plain pure white background, no shadow, no text, no person, no hands.`
mkdirSync('shots/pics', { recursive: true })
const cells = await Promise.all(ideas.map(async (i, n) => {
  const r = await (await fetch('http://localhost:5201/?q=' + encodeURIComponent(ask(i)))).json()
  console.log(i, r.ms, 'ms', r.err ?? '')
  if (!r.image) return null
  const b = Buffer.from(r.image, 'base64')
  writeFileSync(`shots/pics/${n}.jpg`, b)
  return { input: await sharp(b).resize(400, 400).toBuffer(), left: n % 4 * 400, top: (n >> 2) * 400 }
}))
await sharp({ create: { width: 1600, height: 800, channels: 3, background: '#fff' } }).composite(cells.filter(Boolean)).jpeg().toFile('shots/pics.jpg')
