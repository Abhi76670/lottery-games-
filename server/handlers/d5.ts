import { D5_ODDS_LIST, getConfigsForGame, getGameConfig, LOCK_SECONDS } from '../../shared/constants.js';
import type { D5HistoryItem, GameTypeItem, HistoryPage, IssueInfo, MyBetItem, OddsItem } from '../../shared/types.js';
import { getCurrentIssue, getPreviousIssue, getRemainingSeconds } from '../issueEngine.js';
import { computeD5UnitCount, generateRandomD5Result, settleD5Bet } from '../settlement.js';
import {
  getLatestResult,
  getResultByIssue,
  listPendingBetsByIssue,
  listResults,
  listUserBets,
  placeBetAtomic,
  settleIssueAtomic,
} from '../supabaseRepo.js';
import { errResponse, mapBetRow, okResponse, requireAuthAndSig, type HandlerRequest, type HandlerResult } from './common.js';

export function handleGetD5TypeList(req: HandlerRequest): HandlerResult<GameTypeItem[] | null> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const list: GameTypeItem[] = getConfigsForGame('d5').map((cfg) => ({
    typeID: cfg.typeId,
    typeName: cfg.typeName,
    intervalM: cfg.intervalM,
    scope: cfg.scope,
    betMultiple: cfg.betMultiple,
    sort: cfg.sort,
  }));
  return okResponse(list);
}

export function handleGetD5OddsList(req: HandlerRequest): HandlerResult<OddsItem[] | null> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  return okResponse([...D5_ODDS_LIST]);
}

export function handleGetD5Issue(req: HandlerRequest): HandlerResult<IssueInfo | null> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'd5');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);
  return okResponse(getCurrentIssue(cfg));
}

export async function handleGetD5OneEmerd(req: HandlerRequest): Promise<HandlerResult<D5HistoryItem | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'd5');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);

  const row = await getLatestResult(cfg);
  if (!row) return okResponse(null);
  return okResponse({
    issueNumber: row.kalaparichaya,
    sumCount: Number(row.phalitansa ?? 0),
    premium: String(row.bele ?? '00000'),
  });
}

export async function handleGetD5History(req: HandlerRequest): Promise<HandlerResult<HistoryPage<D5HistoryItem> | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'd5');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);

  const pageNo = Number(req.body.pageNo ?? 1);
  const pageSize = Number(req.body.pageSize ?? 10);
  const { rows, totalCount } = await listResults(cfg, pageNo, pageSize);

  const list: D5HistoryItem[] = rows.map((row) => ({
    issueNumber: row.kalaparichaya,
    sumCount: Number(row.phalitansa ?? 0),
    premium: String(row.bele ?? '00000'),
  }));

  return okResponse({
    list,
    pageNo,
    totalPage: Math.max(1, Math.ceil(totalCount / pageSize)),
    totalCount,
  });
}

export async function handleGetD5MyHistory(req: HandlerRequest): Promise<HandlerResult<HistoryPage<MyBetItem> | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'd5');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);

  const pageNo = Number(req.body.pageNo ?? 1);
  const pageSize = Number(req.body.pageSize ?? 10);
  const { rows, totalCount } = await listUserBets(cfg, auth.claims.id, pageNo, pageSize);

  return okResponse({
    list: rows.map((r, i) => mapBetRow(r, i, { includeGameType: true })),
    pageNo,
    totalPage: Math.max(1, Math.ceil(totalCount / pageSize)),
    totalCount,
  });
}

export async function handleD5Bet(req: HandlerRequest): Promise<HandlerResult<{ balance?: number; betId?: number } | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;

  const typeId = Number(req.body.typeId);
  const cfg = getGameConfig(typeId, 'd5');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);

  const amount = Number(req.body.amount);
  const betCount = Math.floor(Number(req.body.betCount));
  const gameType = Number(req.body.gameType);
  const selectType = String(req.body.selectType ?? '').trim();
  const issuenumber = String(req.body.issuenumber ?? '').trim();

  if (!Number.isFinite(amount) || amount < 1) return errResponse(200, 7, "Invalid value for parameter 'Amount'", 6);
  if (!Number.isFinite(betCount) || betCount < 1) return errResponse(200, 7, "Invalid value for parameter 'BetCount'", 6);
  if (!Number.isInteger(gameType) || gameType < 1 || gameType > 6) return errResponse(200, 7, 'Invalid gameType', 6);

  const currentIssue = getCurrentIssue(cfg);
  if (issuenumber !== currentIssue.issueNumber || getRemainingSeconds(currentIssue) <= LOCK_SECONDS) {
    return errResponse(200, 1, 'The current period is settled', 404);
  }

  const units = computeD5UnitCount(selectType);
  if (units <= 0) return errResponse(200, 7, 'Invalid selectType', 6);
  const totalAmount = Math.round(amount * betCount * units * 100) / 100;

  const rpcRes = await placeBetAtomic({
    typeId: cfg.typeId,
    userId: auth.claims.id,
    issueNumber: issuenumber,
    gameType: String(gameType),
    selectType,
    unitAmount: amount,
    betCount,
    totalAmount,
  });

  if (!rpcRes.ok) {
    return errResponse(200, rpcRes.code || 1, rpcRes.msg || 'Balance is not enough', rpcRes.code || 142);
  }

  return okResponse({ balance: rpcRes.balance, betId: rpcRes.betId });
}

export async function settleDueD5Rounds(nowMs = Date.now()): Promise<Array<{ typeId: number; issue: string; settled: number }>> {
  const summary: Array<{ typeId: number; issue: string; settled: number }> = [];
  for (const cfg of getConfigsForGame('d5')) {
    const prev = getPreviousIssue(cfg, nowMs);
    const existing = await getResultByIssue(cfg, prev.issueNumber);
    if (existing) continue;

    const result = generateRandomD5Result();
    const pending = await listPendingBetsByIssue(cfg, prev.issueNumber);
    const settlements = pending.map((bet) => {
      const payout = settleD5Bet(bet.prakar, bet.ojana, Number(bet.menge), Number(bet.wettanzahl), result);
      return {
        parichaya: bet.parichaya,
        won: payout > 0,
        payout,
        ergebnis: String(result.sum),
        zufallig: result.premium,
      };
    });

    const out = await settleIssueAtomic({
      typeId: cfg.typeId,
      issueNumber: prev.issueNumber,
      phalitansa: String(result.sum),
      phalitansadaprakara: result.sum >= 23 ? 'big' : 'small',
      bele: result.premium,
      banna: result.sum % 2 === 1 ? 'odd' : 'even',
      bh: null,
      hash: null,
      settlements,
    });
    summary.push({ typeId: cfg.typeId, issue: prev.issueNumber, settled: out.settled ?? 0 });
  }
  return summary;
}
