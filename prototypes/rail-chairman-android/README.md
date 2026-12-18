<!-- PROTOTYPE - NOT FOR PRODUCTION -->
# 철도 회장 — Android wrapper

**What it tests:** whether the one-shot `prototypes/rail-chairman` plays as an installed Android app.

**What it is:** a single-activity app whose full-screen WebView loads the game's shared copy
(`prototypes/rail-chairman/dist`, made by `one-shot-share.sh`) from the APK's assets under
`https://appassets.androidplatform.net/`, so storage, fonts and scripts behave as on the web.
Landscape, Android 7.0+ (API 24), no permissions.

**Install:** download `rail-chairman.apk` on the phone and open it (allow installs from that app when asked).

**Build:** `ANDROID_HOME=... KEYSTORE=... KS_PASS=... bash prototypes/rail-chairman-android/build.sh`.
The signing key is not in the repo; an update installs over the old app only when signed with the same key.

**Status:** in progress. **Findings:** the game loads from the app's asset origin with no errors and
all fonts in a desktop browser test of the same serving; not yet run on a phone.
