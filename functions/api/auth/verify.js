// GET  /api/auth/verify?t=...  the link in the email. It opens a small page that confirms the
//      sign-in with a POST, so email scanners that open links in advance don't use it up.
// POST /api/auth/verify { t }  signs in.
import { db, enabled, json, fail, sameOrigin, body, sha, finishLogin, pub } from '../../../server/lib.js';

const page = (t) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Signing in · EPBM Library</title>
<style>body{margin:0;font:17px/1.5 Georgia,serif;background:#FDFCF9;color:#1A1C1E}main{max-width:460px;margin:18vh auto 0;padding:0 24px}h1{font-weight:500;font-size:30px;margin:0 0 12px}p{color:#2E3135}a,button{display:inline-block;margin-top:8px;padding:12px 20px;border:0;border-radius:8px;background:#1F5F4A;color:#fff;font:600 15px system-ui,sans-serif;text-decoration:none;cursor:pointer}@media (prefers-color-scheme:dark){body{background:#16191D;color:#EFEDE8}p{color:#D7D4CE}}</style></head>
<body><main><h1 id="h">Signing you in…</h1><p id="p">One moment.</p>
<noscript><form method="post"><input type="hidden" name="t" value="${t}"><button>Sign in</button></form></noscript>
<p id="a" hidden><a href="/signin/">Go to sign in</a></p></main>
<script>
fetch('/api/auth/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ t: ${JSON.stringify(t)} }) })
  .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
  .then(function (r) {
    if (r.ok) { try { localStorage.setItem('acct', JSON.stringify({ e: r.j.user.email, n: r.j.user.name, fresh: 1 })); } catch (e) {} location.replace(r.j.next || '/shelf/'); return; }
    document.getElementById('h').textContent = 'This link has expired';
    document.getElementById('p').textContent = (r.j && r.j.error) || 'Sign-in links work once, for 15 minutes. Ask for a new one.';
    document.getElementById('a').hidden = false;
  }, function () { document.getElementById('p').textContent = 'No connection. Check your internet and open the link again.'; });
</script></body></html>`;

export async function onRequestGet({ request }) {
  const t = new URL(request.url).searchParams.get('t') || '';
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(t)) return Response.redirect(new URL('/signin/', request.url).href, 302);
  return new Response(page(t), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}

export async function onRequestPost({ request, env }) {
  if (!enabled(env)) return fail('Sign-in is not switched on yet.', 503);
  if (!sameOrigin(request)) return fail('Not allowed.', 403);
  let t = '';
  if ((request.headers.get('content-type') || '').includes('json')) { const b = await body(request); t = (b && b.t) || ''; }
  else { const f = await request.formData(); t = String(f.get('t') || ''); }
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(t)) return fail('This link isn’t valid.', 400);
  const d = await db(env);
  const login = await d.prepare('SELECT * FROM logins WHERE id = ? AND used_at IS NULL AND expires_at > ?').bind(await sha(t), Date.now()).first();
  if (!login) return fail('This link has expired or was already used. Ask for a new one.', 410);
  const { user, cookie } = await finishLogin(d, login, request);
  if (!(request.headers.get('content-type') || '').includes('json')) {
    // Sign-in without JavaScript: set the cookie and go on to the page.
    return new Response(null, { status: 303, headers: { location: login.next, 'set-cookie': cookie } });
  }
  return json({ ok: true, user: pub(user), next: login.next }, 200, { 'set-cookie': cookie });
}
