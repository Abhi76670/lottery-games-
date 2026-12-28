import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { BALL_ASSET_MAP, getConfigsForGame, getGameConfig, K3_SUM_ODDS } from '../shared/constants.js';
import { signJwt, verifyAuthHeader } from '../server/auth.js';
import { getCurrentIssue, getPreviousIssue, getRemainingSeconds } from '../server/issueEngine.js';
import {
  buildD5Result,
  buildK3Result,
  buildMotoResult,
  buildTrxResult,
  classifyK3Dice,
  computeD5UnitCount,
  computeK3UnitCount,
  computeMotoUnitCount,
  extractLastNumericDigit,
  generateRandomMotoResult,
  settleD5Bet,
  settleK3Bet,
  settleMotoBet,
  settleTrxBet,
} from '../server/settlement.js';
import { signPayload, verifySignature } from '../server/signature.js';

// Fixed timestamp: 2026-12-27 12:05:10 IST = 2026-12-27T06:35:10Z
const FIXED_UTC_MS = Date.UTC(2026, 11, 27, 6, 35, 10);

test('IST issue numbers and prefixes match Yaarwin for all 12 rounds', () => {
  const expected: Array<[number, string, number]> = [
    // K3
    [9, '20261227101010726', 50],
    [10, '20261227101020242', 50],
    [11, '20261227101030146', 290],
    [12, '20261227101040073', 290],
    // 5D
    [5, '20261227102010726', 50],
    [6, '20261227102020242', 50],
    [7, '20261227102030146', 290],
    [8, '20261227102040073', 290],
    // TRX
    [13, '20261227103010726', 50],
    [14, '20261227103020242', 50],
    [15, '20261227103030146', 290],
    [16, '20261227103040073', 290],
    // Moto Race
    [17, '20261227104010726', 50],
    [18, '20261227104020242', 50],
    [19, '20261227104030146', 290],
    [20, '20261227104040073', 290],
  ];

  for (const [typeId, expectedIssue, expectedRemain] of expected) {
    const cfg = getGameConfig(typeId);
    assert.ok(cfg, `Missing config for typeId ${typeId}`);
    const issue = getCurrentIssue(cfg, FIXED_UTC_MS);
    assert.equal(issue.issueNumber, expectedIssue, `typeId=${typeId}`);
    assert.equal(getRemainingSeconds(issue, FIXED_UTC_MS), expectedRemain, `remain typeId=${typeId}`);
    const prev = getPreviousIssue(cfg, FIXED_UTC_MS);
    assert.equal(BigInt(issue.issueNumber) - BigInt(prev.issueNumber), 1n);
  }

  // Verify typeID 16 mislabel fix
  const trxTypes = getConfigsForGame('trx');
  assert.equal(trxTypes.find((t) => t.typeId === 16)?.typeName, 'TRX Win 10 Minute');
  assert.equal(trxTypes.find((t) => t.typeId === 16)?.intervalM, 10);
});

test('K3 dice classification and unit-bet combinatorics match PHP rules', () => {
  assert.equal(classifyK3Dice(3, 3, 3), 3); // triple
  assert.equal(classifyK3Dice(2, 2, 5), 2); // double
  assert.equal(classifyK3Dice(4, 2, 3), 1); // consecutive (2-3-4)
  assert.equal(classifyK3Dice(1, 3, 6), 0); // 3 different non-consecutive

  assert.equal(computeK3UnitCount('4', '1,2,3'), 3);
  assert.equal(computeK3UnitCount('4', '1,2,3,4,5,6'), 15);
  assert.equal(computeK3UnitCount('9', '1,2,3,4'), 4);
  assert.equal(computeK3UnitCount('9', '1,2,3,4,5,6'), 20);
  assert.equal(computeK3UnitCount('5', '22,:5:,:6:'), 2);
  assert.equal(computeK3UnitCount('5,6', '22,:5::,|33,44'), 3);
  assert.equal(computeK3UnitCount('4,9,10', '1,2,3.,|1,2,3,4,ABC'), 8);
});

test('K3 settlement calculates exact 2%-fee payouts across all playTypes', () => {
  const triple1 = buildK3Result(1, 1, 1); // sum 3, small, odd
  assert.equal(settleK3Bet('1', '3', 10, 1, triple1), +(9.8 * K3_SUM_ODDS[3]!).toFixed(2));
  assert.equal(settleK3Bet('2', 'L', 10, 1, triple1), +(9.8 * 1.92).toFixed(2));
  assert.equal(settleK3Bet('2', 'H', 10, 1, triple1), 0);
  assert.equal(settleK3Bet('3', 'O', 10, 1, triple1), +(9.8 * 1.92).toFixed(2));
  assert.equal(settleK3Bet('7', '111', 10, 1, triple1), +(9.8 * 207.36).toFixed(2));
  assert.equal(settleK3Bet('8', 'AAA', 10, 1, triple1), +(9.8 * 34.56).toFixed(2));
  assert.equal(settleK3Bet('1', '18', 10, 1, buildK3Result(6, 6, 6)), +(9.8 * 207.36).toFixed(2));

  const pair = buildK3Result(4, 4, 2); // sum 10, small, even
  assert.equal(settleK3Bet('2', 'L', 10, 1, pair), +(9.8 * 1.92).toFixed(2));
  assert.equal(settleK3Bet('5', '44,:2:', 10, 1, pair), +(9.8 * 69.12).toFixed(2));
  assert.equal(settleK3Bet('6', '44', 10, 1, pair), +(9.8 * 13.83).toFixed(2));
  assert.equal(settleK3Bet('4', '2,4', 10, 1, pair), +(9.8 * 6.91).toFixed(2));
  assert.equal(settleK3Bet('9', '2,4,6', 10, 1, pair), 0); // only 2 unique dice

  const consec = buildK3Result(5, 3, 4); // sum 12, big, even, consecutive
  assert.equal(settleK3Bet('2', 'H', 10, 1, consec), +(9.8 * 1.92).toFixed(2));
  assert.equal(settleK3Bet('9', '3,4,5', 10, 1, consec), +(9.8 * 34.56).toFixed(2));
  assert.equal(settleK3Bet('10', 'ABC', 10, 1, consec), +(9.8 * 8.64).toFixed(2));
  assert.equal(settleK3Bet('9,10', '3,4,5,ABC', 10, 1, consec), +(9.8 * (34.56 + 8.64)).toFixed(2));
});

test('5D settlement matches A-E exact digits (9x) and H/L/O/E (1.98x)', () => {
  assert.equal(computeD5UnitCount('H|O|5'), 3);
  const res = buildD5Result(0, 5, 8, 2, 7); // sum = 22 (Small, Even)
  assert.equal(settleD5Bet(1, '0|L|E', 10, 1, res), +(10 * 9 + 10 * 1.98 + 10 * 1.98).toFixed(2));
  assert.equal(settleD5Bet(2, '5|H|O', 10, 1, res), +(10 * 9 + 10 * 1.98 + 10 * 1.98).toFixed(2));
  assert.equal(settleD5Bet(6, 'L|E', 10, 1, res), +(10 * 1.98 * 2).toFixed(2));
  assert.equal(settleD5Bet(6, 'H', 10, 1, res), 0);
  // Sum 23 is Big
  assert.equal(settleD5Bet(6, 'H|O', 10, 1, buildD5Result(0, 5, 8, 2, 8)), +(10 * 1.98 * 2).toFixed(2));
});

test('TRX WinGo hash parsing and split-color payouts (0/5) match trxupkid.php', () => {
  assert.equal(extractLastNumericDigit('000000abcd7ef'), 7);
  const res0 = buildTrxResult('68000001', '000000abc0def');
  assert.equal(res0.colour, 'red,violet');
  assert.equal(settleTrxBet(10, 100, 1, res0), 147); // 98 * 1.5
  assert.equal(settleTrxBet(12, 100, 1, res0), 441); // 98 * 4.5
  assert.equal(settleTrxBet(14, 100, 1, res0), 196); // 98 * 2
  assert.equal(settleTrxBet(0, 100, 1, res0), 882);  // 98 * 9
  assert.equal(settleTrxBet(11, 100, 1, res0), 0);

  const res5 = buildTrxResult('68000002', '000000abc5def');
  assert.equal(res5.colour, 'green,violet');
  assert.equal(settleTrxBet(11, 100, 1, res5), 147); // 98 * 1.5
  assert.equal(settleTrxBet(12, 100, 1, res5), 441); // 98 * 4.5
  assert.equal(settleTrxBet(13, 100, 1, res5), 196); // 98 * 2

  const res8 = buildTrxResult('68000003', '000000abc8def');
  assert.equal(res8.colour, 'red');
  assert.equal(settleTrxBet(10, 100, 1, res8), 196); // 98 * 2
});

test('JWT HS256 auth and MD5 signature verify cleanly and reject tampering', () => {
  process.env.APP_JWT_SECRET = 'unit-test-secret-0123456789abcdef';
  const token = signJwt({ id: 42, mobile: '9999999999' }, 3600);
  const claims = verifyAuthHeader(`Bearer ${token}`);
  assert.equal(claims?.id, 42);
  assert.equal(verifyAuthHeader(`Bearer ${token}x`), null);

  const expired = signJwt({ id: 42, exp: Math.floor(Date.now() / 1000) - 10 });
  assert.equal(verifyAuthHeader(`Bearer ${expired}`), null);

  const payload = { language: 0, random: 'abc123', typeId: 9 };
  const sig = signPayload(payload);
  assert.equal(verifySignature(payload, sig), true);
  assert.equal(verifySignature({ ...payload, typeId: 10 }, sig), false);
});

test('MotoRace shuffle produces unique 1..10 ranking and settles exact payouts', () => {
  const rnd = generateRandomMotoResult();
  assert.equal(rnd.ranking.length, 10);
  assert.equal(new Set(rnd.ranking).size, 10);
  for (let b = 1; b <= 10; b++) assert.ok(rnd.ranking.includes(b));

  const fixed = buildMotoResult([7, 2, 10, 4, 1, 8, 5, 9, 3, 6]); // 1st=7(Big,Odd), 2nd=2(Small,Even), 3rd=10(Big,Even)
  assert.equal(computeMotoUnitCount('7|3|9'), 3);
  assert.equal(settleMotoBet('FirstNum', '7|3', 10, 1, fixed), 98); // 10 * 9.8
  assert.equal(settleMotoBet('FirstBigSmall', 'Big', 10, 1, fixed), 19.8);
  assert.equal(settleMotoBet('FirstBigSmall', 'Small', 10, 1, fixed), 0);
  assert.equal(settleMotoBet('FirstOddEven', 'Odd', 10, 1, fixed), 19.8);
  assert.equal(settleMotoBet('SecondNum', '2', 10, 1, fixed), 98);
  assert.equal(settleMotoBet('SecondBigSmall', 'Small', 10, 1, fixed), 19.8);
  assert.equal(settleMotoBet('SecondOddEven', 'Even', 10, 1, fixed), 19.8);
  assert.equal(settleMotoBet('ThirdNum', '10', 10, 1, fixed), 98);
  assert.equal(settleMotoBet('ThirdBigSmall', 'Big', 10, 1, fixed), 19.8);
  assert.equal(settleMotoBet('ThirdOddEven', 'Even', 10, 1, fixed), 19.8);
});

test('All 10 real ball assets and 9 audio files are bundled inside public/lottery-assets/', () => {
  const pkgRoot = process.cwd();
  for (let d = 0; d <= 9; d++) {
    const rel = BALL_ASSET_MAP[d]!;
    assert.ok(existsSync(resolve(pkgRoot, 'public', rel.replace(/^\/+/, ''))), `Missing ball asset ${rel}`);
  }
  const requiredSounds = [
    'change.mp3',
    'tap.wav',
    'tick.wav',
    'tick_final.wav',
    'dice_roll.wav',
    'reel_stop.wav',
    'race_start.wav',
    'win.wav',
    'lose.wav',
  ];
  for (const s of requiredSounds) {
    assert.ok(existsSync(resolve(pkgRoot, 'public/lottery-assets/sounds', s)), `Missing sound ${s}`);
  }
  assert.ok(existsSync(resolve(pkgRoot, 'public/lottery-assets/logo/yaarwin-logo.png')));
});
