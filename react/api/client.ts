import type {
  ApiResponse,
  D5HistoryItem,
  GameKey,
  GameTypeItem,
  HistoryPage,
  IssueInfo,
  K3HistoryItem,
  LotteryTypeId,
  MotoHistoryItem,
  MotoPlayType,
  MyBetItem,
  OddsItem,
  TrxHistoryPage,
  TrxIssueResponse,
} from '../../shared/types.js';

export interface LotteryClientOptions {
  apiBase?: string; // default "/api/lottery"
  getToken: () => string | null;
}

export function createLotteryClient(options: LotteryClientOptions) {
  const base = (options.apiBase ?? '/api/lottery').replace(/\/+$/, '');

  async function post<T>(game: GameKey, action: string, body: Record<string, unknown> = {}): Promise<ApiResponse<T>> {
    const token = options.getToken();
    const res = await fetch(`${base}/${game}/${action}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        language: 0,
        random: Math.random().toString(36).slice(2, 14),
        timestamp: Math.floor(Date.now() / 1000),
        ...body,
      }),
    });
    return (await res.json()) as ApiResponse<T>;
  }

  return {
    getBalance: () => post<{ balance: number }>('k3', 'balance'),

    // K3
    getK3Types: () => post<GameTypeItem[]>('k3', 'GetK3TypeList'),
    getK3Odds: () => post<OddsItem[]>('k3', 'GetK3OddsList'),
    getK3Issue: (typeId: LotteryTypeId) => post<IssueInfo>('k3', 'GetGameK3Issue', { typeId }),
    getK3Latest: (typeId: LotteryTypeId) => post<K3HistoryItem | null>('k3', 'GetK3OneEmerd', { typeId }),
    getK3History: (typeId: LotteryTypeId, pageNo = 1, pageSize = 10) =>
      post<HistoryPage<K3HistoryItem>>('k3', 'GetK3NoaverageEmerdList', { typeId, pageNo, pageSize }),
    getK3MyHistory: (typeId: LotteryTypeId, pageNo = 1, pageSize = 10) =>
      post<HistoryPage<MyBetItem>>('k3', 'GetMyK3EmerdList', { typeId, pageNo, pageSize }),
    placeK3Bet: (params: {
      typeId: LotteryTypeId;
      issuenumber: string;
      gameType: string;
      selectType: string;
      amount: number;
      betCount: number;
    }) => post<{ balance?: number; betId?: number }>('k3', 'K3GameBetting', params),

    // 5D
    getD5Types: () => post<GameTypeItem[]>('d5', 'Get5DtypeList'),
    getD5Odds: () => post<OddsItem[]>('d5', 'Get5DOddsList'),
    getD5Issue: (typeId: LotteryTypeId) => post<IssueInfo>('d5', 'GetGame5DIssue', { typeId }),
    getD5Latest: (typeId: LotteryTypeId) => post<D5HistoryItem | null>('d5', 'Get5DOneEmerd', { typeId }),
    getD5History: (typeId: LotteryTypeId, pageNo = 1, pageSize = 10) =>
      post<HistoryPage<D5HistoryItem>>('d5', 'GetNoaverage5DEmerdList', { typeId, pageNo, pageSize }),
    getD5MyHistory: (typeId: LotteryTypeId, pageNo = 1, pageSize = 10) =>
      post<HistoryPage<MyBetItem>>('d5', 'GetMy5DEmerdList', { typeId, pageNo, pageSize }),
    placeD5Bet: (params: {
      typeId: LotteryTypeId;
      issuenumber: string;
      gameType: number;
      selectType: string;
      amount: number;
      betCount: number;
    }) => post<{ balance?: number; betId?: number }>('d5', 'Game5DBetting', params),

    // TRX WinGo
    getTrxTypes: () => post<GameTypeItem[]>('trx', 'GetTRXtypeList'),
    getTrxOdds: () => post<OddsItem[]>('trx', 'GetTRXOddsList'),
    getTrxIssue: (typeId: LotteryTypeId) => post<TrxIssueResponse>('trx', 'GetTRXGameIssue', { typeId }),
    getTrxHistory: (typeId: LotteryTypeId, pageNo = 1, pageSize = 10) =>
      post<TrxHistoryPage>('trx', 'GetTRXNoaverageEmerdList', { typeId, pageNo, pageSize }),
    getTrxMyHistory: (typeId: LotteryTypeId, pageNo = 1, pageSize = 10) =>
      post<HistoryPage<MyBetItem>>('trx', 'GetTRXMyEmerdList', { typeId, pageNo, pageSize }),
    placeTrxBet: (params: {
      typeId: LotteryTypeId;
      issuenumber: string;
      gameType: number;
      selectType: number;
      amount: number;
      betCount: number;
    }) => post<{ balance?: number; betId?: number }>('trx', 'GameTRXBetting', params),

    // Moto Race
    getMotoTypes: () => post<GameTypeItem[]>('moto', 'GetMotoTypeList'),
    getMotoOdds: () => post<OddsItem[]>('moto', 'GetMotoOddsList'),
    getMotoIssue: (typeId: LotteryTypeId) => post<IssueInfo>('moto', 'GetMotoIssue', { typeId }),
    getMotoLatest: (typeId: LotteryTypeId) => post<MotoHistoryItem | null>('moto', 'GetMotoLatest', { typeId }),
    getMotoHistory: (typeId: LotteryTypeId, pageNo = 1, pageSize = 10) =>
      post<HistoryPage<MotoHistoryItem>>('moto', 'GetMotoHistory', { typeId, pageNo, pageSize }),
    getMotoMyHistory: (typeId: LotteryTypeId, pageNo = 1, pageSize = 10) =>
      post<HistoryPage<MyBetItem>>('moto', 'GetMotoMyHistory', { typeId, pageNo, pageSize }),
    placeMotoBet: (params: {
      typeId: LotteryTypeId;
      issuenumber: string;
      gameType: MotoPlayType;
      selectType: string;
      amount: number;
      betCount: number;
    }) => post<{ balance?: number; betId?: number }>('moto', 'MotoBetting', params),
  };
}

export type LotteryClient = ReturnType<typeof createLotteryClient>;
