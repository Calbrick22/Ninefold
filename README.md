# Ninefold

A Mandala Chart habit tracker based on the Harada Method (the "Open Window 64").
You set one central goal, up to eight supporting targets around it, and up to eight
habits for each target. Every night before bed you tick off what you did. The
Insights page shows how consistent you've been as a red-to-green heatmap.

Ninefold is an installable Progressive Web App and an Android app. It has no analytics.
Without an account everything stays on your device in IndexedDB; an optional free
account (email sign-in code, no password) backs your chart up and syncs it between
devices through [Dexie Cloud](https://dexie.org/cloud/).

## Features

- **Chart**: a 3×3 overview (goal + eight targets) that zooms into each target's
  habits, plus the full 9×9 Mandala with pinch-to-zoom. Each target has its own icon
  and colour-lit glass tile, with two rings: today (outer) and the last 7 days (inner,
  red to green). The goal shows its icon inside a 7-day habit health ring, and each
  habit shows a strip of its last 7 days.
  Tap a habit tile to tick it off for today (with a ripple in the target's colour);
  tap again to undo, or hold it to edit or move it. For habits done several times a day
  (for example "Drink 1 litre of water, 2× a day") each tap adds one, the tile shows
  `1/2` and lights up fully once the day's target is reached; one more tap resets it.
- **Suggestions**: offline ideas from a built-in library (`src/lib/suggestionLibrary.ts`)
  of about 40 goal templates and 60 life areas. A goal like "run a marathon" or "be the
  best version of myself" suggests a full set of eight targets, and each target's habit
  ideas are tailored to the goal. Ideas you already have, even worded differently, are
  skipped. Nothing is sent anywhere.
- **Nightly check-in**: only today's habits, large tap targets, several-times-a-day,
  weekly and monthly progress (`1/2 today`, `2/3 this week`), and back-filling up to 14 days.
- **Reflection**: after the check-in, a short guided review: what went well, what to
  improve tomorrow, and three things you're grateful for. Saved as you type, skippable,
  and shown in the Insights day breakdown.
- **Day boundary**: anything logged before 4:00am counts towards the previous night.
  You can change the cutoff in Settings.
- **Insights**: a month or year heatmap, a per-day breakdown, streaks, per-target
  bars over 7, 30 or 90 days, weekly and monthly habit history, and a weekly review.
- **Accounts (optional)**: create one at the end of set-up or in Settings → Account.
  Sign-in is by a one-time code sent to your email. Sign out, or delete the account and
  its data, from the same place.
- **Settings**: Light, Dark or System theme, a nightly reminder time (as a calendar
  event and/or app notification), JSON export and import, archived items, and reset.
- Works fully offline after the first visit, with a "New version available" prompt
  when an update ships.

## Local development

Requires Node 20 or newer (CI uses Node 22).

```bash
npm install
npm run dev        # http://localhost:5173/ninefold/
npm test           # Vitest unit tests for the scoring logic
npm run build      # type-check and production build into dist/
npm run preview    # serve the production build locally
```

The app icons in `public/icons` are generated from an SVG template. To regenerate them:

```bash
npm run icons
```

## Deploying to GitHub Pages

`.github/workflows/deploy.yml` builds, tests and deploys the site on every push to `main`.

1. In the repository on GitHub, go to **Settings → Pages** and set **Source** to
   **GitHub Actions**. You only need to do this once.
2. Push or merge to `main`. The **Deploy to GitHub Pages** workflow runs, and the site
   goes live at `https://<your-username>.github.io/ninefold/`.

The Vite `base` defaults to `/ninefold/`. In CI it uses the exact path reported by
`actions/configure-pages`, so a repository named `Ninefold` with a capital N also
works. To build for a different path locally, set `BASE_PATH=/something/`.

Routing uses hash URLs (`#/insights`), so refreshes and deep links work on GitHub Pages
without a 404 fallback.

## Android app

The same code is wrapped as a native Android app with [Capacitor](https://capacitorjs.com/)
(`capacitor.config.ts`, `android/`). In the app, reminders are real scheduled
notifications that fire even when Ninefold is closed, Export opens the share sheet, and
the back button works as expected. Updates come from the store, so there's no service
worker.

- **Build in the cloud:** the *Android app* workflow (`.github/workflows/android.yml`)
  runs on every push to `main`, or from the Actions tab. Download the
  `ninefold-debug-apk` artifact and install it on a phone (allow "install unknown apps").
- **Build locally:** needs Node 24+, JDK 21 and the Android SDK (Android Studio).

  ```bash
  npm run build:app
  ```

  then open `android/` in Android Studio, or run `cd android && ./gradlew assembleDebug`.
- **Google Play:** set the repository secrets `NINEFOLD_KEYSTORE_BASE64`,
  `NINEFOLD_KEYSTORE_PASSWORD`, `NINEFOLD_KEY_ALIAS` and `NINEFOLD_KEY_PASSWORD` (an upload
  key) and the workflow also produces a signed `.aab` for the Play Console.
- The app id is `app.ninefold.mandala`. It can change until the first Play upload, never after.
- The version comes from `package.json` (1.7.0 → version code 10700). Bump it before each
  Play release.
- After changing the icon design, `npm run icons` regenerates the web and Android icons.

## Install on your phone

### iPhone or iPad (Safari)

1. Open the site in **Safari**. Other iOS browsers can't install web apps on every iOS
   version.
2. Tap the **Share** button (the square with an up arrow).
3. Scroll down and tap **Add to Home Screen**, then **Add**.
4. Open Ninefold from the Home Screen icon. It runs full screen and works offline.

Notifications on iOS only work for web apps added to the Home Screen (iOS 16.4 or
later). Turn on **Daily reminder** in Settings from the installed app.

### Android (Chrome)

1. Open the site in **Chrome**.
2. Tap **Install app** when the prompt appears, or open the **⋮** menu and choose
   **Install app** (or **Add to Home screen**).
3. Open Ninefold from your app drawer or home screen.

## Your data

- All data lives in IndexedDB on the device you use. Unless you create an account or
  sign in, it is never sent anywhere.
- Use **Settings → Export JSON** to download a backup, and **Import** to restore one.
  Ninefold reminds you if you haven't exported in 30 days.
- Clearing your browser's site data, or deleting the installed app, erases your data.
  Export first.

### Accounts and sync (optional)

Accounts use [Dexie Cloud](https://dexie.org/cloud/), the hosted sync service for the
Dexie database Ninefold already uses. The service address is built in (`CLOUD_URL` in
`src/db/db.ts`, or override it with a `VITE_SYNC_URL` build variable), so people only
choose **Create account** or **Sign in** and enter their email and the code they're sent.
Ninefold keeps working offline and syncs when it can. Until someone creates an account,
the sync add-on isn't started at all and nothing leaves the device.

Running your own copy needs your own database (Node.js, once):

```bash
npx dexie-cloud create
```

```bash
npx dexie-cloud whitelist https://<your-user>.github.io
```

```bash
npx dexie-cloud whitelist https://app.ninefold.mandala
```

The second address is the Android app's own (set by `server.hostname` in
`capacitor.config.ts`). `create` saves `dexie-cloud.json` and `dexie-cloud.key` in the
current folder: keep the key private and never commit it.

The branded sign-in email lives in `dexie-cloud/email-templates/`. Pushing it
(`npx dexie-cloud templates push`) needs a paid Dexie Cloud plan; until then the emails
use Dexie's default wording.

Seats: new users start on a Dexie Cloud evaluation that runs out after 14 days of
syncing unless they're made permanent production users. The free plan includes 3
production users; more need a paid plan.

What syncs: your goal, targets, habits, check-ins, reflections, when a new day starts and
your start date. What stays per device: theme, reminder time and other settings.
**Reset all data** while signed in erases the data on every synced device. **Sign out**
removes the chart from that device (it stays in the account). **Delete account** erases
the account's data everywhere and signs out.

The privacy policy is `public/privacy.html`, published at `/ninefold/privacy.html`.

### About reminders

Pick a time under **Settings → Nightly reminder**, then:

- **Add to my calendar** (recommended) downloads a repeating daily calendar event with
  an alert at that time. Your calendar app fires it reliably even when Ninefold is
  closed, and the event links back to the check-in.
- **App notifications** are shown by Ninefold's service worker. Ninefold has no server,
  so these only fire while the app is open or still running in the background, and
  are skipped if you've already checked in.

## How scores work

- **Daily score** = daily habits completed ÷ daily habits active that day. A habit set
  to several times a day (up to 12) counts as completed only when all of them are ticked. Weekly and
  monthly habits are not part of it. Days with no daily habits, or before you started,
  are grey.
- **Weekly and monthly habits** count ticks within the current week (Monday to
  Sunday) or calendar month against their target, for example 3× per week.
- A habit counts only from the day it was created. An archived habit stops counting
  from the day it was archived but keeps its history.
- **Today** counts once you tick a habit, or fully once you tap Done on tonight's
  check-in. Before that, unticked habits aren't counted as missed.
- **7-day health** (the goal ring) is the average completion of every habit over the
  last 7 days.
- **Streaks**: today, or the current week or month, adds to a streak once it's done
  but never breaks one while there's still time left.
- **Target and goal rates** average each habit's completion over the window. A
  period that is still running counts only once it has been met.

The scoring logic is in `src/lib/scoring.ts` and the tests are in
`src/lib/*.test.ts`.

## Tech

Vite, React, TypeScript, Tailwind CSS v4, Framer Motion, Dexie (IndexedDB),
date-fns, vite-plugin-pwa (Workbox) and Vitest.
