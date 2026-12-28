import { errResponse, type HandlerRequest, type HandlerResult } from './handlers/common.js';
import {
  handleGetK3History,
  handleGetK3Issue,
  handleGetK3MyHistory,
  handleGetK3OddsList,
  handleGetK3OneEmerd,
  handleGetK3TypeList,
  handleK3Balance,
  handleK3Bet,
  settleDueK3Rounds,
} from './handlers/k3.js';
import {
  handleD5Bet,
  handleGetD5History,
  handleGetD5Issue,
  handleGetD5MyHistory,
  handleGetD5OddsList,
  handleGetD5OneEmerd,
  handleGetD5TypeList,
  settleDueD5Rounds,
} from './handlers/d5.js';
import {
  handleGetTrxHistory,
  handleGetTrxIssue,
  handleGetTrxMyHistory,
  handleGetTrxOddsList,
  handleGetTrxTypeList,
  handleTrxBet,
  settleDueTrxRounds,
} from './handlers/trx.js';
import {
  handleGetMotoHistory,
  handleGetMotoIssue,
  handleGetMotoLatest,
  handleGetMotoMyHistory,
  handleGetMotoOddsList,
  handleGetMotoTypeList,
  handleMotoBet,
  settleDueMotoRounds,
} from './handlers/motoRace.js';

type RouteFn = (req: HandlerRequest) => HandlerResult | Promise<HandlerResult>;

const ROUTES: Record<string, RouteFn> = {
  // Common wallet balance
  'k3/balance': handleK3Balance,
  'd5/balance': handleK3Balance,
  'trx/balance': handleK3Balance,
  'moto/balance': handleK3Balance,

  // K3
  'k3/GetK3TypeList': handleGetK3TypeList,
  'k3/GetK3OddsList': handleGetK3OddsList,
  'k3/GetGameK3Issue': handleGetK3Issue,
  'k3/GetK3OneEmerd': handleGetK3OneEmerd,
  'k3/GetK3NoaverageEmerdList': handleGetK3History,
  'k3/GetMyK3EmerdList': handleGetK3MyHistory,
  'k3/K3GameBetting': handleK3Bet,

  // 5D
  'd5/Get5DtypeList': handleGetD5TypeList,
  'd5/Get5DOddsList': handleGetD5OddsList,
  'd5/GetGame5DIssue': handleGetD5Issue,
  'd5/Get5DOneEmerd': handleGetD5OneEmerd,
  'd5/GetNoaverage5DEmerdList': handleGetD5History,
  'd5/GetMy5DEmerdList': handleGetD5MyHistory,
  'd5/Game5DBetting': handleD5Bet,

  // TRX WinGo
  'trx/GetTRXtypeList': handleGetTrxTypeList,
  'trx/GetTRXOddsList': handleGetTrxOddsList,
  'trx/GetTRXGameIssue': handleGetTrxIssue,
  'trx/GetTRXNoaverageEmerdList': handleGetTrxHistory,
  'trx/GetTRXMyEmerdList': handleGetTrxMyHistory,
  'trx/GameTRXBetting': handleTrxBet,

  // Moto Race
  'moto/GetMotoTypeList': handleGetMotoTypeList,
  'moto/GetMotoOddsList': handleGetMotoOddsList,
  'moto/GetMotoIssue': handleGetMotoIssue,
  'moto/GetMotoLatest': handleGetMotoLatest,
  'moto/GetMotoHistory': handleGetMotoHistory,
  'moto/GetMotoMyHistory': handleGetMotoMyHistory,
  'moto/MotoBetting': handleMotoBet,
};

export async function dispatchLotteryRequest(
  game: string,
  action: string,
  req: HandlerRequest,
): Promise<HandlerResult> {
  const key = `${game.toLowerCase()}/${action}`;
  const fn = ROUTES[key];
  if (!fn) {
    return errResponse(404, 404, `Unknown lottery route: ${key}`, 404);
  }
  try {
    return await fn(req);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return errResponse(500, 500, message, 500);
  }
}

export async function runSettlementCron(nowMs = Date.now()) {
  const [k3, d5, trx, moto] = await Promise.all([
    settleDueK3Rounds(nowMs),
    settleDueD5Rounds(nowMs),
    settleDueTrxRounds(nowMs),
    settleDueMotoRounds(nowMs),
  ]);
  return { k3, d5, trx, moto };
}
