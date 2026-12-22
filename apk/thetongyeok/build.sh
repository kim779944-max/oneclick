#!/bin/bash
# 더통역 앱 빌드 — Gradle 없이 Android SDK 도구(aapt2·javac·d8·zipalign·apksigner) + bundletool.
#   ANDROID_HOME=…/Android/Sdk BUNDLETOOL=…/bundletool-all.jar bash apk/thetongyeok/build.sh
# 결과(apk/thetongyeok/out/):
#   thetongyeok-<버전>-debug.apk   휴대폰에 바로 깔아 시험하는 파일(debug 서명, 스토어용 아님)
#   thetongyeok-<버전>-unsigned.aab 구글 플레이에 올릴 파일 — 올리기 전에 sign_aab.sh 로 업로드 키 서명
# 화면은 웹 원본 thetongyeok/index.html 을 그대로 복사해 앱 안에 넣는다(웹 한 벌만 고친다).
set -e
cd "$(dirname "$0")"
HERE="$(pwd)"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$LOCALAPPDATA/Android/Sdk}}"
API="${ANDROID_API:-36}"
BTV="${BUILD_TOOLS:-$(ls "$SDK/build-tools" | sort -V | tail -1)}"
BT="$SDK/build-tools/$BTV"
PLAT="$SDK/platforms/android-$API/android.jar"
[ -f "$PLAT" ] || { echo "android-$API 플랫폼이 없습니다: $PLAT"; exit 1; }
JBIN="${JAVA_HOME:+$JAVA_HOME/bin/}"
SEP=":"; case "$(uname -s)" in MINGW*|MSYS*|CYGWIN*) SEP=";";; esac
D8="$BT/d8"; [ -f "$D8" ] || D8="$BT/d8.bat"
SIGN="$BT/apksigner"; [ -f "$SIGN" ] || SIGN="$BT/apksigner.bat"
VER=$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' app/src/main/AndroidManifest.xml | head -1)
echo "빌드: 더통역 $VER · android-$API · build-tools $BTV"

OUT=build; rm -rf "$OUT" out; mkdir -p "$OUT/res" "$OUT/gen" "$OUT/cls" "$OUT/dex" "$OUT/assets/www" out
M=app/src/main

# 앱 안 화면: 웹 원본 + 앱 덧칠
cp ../../thetongyeok/index.html "$OUT/assets/www/index.html"
cp "$M/assets/app-inject.js" "$OUT/assets/"

"$BT/aapt2" compile --dir "$M/res" -o "$OUT/res/res.zip"
LINK=(-I "$PLAT" --manifest "$M/AndroidManifest.xml" -A "$OUT/assets" "$OUT/res/res.zip" --min-sdk-version 24 --target-sdk-version "$API" --auto-add-overlay)
"$BT/aapt2" link -o "$OUT/base.apk" --java "$OUT/gen" "${LINK[@]}"

"${JBIN}javac" -encoding UTF-8 -source 8 -target 8 -Xlint:-options -bootclasspath "$PLAT" -classpath "$PLAT" -d "$OUT/cls" $(find "$M/java" "$OUT/gen" -name '*.java')
"$D8" --lib "$PLAT" --min-api 24 --release --output "$OUT/dex" $(find "$OUT/cls" -name '*.class')

# ① 시험용 APK (debug 서명)
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && "${JBIN}jar" uf ../unsigned.apk classes.dex)
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
KS="$HOME/.android/debug.keystore"
mkdir -p "$HOME/.android"
[ -f "$KS" ] || "${JBIN}keytool" -genkeypair -keystore "$KS" -storepass android -keypass android -alias androiddebugkey -dname "CN=Android Debug,O=Android,C=US" -keyalg RSA -keysize 2048 -validity 10000
"$SIGN" sign --ks "$KS" --ks-pass pass:android --key-pass pass:android --out "out/thetongyeok-$VER-debug.apk" "$OUT/aligned.apk"
"$SIGN" verify "out/thetongyeok-$VER-debug.apk" && echo "APK 서명 확인 OK"

# ② 구글 플레이용 AAB (서명 전)
if [ -n "$BUNDLETOOL" ] && [ -f "$BUNDLETOOL" ]; then
  "$BT/aapt2" link --proto-format -o "$OUT/proto.apk" "${LINK[@]}"
  rm -rf "$OUT/module" && mkdir -p "$OUT/module/manifest" "$OUT/module/dex"
  (cd "$OUT/module" && "${JBIN}jar" xf ../proto.apk)
  mv "$OUT/module/AndroidManifest.xml" "$OUT/module/manifest/AndroidManifest.xml"
  cp "$OUT/dex/classes.dex" "$OUT/module/dex/"
  (cd "$OUT/module" && rm -f ../base.zip && "${JBIN}jar" cMf ../base.zip manifest dex res assets resources.pb)
  "${JBIN}java" -jar "$BUNDLETOOL" build-bundle --modules="$OUT/base.zip" --output="out/thetongyeok-$VER-unsigned.aab" --overwrite
  "${JBIN}java" -jar "$BUNDLETOOL" validate --bundle="out/thetongyeok-$VER-unsigned.aab" | head -5
else
  echo "BUNDLETOOL 이 없어 AAB 는 건너뜁니다(APK 만 만듦)."
fi
ls -l out
