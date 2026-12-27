#!/usr/bin/env bash
# build-android.sh — Self-contained Android APK/AAB builder for Blink the End.
# Copies web assets from public/, applies the WebView 74+ compatibility pass,
# validates all JS syntax, and runs Gradle to emit APK/AAB artifacts into dist/.
#
# Usage:
#   ./scripts/build-android.sh [--debug | --release | --aab] [--ads-on]

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PUB_DIR="$REPO_ROOT/public"
ANDROID_DIR="$REPO_ROOT/android"
WWW_DIR="$ANDROID_DIR/app/src/main/assets/www"
DIST_DIR="$REPO_ROOT/dist"

MODE="debug"
ADS_DEFAULT="false"
for arg in "$@"; do
  case "$arg" in
    --debug) MODE="debug" ;;
    --release) MODE="release" ;;
    --aab) MODE="aab" ;;
    --ads-on) ADS_DEFAULT="true" ;;
    -h|--help)
      echo "Usage: ./scripts/build-android.sh [--debug | --release | --aab] [--ads-on]"
      exit 0
      ;;
    *) echo "Unknown flag: $arg" >&2; exit 2 ;;
  esac
done

# Auto-detect Android SDK when not explicitly exported
if [ -z "${ANDROID_HOME:-}" ]; then
  if [ -n "${ANDROID_SDK_ROOT:-}" ] && [ -d "$ANDROID_SDK_ROOT" ]; then
    export ANDROID_HOME="$ANDROID_SDK_ROOT"
  elif [ -d "$HOME/Android/Sdk" ]; then
    export ANDROID_HOME="$HOME/Android/Sdk"
  elif [ -d "/usr/local/lib/android/sdk" ]; then
    export ANDROID_HOME="/usr/local/lib/android/sdk"
  fi
fi
if [ -n "${ANDROID_HOME:-}" ]; then
  export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$ANDROID_HOME}"
fi

# Auto-select JDK 17 or 21 for Gradle 8.13 when system default is newer (e.g. JDK 25)
if [ -z "${JAVA_HOME:-}" ] || [ ! -x "${JAVA_HOME}/bin/java" ]; then
  for jdk in "$HOME"/.local/jdk/jdk-21* "$HOME"/.local/jdk/jdk-17* /usr/lib/jvm/java-21* /usr/lib/jvm/java-17*; do
    if [ -x "$jdk/bin/java" ]; then export JAVA_HOME="$jdk"; break; fi
  done
fi
[ -n "${JAVA_HOME:-}" ] && export PATH="$JAVA_HOME/bin:$PATH"

VER="$(node -e "console.log(require('$REPO_ROOT/package.json').version)")"
VER_CODE="$(node -e "const p='$VER'.split('.').map(Number); console.log(p[0]*10000 + p[1]*100 + p[2]);")"
echo "=== Blink the End Android Build (v${VER}, code=${VER_CODE}, mode=${MODE}, adsDefault=${ADS_DEFAULT}) ==="

# 1. Stage web assets into Android assets/www/
echo "[1/3] Staging public/ assets into android/app/src/main/assets/www/..."
rm -rf "$WWW_DIR" "$DIST_DIR"
mkdir -p "$WWW_DIR" "$DIST_DIR"
cp -a "$PUB_DIR/." "$WWW_DIR/"
rm -f "$WWW_DIR/.nojekyll"

# Ensure offline static adapter boots unconditionally inside WebView
node -e '
  const fs = require("fs");
  const fp = process.argv[1];
  let html = fs.readFileSync(fp, "utf8");
  if (!html.includes("window.__BLINK_STATIC_MODE__")) {
    if (html.includes("static-boot.js")) {
      html = html.replace(
        /<script src="\.\/static-boot\.js[^"]*"><\/script>/,
        `<script>window.__BLINK_STATIC_MODE__ = true;</script>\n  <script src="./static-boot.js"></script>`
      );
    } else {
      html = html.replace(
        /<script src="\.\/game-content\.js/,
        `<script>window.__BLINK_STATIC_MODE__ = true;</script>\n  <script src="./static-boot.js"></script>\n  <script src="./game-content.js`
      );
    }
    fs.writeFileSync(fp, html, "utf8");
  }
' "$WWW_DIR/index.html"

# 2. WebView 74+ Compatibility Pass (Android 9 handhelds & older phones)
echo "[2/3] Running WebView 74+ CSS/JS compatibility pass..."
python3 - "$WWW_DIR" <<'PY'
import re, sys
from pathlib import Path

root = Path(sys.argv[1])
css_patched = 0
for css in root.rglob("*.css"):
    txt = css.read_text(encoding="utf-8")
    orig = txt
    txt = re.sub(r"\binset\s*:\s*0\s*;", "top: 0; right: 0; bottom: 0; left: 0;", txt)
    txt = re.sub(r":focus-visible\b", ":focus", txt)
    out_lines = []
    for line in txt.splitlines():
        if (":" in line and ("clamp(" in line or "max(" in line or "min(" in line)
                and not line.lstrip().startswith("/*") and not line.lstrip().startswith("@media")
                and "url(" not in line):
            fb = re.sub(r"clamp\(\s*([^,]+?)\s*,\s*([^,]+?)\s*,\s*([^)]+?)\s*\)", r"\2", line)
            fb = re.sub(r"max\(\s*([^,]+?)\s*,\s*env\([^)]+\)\s*\)", r"\1", fb)
            fb = re.sub(r"max\(\s*([^,]+?)\s*,\s*calc\(env\([^)]+\)\s*\+\s*([^)]+)\)\s*\)", r"\1", fb)
            fb = re.sub(r"min\(\s*([^,]+?)\s*,\s*([^)]+?)\s*\)", r"\1", fb)
            if fb != line and not any(fn in fb for fn in ("clamp(", "max(", "min(", "env(")):
                out_lines.append(fb)
        out_lines.append(line)
    txt = "\n".join(out_lines) + ("\n" if orig.endswith("\n") else "")
    if txt != orig:
        css.write_text(txt, encoding="utf-8")
        css_patched += 1

bad_css = [str(p) for p in root.rglob("*.css") if re.search(r"\binset\s*:\s*0\s*;", p.read_text(encoding="utf-8"))]
bad_js = [str(p) for p in root.rglob("*.js") if ".roundRect(" in p.read_text(encoding="utf-8")]
print(f"[compat] Patched {css_patched} CSS file(s); raw inset:0={len(bad_css)}, .roundRect(={len(bad_js)}")
if bad_css or bad_js:
    sys.exit(f"FAIL compat gate: bad_css={bad_css}, bad_js={bad_js}")
PY

while IFS= read -r jsf; do
  node --check "$jsf"
done < <(find "$WWW_DIR" -name '*.js' | sort)

# 3. Build via Gradle
case "$MODE" in
  debug)
    GRADLE_TASK="assembleDebug"
    OUT_SRC="$ANDROID_DIR/app/build/outputs/apk/debug/app-debug.apk"
    OUT_DST="$DIST_DIR/BlinkTheEnd-v${VER}-debug.apk"
    ;;
  release)
    GRADLE_TASK="assembleRelease"
    OUT_SRC="$ANDROID_DIR/app/build/outputs/apk/release/app-release.apk"
    [ -f "$OUT_SRC" ] || OUT_SRC="$ANDROID_DIR/app/build/outputs/apk/release/app-release-unsigned.apk"
    OUT_DST="$DIST_DIR/BlinkTheEnd-v${VER}-release.apk"
    ;;
  aab)
    GRADLE_TASK="bundleRelease"
    OUT_SRC="$ANDROID_DIR/app/build/outputs/bundle/release/app-release.aab"
    OUT_DST="$DIST_DIR/BlinkTheEnd-v${VER}-release.aab"
    ;;
esac

echo "[3/3] Running Gradle task :app:${GRADLE_TASK}..."
chmod +x "$ANDROID_DIR/gradlew"
(
  cd "$ANDROID_DIR"
  ./gradlew --no-daemon "$GRADLE_TASK" \
    "-PappVersionName=${VER}" \
    "-PappVersionCode=${VER_CODE}" \
    "-PadsEnabledDefault=${ADS_DEFAULT}"
)

cp "$OUT_SRC" "$OUT_DST"
ls -lh "$OUT_DST"
echo "=== Android artifact ready: $OUT_DST ==="
