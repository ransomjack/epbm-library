// The sign-in email: a 6-digit code and a one-tap link. Sent through Resend (https://resend.com).

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function sendSignIn(env, { to, name, code, link, minutes }) {
  const hi = name ? `Hi ${name},` : 'Hi,';
  const subject = `${code} is your EPBM Library sign-in code`;
  const text = [
    hi, '',
    `Your sign-in code is ${code}`, '',
    'Type it on the sign-in page, or open this link to sign in:',
    link, '',
    `The code and the link work once, for the next ${minutes} minutes.`,
    "If you didn't ask to sign in, you can ignore this email.", '',
    'EPBM Library',
  ].join('\n');
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#FDFCF9">
<div style="max-width:480px;margin:0 auto;padding:32px 24px;font-family:Georgia,'Times New Roman',serif;color:#1A1C1E">
<p style="margin:0 0 24px;font-size:20px;font-weight:600">EPBM Library</p>
<p style="margin:0 0 16px;font:16px/1.5 Arial,sans-serif;color:#2E3135">${esc(hi)}</p>
<p style="margin:0 0 8px;font:16px/1.5 Arial,sans-serif;color:#2E3135">Your sign-in code is</p>
<p style="margin:0 0 24px;font:700 34px/1.2 Arial,sans-serif;letter-spacing:6px;color:#1F5F4A">${esc(code)}</p>
<p style="margin:0 0 16px;font:16px/1.5 Arial,sans-serif;color:#2E3135">Type it on the sign-in page, or tap the button:</p>
<p style="margin:0 0 28px"><a href="${esc(link)}" style="display:inline-block;padding:12px 22px;border-radius:8px;background:#1F5F4A;color:#FFFFFF;font:600 15px Arial,sans-serif;text-decoration:none">Sign in to EPBM Library</a></p>
<p style="margin:0;font:13px/1.5 Arial,sans-serif;color:#5B6066">The code and the link work once, for the next ${minutes} minutes. If you didn't ask to sign in, you can ignore this email.</p>
</div></body></html>`;

  if (env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM || 'EPBM Library <library@abhinavroy.us>', to: [to], subject, text, html }),
    });
    if (!r.ok) throw new Error('mail ' + r.status + ' ' + (await r.text()).slice(0, 200));
    return;
  }
  if (env.DEV_MAIL === 'log') { console.log(`[dev mail] to=${to} code=${code} link=${link}`); return; }
  throw new Error('no mail provider');
}
