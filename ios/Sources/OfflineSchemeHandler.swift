import Foundation
import WebKit

final class OfflineSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "blinktheend"
    static let host = "blinktheend.app"

    private let wwwRootURL: URL?
    private let lock = NSLock()
    private var activeTasks = Set<ObjectIdentifier>()

    override init() {
        self.wwwRootURL = Bundle.main.url(forResource: "www", withExtension: nil)?.standardizedFileURL
        super.init()
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        let taskId = ObjectIdentifier(urlSchemeTask)
        lock.lock()
        activeTasks.insert(taskId)
        lock.unlock()

        guard let requestURL = urlSchemeTask.request.url else {
            finishWithError(urlSchemeTask, statusCode: 400, message: "Missing URL")
            return
        }

        if urlSchemeTask.request.httpMethod?.uppercased() == "OPTIONS" {
            sendResponse(
                urlSchemeTask,
                url: requestURL,
                statusCode: 204,
                headers: ["Access-Control-Allow-Origin": "*"],
                body: Data()
            )
            return
        }

        guard let root = wwwRootURL else {
            finishWithError(urlSchemeTask, statusCode: 500, message: "Missing bundled www directory")
            return
        }

        var relPath = requestURL.path
        if relPath.isEmpty || relPath == "/" {
            relPath = "index.html"
        } else if relPath.hasPrefix("/") {
            relPath.removeFirst()
        }

        if relPath.contains("..") {
            finishWithError(urlSchemeTask, statusCode: 403, message: "Forbidden")
            return
        }

        let fileURL = root.appendingPathComponent(relPath).standardizedFileURL
        let rootPrefix = root.path.hasSuffix("/") ? root.path : root.path + "/"
        guard fileURL.path.hasPrefix(rootPrefix) || fileURL.path == root.path else {
            finishWithError(urlSchemeTask, statusCode: 403, message: "Forbidden")
            return
        }

        var isDir: ObjCBool = false
        guard FileManager.default.fileExists(atPath: fileURL.path, isDirectory: &isDir), !isDir.boolValue else {
            finishWithError(urlSchemeTask, statusCode: 404, message: "Not Found")
            return
        }

        do {
            let mime = mimeType(for: fileURL.pathExtension)
            let rangeHeader = urlSchemeTask.request.value(forHTTPHeaderField: "Range")
            if let rangeHeader = rangeHeader,
               rangeHeader.lowercased().hasPrefix("bytes="),
               (mime.hasPrefix("video/") || mime.hasPrefix("audio/")) {
                let attrs = try FileManager.default.attributesOfItem(atPath: fileURL.path)
                let totalSize = (attrs[.size] as? NSNumber)?.intValue ?? 0
                if let byteRange = parseByteRange(header: rangeHeader, totalSize: totalSize) {
                    let fh = try FileHandle(forReadingFrom: fileURL)
                    defer { try? fh.close() }
                    try fh.seek(toOffset: UInt64(byteRange.lowerBound))
                    let length = byteRange.upperBound - byteRange.lowerBound + 1
                    let chunk = try fh.read(upToCount: length) ?? Data()
                    let headers: [String: String] = [
                        "Content-Type": mime,
                        "Accept-Ranges": "bytes",
                        "Content-Range": "bytes \(byteRange.lowerBound)-\(byteRange.upperBound)/\(totalSize)",
                        "Content-Length": "\(chunk.count)",
                        "Access-Control-Allow-Origin": "*"
                    ]
                    sendResponse(urlSchemeTask, url: requestURL, statusCode: 206, headers: headers, body: chunk)
                    return
                }
            }

            let data = try Data(contentsOf: fileURL, options: [.mappedIfSafe])
            var headers: [String: String] = [
                "Content-Type": mime,
                "Content-Length": "\(data.count)",
                "Accept-Ranges": "bytes",
                "Access-Control-Allow-Origin": "*"
            ]
            if isTextMime(mime) {
                headers["Content-Type"] = "\(mime); charset=utf-8"
            }
            sendResponse(urlSchemeTask, url: requestURL, statusCode: 200, headers: headers, body: data)
        } catch {
            finishWithError(urlSchemeTask, statusCode: 500, message: "Read failed")
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        let taskId = ObjectIdentifier(urlSchemeTask)
        lock.lock()
        activeTasks.remove(taskId)
        lock.unlock()
    }

    private func claimTask(_ task: WKURLSchemeTask) -> Bool {
        let taskId = ObjectIdentifier(task)
        lock.lock()
        defer { lock.unlock() }
        return activeTasks.remove(taskId) != nil
    }

    private func sendResponse(
        _ task: WKURLSchemeTask,
        url: URL,
        statusCode: Int,
        headers: [String: String],
        body: Data
    ) {
        guard claimTask(task) else { return }
        guard let response = HTTPURLResponse(
            url: url,
            statusCode: statusCode,
            httpVersion: "HTTP/1.1",
            headerFields: headers
        ) else {
            return
        }
        task.didReceive(response)
        if !body.isEmpty {
            task.didReceive(body)
        }
        task.didFinish()
    }

    private func finishWithError(_ task: WKURLSchemeTask, statusCode: Int, message: String) {
        guard let url = task.request.url else {
            _ = claimTask(task)
            return
        }
        let body = Data(message.utf8)
        let headers = [
            "Content-Type": "text/plain; charset=utf-8",
            "Content-Length": "\(body.count)",
            "Access-Control-Allow-Origin": "*"
        ]
        sendResponse(task, url: url, statusCode: statusCode, headers: headers, body: body)
    }

    private func parseByteRange(header: String, totalSize: Int) -> ClosedRange<Int>? {
        guard totalSize > 0 else { return nil }
        let spec = String(header.dropFirst(6)).split(separator: ",").first.map { $0.trimmingCharacters(in: .whitespaces) } ?? ""
        let parts = spec.split(separator: "-", omittingEmptySubsequences: false)
        guard parts.count == 2 else { return nil }
        let startStr = String(parts[0])
        let endStr = String(parts[1])

        let start: Int
        let end: Int
        if startStr.isEmpty {
            guard let suffix = Int(endStr), suffix > 0 else { return nil }
            start = max(0, totalSize - suffix)
            end = totalSize - 1
        } else {
            guard let parsedStart = Int(startStr), parsedStart >= 0, parsedStart < totalSize else { return nil }
            start = parsedStart
            if endStr.isEmpty {
                end = totalSize - 1
            } else if let parsedEnd = Int(endStr) {
                end = min(totalSize - 1, max(start, parsedEnd))
            } else {
                return nil
            }
        }
        guard start <= end else { return nil }
        return start...end
    }

    private func isTextMime(_ mime: String) -> Bool {
        return mime.hasPrefix("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("manifest")
    }

    private func mimeType(for ext: String) -> String {
        switch ext.lowercased() {
        case "html", "htm": return "text/html"
        case "css": return "text/css"
        case "js", "mjs": return "application/javascript"
        case "json": return "application/json"
        case "webmanifest": return "application/manifest+json"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "webp": return "image/webp"
        case "mp4": return "video/mp4"
        case "m4a": return "audio/mp4"
        case "mp3": return "audio/mpeg"
        case "ogg": return "audio/ogg"
        case "wav": return "audio/wav"
        case "md": return "text/markdown"
        default: return "application/octet-stream"
        }
    }
}
