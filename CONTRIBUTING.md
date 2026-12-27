# Contributing to Blink the End

Thanks for checking out the open-source **Build-in-Public** repo for *Blink the End*!

## Quick Start

Requires **Node.js 18+** (no `npm install` needed — zero npm dependencies):

```bash
npm start   # http://127.0.0.1:5400/
npm test    # unit & static sanity tests
```

## Architecture & Hygiene Rules

1. **Zero-Build Modular Layout (`<= 650` lines per file):**
   - `public/styles.css` + `public/css/*.css`
   - `public/game-engine.js` + `public/engine/*.js`
   - `public/app.js` + `public/js/*.js`
   - Every modular CSS, Engine, and Client JS file **must stay `<= 650` lines**. Enforced automatically by rule #16 (`code-hygiene-modular-files`) in `lib/style-audit.js`.
2. **Android 9 / WebView 74 Safety (for handhelds like Retroid Pocket 2+):**
   - Never use `ctx.roundRect()` — use `drawRoundedRectPath()`.
   - Never use optional chaining (`?.`) or nullish coalescing (`??`) in client/engine JS.
   - Never write raw `inset: 0;` in CSS — use explicit `top: 0; right: 0; bottom: 0; left: 0;`.
3. **Zero Inline Styles / Accessible Markup:**
   - Every `<button>` must include an explicit `type="button"` (or `submit`).
   - Keep `public/index.html` free of inline `style=` attributes.
4. **No Secrets:**
   - Never commit `.cluster/`, `*.jks`, `*.keystore`, `*.pass`, `android/local.properties`, or generated `android/app/src/main/assets/www/`.

## Required Checks Before Opening a PR

```bash
npm test
node lib/style-audit.js      # expects 16/16 (100/100)
node lib/balance-model.js    # expects BALANCED
```

## Building the Android APK Locally

Requires **JDK 17+**, **Android SDK** (`ANDROID_HOME` or `~/Android/Sdk`), **Node.js 18+**, and **Python 3**:

```bash
./scripts/build-android.sh --debug    # outputs dist/BlinkTheEnd-v*-debug.apk
./scripts/build-android.sh --release  # unsigned unless PLAY_KEYSTORE_PATH/PASS are set
./scripts/build-android.sh --aab      # Google Play App Bundle
```

The script automatically copies `public/` into `android/app/src/main/assets/www/`, enables offline `static-boot.js`, runs the WebView 74+ CSS/JS compatibility pass, syntax-checks every `.js` file, and runs Gradle.
