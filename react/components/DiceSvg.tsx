import React from 'react';

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

export interface DiceSvgProps {
  value: number;
  size?: number;
  rolling?: boolean;
}

/**
 * 3D-shaded SVG dice — theme-neutral (border/pips use CSS vars).
 * Faces 1 & 4 stay classic red per standard K3 dice convention.
 */
export function DiceSvg({ value, size = 52, rolling = false }: DiceSvgProps) {
  const face = Math.min(6, Math.max(1, Math.round(value)));
  const pips = PIP_POSITIONS[face] ?? PIP_POSITIONS[1]!;
  const gradId = `lt-dice-g-${face}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={rolling ? 'lt-dice-rolling' : 'lt-dice-settled'}
      aria-label={`Dice ${face}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="65%" stopColor="#f1f5f9" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
      </defs>
      <rect x="6" y="10" width="88" height="86" rx="18" fill="rgba(15,23,42,0.22)" />
      <rect
        x="4"
        y="4"
        width="92"
        height="90"
        rx="18"
        fill={`url(#${gradId})`}
        stroke="var(--lt-accent, var(--lt-primary))"
        strokeWidth="4"
      />
      <rect x="10" y="9" width="80" height="22" rx="10" fill="rgba(255,255,255,0.6)" />
      {pips.map(([cx, cy], idx) => (
        <g key={idx}>
          <circle
            cx={cx}
            cy={cy + 2}
            r={face === 1 ? 12.5 : 9}
            fill="rgba(0,0,0,0.16)"
          />
          <circle
            cx={cx}
            cy={cy}
            r={face === 1 ? 12 : 8.5}
            fill={face === 1 || face === 4 ? '#ef4444' : 'var(--lt-primary-dark, #1e293b)'}
          />
          <circle
            cx={cx - 2.5}
            cy={cy - 2.5}
            r={face === 1 ? 3 : 2}
            fill="rgba(255,255,255,0.45)"
          />
        </g>
      ))}
    </svg>
  );
}
