import { formatIST } from '../issueEngine.js';
import { verifyAuthHeader, type AuthClaims } from '../auth.js';
import { verifySignature } from '../signature.js';
import type { ApiResponse, BetRecord, MyBetItem } from '../../shared/types.js';

export interface HandlerRequest {
  method: string;
  body: Record<string, unknown>;
  headers: Record<string, string | string[] | undefined>;
}

export interface HandlerResult<T = unknown> {
  status: number;
  json: ApiResponse<T>;
}

export function okResponse<T>(data: T): HandlerResult<T> {
  return {
    status: 200,
    json: {
      data,
      code: 0,
      msg: 'Succeed',
      msgCode: 0,
      serviceNowTime: formatIST(Date.now()),
    },
  };
}

export function errResponse(status: number, code: number, msg: string, msgCode = code): HandlerResult<null> {
  return {
    status,
    json: {
      data: null,
      code,
      msg,
      msgCode,
      serviceNowTime: formatIST(Date.now()),
    },
  };
}

export function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string | undefined {
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) {
      return Array.isArray(v) ? v[0] : v;
    }
  }
  return undefined;
}

export function requirePost(req: HandlerRequest): HandlerResult<null> | null {
  if (req.method.toUpperCase() !== 'POST') {
    return errResponse(405, 11, 'Method not allowed', 12);
  }
  return null;
}

export function requireAuthAndSig(
  req: HandlerRequest,
  options: { requireSig?: boolean } = {},
): { claims: AuthClaims } | { error: HandlerResult<null> } {
  const methodErr = requirePost(req);
  if (methodErr) return { error: methodErr };

  if (options.requireSig !== false) {
    const sig = typeof req.body.signature === 'string' ? req.body.signature : undefined;
    if (!verifySignature(req.body, sig)) {
      return { error: errResponse(200, 5, 'Wrong signature', 3) };
    }
  }

  const claims = verifyAuthHeader(getHeader(req.headers, 'authorization'));
  if (!claims) {
    return { error: errResponse(401, 4, 'No operation permission', 2) };
  }
  return { claims };
}

export function mapBetRow(
  row: BetRecord,
  index: number,
  options?: { selectLabel?: (raw: string) => string; includeGameType?: boolean },
): MyBetItem {
  const ketebida = Number(row.ketebida ?? 0);
  const fee = Math.round(ketebida * 0.02 * 100) / 100;
  const realAmount = Math.round((ketebida - fee) * 100) / 100;
  const isPending = row.ergebnis === null || row.ergebnis === undefined || row.ergebnis === '';
  const won = !isPending && row.phalaphala === 'gagner';

  return {
    orderNumber: index,
    issueNumber: row.kalaparichaya,
    amount: Number(row.menge ?? 0),
    betCount: Number(row.wettanzahl ?? 1),
    realAmount,
    fee,
    selectType: options?.selectLabel ? options.selectLabel(row.ojana) : row.ojana,
    state: isPending ? 2 : won ? 1 : 0,
    ...(options?.includeGameType ? { gameType: row.prakar } : {}),
    number: isPending ? null : row.ergebnis,
    profitAmount: isPending ? null : Number(row.sesabida ?? 0),
    premium: isPending ? null : row.zufallig,
    addTime: row.tiarikala,
  };
}
