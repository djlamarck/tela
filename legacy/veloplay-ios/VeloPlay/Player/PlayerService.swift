import Foundation
import AVFoundation

protocol PlayerService {
    func play(url: URL)
}

struct AVFoundationPlayerService: PlayerService {
    func play(url: URL) {
        let player = AVPlayer(url: url)
        player.play()
    }
}
