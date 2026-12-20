// Cloudflare Worker cron: starts the "Deploy www" GitHub workflow every hour, because GitHub's own
// schedule often runs hours late on quiet repos (scheduled posts then go live late).
// Secret: GH_TOKEN = fine-grained GitHub token, repository tbbcom/garden only, permission "Actions: Read and write".
// Deployed as Worker "hgl-deploy-cron" with cron "41 * * * *". Its URL only shows a short note; it never triggers anything.
const URL_DISPATCH = 'https://api.github.com/repos/tbbcom/garden/actions/workflows/deploy-www.yml/dispatches';

async function dispatch(env) {
  if (!env.GH_TOKEN) return { ok: false, status: 0, note: 'GH_TOKEN secret is not set' };
  const r = await fetch(URL_DISPATCH, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.GH_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'hgl-deploy-cron' },
    body: JSON.stringify({ ref: 'main' }),
  });
  return { ok: r.status === 204, status: r.status, note: r.status === 204 ? 'dispatched' : (await r.text()).slice(0, 200) };
}

export default {
  async scheduled(event, env, ctx) {
    const res = await dispatch(env);
    console.log(JSON.stringify({ cron: event.cron, ...res }));
    if (!res.ok) throw new Error(`Deploy dispatch failed: ${res.status} ${res.note}`);
  },
  async fetch() {
    return new Response('hgl-deploy-cron: starts Deploy www hourly at :41. Nothing to see here.\n', { headers: { 'Content-Type': 'text/plain' } });
  },
};
