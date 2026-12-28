import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getConfigsForGame, K3_SUM_ODDS } from '../../shared/constants.js';
import type { IssueInfo, K3HistoryItem, K3TypeId, MyBetItem } from '../../shared/types.js';
import type { LotteryClient } from '../api/client.js';
import { playSound } from '../audio/soundEngine.js';
import { useCountdown } from '../hooks/useCountdown.js';
import { BetDrawer } from './BetDrawer.js';
import { DiceSvg } from './DiceSvg.js';
import { ResultPopup } from './ResultPopup.js';
import { YaarWinLoader } from './YaarWinLoader.js';

type K3PlayTab = 'total' | '2same' | '3same' | 'diff';
type HistTab = 'game' | 'chart' | 'my';

export interface K3GameProps {
  client: LotteryClient;
  onBalanceChange?: (balance: number) => void;
  logoSrc?: string;
  assetsBase?: string;
}

const K3_TYPES = getConfigsForGame('k3');

function nCr(n: number, r: number): number {
  if (n < r) return 0;
  let res = 1;
  for (let i = 1; i <= r; i++) res = (res * (n - i + 1)) / i;
  return Math.round(res);
}

export function K3Game({ client, onBalanceChange, logoSrc, assetsBase = '' }: K3GameProps) {
  const [typeId, setTypeId] = useState<K3TypeId>(9);
  const [issue, setIssue] = useState<IssueInfo | null>(null);
  const [latest, setLatest] = useState<K3HistoryItem | null>(null);
  const [history, setHistory] = useState<K3HistoryItem[]>([]);
  const [myBets, setMyBets] = useState<MyBetItem[]>([]);
  const [pageNo, setPageNo] = useState(1);
  const [totalPage, setTotalPage] = useState(1);
  const [playTab, setPlayTab] = useState<K3PlayTab>('total');
  const [histTab, setHistTab] = useState<HistTab>('game');

  const [selSums, setSelSums] = useState<number[]>([]);
  const [selBS, setSelBS] = useState<'H' | 'L' | null>(null);
  const [selOE, setSelOE] = useState<'O' | 'E' | null>(null);
  const [sel2SameAny, setSel2SameAny] = useState<number[]>([]);
  const [sel2SamePair, setSel2SamePair] = useState<number[]>([]);
  const [sel2SameSingle, setSel2SameSingle] = useState<number[]>([]);
  const [sel3SameExact, setSel3SameExact] = useState<number[]>([]);
  const [sel3SameAny, setSel3SameAny] = useState(false);
  const [sel3Diff, setSel3Diff] = useState<number[]>([]);
  const [sel3Consec, setSel3Consec] = useState(false);
  const [sel2Diff, setSel2Diff] = useState<number[]>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [popup, setPopup] = useState<{ open: boolean; issue: string; won: boolean | null; payout: number; summary: string }>({
    open: false,
    issue: '',
    won: null,
    payout: 0,
    summary: '',
  });
  const lastIssueSeenRef = useRef<string | null>(null);

  const activeCfg = useMemo(() => K3_TYPES.find((c) => c.typeId === typeId) ?? K3_TYPES[0]!, [typeId]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };

  const loadData = useCallback(async () => {
    try {
      const [issRes, latRes, hisRes, myRes] = await Promise.all([
        client.getK3Issue(typeId),
        client.getK3Latest(typeId),
        client.getK3History(typeId, pageNo, 10),
        client.getK3MyHistory(typeId, pageNo, 10),
      ]);
      if (issRes.code === 0 && issRes.data) setIssue(issRes.data);
      if (latRes.code === 0 && latRes.data) {
        const isNewDraw = lastIssueSeenRef.current !== null && lastIssueSeenRef.current !== latRes.data.issueNumber;
        lastIssueSeenRef.current = latRes.data.issueNumber;
        setLatest(latRes.data);
        if (isNewDraw) {
          playSound('diceRoll', assetsBase);
          const myWin = (myRes.data?.list ?? []).find((b) => b.issueNumber === latRes.data!.issueNumber && b.state !== 2);
          setPopup({
            open: true,
            issue: latRes.data.issueNumber,
            won: myWin ? myWin.state === 1 : null,
            payout: myWin ? Number(myWin.profitAmount ?? 0) : 0,
            summary: `Dice: ${latRes.data.premium.split('').join(' - ')} · Sum ${latRes.data.sumCount} (${latRes.data.sumCount >= 11 ? 'Big' : 'Small'} · ${latRes.data.sumCount % 2 === 1 ? 'Odd' : 'Even'})`,
          });
        }
      }
      if (hisRes.code === 0 && hisRes.data) {
        setHistory(hisRes.data.list ?? []);
        if (histTab !== 'my') setTotalPage(hisRes.data.totalPage ?? 1);
      }
      if (myRes.code === 0 && myRes.data) {
        setMyBets(myRes.data.list ?? []);
        if (histTab === 'my') setTotalPage(myRes.data.totalPage ?? 1);
      }
    } catch {
      // Keep UI responsive.
    }
  }, [client, typeId, pageNo, histTab, assetsBase]);

  useEffect(() => {
    lastIssueSeenRef.current = null;
    void loadData();
  }, [typeId]);

  useEffect(() => {
    void loadData();
  }, [pageNo, histTab]);

  const { mm, ss, locked } = useCountdown(issue, loadData, assetsBase);

  const toggleNum = (arr: number[], setArr: (v: number[]) => void, n: number) => {
    playSound('tap', assetsBase);
    setArr(arr.includes(n) ? arr.filter((x) => x !== n) : [...arr, n].sort((a, b) => a - b));
  };

  const pendingBet = useMemo(() => {
    if (playTab === 'total') {
      if (selSums.length > 0) return { gameType: '1', selectType: selSums.join(','), units: selSums.length, label: `Total ${selSums.join(', ')}` };
      if (selBS) return { gameType: '2', selectType: selBS, units: 1, label: selBS === 'H' ? 'Big' : 'Small' };
      if (selOE) return { gameType: '3', selectType: selOE, units: 1, label: selOE === 'O' ? 'Odd' : 'Even' };
    } else if (playTab === '2same') {
      const hasPairCombo = sel2SamePair.length > 0 && sel2SameSingle.length > 0;
      const hasAny = sel2SameAny.length > 0;
      if (hasPairCombo && hasAny) {
        const p2 = [...sel2SamePair.map((d) => `${d}${d}`), ...sel2SameSingle.map((d) => `:${d}:`)].join(',');
        const p1 = sel2SameAny.map((d) => `${d}${d}`).join(',');
        return { gameType: '5,6', selectType: `${p2}:,|${p1}`, units: sel2SamePair.length * sel2SameSingle.length + sel2SameAny.length, label: '2 Same Combo' };
      }
      if (hasPairCombo) {
        const st = [...sel2SamePair.map((d) => `${d}${d}`), ...sel2SameSingle.map((d) => `:${d}:`)].join(',');
        return { gameType: '5', selectType: st, units: sel2SamePair.length * sel2SameSingle.length, label: '2 Same Specific' };
      }
      if (hasAny) {
        return { gameType: '6', selectType: sel2SameAny.map((d) => `${d}${d}`).join(','), units: sel2SameAny.length, label: `2 Same Any (${sel2SameAny.map((d) => `${d}${d}`).join(',')})` };
      }
    } else if (playTab === '3same') {
      if (sel3SameExact.length > 0) {
        return { gameType: '7', selectType: sel3SameExact.map((d) => `${d}${d}${d}`).join(','), units: sel3SameExact.length, label: `3 Same (${sel3SameExact.map((d) => `${d}${d}${d}`).join(',')})` };
      }
      if (sel3SameAny) return { gameType: '8', selectType: 'AAA', units: 1, label: 'Any 3 Same' };
    } else if (playTab === 'diff') {
      const c2 = nCr(sel2Diff.length, 2);
      const c3 = nCr(sel3Diff.length, 3);
      const cc = sel3Consec ? 1 : 0;
      if (c2 > 0 && c3 > 0 && cc > 0) return { gameType: '4,9,10', selectType: `${sel2Diff.join(',')}.,|${sel3Diff.join(',')},ABC`, units: c2 + c3 + cc, label: 'Different Combo' };
      if (c2 > 0 && c3 > 0) return { gameType: '4,9', selectType: `${sel2Diff.join(',')}.,|${sel3Diff.join(',')}`, units: c2 + c3, label: '2 Diff + 3 Diff' };
      if (c2 > 0 && cc > 0) return { gameType: '4,10', selectType: `${sel2Diff.join(',')}.,|ABC`, units: c2 + cc, label: '2 Diff + Consecutive' };
      if (c3 > 0 && cc > 0) return { gameType: '9,10', selectType: `${sel3Diff.join(',')},ABC`, units: c3 + cc, label: '3 Diff + Consecutive' };
      if (c2 > 0) return { gameType: '4', selectType: sel2Diff.join(','), units: c2, label: `2 Different (${sel2Diff.join(',')})` };
      if (c3 > 0) return { gameType: '9', selectType: sel3Diff.join(','), units: c3, label: `3 Different (${sel3Diff.join(',')})` };
      if (cc > 0) return { gameType: '10', selectType: 'ABC', units: 1, label: '3 Consecutive' };
    }
    return null;
  }, [playTab, selSums, selBS, selOE, sel2SameAny, sel2SamePair, sel2SameSingle, sel3SameExact, sel3SameAny, sel3Diff, sel3Consec, sel2Diff]);

  const clearSelection = () => {
    setSelSums([]);
    setSelBS(null);
    setSelOE(null);
    setSel2SameAny([]);
    setSel2SamePair([]);
    setSel2SameSingle([]);
    setSel3SameExact([]);
    setSel3SameAny(false);
    setSel3Diff([]);
    setSel3Consec(false);
    setSel2Diff([]);
  };

  const handleConfirmBet = async (amount: number, betCount: number) => {
    if (!issue || !pendingBet) return;
    setLoading(true);
    try {
      const res = await client.placeK3Bet({
        typeId,
        issuenumber: issue.issueNumber,
        gameType: pendingBet.gameType,
        selectType: pendingBet.selectType,
        amount,
        betCount,
      });
      if (res.code === 0) {
        showToast('Bet placed successfully!');
        if (typeof res.data?.balance === 'number') onBalanceChange?.(res.data.balance);
        setDrawerOpen(false);
        clearSelection();
        void loadData();
      } else {
        showToast(res.msg || 'Bet failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const latestDice = useMemo(() => {
    const p = latest?.premium ?? '123';
    return [Number(p[0] ?? 1), Number(p[1] ?? 2), Number(p[2] ?? 3)];
  }, [latest]);

  return (
    <div>
      {toast && <div className="lt-toast">{toast}</div>}
      <YaarWinLoader visible={loading} logoSrc={logoSrc} />

      <div className="lt-interval-tabs">
        {K3_TYPES.map((cfg) => (
          <button
            key={cfg.typeId}
            type="button"
            className={`lt-interval-btn ${typeId === cfg.typeId ? 'active' : ''}`}
            onClick={() => {
              playSound('change', assetsBase);
              setTypeId(cfg.typeId as K3TypeId);
              setPageNo(1);
              clearSelection();
            }}
          >
            <span className="lt-interval-min">K3</span>
            <span>{cfg.intervalM} Min</span>
          </button>
        ))}
      </div>

      <div className="lt-period-card">
        <div>
          <div className="lt-period-label">Period · {activeCfg.typeName}</div>
          <div className="lt-period-number">{issue?.issueNumber ?? 'Loading...'}</div>
        </div>
        <div>
          <div className="lt-period-label" style={{ textAlign: 'right' }}>Time remaining</div>
          <div className="lt-countdown">
            <span className="lt-cd-box">{mm[0]}</span>
            <span className="lt-cd-box">{mm[1]}</span>
            <span className="lt-cd-sep">:</span>
            <span className="lt-cd-box">{ss[0]}</span>
            <span className="lt-cd-box">{ss[1]}</span>
          </div>
        </div>
      </div>

      <div className="lt-card">
        {locked && (
          <div className="lt-lock-overlay">
            <span className="lt-lock-digit">{ss[0]}</span>
            <span className="lt-lock-digit">{ss[1]}</span>
          </div>
        )}

        <div className="lt-dice-stage">
          {latestDice.map((d, i) => (
            <DiceSvg key={i} value={d} size={60} rolling={locked} />
          ))}
        </div>

        <div className="lt-subtabs">
          {([
            ['total', 'Total'],
            ['2same', '2 Same'],
            ['3same', '3 Same'],
            ['diff', 'Different'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`lt-subtab ${playTab === key ? 'active' : ''}`}
              onClick={() => { playSound('tap', assetsBase); setPlayTab(key); clearSelection(); }}
            >
              {label}
            </button>
          ))}
        </div>

        {playTab === 'total' && (
          <>
            <div className="lt-k3-grid">
              {Object.entries(K3_SUM_ODDS).map(([sumStr, rate]) => {
                const sum = Number(sumStr);
                const selected = selSums.includes(sum);
                return (
                  <button
                    key={sum}
                    type="button"
                    className={`lt-k3-cell ${selected ? 'selected' : ''}`}
                    onClick={() => { setSelBS(null); setSelOE(null); toggleNum(selSums, setSelSums, sum); }}
                  >
                    <span className="lt-k3-num">{sum}</span>
                    <span className="lt-k3-odd">{rate}X</span>
                  </button>
                );
              })}
            </div>
            <div className="lt-d5-row">
              <button type="button" className={`lt-pick-btn ${selBS === 'H' ? 'selected' : ''}`} onClick={() => { playSound('tap', assetsBase); setSelSums([]); setSelOE(null); setSelBS('H'); }}>Big 1.92X</button>
              <button type="button" className={`lt-pick-btn ${selBS === 'L' ? 'selected' : ''}`} onClick={() => { playSound('tap', assetsBase); setSelSums([]); setSelOE(null); setSelBS('L'); }}>Small 1.92X</button>
              <button type="button" className={`lt-pick-btn ${selOE === 'O' ? 'selected' : ''}`} onClick={() => { playSound('tap', assetsBase); setSelSums([]); setSelBS(null); setSelOE('O'); }}>Odd 1.92X</button>
              <button type="button" className={`lt-pick-btn ${selOE === 'E' ? 'selected' : ''}`} onClick={() => { playSound('tap', assetsBase); setSelSums([]); setSelBS(null); setSelOE('E'); }}>Even 1.92X</button>
            </div>
          </>
        )}

        {playTab === '2same' && (
          <>
            <div className="lt-section-lbl">2 matching numbers · 13.83X</div>
            <div className="lt-pick-row">
              {[1, 2, 3, 4, 5, 6].map((d) => (
                <button key={d} type="button" className={`lt-pick-btn ${sel2SameAny.includes(d) ? 'selected' : ''}`} onClick={() => toggleNum(sel2SameAny, setSel2SameAny, d)}>
                  {d}{d}
                </button>
              ))}
            </div>
            <div className="lt-section-lbl">Unique pair + single · 69.12X</div>
            <div className="lt-pick-row">
              {[1, 2, 3, 4, 5, 6].map((d) => (
                <button key={d} type="button" className={`lt-pick-btn ${sel2SamePair.includes(d) ? 'selected' : ''}`} onClick={() => { setSel2SameSingle(sel2SameSingle.filter((x) => x !== d)); toggleNum(sel2SamePair, setSel2SamePair, d); }}>
                  {d}{d}
                </button>
              ))}
            </div>
            <div className="lt-pick-row">
              {[1, 2, 3, 4, 5, 6].map((d) => (
                <button key={d} type="button" className={`lt-pick-btn ${sel2SameSingle.includes(d) ? 'selected' : ''}`} onClick={() => { setSel2SamePair(sel2SamePair.filter((x) => x !== d)); toggleNum(sel2SameSingle, setSel2SameSingle, d); }}>
                  {d}
                </button>
              ))}
            </div>
          </>
        )}

        {playTab === '3same' && (
          <>
            <div className="lt-section-lbl">3 matching numbers · 207.36X</div>
            <div className="lt-pick-row">
              {[1, 2, 3, 4, 5, 6].map((d) => (
                <button key={d} type="button" className={`lt-pick-btn ${sel3SameExact.includes(d) ? 'selected' : ''}`} onClick={() => { setSel3SameAny(false); toggleNum(sel3SameExact, setSel3SameExact, d); }}>
                  {d}{d}{d}
                </button>
              ))}
            </div>
            <button type="button" className={`lt-wide-btn ${sel3SameAny ? 'selected' : ''}`} onClick={() => { playSound('tap', assetsBase); setSel3SameExact([]); setSel3SameAny((v) => !v); }}>
              Any 3 of the same number · 34.56X
            </button>
          </>
        )}

        {playTab === 'diff' && (
          <>
            <div className="lt-section-lbl">3 different numbers · 34.56X</div>
            <div className="lt-pick-row">
              {[1, 2, 3, 4, 5, 6].map((d) => (
                <button key={d} type="button" className={`lt-pick-btn ${sel3Diff.includes(d) ? 'selected' : ''}`} onClick={() => toggleNum(sel3Diff, setSel3Diff, d)}>
                  {d}
                </button>
              ))}
            </div>
            <button type="button" className={`lt-wide-btn ${sel3Consec ? 'selected' : ''}`} onClick={() => { playSound('tap', assetsBase); setSel3Consec((v) => !v); }}>
              3 consecutive numbers · 8.64X
            </button>
            <div className="lt-section-lbl">2 different numbers · 6.91X</div>
            <div className="lt-pick-row">
              {[1, 2, 3, 4, 5, 6].map((d) => (
                <button key={d} type="button" className={`lt-pick-btn ${sel2Diff.includes(d) ? 'selected' : ''}`} onClick={() => toggleNum(sel2Diff, setSel2Diff, d)}>
                  {d}
                </button>
              ))}
            </div>
          </>
        )}

        {pendingBet && !locked && (
          <button type="button" className="lt-btn-confirm" style={{ width: '100%', borderRadius: 10, marginTop: 8 }} onClick={() => setDrawerOpen(true)}>
            Place Bet: {pendingBet.label} ({pendingBet.units})
          </button>
        )}
      </div>

      <div className="lt-hist-tabs">
        {([
          ['game', 'Game History'],
          ['chart', 'Chart'],
          ['my', 'My History'],
        ] as const).map(([key, label]) => (
          <button key={key} type="button" className={`lt-hist-tab ${histTab === key ? 'active' : ''}`} onClick={() => { setHistTab(key); setPageNo(1); }}>
            {label}
          </button>
        ))}
      </div>

      <div className="lt-card" style={{ padding: 0 }}>
        {histTab === 'game' && (
          <table className="lt-table">
            <thead>
              <tr><th>Period</th><th>Sum</th><th>Size</th><th>Results</th></tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.issueNumber}>
                  <td>{row.issueNumber.slice(-7)}</td>
                  <td><strong>{row.sumCount}</strong></td>
                  <td>{row.sumCount >= 11 ? 'Big' : 'Small'} · {row.sumCount % 2 === 1 ? 'Odd' : 'Even'}</td>
                  <td>
                    <span style={{ display: 'inline-flex', gap: 3 }}>
                      {String(row.premium).split('').map((d, i) => <DiceSvg key={i} value={Number(d)} size={22} />)}
                    </span>
                  </td>
                </tr>
              ))}
              {history.length === 0 && <tr><td colSpan={4}>No rounds yet</td></tr>}
            </tbody>
          </table>
        )}

        {histTab === 'chart' && (
          <table className="lt-table">
            <thead>
              <tr><th>Period</th><th>Dice</th><th>Pattern</th></tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.issueNumber}>
                  <td>{row.issueNumber.slice(-7)}</td>
                  <td>{row.premium}</td>
                  <td>
                    {row.gameType === 3 ? '3 Same' : row.gameType === 2 ? '2 Same' : row.gameType === 1 ? '3 Consecutive' : '3 Different'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {histTab === 'my' && (
          <table className="lt-table">
            <thead>
              <tr><th>Period</th><th>Pick</th><th>Stake</th><th>Status</th></tr>
            </thead>
            <tbody>
              {myBets.map((bet) => (
                <tr key={`${bet.issueNumber}-${bet.orderNumber}`}>
                  <td>{bet.issueNumber.slice(-7)}</td>
                  <td>{bet.selectType}</td>
                  <td>₹{(bet.amount * bet.betCount).toFixed(0)}</td>
                  <td className={bet.state === 1 ? 'lt-badge-win' : bet.state === 0 ? 'lt-badge-lose' : 'lt-badge-wait'}>
                    {bet.state === 1 ? `+₹${Number(bet.profitAmount ?? 0).toFixed(2)}` : bet.state === 0 ? 'Lost' : 'Pending'}
                  </td>
                </tr>
              ))}
              {myBets.length === 0 && <tr><td colSpan={4}>No bets yet</td></tr>}
            </tbody>
          </table>
        )}

        <div className="lt-pager" style={{ padding: 10 }}>
          <button type="button" disabled={pageNo <= 1} onClick={() => setPageNo((p) => p - 1)}>Prev</button>
          <span>{pageNo} / {totalPage}</span>
          <button type="button" disabled={pageNo >= totalPage} onClick={() => setPageNo((p) => p + 1)}>Next</button>
        </div>
      </div>

      <BetDrawer
        open={drawerOpen}
        title={activeCfg.typeName}
        selectionSummary={pendingBet?.label ?? ''}
        scope={activeCfg.scope}
        betMultiple={activeCfg.betMultiple}
        unitCount={pendingBet?.units ?? 0}
        submitting={loading}
        assetsBase={assetsBase}
        onCancel={() => setDrawerOpen(false)}
        onConfirm={handleConfirmBet}
      />

      <ResultPopup
        open={popup.open}
        gameTitle="K3 Lottery"
        issueNumber={popup.issue}
        won={popup.won}
        payout={popup.payout}
        summaryText={popup.summary}
        assetsBase={assetsBase}
        onClose={() => setPopup((p) => ({ ...p, open: false }))}
      />
    </div>
  );
}
