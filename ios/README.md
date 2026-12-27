# Blink the End — Native iOS App

Universal Swift `WKWebView` wrapper (`com.swiftirons.blinktheend`, iOS 16+) matching the Android architecture (`OfflineSchemeHandler` with HTTP `206` byte-range streaming for offline MP4/MP3 cutscenes, native `GCController` gamepad bridge, `Core`/UIKit haptics, and toggleable default-OFF ad hook).

## Build Unsigned `.ipa` (CI — No Mac Needed)
Every push to `main` builds `BlinkTheEnd-v<VER>-unsigned.ipa` on GitHub Actions `macos-latest`:
1. Download the `blink-the-end-ios-unsigned-ipa` artifact (or from the latest GitHub Release).
2. Install onto a personal iPhone/iPad via **SideStore** (auto-refreshes over Wi-Fi), **AltStore**, or **Sideloadly**.

## Build Locally on macOS
Requires Xcode 15/16+, [XcodeGen](https://github.com/yonaskolb/XcodeGen), Node.js 18+, and Python 3:
```bash
./scripts/build-ios.sh --unsigned
```

## Automated TestFlight Uploads (Zero-Certificate CI)
Add these 4 repository secrets in **GitHub → Settings → Secrets and variables → Actions** on `tekjanson/blink-the-end`:
- `APPLE_TEAM_ID` — 10-character Apple Developer Team ID
- `ASC_KEY_ID` — App Store Connect API Key ID (from **Users and Access → Integrations → App Store Connect API**)
- `ASC_ISSUER_ID` — App Store Connect API Issuer ID
- `ASC_KEY_P8_BASE64` — base64-encoded contents of `AuthKey_<KEY_ID>.p8` (`base64 -w0 AuthKey_<KEY_ID>.p8`)

Once set, the `ios-testflight` GitHub Actions job automatically archives, signs (`-allowProvisioningUpdates`), and uploads builds straight to TestFlight on every push to `main` or manual workflow run.

> **Security:** Never store an Apple ID password in git, scripts, or CI secrets. Apple enforces 2FA and requires an App Store Connect API `.p8` key for headless CI uploads.
