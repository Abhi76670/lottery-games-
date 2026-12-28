import { createHmac, timingSafeEqual } from 'node:crypto';

export interface AuthClaims {
  id: number;
  mobile?: string;
  exp?: number;
  [key: string]: unknown;
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64').toString('utf8');
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function getJwtSecret(): string {
  const secret = process.env.APP_JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('APP_JWT_SECRET env var is missing or too short');
  }
  return secret;
}

/** Issues an HS256 JWT compatible with Yaarwin's PHP `generate_jwt()`. */
export function signJwt(claims: AuthClaims, ttlSeconds = 86400 * 7): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const exp = claims.exp ?? Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = base64UrlEncode(JSON.stringify({ ...claims, exp }));
  const signingInput = `${header}.${payload}`;
  const sig = base64UrlEncode(createHmac('sha256', getJwtSecret()).update(signingInput).digest());
  return `${signingInput}.${sig}`;
}

/** Verifies an HS256 Bearer JWT using timingSafeEqual. */
export function verifyAuthHeader(authHeader?: string | null): AuthClaims | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts as [string, string, string];
  let secret: string;
  try {
    secret = getJwtSecret();
  } catch {
    return null;
  }

  const expectedSig = base64UrlEncode(
    createHmac('sha256', secret).update(`${headerB64}.${payloadB64}`).digest(),
  );
  const a = Buffer.from(expectedSig, 'utf8');
  const b = Buffer.from(sigB64, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const claims = JSON.parse(base64UrlDecode(payloadB64)) as AuthClaims;
    if (typeof claims.exp === 'number' && claims.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    const userId = Number(claims.id);
    if (!Number.isFinite(userId) || userId <= 0) return null;
    return { ...claims, id: userId };
  } catch {
    return null;
  }
}
