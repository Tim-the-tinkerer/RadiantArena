import AppKit
import SwiftUI

@main
struct MainEntry {
    static func main() {
        let app = NSApplication.shared
        let delegate = AppDelegate.shared
        app.delegate = delegate
        app.setActivationPolicy(.regular)
        app.appearance = NSAppearance(named: .darkAqua)
        app.run()
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    static let shared = AppDelegate()

    private var window: NSWindow?

    private let minSize = NSSize(width: 1024, height: 680)
    private let defaultSize = NSSize(width: 1440, height: 900)

    private override init() {
        super.init()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        buildMainMenu()
        showMainWindow()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !flag {
            showMainWindow()
        } else {
            window?.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
        }
        return true
    }

    private func showMainWindow() {
        if let window {
            window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
            return
        }

        let rootView = ContentView()
            .frame(minWidth: minSize.width, minHeight: minSize.height)

        let hosting = NSHostingView(rootView: rootView)
        hosting.frame = NSRect(origin: .zero, size: defaultSize)

        let window = NSWindow(
            contentRect: NSRect(origin: .zero, size: defaultSize),
            styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
            backing: .buffered,
            defer: false
        )
        window.title = "Radiant Arena"
        window.titlebarAppearsTransparent = true
        window.titleVisibility = .hidden
        window.backgroundColor = NSColor(calibratedRed: 0.03, green: 0.04, blue: 0.06, alpha: 1)
        window.isMovableByWindowBackground = false
        window.contentView = hosting
        window.setContentSize(defaultSize)
        window.contentMinSize = minSize
        window.isRestorable = true
        window.setFrameAutosaveName("RadiantArenaMain.v1")
        window.center()
        window.isReleasedWhenClosed = false
        window.acceptsMouseMovedEvents = true
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        self.window = window
    }

    private func buildMainMenu() {
        let mainMenu = NSMenu()

        let appMenuItem = NSMenuItem()
        mainMenu.addItem(appMenuItem)
        let appMenu = NSMenu(title: "Radiant Arena")
        appMenuItem.submenu = appMenu

        let aboutItem = appMenu.addItem(
            withTitle: "About Radiant Arena",
            action: #selector(showAbout(_:)),
            keyEquivalent: ""
        )
        aboutItem.target = self

        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(
            withTitle: "Hide Radiant Arena",
            action: #selector(NSApplication.hide(_:)),
            keyEquivalent: "h"
        )
        let hideOthers = appMenu.addItem(
            withTitle: "Hide Others",
            action: #selector(NSApplication.hideOtherApplications(_:)),
            keyEquivalent: "h"
        )
        hideOthers.keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(
            withTitle: "Show All",
            action: #selector(NSApplication.unhideAllApplications(_:)),
            keyEquivalent: ""
        )
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(
            withTitle: "Quit Radiant Arena",
            action: #selector(NSApplication.terminate(_:)),
            keyEquivalent: "q"
        )

        let viewMenuItem = NSMenuItem()
        mainMenu.addItem(viewMenuItem)
        let viewMenu = NSMenu(title: "View")
        viewMenuItem.submenu = viewMenu
        viewMenu.addItem(
            withTitle: "Enter Full Screen",
            action: #selector(NSWindow.toggleFullScreen(_:)),
            keyEquivalent: "f"
        )

        let helpMenuItem = NSMenuItem()
        mainMenu.addItem(helpMenuItem)
        let helpMenu = NSMenu(title: "Help")
        helpMenuItem.submenu = helpMenu
        let controls = helpMenu.addItem(
            withTitle: "Controls",
            action: #selector(showControls(_:)),
            keyEquivalent: "?"
        )
        controls.target = self
        NSApp.helpMenu = helpMenu

        let windowMenuItem = NSMenuItem()
        mainMenu.addItem(windowMenuItem)
        let windowMenu = NSMenu(title: "Window")
        windowMenuItem.submenu = windowMenu
        windowMenu.addItem(
            withTitle: "Close",
            action: #selector(NSWindow.performClose(_:)),
            keyEquivalent: "w"
        )
        windowMenu.addItem(
            withTitle: "Minimize",
            action: #selector(NSWindow.performMiniaturize(_:)),
            keyEquivalent: "m"
        )
        windowMenu.addItem(
            withTitle: "Zoom",
            action: #selector(NSWindow.performZoom(_:)),
            keyEquivalent: ""
        )
        windowMenu.addItem(NSMenuItem.separator())
        windowMenu.addItem(
            withTitle: "Bring All to Front",
            action: #selector(NSApplication.arrangeInFront(_:)),
            keyEquivalent: ""
        )
        NSApp.windowsMenu = windowMenu

        NSApp.mainMenu = mainMenu
    }

    @objc private func showAbout(_ sender: Any?) {
        let info = Bundle.main.infoDictionary
        let version = info?["CFBundleShortVersionString"] as? String ?? "1.3.3"
        let build = info?["CFBundleVersion"] as? String ?? "21"
        var options: [NSApplication.AboutPanelOptionKey: Any] = [
            .applicationName: "Radiant Arena",
            .version: version,
            .applicationVersion: "Version \(version) (\(build))",
            .credits: NSAttributedString(
                string: """
                A fast arena deathmatch shooter.

                Four maps, bots, and a full weapon rack — WebGL
                with colored lighting and additive combat FX.

                Esc / P opens the in-game menu.
                MAIN MENU returns to the lobby. QUIT GAME exits.

                Landing a hit marks the crosshair and prints damage
                on the target. A living opponent's frag holds their view.
                A rocket from a dead shooter keeps yours.
                Rocket splash hits a fighter next to the blast.
                A wall between you and the blast blocks it.

                The lobby, Foundry, Aether, Warehouse, and Carrier
                each have their own score.

                Floors and walls stay sharp as you move. The sky is a full dome.

                On Warehouse the belt hits, the gantry load can be shot down,
                and the hoist knocks the loft lip when it arrives.

                On Aether the side tower doors are a walk in.
                The gold plates are the jump pads.

                The lobby mutator is Off, Instagib, Rail, or Low G.
                Instagib is a click-fire rail. Low G lightens the fall.

                Capture the flag sits beside deathmatch.
                You are blue. Bring the enemy flag home.
                Bots start from a waypoint they can see,
                so a wall does not pin them.

                DM-Carrier is a ship. Drop the bay field with F,
                or shoot the switch. The core burns. Bots use the field
                and raise it again once the bay is empty, including in capture.
                The reactor deck is solid. Space is the shuttle bay.

                The Rail, the Mega, and the Nova announce a second
                before they return.

                MAP FORGE in the lobby builds a map by dragging
                floors, walls, stairs, and items. No code.
                Saved maps join the map row. SAVE A COPY keeps a file.
                A map needs a spawn. One flag is kept.

                A hurt bot leaves a full armor plate.
                A hoist ride ends with that life.
                A denied hit does not shove. Your own rocket still jumps.
                An empty gun falls back to the Gauntlet.
                The fat sludge glob covers its puddle.
                FIRST BLOOD is once a match.
                A self-frag that spends the winning point
                does not end the match.
                A Command shortcut releases the key you let go.

                Lava names the pit. A death you charge to yourself
                costs a frag. Switching away pauses the match.

                Original work. Not affiliated with Epic Games.
                """,
                attributes: [
                    .font: NSFont.systemFont(ofSize: NSFont.smallSystemFontSize),
                    .foregroundColor: NSColor.secondaryLabelColor,
                ]
            ),
        ]
        if let icon = NSApp.applicationIconImage {
            options[.applicationIcon] = icon
        }
        NSApp.orderFrontStandardAboutPanel(options: options)
        NSApp.activate(ignoringOtherApps: true)
    }

    @objc private func showControls(_ sender: Any?) {
        let alert = NSAlert()
        alert.messageText = "Radiant Arena Controls"
        alert.informativeText = """
        Move            W A S D or arrows
        Look            Mouse
        Jump            Space
        Dodge           Double-tap W A S D
        Crouch          Control
        Fire            Left mouse
        Alt-fire        Right mouse (Ion Rail zoom)
        Weapons         1–9 or mouse wheel
        Scoreboard      Tab
        Bay field       F at the carrier console, or shoot the switch
        Leave the app   Pauses the match and releases the mouse
        Command         Menu shortcuts still release the key you let go
        In-game menu    Esc or P
        Resume          Esc, P, Enter, or RESUME MATCH
        Main menu       M, or MAIN MENU on the pause screen
        Quit            QUIT GAME on the pause screen or lobby
        Map Forge       MAP FORGE in the lobby. Drag pieces. No code.
        """
        alert.alertStyle = .informational
        alert.addButton(withTitle: "OK")
        if let window {
            alert.beginSheetModal(for: window)
        } else {
            alert.runModal()
        }
    }
}
