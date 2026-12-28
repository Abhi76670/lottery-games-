import { runSettlementCron } from '../../dispatcher.js';

interface VercelRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status(code: number): VercelResponse;
  json(data: unknown): void;
}

/**
 * Copy to `/api/cron/settle.ts` in Vercel.
 * Triggered every minute by `vercel.json` cron with `Authorization: Bearer $CRON_SECRET`.
 */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const expected = process.env.CRON_SECRET || '';
  const authHeader = Array.isArray(req.headers.authorization)
    ? req.headers.authorization[0]
    : req.headers.authorization;

  if (!expected || authHeader !== `Bearer ${expected}`) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }

  try {
    const summary = await runSettlementCron();
    res.status(200).json({ ok: true, summary });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Settlement error';
    res.status(500).json({ ok: false, error: message });
  }
}
