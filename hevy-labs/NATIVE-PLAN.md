# Aura Lift Coach · publish-ready gate
**Competition priority: Best Utility.** Insights is part of the one-entry companion (or fallback Best Insight if Coach cannot be validated). One app per developer account under the current competition rules; do not make multiple accounts to evade that limit.

## Portable and native routes
Implementation checkpoint 0.3.0: Android native debug APK built and signed, independent Java engine assertions pass. iOS SwiftUI source parses, portable Swift engine compiled and 2 XCTest cases passed on Linux; Apple SDK build untested. Both import routine JSON from the web OAuth companion and maintain no duplicate log. See native/README.md.
- Web prototype: `npm start` then http://localhost:8787. `npm run demo` generates an offline demo. Coach simulation and planned rest are real engine logic, not video. Browser BLE requires compatible platform, secure context and a BLE heart-rate source; iOS Safari cannot be assumed compatible. Browser timers/speech in background are not guaranteed.
- Production companion should work alongside the Hevy app, preferably Android first. Flutter source existing in the parent repository: `lib/core/audio/voice_coach.dart`, `lib/core/health/wearable_heart_rate_stream_service.dart`, `lib/core/models/heart_rate_coach_cue.dart` and native MainActivity/AppDelegate. Existing Health Connect polls stored data every 5s; HealthKit queries stored samples. Neither guarantees instant delivery. Keep these as optional prior readings only, not a live coaching dependency. Implement BLE Heart Rate Service 0x180D/measurement 0x2A37, elapsed-time monotonic clock, phase semantics equivalent to `public/coach-engine.mjs`, stale/invalid input and permission withdrawal handling. Android connectedDevice foreground service or companion-device route, with visible notification, stop control; device-local audio and audio-focus/ducking. iOS implementation uses direct CoreBluetooth and permitted background modes; only investigate a watch app after checking conflict with Hevy workout sessions (Apple Watch supports one at a time).
- Hevy remains system of record. Read routine/workout via OAuth using the server-side client, do not mirror workouts into replacement tracker. Use user-confirmed start/end control; never infer rep count or automatically start a set from HR. No diagnosis, no encouragement to raise BPM, no claim of safe readiness. Pulse context may suggest more rest, never shortens planned rest. Retain raw pulse only in volatile device memory; no transmission to server, AI training or cross-user comparison.

## Acceptance checklist
1. Physical BLE connection stable alongside Hevy, reading age visible; disconnect and reconnect never reset timer or trigger unsafe coaching. Revoke local permission; clear readings.
2. Actual headphones and device-local ES/EN speech, lock/background and reopen, no false cues after pause, no double speaking or audio interrupt if user mutes. Reading must not leave the device.
3. Hevy OAuth account: owner accepts terms, register appropriate read scopes and HTTPS callback, review privacy with real controller/contact; test different consenting accounts and disconnect. OAuth secrets server-only. Confirm true routine schema and fallback rest labels.
4. Test with third party using own account; clear install instructions and demo mode. Prepare three screenshots (live coach, rest, insight comparison) and a 45–60 sec demo video after real verification.
5. Official Hevy Labs submission form: https://form.typeform.com/to/CEbSAyiA; confirm whether required integration review has completed before applying. Deadline 2027-01-17 08:59 CET; target January 12. Do not claim working real BLE/background or native support before passing tests. Do not submit or accept terms without owner authorization.

## Sources
https://www.hevyapp.com/labs/rules/
https://developers.hevy.com/terms
https://developers.hevy.com/authentication
https://developer.android.com/develop/connectivity/bluetooth/ble/background
https://developer.apple.com/documentation/HealthKit/HKWorkoutSession
