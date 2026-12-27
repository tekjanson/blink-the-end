import UIKit
import WebKit

final class NativeBridges: NSObject, WKScriptMessageHandler {
    static let hapticsHandlerName = "pocketHaptics"
    static let adsHandlerName = "pocketAds"
    private static let adsEnabledKey = "blink_ads_enabled"

    weak var webView: WKWebView?
    private let lightImpact = UIImpactFeedbackGenerator(style: .light)
    private let mediumImpact = UIImpactFeedbackGenerator(style: .medium)
    private let heavyImpact = UIImpactFeedbackGenerator(style: .heavy)
    private let notifyGen = UINotificationFeedbackGenerator()

    static var isAdsEnabled: Bool {
        get { UserDefaults.standard.bool(forKey: adsEnabledKey) }
        set { UserDefaults.standard.set(newValue, forKey: adsEnabledKey) }
    }

    static func bootstrapUserScript(adsEnabled: Bool) -> WKUserScript {
        let adsLiteral = adsEnabled ? "true" : "false"
        let source = """
        (function () {
          window.__BLINK_STATIC_MODE__ = true;
          window.__BLINK_IOS_APP__ = true;
          window.__IOS_PAD_STATE__ = '{"connected":false,"timestamp":0,"events":0,"buttons":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"axes":[0,0,0,0]}';
          window.__IOS_ADS_ENABLED__ = \(adsLiteral);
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
        default:
            break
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
