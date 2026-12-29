#!/usr/bin/env bash
# PROTOTYPE - NOT FOR PRODUCTION
# Android Studio 없이 APK를 만든다. 우분투: apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java default-jdk-headless
# 결과: android/out/even-after.apk   서명 키: android/test.keystore (없으면 새로 만든다. 키가 바뀌면 덮어 설치가 안 된다)
set -euo pipefail
cd "$(dirname "$0")"; M=app/src/main; JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}; KS=test.keystore
T=$(mktemp -d); mkdir -p out "$T/web" "$T/gen" "$T/classes"
for f in index.html style.css config.js js vendor assets; do cp -R "../$f" "$T/web/"; done
# MUSIC_KBPS=48처럼 주면 앱에 넣는 음악만 Opus로 줄인다. 원본 mp3는 그대로다 (ffmpeg 필요)
if [ -n "${MUSIC_KBPS:-}" ]; then
  for f in "$T"/web/assets/music/*.mp3; do echo "$f"; done | xargs -P 4 -I{} sh -c 'ffmpeg -v error -nostdin -i "$1" -map 0:a -map_metadata -1 -c:a libopus -b:a "$2k" -vbr on "${1%.mp3}.webm" && rm "$1"' _ {} "$MUSIC_KBPS"
  sed -i 's#${M.name}.mp3#${M.name}.webm#' "$T/web/js/music.js"; grep -q 'M.name}.webm' "$T/web/js/music.js"
fi
sed 's#<manifest #<manifest package="app.bitdol.card" #' $M/AndroidManifest.xml > "$T/AndroidManifest.xml"
aapt package -f -m -J "$T/gen" -M "$T/AndroidManifest.xml" -S $M/res -A "$T/web" -I "$JAR" --min-sdk-version 26 --target-sdk-version 34 --version-code "${VERSION_CODE:-2}" --version-name "${VERSION_NAME:-1.1}" -F "$T/raw.apk"
find "$PWD/$M/java" "$T/gen" -name '*.java' > "$T/list"
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR" -d "$T/classes" "@$T/list"
dalvik-exchange --dex --min-sdk-version=26 --output="$T/classes.dex" "$T/classes"
(cd "$T" && aapt add raw.apk classes.dex)
zipalign -f 4 "$T/raw.apk" "$T/aligned.apk"
[ -f $KS ] || keytool -genkeypair -keystore $KS -storepass bitdol-test -keypass bitdol-test -alias bitdol -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Bitdol Test"
apksigner sign --v4-signing-enabled false --ks $KS --ks-pass pass:bitdol-test --out out/even-after.apk "$T/aligned.apk"
apksigner verify --min-sdk-version 26 -v out/even-after.apk
ls -la out
