# Hevy Labs — submission pack (draft, not submitted)
## Recommendation
Submit one cohesive Aura Lift Coach app under Best Utility as the primary entry, with Insights as a secondary mode. It is an audio companion, not a separate workout tracker. Prioritize a verified real heart-rate flow over extra categories or separate thin apps. Best Insight is the fallback category if the native physical coaching is not demonstrated reliably. Best Data Visualization, AI & Agents, Best Niche and Funniest are not separate submissions in this build. One app per developer account under the checked rules.

## Proposed English listing (revise after acceptance)
**Aura Lift Coach — Audio cues for the workout you already log in Hevy**

Hevy is where you plan and record your workouts. Aura Lift Coach adds a lightweight audio layer: start and end a set, hear your planned exercise and targets, keep track of the prescribed rest, and receive a contextual encouragement cue when fresh heart-rate readings trend upward. If the planned rest ends without a clear downward trend, the coach can suggest taking longer. You decide when to continue. No heart-rate target, recovery claim or automatic set detection. Insights explains changes in your own comparable workouts using transparent evidence rather than a black-box score.

**Why this matters:** people lifting with headphones shouldn't have to stare at a timer. Aura makes the audio cues responsive while leaving Hevy as the system of record.

**Current demo:** fictional workout and pulse, no credentials required. Android test APK compiled but not yet verified with a strap/headphones; iOS engine tests pass on Linux; the iOS app requires an Xcode build and device testing. OAuth read-routine/read-workout is implemented behind configuration and privacy gates, but not yet configured or live-tested. Replace this paragraph only after completing the corresponding tests.

## Screenshots to capture
1. Coach working set: actual screen, timer, fictional/demo or consented heart-rate label, spoken cue text.
2. Coach rest: countdown, extend and pause, explanation that decision is user-controlled.
3. Insights: comparable strength estimate/volume, explanation of an evidence-backed cue.
Screenshots generated from actual Chromium version 159 mobile demo; these are prototype captures with synthetic data. They are in the test artifact package.

## 45–60 sec demo storyboard (after physical verification)
0–8 s: show Hevy routine, explain separation. 8–20 s: import selected routine, choose standard BLE heart-rate monitor and approve local pulse, start set. 20–32 s: show coach cue during series, finish set. 32–43 s: rest countdown and optional extension. 43–52 s: lock or return to Hevy, real audio and notification demonstration only if physical test passes. 52–60 s: Insights compares strength and volume; final product name.

## Live submission steps
1. Owner must confirm the final entry rules and developer agreement on https://www.hevyapp.com/labs/rules/ and https://developers.hevy.com/; create OAuth client with read-routine/read-workout, exact HTTPS callback, no client secret in repo.
2. Pick and approve a host and public privacy contact. Complete privacy notice, configure HTTPS and OAuth flags per README; verify live response, permission revocation and own-account mode. Use only approved consenting test users, respect testing account limit and applicable integration review.
3. Verify background audio / pulse / pause / stale readings on physical devices; record OS, accessory and outcome. Build iOS if supported, produce owner-signed releases only when ready.
4. Provide a usable public/eligible test URL or install link, source repo URL, three screenshots, test instructions, and honest statement of data usage/restrictions. Do not claim iOS or background audio support without evidence.
5. Official form: https://form.typeform.com/to/CEbSAyiA. Target January 12, 2027; rule deadline Jan 16 23:59 PST = Jan 17 08:59 CET; verify live before submitting. Owner must approve/submission not performed automatically.

## Remaining owner-dependent actions
- Authenticate GitHub personal so branch can be pushed. No change to existing main, no automatic deployment.
- Confirm actual sensor and target phone; Hevy account/OAuth registration, HTTPS host, privacy controller/contact and access to a physical test phone / headphones / BLE strap. Do not use any existing private health data in submission screenshots.
