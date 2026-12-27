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
        .systemLibrary(name: "COpenSSL", pkgConfig: "libcrypto", providers: [.apt(["libssl-dev"])]),
        .target(
            name: "YorushikaCore",
            dependencies: [.target(name: "COpenSSL", condition: .when(platforms: [.linux]))],
            path: "Sources/YorushikaCore"
        ),
        .testTarget(
            name: "YorushikaCoreTests",
            dependencies: ["YorushikaCore"],
            path: "Tests/YorushikaCoreTests"
        ),
    ]
)
