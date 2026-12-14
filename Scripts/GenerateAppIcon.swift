#!/usr/bin/env swift
import AppKit
import Foundation
import ImageIO
import UniformTypeIdentifiers

let scriptURL = URL(fileURLWithPath: CommandLine.arguments[0]).standardizedFileURL
let projectRoot = scriptURL.deletingLastPathComponent().deletingLastPathComponent()
let assets = projectRoot.appendingPathComponent("Assets")
try? FileManager.default.createDirectory(at: assets, withIntermediateDirectories: true)

func masterImage() -> CGImage? {
    let png = assets.appendingPathComponent("AppIcon-1024.png")
    if let src = CGImageSourceCreateWithURL(png as CFURL, nil) {
        return CGImageSourceCreateImageAtIndex(src, 0, nil)
    }
    return nil
}

func scaled(_ image: CGImage, size: Int) -> CGImage? {
    let colorSpace = CGColorSpaceCreateDeviceRGB()
    guard let ctx = CGContext(
        data: nil,
        width: size,
        height: size,
        bitsPerComponent: 8,
        bytesPerRow: size * 4,
        space: colorSpace,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else { return nil }
    ctx.interpolationQuality = size > 64 ? .high : .none
    ctx.draw(image, in: CGRect(x: 0, y: 0, width: size, height: size))
    return ctx.makeImage()
}

func writePNG(_ image: CGImage, to url: URL) {
    guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else {
        fatalError("Could not create PNG destination")
    }
    CGImageDestinationAddImage(dest, image, nil)
    CGImageDestinationFinalize(dest)
}

guard let master = masterImage() else {
    fputs("error: Assets/AppIcon-1024.png missing\n", stderr)
    exit(1)
}

let iconset = assets.appendingPathComponent("AppIcon.iconset")
try? FileManager.default.removeItem(at: iconset)
try FileManager.default.createDirectory(at: iconset, withIntermediateDirectories: true)

let atRetina = "@" + "2x.png"
let sizes: [(Int, String)] = [
    (16, "icon_16x16.png"),
    (32, "icon_16x16" + atRetina),
    (32, "icon_32x32.png"),
    (64, "icon_32x32" + atRetina),
    (128, "icon_128x128.png"),
    (256, "icon_128x128" + atRetina),
    (256, "icon_256x256.png"),
    (512, "icon_256x256" + atRetina),
    (512, "icon_512x512.png"),
    (1024, "icon_512x512" + atRetina),
]

for (size, name) in sizes {
    guard let img = scaled(master, size: size) else { fatalError("scale failed \(size)") }
    writePNG(img, to: iconset.appendingPathComponent(name))
}

let icns = assets.appendingPathComponent("AppIcon.icns")
let proc = Process()
proc.executableURL = URL(fileURLWithPath: "/usr/bin/iconutil")
proc.arguments = ["-c", "icns", iconset.path, "-o", icns.path]
try proc.run()
proc.waitUntilExit()
guard proc.terminationStatus == 0 else {
    fputs("warning: iconutil failed (status \(proc.terminationStatus))\n", stderr)
    exit(0)
}
print("Wrote \(icns.path)")
