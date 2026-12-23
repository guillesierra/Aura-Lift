# Aura Lift Coach — Hevy Labs prototype 0.3.0
A small independent audio companion for Hevy, with Insights as a secondary mode. Proposed entry: **Best Utility**. Original Flutter app is untouched. Web prototype and compiled Android debug APK; iOS source implementation included, not built. None is a production release.

## Run
Requires Node.js 22+ (tested with Node 24). No third-party runtime dependencies.
```bash
npm test
npm start
# open http://localhost:8787
```
For a reachable private host, bind `HOST=0.0.0.0` only behind an appropriate firewall/reverse proxy. The default is localhost.
Demo mode works without keys or a Hevy account. The December 2026 sessions are entirely fictional.

### Coach (main mode)
- Manual set boundaries; spoken planned set / reps / weight, a single motivational cue contextualized by fresh pulse change, planned rest and a final ten-second warning, optional extension, pause/resume, and clear session end. Never auto-starts a set or asks users to chase a higher heart rate.
- Device-independent engine with explicit timestamp and source validity; missing, stale or invalid readings fall back to manual timing. Pulse is a contextual observation, not a measure of muscle recovery or safety.
- Interactive synthetic sensor, 1×/4× simulation, bilingual voice text and device-local speech when available. Optional experimental Web Bluetooth heart-rate service pairing with explicit local permission, untested with a physical sensor. Browser background execution is not guaranteed. No heart-rate readings transmitted or stored persistently.
- Read-only Hevy routine adapter with per-set targets. Missing/non-positive rest defaults to 90 seconds (not a Hevy recommendation); positive rest through 3600 seconds is preserved. Supersets, timed/distance/custom-metric sets and unsupported rest values are excluded as whole routines rather than silently changing the sequence. Fixed reps and weight are supported; rep-range-only targets are not yet voiced. OAuth prepared but not live. No duplicate workout storage.

### Insights (secondary mode at /insights)
- Compare a chosen workout with up to 6 previous comparable sessions in a 90-day window, using Hevy exercise template IDs and rep bands.
- Working weighted sets only: normal type, positive external weight, 1–12 repetitions. Excludes warm-up, drops, failure, time-based and unweighted sets. This deliberately does not cover every exercise.
- Epley estimated 1RM, comparable volume, optional RPE difference, a 3% plateau *candidate*, change flags and evidence-backed suggestions. Stable estimated performance accompanied by a ≥20% comparable volume change is reported as a change in work, not a plateau; the demo contrasts four sets at 75 kg × 8 with a median of three (+33.3% volume, unchanged estimated 1RM). Not a medical or muscle-recovery prediction.
- No cross-user comparisons, network AI services, writing workouts, or duplicating the Hevy tracker.
- English/Spanish, mobile-first dashboard, local-device speech if supported. If no local voice exists, audio is unavailable rather than sending information to a cloud voice provider.
- OAuth backend with random state, server-only secret/token exchange, bounded paging, HttpOnly cookie and in-memory sessions; unauthenticated demo and access controls tested with fixtures.

## Native companion
Android debug APK built with official SDK 35; 22 pure-engine assertions and APK signing verification passed. iOS SwiftUI/CoreBluetooth source parsed successfully; Swift engine compiled on Linux and both XCTest cases passed. The iOS app itself was not compiled against Apple SDKs or run. See [native/README.md](native/README.md). Export a routine from the web app, then import that JSON explicitly using the device file picker. Native apps contain no Hevy tokens; OAuth remains on the web server. Physical sensor, headphones, background execution and iOS build remain launch gates.

## Hevy setup and launch gate
The OAuth implementation is **prepared, not configured or verified against a live app**. The official integration docs require an OAuth app and HTTPS callback. Create it from https://developers.hevy.com/ only after the owner accepts the Developer Terms personally.

1. Choose only read-routine and read-workout scopes. Verify the actual current API response, pagination, revocation and schema with real authorized test accounts. The default application does not request Hevy body measurements; heart rate is obtained separately with consent. Confirm the live routine schema, including per-set targets and rest seconds.
2. Deploy service behind HTTPS, configure the exact callback URI `https://your-host/auth/callback`. Put client ID and secret in hosting environment variables (never source code, logs, browser storage or chat).
3. Complete the privacy notice (`public/privacy.html`) with actual controller/contact, lawful basis, providers, retention, rights and security; approve deployment and use under Hevy terms. Do not mark the gate reviewed before this is done.
4. Configure `PUBLIC_ORIGIN=https://your-host`, `HEVY_CLIENT_ID`, `HEVY_CLIENT_SECRET`, `HEVY_OAUTH_ENABLE=yes`, `HEVY_PRIVACY_REVIEWED=yes`. Omit these flags for demo. In production, set `HOST=0.0.0.0` if required by the hosting provider.
5. The prototype deletes local tokens on disconnect/expiry and does not persist fetched sessions. To revoke the grant at the source use Hevy settings; confirm available integration revocation API before implementing automatic grant revocation. Test privacy and error cases, restart and rate limits. Sessions are held in memory for up to 30 minutes and lost on restart; migrate to encrypted storage only if needed and approved.
6. Test with consenting accounts inside Hevy's ten-account testing allocation, request required review before expanding access. Configure a genuine privacy contact and submit via the Labs form; no secrets in screenshots/repo.

## Local verification
`npm test`: built-in Node test suite. Optional isolated browser regression `node scripts/browser-check.cjs` requires Playwright and installed Chromium (possibly `CHROMIUM_PATH=/path/to/chromium`).
`npm run demo`: builds portable HTML demos in `artifacts/Aura-Lift-Coach-demo.html` and `artifacts/Aura-Lift-Insights-demo.html`. Synthetic data only by default; local BLE optional only on supported browsers with explicit permission. OAuth is not available in the offline files.

## Sources
- Original Flutter inspiration: `../lib/core/models/exercise_progress_summary.dart`, `../lib/core/insights/training_risk_advisor.dart`, `../lib/core/design_system/app_theme.dart`, `../lib/core/audio/voice_coach.dart`. The prototype ports concepts and teal identity, not the original Flutter widget code. It intentionally removes the original heuristic injury/pulse claims and switches to transparent evidence.
- https://www.hevyapp.com/labs/rules/
- https://developers.hevy.com/authentication
- https://developers.hevy.com/terms

## Contest checklist (deadline: Jan 17, 2027, 08:59 CET)
- [x] Local web Coach and Insights prototypes; synthetic demo
- [ ] Native app or verified reliable browser installation: physical BLE, audio with screen locked / switching to Hevy, permissions and loss of signal. Android APK built, physical tests outstanding; iOS source requires Xcode build. See native/README.md.
- [ ] Live OAuth read-routine + read-workout response validation
- [x] Core tests (including no comparison to future sessions, duplicate or wrong exercise ID)
- [x] Browser acceptance tests: Chrome for Testing desktop/mobile (including active controls, routine JSON export and no overflow) passed
- [ ] Actual Developer Portal OAuth app, ownership and legal acceptance
- [ ] Approved privacy notice, HTTPS deployment, genuine test accounts
- [x] Three prototype screenshots and submission draft (demo data only; replace/verify after real integration)
- [ ] Required integration review and official submission; owner approval before submission
