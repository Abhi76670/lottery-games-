import { getConfigsForGame, getGameConfig, LOCK_SECONDS, TRX_ODDS_LIST } from '../../shared/constants.js';
import type {
  GameTypeItem,
  HistoryPage,
  MyBetItem,
  OddsItem,
  TrxHistoryItem,
  TrxHistoryPage,
  TrxIssueResponse,
} from '../../shared/types.js';
import { formatIST, getCurrentIssue, getPreviousIssue, getRemainingSeconds } from '../issueEngine.js';
import { fetchTrxResult, normalizeTrxSelectLabel, settleTrxBet } from '../settlement.js';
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

export function handleGetTrxTypeList(req: HandlerRequest): HandlerResult<GameTypeItem[] | null> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const list: GameTypeItem[] = getConfigsForGame('trx').map((cfg) => ({
    typeID: cfg.typeId,
    typeName: cfg.typeName,
    intervalM: cfg.intervalM,
    scope: cfg.scope,
    betMultiple: cfg.betMultiple,
    sort: cfg.sort,
  }));
  return okResponse(list);
}

export function handleGetTrxOddsList(req: HandlerRequest): HandlerResult<OddsItem[] | null> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  return okResponse([...TRX_ODDS_LIST]);
}

export async function handleGetTrxIssue(req: HandlerRequest): Promise<HandlerResult<TrxIssueResponse | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'trx');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);

  const predraw = getCurrentIssue(cfg);
  const latest = await getLatestResult(cfg);

  return okResponse({
    predraw,
    settled: latest
      ? {
          issueNumber: latest.kalaparichaya,
          sumCount: null,
          premium: latest.phalitansa ?? 0,
          blockID: latest.hash ?? '',
          number: latest.bh ?? '',
        }
      : null,
  });
}

export async function handleGetTrxHistory(req: HandlerRequest): Promise<HandlerResult<TrxHistoryPage | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'trx');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);

  const pageNo = Number(req.body.pageNo ?? 1);
  const pageSize = Number(req.body.pageSize ?? 10);
  const { rows, totalCount } = await listResults(cfg, pageNo, pageSize);

  const gameslist: TrxHistoryItem[] = rows.map((row) => ({
    issueNumber: row.kalaparichaya,
    number: Number(row.phalitansa ?? 0),
    colour: row.banna ?? 'red',
    premium: row.bele ?? String(row.phalitansa ?? 0),
    blockID: row.hash ?? '',
    blockNumber: row.bh ?? '',
    blockTime: row.dinankavannuracisi,
  }));

  return okResponse({
    data: {
      date: { serviceTime: formatIST(Date.now()) },
      gameslist,
    },
    list: gameslist,
    pageNo,
    totalPage: Math.max(1, Math.ceil(totalCount / pageSize)),
    totalCount,
  });
}

export async function handleGetTrxMyHistory(req: HandlerRequest): Promise<HandlerResult<HistoryPage<MyBetItem> | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;
  const cfg = getGameConfig(Number(req.body.typeId), 'trx');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);

  const pageNo = Number(req.body.pageNo ?? 1);
  const pageSize = Number(req.body.pageSize ?? 10);
  const { rows, totalCount } = await listUserBets(cfg, auth.claims.id, pageNo, pageSize);

  return okResponse({
    list: rows.map((r, i) => mapBetRow(r, i, { selectLabel: normalizeTrxSelectLabel })),
    pageNo,
    totalPage: Math.max(1, Math.ceil(totalCount / pageSize)),
    totalCount,
  });
}

export async function handleTrxBet(req: HandlerRequest): Promise<HandlerResult<{ balance?: number; betId?: number } | null>> {
  const auth = requireAuthAndSig(req, { requireSig: false });
  if ('error' in auth) return auth.error;

  const typeId = Number(req.body.typeId);
  const cfg = getGameConfig(typeId, 'trx');
  if (!cfg) return errResponse(200, 7, 'Invalid typeId', 6);

  const amount = Number(req.body.amount);
  const betCount = Math.floor(Number(req.body.betCount));
  const gameType = String(req.body.gameType ?? '0');
  const selectType = String(req.body.selectType ?? '').trim();
  const issuenumber = String(req.body.issuenumber ?? '').trim();

  if (!Number.isFinite(amount) || amount < 1) return errResponse(200, 7, "Invalid value for parameter 'Amount'", 6);
  if (!Number.isFinite(betCount) || betCount < 1) return errResponse(200, 7, "Invalid value for parameter 'BetCount'", 6);
  if (!selectType) return errResponse(200, 7, 'Param is Invalid', 6);

  const currentIssue = getCurrentIssue(cfg);
  if (issuenumber !== currentIssue.issueNumber || getRemainingSeconds(currentIssue) <= LOCK_SECONDS) {
    return errResponse(200, 1, 'The current period is settled', 404);
  }

  const totalAmount = Math.round(amount * betCount * 100) / 100;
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

export async function settleDueTrxRounds(nowMs = Date.now()): Promise<Array<{ typeId: number; issue: string; settled: number }>> {
  const summary: Array<{ typeId: number; issue: string; settled: number }> = [];
  for (const cfg of getConfigsForGame('trx')) {
    const prev = getPreviousIssue(cfg, nowMs);
    const existing = await getResultByIssue(cfg, prev.issueNumber);
    if (existing) continue;

    const result = await fetchTrxResult();
    const pending = await listPendingBetsByIssue(cfg, prev.issueNumber);
    const settlements = pending.map((bet) => {
      const payout = settleTrxBet(bet.ojana, Number(bet.menge), Number(bet.wettanzahl), result);
      return {
        parichaya: bet.parichaya,
        won: payout > 0,
        payout,
        ergebnis: String(result.digit),
        zufallig: result.blockHash,
      };
    });

    const out = await settleIssueAtomic({
      typeId: cfg.typeId,
      issueNumber: prev.issueNumber,
      phalitansa: String(result.digit),
      phalitansadaprakara: result.isBig ? 'big' : 'small',
      bele: result.premium,
      banna: result.colour,
      bh: result.blockNumber,
      hash: result.blockHash,
      settlements,
    });
    summary.push({ typeId: cfg.typeId, issue: prev.issueNumber, settled: out.settled ?? 0 });
  }
  return summary;
}
