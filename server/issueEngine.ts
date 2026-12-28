import { IST_OFFSET_MS } from '../shared/constants.js';
import type { GameTableMap, IssueInfo } from '../shared/types.js';

/** Formats a timestamp (ms) in Asia/Kolkata as "YYYY-MM-DD HH:mm:ss". */
export function formatIST(epochMs: number): string {
  const ist = new Date(epochMs + IST_OFFSET_MS);
  const yyyy = ist.getUTCFullYear();
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const hh = String(ist.getUTCHours()).padStart(2, '0');
  const mi = String(ist.getUTCMinutes()).padStart(2, '0');
  const ss = String(ist.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

/** Formats a timestamp (ms) in Asia/Kolkata as "YYYYMMDD". */
export function formatISTDateCompact(epochMs: number): string {
  const ist = new Date(epochMs + IST_OFFSET_MS);
  const yyyy = ist.getUTCFullYear();
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

/**
 * Deterministic IST round generator matching Yaarwin cron scripts:
 *   K3:  10101 (1m), 10102 (3m), 10103 (5m), 10104 (10m)
 *   5D:  10201 (1m), 10202 (3m), 10203 (5m), 10204 (10m)
 *   TRX: 10301 (1m), 10302 (3m), 10303 (5m), 10304 (10m)
 */
export function getCurrentIssue(cfg: GameTableMap, nowMs = Date.now()): IssueInfo {
  const istNowMs = nowMs + IST_OFFSET_MS;
  const istDate = new Date(istNowMs);

  const dayStartIstMs = Date.UTC(
    istDate.getUTCFullYear(),
    istDate.getUTCMonth(),
    istDate.getUTCDate(),
  );
  const secondsSinceMidnight = Math.floor((istNowMs - dayStartIstMs) / 1000);
  const slotIndex = Math.floor(secondsSinceMidnight / cfg.intervalSec); // 0-based
  const sequenceNumber = slotIndex + 1; // 1-based, matching PHP `bartamankalakrama + 1`

  const startIstMs = dayStartIstMs + slotIndex * cfg.intervalSec * 1000;
  const endIstMs = startIstMs + cfg.intervalSec * 1000;

  const startEpochMs = startIstMs - IST_OFFSET_MS;
  const endEpochMs = endIstMs - IST_OFFSET_MS;

  const issueNumber = `${formatISTDateCompact(nowMs)}${cfg.issuePrefix}${String(sequenceNumber).padStart(4, '0')}`;

  return {
    issueNumber,
    startTime: formatIST(startEpochMs),
    endTime: formatIST(endEpochMs),
    serviceTime: formatIST(nowMs),
    intervalM: cfg.intervalM,
  };
}

/** Returns the previous round's issue number (for settlement/cron catch-up). */
export function getPreviousIssue(cfg: GameTableMap, nowMs = Date.now()): IssueInfo {
  return getCurrentIssue(cfg, nowMs - cfg.intervalSec * 1000);
}

/** Parses remaining seconds until the current round ends (never negative). */
export function getRemainingSeconds(issue: IssueInfo, nowMs = Date.now()): number {
  const endEpochMs = parseISTToEpochMs(issue.endTime);
  return Math.max(0, Math.floor((endEpochMs - nowMs) / 1000));
}

/** Parses "YYYY-MM-DD HH:mm:ss" in Asia/Kolkata into UTC epoch ms. */
export function parseISTToEpochMs(istString: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(istString.trim());
  if (!match) return Date.parse(istString);
  const [, y, m, d, hh, mi, ss] = match;
  const istMs = Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mi), Number(ss));
  return istMs - IST_OFFSET_MS;
}
