import React, { useEffect } from 'react';
import { playSound } from '../audio/soundEngine.js';

export interface ResultPopupProps {
  open: boolean;
  gameTitle: string;
  issueNumber: string;
  won: boolean | null; // null = neutral round draw reveal
  payout?: number;
  summaryText: string;
  assetsBase?: string;
  onClose: () => void;
}

export function ResultPopup({
  open,
  gameTitle,
  issueNumber,
  won,
  payout = 0,
  summaryText,
  assetsBase = '',
  onClose,
}: ResultPopupProps) {
  useEffect(() => {
    if (!open) return;
    if (won === true) playSound('win', assetsBase);
    else if (won === false) playSound('lose', assetsBase);
    else playSound('reelStop', assetsBase);

    const timer = window.setTimeout(onClose, 3200);
    return () => window.clearTimeout(timer);
  }, [open, won, assetsBase, onClose]);

  if (!open) return null;

  return (
    <div className="lt-popup-backdrop" onClick={onClose}>
      <div className={`lt-popup ${won === true ? 'is-win' : won === false ? 'is-lose' : 'is-draw'}`} onClick={(e) => e.stopPropagation()}>
        <div className="lt-popup-badge">{won === true ? 'WIN' : won === false ? 'RESULT' : 'DRAW'}</div>
        <h3 className="lt-popup-title">
          {won === true ? 'Congratulations!' : won === false ? 'Better luck next round' : `${gameTitle} Result`}
        </h3>
        <div className="lt-popup-period">Period {issueNumber}</div>
        <div className="lt-popup-summary">{summaryText}</div>
        {won === true && payout > 0 && (
          <div className="lt-popup-payout">+₹{payout.toFixed(2)}</div>
        )}
        <button type="button" className="lt-btn-confirm lt-popup-btn" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
