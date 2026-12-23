# Sakhi — private period & cycle tracker

Android app (React + TypeScript + Capacitor), in English. All data stays on the phone, encrypted.

## Install on your phone
1. Copy `release/Sakhi-1.0.apk` to your phone (USB, or any file share you trust).
2. Open it. Android will ask you to allow installing from that app ("Install unknown apps") — allow it once.
3. Open Sakhi, enter your name (optional), read the notice, enter your last period, create a PIN.

## How predictions work (`src/engine/cycle.ts`)
- **Periods** are detected from bleeding days you log (gaps of one day are merged; trailing spotting extends a period).
- **Cycle length** = recency-weighted average of your last 12 cycles, ignoring obvious outliers (e.g. a month you forgot to log). With fewer than 3 cycles it blends in the typical length you entered.
- **Ovulation** = next period − your luteal length. The luteal length is learned from your own positive LH tests or basal-temperature shift (3-over-6 rule); otherwise 14 days.
  If ovulation is confirmed this cycle, the next period is re-anchored to it.
- **Phases**: menstrual (period days) → follicular → ovulation (ovulation day ±1) → luteal (until the day before the next period). Fertile window = ovulation −5 to +1.
- **Confidence**: High (6+ cycles, variation ≤ ±2.5 days), Medium (3+ cycles, ≤ ±4), else Low. Irregular cycles (spread ≥ 9 days, FIGO) are always Low with a wider ± window. Each future cycle widens the window.

Predictions are estimates. Not for birth control or diagnosis.

## Privacy
- AES-256-GCM, key derived from your PIN (PBKDF2-SHA256, 310k iterations), key only in memory while unlocked.
- Internet is used only for partner sharing (end-to-end encrypted) and Ask Sakhi (AI chat), both off until turned on. Policy: `public/privacy.html`. Cloud backup and device-transfer disabled; no analytics, no accounts.
- Auto-lock when leaving the app; lockout after 5 wrong PINs. A forgotten PIN cannot be recovered (erase & start over).

## Develop
```
npm install
npm test            # engine unit tests
npm run dev         # browser preview (dev build has a "load demo history" link on the welcome screen)
npm run build && npx cap sync android
cd android && gradlew assembleRelease   # needs JDK 21 + Android SDK 37 (see E:\Claude\.toolchain)
```
The release signing key is in `keys/` — keep a backup of it; future updates must be signed with the same key.
