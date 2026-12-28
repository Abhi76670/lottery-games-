import React, { useState } from 'react';
import { BALL_ASSET_MAP } from '../../shared/constants.js';

export interface LotteryBallProps {
  digit: number;
  size?: number;
  assetsBase?: string;
  onClick?: () => void;
  className?: string;
}

function getTrxBallClass(n: number): string {
  if (n === 0) return 'red-violet';
  if (n === 5) return 'green-violet';
  return n % 2 === 1 ? 'green' : 'red';
}

/**
 * Displays the real bundled YaarWin ball image (`/lottery-assets/balls/ball_X.*`)
 * with an automatic 3D glossy CSS sphere fallback if static assets aren't copied yet.
 */
export function LotteryBall({ digit, size = 44, assetsBase = '', onClick, className = '' }: LotteryBallProps) {
  const [failed, setFailed] = useState(false);
  const d = Math.min(9, Math.max(0, Math.round(digit)));
  const src = `${assetsBase}${BALL_ASSET_MAP[d] ?? ''}`;
  const Wrapper = onClick ? 'button' : 'span';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`lt-img-ball ${failed ? `lt-ball-fallback ${getTrxBallClass(d)}` : ''} ${className}`}
      style={{ width: size, height: size }}
      aria-label={`Ball ${d}`}
    >
      {!failed && src ? (
        <img src={src} alt={String(d)} width={size} height={size} onError={() => setFailed(true)} />
      ) : (
        <span style={{ fontSize: Math.max(11, Math.round(size * 0.42)) }}>{d}</span>
      )}
    </Wrapper>
  );
}
