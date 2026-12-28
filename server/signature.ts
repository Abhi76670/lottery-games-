import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Computes uppercase MD5 signature matching Yaarwin's webapi protocol.
 * Keys must be sorted alphabetically and exclude `signature` and `timestamp`.
 */
export function signPayload(payload: Record<string, string | number>): string {
  const sortedEntries = Object.keys(payload)
    .filter((k) => k !== 'signature' && k !== 'timestamp' && payload[k] !== undefined)
    .sort()
    .map((k) => `"${k}":${JSON.stringify(payload[k])}`);
  const raw = `{${sortedEntries.join(',')}}`;
  return createHash('md5').update(raw, 'utf8').digest('hex').toUpperCase();
}

export function verifySignature(
  payload: Record<string, unknown>,
  providedSignature?: string,
): boolean {
  if (process.env.ALLOW_UNSIGNED_LOCAL_DEV === 'true' && process.env.NODE_ENV !== 'production') {
    return true;
  }
  if (!providedSignature) return false;

  const clean: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (k === 'signature' || k === 'timestamp') continue;
    if (typeof v === 'string' || typeof v === 'number') {
      clean[k] = v;
    }
  }
  const expected = signPayload(clean);
  const actual = providedSignature.trim().toUpperCase();
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(actual, 'utf8'));
}
