import SwiftUI
import UniformTypeIdentifiers
import WebKit

struct GameWebView: NSViewRepresentable {
    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeNSView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")
        let prefs = WKWebpagePreferences()
        prefs.allowsContentJavaScript = true
        config.defaultWebpagePreferences = prefs
        config.suppressesIncrementalRendering = false
        config.userContentController.add(context.coordinator, name: "arena")
        if #available(macOS 13.3, *) {
            config.preferences.isElementFullscreenEnabled = true
        }

        let wv = FocusWebView(frame: .zero, configuration: config)
        wv.setValue(false, forKey: "drawsBackground")
        if #available(macOS 12.0, *) {
            wv.underPageBackgroundColor = NSColor(calibratedRed: 0.03, green: 0.04, blue: 0.06, alpha: 1)
        }
        wv.allowsMagnification = false
        wv.allowsBackForwardNavigationGestures = false
        wv.navigationDelegate = context.coordinator
        context.coordinator.attach(wv)
        context.coordinator.load(into: wv)
        return wv
    }

    func updateNSView(_ nsView: WKWebView, context: Context) {}

    static func dismantleNSView(_ nsView: WKWebView, coordinator: Coordinator) {
        coordinator.teardown()
        nsView.configuration.userContentController.removeScriptMessageHandler(forName: "arena")
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        weak var webView: WKWebView?
        private var monitor: Any?
        private var capturing = false
        private var cursorHidden = false
        private var pendingDx: Double = 0
        private var pendingDy: Double = 0
        private var lookQueued = false
        private var controlDown = false
        private var focusObservers: [NSObjectProtocol] = []
        private var keyPoll: Timer?
        // hidSystemState stays false for every key when Input Monitoring is off.
        // Releasing on that lie would cancel a real hold. Trust it only after
        // a key we just received still reads down.
        private var hardwareTrusted = false

        func attach(_ webView: WKWebView) {
            self.webView = webView
            watchFocus()
            guard monitor == nil else { return }
            monitor = NSEvent.addLocalMonitorForEvents(
                matching: [
                    .keyDown, .keyUp, .flagsChanged,
                    .mouseMoved, .leftMouseDragged, .rightMouseDragged, .otherMouseDragged,
                    .leftMouseDown, .leftMouseUp,
                    .rightMouseDown, .rightMouseUp,
                    .scrollWheel,
                ]
            ) { [weak self] event in
                self?.handle(event) ?? event
            }
        }

        func teardown() {
            setCapture(false)
            let center = NotificationCenter.default
            for obs in focusObservers {
                center.removeObserver(obs)
            }
            focusObservers = []
            if let monitor {
                NSEvent.removeMonitor(monitor)
            }
            monitor = nil
            webView = nil
        }

        private func watchFocus() {
            guard focusObservers.isEmpty else { return }
            let center = NotificationCenter.default
            focusObservers.append(center.addObserver(
                forName: NSApplication.didResignActiveNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                self?.lostFocus()
            })
            focusObservers.append(center.addObserver(
                forName: NSWindow.didResignKeyNotification,
                object: nil,
                queue: .main
            ) { [weak self] note in
                guard let self, let win = note.object as? NSWindow, win === self.webView?.window else { return }
                self.lostFocus()
            })
        }

        // Cmd-Tab leaves the cursor dissociated for the whole Mac, and a held
        // key never receives keyUp. Pause releases the cursor and clears keys.
        private func lostFocus() {
            controlDown = false
            pendingDx = 0
            pendingDy = 0
            setCapture(false)
            eval("RA.input&&RA.input.lostFocus&&RA.input.lostFocus()")
        }

        func load(into webView: WKWebView) {
            var candidates: [URL] = []
            if let url = Bundle.module.url(forResource: "index", withExtension: "html", subdirectory: "Web") {
                candidates.append(url)
            }
            if let res = Bundle.main.resourceURL {
                candidates.append(res.appendingPathComponent("Web/index.html"))
                candidates.append(res.appendingPathComponent("RadiantArena_RadiantArena.bundle/Web/index.html"))
            }
            candidates.append(
                URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
                    .appendingPathComponent("Sources/RadiantArena/Web/index.html")
            )
            for u in candidates where FileManager.default.fileExists(atPath: u.path) {
                webView.loadFileURL(u, allowingReadAccessTo: u.deletingLastPathComponent())
                return
            }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            webView.window?.acceptsMouseMovedEvents = true
            webView.window?.makeFirstResponder(webView)
        }

        func userContentController(
            _ userContentController: WKUserContentController,
            didReceive message: WKScriptMessage
        ) {
            guard message.name == "arena" else { return }
            let type: String?
            if let body = message.body as? [String: Any] {
                type = body["type"] as? String
            } else {
                type = message.body as? String
            }
            if type == "saveMap", let body = message.body as? [String: Any] {
                saveForge(body)
                return
            }
            if type == "openMap" || type == "addMaps" {
                let focus = (message.body as? [String: Any])?["focus"] as? String ?? "forge"
                addForgeFiles(focus: focus == "menu" ? "menu" : "forge")
                return
            }
            if type == "listMaps" {
                publishMaps()
                return
            }
            if type == "deleteMap", let body = message.body as? [String: Any] {
                deleteForgeFile(body["file"] as? String, folder: body["folder"] as? String)
                return
            }
            if type == "writeMaps", let body = message.body as? [String: Any] {
                writeForgeFiles(body["files"] as? [[String: Any]] ?? [])
                return
            }
            if type == "showMaps" {
                revealMaps()
                return
            }
            switch type {
            case "capture": setCapture(true)
            case "release": setCapture(false)
            case "quit":
                setCapture(false)
                NSApp.terminate(nil)
            default: break
            }
        }

        private func saveForge(_ body: [String: Any]) {
            let raw = (body["name"] as? String) ?? "map"
            let cleaned = raw.replacingOccurrences(
                of: "[^A-Za-z0-9]+", with: "-", options: .regularExpression
            )
            let file = (cleaned.isEmpty ? "map" : String(cleaned.prefix(40))) + ".json"
            let json = body["json"] as? String ?? ""
            guard let window = webView?.window else { return }
            let panel = NSSavePanel()
            panel.allowedContentTypes = [.json]
            panel.nameFieldStringValue = file
            panel.title = "Save a copy"
            panel.beginSheetModal(for: window) { response in
                guard response == .OK, let url = panel.url else { return }
                try? json.write(to: url, atomically: true, encoding: .utf8)
            }
        }

        // Every player has Documents. Custom maps live in one folder there.
        private func mapsFolder() -> URL {
            let url = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
                .appendingPathComponent("Radiant Arena Maps", isDirectory: true)
            try? FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
            return url
        }

        private func deliverMaps(_ files: [(String, String, Data)], focus: String) {
            var payload: [[String: String]] = []
            for (name, folder, data) in files where data.count > 0 && data.count < 2_000_000 {
                payload.append([
                    "name": name,
                    "folder": folder,
                    "b64": data.base64EncodedString(),
                ])
            }
            guard let body = try? JSONSerialization.data(withJSONObject: payload),
                  let json = String(data: body, encoding: .utf8) else { return }
            let whereTo = focus == "menu" ? "menu" : (focus == "boot" ? "boot" : "forge")
            eval("RA.forge&&RA.forge.install64(\(json),\"\(whereTo)\")")
        }

        // 1.3.18 kept imported maps here. Copy them once into Documents.
        private func legacyMapsDirectory() -> URL {
            FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
                .appendingPathComponent("Radiant Arena/Maps", isDirectory: true)
        }

        private func migrationMarker() -> URL {
            FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
                .appendingPathComponent("Radiant Arena/maps-migrated", isDirectory: false)
        }

        private func migrateLegacyMaps() {
            let marker = migrationMarker()
            if FileManager.default.fileExists(atPath: marker.path) { return }
            let legacy = legacyMapsDirectory()
            let destDir = mapsFolder()
            let urls = (try? FileManager.default.contentsOfDirectory(
                at: legacy,
                includingPropertiesForKeys: nil
            )) ?? []
            var failed = false
            for url in urls where url.pathExtension.lowercased() == "json" {
                let name = url.lastPathComponent
                guard !name.contains("/"), !name.contains("\\") else { continue }
                let dest = destDir.appendingPathComponent(name)
                if FileManager.default.fileExists(atPath: dest.path) { continue }
                do {
                    try FileManager.default.copyItem(at: url, to: dest)
                } catch {
                    failed = true
                }
            }
            if failed { return }
            try? FileManager.default.createDirectory(
                at: marker.deletingLastPathComponent(),
                withIntermediateDirectories: true
            )
            try? Data("1.3.19\n".utf8).write(to: marker, options: .atomic)
        }

        private func publishMaps() {
            migrateLegacyMaps()
            let dir = mapsFolder()
            let urls = (try? FileManager.default.contentsOfDirectory(
                at: dir,
                includingPropertiesForKeys: nil
            )) ?? []
            var files: [(String, String, Data)] = []
            for url in urls where url.pathExtension.lowercased() == "json" {
                if let data = try? Data(contentsOf: url), data.count > 0, data.count < 2_000_000 {
                    files.append((url.lastPathComponent, "documents", data))
                }
            }
            files.sort { $0.0.lowercased() < $1.0.lowercased() }
            deliverMaps(files, focus: "boot")
        }

        private func revealMaps() {
            NSWorkspace.shared.open(mapsFolder())
        }

        private func addForgeFiles(focus: String) {
            guard let window = webView?.window else { return }
            let panel = NSOpenPanel()
            panel.allowedContentTypes = [.json]
            panel.canChooseDirectories = false
            panel.allowsMultipleSelection = true
            panel.title = "Add maps"
            panel.message = "Forge map files. More than one is fine."
            panel.directoryURL = mapsFolder()
            panel.beginSheetModal(for: window) { response in
                guard response == .OK else { return }
                var saved: [(String, String, Data)] = []
                for url in panel.urls {
                    guard let data = try? Data(contentsOf: url), data.count > 0, data.count < 2_000_000 else { continue }
                    saved.append((url.lastPathComponent, "incoming", data))
                }
                self.deliverMaps(saved, focus: focus)
            }
        }

        private func writeForgeFiles(_ files: [[String: Any]]) {
            for row in files {
                guard let name = row["name"] as? String, let json = row["json"] as? String else { continue }
                let dir = mapsFolder()
                guard !name.contains("/"), !name.contains("\\"), name.hasSuffix(".json") else { continue }
                let url = dir.appendingPathComponent(name)
                guard url.deletingLastPathComponent().standardizedFileURL.path == dir.standardizedFileURL.path else { continue }
                try? json.write(to: url, atomically: true, encoding: .utf8)
            }
        }

        private func deleteForgeFile(_ raw: String?, folder _: String?) {
            guard let raw, !raw.isEmpty, !raw.contains("/"), !raw.contains("\\"), raw.hasSuffix(".json") else { return }
            let dir = mapsFolder()
            let url = dir.appendingPathComponent(raw)
            guard url.deletingLastPathComponent().standardizedFileURL.path == dir.standardizedFileURL.path else { return }
            guard FileManager.default.fileExists(atPath: url.path) else { return }
            try? FileManager.default.trashItem(at: url, resultingItemURL: nil)
        }

        private func setCapture(_ on: Bool) {
            capturing = on
            webView?.window?.acceptsMouseMovedEvents = true
            webView?.window?.makeFirstResponder(webView)
            eval("RA.input&&RA.input.setNative(\(on ? "true" : "false"))")
            if on {
                if !cursorHidden {
                    NSCursor.hide()
                    cursorHidden = true
                }
                CGAssociateMouseAndMouseCursorPosition(0)
                startKeyPoll()
            } else {
                stopKeyPoll()
                CGAssociateMouseAndMouseCursorPosition(1)
                if cursorHidden {
                    NSCursor.unhide()
                    cursorHidden = false
                }
            }
        }

        // A dropped keyup leaves WASD true and the marine keeps walking.
        // Poll the keyboard and release only what is up. A synthetic press
        // would dodge (220 ms) or jump.
        private func startKeyPoll() {
            keyPoll?.invalidate()
            let timer = Timer(timeInterval: 0.05, repeats: true) { [weak self] _ in
                self?.pollHeldKeys()
            }
            timer.tolerance = 0.02
            RunLoop.main.add(timer, forMode: .common)
            keyPoll = timer
        }

        private func stopKeyPoll() {
            keyPoll?.invalidate()
            keyPoll = nil
        }

        private func keyIsDown(_ codes: CGKeyCode...) -> Bool {
            for code in codes where CGEventSource.keyState(.hidSystemState, key: code) {
                return true
            }
            return false
        }

        private func noteHardware(_ down: Bool) {
            if down { hardwareTrusted = true }
        }

        private func pollHeldKeys() {
            guard capturing, hardwareTrusted else { return }
            var up: [String] = []
            // Letter and arrow share one name. Release only when both are up.
            if !keyIsDown(13, 126) { up.append("w") }
            if !keyIsDown(0, 123) { up.append("a") }
            if !keyIsDown(1, 125) { up.append("s") }
            if !keyIsDown(2, 124) { up.append("d") }
            if !keyIsDown(49) { up.append(" ") }
            if !keyIsDown(59, 62) { up.append("control") }
            let list = up.map { Self.quote($0) }.joined(separator: ",")
            eval("RA.input&&RA.input.releaseUp&&RA.input.releaseUp([\(list)])")
        }

        private func handle(_ event: NSEvent) -> NSEvent? {
            // Command shortcuts stay with the menu. A key or button that is
            // already down still has to release, or the marine keeps running
            // and the gun keeps firing after a shortcut such as full screen.
            if event.modifierFlags.contains(.command) {
                switch event.type {
                case .keyUp, .leftMouseUp, .rightMouseUp:
                    break
                case .flagsChanged:
                    let control = event.modifierFlags.contains(.control)
                    if control == controlDown { return event }
                default:
                    return event
                }
            }

            switch event.type {
            case .keyDown, .keyUp:
                guard let name = Self.keyName(event) else { return event }
                if event.isARepeat { return capturing ? nil : event }
                let down = event.type == .keyDown
                if capturing {
                    if down { noteHardware(keyIsDown(for: name)) }
                    // W and Up share one name. A key-up only releases it when
                    // the other physical key is up too. The poll cannot press it again.
                    let partnerHeld = !down && keyIsDown(for: name)
                    if !partnerHeld {
                        eval("RA.input&&RA.input.key(\(Self.quote(name)),\(down))")
                    }
                    if name == "escape" && down {
                        setCapture(false)
                    }
                    return nil
                }
                return event

            case .flagsChanged:
                let down = event.modifierFlags.contains(.control)
                if down != controlDown {
                    controlDown = down
                    if capturing {
                        if down { noteHardware(keyIsDown(59, 62)) }
                        eval("RA.input&&RA.input.key(\"control\",\(down))")
                        return nil
                    }
                }
                return capturing ? nil : event

            case .mouseMoved, .leftMouseDragged, .rightMouseDragged, .otherMouseDragged:
                if capturing {
                    pendingDx += Double(event.deltaX)
                    pendingDy += Double(-event.deltaY)
                    queueLook()
                    return nil
                }
                return event

            case .leftMouseDown, .leftMouseUp:
                if capturing {
                    eval("RA.input&&RA.input.button(0,\(event.type == .leftMouseDown))")
                    return nil
                }
                return event

            case .rightMouseDown, .rightMouseUp:
                if capturing {
                    eval("RA.input&&RA.input.button(2,\(event.type == .rightMouseDown))")
                    return nil
                }
                return event

            case .scrollWheel:
                if capturing {
                    eval("RA.input&&RA.input.wheel(\(event.scrollingDeltaY))")
                    return nil
                }
                return event

            default:
                return event
            }
        }

        private func queueLook() {
            guard !lookQueued else { return }
            lookQueued = true
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                self.lookQueued = false
                if !self.capturing {
                    self.pendingDx = 0
                    self.pendingDy = 0
                    return
                }
                let dx = self.pendingDx
                let dy = self.pendingDy
                self.pendingDx = 0
                self.pendingDy = 0
                if dx != 0 || dy != 0 {
                    self.eval("RA.input&&RA.input.look(\(dx),\(dy))")
                }
            }
        }

        private func eval(_ js: String) {
            webView?.evaluateJavaScript(js, completionHandler: nil)
        }

        private static func quote(_ s: String) -> String {
            "\"\(s)\""
        }

        private func keyIsDown(for name: String) -> Bool {
            switch name {
            case "w": return keyIsDown(13, 126)
            case "a": return keyIsDown(0, 123)
            case "s": return keyIsDown(1, 125)
            case "d": return keyIsDown(2, 124)
            case " ": return keyIsDown(49)
            case "control": return keyIsDown(59, 62)
            default: return false
            }
        }

        private static func keyName(_ event: NSEvent) -> String? {
            switch event.keyCode {
            case 13: return "w"
            case 0: return "a"
            case 1: return "s"
            case 2: return "d"
            case 49: return " "
            case 53: return "escape"
            case 48: return "tab"
            case 36, 76: return "enter"
            case 18: return "1"
            case 19: return "2"
            case 20: return "3"
            case 21: return "4"
            case 23: return "5"
            case 22: return "6"
            case 26: return "7"
            case 28: return "8"
            case 25: return "9"
            case 35: return "p"
            case 46: return "m"
            case 126: return "w"
            case 125: return "s"
            case 123: return "a"
            case 124: return "d"
            default:
                if let chars = event.charactersIgnoringModifiers?.lowercased(),
                   let ch = chars.first,
                   ch.isLetter || ch.isNumber {
                    return String(ch)
                }
                return nil
            }
        }
    }
}

final class FocusWebView: WKWebView {
    override var acceptsFirstResponder: Bool { true }

    override func viewDidMoveToWindow() {
        super.viewDidMoveToWindow()
        window?.acceptsMouseMovedEvents = true
        window?.makeFirstResponder(self)
    }

    override func keyDown(with event: NSEvent) {
        super.keyDown(with: event)
    }
}
