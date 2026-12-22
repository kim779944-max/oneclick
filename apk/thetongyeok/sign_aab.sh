#!/bin/bash
# 구글 플레이 업로드 키로 AAB 서명 — 사장님 PC 에서만 실행(키 파일은 절대 저장소·메신저에 올리지 마세요).
#   처음 한 번만: keytool -genkeypair -v -keystore ~/thetongyeok-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
#   서명:        bash apk/thetongyeok/sign_aab.sh apk/thetongyeok/out/thetongyeok-1.0-unsigned.aab
# 비밀번호는 실행할 때 직접 입력합니다(이 파일에 적지 않음).
set -e
IN="$1"; KS="${UPLOAD_KEYSTORE:-$HOME/thetongyeok-upload.jks}"; ALIAS="${UPLOAD_ALIAS:-upload}"
[ -f "$IN" ] || { echo "AAB 파일을 지정해 주세요"; exit 1; }
[ -f "$KS" ] || { echo "업로드 키가 없습니다: $KS (위 keytool 줄로 먼저 만드세요)"; exit 1; }
OUTF="${IN%-unsigned.aab}-signed.aab"
cp "$IN" "$OUTF"
jarsigner -sigalg SHA256withRSA -digestalg SHA-256 -keystore "$KS" "$OUTF" "$ALIAS"
jarsigner -verify "$OUTF" | tail -1
echo "→ $OUTF 를 플레이 콘솔에 올리면 됩니다."
