import AppKit
import WebKit
import UniformTypeIdentifiers

/// Saved cats: one JSON file each, in Application Support. Photos themselves are never saved.
@MainActor final class Library {
    let folder: URL
    init() {
        let base = ProcessInfo.processInfo.environment["LOOKALIKE_HOME"].map { URL(fileURLWithPath: $0) }
            ?? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Lookalike")
        folder = base.appendingPathComponent("cats")
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    }
    private func file(_ id: String) -> URL? { UUID(uuidString: id).map { folder.appendingPathComponent($0.uuidString + ".json") } }
    func load(_ id: String) -> [String: Any]? {
        guard let f = file(id), let d = try? Data(contentsOf: f) else { return nil }
        return try? JSONSerialization.jsonObject(with: d) as? [String: Any]
    }
    func save(_ cat: [String: Any]) throws -> String {
        var cat = cat
        let id = (cat["id"] as? String).flatMap { UUID(uuidString: $0) } ?? UUID()
        cat["id"] = id.uuidString
        try JSONSerialization.data(withJSONObject: cat).write(to: file(id.uuidString)!, options: .atomic)
        return id.uuidString
    }
    func list() -> [(id: String, name: String)] {
        let files = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []
        return files.filter { $0.pathExtension == "json" }.compactMap { f in
            let id = f.deletingPathExtension().lastPathComponent
            return load(id).map { (id, $0["name"] as? String ?? "My cat") }
        }.sorted { $0.name < $1.name }
    }
    func trash(_ id: String) throws { if let f = file(id) { try FileManager.default.trashItem(at: f, resultingItemURL: nil) } }
}

@MainActor final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate, WKUIDelegate {
    let library = Library(), bridge = Bridge()
    let settings = ProcessInfo.processInfo.environment["LOOKALIKE_HOME"] == nil ? UserDefaults.standard : UserDefaults(suiteName: "lookalike-test")!
    var pet: NSPanel!, petView: WKWebView!, studio: NSWindow?, studioView: WKWebView?, item: NSStatusItem!, revision = 0
    var size: CGFloat { let s = settings.double(forKey: "size"); return s == 0 ? 210 : s }
    var current: String? { settings.string(forKey: "cat") }
    var hidden: Bool { settings.bool(forKey: "hidden") }
    var stay: Bool { settings.bool(forKey: "stay") }

    func applicationDidFinishLaunching(_ n: Notification) {
        bridge.handlers["analyse"] = Bridge.photo
        bridge.handlers["tick"] = { [weak self] b in await self?.tick(b) }
        bridge.handlers["current"] = { [weak self] _ in await self?.currentCat() }
        bridge.handlers["list"] = { [weak self] _ in await self?.library.list().map { ["id": $0.id, "name": $0.name] } }
        bridge.handlers["save"] = { [weak self] b in try await self?.saveCat(b) }
        bridge.handlers["use"] = { [weak self] b in await self?.use(b["id"] as? String); return nil }
        makeMenus(); makePet()
        if currentCat() == nil { if let first = library.list().first { use(first.id) } else { openStudio() } }
        showOrHide()
        if let t = ProcessInfo.processInfo.environment["LOOKALIKE_TEST"] { runSelfTest(t) }
    }
    // Developer test: LOOKALIKE_TEST=<picture path> drives a pretend pointer, prints timings and quits.
    var testPointer: (() -> NSPoint)?
    func runSelfTest(_ out: String) {
        let start = Date(), f = NSScreen.screens[0].frame
        testPointer = { let t = min(Date().timeIntervalSince(start), 6); return NSPoint(x: f.midX + cos(t * 1.1) * f.width * 0.3, y: f.midY + sin(t * 2.2) * f.height * 0.25) }
        Task { @MainActor in
            for i in 0..<9 {
                try? await Task.sleep(for: .seconds(1))
                let s = try? await petView.evaluateJavaScript("JSON.stringify({state:brain&&brain.state,running:brain&&brain.running,frames:stats.frames,ms:+(stats.ms/Math.max(1,stats.frames)).toFixed(2),err:window.lastError||null})")
                let p = testPointer!(), w = pet.frame
                print(i + 1, s ?? "nil", "gap to pointer:", Int(hypot(w.midX - p.x, w.minY + w.height * 0.45 - p.y)), "visible:", pet.isVisible)
                if i == 3 || i == 8, let img = try? await petView.takeSnapshot(configuration: nil), let t = img.tiffRepresentation {
                    try? NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: out + "-\(i).png"))
                }
            }
            exit(0)
        }
    }
    func currentCat() -> [String: Any]? { current.flatMap { library.load($0) } }
    func saveCat(_ b: [String: Any]) throws -> String? {
        guard let cat = b["cat"] as? [String: Any] else { return nil }
        let id = try library.save(cat); settings.set(false, forKey: "hidden"); use(id); return id
    }
    func use(_ id: String?) { settings.set(id, forKey: "cat"); revision += 1; showOrHide() }

    // MARK: The cat on the desktop
    func makePet() {
        pet = NSPanel(contentRect: NSRect(x: 0, y: 0, width: size, height: size), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        pet.isOpaque = false; pet.backgroundColor = .clear; pet.hasShadow = false; pet.level = .statusBar
        pet.ignoresMouseEvents = true                       // clicks always go to whatever is underneath
        pet.hidesOnDeactivate = false; pet.isReleasedWhenClosed = false; pet.animationBehavior = .none
        pet.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
        petView = makeWebView(bridge, frame: pet.contentView!.bounds); petView.autoresizingMask = [.width, .height]
        petView.setValue(false, forKey: "drawsBackground")
        pet.contentView!.addSubview(petView)
        petView.loadFileURL(webFolder.appendingPathComponent("cat.html"), allowingReadAccessTo: webFolder)
    }
    func showOrHide() { if hidden || currentCat() == nil { pet.orderOut(nil) } else { pet.orderFrontRegardless() } }

    /// Once per drawn frame: move the window under the cat, and report where the pointer is.
    func tick(_ b: [String: Any]) -> [String: Any] {
        let top = NSScreen.screens.first?.frame.maxY ?? 0; var m = NSEvent.mouseLocation
        if let x = b["x"] as? Double, let y = b["y"] as? Double {
            let s = pet.frame.width                          // the floor sits 77.5% of the way down the window
            pet.setFrameOrigin(NSPoint(x: x - s / 2, y: top - y - s * 0.225))
        }
        if let fake = testPointer { m = fake() }
        let screen = NSScreen.screens.first { NSMouseInRect(m, $0.frame, false) } ?? NSScreen.main ?? NSScreen.screens[0]
        var area = screen.frame
        if let x = b["x"] as? Double, let y = b["y"] as? Double, !screen.frame.contains(NSPoint(x: x, y: top - y)) {
            area = NSScreen.screens.reduce(area) { $0.union($1.frame) }   // crossing between displays
        }
        return ["x": m.x, "y": top - m.y, "down": NSEvent.pressedMouseButtons & 1 == 1, "rev": revision, "mode": stay ? "stay" : "follow",
                "bounds": ["x": area.minX, "y": top - area.maxY, "w": area.width, "h": area.height]]
    }

    // MARK: Menus
    func makeMenus() {
        item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        item.button?.image = NSImage(systemSymbolName: "cat.fill", accessibilityDescription: "Lookalike") ?? NSImage(systemSymbolName: "pawprint.fill", accessibilityDescription: "Lookalike")
        let menu = NSMenu(); menu.delegate = self; item.menu = menu
        // Standard shortcuts, so copy, paste and close work in the maker window
        let bar = NSMenu(), a = NSMenuItem(), e = NSMenuItem(), w = NSMenuItem(); [a, e, w].forEach(bar.addItem)
        a.submenu = NSMenu(); a.submenu!.addItem(withTitle: "Quit Lookalike", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        e.submenu = NSMenu(title: "Edit"); for (t, s, k) in [("Undo", "undo:", "z"), ("Cut", "cut:", "x"), ("Copy", "copy:", "c"), ("Paste", "paste:", "v"), ("Select All", "selectAll:", "a")] { e.submenu!.addItem(withTitle: t, action: Selector((s)), keyEquivalent: k) }
        w.submenu = NSMenu(title: "Window"); w.submenu!.addItem(withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        NSApp.mainMenu = bar
    }
    func menuNeedsUpdate(_ m: NSMenu) {
        m.removeAllItems()
        func add(_ t: String, _ s: Selector, on: Bool = false, value: Any? = nil, to menu: NSMenu? = nil) { let i = NSMenuItem(title: t, action: s, keyEquivalent: ""); i.target = self; i.state = on ? .on : .off; i.representedObject = value; (menu ?? m).addItem(i) }
        add("Make or edit a cat…", #selector(openStudio)); m.addItem(.separator())
        let cats = library.list(); for c in cats { add(c.name, #selector(chooseCat(_:)), on: c.id == current, value: c.id) }
        if !cats.isEmpty {
            m.addItem(.separator()); add("Follow the pointer", #selector(toggleStay), on: !stay); add("Hide the cat", #selector(toggleHidden), on: hidden)
            let sizes = NSMenuItem(title: "Size", action: nil, keyEquivalent: ""); sizes.submenu = NSMenu(); m.addItem(sizes)
            for (t, v) in [("Small", 150.0), ("Medium", 210.0), ("Large", 300.0)] { add(t, #selector(chooseSize(_:)), on: Double(size) == v, value: v, to: sizes.submenu) }
            add("Move this cat to the Bin…", #selector(removeCat))
        }
        m.addItem(.separator()); m.addItem(withTitle: "Quit Lookalike", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "")
    }
    @objc func chooseCat(_ i: NSMenuItem) { use(i.representedObject as? String) }
    @objc func toggleStay() { settings.set(!stay, forKey: "stay") }
    @objc func toggleHidden() { settings.set(!hidden, forKey: "hidden"); showOrHide() }
    @objc func chooseSize(_ i: NSMenuItem) { settings.set(i.representedObject as! Double, forKey: "size"); pet.setContentSize(NSSize(width: size, height: size)) }
    @objc func removeCat() {
        guard let id = current, let name = currentCat()?["name"] as? String else { return }
        let a = NSAlert(); a.messageText = "Move \(name) to the Bin?"; a.addButton(withTitle: "Move to Bin"); a.addButton(withTitle: "Cancel"); NSApp.activate(ignoringOtherApps: true)
        guard a.runModal() == .alertFirstButtonReturn else { return }
        do { try library.trash(id); use(library.list().first?.id) } catch { NSAlert(error: error).runModal() }
    }

    // MARK: The maker window
    @objc func openStudio() {
        if studio == nil {
            let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1180, height: 780), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
            w.title = "Lookalike"; w.minSize = NSSize(width: 940, height: 600); w.isReleasedWhenClosed = false; w.center()
            let v = makeWebView(bridge, frame: w.contentView!.bounds); v.autoresizingMask = [.width, .height]; v.uiDelegate = self
            w.contentView!.addSubview(v); studio = w; studioView = v
            v.loadFileURL(webFolder.appendingPathComponent("studio.html"), allowingReadAccessTo: webFolder)
        }
        NSApp.activate(ignoringOtherApps: true); studio!.makeKeyAndOrderFront(nil)
    }
    func webView(_ v: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping @MainActor ([URL]?) -> Void) {
        let o = NSOpenPanel(); o.allowsMultipleSelection = p.allowsMultipleSelection; o.allowedContentTypes = [.image]; o.message = "Choose 1–3 photos of your cat"
        o.begin { r in done(r == .OK ? o.urls : nil) }
    }
}
