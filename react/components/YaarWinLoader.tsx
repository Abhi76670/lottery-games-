import React from 'react';

export interface YaarWinLoaderProps {
  visible: boolean;
  logoSrc?: string;
}

/** Theme-neutral circular logo loader (reads --lt-primary / --lt-accent). */
export function YaarWinLoader({ visible, logoSrc = '/lottery-assets/logo/yaarwin-logo.png' }: YaarWinLoaderProps) {
  if (!visible) return null;
  return (
    <div className="lt-loader-overlay" role="status" aria-label="Loading">
      <div className="lt-loader-ring-wrap">
        <div className="lt-loader-ring" />
        <div className="lt-loader-disc">
          <img src={logoSrc} alt="Loading" />
        </div>
      </div>
    </div>
  );
}
