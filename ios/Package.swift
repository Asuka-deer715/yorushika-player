// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "YorushikaCore",
    platforms: [
        .iOS(.v17),
        .macOS(.v14),
    ],
    products: [
        .library(
            name: "YorushikaCore",
            targets: ["YorushikaCore"]
        ),
    ],
    targets: [
        .target(
            name: "YorushikaCore",
            path: "Sources/YorushikaCore"
        ),
        .testTarget(
            name: "YorushikaCoreTests",
            dependencies: ["YorushikaCore"],
            path: "Tests/YorushikaCoreTests"
        ),
    ]
)
