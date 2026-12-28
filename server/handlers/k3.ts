import { getConfigsForGame, getGameConfig, K3_ODDS_LIST, LOCK_SECONDS } from '../../shared/constants.js';
import type { GameTypeItem, HistoryPage, IssueInfo, K3HistoryItem, MyBetItem, OddsItem } from '../../shared/types.js';
import { getCurrentIssue, getPreviousIssue, getRemainingSeconds } from '../issueEngine.js';
import {
  classifyK3Dice,
  computeK3UnitCount,
  generateRandomK3Result,
  settleK3Bet,
} from '../settlement.js';
import {
  getLatestResult,
  getResultByIssue,
  getUserBalance,
  listPendingBetsByIssue,
  listResults,
  listUserBets,
  placeBetAtomic,
  settleIssueAtomic,
} from '../supabaseRepo.js';
import { errResponse, mapBetRow, okResponse, requireAuthAndSig, type HandlerRequest, type HandlerResult } from './common.js';

export function handleGetK3TypeList(req: HandlerRequest): HandlerResult<GameTypeItem[] | null> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const list: GameTypeItem[] = getConfigsForGame('k3').map((cfg) => ({
    typeID: cfg.typeId,
    typeName: cfg.typeName,
    intervalM: cfg.intervalM,
    scope: cfg.scope,
    betMultiple: cfg.betMultiple,
    sort: cfg.sort,
  }));
  return okResponse(list);
}

export function handleGetK3OddsList(req: HandlerRequest): HandlerResult<OddsItem[] | null> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  return okResponse([...K3_ODDS_LIST]);
}

export function handleGetK3Issue(req: HandlerRequest): HandlerResult<IssueInfo | null> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'k3');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);
  return okResponse(getCurrentIssue(cfg));
}

export async function handleGetK3OneEmerd(req: HandlerRequest): Promise<HandlerResult<K3HistoryItem | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'k3');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);

  const row = await getLatestResult(cfg);
  if (!row) return okResponse(null);
  const prem = String(row.bele ?? '111');
  const d1 = Number(prem[0] ?? 1);
  const d2 = Number(prem[1] ?? 1);
  const d3 = Number(prem[2] ?? 1);
  return okResponse({
    issueNumber: row.kalaparichaya,
    gameType: classifyK3Dice(d1, d2, d3),
    sumCount: Number(row.phalitansa ?? d1 + d2 + d3),
    premium: prem,
  });
}

export async function handleGetK3History(req: HandlerRequest): Promise<HandlerResult<HistoryPage<K3HistoryItem> | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'k3');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);

  const pageNo = Number(req.body.pageNo ?? 1);
  const pageSize = Number(req.body.pageSize ?? 10);
  const { rows, totalCount } = await listResults(cfg, pageNo, pageSize);

  const list: K3HistoryItem[] = rows.map((row) => {
    const prem = String(row.bele ?? '111');
    const d1 = Number(prem[0] ?? 1);
    const d2 = Number(prem[1] ?? 1);
    const d3 = Number(prem[2] ?? 1);
    return {
      issueNumber: row.kalaparichaya,
      gameType: classifyK3Dice(d1, d2, d3),
      sumCount: Number(row.phalitansa ?? d1 + d2 + d3),
      premium: prem,
    };
  });

  return okResponse({
    list,
    pageNo,
    totalPage: Math.max(1, Math.ceil(totalCount / pageSize)),
    totalCount,
  });
}

export async function handleGetK3MyHistory(req: HandlerRequest): Promise<HandlerResult<HistoryPage<MyBetItem> | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'k3');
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

export async function handleK3Bet(req: HandlerRequest): Promise<HandlerResult<{ balance?: number; betId?: number } | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;

  const typeId = Number(req.body.typeId);
  const cfg = getGameConfig(typeId, 'k3');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);

  const amount = Number(req.body.amount);
  const betCount = Math.floor(Number(req.body.betCount));
  const gameType = String(req.body.gameType ?? '').trim();
  const selectType = String(req.body.selectType ?? '').trim();
  const issuenumber = String(req.body.issuenumber ?? '').trim();

  if (!Number.isFinite(amount) || amount < 1) return errResponse(200, 7, "Invalid value for parameter 'Amount'", 6);
  if (!Number.isFinite(betCount) || betCount < 1) return errResponse(200, 7, "Invalid value for parameter 'BetCount'", 6);
  if (!gameType || !selectType) return errResponse(200, 7, 'Param is Invalid', 6);

  const currentIssue = getCurrentIssue(cfg);
  if (issuenumber !== currentIssue.issueNumber || getRemainingSeconds(currentIssue) <= LOCK_SECONDS) {
    return errResponse(200, 1, 'The current period is settled', 404);
  }

  const units = computeK3UnitCount(gameType, selectType);
  if (units <= 0) return errResponse(200, 7, 'Invalid selectType combination', 6);
  const totalAmount = Math.round(amount * betCount * units * 100) / 100;

  const rpcRes = await placeBetAtomic({
    typeId: cfg.typeId,
    userId: auth.claims.id,
    issueNumber: issuenumber,
    gameType,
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

export async function handleK3Balance(req: HandlerRequest): Promise<HandlerResult<{ balance: number } | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const balance = await getUserBalance(auth.claims.id);
  return okResponse({ balance });
}

/** Settles the previous round for each K3 interval whose boundary just passed. */
export async function settleDueK3Rounds(nowMs = Date.now()): Promise<Array<{ typeId: number; issue: string; settled: number }>> {
  const summary: Array<{ typeId: number; issue: string; settled: number }> = [];
  for (const cfg of getConfigsForGame('k3')) {
    const prev = getPreviousIssue(cfg, nowMs);
    const existing = await getResultByIssue(cfg, prev.issueNumber);
    if (existing) continue;

    const result = generateRandomK3Result();
    const pending = await listPendingBetsByIssue(cfg, prev.issueNumber);
    const settlements = pending.map((bet) => {
      const payout = settleK3Bet(bet.prakar, bet.ojana, Number(bet.menge), Number(bet.wettanzahl), result);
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
      phalitansadaprakara: result.isBig ? 'big' : 'small',
      bele: result.premium,
      banna: result.isOdd ? 'odd' : 'even',
      bh: null,
      hash: null,
      settlements,
    });
    summary.push({ typeId: cfg.typeId, issue: prev.issueNumber, settled: out.settled ?? 0 });
  }
  return summary;
}
