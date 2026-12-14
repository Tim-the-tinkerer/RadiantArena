// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "RadiantArena",
    platforms: [.macOS(.v13)],
    products: [
        .executable(name: "RadiantArena", targets: ["RadiantArena"]),
    ],
    targets: [
        .executableTarget(
            name: "RadiantArena",
            path: "Sources/RadiantArena",
            resources: [
                .copy("Web"),
            ]
        ),
    ]
)
