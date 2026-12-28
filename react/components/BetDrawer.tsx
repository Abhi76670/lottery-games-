import React, { useState } from 'react';
import { playSound } from '../audio/soundEngine.js';

export interface BetDrawerProps {
  open: boolean;
  title: string;
  selectionSummary: string;
  scope: string;
  betMultiple: string;
  unitCount: number;
  submitting: boolean;
  assetsBase?: string;
  onCancel: () => void;
  onConfirm: (amount: number, betCount: number) => void;
}

export function BetDrawer({
  open,
  title,
  selectionSummary,
  scope,
  betMultiple,
  unitCount,
  submitting,
  assetsBase = '',
  onCancel,
  onConfirm,
}: BetDrawerProps) {
  const amounts = scope.split('|').map(Number).filter((n) => n > 0);
  const multiples = betMultiple.split('|').map(Number).filter((n) => n > 0);

  const [amount, setAmount] = useState<number>(amounts[0] ?? 10);
  const [betCount, setBetCount] = useState<number>(1);
  const [agreed, setAgreed] = useState<boolean>(true);

  if (!open) return null;

  const totalAmount = Math.round(amount * betCount * Math.max(1, unitCount) * 100) / 100;
  const fee = Math.round(totalAmount * 0.02 * 100) / 100;
  const realAmount = Math.round((totalAmount - fee) * 100) / 100;

  return (
    <div className="lt-drawer-backdrop" onClick={onCancel}>
      <div className="lt-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="lt-drawer-head">{title}</div>
        <div className="lt-drawer-body">
          <div className="lt-drawer-summary">
            Selected: {selectionSummary} ({unitCount} {unitCount === 1 ? 'bet' : 'bets'})
          </div>

          <div className="lt-drawer-row">
            <strong>Balance</strong>
            <div className="lt-chip-group">
              {amounts.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  className={`lt-chip ${amount === amt ? 'active' : ''}`}
                  onClick={() => { playSound('tap', assetsBase); setAmount(amt); }}
                >
                  ₹{amt}
                </button>
              ))}
            </div>
          </div>

          <div className="lt-drawer-row">
            <strong>Quantity</strong>
            <div className="lt-qty-box">
              <button
                type="button"
                className="lt-qty-btn"
                onClick={() => { playSound('tap', assetsBase); setBetCount((c) => Math.max(1, c - 1)); }}
              >
                −
              </button>
              <strong style={{ minWidth: 28, textAlign: 'center' }}>{betCount}</strong>
              <button
                type="button"
                className="lt-qty-btn"
                onClick={() => { playSound('tap', assetsBase); setBetCount((c) => Math.min(999, c + 1)); }}
              >
                +
              </button>
            </div>
          </div>

          <div className="lt-chip-group" style={{ justifyContent: 'flex-end', marginBottom: 12 }}>
            {multiples.map((m) => (
              <button
                key={m}
                type="button"
                className={`lt-chip ${betCount === m ? 'active' : ''}`}
                onClick={() => { playSound('tap', assetsBase); setBetCount(m); }}
              >
                X{m}
              </button>
            ))}
          </div>

          <div className="lt-drawer-fee">
            Service fee (2%): ₹{fee.toFixed(2)} · Net stake: ₹{realAmount.toFixed(2)}
          </div>

          <label className="lt-drawer-agree">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            I agree to the pre-sale rules
          </label>
        </div>

        <div className="lt-drawer-actions">
          <button type="button" className="lt-btn-cancel" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
          <button
            type="button"
            className="lt-btn-confirm"
            disabled={!agreed || submitting || unitCount <= 0}
            onClick={() => { playSound('tap', assetsBase); onConfirm(amount, betCount); }}
          >
            {submitting ? 'Submitting...' : `Total ₹${totalAmount.toFixed(2)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
