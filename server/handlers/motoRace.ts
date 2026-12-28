import { getConfigsForGame, getGameConfig, LOCK_SECONDS, MOTO_ODDS_LIST } from '../../shared/constants.js';
import type { GameTypeItem, HistoryPage, IssueInfo, MotoHistoryItem, MyBetItem, OddsItem } from '../../shared/types.js';
import { getCurrentIssue, getPreviousIssue, getRemainingSeconds } from '../issueEngine.js';
import { computeMotoUnitCount, generateRandomMotoResult, settleMotoBet } from '../settlement.js';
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

function parseRanking(raw: string | null): number[] {
  if (!raw) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const arr = raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 10);
  return arr.length === 10 ? arr : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
}

export function handleGetMotoTypeList(req: HandlerRequest): HandlerResult<GameTypeItem[] | null> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const list: GameTypeItem[] = getConfigsForGame('moto').map((cfg) => ({
    typeID: cfg.typeId,
    typeName: cfg.typeName,
    intervalM: cfg.intervalM,
    scope: cfg.scope,
    betMultiple: cfg.betMultiple,
    sort: cfg.sort,
  }));
  return okResponse(list);
}

export function handleGetMotoOddsList(req: HandlerRequest): HandlerResult<OddsItem[] | null> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  return okResponse([...MOTO_ODDS_LIST]);
}

export function handleGetMotoIssue(req: HandlerRequest): HandlerResult<IssueInfo | null> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'moto');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);
  return okResponse(getCurrentIssue(cfg));
}

export async function handleGetMotoLatest(req: HandlerRequest): Promise<HandlerResult<MotoHistoryItem | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'moto');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);

  const row = await getLatestResult(cfg);
  if (!row) return okResponse(null);
  const ranking = parseRanking(row.bele);
  return okResponse({
    issueNumber: row.kalaparichaya,
    ranking,
    top3: [ranking[0]!, ranking[1]!, ranking[2]!],
    firstSumLabel: `${ranking[0]! >= 6 ? 'Big' : 'Small'} · ${ranking[0]! % 2 === 1 ? 'Odd' : 'Even'}`,
  });
}

export async function handleGetMotoHistory(req: HandlerRequest): Promise<HandlerResult<HistoryPage<MotoHistoryItem> | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'moto');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);

  const pageNo = Number(req.body.pageNo ?? 1);
  const pageSize = Number(req.body.pageSize ?? 10);
  const { rows, totalCount } = await listResults(cfg, pageNo, pageSize);

  const list: MotoHistoryItem[] = rows.map((row) => {
    const ranking = parseRanking(row.bele);
    return {
      issueNumber: row.kalaparichaya,
      ranking,
      top3: [ranking[0]!, ranking[1]!, ranking[2]!],
      firstSumLabel: `${ranking[0]! >= 6 ? 'Big' : 'Small'} · ${ranking[0]! % 2 === 1 ? 'Odd' : 'Even'}`,
    };
  });

  return okResponse({
    list,
    pageNo,
    totalPage: Math.max(1, Math.ceil(totalCount / pageSize)),
    totalCount,
  });
}

export async function handleGetMotoMyHistory(req: HandlerRequest): Promise<HandlerResult<HistoryPage<MyBetItem> | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'moto');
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

export async function handleMotoBet(req: HandlerRequest): Promise<HandlerResult<{ balance?: number; betId?: number } | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;

  const typeId = Number(req.body.typeId);
  const cfg = getGameConfig(typeId, 'moto');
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

  const units = computeMotoUnitCount(selectType);
  if (units <= 0) return errResponse(200, 7, 'Invalid selectType', 6);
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

export async function settleDueMotoRounds(nowMs = Date.now()): Promise<Array<{ typeId: number; issue: string; settled: number }>> {
  const summary: Array<{ typeId: number; issue: string; settled: number }> = [];
  for (const cfg of getConfigsForGame('moto')) {
    const prev = getPreviousIssue(cfg, nowMs);
    const existing = await getResultByIssue(cfg, prev.issueNumber);
    if (existing) continue;

    const result = generateRandomMotoResult();
    const pending = await listPendingBetsByIssue(cfg, prev.issueNumber);
    const settlements = pending.map((bet) => {
      const payout = settleMotoBet(bet.prakar, bet.ojana, Number(bet.menge), Number(bet.wettanzahl), result);
      return {
        parichaya: bet.parichaya,
        won: payout > 0,
        payout,
        ergebnis: String(result.ranking[0]!),
        zufallig: result.encoded,
      };
    });

    const out = await settleIssueAtomic({
      typeId: cfg.typeId,
      issueNumber: prev.issueNumber,
      phalitansa: String(result.ranking[0]!),
      phalitansadaprakara: result.ranking[0]! >= 6 ? 'big' : 'small',
      bele: result.encoded,
      banna: result.ranking[0]! % 2 === 1 ? 'odd' : 'even',
      bh: null,
      hash: null,
      settlements,
    });
    summary.push({ typeId: cfg.typeId, issue: prev.issueNumber, settled: out.settled ?? 0 });
  }
  return summary;
}
