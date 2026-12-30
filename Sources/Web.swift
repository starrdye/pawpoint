import AppKit
import WebKit

/// Answers requests from the pages: analyse a photo, save a cat, and so on.
final class Bridge: NSObject, WKScriptMessageHandlerWithReply {
    var handlers: [String: ([String: Any]) async throws -> Any?] = [:]
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) async -> (Any?, String?) {
        // Only this app's own bundled pages may talk to it.
        guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.protocol == "file",
              let body = m.body as? [String: Any], let name = body["do"] as? String, let h = handlers[name]
        else { return (nil, "Unknown request") }
        do { return (try await h(body), nil) } catch { return (nil, error.localizedDescription) }
    }
    static func photo(_ body: [String: Any]) async throws -> Any? {
        guard let s = body["photo"] as? String, let d = Data(base64Encoded: s) else {
            throw PhotoAnalyser.Failure(errorDescription: "That file could not be opened as a photo.")
        }
        return try await Task.detached(priority: .userInitiated) { SendableBox(try PhotoAnalyser.analyse(data: d)) }.value.value
    }
}
struct SendableBox: @unchecked Sendable { let value: [String: Any]; init(_ v: [String: Any]) { value = v } }

/// Tells a page of this app which language to start in. Pages without this are the demo page on the web.
@MainActor func tellLanguage(_ c: WKUserContentController, _ lang: String) {
    c.removeAllUserScripts(); c.addUserScript(WKUserScript(source: "window.PAWPOINT = { lang: '\(lang)' }", injectionTime: .atDocumentStart, forMainFrameOnly: true))
}
@MainActor func makeWebView(_ bridge: Bridge, frame: NSRect, fullSpeed: Bool = false, lang: String? = nil) -> WKWebView {
    let c = WKWebViewConfiguration()
    c.websiteDataStore = .nonPersistent()
    c.mediaTypesRequiringUserActionForPlayback = []      // the cat may meow without a click, if sounds are on
    c.userContentController.addScriptMessageHandler(bridge, contentWorld: .page, name: "app")
    if fullSpeed { drawAtFullRefreshRate(c.preferences) }
    if let lang { tellLanguage(c.userContentController, lang) }
    return WKWebView(frame: frame, configuration: c)
}
/// Web views draw at 60 frames a second even on 120 Hz screens. This turns that cap off through a WebKit
/// setting that is not public; if a future macOS removes it, the cat simply runs at 60.
@MainActor func drawAtFullRefreshRate(_ p: WKPreferences) {
    let list = NSSelectorFromString("_features"), set = NSSelectorFromString("_setEnabled:forFeature:")
    guard let cls = WKPreferences.self as AnyObject as? NSObjectProtocol, cls.responds(to: list), p.responds(to: set),
          let all = cls.perform(list)?.takeUnretainedValue() as? [NSObject],
          let cap = all.first(where: { ($0.value(forKey: "key") as? String) == "PreferPageRenderingUpdatesNear60FPSEnabled" }) else { return }
    typealias Setter = @convention(c) (NSObject, Selector, Bool, NSObject) -> Void
    unsafeBitCast(p.method(for: set), to: Setter.self)(p, set, false, cap)
}
var webFolder: URL {
    if let r = Bundle.main.resourceURL?.appendingPathComponent("web"), FileManager.default.fileExists(atPath: r.path) { return r }
    return URL(fileURLWithPath: FileManager.default.currentDirectoryPath).appendingPathComponent("web")
}

/// Developer tool: runs a script inside the maker page and saves the picture it returns.
@MainActor final class ScriptRunner: NSObject, WKNavigationDelegate {
    let script: String, output: String, bridge = Bridge(); var view: WKWebView!, window: NSWindow!
    init(script: String, output: String) { self.script = script; self.output = output }
    func start() {
        bridge.handlers["analyse"] = Bridge.photo
        bridge.handlers["list"] = { _ in [] as [Any] }
        bridge.handlers["save"] = { b in
            let c = b["cat"] as! [String: Any]; let d = try JSONSerialization.data(withJSONObject: c)
            if let p = ProcessInfo.processInfo.environment["SAVE_TO"] { try d.write(to: URL(fileURLWithPath: p)) }
            return "id" }
        bridge.handlers["read"] = { b in try Data(contentsOf: URL(fileURLWithPath: b["path"] as! String)).base64EncodedString() }
        view = makeWebView(bridge, frame: NSRect(x: 0, y: 0, width: ProcessInfo.processInfo.environment["WIDTH"].flatMap { Double($0) } ?? 1180, height: 780), lang: ProcessInfo.processInfo.environment["APPLANG"]); view.navigationDelegate = self
        window = NSWindow(contentRect: view.frame, styleMask: [.borderless], backing: .buffered, defer: false)
        window.contentView = view; window.level = .floating; window.ignoresMouseEvents = true
        if ProcessInfo.processInfo.environment["SHOW"] != nil { window.orderFrontRegardless() }
        let page = ProcessInfo.processInfo.environment["PAGE"] ?? "test.html"
        view.loadFileURL(webFolder.appendingPathComponent(page), allowingReadAccessTo: webFolder)
    }
    func webView(_ v: WKWebView, didFinish n: WKNavigation!) {
        Task { @MainActor in
            do {
                let r = try await v.callAsyncJavaScript(try String(contentsOfFile: script, encoding: .utf8), arguments: [:], in: nil, contentWorld: .page)
                if let s = r as? String, s.hasPrefix("data:"), let d = Data(base64Encoded: String(s.split(separator: ",")[1])) {
                    try d.write(to: URL(fileURLWithPath: output)); print("saved", v.title ?? "")
                } else if r as? String == "snapshot" {
                    let img = try await v.takeSnapshot(configuration: nil)
                    try NSBitmapImageRep(data: img.tiffRepresentation!)!.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: output)); print("saved", v.title ?? "")
                } else { print(r ?? "nil") }
                exit(0)
            } catch { print("FAILED", error); exit(1) }
        }
    }
}
