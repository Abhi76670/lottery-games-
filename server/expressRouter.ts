import { dispatchLotteryRequest, runSettlementCron } from './dispatcher.js';

interface NodeReq {
  method?: string;
  params: { game?: string; action?: string };
  body?: Record<string, unknown>;
  headers: Record<string, string | string[] | undefined>;
}

interface NodeRes {
  status(code: number): NodeRes;
  json(payload: unknown): void;
}

/**
 * Drop-in Express handler. Example usage:
 *   app.post('/api/lottery/:game/:action', expressLotteryHandler);
 *   app.post('/api/cron/settle', expressCronHandler);
 */
export async function expressLotteryHandler(req: NodeReq, res: NodeRes): Promise<void> {
  const game = String(req.params.game ?? '');
  const action = String(req.params.action ?? '');
  const result = await dispatchLotteryRequest(game, action, {
    method: req.method ?? 'POST',
    body: req.body ?? {},
    headers: req.headers,
  });
  res.status(result.status).json(result.json);
}

export async function expressCronHandler(req: NodeReq, res: NodeRes): Promise<void> {
  const expected = process.env.CRON_SECRET || '';
  const auth = Array.isArray(req.headers.authorization)
    ? req.headers.authorization[0]
    : req.headers.authorization;
  if (!expected || auth !== `Bearer ${expected}`) {
    res.status(401).json({ ok: false, error: 'Unauthorized' });
    return;
  }
  const summary = await runSettlementCron();
  res.status(200).json({ ok: true, summary });
}
