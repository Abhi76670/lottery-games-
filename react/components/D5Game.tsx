import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { D5_POSITION_LABELS, getConfigsForGame } from '../../shared/constants.js';
import type { D5HistoryItem, D5TypeId, IssueInfo, MyBetItem } from '../../shared/types.js';
import type { LotteryClient } from '../api/client.js';
import { playSound } from '../audio/soundEngine.js';
import { useCountdown } from '../hooks/useCountdown.js';
import { BetDrawer } from './BetDrawer.js';
import { LotteryBall } from './LotteryBall.js';
import { ResultPopup } from './ResultPopup.js';
import { YaarWinLoader } from './YaarWinLoader.js';

type HistTab = 'game' | 'chart' | 'my';

export interface D5GameProps {
  client: LotteryClient;
  onBalanceChange?: (balance: number) => void;
  logoSrc?: string;
  assetsBase?: string;
}

const D5_TYPES = getConfigsForGame('d5');

export function D5Game({ client, onBalanceChange, logoSrc, assetsBase = '' }: D5GameProps) {
  const [typeId, setTypeId] = useState<D5TypeId>(5);
  const [issue, setIssue] = useState<IssueInfo | null>(null);
  const [latest, setLatest] = useState<D5HistoryItem | null>(null);
  const [history, setHistory] = useState<D5HistoryItem[]>([]);
  const [myBets, setMyBets] = useState<MyBetItem[]>([]);
  const [pageNo, setPageNo] = useState(1);
  const [totalPage, setTotalPage] = useState(1);
  const [posTab, setPosTab] = useState<number>(1);
  const [histTab, setHistTab] = useState<HistTab>('game');

  const [selectedPicks, setSelectedPicks] = useState<string[]>([]);
  const [spinningReels, setSpinningReels] = useState<boolean[]>([false, false, false, false, false]);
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

  const activeCfg = useMemo(() => D5_TYPES.find((c) => c.typeId === typeId) ?? D5_TYPES[0]!, [typeId]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };

  const triggerReelSpin = useCallback(() => {
    setSpinningReels([true, true, true, true, true]);
    [0, 1, 2, 3, 4].forEach((idx) => {
      window.setTimeout(() => {
        playSound('reelStop', assetsBase);
        setSpinningReels((prev) => prev.map((v, i) => (i === idx ? false : v)));
      }, 280 + idx * 170);
    });
  }, [assetsBase]);

  const loadData = useCallback(async () => {
    try {
      const [issRes, latRes, hisRes, myRes] = await Promise.all([
        client.getD5Issue(typeId),
        client.getD5Latest(typeId),
        client.getD5History(typeId, pageNo, 10),
        client.getD5MyHistory(typeId, pageNo, 10),
      ]);
      if (issRes.code === 0 && issRes.data) setIssue(issRes.data);
      if (latRes.code === 0 && latRes.data) {
        const isNewDraw = lastIssueSeenRef.current !== null && lastIssueSeenRef.current !== latRes.data.issueNumber;
        lastIssueSeenRef.current = latRes.data.issueNumber;
        setLatest(latRes.data);
        if (isNewDraw) {
          triggerReelSpin();
          const myWin = (myRes.data?.list ?? []).find((b) => b.issueNumber === latRes.data!.issueNumber && b.state !== 2);
          setPopup({
            open: true,
            issue: latRes.data.issueNumber,
            won: myWin ? myWin.state === 1 : null,
            payout: myWin ? Number(myWin.profitAmount ?? 0) : 0,
            summary: `Numbers: ${latRes.data.premium.split('').join(' · ')} · Sum ${latRes.data.sumCount}`,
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
  }, [client, typeId, pageNo, histTab, triggerReelSpin]);

  useEffect(() => {
    lastIssueSeenRef.current = null;
    void loadData();
  }, [typeId]);

  useEffect(() => {
    void loadData();
  }, [pageNo, histTab]);

  const { mm, ss, locked } = useCountdown(issue, loadData, assetsBase);

  const togglePick = (val: string) => {
    playSound('tap', assetsBase);
    setSelectedPicks((prev) =>
      prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val],
    );
  };

  const handleConfirmBet = async (amount: number, betCount: number) => {
    if (!issue || selectedPicks.length === 0) return;
    setLoading(true);
    try {
      const res = await client.placeD5Bet({
        typeId,
        issuenumber: issue.issueNumber,
        gameType: posTab,
        selectType: selectedPicks.join('|'),
        amount,
        betCount,
      });
      if (res.code === 0) {
        showToast('Bet placed successfully!');
        if (typeof res.data?.balance === 'number') onBalanceChange?.(res.data.balance);
        setDrawerOpen(false);
        setSelectedPicks([]);
        void loadData();
      } else {
        showToast(res.msg || 'Bet failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const reels = (latest?.premium ?? '00000').padStart(5, '0').slice(0, 5).split('');
  const sumVal = latest?.sumCount ?? 0;

  return (
    <div>
      {toast && <div className="lt-toast">{toast}</div>}
      <YaarWinLoader visible={loading} logoSrc={logoSrc} />

      <div className="lt-interval-tabs">
        {D5_TYPES.map((cfg) => (
          <button
            key={cfg.typeId}
            type="button"
            className={`lt-interval-btn ${typeId === cfg.typeId ? 'active' : ''}`}
            onClick={() => { playSound('change', assetsBase); setTypeId(cfg.typeId as D5TypeId); setPageNo(1); setSelectedPicks([]); }}
          >
            <span className="lt-interval-min">5D</span>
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

        <div className="lt-reels-stage">
          <div className="lt-reels-row">
            {reels.map((d, i) => (
              <div key={i} className={`lt-reel-slot ${spinningReels[i] || locked ? 'is-spinning' : ''}`}>
                <LotteryBall digit={Number(d)} size={42} assetsBase={assetsBase} />
              </div>
            ))}
            <div className="lt-reel-sum">= {sumVal}</div>
          </div>
        </div>

        <div className="lt-subtabs">
          {[1, 2, 3, 4, 5, 6].map((pos) => (
            <button
              key={pos}
              type="button"
              className={`lt-subtab ${posTab === pos ? 'active' : ''}`}
              onClick={() => { playSound('tap', assetsBase); setPosTab(pos); setSelectedPicks([]); }}
            >
              {D5_POSITION_LABELS[pos]}
            </button>
          ))}
        </div>

        <div className="lt-d5-row">
          {([
            ['H', 'Big 1.98X'],
            ['L', 'Small 1.98X'],
            ['O', 'Odd 1.98X'],
            ['E', 'Even 1.98X'],
          ] as const).map(([code, label]) => (
            <button
              key={code}
              type="button"
              className={`lt-pick-btn ${selectedPicks.includes(code) ? 'selected' : ''}`}
              onClick={() => togglePick(code)}
            >
              {label}
            </button>
          ))}
        </div>

        {posTab <= 5 && (
          <div className="lt-ball-grid">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
              const code = String(n);
              return (
                <button
                  key={n}
                  type="button"
                  className={`lt-ball neutral ${selectedPicks.includes(code) ? 'selected' : ''}`}
                  onClick={() => togglePick(code)}
                >
                  {n}
                </button>
              );
            })}
          </div>
        )}

        {selectedPicks.length > 0 && !locked && (
          <button type="button" className="lt-btn-confirm" style={{ width: '100%', borderRadius: 10, marginTop: 8 }} onClick={() => setDrawerOpen(true)}>
            Place Bet: {D5_POSITION_LABELS[posTab]} · {selectedPicks.join(', ')} ({selectedPicks.length})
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
              <tr><th>Period</th><th>Result</th><th>Total</th></tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.issueNumber}>
                  <td>{row.issueNumber.slice(-7)}</td>
                  <td>
                    <span style={{ display: 'inline-flex', gap: 3 }}>
                      {String(row.premium).padStart(5, '0').split('').map((d, i) => (
                        <LotteryBall key={i} digit={Number(d)} size={22} assetsBase={assetsBase} />
                      ))}
                    </span>
                  </td>
                  <td><strong>{row.sumCount}</strong></td>
                </tr>
              ))}
              {history.length === 0 && <tr><td colSpan={3}>No rounds yet</td></tr>}
            </tbody>
          </table>
        )}

        {histTab === 'chart' && (
          <table className="lt-table">
            <thead>
              <tr><th>Period</th><th>Pos {D5_POSITION_LABELS[posTab]}</th><th>B/S · O/E</th></tr>
            </thead>
            <tbody>
              {history.map((row) => {
                const digits = String(row.premium).padStart(5, '0');
                const val = posTab <= 5 ? Number(digits[posTab - 1] ?? 0) : row.sumCount;
                const isBig = posTab <= 5 ? val >= 5 : val >= 23;
                return (
                  <tr key={row.issueNumber}>
                    <td>{row.issueNumber.slice(-7)}</td>
                    <td><strong>{val}</strong></td>
                    <td>{isBig ? 'Big' : 'Small'} · {val % 2 === 1 ? 'Odd' : 'Even'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {histTab === 'my' && (
          <table className="lt-table">
            <thead>
              <tr><th>Period</th><th>Pos / Pick</th><th>Stake</th><th>Status</th></tr>
            </thead>
            <tbody>
              {myBets.map((bet) => (
                <tr key={`${bet.issueNumber}-${bet.orderNumber}`}>
                  <td>{bet.issueNumber.slice(-7)}</td>
                  <td>{D5_POSITION_LABELS[Number(bet.gameType)] ?? bet.gameType} · {bet.selectType}</td>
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
        title={`${activeCfg.typeName} (${D5_POSITION_LABELS[posTab]})`}
        selectionSummary={selectedPicks.join(', ')}
        scope={activeCfg.scope}
        betMultiple={activeCfg.betMultiple}
        unitCount={selectedPicks.length}
        submitting={loading}
        assetsBase={assetsBase}
        onCancel={() => setDrawerOpen(false)}
        onConfirm={handleConfirmBet}
      />

      <ResultPopup
        open={popup.open}
        gameTitle="5D Lottery"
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
