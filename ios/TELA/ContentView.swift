import SwiftUI
import WebKit

struct ContentView: View {
    @State private var reloadID = UUID()
    @State private var failed = false
    @State private var home = ContentView.freshHome()

    private static func freshHome() -> URL {
        URL(string: "https://djlamarck.github.io/tela/?v=\(Int(Date().timeIntervalSince1970))")!
    }
    private let bg = Color(red: 0.043, green: 0.051, blue: 0.071)

    var body: some View {
        ZStack {
            bg.ignoresSafeArea()
            WebView(url: home, failed: $failed)
                .id(reloadID)
                .ignoresSafeArea(edges: .bottom)
            if failed {
                VStack(spacing: 14) {
                    Image(systemName: "wifi.exclamationmark")
                        .font(.system(size: 44, weight: .light))
                    Text("Sem conexão")
                        .font(.title3.weight(.semibold))
                    Text("Verifique a internet e tente de novo.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                    Button("Tentar de novo") {
                        failed = false
                        home = Self.freshHome()
                        reloadID = UUID()
                    }
                    .buttonStyle(.borderedProminent)
                }
                .padding(24)
                .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 16))
            }
        }
    }
}

struct WebView: UIViewRepresentable {
    let url: URL
    @Binding var failed: Bool

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsAirPlayForMediaPlayback = true
        config.allowsPictureInPictureMediaPlayback = true
        if #available(iOS 15.4, *) {
            config.preferences.isElementFullscreenEnabled = true
        }
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.allowsBackForwardNavigationGestures = true
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 0.043, green: 0.051, blue: 0.071, alpha: 1)
        web.scrollView.backgroundColor = web.backgroundColor
        let refresh = UIRefreshControl()
        refresh.tintColor = .white
        refresh.addTarget(context.coordinator, action: #selector(Coordinator.refresh), for: .valueChanged)
        web.scrollView.refreshControl = refresh
        context.coordinator.web = web
        web.load(URLRequest(url: url))
        return web
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        var parent: WebView
        weak var web: WKWebView?

        init(_ parent: WebView) { self.parent = parent }

        @objc func refresh() { web?.reload() }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            webView.scrollView.refreshControl?.endRefreshing()
            parent.failed = false
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            webView.scrollView.refreshControl?.endRefreshing()
            parent.failed = true
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let target = navigationAction.request.url else {
                decisionHandler(.allow)
                return
            }
            let internalHost = target.host == "djlamarck.github.io"
            if navigationAction.targetFrame == nil || !internalHost {
                if ["http", "https"].contains(target.scheme ?? "") {
                    UIApplication.shared.open(target)
                }
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
        }
    }
}
