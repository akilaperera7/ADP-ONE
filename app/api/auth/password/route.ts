import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {AppError} from '@/lib/fitness/repository';
import {
  authenticate, authConfig, checkOrigin, clearCookies, jsonResponse, provider, readBody, withStagingAccount,
} from '@/lib/fitness/server-auth';

export const dynamic = 'force-dynamic';
const endpoint = '/api/auth/password';
const cookie = 'adp_password_flow';
const cookieAttributes = `Path=${endpoint}; Secure; HttpOnly; SameSite=Strict`;
const expired = `${cookie}=; ${cookieAttributes}; Max-Age=0`;
const invalid = 'This link is invalid, expired or already used. Request a new reset link or ask for a fresh invitation.';
const invalidLink = {error: invalid, code: 'invalid_link'};
const limited = 'Too many requests. Wait before trying again.';
const unavailable = 'Account service is temporarily unavailable. Please retry.';
const nonce = z.string().uuid();
const input = z.discriminatedUnion('action', [
  z.object({action: z.literal('forgot'), email: z.string().trim().email().max(254)}),
  z.object({action: z.literal('verify'), type: z.enum(['invite', 'recovery']),
    tokenHash: z.string().regex(/^[A-Za-z0-9_-]{20,128}$/)}),
  z.object({action: z.literal('update'), nonce, password: z.string().min(12).max(128),
    confirmation: z.string().max(128)}),
  z.object({action: z.literal('finish'), nonce}),
]);

function rateLimited(result: Awaited<ReturnType<typeof provider>>) {
  return result.status === 429 || ['over_email_send_rate_limit', 'over_request_rate_limit'].includes(result.data?.error_code);
}

function upstreamError(result: Awaited<ReturnType<typeof provider>>) {
  if (rateLimited(result)) {
    throw new AppError(limited, 429);
  }
  if (result.status >= 500) throw new AppError(unavailable, 503);
}

function callback(request: Request) {
  const values = env as unknown as {APP_ORIGIN?: string; ADP_LOCAL_QA?: string};
  const origin = new URL(request.url).origin;
  // Outbound mail uses only the configured origin. Loopback is for isolated QA.
  const allowed = values.APP_ORIGIN === origin
    && (origin.startsWith('https://') || (values.ADP_LOCAL_QA === '1' && /^http:\/\/127\.0\.0\.1:\d+$/.test(origin)));
  if (!allowed) throw new AppError(unavailable, 503);
  return origin + '/auth/password';
}

export async function POST(request: Request) {
  return withStagingAccount(request, async () => {
    let cookies: string[] = [];
    try {
      checkOrigin(request);
      if (request.headers.get('origin') !== new URL(request.url).origin) {
        throw new AppError('Request origin is not allowed.', 403);
      }
      const parsed = input.safeParse(await readBody(request));
      if (!parsed.success) return jsonResponse({error: 'Check the link or the details you entered.'}, 400);
      const value = parsed.data;
      if (value.action === 'forgot') cookies = (await authenticate(request)).cookies;
      if (!authConfig(request)) throw new AppError(unavailable, 503);

      if (value.action === 'forgot') {
        const redirect = encodeURIComponent(callback(request));
        const result = await provider('recover?redirect_to=' + redirect, {
          method: 'POST', body: {email: value.email.toLowerCase()},
        });
        if (rateLimited(result)) throw new AppError(limited, 429);
        // Delivery and account eligibility are private. Return the same acknowledgement.
        return jsonResponse({ok: true}, 200, cookies);
      }

      if (value.action === 'verify') {
        const result = await provider('verify', {method: 'POST', body: {
          type: value.type, token_hash: value.tokenHash,
        }});
        upstreamError(result);
        const token = result.data?.access_token;
        if (!result.ok || typeof token !== 'string' || !/^[\w.-]{1,3500}$/.test(token)) {
          return jsonResponse(invalidLink, 400);
        }
        const id = crypto.randomUUID();
        // Keep only the access token. This session cannot be refreshed by the app.
        return jsonResponse({nonce: id}, 200, [`${cookie}=${id}.${token}; ${cookieAttributes}; Max-Age=600`]);
      }

      const prefix = cookie + '=' + value.nonce + '.';
      const token = request.headers.get('cookie')?.split(';').map(part => part.trim())
        .find(part => part.startsWith(prefix))?.slice(prefix.length);
      if (!token || !/^[\w.-]{1,3500}$/.test(token)) return jsonResponse(invalidLink, 400);

      if (value.action === 'update') {
        if (value.password !== value.confirmation) throw new AppError('Passwords do not match.');
        const result = await provider('user', {method: 'PUT', token, body: {password: value.password}});
        upstreamError(result);
        if ([401, 403].includes(result.status)) return jsonResponse(invalidLink, 400, [expired]);
        if (!result.ok) {
          throw new AppError(result.data?.error_code === 'same_password'
            ? 'Choose a password different from your current password.'
            : 'Choose a different password that meets the password requirements.');
        }
      }

      // Revoke refresh sessions and require a fresh password sign-in.
      // An interrupted logout can be retried without submitting the password again.
      try {
        const result = await provider('logout?scope=global', {method: 'POST', token});
        if (!result.ok && ![401, 404].includes(result.status)) throw new Error();
      } catch {
        return jsonResponse({finishRequired: true}, 503, clearCookies());
      }
      return jsonResponse({ok: true}, 200, [expired, ...clearCookies()]);
    } catch (error) {
      if (error instanceof AppError) return jsonResponse({error: error.message}, error.status, cookies);
      return jsonResponse({error: unavailable}, 503, cookies);
    }
  });
}
