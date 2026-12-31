import UIKit
import WebKit

/// Coquille WKWebView : charge l'interface Searchee embarquée
/// (www/index.html, mêmes fichiers que l'extension, synchronisés par
/// sync-web.py) et branche le pont natif. Les liens externes
/// s'ouvrent dans l'app officielle si installée, sinon Safari —
/// jamais de navigateur interne imposé, comme sur Android.
final class ViewController: UIViewController {
    private var webView: WKWebView!
    private let pont = PontNatif()
    private var partageEnAttente: [String: Any]?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "FondSearchee") ?? .black

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        // Pont JS -> natif (window.webkit.messageHandlers.searchee).
        // Retrait explicite dans deinit via le contrôleur de contenu
        // pour éviter le cycle de rétention classique.
        config.userContentController.add(pont, name: "searchee")
        // Signale la plateforme avant tout script de la page.
        config.userContentController.addUserScript(WKUserScript(
            source: "window.__searcheePlateforme='ios';",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))

        webView = WKWebView(frame: view.bounds, configuration: config)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.isOpaque = false
        webView.backgroundColor = .clear
        view.addSubview(webView)

        pont.webView = webView
        pont.presentateur = self

        NotificationCenter.default.addObserver(
            self, selector: #selector(jetonPushRecu(_:)),
            name: .searcheeJetonPush, object: nil)
        NotificationCenter.default.addObserver(
            self, selector: #selector(partageEntrant(_:)),
            name: .searcheePartageEntrant, object: nil)

        chargerInterface()
    }

    deinit {
        webView?.configuration.userContentController
            .removeScriptMessageHandler(forName: "searchee")
    }

    private func chargerInterface() {
        guard let dossier = Bundle.main.url(forResource: "www", withExtension: nil)
        else {
            afficherErreur("Interface introuvable dans l'application. "
                           + "Relancez sync-web.py puis reconstruisez.")
            return
        }
        let index = dossier.appendingPathComponent("index.html")
        webView.loadFileURL(index, allowingReadAccessTo: dossier)
    }

    private func afficherErreur(_ message: String) {
        let etiquette = UILabel(frame: view.bounds.insetBy(dx: 24, dy: 24))
        etiquette.numberOfLines = 0
        etiquette.textAlignment = .center
        etiquette.textColor = .white
        etiquette.text = message
        view.addSubview(etiquette)
    }

    @objc private func jetonPushRecu(_ notification: Notification) {
        guard let jeton = notification.userInfo?["jeton"] as? String else { return }
        let jetonJS = (try? JSONSerialization.data(withJSONObject: [jeton]))
            .flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
        pont.evalJS("window.__searcheePushJeton && "
                    + "window.__searcheePushJeton(\(jetonJS)[0])")
    }

    /// Partage entrant : extension de partage ou lien searchee://.
    /// Transmis à l'interface par l'événement searchee-partage
    /// (window.__searcheePartage), une fois la page chargée.
    @objc private func partageEntrant(_ notification: Notification) {
        guard let donnees = notification.userInfo as? [String: Any] else { return }
        partageEnAttente = donnees
        transmettrePartage()
    }

    private func transmettrePartage() {
        guard let donnees = partageEnAttente, !webView.isLoading,
              let json = try? JSONSerialization.data(withJSONObject: donnees),
              let texte = String(data: json, encoding: .utf8) else { return }
        partageEnAttente = nil
        pont.evalJS("window.__searcheePartage && window.__searcheePartage(\(texte))")
    }
}

extension ViewController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        transmettrePartage()
        if let jeton = Notifications.jeton {
            jetonPushRecu(Notification(name: .searcheeJetonPush,
                                       userInfo: ["jeton": jeton]))
        }
    }

    func webView(_ webView: WKWebView,
                 decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        // Pages embarquées et contenus internes : dans la coquille.
        if url.isFileURL || ["about", "data", "blob"].contains(url.scheme ?? "") {
            decisionHandler(.allow)
            return
        }
        // Connexion messagerie / paiement / annonce : app officielle
        // si installée, sinon Safari. Jamais de re-connexion forcée
        // dans un navigateur interne.
        if navigationAction.navigationType == .linkActivated
            || navigationAction.targetFrame == nil {
            UIApplication.shared.open(url, options: [:], completionHandler: nil)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView,
                 didFailProvisionalNavigation navigation: WKNavigation!,
                 withError error: Error) {
        // Échec de chargement d'une page externe interceptée : on ne
        // casse pas l'interface locale pour autant.
        if webView.url == nil { chargerInterface() }
    }
}

extension ViewController: WKUIDelegate {
    /// window.open / target=_blank : ouverture externe (app officielle
    /// ou Safari), pas de seconde WebView.
    func webView(_ webView: WKWebView,
                 createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction,
                 windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url, !url.isFileURL {
            UIApplication.shared.open(url, options: [:], completionHandler: nil)
        }
        return nil
    }

    func webView(_ webView: WKWebView,
                 runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping () -> Void) {
        let alerte = UIAlertController(title: "Searchee", message: message,
                                       preferredStyle: .alert)
        alerte.addAction(UIAlertAction(title: "OK", style: .default) { _ in
            completionHandler()
        })
        present(alerte, animated: true)
    }

    func webView(_ webView: WKWebView,
                 runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (Bool) -> Void) {
        let alerte = UIAlertController(title: "Searchee", message: message,
                                       preferredStyle: .alert)
        alerte.addAction(UIAlertAction(title: "Annuler", style: .cancel) { _ in
            completionHandler(false)
        })
        alerte.addAction(UIAlertAction(title: "OK", style: .default) { _ in
            completionHandler(true)
        })
        present(alerte, animated: true)
    }
}
