import Foundation
import SwiftUI

struct VideoFile: Identifiable {
    let url: URL
    var id: URL { url }
    var name: String { url.lastPathComponent }
}

@MainActor
final class VideoLibrary: ObservableObject {
    @Published private(set) var videos: [VideoFile] = []

    private var directory: URL {
        let base = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        return base.appendingPathComponent("Videos", isDirectory: true)
    }

    func refresh() {
        let fm = FileManager.default
        try? fm.createDirectory(at: directory, withIntermediateDirectories: true)
        let exts = ["mp4", "mov", "m4v", "m3u8"]
        let files = (try? fm.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)) ?? []
        videos = files.filter { exts.contains($0.pathExtension.lowercased()) }
            .sorted { $0.lastPathComponent < $1.lastPathComponent }
            .map { VideoFile(url: $0) }
    }

    func importFiles(_ urls: [URL]) {
        let fm = FileManager.default
        try? fm.createDirectory(at: directory, withIntermediateDirectories: true)
        for url in urls {
            let scoped = url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            var dest = directory.appendingPathComponent(url.lastPathComponent)
            if fm.fileExists(atPath: dest.path) {
                let stem = url.deletingPathExtension().lastPathComponent
                let ext = url.pathExtension
                dest = directory.appendingPathComponent("\(stem)-\(UUID().uuidString.prefix(6)).\(ext)")
            }
            try? fm.copyItem(at: url, to: dest)
        }
        refresh()
    }

    func delete(at offsets: IndexSet) {
        for index in offsets {
            try? FileManager.default.removeItem(at: videos[index].url)
        }
        refresh()
    }
}
