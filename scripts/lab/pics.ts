// Only for trying picture models by hand: npx wrangler dev -c scripts/lab/pics.toml --port 5201. Never deployed.
export default { async fetch(req: Request, env: { AI: { run(m: string, i: unknown): Promise<any> } }) {
  const u = new URL(req.url), t = Date.now(), form = new FormData()
  form.append('prompt', u.searchParams.get('q') ?? 'a sword'); form.append('width', '768'); form.append('height', '768')
  const r = new Response(form)
  try {
    const out = await env.AI.run('@cf/black-forest-labs/flux-2-klein-4b', { multipart: { body: r.body, contentType: r.headers.get('content-type') } })
    return Response.json({ ms: Date.now() - t, image: out.image })
  } catch (e) { return Response.json({ ms: Date.now() - t, err: String(e) }) }
} }
