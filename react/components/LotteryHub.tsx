import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { GameKey } from '../../shared/types.js';
import { createLotteryClient } from '../api/client.js';
import { isSoundMuted, playSound, toggleSoundMuted, unlockAudio } from '../audio/soundEngine.js';
import { D5Game } from './D5Game.js';
import { K3Game } from './K3Game.js';
import { MotoRaceGame } from './MotoRaceGame.js';
import { TrxWinGoGame } from './TrxWinGoGame.js';
import '../styles/lottery.css';

export interface LotteryHubProps {
  apiBase?: string;
  assetsBase?: string;
  getToken: () => string | null;
  initialGame?: GameKey;
  logoSrc?: string;
  title?: string;
  hideHeader?: boolean;
}

/**
 * Theme-neutral Lottery Hub hosting K3, 5D, TRX WinGo, and Moto Race
 * with shared wallet balance, bundled assets, and Mute/Unmute sound toggle.
 */
export function LotteryHub({
  apiBase = '/api/lottery',
  assetsBase = '',
  getToken,
  initialGame = 'k3',
  logoSrc,
  title = 'Lottery Games',
  hideHeader = false,
}: LotteryHubProps) {
  const client = useMemo(() => createLotteryClient({ apiBase, getToken }), [apiBase, getToken]);
  const [activeGame, setActiveGame] = useState<GameKey>(initialGame);
  const [balance, setBalance] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());

  const refreshBalance = useCallback(async () => {
    try {
      const res = await client.getBalance();
      if (res.code === 0 && res.data) setBalance(Number(res.data.balance ?? 0));
    } catch {
      // ignore transient errors
    }
  }, [client]);

  useEffect(() => {
    void refreshBalance();
  }, [refreshBalance]);

  const handleToggleMute = () => {
    unlockAudio();
    const next = toggleSoundMuted();
    setMuted(next);
    if (!next) playSound('tap', assetsBase);
  };

  return (
    <div className="lt-shell" onClick={() => unlockAudio()}>
      {!hideHeader && (
        <>
          <div className="lt-header">
            <div className="lt-header-top">
              <span className="lt-brand">{title}</span>
              <button
                type="button"
                className="lt-sound-btn"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
              >
                {muted ? '🔇 Muted' : '🔊 Sound'}
              </button>
            </div>
          </div>

          <div className="lt-wallet-card">
            <div>
              <div className="lt-balance-label">Wallet Balance</div>
              <div className="lt-balance-value">₹{balance.toFixed(2)}</div>
            </div>
            <button type="button" className="lt-refresh-btn" onClick={() => { playSound('tap', assetsBase); void refreshBalance(); }}>
              Refresh
            </button>
          </div>
        </>
      )}

      <div className="lt-hub-tabs">
        {([
          ['k3', 'K3'],
          ['d5', '5D'],
          ['trx', 'TRX'],
          ['moto', 'Moto Race'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`lt-hub-tab ${activeGame === key ? 'active' : ''}`}
            onClick={() => { playSound('change', assetsBase); setActiveGame(key); }}
          >
            {label}
          </button>
        ))}
      </div>

      {activeGame === 'k3' && <K3Game client={client} onBalanceChange={setBalance} logoSrc={logoSrc} assetsBase={assetsBase} />}
      {activeGame === 'd5' && <D5Game client={client} onBalanceChange={setBalance} logoSrc={logoSrc} assetsBase={assetsBase} />}
      {activeGame === 'trx' && <TrxWinGoGame client={client} onBalanceChange={setBalance} logoSrc={logoSrc} assetsBase={assetsBase} />}
      {activeGame === 'moto' && <MotoRaceGame client={client} onBalanceChange={setBalance} logoSrc={logoSrc} assetsBase={assetsBase} />}
    </div>
  );
}
