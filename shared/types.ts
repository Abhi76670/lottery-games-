export type GameKey = 'k3' | 'd5' | 'trx' | 'moto';

export type K3TypeId = 9 | 10 | 11 | 12;
export type D5TypeId = 5 | 6 | 7 | 8;
export type TrxTypeId = 13 | 14 | 15 | 16;
export type MotoTypeId = 17 | 18 | 19 | 20;
export type LotteryTypeId = K3TypeId | D5TypeId | TrxTypeId | MotoTypeId;

export interface ApiResponse<T> {
  data: T;
  code: number;
  msg: string;
  msgCode: number;
  serviceNowTime: string;
}

export interface GameTypeItem {
  typeID: LotteryTypeId;
  typeName: string;
  intervalM: 1 | 3 | 5 | 10;
  scope: string;
  betMultiple: string;
  sort: number;
}

export interface OddsItem {
  playID?: number;
  playType: number;
  playBet: string;
  playRate: number;
  playRate_Original: number;
  playResult: string;
}

export interface IssueInfo {
  issueNumber: string;
  startTime: string;
  endTime: string;
  serviceTime: string;
  intervalM: 1 | 3 | 5 | 10;
}

export interface TrxSettledPreview {
  issueNumber: string;
  sumCount: null;
  premium: number | string;
  blockID: string;
  number: string; // blockNumber (bh)
}

export interface TrxIssueResponse {
  predraw: IssueInfo;
  settled: TrxSettledPreview | null;
}

export interface K3HistoryItem {
  issueNumber: string;
  gameType: number; // 0=mixed, 1=sequence, 2=double, 3=triple
  sumCount: number;
  premium: string; // e.g. "246"
}

export interface D5HistoryItem {
  issueNumber: string;
  sumCount: number;
  premium: string; // e.g. "12345"
}

export interface TrxHistoryItem {
  issueNumber: string;
  number: number; // 0-9 last digit of hash
  colour: string; // "red" | "green" | "red,violet" | "green,violet"
  premium: string; // full 5-digit or digit result
  blockID: string;
  blockNumber: string;
  blockTime: string;
}

export interface HistoryPage<T> {
  list: T[];
  pageNo: number;
  totalPage: number;
  totalCount: number;
}

export interface TrxHistoryPage {
  data: {
    date: { serviceTime: string };
    gameslist: TrxHistoryItem[];
  };
  list?: TrxHistoryItem[] | null;
  pageNo: number;
  totalPage: number;
  totalCount: number;
}

export type BetState = 0 | 1 | 2; // 0=lose, 1=win, 2=pending

export interface MyBetItem {
  orderNumber: number;
  issueNumber: string;
  amount: number;
  betCount: number;
  realAmount: number;
  fee: number;
  selectType: string;
  state: BetState;
  gameType?: string | number;
  number?: number | string | null;
  colour?: string | null;
  profitAmount?: number | null;
  premium?: string | null;
  figure?: string | null;
  addTime: string;
}

export interface PlaceBetRequest {
  typeId: LotteryTypeId;
  issuenumber: string;
  gameType: string | number;
  selectType: string | number;
  amount: number;
  betCount: number;
  language?: number;
  random?: string;
  timestamp?: number;
  signature?: string;
}

export interface GameTableMap {
  typeId: LotteryTypeId;
  game: GameKey;
  typeName: string;
  intervalM: 1 | 3 | 5 | 10;
  intervalSec: number;
  issuePrefix: string;
  scope: string;
  betMultiple: string;
  sort: number;
  issueTable: string;
  betTable: string;
  resultTable: string;
}

export interface BetRecord {
  parichaya: number;
  kalaparichaya: string;
  byabaharkarta: number;
  ojana: string;
  prakar: string;
  ketebida: number;
  menge: number;
  wettanzahl: number;
  zufallig: string | null;
  phalaphala: string | null;
  sesabida: number;
  ergebnis: string | null;
  tiarikala: string;
}

export interface SettlementUpdate {
  parichaya: number;
  userId: number;
  won: boolean;
  payout: number;
  ergebnis: string;
  zufallig: string;
}

export interface K3SettlementResult {
  dice: [number, number, number];
  premium: string; // "246"
  sum: number; // 3..18
  gameType: 0 | 1 | 2 | 3; // 0=diff, 1=consecutive, 2=double, 3=triple
  isBig: boolean;
  isOdd: boolean;
}

export interface D5SettlementResult {
  digits: [number, number, number, number, number];
  premium: string; // "01234"
  sum: number; // 0..45
}

export interface TrxSettlementResult {
  digit: number; // 0..9
  colour: 'red' | 'green' | 'red,violet' | 'green,violet';
  isBig: boolean;
  blockNumber: string;
  blockHash: string;
  premium: string;
}

export type MotoPlayType =
  | 'FirstNum'
  | 'SecondNum'
  | 'ThirdNum'
  | 'FirstBigSmall'
  | 'SecondBigSmall'
  | 'ThirdBigSmall'
  | 'FirstOddEven'
  | 'SecondOddEven'
  | 'ThirdOddEven';

export interface MotoHistoryItem {
  issueNumber: string;
  ranking: number[]; // permutation of 1..10: [1st, 2nd, ..., 10th]
  top3: [number, number, number];
  firstSumLabel: string; // e.g. "Big · Odd"
}

export interface MotoSettlementResult {
  ranking: number[]; // 10 unique bikes 1..10
  encoded: string; // e.g. "7,2,10,4,1,8,5,9,3,6"
  top3: [number, number, number];
}
