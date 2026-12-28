import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getConfigsForGame, MOTO_BIKE_COLORS } from '../../shared/constants.js';
import type { IssueInfo, MotoHistoryItem, MotoPlayType, MotoTypeId, MyBetItem } from '../../shared/types.js';
import type { LotteryClient } from '../api/client.js';
import { playSound } from '../audio/soundEngine.js';
import { useCountdown } from '../hooks/useCountdown.js';
import { BetDrawer } from './BetDrawer.js';
import { ResultPopup } from './ResultPopup.js';
import { YaarWinLoader } from './YaarWinLoader.js';

type PosKey = 'First' | 'Second' | 'Third';
type BetMode = 'Num' | 'BigSmall' | 'OddEven';
type HistTab = 'game' | 'chart' | 'my';

export interface MotoRaceGameProps {
  client: LotteryClient;
  onBalanceChange?: (balance: number) => void;
  logoSrc?: string;
  assetsBase?: string;
}

const MOTO_TYPES = getConfigsForGame('moto');
const POS_LABEL: Record<PosKey, string> = { First: '1st', Second: '2nd', Third: '3rd' };

/** Detailed SVG racing motorcycle with helmeted rider, exhaust flame, and bike number */
function BikeSvg({ number, color, racing }: { number: number; color: string; racing: boolean }) {
  return (
    <svg width="64" height="24" viewBox="0 0 80 30" aria-label={`Bike ${number}`}>
      {racing && (
        <polygon points="0,17 13,13 10,17 13,21" fill="#facc15" opacity="0.92">
          <animate attributeName="opacity" values="0.95;0.35;0.95" dur="0.18s" repeatCount="indefinite" />
        </polygon>
      )}
      {/* Wheels */}
      <circle cx="22" cy="22" r="6" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1.5" />
      <circle cx="62" cy="22" r="6" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1.5" />
      {/* Chassis */}
      <path d="M18 19 L34 11 L56 12 L66 19 L55 21 L24 21 Z" fill={color} stroke="#fff" strokeWidth="1.2" />
      {/* Rider & helmet */}
      <ellipse cx="38" cy="9" rx="7" ry="4" fill="#1e293b" />
      <circle cx="48" cy="7" r="4.5" fill="#f8fafc" stroke={color} strokeWidth="1.5" />
      {/* Bike number badge */}
      <rect x="33" y="13" width="16" height="9" rx="3" fill="#fff" />
      <text x="41" y="20" textAnchor="middle" fontSize="8" fontWeight="900" fill="#0f172a">
        {number}
      </text>
    </svg>
  );
}

export function MotoRaceGame({ client, onBalanceChange, logoSrc, assetsBase = '' }: MotoRaceGameProps) {
  const [typeId, setTypeId] = useState<MotoTypeId>(17);
  const [issue, setIssue] = useState<IssueInfo | null>(null);
  const [latest, setLatest] = useState<MotoHistoryItem | null>(null);
  const [history, setHistory] = useState<MotoHistoryItem[]>([]);
  const [myBets, setMyBets] = useState<MyBetItem[]>([]);
  const [pageNo, setPageNo] = useState(1);
  const [totalPage, setTotalPage] = useState(1);

  const [pos, setPos] = useState<PosKey>('First');
  const [betMode, setBetMode] = useState<BetMode>('Num');
  const [selected, setSelected] = useState<string[]>([]);
  const [histTab, setHistTab] = useState<HistTab>('game');

  // Race track animation state
  const [racing, setRacing] = useState(false);
  const [laneProgress, setLaneProgress] = useState<Record<number, number>>(() =>
    Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, 8])),
  );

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

  const activeCfg = useMemo(() => MOTO_TYPES.find((c) => c.typeId === typeId) ?? MOTO_TYPES[0]!, [typeId]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };

  const animateRace = useCallback((ranking: number[]) => {
    setRacing(true);
    playSound('raceStart', assetsBase);
    const startMap: Record<number, number> = {};
    ranking.forEach((bike) => { startMap[bike] = 4; });
    setLaneProgress(startMap);

    let step = 0;
    const totalSteps = 18;
    const id = window.setInterval(() => {
      step += 1;
      const ratio = step / totalSteps;
      const next: Record<number, number> = {};
      ranking.forEach((bike, rankIdx) => {
        // 1st finishes near 86%, 10th finishes near 42%
        const target = 86 - rankIdx * 4.8;
        const wobble = step < totalSteps ? Math.sin(step * 1.4 + bike) * 3.2 : 0;
        next[bike] = Math.max(4, Math.min(88, 4 + target * ratio + wobble));
      });
      setLaneProgress(next);
      if (step >= totalSteps) {
        window.clearInterval(id);
        setRacing(false);
      }
    }, 110);
  }, [assetsBase]);

  const loadData = useCallback(async () => {
    try {
      const [issRes, latRes, hisRes, myRes] = await Promise.all([
        client.getMotoIssue(typeId),
        client.getMotoLatest(typeId),
        client.getMotoHistory(typeId, pageNo, 10),
        client.getMotoMyHistory(typeId, pageNo, 10),
      ]);
      if (issRes.code === 0 && issRes.data) setIssue(issRes.data);
      if (latRes.code === 0 && latRes.data) {
        const isNewDraw = lastIssueSeenRef.current !== null && lastIssueSeenRef.current !== latRes.data.issueNumber;
        lastIssueSeenRef.current = latRes.data.issueNumber;
        setLatest(latRes.data);
        if (isNewDraw) {
          animateRace(latRes.data.ranking);
          const myWin = (myRes.data?.list ?? []).find((b) => b.issueNumber === latRes.data!.issueNumber && b.state !== 2);
          setPopup({
            open: true,
            issue: latRes.data.issueNumber,
            won: myWin ? myWin.state === 1 : null,
            payout: myWin ? Number(myWin.profitAmount ?? 0) : 0,
            summary: `1st: #${latRes.data.top3[0]} · 2nd: #${latRes.data.top3[1]} · 3rd: #${latRes.data.top3[2]}`,
          });
        } else if (!racing) {
          const settledPos: Record<number, number> = {};
          latRes.data.ranking.forEach((bike, idx) => { settledPos[bike] = 86 - idx * 4.8; });
          setLaneProgress(settledPos);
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
      // keep UI responsive
    }
  }, [client, typeId, pageNo, histTab, animateRace, racing]);

  useEffect(() => {
    lastIssueSeenRef.current = null;
    void loadData();
  }, [typeId]);

  useEffect(() => {
    void loadData();
  }, [pageNo, histTab]);

  const { mm, ss, locked, remainingSec } = useCountdown(issue, loadData, assetsBase);

  const gameType: MotoPlayType = `${pos}${betMode}` as MotoPlayType;

  const togglePick = (val: string) => {
    playSound('tap', assetsBase);
    setSelected((prev) => (prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]));
  };

  const handleConfirmBet = async (amount: number, betCount: number) => {
    if (!issue || selected.length === 0) return;
    setLoading(true);
    try {
      const res = await client.placeMotoBet({
        typeId,
        issuenumber: issue.issueNumber,
        gameType,
        selectType: selected.join('|'),
        amount,
        betCount,
      });
      if (res.code === 0) {
        showToast('Bet placed successfully!');
        if (typeof res.data?.balance === 'number') onBalanceChange?.(res.data.balance);
        setDrawerOpen(false);
        setSelected([]);
        void loadData();
      } else {
        showToast(res.msg || 'Bet failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const trafficState = remainingSec <= 2 ? 'green' : remainingSec <= 5 ? 'amber' : 'red';
  const top3 = latest?.top3 ?? [1, 2, 3];

  return (
    <div>
      {toast && <div className="lt-toast">{toast}</div>}
      <YaarWinLoader visible={loading} logoSrc={logoSrc} />

      <div className="lt-interval-tabs">
        {MOTO_TYPES.map((cfg) => (
          <button
            key={cfg.typeId}
            type="button"
            className={`lt-interval-btn ${typeId === cfg.typeId ? 'active' : ''}`}
            onClick={() => {
              playSound('change', assetsBase);
              setTypeId(cfg.typeId as MotoTypeId);
              setPageNo(1);
              setSelected([]);
            }}
          >
            <span className="lt-interval-min">Moto</span>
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
          <div className="lt-period-label" style={{ textAlign: 'right' }}>Race starts in</div>
          <div className="lt-countdown">
            <span className="lt-cd-box">{mm[0]}</span>
            <span className="lt-cd-box">{mm[1]}</span>
            <span className="lt-cd-sep">:</span>
            <span className="lt-cd-box">{ss[0]}</span>
            <span className="lt-cd-box">{ss[1]}</span>
          </div>
        </div>
      </div>

      {/* Animated 10-Lane Moto Race Track */}
      <div className="lt-card" style={{ padding: 10 }}>
        <div className="lt-moto-header">
          <div className="lt-podium">
            <span className="lt-pod-badge gold">1st #{top3[0]}</span>
            <span className="lt-pod-badge silver">2nd #{top3[1]}</span>
            <span className="lt-pod-badge bronze">3rd #{top3[2]}</span>
          </div>
          <div className="lt-lights" aria-label="Starting lights">
            <span className={`lt-light red ${trafficState === 'red' ? 'on' : ''}`} />
            <span className={`lt-light amber ${trafficState === 'amber' ? 'on' : ''}`} />
            <span className={`lt-light green ${trafficState === 'green' || racing ? 'on' : ''}`} />
          </div>
        </div>

        <div className="lt-track">
          <div className="lt-finish-line" />
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((bike) => (
            <div key={bike} className="lt-lane">
              <span className="lt-lane-num" style={{ background: MOTO_BIKE_COLORS[bike] }}>{bike}</span>
              <div
                className="lt-bike-wrap"
                style={{ left: `calc(${laneProgress[bike] ?? 6}% + 18px)` }}
              >
                <BikeSvg number={bike} color={MOTO_BIKE_COLORS[bike] ?? '#64748b'} racing={racing || locked} />
              </div>
            </div>
          ))}
        </div>

        {locked && (
          <div className="lt-lock-overlay">
            <span className="lt-lock-digit">{ss[0]}</span>
            <span className="lt-lock-digit">{ss[1]}</span>
          </div>
        )}
      </div>

      {/* Betting Controls */}
      <div className="lt-card">
        <div className="lt-subtabs">
          {(['First', 'Second', 'Third'] as PosKey[]).map((p) => (
            <button
              key={p}
              type="button"
              className={`lt-subtab ${pos === p ? 'active' : ''}`}
              onClick={() => { playSound('tap', assetsBase); setPos(p); setSelected([]); }}
            >
              {POS_LABEL[p]} Place
            </button>
          ))}
        </div>

        <div className="lt-subtabs">
          {([
            ['Num', 'Bike 1–10 (9.8X)'],
            ['BigSmall', 'Big/Small (1.98X)'],
            ['OddEven', 'Odd/Even (1.98X)'],
          ] as Array<[BetMode, string]>).map(([m, label]) => (
            <button
              key={m}
              type="button"
              className={`lt-subtab ${betMode === m ? 'active' : ''}`}
              onClick={() => { playSound('tap', assetsBase); setBetMode(m); setSelected([]); }}
            >
              {label}
            </button>
          ))}
        </div>

        {betMode === 'Num' && (
          <div className="lt-moto-grid">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
              const code = String(num);
              const isSel = selected.includes(code);
              return (
                <button
                  key={num}
                  type="button"
                  className={`lt-moto-num-btn ${isSel ? 'selected' : ''}`}
                  style={isSel ? { background: MOTO_BIKE_COLORS[num], color: '#fff', borderColor: MOTO_BIKE_COLORS[num] } : { borderColor: MOTO_BIKE_COLORS[num] }}
                  onClick={() => togglePick(code)}
                >
                  <span className="lt-moto-dot" style={{ background: MOTO_BIKE_COLORS[num] }}>{num}</span>
                  <span style={{ fontSize: 10, opacity: 0.8 }}>9.8X</span>
                </button>
              );
            })}
          </div>
        )}

        {betMode === 'BigSmall' && (
          <div className="lt-bs-row">
            <button type="button" className={`lt-pick-btn ${selected.includes('Big') ? 'selected' : ''}`} onClick={() => togglePick('Big')}>
              Big (6–10) · 1.98X
            </button>
            <button type="button" className={`lt-pick-btn ${selected.includes('Small') ? 'selected' : ''}`} onClick={() => togglePick('Small')}>
              Small (1–5) · 1.98X
            </button>
          </div>
        )}

        {betMode === 'OddEven' && (
          <div className="lt-bs-row">
            <button type="button" className={`lt-pick-btn ${selected.includes('Odd') ? 'selected' : ''}`} onClick={() => togglePick('Odd')}>
              Odd (1,3,5,7,9) · 1.98X
            </button>
            <button type="button" className={`lt-pick-btn ${selected.includes('Even') ? 'selected' : ''}`} onClick={() => togglePick('Even')}>
              Even (2,4,6,8,10) · 1.98X
            </button>
          </div>
        )}

        {selected.length > 0 && !locked && (
          <button type="button" className="lt-btn-confirm" style={{ width: '100%', borderRadius: 10, marginTop: 10 }} onClick={() => setDrawerOpen(true)}>
            Place Bet: {POS_LABEL[pos]} · {selected.join(', ')} ({selected.length})
          </button>
        )}
      </div>

      {/* History / Chart / My History */}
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
              <tr><th>Period</th><th>1st–3rd</th><th>Full Ranking (1–10)</th></tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.issueNumber}>
                  <td>{row.issueNumber.slice(-7)}</td>
                  <td>
                    <span style={{ display: 'inline-flex', gap: 3 }}>
                      {row.top3.map((b, i) => (
                        <span key={i} className="lt-rank-chip" style={{ background: MOTO_BIKE_COLORS[b] }}>{b}</span>
                      ))}
                    </span>
                  </td>
                  <td style={{ fontSize: 10, letterSpacing: 0.2 }}>{row.ranking.join(', ')}</td>
                </tr>
              ))}
              {history.length === 0 && <tr><td colSpan={3}>No races yet</td></tr>}
            </tbody>
          </table>
        )}

        {histTab === 'chart' && (
          <table className="lt-table">
            <thead>
              <tr><th>Period</th><th>Winner (1st)</th><th>B/S · O/E</th></tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.issueNumber}>
                  <td>{row.issueNumber.slice(-7)}</td>
                  <td><span className="lt-rank-chip" style={{ background: MOTO_BIKE_COLORS[row.top3[0]] }}>{row.top3[0]}</span></td>
                  <td>{row.firstSumLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {histTab === 'my' && (
          <table className="lt-table">
            <thead>
              <tr><th>Period</th><th>Market / Pick</th><th>Stake</th><th>Status</th></tr>
            </thead>
            <tbody>
              {myBets.map((bet) => (
                <tr key={`${bet.issueNumber}-${bet.orderNumber}`}>
                  <td>{bet.issueNumber.slice(-7)}</td>
                  <td>{bet.gameType} · {bet.selectType}</td>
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
        title={`${activeCfg.typeName} (${POS_LABEL[pos]})`}
        selectionSummary={selected.join(', ')}
        scope={activeCfg.scope}
        betMultiple={activeCfg.betMultiple}
        unitCount={selected.length}
        submitting={loading}
        assetsBase={assetsBase}
        onCancel={() => setDrawerOpen(false)}
        onConfirm={handleConfirmBet}
      />

      <ResultPopup
        open={popup.open}
        gameTitle="Moto Race"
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
