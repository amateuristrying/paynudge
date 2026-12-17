import SwiftUI
import WebKit

@main struct PayNudge: App {
    var body: some Scene {
        WindowGroup { Workspace().tint(Color(red: 0.41, green: 0.26, blue: 0.96)) }
    }
}

struct Workspace: UIViewRepresentable {
    func makeCoordinator() -> Navigation { Navigation() }

    func makeUIView(context: Context) -> WKWebView {
        let web = WKWebView()
        web.navigationDelegate = context.coordinator
        web.allowsBackForwardNavigationGestures = true
        web.scrollView.contentInsetAdjustmentBehavior = .never
        if let server = Bundle.main.object(forInfoDictionaryKey: "WorkspaceOrigin") as? String,
           let url = URL(string: server + "/login"), url.scheme == "https" {
            context.coordinator.server = url.host
            web.load(URLRequest(url: url))
        } else if let file = Bundle.main.url(forResource: "PayNudge", withExtension: "html"),
                  let url = URL(string: file.absoluteString + "#register") {
            web.loadFileURL(url, allowingReadAccessTo: file)
        }
        return web
    }
    func updateUIView(_ view: WKWebView, context: Context) {}

    final class Navigation: NSObject, WKNavigationDelegate {
        var server: String?
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url else { decisionHandler(.cancel); return }
            if (url.isFileURL && server == nil) || (url.scheme == "https" && url.host == server) {
                decisionHandler(.allow)
            } else {
                if url.scheme == "https", ["checkout.stripe.com", "billing.stripe.com"].contains(url.host ?? "") {
                    UIApplication.shared.open(url)
                }
                decisionHandler(.cancel)
            }
        }
    }
}
