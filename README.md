# Ninefold

A Mandala Chart habit tracker based on the Harada Method (the "Open Window 64").
You set one central goal, up to eight supporting targets around it, and up to eight
habits for each target. Every night before bed you tick off what you did. The
Insights page shows how consistent you've been as a red-to-green heatmap.

Ninefold is an installable Progressive Web App. It has no backend, no accounts and no
analytics. Everything is stored on your device in IndexedDB.

## Features

- **Chart**: a 3×3 overview (goal + eight targets) that zooms into each target's
  habits, plus the full 9×9 Mandala with pinch-to-zoom. Targets are tinted red to green
  by their last 7 days, and the goal shows a 30-day consistency ring.
- **Nightly check-in**: only today's habits, large tap targets, weekly and monthly
  progress (`2/3 this week`), an optional reflection, and back-filling up to 14 days.
- **Day boundary**: anything logged before 4:00am counts towards the previous night.
  You can change the cutoff in Settings.
- **Insights**: a month or year heatmap, a per-day breakdown, streaks, per-target
  bars over 7, 30 or 90 days, weekly and monthly habit history, and a weekly review.
- **Settings**: Light, Dark or System theme, a daily reminder, JSON export and import,
  archived items, and reset.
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

- All data lives in IndexedDB on the device you use. It is never sent anywhere.
- Use **Settings → Export JSON** to download a backup, and **Import** to restore one.
  Ninefold reminds you if you haven't exported in 30 days.
- Clearing your browser's site data, or deleting the installed app, erases your data.
  Export first.

### About reminders

Ninefold has no server, so it can't send push notifications. The daily reminder is
shown by the app's service worker at the time you choose, as long as Ninefold is open
or still running in the background. It is skipped if you have already checked in that
night.

## How scores work

- **Daily score** = daily habits completed ÷ daily habits active that day. Weekly and
  monthly habits are not part of it. Days with no daily habits, or before you started,
  are grey.
- **Weekly and monthly habits** count ticks within the current week (Monday to
  Sunday) or calendar month against their target, for example 3× per week.
- A habit counts only from the day it was created. An archived habit stops counting
  from the day it was archived but keeps its history.
- **Streaks**: today, or the current week or month, adds to a streak once it's done
  but never breaks one while there's still time left.
- **Target and goal rates** average each habit's completion over the window. A
  period that is still running counts only once it has been met.

The scoring logic is in `src/lib/scoring.ts` and the tests are in
`src/lib/*.test.ts`.

## Tech

Vite, React, TypeScript, Tailwind CSS v4, Framer Motion, Dexie (IndexedDB),
date-fns, vite-plugin-pwa (Workbox) and Vitest.
