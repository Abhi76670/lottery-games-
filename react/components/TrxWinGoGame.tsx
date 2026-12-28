import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getConfigsForGame, TRX_SELECT_LABELS } from '../../shared/constants.js';
import type { IssueInfo, MyBetItem, TrxHistoryItem, TrxSettledPreview, TrxTypeId } from '../../shared/types.js';
import type { LotteryClient } from '../api/client.js';
import { playSound } from '../audio/soundEngine.js';
import { useCountdown } from '../hooks/useCountdown.js';
import { BetDrawer } from './BetDrawer.js';
import { LotteryBall } from './LotteryBall.js';
import { ResultPopup } from './ResultPopup.js';
import { YaarWinLoader } from './YaarWinLoader.js';

type HistTab = 'game' | 'chart' | 'my';

export interface TrxWinGoGameProps {
  client: LotteryClient;
  onBalanceChange?: (balance: number) => void;
  logoSrc?: string;
  assetsBase?: string;
}

const TRX_TYPES = getConfigsForGame('trx');

function maskHash(hash: string): string {
  if (!hash) return '—';
  if (hash.length <= 12) return hash;
  return `**${hash.slice(-6)}`;
}

export function TrxWinGoGame({ client, onBalanceChange, logoSrc, assetsBase = '' }: TrxWinGoGameProps) {
  const [typeId, setTypeId] = useState<TrxTypeId>(13);
  const [issue, setIssue] = useState<IssueInfo | null>(null);
  const [settled, setSettled] = useState<TrxSettledPreview | null>(null);
  const [history, setHistory] = useState<TrxHistoryItem[]>([]);
  const [myBets, setMyBets] = useState<MyBetItem[]>([]);
  const [pageNo, setPageNo] = useState(1);
  const [totalPage, setTotalPage] = useState(1);
  const [histTab, setHistTab] = useState<HistTab>('game');

  const [selectedCode, setSelectedCode] = useState<number | null>(null);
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

  const activeCfg = useMemo(() => TRX_TYPES.find((c) => c.typeId === typeId) ?? TRX_TYPES[0]!, [typeId]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };

  const loadData = useCallback(async () => {
    try {
      const [issRes, hisRes, myRes] = await Promise.all([
        client.getTrxIssue(typeId),
        client.getTrxHistory(typeId, pageNo, 10),
        client.getTrxMyHistory(typeId, pageNo, 10),
      ]);
      if (issRes.code === 0 && issRes.data) {
        setIssue(issRes.data.predraw);
        setSettled(issRes.data.settled);
        if (issRes.data.settled?.issueNumber) {
          const isNewDraw = lastIssueSeenRef.current !== null && lastIssueSeenRef.current !== issRes.data.settled.issueNumber;
          lastIssueSeenRef.current = issRes.data.settled.issueNumber;
          if (isNewDraw) {
            const myWin = (myRes.data?.list ?? []).find((b) => b.issueNumber === issRes.data!.settled!.issueNumber && b.state !== 2);
            setPopup({
              open: true,
              issue: issRes.data.settled.issueNumber,
              won: myWin ? myWin.state === 1 : null,
              payout: myWin ? Number(myWin.profitAmount ?? 0) : 0,
              summary: `Block #${issRes.data.settled.number} (${maskHash(issRes.data.settled.blockID)}) → Result ${issRes.data.settled.premium}`,
            });
          }
        }
      }
      if (hisRes.code === 0 && hisRes.data) {
        const list = hisRes.data.data?.gameslist ?? hisRes.data.list ?? [];
        setHistory(list);
        if (histTab !== 'my') setTotalPage(hisRes.data.totalPage ?? 1);
      }
      if (myRes.code === 0 && myRes.data) {
        setMyBets(myRes.data.list ?? []);
        if (histTab === 'my') setTotalPage(myRes.data.totalPage ?? 1);
      }
    } catch {
      // Keep UI responsive.
    }
  }, [client, typeId, pageNo, histTab]);

  useEffect(() => {
    lastIssueSeenRef.current = null;
    void loadData();
  }, [typeId]);

  useEffect(() => {
    void loadData();
  }, [pageNo, histTab]);

  const { mm, ss, locked } = useCountdown(issue, loadData, assetsBase);

  const openBet = (code: number) => {
    if (locked) return;
    playSound('tap', assetsBase);
    setSelectedCode(code);
    setDrawerOpen(true);
  };

  const copyHash = () => {
    if (!settled?.blockID) return;
    void navigator.clipboard?.writeText(settled.blockID).then(() => showToast('Block hash copied!'));
  };

  const pickLabel = (code: number | null): string => {
    if (code === null) return '';
    return TRX_SELECT_LABELS[String(code)]?.toUpperCase() ?? `Number ${code}`;
  };

  const handleConfirmBet = async (amount: number, betCount: number) => {
    if (!issue || selectedCode === null) return;
    setLoading(true);
    try {
      const res = await client.placeTrxBet({
        typeId,
        issuenumber: issue.issueNumber,
        gameType: 0,
        selectType: selectedCode,
        amount,
        betCount,
      });
      if (res.code === 0) {
        showToast('Bet placed successfully!');
        if (typeof res.data?.balance === 'number') onBalanceChange?.(res.data.balance);
        setDrawerOpen(false);
        setSelectedCode(null);
        void loadData();
      } else {
        showToast(res.msg || 'Bet failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {toast && <div className="lt-toast">{toast}</div>}
      <YaarWinLoader visible={loading} logoSrc={logoSrc} />

      <div className="lt-interval-tabs">
        {TRX_TYPES.map((cfg) => (
          <button
            key={cfg.typeId}
            type="button"
            className={`lt-interval-btn ${typeId === cfg.typeId ? 'active' : ''}`}
            onClick={() => { playSound('change', assetsBase); setTypeId(cfg.typeId as TrxTypeId); setPageNo(1); }}
          >
            <span className="lt-interval-min">TRX</span>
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
          <div className="lt-period-label" style={{ textAlign: 'right' }}>Draw time</div>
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

        <button type="button" className="lt-trx-block" onClick={copyHash}>
          <span>Block #{settled?.number || '—'}</span>
          <span className="lt-hash-mono">{maskHash(settled?.blockID || '')} (copy)</span>
        </button>

        <div className="lt-color-row">
          <button type="button" className="lt-btn-green" onClick={() => openBet(11)}>Green</button>
          <button type="button" className="lt-btn-violet" onClick={() => openBet(12)}>Violet</button>
          <button type="button" className="lt-btn-red" onClick={() => openBet(10)}>Red</button>
        </div>

        {/* Real YaarWin ball_0..9 images with 3D CSS fallback */}
        <div className="lt-ball-grid">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <LotteryBall
              key={n}
              digit={n}
              size={54}
              assetsBase={assetsBase}
              onClick={() => openBet(n)}
              className="lt-ball-pick"
            />
          ))}
        </div>

        <button
          type="button"
          className="lt-wide-btn"
          onClick={() => openBet(Math.floor(Math.random() * 10))}
        >
          Random Number
        </button>

        <div className="lt-bs-row">
          <button type="button" className="lt-btn-big" onClick={() => openBet(13)}>Big</button>
          <button type="button" className="lt-btn-small" onClick={() => openBet(14)}>Small</button>
        </div>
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
              <tr><th>Period</th><th>Block</th><th>Hash</th><th>Result</th></tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.issueNumber}>
                  <td>{row.issueNumber.slice(-7)}</td>
                  <td>{row.blockNumber || '—'}</td>
                  <td className="lt-hash-mono">{maskHash(row.blockID)}</td>
                  <td><LotteryBall digit={row.number} size={26} assetsBase={assetsBase} /></td>
                </tr>
              ))}
              {history.length === 0 && <tr><td colSpan={4}>No rounds yet</td></tr>}
            </tbody>
          </table>
        )}

        {histTab === 'chart' && (
          <table className="lt-table">
            <thead>
              <tr><th>Period</th><th>Digit</th><th>B/S</th><th>Colour</th></tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.issueNumber}>
                  <td>{row.issueNumber.slice(-7)}</td>
                  <td><strong>{row.number}</strong></td>
                  <td>{row.number >= 5 ? 'Big' : 'Small'}</td>
                  <td>
                    {row.colour.split(',').map((c) => (
                      <span
                        key={c}
                        className="lt-dot"
                        style={{ background: c === 'red' ? '#ef4444' : c === 'green' ? '#10b981' : '#8b5cf6' }}
                      />
                    ))}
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
                  <td style={{ textTransform: 'capitalize' }}>{bet.selectType}</td>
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
        selectionSummary={pickLabel(selectedCode)}
        scope={activeCfg.scope}
        betMultiple={activeCfg.betMultiple}
        unitCount={1}
        submitting={loading}
        assetsBase={assetsBase}
        onCancel={() => setDrawerOpen(false)}
        onConfirm={handleConfirmBet}
      />

      <ResultPopup
        open={popup.open}
        gameTitle="TRX WinGo"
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
