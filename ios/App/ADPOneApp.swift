import SwiftUI
import WebKit
import WidgetKit
import UserNotifications

@main
struct ADPOneApp: App {
    @StateObject private var workspace = Workspace()
    var body: some Scene {
        WindowGroup {
            WebWorkspace(workspace: workspace)
                .onOpenURL { url in
                    guard url.scheme == "adpone", let route = url.host,
                          ["home", "calendar", "training", "notifications", "my-tasks", "my-tasks-habits", "academics"].contains(route) else { return }
                    workspace.open(route)
                }
        }
    }
}

@MainActor
final class Workspace: NSObject, ObservableObject, WKNavigationDelegate, WKScriptMessageHandler, UNUserNotificationCenterDelegate {
    private let host = Bundle.main.object(forInfoDictionaryKey: "ADPSiteHost") as? String ?? ""
    private(set) lazy var web: WKWebView = {
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "adpReminders")
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = self
        return view
    }()
    override init() {
        super.init()
        UNUserNotificationCenter.current().delegate = self
    }
    func open(_ route: String) {
        guard let url = URL(string: "https://" + host + "/#" + route) else { return }
        web.load(URLRequest(url: url))
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if url.scheme == "https" && url.host == host && (url.port == nil || url.port == 443) {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
            if action.navigationType == .linkActivated && url.scheme == "https" { UIApplication.shared.open(url) }
        }
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.host == host,
              message.frameInfo.securityOrigin.protocol == "https",
              let body = message.body as? [String: Any] else { return }
        if body["action"] as? String == "widgets" {
            guard let group = Bundle.main.object(forInfoDictionaryKey: "ADPAppGroup") as? String,
                  let defaults = UserDefaults(suiteName: group),
                  let values = body["summary"] as? [String: String] else { return }
            let permitted = Set(["event", "tasks", "habits", "study", "expires"])
            let clean = values.filter { permitted.contains($0.key) && $0.value.count <= 100 }
            if defaults.dictionary(forKey: "summary") as? [String: String] != clean {
                defaults.set(clean, forKey: "summary")
                WidgetCenter.shared.reloadAllTimelines()
            }
            return
        }
        let center = UNUserNotificationCenter.current()
        if body["action"] as? String == "permission" {
            center.requestAuthorization(options: [.alert, .sound]) { _, _ in }
            return
        }
        guard body["action"] as? String == "replace", let times = body["times"] as? [Double] else { return }
        center.removeAllPendingNotificationRequests()
        if times.isEmpty { center.removeAllDeliveredNotifications() }
        for time in times.prefix(48) {
            let delay = time / 1000 - Date().timeIntervalSince1970
            guard delay > 1 && delay < 172801 else { continue }
            let content = UNMutableNotificationContent()
            content.title = "ADP One"
            content.body = "Open your workspace to view your reminder."
            if body["sound"] as? Bool == true { content.sound = .default }
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: delay, repeats: false)
            center.add(UNNotificationRequest(identifier: String(time), content: content, trigger: trigger))
        }
    }
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                             withCompletionHandler completion: @escaping () -> Void) {
        Task { @MainActor in self.open("notifications"); completion() }
    }
}

struct WebWorkspace: UIViewRepresentable {
    let workspace: Workspace
    func makeUIView(context: Context) -> WKWebView {
        if workspace.web.url == nil { workspace.open("home") }
        return workspace.web
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
