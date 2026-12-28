import { getGameConfig } from '../shared/constants.js';
import type { BetRecord, GameTableMap } from '../shared/types.js';

export interface SupabaseResultRow {
  id?: number;
  kalaparichaya: string;
  phalitansa: string | null;
  phalitansadaprakara: string | null;
  bele: string | null;
  banna: string | null;
  bh: string | null;
  hash: string | null;
  dinankavannuracisi: string;
}

export interface PlaceBetRpcInput {
  typeId: number;
  userId: number;
  issueNumber: string;
  gameType: string;
  selectType: string;
  unitAmount: number;
  betCount: number;
  totalAmount: number;
}

export interface PlaceBetRpcOutput {
  ok: boolean;
  code: number;
  msg: string;
  betId?: number;
  balance?: number;
}

export interface SettleIssueRpcInput {
  typeId: number;
  issueNumber: string;
  phalitansa: string;
  phalitansadaprakara: string;
  bele: string;
  banna: string | null;
  bh: string | null;
  hash: string | null;
  settlements: Array<{
    parichaya: number;
    won: boolean;
    payout: number;
    ergebnis: string;
    zufallig: string;
  }>;
}

export class SupabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SupabaseConfigError';
  }
}

function getConfig(): { url: string; key: string } {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) {
    throw new SupabaseConfigError('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars');
  }
  return { url, key };
}

async function sbFetch<T>(
  path: string,
  init: RequestInit = {},
  extraHeaders: Record<string, string> = {},
): Promise<{ data: T; contentRange: string | null }> {
  const { url, key } = getConfig();
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...extraHeaders,
      ...(init.headers as Record<string, string> | undefined),
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Supabase REST ${res.status}: ${body.slice(0, 300)}`);
  }

  const text = await res.text();
  const data = (text ? JSON.parse(text) : null) as T;
  return { data, contentRange: res.headers.get('content-range') };
}

function parseTotalCount(contentRange: string | null, fallbackLength: number): number {
  if (!contentRange) return fallbackLength;
  const slash = contentRange.split('/')[1];
  const n = Number(slash);
  return Number.isFinite(n) ? n : fallbackLength;
}

export async function getUserBalance(userId: number): Promise<number> {
  const { data } = await sbFetch<Array<{ motta: number | string }>>(
    `shonu_kaichila?select=motta&balakedara=eq.${encodeURIComponent(String(userId))}&limit=1`,
  );
  const raw = data?.[0]?.motta;
  const val = Number(raw ?? 0);
  return Number.isFinite(val) ? val : 0;
}

export async function listResults(
  cfg: GameTableMap,
  pageNo: number,
  pageSize: number,
): Promise<{ rows: SupabaseResultRow[]; totalCount: number }> {
  const safePage = Math.max(1, Math.floor(pageNo));
  const safeSize = Math.min(50, Math.max(1, Math.floor(pageSize)));
  const offset = (safePage - 1) * safeSize;
  const path = `${cfg.resultTable}?select=id,kalaparichaya,phalitansa,phalitansadaprakara,bele,banna,bh,hash,dinankavannuracisi&order=id.desc&limit=${safeSize}&offset=${offset}`;
  const { data, contentRange } = await sbFetch<SupabaseResultRow[]>(path, {}, { Prefer: 'count=exact' });
  const rows = Array.isArray(data) ? data : [];
  return { rows, totalCount: parseTotalCount(contentRange, rows.length) };
}

export async function getLatestResult(cfg: GameTableMap): Promise<SupabaseResultRow | null> {
  const { rows } = await listResults(cfg, 1, 1);
  return rows[0] ?? null;
}

export async function getResultByIssue(cfg: GameTableMap, issueNumber: string): Promise<SupabaseResultRow | null> {
  const { data } = await sbFetch<SupabaseResultRow[]>(
    `${cfg.resultTable}?select=id,kalaparichaya,phalitansa,phalitansadaprakara,bele,banna,bh,hash,dinankavannuracisi&kalaparichaya=eq.${encodeURIComponent(issueNumber)}&limit=1`,
  );
  return data?.[0] ?? null;
}

export async function listUserBets(
  cfg: GameTableMap,
  userId: number,
  pageNo: number,
  pageSize: number,
): Promise<{ rows: BetRecord[]; totalCount: number }> {
  const safePage = Math.max(1, Math.floor(pageNo));
  const safeSize = Math.min(50, Math.max(1, Math.floor(pageSize)));
  const offset = (safePage - 1) * safeSize;
  const path = `${cfg.betTable}?select=parichaya,kalaparichaya,byabaharkarta,ojana,prakar,ketebida,menge,wettanzahl,zufallig,phalaphala,sesabida,ergebnis,tiarikala&byabaharkarta=eq.${encodeURIComponent(String(userId))}&order=parichaya.desc&limit=${safeSize}&offset=${offset}`;
  const { data, contentRange } = await sbFetch<BetRecord[]>(path, {}, { Prefer: 'count=exact' });
  const rows = Array.isArray(data) ? data : [];
  return { rows, totalCount: parseTotalCount(contentRange, rows.length) };
}

export async function listPendingBetsByIssue(cfg: GameTableMap, issueNumber: string): Promise<BetRecord[]> {
  const path = `${cfg.betTable}?select=parichaya,kalaparichaya,byabaharkarta,ojana,prakar,ketebida,menge,wettanzahl,zufallig,phalaphala,sesabida,ergebnis,tiarikala&kalaparichaya=eq.${encodeURIComponent(issueNumber)}&ergebnis=is.null&limit=5000`;
  const { data } = await sbFetch<BetRecord[]>(path);
  return Array.isArray(data) ? data : [];
}

/** Atomic bet placement via `service_role`-only PostgreSQL RPC. */
export async function placeBetAtomic(input: PlaceBetRpcInput): Promise<PlaceBetRpcOutput> {
  const cfg = getGameConfig(input.typeId);
  if (!cfg) {
    return { ok: false, code: 7, msg: 'Invalid typeId' };
  }
  const { data } = await sbFetch<PlaceBetRpcOutput>('rpc/sb_lottery_place_bet', {
    method: 'POST',
    body: JSON.stringify({
      p_type_id: input.typeId,
      p_user_id: input.userId,
      p_issue_number: input.issueNumber,
      p_game_type: input.gameType,
      p_select_type: input.selectType,
      p_unit_amount: input.unitAmount,
      p_bet_count: input.betCount,
      p_total_amount: input.totalAmount,
    }),
  });
  return data;
}

/** Idempotent issue settlement & payout credit via `service_role`-only PostgreSQL RPC. */
export async function settleIssueAtomic(input: SettleIssueRpcInput): Promise<{ ok: boolean; settled: number; alreadySettled?: boolean }> {
  const { data } = await sbFetch<{ ok: boolean; settled: number; alreadySettled?: boolean }>(
    'rpc/sb_lottery_settle_issue',
    {
      method: 'POST',
      body: JSON.stringify({
        p_type_id: input.typeId,
        p_issue_number: input.issueNumber,
        p_phalitansa: input.phalitansa,
        p_phalitansadaprakara: input.phalitansadaprakara,
        p_bele: input.bele,
        p_banna: input.banna,
        p_bh: input.bh,
        p_hash: input.hash,
        p_settlements: input.settlements,
      }),
    },
  );
  return data;
}
