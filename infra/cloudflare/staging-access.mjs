const provider = 'https://zixwcuzqwgekdhsgrqpx.supabase.co';
const keyCache = new Map();
const keyLifetime = 60_000;
const tokenLimit = 8192;

function decode(segment) {
  if (!/^[A-Za-z0-9_-]+$/.test(segment)) throw new Error('Invalid JWT segment.');
  return Uint8Array.from(atob(segment.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
}

function readJson(segment) {
  return JSON.parse(new TextDecoder().decode(decode(segment)));
}

async function accessKeys(issuer) {
  const now = Date.now();
  const cached = keyCache.get(issuer);
  if (cached && now < cached.expires) return cached.keys;

  const reply = await fetch(issuer + '/cdn-cgi/access/certs', {
    redirect: 'manual',
    signal: AbortSignal.timeout(5000),
  });
  if (!reply.ok) throw new Error('Access keys unavailable.');
  const { keys } = await reply.json();
  const imported = new Map(await Promise.all(keys.filter(key =>
    key.kty === 'RSA' && typeof key.kid === 'string' && (!key.alg || key.alg === 'RS256')
  ).map(async key => [
    key.kid,
    await crypto.subtle.importKey('jwk', key, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']),
  ])));
  // Cache completed crypto keys, without sharing request-bound fetches.
  keyCache.set(issuer, { expires: now + keyLifetime, keys: imported });
  return imported;
}

function validConfig(request, env) {
  return request.url.length <= 16384 && new URL(request.url).origin === env.APP_ORIGIN &&
    /^https:\/\/adp-one-staging\.[a-z0-9-]+\.workers\.dev$/.test(env.APP_ORIGIN) &&
    env.ADP_STAGING_INVITE_ONLY === '1' && env.SUPABASE_URL === provider &&
    !!env.SUPABASE_PUBLISHABLE_KEY && !!env.DB && !!env.ASSETS &&
    !['BUCKET', 'CONNECTORS', 'CUSTOMER_HTTP_COURSE_SCANNER',
      'ADP_LOCAL_QA', 'ADP_IPHONE_QA_KEY', 'SUPABASE_SERVICE_ROLE_KEY'].some(name => name in env);
}

async function verifiedBasic(request, stored) {
  const match = /^Basic ([a-z0-9+/]+={0,2})$/i.exec(request.headers.get('Authorization') ?? '');
  if (!match || match[1].length > 160) return false;
  let credentials;
  try { credentials = atob(match[1]); } catch { return false; }
  if (!/^tester[12]:[A-Za-z0-9_-]{43}$/.test(credentials)) return false;
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(credentials)));
  const hex = Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
  let accepted = 0;
  for (const candidate of stored) {
    let mismatch = 0;
    for (let i = 0; i < hex.length; i++) mismatch |= hex.charCodeAt(i) ^ candidate.charCodeAt(i);
    accepted |= Number(mismatch === 0);
  }
  return accepted === 1;
}

async function verifiedAccess(request, env) {
  const issuer = env.CF_ACCESS_ISSUER;
  const audience = env.CF_ACCESS_AUD;
  const allowed = (env.CF_ACCESS_EMAILS ?? '').split(',').map(email => email.trim().toLowerCase()).filter(Boolean);
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
      !/^[a-f0-9]{64}$/i.test(audience) || !allowed.length) return false;

  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token || token.length > tokenLimit) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [headerPart, claimsPart, signature] = parts;
  const header = readJson(headerPart);
  const claims = readJson(claimsPart);
  const now = Math.floor(Date.now() / 1000);
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || header.crit !== undefined ||
      claims.iss !== issuer || claims.type !== 'app' ||
      !Array.isArray(claims.aud) || !claims.aud.includes(audience) ||
      !Number.isInteger(claims.exp) || claims.exp <= now ||
      !Number.isInteger(claims.iat) || claims.iat > now + 30 ||
      (claims.nbf !== undefined && (!Number.isInteger(claims.nbf) || claims.nbf > now)) ||
      typeof claims.email !== 'string' || !allowed.includes(claims.email.toLowerCase())) {
    return false;
  }
  const key = (await accessKeys(issuer)).get(header.kid);
  return !!key && crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decode(signature),
    new TextEncoder().encode(headerPart + '.' + claimsPart));
}

function denied() {
  return new Response('Forbidden', { status: 403, headers: { 'Cache-Control': 'private, no-store', 'X-ADP-Staging-Ingress': 'denied' } });
}

export function protectStaging(application) {
  return {
    ...application,
    async scheduled(_controller, env, ctx) {
      // Deployed code is inert until the owner enables the flag and adds a cron trigger.
      if (env.STAGING_REMINDERS_ENABLED !== '1') return;
      if (!env.APP_ORIGIN || !env.REMINDER_SECRET || !env.VAPID_PRIVATE_KEY || !env.VAPID_PUBLIC_KEY) {
        throw new Error('Scheduled reminders are not configured.');
      }
      const request = new Request(new URL('/api/reminders', env.APP_ORIGIN), {
        method: 'POST',
        headers: {authorization: 'Bearer ' + env.REMINDER_SECRET},
      });
      if (!validConfig(request, env)) throw new Error('Invalid staging reminders configuration.');
      // Dispatch directly to the application, not to the public endpoint or through ingress.
      const response = await application.fetch(request, env, ctx);
      await response.body?.cancel();
      if (!response.ok) throw new Error('Scheduled reminders failed: ' + response.status);
    },
    async fetch(request, env, ctx) {
      try {
        if (!validConfig(request, env)) return denied();
        if (env.STAGING_INGRESS === 'basic') {
          const hashes = (env.STAGING_BASIC_SHA256 ?? '').split(',');
          if (hashes.length !== 2 || hashes[0] === hashes[1] ||
              hashes.some(hash => !/^[a-f0-9]{64}$/.test(hash))) return denied();
          if (!await verifiedBasic(request, hashes)) {
            return new Response('Authentication required', {
              status: 401,
              headers: { 'WWW-Authenticate': 'Basic realm="ADP One staging"', 'Cache-Control': 'private, no-store', 'X-ADP-Staging-Ingress': 'denied' },
            });
          }
          const headers = new Headers(request.headers);
          headers.delete('Authorization');
          request = new Request(request, { headers });
        } else if (env.STAGING_INGRESS === 'access') {
          if (!await verifiedAccess(request, env)) return denied();
        } else if (env.STAGING_INGRESS !== 'application') {
          return denied();
        }
      } catch {
        return denied();
      }
      const path = new URL(request.url).pathname;
      let response;
      if (['GET', 'HEAD'].includes(request.method) && path !== '/api' && !path.startsWith('/api/')) {
        response = await env.ASSETS.fetch(request);
      }
      if (!response || response.status === 404) {
        response?.body?.cancel().catch(() => {});
        response = await application.fetch(request, env, ctx);
      }
      const privateResponse = new Response(response.body, response);
      privateResponse.headers.set('Cache-Control', 'private, no-store');
      // Set after dispatch; application headers cannot impersonate the ingress result.
      privateResponse.headers.set('X-ADP-Staging-Ingress', 'accepted');
      return privateResponse;
    },
  };
}
