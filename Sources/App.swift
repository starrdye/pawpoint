import AppKit
import WebKit
import UniformTypeIdentifiers

/// Saved cats: one JSON file each, in Application Support. Photos themselves are never saved.
@MainActor final class Library {
    let folder: URL
    init() {
        let fm = FileManager.default, own = fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0], base: URL
        if let test = ProcessInfo.processInfo.environment["LOOKALIKE_HOME"] { base = URL(fileURLWithPath: test) } else {
            base = own.appendingPathComponent("Pawpoint")
            // The app was called Lookalike (29 Dec) and Catalike (30 Dec 2026): bring earlier cats and settings along once, and leave the originals alone
            for (folderName, domain) in [("Catalike", "local.catalike.cat"), ("Lookalike", "local.lookalike.cat")] {
                let old = own.appendingPathComponent(folderName)
                if !fm.fileExists(atPath: base.path), fm.fileExists(atPath: old.path) {
                    try? fm.copyItem(at: old, to: base)
                    for (k, v) in UserDefaults.standard.persistentDomain(forName: domain) ?? [:] where !k.hasPrefix("NS") { UserDefaults.standard.set(v, forKey: k) }
                    break
                }
            }
        }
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
            return load(id).map { (id, $0["name"] as? String ?? T("My cat")) }
        }.sorted { $0.name < $1.name }
    }
    func trash(_ id: String) throws { if let f = file(id) { try FileManager.default.trashItem(at: f, resultingItemURL: nil) } }
}

@MainActor final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate, NSWindowDelegate, WKUIDelegate {
    let library = Library(), bridge = Bridge()
    let settings = ProcessInfo.processInfo.environment["LOOKALIKE_HOME"] == nil ? UserDefaults.standard : UserDefaults(suiteName: "lookalike-test")!
    var pet: NSPanel!, petView: WKWebView!, studio: NSWindow?, studioView: WKWebView?, guide: NSWindow?, guideView: WKWebView?, item: NSStatusItem!, revision = 0
    var link: CADisplayLink?, scroll: CGFloat = 0, keyCount: UInt32 = 0, lastInput: [CGFloat] = [], test: (() -> (NSPoint, Int, CGFloat))?, testKeys: UInt32 = 0, quiet = 0, slow = false
    var bed: NSPanel!, napping: [Double]?, held = false, struck = 0, letScroll = Date.distantPast
    /// Size belongs to the cat. Cats saved before that was possible use the old common setting.
    var size: CGFloat { let s = currentCat()?["size"] as? Double ?? settings.double(forKey: "size"); return s == 0 ? 210 : min(max(s, 180), 290) }
    var current: String? { settings.string(forKey: "cat") }
    var hidden: Bool { settings.bool(forKey: "hidden") }
    var pace: String { settings.string(forKey: "pace") ?? "natural" }
    /// "off", "purr" (only when stroked) or "all"
    var voice: String { settings.string(forKey: "voice") ?? (settings.object(forKey: "sounds") == nil ? "purr" : settings.bool(forKey: "sounds") ? "all" : "off") }
    var room: Double { let r = settings.double(forKey: "room"); return r == 0 ? 1 : r }
    var stay: Bool { settings.bool(forKey: "stay") }

    func applicationDidFinishLaunching(_ n: Notification) {
        bridge.handlers["analyse"] = Bridge.photo
        bridge.handlers["setup"] = { [weak self] _ in
            self?.lastInput = []                              // the page has just loaded, so send the pointer again even if it is still
            return self.map { ["rev": $0.revision, "mode": $0.stay ? "stay" : "follow", "pace": $0.pace, "persona": $0.currentCat()?["persona"] as? String ?? "easy", "size": Double($0.size), "energy": $0.currentCat()?["energy"] as? Double as Any? ?? NSNull(), "room": $0.room, "sounds": $0.voice, "low": ProcessInfo.processInfo.isLowPowerModeEnabled] }
        }
        bridge.handlers["current"] = { [weak self] _ in self?.currentCat() }
        bridge.handlers["list"] = { [weak self] _ in self?.library.list().map { ["id": $0.id, "name": $0.name] } }
        bridge.handlers["save"] = { [weak self] b in try self?.saveCat(b) }
        bridge.handlers["maker"] = { [weak self] _ in self?.openStudio(); self?.guide?.close(); return nil }
        bridge.handlers["lang"] = { [weak self] b in if let l = b["lang"] as? String { self?.setLanguage(l) }; return nil }
        Words.lang = settings.string(forKey: "lang") ?? Words.system
        bridge.handlers["asleep"] = { [weak self] b in self?.tuckIn(b["box"] as? [Double], held: b["held"] as? Bool == true); return nil }
        bridge.handlers["use"] = { [weak self] b in self?.use(b["id"] as? String); return nil }
        makeMenus(); makePet()
        if currentCat() == nil, let first = library.list().first { use(first.id) }
        showOrHide()
        if ProcessInfo.processInfo.environment["LOOKALIKE_TEST"] == nil {      // the guide greets a new owner once; after that, someone without a cat goes straight to making one
            if !settings.bool(forKey: "shownGuide") { settings.set(true, forKey: "shownGuide"); openGuide() } else if currentCat() == nil { openStudio() }
        }
        if let t = ProcessInfo.processInfo.environment["LOOKALIKE_TEST"] { runSelfTest(t) }
    }
    /// Opening the app again while it is running brings up the photo window: the menu-bar icon is small, and the notch can hide it.
    func applicationShouldHandleReopen(_ a: NSApplication, hasVisibleWindows v: Bool) -> Bool { if let g = guide { g.makeKeyAndOrderFront(nil) } else { openStudio() }; return true }
    // Developer test: LOOKALIKE_TEST=<picture path> plays a scripted pointer, prints measurements and quits.
    // LOOKALIKE_PERSONA=<key> also picks a personality, through the same code as the menu.
    // LOOKALIKE_GUIDE=1 instead walks through the guide, the languages and the menu, and prints what it finds.
    func checkGuide() {
        func words(_ m: NSMenu) -> String { m.items.map { $0.isSeparatorItem ? "—" : $0.title + ($0.state == .on ? "✓" : "") + ($0.submenu.map { "[" + words($0) + "]" } ?? "") }.joined(separator: " | ") }
        func menu() -> String { let m = NSMenu(); menuNeedsUpdate(m); return words(m) }
        func ask(_ v: WKWebView?, _ js: String) async -> String { guard let v else { return "no window" }; return "\((try? await v.evaluateJavaScript(js)) ?? "failed")" }
        func state() -> String { "guide \(guide?.isVisible == true), photo window \(studio?.isVisible == true), desktop cat \(pet.isVisible)" }
        if ProcessInfo.processInfo.environment["LOOKALIKE_GUIDE"] == "menu" { print(Words.lang, "|", menu()); exit(0) }
        Task { @MainActor in
            print("menu:", menu()); print("start:", state())
            openGuide(); try? await Task.sleep(for: .seconds(6)); print("guide open:", state()); print(await ask(guideView, "LANG + ' | in the app ' + !!window.PAWPOINT + ' | ready ' + ready + ' | ' + $('cue').textContent"))
            _ = applicationShouldHandleReopen(NSApp, hasVisibleWindows: true); print("opened again:", state())
            _ = await ask(guideView, "$('lang').click(); 1"); try? await Task.sleep(for: .seconds(0.6)); print("language button:", Words.lang, "|", settings.string(forKey: "lang") ?? "not saved", "|", await ask(guideView, "document.title")); print("menu:", menu())
            _ = await ask(guideView, "document.querySelector('.start').click(); 1"); try? await Task.sleep(for: .seconds(3)); print("make my cat:", state(), "|", await ask(studioView, "LANG + ' ' + $('save').textContent"))
            setLanguage("zh"); try? await Task.sleep(for: .seconds(0.5)); print("back to Chinese from the menu:", await ask(studioView, "LANG + ' ' + $('save').textContent")); _ = await ask(studioView, "location.reload(); 1"); try? await Task.sleep(for: .seconds(2)); print("after a reload:", await ask(studioView, "LANG"))
            setLanguage(nil); try? await Task.sleep(for: .seconds(0.5)); print("same as this Mac:", Words.lang, "| saved:", settings.string(forKey: "lang") ?? "nothing", "|", await ask(studioView, "LANG"))
            studio?.close(); openGuide(); try? await Task.sleep(for: .seconds(1)); guide?.close(); try? await Task.sleep(for: .seconds(0.5)); print("guide closed:", state()); NSApp.terminate(nil)
        }
    }
    // LOOKALIKE_NAP=1 puts the cat to sleep, works around it, drags it and clicks it awake, with the same events a mouse makes.
    func checkNap() {
        var p = NSPoint(x: pet.frame.midX + 300, y: pet.frame.midY), b = 0; test = { (p, b, 0) }
        func js(_ s: String) async -> String { "\((try? await petView.evaluateJavaScript(s)) ?? "failed")" }
        func wait(_ s: Double) async { try? await Task.sleep(for: .seconds(s)) }
        func mouse(_ t: NSEvent.EventType) { if let e = NSEvent.mouseEvent(with: t, location: .zero, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: bed.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1) { NSApp.postEvent(e, atStart: false) } }
        func top(_ q: NSPoint) -> String { let n = NSWindow.windowNumber(at: q, belowWindowWithWindowNumber: 0); return n == bed.windowNumber ? "the cat" : n == pet.windowNumber ? "THE BIG WINDOW" : "what is underneath" }
        Task { @MainActor in
            await wait(2); _ = await js("Object.assign(brain,{play:null,phase:'rest',goal:null});brain.go('sleep',1e9);brain.nap=300;1"); await wait(3)
            print("asleep:", await js("brain.state"), "| catcher", bed.isVisible, "\(Int(bed.frame.width)) x \(Int(bed.frame.height))"); let c = NSPoint(x: bed.frame.midX, y: bed.frame.midY)
            print("pointer elsewhere, a click on the cat's spot reaches", top(c)); p = NSPoint(x: c.x + 260, y: c.y + 90); for i in 0..<20 { p.x += i % 2 == 0 ? 90 : -90; await wait(0.05) }; b = 1; await wait(0.1); b = 0; await wait(0.3); print("moved about and clicked nearby:", await js("brain.state"))
            p = c; await wait(0.3); print("pointer on the cat, a click reaches", top(c), "| just beside it", top(NSPoint(x: bed.frame.maxX + 12, y: c.y)))
            mouse(.leftMouseDown); b = 1; await wait(0.1); for i in 1...30 { p = NSPoint(x: c.x + CGFloat(i) * 8, y: c.y - CGFloat(i) * 2); mouse(.leftMouseDragged); await wait(0.016) }; let far = await js("[brain.state, Math.hypot(...brain.place(...brain.tow.at).map((v,i)=>v-[m.x,m.y][i])).toFixed(0)+' px from the pointer'].join(', ')"); print("dragging:", far, "| held", held)
            b = 0; mouse(.leftMouseUp); await wait(1); print("let go:", await js("brain.state"), "| catcher moved by", Int(bed.frame.midX - c.x), "|", petView.isHidden ? "" : "held \(held)")
            p = NSPoint(x: bed.frame.midX, y: bed.frame.midY); await wait(0.3); mouse(.leftMouseDown); mouse(.leftMouseUp); await wait(0.4); print("a very quick click:", await js("brain.state + (brain.asleep ? ' STILL ASLEEP' : ', awake')"), "| catcher", bed.isVisible, "| a click there reaches", top(p)); exit(0)
        }
    }
    func runSelfTest(_ out: String) {
        if ProcessInfo.processInfo.environment["LOOKALIKE_GUIDE"] != nil { checkGuide(); return }
        if ProcessInfo.processInfo.environment["LOOKALIKE_NAP"] != nil { checkNap(); return }
        if let p = ProcessInfo.processInfo.environment["LOOKALIKE_PERSONA"] { let i = NSMenuItem(); i.representedObject = p; choosePersona(i) }
        // LOOKALIKE_SOUNDS=1 also checks the sounds, silently.
        settings.set("off", forKey: "voice"); if ProcessInfo.processInfo.environment["LOOKALIKE_SOUNDS"] != nil { Task { @MainActor in try? await Task.sleep(for: .seconds(1.5)); _ = try? await petView.evaluateJavaScript("sound.volume = 0"); settings.set("all", forKey: "voice"); settingsChanged() } }
        if let js = ProcessInfo.processInfo.environment["LOOKALIKE_JS"] { Task { @MainActor in try? await Task.sleep(for: .seconds(1.2)); _ = try? await petView.evaluateJavaScript(js) } }
        let start = Date(), f = pet.frame; var typed = 0
        test = { [weak self] in
            let t = Date().timeIntervalSince(start), c = NSPoint(x: f.midX, y: f.midY)
            if out == "still" || out == "hidden" { return (c, 0, 0) }
            if out == "watch" { return (NSPoint(x: c.x + cos(t * 2.3) * 45, y: c.y + sin(t * 3.1) * 30), 0, 0) }      // small movements beside the cat
            if out == "run" { return (NSPoint(x: c.x + cos(t * 1.1) * 560, y: c.y + sin(t * 1.7) * 300), 0, 0) }      // always on the move
            switch t {
            case ..<4: return (NSPoint(x: c.x + cos(t * 1.7) * 420, y: c.y + sin(t * 3.1) * 220), 0, 0)
            case ..<5: return (c, 0, 0)
            case ..<5.1: return (c, 1, 0)
            case ..<6: return (c, 0, 0)
            case ..<7: return (c, 0, 5)
            case ..<8.2: return (c, 0, 45)
            case ..<9.5: return (c, 0, 0)
            case ..<11: return (NSPoint(x: c.x + (t - 9.5) * 200, y: c.y), 1, 0)
            case ..<12: return (NSPoint(x: c.x + 300, y: c.y), 0, 0)
            default: if Int(t * 7) != typed { typed = Int(t * 7); self?.testKeys = 1 }; return (NSPoint(x: c.x + 300, y: c.y), 0, 0)
            }
        }
        Task { @MainActor in
            if out == "hidden" { try? await Task.sleep(for: .seconds(4)); pet.orderOut(nil); link?.isPaused = true }      // as if chosen in the menu
            for i in 1...(ProcessInfo.processInfo.environment["LOOKALIKE_TIME"].flatMap { Int($0) } ?? 13) {
                try? await Task.sleep(for: .seconds(1))
                print(i, (try? await petView.evaluateJavaScript("report()")) ?? "no report")
                if !["none", "still", "watch", "run", "hidden"].contains(out), let img = try? await petView.takeSnapshot(configuration: nil), let t = img.tiffRepresentation {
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
    func use(_ id: String?) { settings.set(id, forKey: "cat"); revision += 1; showOrHide(); settingsChanged() }

    // MARK: The cat on the desktop
    // A clear window covers the screen and the cat is drawn inside it, so its position and its
    // movement always change in the same frame. Clicks pass straight through.
    func makePet() {
        let f = (NSScreen.main ?? NSScreen.screens[0]).frame
        pet = NSPanel(contentRect: f, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        pet.isOpaque = false; pet.backgroundColor = .clear; pet.hasShadow = false; pet.level = .statusBar
        pet.ignoresMouseEvents = true
        pet.hidesOnDeactivate = false; pet.isReleasedWhenClosed = false; pet.animationBehavior = .none
        pet.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
        petView = makeWebView(bridge, frame: NSRect(origin: .zero, size: f.size), fullSpeed: true); petView.autoresizingMask = [.width, .height]
        petView.setValue(false, forKey: "drawsBackground")
        pet.contentView!.addSubview(petView)
        petView.loadFileURL(webFolder.appendingPathComponent("cat.html"), allowingReadAccessTo: webFolder)
        // While the cat sleeps, a small clear window over its body takes the clicks meant for the cat
        bed = NSPanel(contentRect: NSRect(x: 0, y: 0, width: 10, height: 10), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        bed.isOpaque = false; bed.backgroundColor = .clear; bed.hasShadow = false; bed.level = .statusBar; bed.ignoresMouseEvents = true; bed.becomesKeyOnlyIfNeeded = true
        bed.hidesOnDeactivate = false; bed.isReleasedWhenClosed = false; bed.animationBehavior = .none; bed.collectionBehavior = pet.collectionBehavior
        // Mouse and scroll events only. macOS does not require a permission for these.
        NSEvent.addGlobalMonitorForEvents(matching: .scrollWheel) { [weak self] e in self?.scrolled(e) }
        NSEvent.addLocalMonitorForEvents(matching: .scrollWheel) { [weak self] e in self?.scrolled(e); return e }
        NSEvent.addGlobalMonitorForEvents(matching: [.mouseMoved, .leftMouseDown, .rightMouseDown, .leftMouseDragged]) { [weak self] e in if self?.test == nil { self?.pressed(e) }; if self?.slow == true { self?.sendInput() } }
        NSEvent.addLocalMonitorForEvents(matching: [.mouseMoved, .leftMouseDown, .leftMouseUp, .leftMouseDragged, .rightMouseDown, .rightMouseUp]) { [weak self] e in guard let self, e.window === self.bed else { return e }; self.pressed(e); self.sendInput(); return nil }
        keyCount = presses()
        NotificationCenter.default.addObserver(forName: .NSProcessInfoPowerStateDidChange, object: nil, queue: .main) { [weak self] _ in Task { @MainActor in self?.settingsChanged() } }
        link = pet.contentView!.displayLink(target: self, selector: #selector(sendInput)); link?.add(to: .main, forMode: .common); checkSlowly(false)
    }
    /// A quick tap can start and end between two looks at the mouse, so it is noted here.
    func pressed(_ e: NSEvent) { if e.type == .leftMouseDown { struck |= 1 } else if e.type == .rightMouseDown { struck |= 2 } }
    /// The cat has fallen asleep in this box of the page (left, top, right, bottom), is being pulled along, or is awake again.
    func tuckIn(_ box: [Double]?, held h: Bool) {
        held = h; if h { return }; napping = box; guard let b = box, b.count == 4, pet.isVisible else { bed.orderOut(nil); bed.ignoresMouseEvents = true; return }
        let f = pet.frame; bed.setFrame(NSRect(x: f.minX + b[0], y: f.maxY - b[3], width: b[2] - b[0], height: b[3] - b[1]), display: false); bed.order(.above, relativeTo: pet.windowNumber)
    }
    /// It takes clicks only while the pointer is really on the cat, and steps aside when you scroll there.
    func guardBed(_ m: NSPoint, _ buttons: Int) {
        guard bed.isVisible, buttons == 0, struck == 0 else { return }; let f = bed.frame, x = (m.x - f.midX) / (f.width / 2), y = (m.y - f.midY) / (f.height / 2), take = x * x + y * y < 1.15 && Date() > letScroll
        if bed.ignoresMouseEvents == take { bed.ignoresMouseEvents = !take }
    }
    func scrolled(_ e: NSEvent) { if test != nil { return }; if bed.isVisible { letScroll = Date().addingTimeInterval(1); bed.ignoresMouseEvents = true }; defer { if slow { sendInput() } }; scroll += e.hasPreciseScrollingDeltas ? e.scrollingDeltaY : e.scrollingDeltaY * 14 }
    /// How many keys have been pressed in total. macOS gives only the number, never which keys.
    func presses() -> UInt32 { CGEventSource.counterForEventType(.combinedSessionState, eventType: .keyDown) }
    func showOrHide() { if hidden || currentCat() == nil || guide != nil {      // the guide has a cat of its own on the pointer
             pet.orderOut(nil); link?.isPaused = true } else { pet.orderFrontRegardless(); link?.isPaused = false }; tuckIn(napping, held: false) }

    /// 60 times a second, and only if something changed: tell the page where the pointer is and what the mouse is doing.
    @objc func sendInput() {
        var m = NSEvent.mouseLocation, b = NSEvent.pressedMouseButtons
        if let t = test { let q = t(); m = q.0; b = q.1; scroll += q.2 }
        guardBed(m, b); b |= struck; struck = 0
        let stays = napping != nil && !held && NSScreen.screens.contains { $0.frame == pet.frame }      // a sleeping cat stays on its own screen
        if !stays, !NSMouseInRect(m, pet.frame, false), let s = NSScreen.screens.first(where: { NSMouseInRect(m, $0.frame, false) }), s.frame != pet.frame {
            let old = pet.frame; pet.setFrame(s.frame, display: false)
            petView.evaluateJavaScript("window.shifted&&shifted(\(old.minX - s.frame.minX),\(s.frame.maxY - old.maxY))", completionHandler: nil)
        }
        let f = pet.frame, k = presses(), keys = test == nil ? min(k &- keyCount, 4) : 0; keyCount = k
        let now = [m.x - f.minX, f.maxY - m.y, CGFloat(b & 3)]
        if now == lastInput && scroll == 0 && keys == 0 && testKeys == 0 { quiet += 1; if quiet == 60 { checkSlowly(true) }; return }
        quiet = 0; if slow { checkSlowly(false) }
        let line = String(format: "%.2f,%.2f,%d,%.2f,%u", now[0], now[1], b & 3, scroll, keys + testKeys)
        lastInput = now; scroll = 0; testKeys = 0
        petView.evaluateJavaScript("window.input&&input(\(line))", completionHandler: nil)
    }
    /// While nothing happens, look only 15 times a second. Any mouse movement goes back to full speed at once.
    func checkSlowly(_ on: Bool) { slow = on; link?.preferredFrameRateRange = on ? CAFrameRateRange(minimum: 10, maximum: 20, preferred: 15) : CAFrameRateRange(minimum: 30, maximum: 60, preferred: 60)      /* the cat smooths the pointer itself, so more would change nothing */ }
    func settingsChanged() { petView.evaluateJavaScript("window.refresh&&refresh()", completionHandler: nil) }

    // MARK: Menus
    func makeMenus() {
        item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        item.button?.image = NSImage(systemSymbolName: "cat.fill", accessibilityDescription: "Pawpoint") ?? NSImage(systemSymbolName: "pawprint.fill", accessibilityDescription: "Pawpoint")
        let menu = NSMenu(); menu.delegate = self; item.menu = menu; makeMainMenu()
    }
    func makeMainMenu() {
        // Standard shortcuts, so copy, paste and close work in the maker window
        let bar = NSMenu(), a = NSMenuItem(), e = NSMenuItem(), w = NSMenuItem(); [a, e, w].forEach(bar.addItem)
        a.submenu = NSMenu(); a.submenu!.addItem(withTitle: T("Quit Pawpoint"), action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        e.submenu = NSMenu(title: T("Edit")); for (t, s, k) in [("Undo", "undo:", "z"), ("Cut", "cut:", "x"), ("Copy", "copy:", "c"), ("Paste", "paste:", "v"), ("Select All", "selectAll:", "a")] { e.submenu!.addItem(withTitle: T(t), action: Selector((s)), keyEquivalent: k) }
        w.submenu = NSMenu(title: T("Window")); w.submenu!.addItem(withTitle: T("Close window"), action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        NSApp.mainMenu = bar
    }
    func menuNeedsUpdate(_ m: NSMenu) {
        m.removeAllItems()
        func add(_ t: String, _ s: Selector, on: Bool = false, value: Any? = nil, to menu: NSMenu? = nil) { let i = NSMenuItem(title: t, action: s, keyEquivalent: ""); i.target = self; i.state = on ? .on : .off; i.representedObject = value; (menu ?? m).addItem(i) }
        add(T("Make a cat from photos, or edit one…"), #selector(openStudio)); add(T("Guide"), #selector(openGuide))
        let cats = library.list(); if !cats.isEmpty { m.addItem(.separator()) }; for c in cats { add(c.name, #selector(chooseCat(_:)), on: c.id == current, value: c.id) }
        if !cats.isEmpty {
            m.addItem(.separator()); add(T("Follow the pointer"), #selector(toggleStay), on: !stay); add(T("Hide the cat"), #selector(toggleHidden), on: hidden)
            let moods = NSMenuItem(title: T("Personality"), action: nil, keyEquivalent: ""), mood = currentCat()?["persona"] as? String ?? "easy"; moods.submenu = NSMenu(); m.addItem(moods)
            for (t, v) in [("Easy-going", "easy"), ("Lazy", "lazy"), ("Shy", "shy"), ("Playful", "playful"), ("Clingy", "clingy"), ("Grumpy", "grumpy"), ("Hunter", "hunter")] { add(T(t), #selector(choosePersona(_:)), on: mood == v, value: v, to: moods.submenu) }
            let sizes = NSMenuItem(title: T("Size"), action: nil, keyEquivalent: ""); sizes.submenu = NSMenu(); m.addItem(sizes)
            for (t, v) in [("Small and lively", 190.0), ("Medium", 210.0), ("Large and calm", 235.0), ("Extra large", 270.0)] { add(T(t), #selector(chooseSize(_:)), on: Double(size) == v, value: v, to: sizes.submenu) }
            let speeds = NSMenuItem(title: T("Chasing speed"), action: nil, keyEquivalent: ""); speeds.submenu = NSMenu(); m.addItem(speeds)
            for (t, v) in [("Relaxed", "relaxed"), ("Natural", "natural"), ("Quick", "quick")] { add(T(t), #selector(choosePace(_:)), on: pace == v, value: v, to: speeds.submenu) }
            let rooms = NSMenuItem(title: T("Distance from the pointer"), action: nil, keyEquivalent: ""); rooms.submenu = NSMenu(); m.addItem(rooms)
            for (t, v) in [("Close", 0.7), ("Normal", 1.0), ("Far", 1.5)] { add(T(t), #selector(chooseRoom(_:)), on: room == v, value: v, to: rooms.submenu) }
            let sounds = NSMenuItem(title: T("Sounds"), action: nil, keyEquivalent: ""); sounds.submenu = NSMenu(); m.addItem(sounds)
            for (t, v) in [("Off", "off"), ("Purring only", "purr"), ("All sounds", "all")] { add(T(t), #selector(chooseVoice(_:)), on: voice == v, value: v, to: sounds.submenu) }
            add(T("Move this cat to the Bin…"), #selector(removeCat))
        }
        m.addItem(.separator())
        let tongues = NSMenuItem(title: "语言 Language", action: nil, keyEquivalent: ""); tongues.submenu = NSMenu(); m.addItem(tongues)
        let picked = settings.string(forKey: "lang"); add(T("Same as this Mac"), #selector(chooseLanguage(_:)), on: picked == nil, to: tongues.submenu)
        for (t, v) in [("中文", "zh"), ("English", "en")] { add(t, #selector(chooseLanguage(_:)), on: picked == v, value: v, to: tongues.submenu) }
        m.addItem(withTitle: T("Quit Pawpoint"), action: #selector(NSApplication.terminate(_:)), keyEquivalent: "")
    }
    @objc func chooseCat(_ i: NSMenuItem) { use(i.representedObject as? String) }
    @objc func toggleStay() { settings.set(!stay, forKey: "stay"); settingsChanged() }
    /// Personality and size belong to the cat, so they are saved with it.
    @objc func choosePersona(_ i: NSMenuItem) { change("persona", i.representedObject) }
    @objc func chooseSize(_ i: NSMenuItem) { change("size", i.representedObject) }
    func change(_ key: String, _ v: Any?) {
        guard var cat = currentCat(), let v else { return }
        cat[key] = v
        do { _ = try library.save(cat); settingsChanged() } catch { NSAlert(error: error).runModal() }
    }
    @objc func choosePace(_ i: NSMenuItem) { settings.set(i.representedObject as! String, forKey: "pace"); settingsChanged() }
    @objc func chooseRoom(_ i: NSMenuItem) { settings.set(i.representedObject as! Double, forKey: "room"); settingsChanged() }
    @objc func chooseVoice(_ i: NSMenuItem) { settings.set(i.representedObject as! String, forKey: "voice"); settingsChanged() }
    @objc func toggleHidden() { settings.set(!hidden, forKey: "hidden"); showOrHide() }
    @objc func removeCat() {
        guard let id = current, let name = currentCat()?["name"] as? String else { return }
        let a = NSAlert(); a.messageText = String(format: T("Move %@ to the Bin?"), name); a.addButton(withTitle: T("Move to Bin")); a.addButton(withTitle: T("Cancel")); NSApp.activate(ignoringOtherApps: true)
        guard a.runModal() == .alertFirstButtonReturn else { return }
        do { try library.trash(id); use(library.list().first?.id) } catch { NSAlert(error: error).runModal() }
    }

    // MARK: Language
    @objc func chooseLanguage(_ i: NSMenuItem) { setLanguage(i.representedObject as? String) }
    /// Changes the menus and every open window at once. The pages relabel themselves, so nothing half-made is lost.
    /// Without a language it follows the Mac again.
    func setLanguage(_ choice: String?) {
        let l = choice ?? Words.system; guard ["zh", "en"].contains(l) else { return }
        settings.set(choice, forKey: "lang"); Words.lang = l; makeMainMenu()
        for v in [studioView, guideView].compactMap({ $0 }) { tellLanguage(v.configuration.userContentController, l); v.evaluateJavaScript("setLang('\(l)', false)") }
    }

    // MARK: The guide
    // The demo page, shown inside the app: once on the first start, and later from the menu.
    @objc func openGuide() {
        if guide == nil {
            let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1180, height: 800), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
            w.title = "Pawpoint"; w.minSize = NSSize(width: 760, height: 560); w.isReleasedWhenClosed = false; w.delegate = self; w.center()
            let v = makeWebView(bridge, frame: w.contentView!.bounds, fullSpeed: true, lang: Words.lang); v.autoresizingMask = [.width, .height]
            w.contentView!.addSubview(v); guide = w; guideView = v; showOrHide()
            let root = webFolder.deletingLastPathComponent(); v.loadFileURL(root.appendingPathComponent("site/index.html"), allowingReadAccessTo: root)
        }
        NSApp.activate(ignoringOtherApps: true); guide!.makeKeyAndOrderFront(nil)
    }
    /// Closing the guide frees its cats and brings the desktop cat back. With no cat yet, the photo window is next.
    func windowWillClose(_ n: Notification) {
        guard let w = n.object as? NSWindow, w === guide else { return }
        guideView?.stopLoading(); guideView?.removeFromSuperview(); guideView = nil; guide = nil; showOrHide()
        if currentCat() == nil, studio?.isVisible != true { openStudio() }
    }

    // MARK: The maker window
    @objc func openStudio() {
        if studio == nil {
            let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1180, height: 780), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
            w.title = "Pawpoint"; w.minSize = NSSize(width: 940, height: 600); w.isReleasedWhenClosed = false; w.center()
            let v = makeWebView(bridge, frame: w.contentView!.bounds, lang: Words.lang); v.autoresizingMask = [.width, .height]; v.uiDelegate = self
            w.contentView!.addSubview(v); studio = w; studioView = v
            v.loadFileURL(webFolder.appendingPathComponent("studio.html"), allowingReadAccessTo: webFolder)
        }
        NSApp.activate(ignoringOtherApps: true); studio!.makeKeyAndOrderFront(nil)
    }
    func webView(_ v: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping @MainActor ([URL]?) -> Void) {
        let o = NSOpenPanel(); o.allowsMultipleSelection = p.allowsMultipleSelection; o.allowedContentTypes = [.image]; o.message = T("Choose 1–3 photos of your cat")
        o.begin { r in done(r == .OK ? o.urls : nil) }
    }
}
