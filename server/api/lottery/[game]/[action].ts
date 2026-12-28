import { dispatchLotteryRequest } from '../../../dispatcher.js';

interface VercelRequest {
  method?: string;
  query: Record<string, string | string[] | undefined>;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
}

interface VercelResponse {
  status(code: number): VercelResponse;
  json(data: unknown): void;
  setHeader(name: string, value: string): void;
}

/**
 * Copy this folder to `/api/lottery/[game]/[action].ts` in any Vercel project.
 * Handles POST /api/lottery/k3/*, /api/lottery/d5/*, /api/lottery/trx/*.
 */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  const game = Array.isArray(req.query.game) ? req.query.game[0] ?? '' : req.query.game ?? '';
  const action = Array.isArray(req.query.action) ? req.query.action[0] ?? '' : req.query.action ?? '';

  const body =
    typeof req.body === 'string'
      ? (JSON.parse(req.body || '{}') as Record<string, unknown>)
      : ((req.body ?? {}) as Record<string, unknown>);

  const result = await dispatchLotteryRequest(game, action, {
    method: req.method ?? 'POST',
    body,
    headers: req.headers,
  });

  res.status(result.status).json(result.json);
}
