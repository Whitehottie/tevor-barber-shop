// From the repo root with Node 24, run
// npm install --no-save --prefix supabase/tests @electric-sql/pglite@0.6.4
// node supabase/tests/signup-otp.test.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const db = new PGlite();
await db.exec(
  "create role anon; create role authenticated; create role service_role; create table profiles (role text);create function public.is_admin() returns boolean language sql as 'select false';",
);
for (
  const file of [
    'supabase/migrations/signup_email_otp.sql',
    'supabase/migrations/signup_email_otp.sql',
    'supabase/tests/signup_otp.sql',
  ]
) {
  try {
    await db.exec(readFileSync(file, 'utf8'));
    console.log('PASS', file);
  } catch (e) {
    console.error(e.message, e.where);
    throw e;
  }
}

import assert from 'node:assert/strict';
import { handleSignup } from '../functions/signup-otp/handler.ts';
import { mailDomain, normalizeEmail } from '../functions/signup-otp/email.ts';
// Exercise the actual handler and database. All outbound HTTP stays inside this test.
const config = {
  url: 'https://local.test',
  serviceKey: 'test-secret',
  from: 'shop@example.org',
  secret: crypto.randomUUID(),
  origins: ['https://app.test'],
  resendKey: 'test-send',
};
const outbox = [], accounts = [], email = 'client+1@school.edu.ph';
let dns = 'valid', mailFails = false, disabled = true;
globalThis.fetch = async (url, options) => {
  const path = new URL(url).pathname;
  const b = options.body ? JSON.parse(options.body) : null;
  if (path === '/auth/v1/settings') return Response.json({ disable_signup: disabled });
  if (path === '/dns-query') {
    if (dns === 'temporary') throw Error('offline');
    return Response.json({
      Status: 0,
      Answer: [{ type: 15, data: dns === 'valid' ? '0 mx.school.edu.ph.' : '0 .' }],
    });
  }
  if (path.startsWith('/rest/v1/rpc/')) {
    const fn = path.split('/').at(-1);
    const params = Object.keys(b).map((_, i) => '$' + (i + 1));
    const row = await db.query(
      'select public.' + fn + '(' + params.join(',') + ') as answer',
      Object.values(b),
    );
    return fn === 'signup_revoke' ? new Response(null, { status: 204 }) : Response.json(row.rows[0].answer);
  }
  if (path === '/emails') {
    if (mailFails) return Response.json({}, { status: 403 });
    assert.equal(options.headers.Authorization, 'Bearer test-send');
    const code = b.text.match(/\b[0-9]{6}\b/)[0];
    outbox.push(code);
    return Response.json({ id: 'test' });
  }
  if (path === '/auth/v1/admin/users') {
    accounts.push(b);
    return Response.json({ id: 'abc' });
  }
  throw Error('Unexpected route ' + path);
};
async function post(body, origin = 'https://app.test') {
  const res = await handleSignup(
    new Request('https://local.test/signup-otp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify(body),
    }),
    config,
  );
  return res.status === 403 ? { code: 'forbidden' } : await res.json();
}
assert.equal(normalizeEmail('Test+1@Campus.edu.ph '), 'test+1@campus.edu.ph');
assert.equal(normalizeEmail('t..o@example.com'), null);
assert.equal(
  await mailDomain('campus.edu.ph', async (h, t) => t === 'AAAA' ? [{ type: 28, data: '::1' }] : []),
  'valid',
);
const send = { action: 'send', email };
assert.equal((await post({ ...send, email: 'missing@' })).code, 'invalid_email');
assert.equal((await post(send, 'https://other.test')).code, 'forbidden');
assert.equal(
  (await post({ ...send, action: 'create_barber', name: 'Barber', password: 'abcdefg' })).code,
  'forbidden',
);
disabled = false;
assert.equal((await post(send)).code, 'not_configured');
disabled = true;
dns = 'invalid';
assert.equal((await post(send)).code, 'invalid_domain');
dns = 'temporary';
assert.equal((await post(send)).code, 'dns_temporary');
assert.equal(outbox.length, 0);
dns = 'valid';
const sent = await post(send);
assert.equal(sent.code, 'sent');
assert.equal(outbox.length, 1);
assert.equal((await post(send)).code, 'cooldown');
assert.equal(accounts.length, 0);
const verify = {
  action: 'verify',
  email,
  challenge: sent.challenge,
  password: 'test-secret',
  name: 'User',
  role: 'admin',
  otp: outbox[0],
};
assert.equal((await post({ ...verify, email: 'second@school.edu.ph' })).code, 'expired');
const wrong = outbox[0] === '123456' ? '000000' : '123456';
const failed = await Promise.all(Array.from({ length: 5 }, () => post({ ...verify, otp: wrong })));
assert.deepEqual(failed.map((f) => f.remaining).sort(), [0, 1, 2, 3, 4]);
assert.equal((await post(verify)).code, 'locked');
assert.equal(accounts.length, 0);
await db.exec("update signup_private.codes set sent_at=now()-interval '61 seconds'");
const next = await post(send);
assert.equal(next.code, 'sent');
assert.equal((await post(verify)).code, 'expired');
const correct = { ...verify, challenge: next.challenge, otp: outbox[1] };
const race = await Promise.all([post(correct), post(correct)]);
assert.deepEqual(race.map((r) => r.code).sort(), ['created', 'expired']);
assert.equal(accounts.length, 1);
assert.equal(accounts[0].email_confirm, true);
assert.equal(accounts[0].user_metadata.role, 'client');
mailFails = true;
assert.equal((await post({ ...send, email: 'other@school.edu.ph' })).code, 'delivery_failed');
console.log(
  'PASS handler + PostgreSQL: origin, input, disabled public signup, DNS, mail, authenticated role, cooldown, five attempts, resend, replay, single creation, delivery failure',
);
await db.close();
