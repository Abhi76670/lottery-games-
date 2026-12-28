import { randomBytes, randomInt } from 'node:crypto';
import {
  K3_PLAY_RATE,
  K3_SUM_ODDS,
  NET_STAKE_FACTOR,
  TRX_SELECT_LABELS,
} from '../shared/constants.js';
import type {
  D5SettlementResult,
  K3SettlementResult,
  MotoSettlementResult,
  TrxSettlementResult,
} from '../shared/types.js';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function nCr(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  if (r === 0 || r === n) return 1;
  let num = 1;
  let den = 1;
  for (let i = 1; i <= r; i++) {
    num *= n - i + 1;
    den *= i;
  }
  return Math.round(num / den);
}

// ============================================================================
// K3 (Dice 1..6 x 3)
// ============================================================================

export function classifyK3Dice(d1: number, d2: number, d3: number): 0 | 1 | 2 | 3 {
  if (d1 === d2 && d2 === d3) return 3; // triple
  if (d1 === d2 || d1 === d3 || d2 === d3) return 2; // double
  const sorted = [d1, d2, d3].sort((a, b) => a - b);
  if (sorted[2]! - sorted[1]! === 1 && sorted[1]! - sorted[0]! === 1) return 1; // consecutive
  return 0; // mixed / 3 different
}

export function buildK3Result(d1: number, d2: number, d3: number): K3SettlementResult {
  const sum = d1 + d2 + d3;
  return {
    dice: [d1, d2, d3],
    premium: `${d1}${d2}${d3}`,
    sum,
    gameType: classifyK3Dice(d1, d2, d3),
    isBig: sum >= 11,
    isOdd: sum % 2 === 1,
  };
}

export function generateRandomK3Result(): K3SettlementResult {
  return buildK3Result(randomInt(1, 7), randomInt(1, 7), randomInt(1, 7));
}

function parseK3Type5(selectType: string): { pairs: number[]; singles: number[] } {
  const tokens = selectType.split(',').map((t) => t.trim()).filter(Boolean);
  const pairs: number[] = [];
  const singles: number[] = [];
  for (const token of tokens) {
    const singleMatch = /^:([1-6]):$/.exec(token);
    if (singleMatch) {
      singles.push(Number(singleMatch[1]));
      continue;
    }
    const pairMatch = /^([1-6])\1$/.exec(token);
    if (pairMatch) {
      pairs.push(Number(pairMatch[1]));
      continue;
    }
    if (/^[1-6]$/.test(token)) {
      singles.push(Number(token));
    }
  }
  return { pairs, singles };
}

function parseDiceNumbers(raw: string): number[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[1-6]{1,3}$/.test(s))
    .map((s) => Number(s));
}

/**
 * Exact unit-bet count matching K3GameBetting.php for single and combo gameTypes:
 * "1".."10", "5,6", "4,9", "4,10", "9,10", "4,9,10"
 */
export function computeK3UnitCount(gameType: string, selectType: string): number {
  const gt = String(gameType).trim();
  const st = String(selectType).trim();
  if (!st) return 0;

  if (gt === '5,6') {
    const [part2 = '', part1 = ''] = st.split(':,|');
    const c1 = part1.split(',').filter(Boolean).length;
    const { pairs, singles } = parseK3Type5(part2);
    const c2 = pairs.length * singles.length;
    return c1 + c2;
  }

  if (gt === '4,9') {
    const [part1 = '', part2 = ''] = st.split('.,|');
    const c1 = nCr(parseDiceNumbers(part1).length, 2);
    const c2 = nCr(parseDiceNumbers(part2).length, 3);
    return c1 + c2;
  }

  if (gt === '4,10') {
    const [part1 = '', part2 = ''] = st.split('.,|');
    const c1 = nCr(parseDiceNumbers(part1).length, 2);
    const c2 = part2.split(',').filter(Boolean).length;
    return c1 + c2;
  }

  if (gt === '9,10') {
    const items = st.split(',').map((s) => s.trim()).filter(Boolean);
    const threeDiff = items.filter((s) => /^[1-6]$/.test(s));
    const hasConsec = items.some((s) => s.toUpperCase() === 'ABC' || s === '3LT');
    return nCr(threeDiff.length, 3) + (hasConsec ? 1 : 0);
  }

  if (gt === '4,9,10') {
    const [part1 = '', part2 = ''] = st.split('.,|');
    const c1 = nCr(parseDiceNumbers(part1).length, 2);
    const items2 = part2.split(',').map((s) => s.trim()).filter(Boolean);
    const threeDiff = items2.filter((s) => /^[1-6]$/.test(s));
    const hasConsec = items2.some((s) => s.toUpperCase() === 'ABC' || s === '3LT');
    return c1 + nCr(threeDiff.length, 3) + (hasConsec ? 1 : 0);
  }

  if (gt === '4') {
    return nCr(parseDiceNumbers(st).length, 2);
  }

  if (gt === '5') {
    const { pairs, singles } = parseK3Type5(st);
    return pairs.length * singles.length;
  }

  if (gt === '9') {
    return nCr(parseDiceNumbers(st).length, 3);
  }

  return st.split(',').map((s) => s.trim()).filter(Boolean).length;
}

/**
 * Evaluates a K3 entry against the drawn 3 dice and returns the exact payout amount.
 * Each unit bet stake is `amount * betCount * 0.98` (2% service fee).
 */
export function settleK3Bet(
  gameType: string,
  selectType: string,
  unitAmount: number,
  betCount: number,
  result: K3SettlementResult,
): number {
  const unitNet = unitAmount * betCount * NET_STAKE_FACTOR;
  const gt = String(gameType).trim();
  const st = String(selectType).trim();
  const [d1, d2, d3] = result.dice;
  const sorted = [d1, d2, d3].sort((a, b) => a - b);
  const counts = new Map<number, number>();
  for (const d of sorted) counts.set(d, (counts.get(d) ?? 0) + 1);
  const uniqueDigits = [...counts.keys()];
  const pairDigit = [...counts.entries()].find(([, c]) => c === 2)?.[0] ?? null;
  const singleForPair = [...counts.entries()].find(([, c]) => c === 1)?.[0] ?? null;
  const tripleDigit = [...counts.entries()].find(([, c]) => c === 3)?.[0] ?? null;
  const isConsecutive = result.gameType === 1;
  const isAllDifferent = result.gameType === 0 || result.gameType === 1;

  let payout = 0;

  const evalSingle = (type: string, sel: string): void => {
    const tokens = sel.split(',').map((t) => t.trim()).filter(Boolean);
    if (type === '1') {
      for (const tok of tokens) {
        if (Number(tok) === result.sum) {
          payout += unitNet * (K3_SUM_ODDS[result.sum] ?? 0);
        }
      }
    } else if (type === '2') {
      for (const tok of tokens) {
        const up = tok.toUpperCase();
        if ((up === 'H' || up === 'BIG') && result.isBig) payout += unitNet * K3_PLAY_RATE[2]!;
        if ((up === 'L' || up === 'SMALL') && !result.isBig) payout += unitNet * K3_PLAY_RATE[2]!;
      }
    } else if (type === '3') {
      for (const tok of tokens) {
        const up = tok.toUpperCase();
        if ((up === 'O' || up === 'ODD') && result.isOdd) payout += unitNet * K3_PLAY_RATE[3]!;
        if ((up === 'E' || up === 'EVEN') && !result.isOdd) payout += unitNet * K3_PLAY_RATE[3]!;
      }
    } else if (type === '4') {
      const picks = parseDiceNumbers(sel);
      for (let i = 0; i < picks.length; i++) {
        for (let j = i + 1; j < picks.length; j++) {
          if (uniqueDigits.includes(picks[i]!) && uniqueDigits.includes(picks[j]!)) {
            payout += unitNet * K3_PLAY_RATE[4]!;
          }
        }
      }
    } else if (type === '5') {
      if (pairDigit !== null && singleForPair !== null) {
        const { pairs, singles } = parseK3Type5(sel);
        if (pairs.includes(pairDigit) && singles.includes(singleForPair)) {
          payout += unitNet * K3_PLAY_RATE[5]!;
        }
      }
    } else if (type === '6') {
      if (pairDigit !== null) {
        const pairCode = `${pairDigit}${pairDigit}`;
        if (tokens.includes(pairCode) || tokens.includes(String(pairDigit))) {
          payout += unitNet * K3_PLAY_RATE[6]!;
        }
      }
    } else if (type === '7') {
      if (tripleDigit !== null) {
        const tripleCode = `${tripleDigit}${tripleDigit}${tripleDigit}`;
        if (tokens.includes(tripleCode) || tokens.includes(String(tripleDigit))) {
          payout += unitNet * K3_PLAY_RATE[7]!;
        }
      }
    } else if (type === '8') {
      if (tripleDigit !== null && tokens.length > 0) {
        payout += unitNet * K3_PLAY_RATE[8]!;
      }
    } else if (type === '9') {
      if (isAllDifferent) {
        const picks = parseDiceNumbers(sel);
        for (let i = 0; i < picks.length; i++) {
          for (let j = i + 1; j < picks.length; j++) {
            for (let k = j + 1; k < picks.length; k++) {
              if (
                uniqueDigits.includes(picks[i]!) &&
                uniqueDigits.includes(picks[j]!) &&
                uniqueDigits.includes(picks[k]!)
              ) {
                payout += unitNet * K3_PLAY_RATE[9]!;
              }
            }
          }
        }
      }
    } else if (type === '10') {
      if (isConsecutive && tokens.length > 0) {
        payout += unitNet * K3_PLAY_RATE[10]!;
      }
    }
  };

  if (gt === '5,6') {
    const [part2 = '', part1 = ''] = st.split(':,|');
    evalSingle('5', part2);
    evalSingle('6', part1);
  } else if (gt === '4,9') {
    const [part1 = '', part2 = ''] = st.split('.,|');
    evalSingle('4', part1);
    evalSingle('9', part2);
  } else if (gt === '4,10') {
    const [part1 = '', part2 = ''] = st.split('.,|');
    evalSingle('4', part1);
    evalSingle('10', part2);
  } else if (gt === '9,10') {
    const items = st.split(',').map((s) => s.trim()).filter(Boolean);
    const threeDiff = items.filter((s) => /^[1-6]$/.test(s)).join(',');
    const consec = items.filter((s) => s.toUpperCase() === 'ABC' || s === '3LT').join(',');
    if (threeDiff) evalSingle('9', threeDiff);
    if (consec) evalSingle('10', consec);
  } else if (gt === '4,9,10') {
    const [part1 = '', part2 = ''] = st.split('.,|');
    evalSingle('4', part1);
    evalSingle('9,10', part2);
  } else {
    evalSingle(gt, st);
  }

  return round2(payout);
}

// ============================================================================
// 5D (Digits A, B, C, D, E in 0..9 + Sum 0..45)
// ============================================================================

export function buildD5Result(d0: number, d1: number, d2: number, d3: number, d4: number): D5SettlementResult {
  const digits: [number, number, number, number, number] = [d0, d1, d2, d3, d4];
  const sum = d0 + d1 + d2 + d3 + d4;
  return {
    digits,
    premium: digits.join(''),
    sum,
  };
}

export function generateRandomD5Result(): D5SettlementResult {
  return buildD5Result(
    randomInt(0, 10),
    randomInt(0, 10),
    randomInt(0, 10),
    randomInt(0, 10),
    randomInt(0, 10),
  );
}

export function computeD5UnitCount(selectType: string): number {
  return String(selectType)
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean).length;
}

/**
 * Exact 5D payout matching nayakaphalitansa_mulaka_unohs_aidudi.php:
 * - Position gameType 1=A, 2=B, 3=C, 4=D, 5=E, 6=SUM
 * - Exact digit (0-9): unitStake * 9
 * - Big/Small (H/L) or Odd/Even (O/E): unitStake * 1.98
 *   - Digit threshold: Big 5..9, Small 0..4
 *   - Sum threshold:   Big 23..45, Small 0..22
 */
export function settleD5Bet(
  gameType: number | string,
  selectType: string,
  unitAmount: number,
  betCount: number,
  result: D5SettlementResult,
): number {
  const pos = Number(gameType);
  const picks = String(selectType)
    .split('|')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  const unitStake = unitAmount * betCount;
  const target = pos >= 1 && pos <= 5 ? result.digits[pos - 1]! : result.sum;
  const isSum = pos === 6;

  let payout = 0;
  for (const pick of picks) {
    if (!isSum && /^[0-9]$/.test(pick) && Number(pick) === target) {
      payout += unitStake * 9;
    } else if (pick === 'H' || pick === 'BIG') {
      if (isSum ? target >= 23 : target >= 5) payout += unitStake * 1.98;
    } else if (pick === 'L' || pick === 'SMALL') {
      if (isSum ? target <= 22 : target <= 4) payout += unitStake * 1.98;
    } else if (pick === 'O' || pick === 'ODD') {
      if (target % 2 === 1) payout += unitStake * 1.98;
    } else if (pick === 'E' || pick === 'EVEN') {
      if (target % 2 === 0) payout += unitStake * 1.98;
    }
  }
  return round2(payout);
}

// ============================================================================
// TRX WinGo (Tron Block Hash last numeric digit 0..9)
// ============================================================================

export function extractLastNumericDigit(hash: string): number {
  for (let i = hash.length - 1; i >= 0; i--) {
    const ch = hash[i]!;
    if (ch >= '0' && ch <= '9') return Number(ch);
  }
  return 0;
}

export function getTrxColour(digit: number): 'red' | 'green' | 'red,violet' | 'green,violet' {
  if (digit === 0) return 'red,violet';
  if (digit === 5) return 'green,violet';
  return digit % 2 === 1 ? 'green' : 'red';
}

export function buildTrxResult(blockNumber: string, blockHash: string): TrxSettlementResult {
  const digit = extractLastNumericDigit(blockHash);
  return {
    digit,
    colour: getTrxColour(digit),
    isBig: digit >= 5,
    blockNumber,
    blockHash,
    premium: String(digit),
  };
}

export function generateFallbackTrxResult(): TrxSettlementResult {
  const blockHash = `00000000040b4803${randomBytes(24).toString('hex')}`;
  const blockNumber = String(68000000 + Math.floor(Date.now() / 3000) % 900000);
  return buildTrxResult(blockNumber, blockHash);
}

/** Fetches latest Tron block from Tronscan API with safe fallback. */
export async function fetchTrxResult(tronscanUrl?: string): Promise<TrxSettlementResult> {
  const baseUrl = tronscanUrl || process.env.TRONSCAN_API_URL || 'https://apilist.tronscanapi.com/api/block';
  try {
    const end = Date.now();
    const start = end - 120_000;
    const url = `${baseUrl}?sort=-number&limit=5&start_timestamp=${start}&end_timestamp=${end}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (res.ok) {
      const json = (await res.json()) as { data?: Array<{ hash?: string; number?: number | string }> };
      const block = json.data?.[0];
      if (block?.hash && block?.number !== undefined) {
        return buildTrxResult(String(block.number), String(block.hash));
      }
    }
  } catch {
    // Fallback below keeps rounds running smoothly if Tronscan rate-limits.
  }
  return generateFallbackTrxResult();
}

export function normalizeTrxSelectLabel(selectType: string | number): string {
  const raw = String(selectType).trim().toLowerCase();
  return TRX_SELECT_LABELS[raw] ?? raw;
}

/**
 * Exact TRX WinGo payout matching trxupkid.php:
 * - Net stake = amount * betCount * 0.98
 * - Digit 0..9:      9x
 * - Red (10):        2x on 2,4,6,8; 1.5x on 0
 * - Green (11):      2x on 1,3,7,9; 1.5x on 5
 * - Violet (12):     4.5x on 0,5
 * - Big (13):        2x on 5..9
 * - Small (14):      2x on 0..4
 */
export function settleTrxBet(
  selectType: string | number,
  unitAmount: number,
  betCount: number,
  result: TrxSettlementResult,
): number {
  const net = round2(unitAmount * betCount * NET_STAKE_FACTOR);
  const sel = String(selectType).trim().toLowerCase();
  const d = result.digit;

  if (/^[0-9]$/.test(sel)) {
    return Number(sel) === d ? round2(net * 9) : 0;
  }
  if (sel === '10' || sel === 'red') {
    if (d === 0) return round2(net * 1.5);
    if (d === 2 || d === 4 || d === 6 || d === 8) return round2(net * 2);
    return 0;
  }
  if (sel === '11' || sel === 'green') {
    if (d === 5) return round2(net * 1.5);
    if (d === 1 || d === 3 || d === 7 || d === 9) return round2(net * 2);
    return 0;
  }
  if (sel === '12' || sel === 'violet') {
    return d === 0 || d === 5 ? round2(net * 4.5) : 0;
  }
  if (sel === '13' || sel === 'big') {
    return d >= 5 ? round2(net * 2) : 0;
  }
  if (sel === '14' || sel === 'small') {
    return d <= 4 ? round2(net * 2) : 0;
  }
  return 0;
}

// ============================================================================
// Moto Race (10-bike ranking race: 1..10 shuffled each round)
// ============================================================================

export function buildMotoResult(ranking: number[]): MotoSettlementResult {
  if (ranking.length !== 10) {
    throw new Error('MotoRace ranking must contain exactly 10 bikes (1..10)');
  }
  return {
    ranking: [...ranking],
    encoded: ranking.join(','),
    top3: [ranking[0]!, ranking[1]!, ranking[2]!],
  };
}

export function generateRandomMotoResult(): MotoSettlementResult {
  const bikes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  for (let i = bikes.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    const tmp = bikes[i]!;
    bikes[i] = bikes[j]!;
    bikes[j] = tmp;
  }
  return buildMotoResult(bikes);
}

export function computeMotoUnitCount(selectType: string): number {
  return String(selectType)
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean).length;
}

/**
 * Exact MotoRace settlement matching page-saasLottery-MotoRace-5b715646.js playTypes:
 * - FirstNum / SecondNum / ThirdNum: exact bike 1..10 -> 9.8x per unit stake
 * - First/Second/Third BigSmall: Big (6..10) / Small (1..5) -> 1.98x per unit stake
 * - First/Second/Third OddEven:  Odd / Even -> 1.98x per unit stake
 */
export function settleMotoBet(
  gameType: string,
  selectType: string,
  unitAmount: number,
  betCount: number,
  result: MotoSettlementResult,
): number {
  const gt = String(gameType).trim();
  const picks = String(selectType)
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  const unitStake = unitAmount * betCount;

  const posIndex = gt.startsWith('First') ? 0 : gt.startsWith('Second') ? 1 : gt.startsWith('Third') ? 2 : -1;
  if (posIndex < 0) return 0;
  const winner = result.ranking[posIndex]!;

  let payout = 0;
  for (const pick of picks) {
    const up = pick.toUpperCase();
    if (gt.endsWith('Num')) {
      if (Number(pick) === winner) payout += unitStake * 9.8;
    } else if (gt.endsWith('BigSmall')) {
      if ((up === 'BIG' || up === 'H') && winner >= 6) payout += unitStake * 1.98;
      if ((up === 'SMALL' || up === 'L') && winner <= 5) payout += unitStake * 1.98;
    } else if (gt.endsWith('OddEven')) {
      if ((up === 'ODD' || up === 'O') && winner % 2 === 1) payout += unitStake * 1.98;
      if ((up === 'EVEN' || up === 'E') && winner % 2 === 0) payout += unitStake * 1.98;
    }
  }
  return round2(payout);
}
