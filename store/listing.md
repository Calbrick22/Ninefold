# Google Play listing

Everything to paste into Play Console. Graphics are in this folder.

## Main store listing (Grow users → Store presence → Main store listing)

**App name** (30 max)

    Ninefold: Mandala Habit Chart

**Short description** (80 max)

    Turn one big goal into daily habits with the Harada Method's Mandala Chart.

**Full description** (4,000 max)

    Ninefold turns your biggest goal into the small daily habits that get you there.

    It's built on the Mandala Chart from the Harada Method: write one goal in the centre of a 3×3 grid, surround it with the eight targets that would make it happen, then give each target the habits that build it. One goal, eight targets, up to 64 habits, all on one chart.

    CHECK IN EACH NIGHT
    A calm nightly check-in takes under a minute. Tick off what you did, including habits you do several times a day, weekly or monthly. Missed a night? Fill in the last two weeks.

    SEE WHERE YOU'RE STRONG, AND WHERE YOU'RE NOT
    Every target glows from red to green as your week goes. Insights shows a month or year heatmap, streaks, each target over 7, 30 or 90 days, and the habits you miss most.

    REFLECT
    After checking in, a short guided reflection: what went well, what to improve tomorrow, and three things you're grateful for.

    THE FULL MANDALA
    Zoom into a single target, or see all 81 squares of the 9×9 Mandala Chart at once.

    SUGGESTIONS THAT FIT YOUR GOAL
    Not sure what your eight targets should be? Ninefold suggests targets and habits tailored to your goal, worked out on your phone.

    PRIVATE BY DESIGN
    No ads and no tracking. Without an account, everything stays on your phone. Create a free account to back up your chart and keep it in step on your phone, tablet and computer; sign in with a code sent to your email, no password needed.

    ALSO
    • A nightly reminder at the time you choose
    • Light and dark themes
    • Export and import your data at any time

**Graphics**

- App icon: `icon-512.png` (512 × 512)
- Feature graphic: `feature-graphic.png` (1024 × 500)
- Phone screenshots: `screenshots/1-chart.png` … `6-chart-light.png` (1080 × 1920), in that order

**Category:** Productivity (Health & Fitness also fits; Productivity matches the goal-setting angle).
**Tags:** Habit tracker, Goal setting, Productivity.
**Contact email:** ninefold.app@gmail.com
**Website:** https://calbrick22.github.io/ninefold/
**Privacy policy:** https://calbrick22.github.io/ninefold/privacy.html
(The email address goes live on that page with the next website release.)

## App content (Policy → App content)

**Privacy policy:** the URL above.

**Ads:** No, the app doesn't contain ads.

**App access:** All functionality is available without special access. (Accounts are
optional, and anyone can create one with their own email; there's no invite or test login.)

**Content rating questionnaire:** category "Utility, Productivity, Communication or Other".
Answer No to violence, sexuality, language, controlled substances, gambling and
user-to-user interaction/sharing (users can't see or contact each other). Expected rating:
Everyone / PEGI 3.

**Target audience:** 13 and over (choosing under-13 groups brings in the Families policy).

**News app:** No. **Government app:** No. **Financial features:** None.
**Health apps:** if asked, Ninefold isn't a medical app and doesn't read or write health
data (no Health Connect); habits are whatever the user types.

**Data safety**

- Does the app collect or share user data? **Yes** (collects; doesn't share).
- Is all collected data encrypted in transit? **Yes.**
- Can users ask for their data to be deleted? **Yes** (Settings → Account → Delete account,
  or email). Deletion URL if asked: the privacy policy URL.
- Data types, all **optional** (only with an account), **not shared**, **not processed
  ephemerally**:
  - **Personal info → Email address.** Purpose: Account management.
  - **App activity → Other user-generated content** (goals, habits, check-ins,
    reflections). Purpose: App functionality.
- Nothing else: no location, contacts, device IDs, analytics or crash logs.

## Releases

- Upload `app-release.aab` from the **ninefold-play-bundle** artifact of the *Android app*
  workflow (it appears once the four signing secrets are set).
- Use **Play App Signing** (the default): Google keeps the app signing key, and our
  upload key only proves the uploads come from us. A lost upload key can be reset
  through Play support.
- Bump `version` in `package.json` before each upload; the version code follows it.
- The Play app is signed differently from the test APKs from GitHub, so testers must
  uninstall a test APK before installing from Play. Data on the phone goes with it unless
  they're signed in to an account (or export first).
