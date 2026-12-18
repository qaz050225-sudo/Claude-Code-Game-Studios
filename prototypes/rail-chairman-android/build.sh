#!/usr/bin/env bash
# PROTOTYPE - NOT FOR PRODUCTION
# Builds rail-chairman.apk: the shared copy of the game (prototypes/rail-chairman/dist) in a WebView app.
# Needs: ANDROID_HOME with platforms;android-35 and build-tools;35.0.0, a JDK, and KEYSTORE (a signing key).
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); root=$(cd "$here/../.." && pwd)
BT=$ANDROID_HOME/build-tools/35.0.0; JAR=$ANDROID_HOME/platforms/android-35/android.jar
: "${KEYSTORE:?set KEYSTORE to a keystore file}"; : "${KS_PASS:?set KS_PASS}"
bash "$root/.claude/scripts/one-shot-share.sh" prototypes/rail-chairman
B=$(mktemp -d); mkdir -p "$B/assets" "$B/classes" "$B/dex"
cp -r "$root/prototypes/rail-chairman/dist" "$B/assets/www"
"$BT/aapt2" compile --dir "$here/res" -o "$B/res.zip"
"$BT/aapt2" link -o "$B/base.apk" -I "$JAR" --manifest "$here/AndroidManifest.xml" -A "$B/assets" "$B/res.zip" --java "$B/gen"
javac -source 11 -target 11 -nowarn -cp "$JAR" -d "$B/classes" "$here"/src/com/railchairman/game/*.java "$B/gen/com/railchairman/game/R.java"
"$BT/d8" --lib "$JAR" --min-api 24 --output "$B/dex" $(find "$B/classes" -name '*.class')
cp "$B/base.apk" "$B/unsigned.apk"; (cd "$B/dex" && zip -q "$B/unsigned.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$B/unsigned.apk" "$B/aligned.apk"
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass "pass:$KS_PASS" --out "$here/rail-chairman.apk" "$B/aligned.apk"
echo "built $here/rail-chairman.apk"
