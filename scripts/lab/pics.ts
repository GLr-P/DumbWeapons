// Only for trying picture models by hand: npx wrangler dev -c scripts/lab/pics.toml --port 5201. Never deployed.
// ?q=words: the whole way of the game, the text AI's idea and then its picture. ?look=description&aims=1: only the picture. ?raw=prompt: exactly this prompt.
import { idea, MODEL, type Ai } from '../../server/ai.ts'
import { paint, PAINTER } from '../../server/paint.ts'
export default { async fetch(req: Request, env: { AI: Ai }) {
  const p = new URL(req.url).searchParams, t = Date.now()
  try {
    if (p.has('raw')) { const f = new FormData(); f.append('prompt', p.get('raw')!); f.append('width', '768'); f.append('height', '768'); const r = new Response(f), o = await env.AI.run(PAINTER, { multipart: { body: r.body, contentType: r.headers.get('content-type') } }) as { image: string }; return Response.json({ ms: Date.now() - t, image: o.image }) }
    const o = p.has('look') ? null : await idea(p.get('q')!, (r) => env.AI.run(MODEL, r)), look = p.get('look') ?? o!.look, aims = o ? o.aims : p.has('aims'), b = await paint(env.AI, look, aims)
    let s = ''; for (const x of b) s += String.fromCharCode(x); return Response.json({ ms: Date.now() - t, look, aims, idea: o?.o, image: btoa(s) })
  } catch (e) { return Response.json({ ms: Date.now() - t, err: String(e) }) }
} }
