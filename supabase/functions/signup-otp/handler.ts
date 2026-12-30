import { mailDomain, normalizeEmail } from './email.ts';

export type Config = {
  url: string;
  serviceKey: string;
  secret: string;
  resendKey: string;
  from: string;
  origins: string[];
};

const encoder = new TextEncoder();
async function mac(secret: string, fields: string[]) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const bytes = await crypto.subtle.sign('HMAC', key, encoder.encode(JSON.stringify(fields)));
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function generateCode() {
  const value = new Uint32Array(1);
  // Reject the incomplete last bucket rather than biasing the first digits.
  do {
    crypto.getRandomValues(value);
  } while (value[0] >= 4294000000);
  return String(value[0] % 1000000).padStart(6, '0');
}

export async function handleSignup(request: Request, config: Config) {
  const origin = request.headers.get('origin') ?? '';
  if (origin && !config.origins.includes(origin)) return new Response(null, { status: 403 });
  const headers = {
    'Access-Control-Allow-Origin': origin || 'null',
    'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  };
  const reply = (status: number, code: string, extra = {}) =>
    Response.json({ code, ...extra }, { headers, status });
  if (request.method === 'OPTIONS') return new Response(null, { headers, status: 204 });
  if (request.method !== 'POST') return reply(405, 'invalid_request');
  if (!config.url || !config.serviceKey || config.secret.length < 32 || !config.from || !config.resendKey) {
    return reply(503, 'not_configured');
  }

  async function api(path: string, body?: object, token = config.serviceKey) {
    return await fetch(config.url + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        apikey: config.serviceKey,
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10000),
    });
  }
  async function rpc(name: string, body: object) {
    const response = await api('/rest/v1/rpc/signup_' + name, body);
    if (!response.ok) throw new Error('Database unavailable');
    return name === 'revoke' ? null : await response.json();
  }

  if (
    !request.headers.get('content-type')?.startsWith('application/json') ||
    Number(request.headers.get('content-length')) > 8192
  ) return reply(400, 'invalid_request');
  const input = await request.json().catch(() => null);
  const email = normalizeEmail(input?.email);
  if (!email) return reply(400, 'invalid_email');
  const { action, password, challenge, otp } = input;
  if (!['send', 'verify', 'create_barber'].includes(action)) return reply(400, 'invalid_request');

  try {
    // Native public signup must stay disabled. Only the backend can create accounts.
    const settings = await api('/auth/v1/settings');
    if (!settings.ok || (await settings.json()).disable_signup !== true) return reply(503, 'not_configured');
    const address = await mac(config.secret, ['address', email]);
    const domain = email.split('@')[1];

    if (action === 'send') {
      const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
      const source = await mac(config.secret, ['source', ip]);
      if (await rpc('allow_send', { p_source: source }) !== true) return reply(429, 'slow_down');
      const dns = await mailDomain(domain);
      if (dns === 'temporary') return reply(503, 'dns_temporary');
      if (dns === 'invalid') return reply(422, 'invalid_domain');

      const id = crypto.randomUUID();
      const code = generateCode();
      const digest = await mac(config.secret, ['code', email, id, code]);
      const params = { p_address: address, p_challenge: id };
      const wait = await rpc('issue', { ...params, p_mac: digest });
      if (wait !== 0) return reply(429, 'cooldown', { retryAfter: wait });
      const sent = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + config.resendKey,
          'Content-Type': 'application/json',
          'Idempotency-Key': id,
        },
        body: JSON.stringify({
          from: config.from,
          to: [email],
          subject: 'Verify your Tevor’s BarberShop account',
          text: 'Your verification code is ' + code +
            '. It expires in 5 minutes. Do not share this code. If you did not sign up, ignore this email.',
        }),
        signal: AbortSignal.timeout(10000),
      }).catch(() => null);
      if (!sent?.ok) {
        await rpc('revoke', params);
        return reply(503, 'delivery_failed', { retryAfter: 60 });
      }
      return reply(200, 'sent', { challenge: id, retryAfter: 60 });
    }

    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
    if (!name || name.length > 120 || phone.length > 40) return reply(400, 'invalid_profile');
    if (typeof password !== 'string' || password.length < 6 || password.length > 256) {
      return reply(400, 'invalid_password');
    }

    const barber = action === 'create_barber';
    if (barber) {
      // Admin provisioning is separate from public signup. Trust neither role nor user ID from the browser.
      const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
      if (!token) return reply(403, 'forbidden');
      const identity = await api('/auth/v1/user', undefined, token);
      if (!identity.ok) return reply(403, 'forbidden');
      const { id } = await identity.json();
      const profile = await api('/rest/v1/profiles?select=role&id=eq.' + encodeURIComponent(id));
      if (!profile.ok || (await profile.json())[0]?.role !== 'admin') return reply(403, 'forbidden');
      const dns = await mailDomain(domain);
      if (dns !== 'valid') {
        return dns === 'temporary' ? reply(503, 'dns_temporary') : reply(422, 'invalid_domain');
      }
    } else {
      if (
        typeof challenge !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(challenge) ||
        typeof otp !== 'string' || !/^\d{6}$/.test(otp)
      ) return reply(400, 'invalid_code');
      const digest = await mac(config.secret, ['code', email, challenge, otp]);
      const result = await rpc('consume', { p_address: address, p_challenge: challenge, p_mac: digest });
      if (result.status !== 'verified') return reply(422, result.status, { remaining: result.remaining });
    }

    const created = await api('/auth/v1/admin/users', {
      email,
      password,
      email_confirm: !barber,
      user_metadata: { name, phone, role: barber ? 'provider' : 'client' },
    });
    if (!created.ok) {
      const failure = await created.json().catch(() => ({}));
      if (
        ['email_exists', 'user_already_exists'].includes(failure.error_code) ||
        /already.*registered/i.test(failure.msg ?? '')
      ) {
        return reply(409, 'already_registered');
      }
      if (failure.error_code === 'weak_password') return reply(422, 'weak_password');
      return reply(503, 'creation_failed');
    }
    if (barber) {
      const user = await created.json();
      const confirmation = await api('/auth/v1/resend', { type: 'signup', email }).catch(() => null);
      return reply(200, 'created', { id: user.id, confirmationSent: !!confirmation?.ok });
    }
    return reply(200, 'created');
  } catch {
    return reply(503, 'unavailable');
  }
}
