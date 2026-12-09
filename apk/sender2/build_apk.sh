#!/bin/bash
# KTS 문자발송기 APK 빌드 (472 v2 · 미발송 판) — Gradle 없이 SDK 도구(aapt2·javac·d8·zipalign·apksigner)로. 인터넷 불필요.
#   bash apk/sender/build_apk.sh            → sender/KTS_문자발송기_v2.0_dry_debug.apk
# 서명: debug 키(~/.android/debug.keystore). 다른 PC/키로 다시 빌드하면 폰에서 덮어 설치가 안 됩니다(삭제 후 설치 필요) —
#       다시 빌드할 때는 AndroidManifest.xml 의 versionCode/versionName 을 올리고 같은 PC 에서 빌드하세요.
set -e
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-$LOCALAPPDATA/Android/Sdk}"; BT="$SDK/build-tools/34.0.0"; PLAT="$SDK/platforms/android-34/android.jar"
JDK="${JAVA_HOME:-$LOCALAPPDATA/Android/jdk/jdk-17.0.21.1+2}"
OUT=build; rm -rf "$OUT"; mkdir -p "$OUT/res" "$OUT/gen" "$OUT/cls" "$OUT/dex"
M=app/src/main
D8="$BT/d8"; [ -f "$D8" ] || D8="$BT/d8.bat"; SIGN="$BT/apksigner"; [ -f "$SIGN" ] || SIGN="$BT/apksigner.bat"
"$BT/aapt2" compile --dir "$M/res" -o "$OUT/res/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$PLAT" --manifest "$M/AndroidManifest.xml" --java "$OUT/gen" "$OUT/res/res.zip" -A "$M/assets" --min-sdk-version 24 --target-sdk-version 34
"$JDK/bin/javac" -encoding UTF-8 -source 8 -target 8 -bootclasspath "$PLAT" -classpath "$PLAT;$BT/core-lambda-stubs.jar" -d "$OUT/cls" $(find "$M/java" "$OUT/gen" -name '*.java') 2>&1 | grep -v "bootstrap classpath\|source value 8\|target value 8\|To suppress warnings\|^warning: \[options\]\|^[0-9] warning" || true
"$D8" --lib "$PLAT" --min-api 24 --output "$OUT/dex" $(find "$OUT/cls" -name '*.class')
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && "$JDK/bin/jar" uf ../unsigned.apk classes.dex)
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
KS="$HOME/.android/debug.keystore"
[ -f "$KS" ] || "$JDK/bin/keytool" -genkeypair -keystore "$KS" -storepass android -keypass android -alias androiddebugkey -dname "CN=Android Debug,O=Android,C=US" -keyalg RSA -keysize 2048 -validity 10000
"$SIGN" sign --ks "$KS" --ks-pass pass:android --key-pass pass:android --out "../../sender/KTS_문자발송기_v2.0_dry_debug.apk" "$OUT/aligned.apk"
"$SIGN" verify --print-certs "../../sender/KTS_문자발송기_v2.0_dry_debug.apk" | head -3
ls -l "../../sender/KTS_문자발송기_v2.0_dry_debug.apk"
