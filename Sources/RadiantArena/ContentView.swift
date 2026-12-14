import SwiftUI

struct ContentView: View {
    var body: some View {
        ZStack(alignment: .topLeading) {
            Color(red: 0.03, green: 0.04, blue: 0.06)
                .ignoresSafeArea()
            GameWebView()
                .ignoresSafeArea()
            WindowDragRegion()
                .frame(width: 88, height: 44)
        }
        .preferredColorScheme(.dark)
    }
}

struct WindowDragRegion: NSViewRepresentable {
    func makeNSView(context: Context) -> DragRegionView {
        DragRegionView()
    }

    func updateNSView(_ nsView: DragRegionView, context: Context) {}
}

final class DragRegionView: NSView {
    override var mouseDownCanMoveWindow: Bool { true }

    override func hitTest(_ point: NSPoint) -> NSView? {
        self
    }

    override func mouseDown(with event: NSEvent) {
        window?.performDrag(with: event)
    }
}
