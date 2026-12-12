import SwiftUI

@main
struct TELAApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
                .preferredColorScheme(.dark)
                .tint(Color(red: 1, green: 0.23, blue: 0.36))
        }
    }
}
