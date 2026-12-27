#!/usr/bin/env bash
# build-blink-ios.sh — Stage & build Blink the End native iOS app (dual-home safe).
# Works both inside Pocket Cloud (apps/blink-breaker + ios/blink-the-end)
# and in standalone blink-the-end (public/ + ios/).
#
# Usage:
#   ./scripts/build-blink-ios.sh [--stage-only | --unsigned | --testflight]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

if [ -d "$REPO_ROOT/apps/blink-breaker" ] && [ -d "$REPO_ROOT/ios/blink-the-end" ]; then
  APP_DIR="$REPO_ROOT/apps/blink-breaker"
  PUBLIC_DIR="$APP_DIR/public"
  SHARED_UI="$REPO_ROOT/shared/ui-kit"
  IOS_DIR="$REPO_ROOT/ios/blink-the-end"
  OUT_DIR="$REPO_ROOT/.cache/ios-builds"
  STATIC_BOOT="${BLINK_STATIC_BOOT:-$REPO_ROOT/../blink-the-end/public/static-boot.js}"
else
  APP_DIR="$REPO_ROOT"
  PUBLIC_DIR="$REPO_ROOT/public"
  SHARED_UI="$REPO_ROOT/public/shared-ui"
  IOS_DIR="$REPO_ROOT/ios"
  OUT_DIR="$REPO_ROOT/dist"
  STATIC_BOOT="${BLINK_STATIC_BOOT:-$REPO_ROOT/public/static-boot.js}"
fi

MODE="unsigned"
while [ "$#" -gt 0 ]; do
  case "$1" in
    --stage-only) MODE="stage" ;;
    --unsigned) MODE="unsigned" ;;
    --testflight) MODE="testflight" ;;
    *) echo "Unknown flag: $1" >&2; exit 2 ;;
  esac
  shift
done

VER="$(node -e "console.log(require('$APP_DIR/package.json').version)")"
VER_CODE="$(node -e "const p='$VER'.split('.').map(Number); console.log(p[0]*10000 + p[1]*100 + p[2]);")"
echo "=== Blink the End iOS (v${VER}, build=${VER_CODE}, mode=${MODE}) ==="

WWW_DIR="$IOS_DIR/www"
rm -rf "$WWW_DIR"
mkdir -p "$WWW_DIR"
cp -a "$PUBLIC_DIR/." "$WWW_DIR/"

if [ -d "$SHARED_UI" ] && [ "$SHARED_UI" != "$WWW_DIR/shared-ui" ]; then
  mkdir -p "$WWW_DIR/shared-ui"
  cp -a "$SHARED_UI/." "$WWW_DIR/shared-ui/"
fi

if [ -f "$APP_DIR/THE-END-OF-US.md" ] && [ ! -f "$WWW_DIR/THE-END-OF-US.md" ]; then
  cp "$APP_DIR/THE-END-OF-US.md" "$WWW_DIR/THE-END-OF-US.md"
fi

if [ -f "$STATIC_BOOT" ]; then
  cp "$STATIC_BOOT" "$WWW_DIR/static-boot.js"
fi

if [ ! -f "$WWW_DIR/static-boot.js" ]; then
  echo "ERROR: static-boot.js not found (checked $STATIC_BOOT)" >&2
  exit 1
fi

# Ensure static mode + static-boot.js are wired into www/index.html (idempotent)
node -e '
  const fs = require("fs");
  const fp = process.argv[1];
  const ver = process.argv[2];
  let html = fs.readFileSync(fp, "utf8");
  if (!html.includes("window.__BLINK_STATIC_MODE__")) {
    if (html.includes("static-boot.js")) {
      html = html.replace(
        /(<script src="\.\/static-boot\.js[^"]*"><\/script>)/,
        `<script>window.__BLINK_STATIC_MODE__ = true;</script>\n  $1`
      );
    } else {
      html = html.replace(
        /<script src="\.\/game-content\.js/,
        `<script>window.__BLINK_STATIC_MODE__ = true;</script>\n  <script src="./static-boot.js?v=${ver}"></script>\n  <script src="./game-content.js`
      );
    }
    fs.writeFileSync(fp, html, "utf8");
  }
' "$WWW_DIR/index.html" "$VER"

# Sync MARKETING_VERSION and CURRENT_PROJECT_VERSION in project.yml
node -e '
  const fs = require("fs");
  const fp = process.argv[1];
  const ver = process.argv[2];
  const code = process.argv[3];
  let yml = fs.readFileSync(fp, "utf8");
  yml = yml.replace(/MARKETING_VERSION:\s*"[^"]*"/, `MARKETING_VERSION: "${ver}"`);
  yml = yml.replace(/CURRENT_PROJECT_VERSION:\s*"[^"]*"/, `CURRENT_PROJECT_VERSION: "${code}"`);
  fs.writeFileSync(fp, yml, "utf8");
' "$IOS_DIR/project.yml" "$VER" "$VER_CODE"

echo "[stage] Checking staged JS syntax..."
JS_COUNT=0
while IFS= read -r jsf; do
  node --check "$jsf"
  JS_COUNT=$((JS_COUNT + 1))
done < <(find "$WWW_DIR" -name '*.js' | sort)
echo "[stage] Staged $JS_COUNT JS files cleanly in $WWW_DIR"

if [ "$MODE" = "stage" ]; then
  echo "=== Stage-only complete ==="
  exit 0
fi

if [ "$(uname -s)" != "Darwin" ]; then
  echo "ERROR: Xcode build requires macOS (run on GitHub Actions macos-latest or use --stage-only)." >&2
  exit 1
fi

command -v xcodegen >/dev/null 2>&1 || { echo "ERROR: xcodegen is required (brew install xcodegen)" >&2; exit 1; }
command -v xcodebuild >/dev/null 2>&1 || { echo "ERROR: xcodebuild is required (install Xcode)" >&2; exit 1; }

mkdir -p "$OUT_DIR"
BUILD_DIR="$IOS_DIR/build"
rm -rf "$BUILD_DIR" "$IOS_DIR/BlinkTheEnd.xcodeproj"

echo "[xcodegen] Generating BlinkTheEnd.xcodeproj..."
(cd "$IOS_DIR" && xcodegen generate)

if [ "$MODE" = "unsigned" ]; then
  echo "[xcodebuild] Building unsigned Release app..."
  xcodebuild \
    -project "$IOS_DIR/BlinkTheEnd.xcodeproj" \
    -scheme BlinkTheEnd \
    -configuration Release \
    -destination 'generic/platform=iOS' \
    -derivedDataPath "$BUILD_DIR/DerivedData" \
    CODE_SIGNING_ALLOWED=NO \
    CODE_SIGNING_REQUIRED=NO \
    CODE_SIGN_IDENTITY="" \
    AD_HOC_CODE_SIGNING_ALLOWED=NO \
    build

  APP_PATH="$BUILD_DIR/DerivedData/Build/Products/Release-iphoneos/BlinkTheEnd.app"
  test -d "$APP_PATH"
  STAGE_DIR="$BUILD_DIR/ipa-stage"
  IPA_OUT="$OUT_DIR/BlinkTheEnd-v${VER}-unsigned.ipa"
  rm -rf "$STAGE_DIR" "$IPA_OUT"
  mkdir -p "$STAGE_DIR/Payload"
  cp -R "$APP_PATH" "$STAGE_DIR/Payload/"
  (cd "$STAGE_DIR" && zip -qry "$IPA_OUT" Payload)

  echo "[verify] Checking IPA contents..."
  for req in \
    "Payload/BlinkTheEnd.app/BlinkTheEnd" \
    "Payload/BlinkTheEnd.app/Info.plist" \
    "Payload/BlinkTheEnd.app/PrivacyInfo.xcprivacy" \
    "Payload/BlinkTheEnd.app/www/index.html" \
    "Payload/BlinkTheEnd.app/www/static-boot.js"; do
    unzip -l "$IPA_OUT" | grep -q "$req" || { echo "ERROR: Missing $req in IPA" >&2; exit 1; }
  done
  ls -lh "$IPA_OUT"
  echo "=== Unsigned IPA Ready: $IPA_OUT ==="
  exit 0
fi

# TestFlight signed archive + upload via App Store Connect API (.p8)
for var in APPLE_TEAM_ID ASC_KEY_ID ASC_ISSUER_ID ASC_KEY_PATH; do
  if [ -z "${!var:-}" ]; then
    echo "ERROR: Missing required env var $var for --testflight" >&2
    exit 1
  fi
done
test -f "$ASC_KEY_PATH" || { echo "ERROR: ASC_KEY_PATH does not exist: $ASC_KEY_PATH" >&2; exit 1; }

ARCHIVE_PATH="$BUILD_DIR/BlinkTheEnd.xcarchive"
EXPORT_DIR="$BUILD_DIR/export"
EXPORT_PLIST="$BUILD_DIR/ExportOptions.plist"
mkdir -p "$EXPORT_DIR"

cat > "$EXPORT_PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key>
  <string>app-store-connect</string>
  <key>destination</key>
  <string>upload</string>
  <key>signingStyle</key>
  <string>automatic</string>
  <key>teamID</key>
  <string>${APPLE_TEAM_ID}</string>
  <key>stripSwiftSymbols</key>
  <true/>
  <key>uploadSymbols</key>
  <false/>
</dict>
</plist>
PLIST

echo "[xcodebuild] Archiving signed Release app..."
xcodebuild \
  -project "$IOS_DIR/BlinkTheEnd.xcodeproj" \
  -scheme BlinkTheEnd \
  -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath "$ARCHIVE_PATH" \
  DEVELOPMENT_TEAM="$APPLE_TEAM_ID" \
  CODE_SIGN_STYLE=Automatic \
  -allowProvisioningUpdates \
  -authenticationKeyPath "$ASC_KEY_PATH" \
  -authenticationKeyID "$ASC_KEY_ID" \
  -authenticationKeyIssuerID "$ASC_ISSUER_ID" \
  archive

echo "[xcodebuild] Exporting & uploading to TestFlight..."
xcodebuild \
  -exportArchive \
  -archivePath "$ARCHIVE_PATH" \
  -exportPath "$EXPORT_DIR" \
  -exportOptionsPlist "$EXPORT_PLIST" \
  -allowProvisioningUpdates \
  -authenticationKeyPath "$ASC_KEY_PATH" \
  -authenticationKeyID "$ASC_KEY_ID" \
  -authenticationKeyIssuerID "$ASC_ISSUER_ID"

echo "=== TestFlight upload complete for v${VER} (build ${VER_CODE}) ==="
