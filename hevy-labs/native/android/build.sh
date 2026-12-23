#!/usr/bin/env bash
# Debug APK build only. A production release requires owner-controlled signing.
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_PLATFORM:?Set ANDROID_PLATFORM to SDK platforms/android-35}"
: "${ANDROID_BUILD_TOOLS:?Set ANDROID_BUILD_TOOLS to SDK build-tools/35.0.0}"
build="$PWD/build"
mkdir -p "$build"
rm -rf "$build/classes" "$build/dex" "$build/engine-test"
mkdir -p "$build/classes" "$build/dex" "$build/engine-test"
if command -v javac >/dev/null; then compiler=(javac); else compiler=(java -m jdk.compiler/com.sun.tools.javac.Main); fi
"${compiler[@]}" -source 17 -target 17 -d "$build/engine-test" src/es/auralift/coach/CoachEngine.java test/es/auralift/coach/CoachEngineTest.java
java -cp "$build/engine-test" es.auralift.coach.CoachEngineTest
"${compiler[@]}" -source 17 -target 17 -cp "$ANDROID_PLATFORM/android.jar" -d "$build/classes" $(find src -name '*.java')
"$ANDROID_BUILD_TOOLS/d8" --lib "$ANDROID_PLATFORM/android.jar" --min-api 31 --output "$build/dex" $(find "$build/classes" -name '*.class')
"$ANDROID_BUILD_TOOLS/aapt2" compile --dir res -o "$build/resources.zip"
"$ANDROID_BUILD_TOOLS/aapt2" link "$build/resources.zip" -I "$ANDROID_PLATFORM/android.jar" --manifest AndroidManifest.xml -o "$build/unsigned.apk"
python3 - "$build" <<'PY2'
from pathlib import Path
import zipfile,sys
p=Path(sys.argv[1])
with zipfile.ZipFile(p/'unsigned.apk','a') as z:
    for f in (p/'dex').glob('*.dex'):z.write(f,f.name)
PY2
"$ANDROID_BUILD_TOOLS/zipalign" -f -p 4 "$build/unsigned.apk" "$build/aligned.apk"
if [[ ! -f "$build/debug.jks" ]]; then
 keytool -genkeypair -keystore "$build/debug.jks" -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 365 -dname "CN=Aura Lift Debug" >/dev/null
fi
"$ANDROID_BUILD_TOOLS/apksigner" sign --ks "$build/debug.jks" --ks-pass pass:android --key-pass pass:android --out "$build/Aura-Lift-Coach-debug.apk" "$build/aligned.apk"
"$ANDROID_BUILD_TOOLS/apksigner" verify --verbose "$build/Aura-Lift-Coach-debug.apk"
"$ANDROID_BUILD_TOOLS/aapt" dump badging "$build/Aura-Lift-Coach-debug.apk" | head -n 12
