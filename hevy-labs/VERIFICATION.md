# Verification — v0.3.0 • 23 December 2026
All test/demo data are synthetic. No real Hevy credentials or heart-rate samples used. No public deployment or contest submission.

| Check | Result |
| --- | --- |
| Node v24 built-in tests | 28 passed (engine, Insights, routine mapping, server/auth fixtures, UI mocks) |
| Chrome for Testing 159 real browser | Desktop and 390×844 mobile; actual rendered Coach/Insights; language and workout picker; OAuth unavailable state; manual/simulated modes; export JSON; work cue, rest countdown; active controls visible; no JS exceptions or horizontal overflow. Passed. |
| Java native pure engine | 22 explicit assertions passed (consent, motivation, rest warning/extension, pause, stale, packet validation, completion) |
| Android SDK 35 compilation | Java code compiled, D8 conversion, resources and manifest linked, debug APK aligned and signed; apksigner verifies v3, package es.auralift.coach, target 35, min 31, no INTERNET permission. No emulator or physical Android launch. |
| Swift 6.1.2 Linux | 2 XCTest cases passed including consent, monotonic rest and warning/extension, packets. All Swift sources passed parser. No Xcode/iOS SDK compilation or device launch. |
| Physical Bluetooth/audio/background | Not tested; real BLE accessory and phone required. |
| Hevy OAuth live | Not registered; fixture-only integration. Need owner-created OAuth credentials and approved HTTPS/privacy setup. |
| Publication | Not submitted. GitHub push pending personal account auth. |

Reproduce web: `npm test && npm run demo`; `CHROMIUM_PATH=/path/to/chrome node scripts/browser-check.cjs`. Native steps in `native/README.md`. Prototype screenshots are browser captures, not native screenshots. Do not market the prototype as a validated native or medical device.
