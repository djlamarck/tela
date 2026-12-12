import SwiftUI
import UIKit
import AVKit

struct PlayerView: View {
    let url: URL

    var body: some View {
        VideoPlayerView(url: url)
            .ignoresSafeArea()
    }
}

private struct VideoPlayerView: UIViewControllerRepresentable {
    let url: URL

    func makeUIViewController(context: Context) -> AVPlayerViewController {
        let controller = AVPlayerViewController()
        controller.player = AVPlayer(url: url)
        return controller
    }

    func updateUIViewController(_ controller: AVPlayerViewController, context: Context) {}
}
