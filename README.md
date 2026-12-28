# YaarWin Lottery Suite v2 — K3, 5D, TRX WinGo & Moto Race

Complete **end-to-end** package with **TypeScript backend**, **React `.tsx` UI**, **theme-neutral CSS**, **real bundled ball images**, **real audio SFX files (`change.mp3` + 8 `.wav`)**, **Web Audio fallback**, **Supabase SQL tables & RPCs**, **Vercel Cron**, and **Express router**.

> **Zero hardcoded secrets.** Every key is read from `process.env`. See `.env.example`.

---

## Included Games (All 16 IST Rounds)

| Game | `typeID` | Intervals | IST Prefix | Key Features |
|---|---|---|---|---|
| **K3** | `9, 10, 11, 12` | `1m / 3m / 5m / 10m` | `10101–10104` | 3D tumbling SVG dice, Total / 2 Same / 3 Same / Different, exact PHP combo odds & 2% fee |
| **5D** | `5, 6, 7, 8` | `1m / 3m / 5m / 10m` | `10201–10204` | Staggered vertical slot-reel spin, A–E & SUM tabs, real ball images, 9x / 1.98x odds |
| **TRX WinGo** | `13, 14, 15, 16` | `1m / 3m / 5m / 10m` | `10301–10304` | Live Tronscan block hash + fallback, copyable hash, real `ball_0..9` images, split `0/5` payouts |
| **Moto Race** | `17, 18, 19, 20` | `1m / 3m / 5m / 10m` | `10401–10404` | Animated 10-lane SVG race track, exhaust flames, traffic lights, 1st/2nd/3rd podium, exact bike 1–10 (9.8x) & Big/Small/Odd/Even (1.98x) |

---

## Bundled Assets (`public/lottery-assets/`)

Copy `public/lottery-assets/` into your app's `public/` directory (or pass `assetsBase` prop if hosted on another prefix):
- `balls/` — All **10 real YaarWin lottery balls** (`ball_0.png` .. `ball_9.png` / `.webp`)
- `sounds/` — Real `change.mp3` + **8 crisp `.wav` SFX**: `tap.wav`, `tick.wav`, `tick_final.wav`, `dice_roll.wav`, `reel_stop.wav`, `race_start.wav`, `win.wav`, `lose.wav`
- `logo/yaarwin-logo.png` — Loader logo (swap with your own app logo via `logoSrc` prop)
- `icons/time.png` — Clock icon
- `meta/*.json` — Original MotoRace sprite frame JSON descriptors

---

## Match Any App Theme (No Forced Green!)

Override ONLY the CSS variables in `react/styles/lottery.css`:
```css
:root {
  --lt-primary: #yourPrimary;
  --lt-primary-light: #yourLight;
  --lt-primary-dark: #yourDark;
  --lt-primary-soft: #yourSoftBg;
  --lt-accent: #yourAccent;
  --lt-bg: #yourPageBg;
  --lt-surface: #yourCardBg;
  --lt-text: #yourText;
  --lt-muted: #yourMutedText;
  --lt-border: #yourBorder;
}
```
Game-rule colors (`--lt-rule-red`, `--lt-rule-green`, `--lt-rule-violet`, `--lt-rule-big`, `--lt-rule-small`) stay fixed for TRX WinGo rules.

---

## Quick Setup

1. Run `sql/k3_5d_trx_moto_rpcs.sql` once in Supabase SQL Editor (creates the 12 new MotoRace tables with RLS ON + updates `sb_lottery_tables`, `sb_lottery_place_bet`, `sb_lottery_settle_issue` for all 16 rounds).
2. Set env vars from `.env.example` (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_JWT_SECRET`, `CRON_SECRET`).
3. Copy `public/lottery-assets/` into your app's `public/` folder.
4. Mount backend routes:
   - **Vercel:** copy `server/api/` → `api/` (with `server/` and `shared/`) and `vercel.json` to root.
   - **Express:** mount `expressLotteryHandler` & `expressCronHandler` from `server/expressRouter.ts`.
5. Render React UI:
   ```tsx
   import { LotteryHub } from './react';

   <LotteryHub
     apiBase="/api/lottery"
     assetsBase=""
     getToken={() => localStorage.getItem('token')}
     logoSrc="/your-logo.png"
     title="Lottery"
   />
   ```
   *(Pass `hideHeader` if your app already displays a top header & wallet bar.)*
6. Run `AI_STUDIO_PROMPT.md` if integrating via Google AI Studio.

---

## Verify Locally

```bash
npm install
npm run typecheck
npm run build:server
npm test
```
