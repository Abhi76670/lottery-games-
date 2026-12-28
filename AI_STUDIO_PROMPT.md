# Google AI Studio Integration Prompt (Copy–Paste)

```text
I am uploading `yaarwin_k3_5d_trx_moto_v2.zip` containing ALL 4 complete lottery games — K3, 5D, TRX WinGo, and Moto Race — with:
- Full TypeScript backend (`shared/`, `server/`, `sql/k3_5d_trx_moto_rpcs.sql`)
- React `.tsx` UI components (`react/`)
- Real bundled ball images (`public/lottery-assets/balls/ball_0..9`)
- Real audio files (`public/lottery-assets/sounds/change.mp3` + 8 `.wav` SFX) with Web Audio API fallback & Mute toggle
- Theme-neutral CSS variables (`react/styles/lottery.css`)

INTEGRATE EVERYTHING END-TO-END INTO MY EXISTING APP:

1. MATCH MY EXISTING APP UI & THEME:
   - Inspect my app's existing colors, fonts, spacing, border radius, cards, header, and bottom navigation.
   - Override ONLY the `:root` theme variables in `react/styles/lottery.css`:
     `--lt-primary`, `--lt-primary-light`, `--lt-primary-dark`, `--lt-primary-soft`, `--lt-accent`, `--lt-bg`, `--lt-surface`, `--lt-text`, `--lt-muted`, `--lt-border`.
   - DO NOT hardcode green anywhere. Keep `--lt-rule-red`, `--lt-rule-green`, `--lt-rule-violet`, `--lt-rule-big`, `--lt-rule-small` unchanged because they are TRX WinGo game-rule colors.
   - Pass my app's existing logo URL to `logoSrc` (and pass `hideHeader` if my app already has a wallet/header bar).

2. COPY ALL STATIC ASSETS & KEEP SOUNDS WORKING:
   - Copy `public/lottery-assets/` into my app's `public/lottery-assets/` so all 10 ball images and all 9 audio files load with HTTP 200.
   - Keep `react/audio/soundEngine.ts` wired with the visible Mute/Unmute button.

3. PRESERVE ALL 4 GAMES, EXACT ODDS, ANIMATIONS & IST ROUNDS (NO SIMPLIFICATIONS):
   - K3 (`typeID 9..12`, prefixes `10101–10104`): 3D tumbling SVG dice, Total / 2 Same / 3 Same / Different, exact odds & 2% fee, ResultPopup.
   - 5D (`typeID 5..8`, prefixes `10201–10204`): Staggered slot-reel spin, A/B/C/D/E/SUM tabs, real ball images, 9x / 1.98x odds, ResultPopup.
   - TRX WinGo (`typeID 13..16`, prefixes `10301–10304`, typeID 16 = 10 Minute): Real `ball_0..9` images, copyable Block # & masked hash, split `0/5` payouts, ResultPopup.
   - Moto Race (`typeID 17..20`, prefixes `10401–10404`): 10-lane animated SVG race track with exhaust flames, traffic lights, checkered finish line, 1st/2nd/3rd podium, full 1–10 finish order, exact bike 1–10 (9.8x) & Big/Small/Odd/Even (1.98x), ResultPopup.
   - Keep `Game History`, `Chart`, and `My History` tabs, 5-second countdown lock overlay, and BetDrawer (`scope`, `1|5|10|20|50|100` multipliers, 2% fee).

4. WIRE BACKEND, AUTH & WALLET:
   - Connect `getToken` to my existing auth token storage and `onBalanceChange` to my wallet balance context/state.
   - Mount `server/dispatcher.ts` on my API routes (Vercel: `api/lottery/[game]/[action].ts` + `api/cron/settle.ts` with `vercel.json`, or Express: `server/expressRouter.ts`).
   - Read `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_JWT_SECRET`, and `CRON_SECRET` strictly from `process.env`. Never hardcode secrets.
   - Keep `sql/k3_5d_trx_moto_rpcs.sql` ready for Supabase (do NOT rename `gellaluhogiondu_kemeru_phalitansa*`).

5. VERIFY BEFORE FINISHING:
   - Confirm `tsc --noEmit` and `npm test` pass with 0 errors.
   - Confirm all 10 ball images and all 9 audio files are placed under `public/lottery-assets/`.
   - Summarize every theme variable updated and every route/tab mounted.
```
