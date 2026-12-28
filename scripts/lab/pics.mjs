// The whole way from typed words to a picture (pics.ts on port 5201): node scripts/lab/pics.mjs name "idea" "idea"...   Into shots/pics/name-0.jpg and shots/pics-name.jpg. About 104 neurons each, plus 30 for the idea.
import { mkdirSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
const [name, ...ideas] = process.argv.slice(2)
mkdirSync('shots/pics', { recursive: true })
const cells = await Promise.all(ideas.map(async (i, n) => {
  const { image, ...r } = await (await fetch('http://localhost:5201/?q=' + encodeURIComponent(i))).json()
  console.log(i, JSON.stringify(r)); writeFileSync(`shots/pics/${name}-${n}.json`, JSON.stringify(r)); if (!image) return null
  const b = Buffer.from(image, 'base64'); writeFileSync(`shots/pics/${name}-${n}.jpg`, b); return { input: await sharp(b).resize(400, 400).toBuffer(), left: n % 4 * 400, top: (n >> 2) * 400 }
}))
await sharp({ create: { width: 1600, height: Math.ceil(ideas.length / 4) * 400, channels: 3, background: '#fff' } }).composite(cells.filter(Boolean)).jpeg().toFile(`shots/pics-${name}.jpg`)
