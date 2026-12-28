import { useEffect, useRef, useState } from 'react';
import { IST_OFFSET_MS } from '../../shared/constants.js';
import type { IssueInfo } from '../../shared/types.js';
import { playSound } from '../audio/soundEngine.js';

function parseIST(istStr: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(istStr.trim());
  if (!m) return Date.parse(istStr);
  const [, y, mo, d, hh, mi, ss] = m;
  return Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(hh), Number(mi), Number(ss)) - IST_OFFSET_MS;
}

/** Syncs remaining seconds from server IST `endTime`, plays last-5s ticks, and fires `onExpire` at 0. */
export function useCountdown(
  issue: IssueInfo | null,
  onExpire: () => void,
  assetsBase = '',
): {
  remainingSec: number;
  mm: string;
  ss: string;
  locked: boolean;
} {
  const [remainingSec, setRemainingSec] = useState(0);
  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    if (!issue) return;
    const endMs = parseIST(issue.endTime);
    const serverOffsetMs = parseIST(issue.serviceTime) - Date.now();
    let fired = false;
    lastTickRef.current = null;

    const tick = () => {
      const nowAdjusted = Date.now() + serverOffsetMs;
      const diff = Math.max(0, Math.floor((endMs - nowAdjusted) / 1000));
      setRemainingSec(diff);

      if (diff !== lastTickRef.current) {
        lastTickRef.current = diff;
        if (diff <= 5 && diff > 1) {
          playSound('tick', assetsBase);
        } else if (diff === 1) {
          playSound('tickFinal', assetsBase);
        }
      }

      if (diff === 0 && !fired) {
        fired = true;
        onExpire();
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [issue?.issueNumber, issue?.endTime, issue?.serviceTime, onExpire, assetsBase]);

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  return {
    remainingSec,
    mm: String(mins).padStart(2, '0'),
    ss: String(secs).padStart(2, '0'),
    locked: remainingSec <= 5 && remainingSec >= 0 && Boolean(issue),
  };
}
