import Foundation
import GameController
import WebKit

final class GamepadBridge {
    private weak var webView: WKWebView?
    private var prevButtons = [Int](repeating: 0, count: 16)
    private var lastPayload = ""
    private var eventCount = 0
    private var connectObserver: NSObjectProtocol?
    private var disconnectObserver: NSObjectProtocol?

    init(webView: WKWebView) {
        self.webView = webView
        attachObservers()
        for controller in GCController.controllers() {
            bind(controller: controller)
        }
    }

    deinit {
        if let obs = connectObserver {
            NotificationCenter.default.removeObserver(obs)
        }
        if let obs = disconnectObserver {
            NotificationCenter.default.removeObserver(obs)
        }
    }

    func pushCurrentState() {
        if let controller = activeController() {
            publish(controller: controller)
        } else {
            publishDisconnected()
        }
    }

    private func attachObservers() {
        let center = NotificationCenter.default
        connectObserver = center.addObserver(
            forName: .GCControllerDidConnect,
            object: nil,
            queue: .main
        ) { [weak self] note in
            guard let self = self, let controller = note.object as? GCController else { return }
            self.bind(controller: controller)
            self.publish(controller: controller)
        }

        disconnectObserver = center.addObserver(
            forName: .GCControllerDidDisconnect,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            guard let self = self else { return }
            if let remaining = self.activeController() {
                self.publish(controller: remaining)
            } else {
                self.prevButtons = [Int](repeating: 0, count: 16)
                self.publishDisconnected()
            }
        }
    }

    private func activeController() -> GCController? {
        return GCController.controllers().first { $0.extendedGamepad != nil }
    }

    private func bind(controller: GCController) {
        guard let pad = controller.extendedGamepad else { return }
        pad.valueChangedHandler = { [weak self, weak controller] _, _ in
            guard let self = self, let controller = controller else { return }
            self.publish(controller: controller)
        }
    }

    private func deadzone(_ value: Float) -> Float {
        if abs(value) < 0.08 { return 0.0 }
        return max(-1.0, min(1.0, value))
    }

    private func publish(controller: GCController) {
        guard let pad = controller.extendedGamepad else { return }
        let buttons: [Int] = [
            pad.buttonA.isPressed ? 1 : 0,
            pad.buttonB.isPressed ? 1 : 0,
            pad.buttonX.isPressed ? 1 : 0,
            pad.buttonY.isPressed ? 1 : 0,
            pad.leftShoulder.isPressed ? 1 : 0,
            pad.rightShoulder.isPressed ? 1 : 0,
            pad.leftTrigger.value > 0.35 ? 1 : 0,
            pad.rightTrigger.value > 0.35 ? 1 : 0,
            (pad.buttonOptions?.isPressed ?? false) ? 1 : 0,
            pad.buttonMenu.isPressed ? 1 : 0,
            (pad.leftThumbstickButton?.isPressed ?? false) ? 1 : 0,
            (pad.rightThumbstickButton?.isPressed ?? false) ? 1 : 0,
            pad.dpad.up.isPressed ? 1 : 0,
            pad.dpad.down.isPressed ? 1 : 0,
            pad.dpad.left.isPressed ? 1 : 0,
            pad.dpad.right.isPressed ? 1 : 0
        ]

        var hasNewEdge = false
        for i in 0..<16 {
            if buttons[i] == 1 && prevButtons[i] == 0 {
                hasNewEdge = true
            }
            prevButtons[i] = buttons[i]
        }

        // Invert Y axes because GCController uses +1 UP while Web Gamepad/engine uses -1 UP / +1 DOWN.
        let lx = deadzone(pad.leftThumbstick.xAxis.value)
        let ly = deadzone(-pad.leftThumbstick.yAxis.value)
        let rx = deadzone(pad.rightThumbstick.xAxis.value)
        let ry = deadzone(-pad.rightThumbstick.yAxis.value)
        if hasNewEdge || lx != 0 || ly != 0 || rx != 0 || ry != 0 {
            eventCount += 1
        }

        let btnStr = buttons.map(String.init).joined(separator: ",")
        let axisStr = String(format: "%.4f,%.4f,%.4f,%.4f", lx, ly, rx, ry)
        let ts = Int64(ProcessInfo.processInfo.systemUptime * 1000.0)
        let json = "{\"connected\":true,\"timestamp\":\(ts),\"events\":\(eventCount),\"buttons\":[\(btnStr)],\"axes\":[\(axisStr)]}"
        guard json != lastPayload else { return }
        lastPayload = json
        inject(json: json)
    }

    private func publishDisconnected() {
        let json = "{\"connected\":false,\"timestamp\":0,\"events\":\(eventCount),\"buttons\":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],\"axes\":[0,0,0,0]}"
        guard json != lastPayload else { return }
        lastPayload = json
        inject(json: json)
    }

    private func inject(json: String) {
        let escaped = json.replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "'", with: "\\'")
        let js = "window.__IOS_PAD_STATE__='\(escaped)';"
        if Thread.isMainThread {
            webView?.evaluateJavaScript(js, completionHandler: nil)
        } else {
            DispatchQueue.main.async { [weak self] in
                self?.webView?.evaluateJavaScript(js, completionHandler: nil)
            }
        }
    }
}
