import { ask, read } from '../../server/ai.ts'
export default { async fetch(req: Request, env: { AI: { run(m: string, i: unknown): Promise<unknown> } }) {
  const u = new URL(req.url), t = Date.now(); let r: any, out: unknown, err = ''
  const input: any = ask(u.searchParams.get('q') ?? 'sword'); if (u.searchParams.has('plain')) delete input.response_format
  try { r = await env.AI.run(u.searchParams.get('m')!, input); out = read(r) } catch (e) { err = String(e) }
  return Response.json({ ms: Date.now() - t, err, usage: r?.usage, out, raw: err ? JSON.stringify(r)?.slice(0, 600) : undefined })
} }
