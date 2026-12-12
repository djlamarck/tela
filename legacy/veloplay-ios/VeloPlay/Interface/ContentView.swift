import SwiftUI
import UniformTypeIdentifiers

struct ContentView: View {
    @StateObject private var library = VideoLibrary()
    @State private var importing = false

    var body: some View {
        NavigationStack {
            Group {
                if library.videos.isEmpty {
                    Text("Nenhum vídeo ainda.\nToque em Importar e escolha um arquivo.")
                        .multilineTextAlignment(.center)
                        .foregroundStyle(.secondary)
                } else {
                    List {
                        ForEach(library.videos) { video in
                            NavigationLink(video.name) {
                                PlayerView(url: video.url)
                            }
                        }
                        .onDelete { offsets in
                            library.delete(at: offsets)
                        }
                    }
                }
            }
            .navigationTitle("Velo Play")
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button("Importar") { importing = true }
                }
            }
            .fileImporter(isPresented: $importing, allowedContentTypes: [.movie, .mpeg4Movie, .quickTimeMovie], allowsMultipleSelection: true) { result in
                if case .success(let urls) = result {
                    library.importFiles(urls)
                }
            }
            .onAppear { library.refresh() }
        }
    }
}
