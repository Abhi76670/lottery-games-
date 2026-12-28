import type {
  D5TypeId,
  GameKey,
  GameTableMap,
  K3TypeId,
  LotteryTypeId,
  MotoTypeId,
  OddsItem,
  TrxTypeId,
} from './types.js';

export const FEE_RATE = 0.02;
export const NET_STAKE_FACTOR = 0.98;
export const LOCK_SECONDS = 5;
export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Real bundled ball image paths under /lottery-assets/balls/ */
export const BALL_ASSET_MAP: Record<number, string> = {
  0: '/lottery-assets/balls/ball_0.png',
  1: '/lottery-assets/balls/ball_1.webp',
  2: '/lottery-assets/balls/ball_2.png',
  3: '/lottery-assets/balls/ball_3.webp',
  4: '/lottery-assets/balls/ball_4.png',
  5: '/lottery-assets/balls/ball_5.png',
  6: '/lottery-assets/balls/ball_6.png',
  7: '/lottery-assets/balls/ball_7.png',
  8: '/lottery-assets/balls/ball_8.png',
  9: '/lottery-assets/balls/ball_9.png',
};

/** Distinct racing bike colors for lanes 1..10 (standard MotoRace palette) */
export const MOTO_BIKE_COLORS: Record<number, string> = {
  1: '#f59e0b',
  2: '#3b82f6',
  3: '#64748b',
  4: '#f97316',
  5: '#06b6d4',
  6: '#6366f1',
  7: '#94a3b8',
  8: '#ef4444',
  9: '#b91c1c',
  10: '#10b981',
};

/**
 * Exact Supabase table mapping verified against sql/migrations/20261226072900_init.sql
 * plus new MotoRace tables added by sql/k3_5d_trx_moto_rpcs.sql.
 * Note: K3 result tables intentionally keep the existing DB spelling `kemeru`
 * while K3 issue/bet tables use `kemuru`.
 */
export const GAME_CONFIGS: readonly GameTableMap[] = [
  // K3 (typeID 9..12)
  {
    typeId: 9,
    game: 'k3',
    typeName: 'K3 1 Minute',
    intervalM: 1,
    intervalSec: 60,
    issuePrefix: '10101',
    scope: '5|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 1,
    issueTable: 'gelluonduhogu_kemuru',
    betTable: 'bajikattuttate_kemuru',
    resultTable: 'gellaluhogiondu_kemeru_phalitansa',
  },
  {
    typeId: 10,
    game: 'k3',
    typeName: 'K3 3 Minute',
    intervalM: 3,
    intervalSec: 180,
    issuePrefix: '10102',
    scope: '5|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 2,
    issueTable: 'gelluonduhogu_kemuru_drei',
    betTable: 'bajikattuttate_kemuru_drei',
    resultTable: 'gellaluhogiondu_kemeru_phalitansa_drei',
  },
  {
    typeId: 11,
    game: 'k3',
    typeName: 'K3 5 Minute',
    intervalM: 5,
    intervalSec: 300,
    issuePrefix: '10103',
    scope: '5|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 3,
    issueTable: 'gelluonduhogu_kemuru_funf',
    betTable: 'bajikattuttate_kemuru_funf',
    resultTable: 'gellaluhogiondu_kemeru_phalitansa_funf',
  },
  {
    typeId: 12,
    game: 'k3',
    typeName: 'K3 10 Minute',
    intervalM: 10,
    intervalSec: 600,
    issuePrefix: '10104',
    scope: '5|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 4,
    issueTable: 'gelluonduhogu_kemuru_zehn',
    betTable: 'bajikattuttate_kemuru_zehn',
    resultTable: 'gellaluhogiondu_kemeru_phalitansa_zehn',
  },

  // 5D (typeID 5..8)
  {
    typeId: 5,
    game: 'd5',
    typeName: '5D 1 Minute',
    intervalM: 1,
    intervalSec: 60,
    issuePrefix: '10201',
    scope: '1|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 1,
    issueTable: 'gelluonduhogu_aidudi',
    betTable: 'bajikattuttate_aidudi',
    resultTable: 'gellaluhogiondu_aidudi_phalitansa',
  },
  {
    typeId: 6,
    game: 'd5',
    typeName: '5D 3 Minute',
    intervalM: 3,
    intervalSec: 180,
    issuePrefix: '10202',
    scope: '1|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 2,
    issueTable: 'gelluonduhogu_aidudi_drei',
    betTable: 'bajikattuttate_aidudi_drei',
    resultTable: 'gellaluhogiondu_aidudi_phalitansa_drei',
  },
  {
    typeId: 7,
    game: 'd5',
    typeName: '5D 5 Minute',
    intervalM: 5,
    intervalSec: 300,
    issuePrefix: '10203',
    scope: '1|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 3,
    issueTable: 'gelluonduhogu_aidudi_funf',
    betTable: 'bajikattuttate_aidudi_funf',
    resultTable: 'gellaluhogiondu_aidudi_phalitansa_funf',
  },
  {
    typeId: 8,
    game: 'd5',
    typeName: '5D 10 Minute',
    intervalM: 10,
    intervalSec: 600,
    issuePrefix: '10204',
    scope: '1|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 4,
    issueTable: 'gelluonduhogu_aidudi_zehn',
    betTable: 'bajikattuttate_aidudi_zehn',
    resultTable: 'gellaluhogiondu_aidudi_phalitansa_zehn',
  },

  // TRX WinGo (typeID 13..16; typeID 16 fixed from original "30 Second" mislabel)
  {
    typeId: 13,
    game: 'trx',
    typeName: 'TRX Win 1 Minute',
    intervalM: 1,
    intervalSec: 60,
    issuePrefix: '10301',
    scope: '1|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 1,
    issueTable: 'gelluonduhogu_trx',
    betTable: 'bajikattuttate_trx',
    resultTable: 'gellaluhogiondu_trx',
  },
  {
    typeId: 14,
    game: 'trx',
    typeName: 'TRX Win 3 Minute',
    intervalM: 3,
    intervalSec: 180,
    issuePrefix: '10302',
    scope: '1|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 2,
    issueTable: 'gelluonduhogu_trx3',
    betTable: 'bajikattuttate_trx3',
    resultTable: 'gellaluhogiondu_trx3',
  },
  {
    typeId: 15,
    game: 'trx',
    typeName: 'TRX Win 5 Minute',
    intervalM: 5,
    intervalSec: 300,
    issuePrefix: '10303',
    scope: '1|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 3,
    issueTable: 'gelluonduhogu_trx5',
    betTable: 'bajikattuttate_trx5',
    resultTable: 'gellaluhogiondu_trx5',
  },
  {
    typeId: 16,
    game: 'trx',
    typeName: 'TRX Win 10 Minute',
    intervalM: 10,
    intervalSec: 600,
    issuePrefix: '10304',
    scope: '1|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 4,
    issueTable: 'gelluonduhogu_trx10',
    betTable: 'bajikattuttate_trx10',
    resultTable: 'gellaluhogiondu_trx10',
  },

  // Moto Race (typeID 17..20; 10-bike ranking race)
  {
    typeId: 17,
    game: 'moto',
    typeName: 'Moto Race 1 Minute',
    intervalM: 1,
    intervalSec: 60,
    issuePrefix: '10401',
    scope: '1|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 1,
    issueTable: 'gelluonduhogu_moto',
    betTable: 'bajikattuttate_moto',
    resultTable: 'gellaluhogiondu_moto',
  },
  {
    typeId: 18,
    game: 'moto',
    typeName: 'Moto Race 3 Minute',
    intervalM: 3,
    intervalSec: 180,
    issuePrefix: '10402',
    scope: '1|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 2,
    issueTable: 'gelluonduhogu_moto3',
    betTable: 'bajikattuttate_moto3',
    resultTable: 'gellaluhogiondu_moto3',
  },
  {
    typeId: 19,
    game: 'moto',
    typeName: 'Moto Race 5 Minute',
    intervalM: 5,
    intervalSec: 300,
    issuePrefix: '10403',
    scope: '1|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 3,
    issueTable: 'gelluonduhogu_moto5',
    betTable: 'bajikattuttate_moto5',
    resultTable: 'gellaluhogiondu_moto5',
  },
  {
    typeId: 20,
    game: 'moto',
    typeName: 'Moto Race 10 Minute',
    intervalM: 10,
    intervalSec: 600,
    issuePrefix: '10404',
    scope: '1|10|100|1000',
    betMultiple: '1|5|10|20|50|100',
    sort: 4,
    issueTable: 'gelluonduhogu_moto10',
    betTable: 'bajikattuttate_moto10',
    resultTable: 'gellaluhogiondu_moto10',
  },
] as const;

export const CONFIG_BY_TYPE_ID = new Map<LotteryTypeId, GameTableMap>(
  GAME_CONFIGS.map((cfg) => [cfg.typeId, cfg]),
);

export function getConfigsForGame(game: GameKey): GameTableMap[] {
  return GAME_CONFIGS.filter((cfg) => cfg.game === game);
}

export function getGameConfig(typeId: number, expectedGame?: GameKey): GameTableMap | null {
  const cfg = CONFIG_BY_TYPE_ID.get(typeId as LotteryTypeId) ?? null;
  if (!cfg) return null;
  if (expectedGame && cfg.game !== expectedGame) return null;
  return cfg;
}

export const K3_TYPE_IDS: readonly K3TypeId[] = [9, 10, 11, 12];
export const D5_TYPE_IDS: readonly D5TypeId[] = [5, 6, 7, 8];
export const TRX_TYPE_IDS: readonly TrxTypeId[] = [13, 14, 15, 16];
export const MOTO_TYPE_IDS: readonly MotoTypeId[] = [17, 18, 19, 20];

/** Exact K3 odds from GetK3OddsList.php */
export const K3_SUM_ODDS: Record<number, number> = {
  3: 207.36,
  4: 69.12,
  5: 34.56,
  6: 20.74,
  7: 13.83,
  8: 9.88,
  9: 8.3,
  10: 7.68,
  11: 7.68,
  12: 8.3,
  13: 9.88,
  14: 13.83,
  15: 20.74,
  16: 34.56,
  17: 69.12,
  18: 207.36,
};

export const K3_ODDS_LIST: readonly OddsItem[] = [
  ...Array.from({ length: 16 }, (_, idx) => {
    const sum = idx + 3;
    const rate = K3_SUM_ODDS[sum] ?? 0;
    return {
      playType: 1,
      playBet: String(sum),
      playRate: rate,
      playRate_Original: rate,
      playResult: String(sum),
    };
  }),
  { playType: 2, playBet: 'HL', playRate: 1.92, playRate_Original: 1.92, playResult: 'HL' },
  { playType: 3, playBet: 'OE', playRate: 1.92, playRate_Original: 1.92, playResult: 'OE' },
  { playType: 4, playBet: '2BT', playRate: 6.91, playRate_Original: 6.91, playResult: '2BT' },
  { playType: 5, playBet: '2TD', playRate: 69.12, playRate_Original: 69.12, playResult: '2TD' },
  { playType: 6, playBet: '2TF', playRate: 13.83, playRate_Original: 13.83, playResult: '2TF' },
  { playType: 7, playBet: '3TD', playRate: 207.36, playRate_Original: 207.36, playResult: '3TD' },
  { playType: 8, playBet: '3TT', playRate: 34.56, playRate_Original: 34.56, playResult: '3TT' },
  { playType: 9, playBet: '3BT', playRate: 34.56, playRate_Original: 34.56, playResult: '3BT' },
  { playType: 10, playBet: '3LT', playRate: 8.64, playRate_Original: 8.64, playResult: '3LT' },
];

export const K3_PLAY_RATE: Record<number, number> = {
  2: 1.92,
  3: 1.92,
  4: 6.91,
  5: 69.12,
  6: 13.83,
  7: 207.36,
  8: 34.56,
  9: 34.56,
  10: 8.64,
};

/** Exact 5D odds from Get5DOddsList.php */
export const D5_ODDS_LIST: readonly OddsItem[] = [
  { playID: 1, playType: 1, playBet: '0-9', playResult: '0-9', playRate: 9, playRate_Original: 9 },
  { playID: 2, playType: 2, playBet: 'H', playResult: 'H', playRate: 1.98, playRate_Original: 2 },
  { playID: 3, playType: 2, playBet: 'L', playResult: 'L', playRate: 1.98, playRate_Original: 2 },
  { playID: 4, playType: 3, playBet: 'O', playResult: 'O', playRate: 1.98, playRate_Original: 2 },
  { playID: 5, playType: 3, playBet: 'E', playResult: 'E', playRate: 1.98, playRate_Original: 2 },
];

export const D5_POSITION_LABELS: Record<number, string> = {
  1: 'A',
  2: 'B',
  3: 'C',
  4: 'D',
  5: 'E',
  6: 'SUM',
};

/** TRX WinGo selectType codes from GetTRXMyEmerdList.php */
export const TRX_SELECT_LABELS: Record<string, string> = {
  '10': 'red',
  '11': 'green',
  '12': 'violet',
  '13': 'big',
  '14': 'small',
};

export const TRX_ODDS_LIST: readonly OddsItem[] = [
  { playID: 1, playType: 1, playBet: '0-9', playResult: '0-9', playRate: 9, playRate_Original: 9 },
  { playID: 2, playType: 2, playBet: 'red', playResult: '2,4,6,8 (0=1.5x)', playRate: 2, playRate_Original: 2 },
  { playID: 3, playType: 2, playBet: 'green', playResult: '1,3,7,9 (5=1.5x)', playRate: 2, playRate_Original: 2 },
  { playID: 4, playType: 2, playBet: 'violet', playResult: '0,5', playRate: 4.5, playRate_Original: 4.5 },
  { playID: 5, playType: 3, playBet: 'big', playResult: '5,6,7,8,9', playRate: 2, playRate_Original: 2 },
  { playID: 6, playType: 3, playBet: 'small', playResult: '0,1,2,3,4', playRate: 2, playRate_Original: 2 },
];

/** MotoRace exact playTypes verified from page-saasLottery-MotoRace-5b715646.js */
export const MOTO_ODDS_LIST: readonly OddsItem[] = [
  { playID: 1, playType: 1, playBet: 'FirstNum', playResult: '1-10', playRate: 9.8, playRate_Original: 10 },
  { playID: 2, playType: 2, playBet: 'SecondNum', playResult: '1-10', playRate: 9.8, playRate_Original: 10 },
  { playID: 3, playType: 3, playBet: 'ThirdNum', playResult: '1-10', playRate: 9.8, playRate_Original: 10 },
  { playID: 4, playType: 4, playBet: 'FirstBigSmall', playResult: 'Big 6-10 / Small 1-5', playRate: 1.98, playRate_Original: 2 },
  { playID: 5, playType: 5, playBet: 'SecondBigSmall', playResult: 'Big 6-10 / Small 1-5', playRate: 1.98, playRate_Original: 2 },
  { playID: 6, playType: 6, playBet: 'ThirdBigSmall', playResult: 'Big 6-10 / Small 1-5', playRate: 1.98, playRate_Original: 2 },
  { playID: 7, playType: 7, playBet: 'FirstOddEven', playResult: 'Odd / Even', playRate: 1.98, playRate_Original: 2 },
  { playID: 8, playType: 8, playBet: 'SecondOddEven', playResult: 'Odd / Even', playRate: 1.98, playRate_Original: 2 },
  { playID: 9, playType: 9, playBet: 'ThirdOddEven', playResult: 'Odd / Even', playRate: 1.98, playRate_Original: 2 },
];
