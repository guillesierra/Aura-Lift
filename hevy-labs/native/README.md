# Native Coach companions (same product, not separate contest entries)
The web app is the authenticated Hevy integration. Use its explicit **Export routine JSON** control to transfer a validated routine into the native Coach. The export contains exercise titles, planned sets, reps, weight and rest; no OAuth token, Hevy account ID or heart rate. The user manages/deletes the exported file. Native apps read it through the system file picker and keep plans and pulse in RAM. Hevy remains the sole workout log. Demo and manual timer work without Hevy.

## Android — built, not device-verified
Android 12+ (API 31 minimum; compile/target 35). No runtime libraries, internet permission, advertising SDK, health storage or API credentials. Standard BLE heart-rate monitor; explicit scan/choose and consent. The foreground service holds a bounded wake lock, has notification actions and plays installed Spanish offline TTS through the device. User confirms set boundaries. Disconnect or permission withdrawal clears heart rate without stopping the manual timer. Simulated source clearly labelled. No automatic reconnect.

Build with JDK 17+ and official Android SDK platform 35/build-tools 35.0.0:
```sh
cd android
ANDROID_PLATFORM="$ANDROID_HOME/platforms/android-35" \
ANDROID_BUILD_TOOLS="$ANDROID_HOME/build-tools/35.0.0" ./build.sh
```
Output: `android/build/Aura-Lift-Coach-debug.apk` (local debug signing, for test only; never use the key for release). Verify/install on consenting physical test device using Android's supported installation procedure or `adb install -r build/Aura-Lift-Coach-debug.apk`. Test with a strap that broadcasts Bluetooth Heart Rate Service 0x180D; this is not a Health Connect historical-data integration. No promise of all Garmin/Oura/Apple Watch compatibility. Test audio focus and lock screen, revocation of permissions, app switch to Hevy, notification controls, voice availability, completion, OS process termination, real physiological readings and no network traffic. Do not claim these passed until observed. For battery/OS restrictions, a service is not a guarantee of lifetime execution.

## iOS — portable engine tests pass; Xcode build and device validation still required
iOS 16+ SwiftUI, CoreBluetooth and system speech; no watchOS target and no assumption Apple Watch can broadcast standard BLE. XcodeGen project spec and XCTest engine tests included. Generate project locally on a supported Mac with Xcode and XcodeGen:
```sh
cd ios
xcodegen generate
xcodebuild -project AuraLiftCoach.xcodeproj -scheme AuraLiftCoach \
  -configuration Debug -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO build
# Choose an installed simulator name from xcrun simctl list devices available
xcodebuild -project AuraLiftCoach.xcodeproj -scheme AuraLiftCoach \
  -destination 'platform=iOS Simulator,name=<installed iPhone simulator>' test
```
Open in Xcode, choose a signing team/bundle identifier that the owner controls, connect a supported iPhone, install and test manually. Swift engine compiled and 2 XCTest cases passed with Swift 6.1.2 on Linux; all Swift source parsed successfully. Linux has no Xcode, so no Apple-SDK compile, iOS binary, app launch or device result is claimed. To rerun portable engine tests: `cd ios && swift test`. Background CoreBluetooth receives events from connected heart-rate sensors; iOS can suspend execution between events. Rest deadline is additionally scheduled as a standard local notification (requires permission). Do not promise continuous background voice without actual device verification. No audio silence trick or continuous recording. Test headset/music ducking, screen lock, background notification pause/cancel and BLE coexistence with Hevy. Apple Watch workout-session conflict remains out of scope until device evidence.

## Official platform sources
- Android services: https://developer.android.com/develop/background-work/services/fgs/service-types
- Android BLE background: https://developer.android.com/develop/connectivity/bluetooth/ble/background
- Android SDK: https://developer.android.com/tools
- iOS Core Bluetooth background: https://developer.apple.com/library/archive/documentation/NetworkingInternetWeb/Conceptual/CoreBluetooth_concepts/CoreBluetoothBackgroundProcessingForIOSApps/PerformingTasksWhileYourAppIsInTheBackground.html
- iOS background execution modes: https://developer.apple.com/documentation/xcode/configuring-background-execution-modes
- Local notifications: https://developer.apple.com/documentation/usernotifications/untimeintervalnotificationtrigger
