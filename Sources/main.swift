import AppKit
let args = CommandLine.arguments
let app = NSApplication.shared
MainActor.assumeIsolated {
    if args.count >= 4, args[1] == "--script" {
        let runner = ScriptRunner(script: args[2], output: args[3])
        app.setActivationPolicy(.prohibited)
        runner.start()
        app.run()
        _ = runner
    } else {
        let delegate = AppDelegate()
        app.delegate = delegate
        app.setActivationPolicy(.accessory)      // lives in the menu bar, not the Dock
        app.run()
        _ = delegate
    }
}
