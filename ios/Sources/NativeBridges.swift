import AuthenticationServices
import UIKit
import WebKit

final class NativeBridges: NSObject, WKScriptMessageHandler, ASWebAuthenticationPresentationContextProviding {
    static let hapticsHandlerName = "pocketHaptics"
    static let adsHandlerName = "pocketAds"
    static let waymarkHandlerName = "pocketWaymark"

    private static let adsEnabledKey = "blink_ads_enabled"
    private static let waymarkBlobKey = "blink_waymark_blob"
    private static let waymarkLoginURL = "https://swiftirons.com/waymark/auth/login?app=blink"
    private static let waymarkRefreshURL = "https://swiftirons.com/waymark/auth/mobile-refresh"
    private static let callbackScheme = "blinktheend"

    weak var webView: WKWebView?
    private let lightImpact = UIImpactFeedbackGenerator(style: .light)
    private let mediumImpact = UIImpactFeedbackGenerator(style: .medium)
    private let heavyImpact = UIImpactFeedbackGenerator(style: .heavy)
    private let notifyGen = UINotificationFeedbackGenerator()
    private var authSession: ASWebAuthenticationSession?

    static var isAdsEnabled: Bool {
        get { UserDefaults.standard.bool(forKey: adsEnabledKey) }
        set { UserDefaults.standard.set(newValue, forKey: adsEnabledKey) }
    }

    static var waymarkBlob: String {
        get { UserDefaults.standard.string(forKey: waymarkBlobKey) ?? "" }
        set {
            if newValue.isEmpty {
                UserDefaults.standard.removeObject(forKey: waymarkBlobKey)
            } else {
                UserDefaults.standard.set(newValue, forKey: waymarkBlobKey)
            }
        }
    }

    private static func jsStringLiteral(_ value: String) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: [value]),
              let arrStr = String(data: data, encoding: .utf8),
              arrStr.count >= 2 else {
            return "\"\""
        }
        return String(arrStr.dropFirst().dropLast())
    }

    static func bootstrapUserScript(adsEnabled: Bool, waymarkBlob: String) -> WKUserScript {
        let adsLiteral = adsEnabled ? "true" : "false"
        let blobLiteral = jsStringLiteral(waymarkBlob)
        let source = """
        (function () {
          window.__BLINK_STATIC_MODE__ = true;
          window.__BLINK_IOS_APP__ = true;
          window.__IOS_PAD_STATE__ = '{"connected":false,"timestamp":0,"events":0,"buttons":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"axes":[0,0,0,0]}';
          window.__IOS_ADS_ENABLED__ = \(adsLiteral);
          window.__IOS_WAYMARK_BLOB__ = \(blobLiteral);
          var waymarkReqSeq = 0;
          window.__IOS_WAYMARK_REFRESH_CBS__ = {};
          window.__POCKET_WAYMARK_REFRESH_RESULT__ = function (id, res) {
            var cb = window.__IOS_WAYMARK_REFRESH_CBS__[id];
            if (cb) {
              delete window.__IOS_WAYMARK_REFRESH_CBS__[id];
              cb(res);
            }
          };
          window.PocketPad = {
            getStateJson: function () { return window.__IOS_PAD_STATE__; }
          };
          function post(name, payload) {
            try {
              if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers[name]) {
                window.webkit.messageHandlers[name].postMessage(payload);
              }
            } catch (e) {}
          }
          window.PocketWaymark = {
            startLogin: function () { post('pocketWaymark', { action: 'startLogin' }); },
            getBlob: function () { return String(window.__IOS_WAYMARK_BLOB__ || ''); },
            setBlob: function (blob) {
              var next = String(blob || '');
              window.__IOS_WAYMARK_BLOB__ = next;
              post('pocketWaymark', { action: 'setBlob', blob: next });
            },
            clearBlob: function () {
              window.__IOS_WAYMARK_BLOB__ = '';
              post('pocketWaymark', { action: 'clearBlob' });
            },
            refreshBlob: function (blob) {
              var target = (typeof blob === 'string' && blob) ? blob : String(window.__IOS_WAYMARK_BLOB__ || '');
              return new Promise(function (resolve) {
                if (!target) {
                  resolve({ ok: false, status: 401, error: 'Missing mobile session' });
                  return;
                }
                waymarkReqSeq += 1;
                var reqId = 'wm_' + String(waymarkReqSeq);
                window.__IOS_WAYMARK_REFRESH_CBS__[reqId] = resolve;
                post('pocketWaymark', { action: 'refreshBlob', reqId: reqId, blob: target });
              });
            }
          };
          window.PocketAds = {
            isEnabled: function () { return Boolean(window.__IOS_ADS_ENABLED__); },
            setEnabled: function (enable) {
              var next = Boolean(enable);
              window.__IOS_ADS_ENABLED__ = next;
              post('pocketAds', { action: 'setEnabled', enabled: next });
            },
            showBanner: function () { post('pocketAds', { action: 'showBanner' }); },
            hideBanner: function () { post('pocketAds', { action: 'hideBanner' }); },
            showInterstitial: function () { post('pocketAds', { action: 'showInterstitial' }); },
            showRewarded: function () { post('pocketAds', { action: 'showRewarded' }); }
          };
          window.PocketHaptics = {
            impact: function (style) { post('pocketHaptics', { kind: 'impact', style: style || 'light' }); },
            notify: function (type) { post('pocketHaptics', { kind: 'notify', style: type || 'success' }); }
          };
        })();
        """
        return WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        switch message.name {
        case Self.hapticsHandlerName:
            handleHaptics(body)
        case Self.adsHandlerName:
            handleAds(body)
        case Self.waymarkHandlerName:
            handleWaymark(body)
        default:
            break
        }
    }

    @discardableResult
    func handleWaymarkCallbackURL(_ url: URL) -> Bool {
        guard url.scheme?.lowercased() == Self.callbackScheme else { return false }
        let host = url.host?.lowercased() ?? ""
        if host == "auth_success" {
            let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
            let blob = items.first(where: { $0.name == "blob" })?.value ?? ""
            if !blob.isEmpty {
                Self.waymarkBlob = blob
                let lit = Self.jsStringLiteral(blob)
                let js = "window.__IOS_WAYMARK_BLOB__=\(lit);if(typeof window.__POCKET_WAYMARK_BLOB__==='function'){window.__POCKET_WAYMARK_BLOB__(\(lit));}"
                DispatchQueue.main.async { [weak self] in
                    self?.webView?.evaluateJavaScript(js, completionHandler: nil)
                }
            } else {
                emitWaymarkError("Google Waymark sign-in returned an empty session.")
            }
            return true
        }
        if host == "auth_error" {
            emitWaymarkError("Google Waymark sign-in failed or was cancelled.")
            return true
        }
        return false
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        if let win = webView?.window {
            return win
        }
        for scene in UIApplication.shared.connectedScenes {
            if let windowScene = scene as? UIWindowScene {
                if let active = windowScene.windows.first(where: { $0.isKeyWindow }) {
                    return active
                }
                if let first = windowScene.windows.first {
                    return first
                }
            }
        }
        return ASPresentationAnchor()
    }

    private func handleWaymark(_ body: [String: Any]) {
        let action = (body["action"] as? String) ?? ""
        switch action {
        case "startLogin":
            DispatchQueue.main.async { [weak self] in
                self?.startWaymarkLogin()
            }
        case "setBlob":
            Self.waymarkBlob = (body["blob"] as? String) ?? ""
        case "clearBlob":
            Self.waymarkBlob = ""
        case "refreshBlob":
            let reqId = (body["reqId"] as? String) ?? ""
            let blob = (body["blob"] as? String) ?? ""
            if !reqId.isEmpty {
                refreshWaymarkBlob(reqId: reqId, blob: blob)
            }
        default:
            break
        }
    }

    private func startWaymarkLogin() {
        authSession?.cancel()
        authSession = nil
        guard let loginURL = URL(string: Self.waymarkLoginURL) else {
            emitWaymarkError("Invalid Waymark sign-in URL.")
            return
        }
        let session = ASWebAuthenticationSession(
            url: loginURL,
            callbackURLScheme: Self.callbackScheme
        ) { [weak self] callbackURL, error in
            DispatchQueue.main.async {
                guard let self = self else { return }
                self.authSession = nil
                if let url = callbackURL {
                    _ = self.handleWaymarkCallbackURL(url)
                    return
                }
                if let authErr = error as? ASWebAuthenticationSessionError,
                   authErr.code == .canceledLogin {
                    self.emitWaymarkError("Google Waymark sign-in was cancelled.")
                } else {
                    let msg = error?.localizedDescription ?? "Google Waymark sign-in failed."
                    self.emitWaymarkError(msg)
                }
            }
        }
        session.presentationContextProvider = self
        session.prefersEphemeralWebBrowserSession = false
        self.authSession = session
        if !session.start() {
            self.authSession = nil
            emitWaymarkError("Could not open Google Waymark sign-in sheet.")
        }
    }

    private func refreshWaymarkBlob(reqId: String, blob: String) {
        guard let url = URL(string: Self.waymarkRefreshURL) else {
            emitWaymarkRefreshResult(reqId: reqId, payload: ["ok": false, "status": 0, "error": "Invalid refresh URL"])
            return
        }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONSerialization.data(withJSONObject: ["blob": blob])

        URLSession.shared.dataTask(with: request) { [weak self] data, response, error in
            guard let self = self else { return }
            let statusCode = (response as? HTTPURLResponse)?.statusCode ?? 0
            if let error = error {
                self.emitWaymarkRefreshResult(
                    reqId: reqId,
                    payload: ["ok": false, "status": statusCode, "error": error.localizedDescription]
                )
                return
            }
            let jsonObj = (data.flatMap { try? JSONSerialization.jsonObject(with: $0) }) as? [String: Any] ?? [:]
            if statusCode == 200, let token = jsonObj["access_token"] as? String, !token.isEmpty {
                let nextBlob = (jsonObj["blob"] as? String) ?? blob
                if !nextBlob.isEmpty {
                    Self.waymarkBlob = nextBlob
                }
                let expiresIn = (jsonObj["expires_in"] as? NSNumber)?.intValue ?? 3600
                self.emitWaymarkRefreshResult(
                    reqId: reqId,
                    payload: [
                        "ok": true,
                        "status": 200,
                        "access_token": token,
                        "expires_in": expiresIn,
                        "blob": nextBlob
                    ]
                )
                return
            }
            if statusCode == 401 {
                Self.waymarkBlob = ""
            }
            let errMsg = (jsonObj["error"] as? String) ?? "Waymark session refresh failed (\(statusCode))."
            self.emitWaymarkRefreshResult(
                reqId: reqId,
                payload: ["ok": false, "status": statusCode, "error": errMsg]
            )
        }.resume()
    }

    private func emitWaymarkRefreshResult(reqId: String, payload: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let jsonStr = String(data: data, encoding: .utf8) else {
            return
        }
        let idLit = Self.jsStringLiteral(reqId)
        let js = "if(typeof window.__POCKET_WAYMARK_REFRESH_RESULT__==='function'){window.__POCKET_WAYMARK_REFRESH_RESULT__(\(idLit),\(jsonStr));}"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    private func emitWaymarkError(_ message: String) {
        let lit = Self.jsStringLiteral(message)
        let js = "if(typeof window.__POCKET_WAYMARK_ERROR__==='function'){window.__POCKET_WAYMARK_ERROR__(\(lit));}"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    private func handleHaptics(_ body: [String: Any]) {
        let kind = (body["kind"] as? String) ?? "impact"
        let style = (body["style"] as? String) ?? "light"
        if kind == "notify" {
            switch style {
            case "warning": notifyGen.notificationOccurred(.warning)
            case "error": notifyGen.notificationOccurred(.error)
            default: notifyGen.notificationOccurred(.success)
            }
            return
        }
        switch style {
        case "heavy": heavyImpact.impactOccurred()
        case "medium": mediumImpact.impactOccurred()
        default: lightImpact.impactOccurred()
        }
    }

    private func handleAds(_ body: [String: Any]) {
        let action = (body["action"] as? String) ?? ""
        switch action {
        case "setEnabled":
            Self.isAdsEnabled = (body["enabled"] as? Bool) ?? false
        case "showRewarded":
            // Native iOS AdMob SDK is intentionally not bundled yet; fail closed cleanly.
            let js = "if(typeof window.__POCKET_AD_REWARD__==='function'){window.__POCKET_AD_REWARD__(false);}"
            webView?.evaluateJavaScript(js, completionHandler: nil)
        default:
            break
        }
    }
}
