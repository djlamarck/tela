// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "VeloPlay",
    targets: [
        .executableTarget(name: "VeloPlayApp", dependencies: [.target(name: "Interface")], path: "App"),
        .target(name: "Interface", path: "Interface"),
        .target(name: "Network", path: "Network"),
        .target(name: "Models", path: "Models"),
        .target(name: "Player", path: "Player"),
        .target(name: "Storage", path: "Storage"),
        .target(name: "Utilities", path: "Utilities")
    ]
)
