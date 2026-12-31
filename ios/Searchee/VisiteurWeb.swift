import Foundation
import UIKit
import WebKit

/// Visites réelles en WKWebView invisible, comme l'onglet arrière-plan
/// de l'extension et la WebView séparée d'Android : même
/// WKWebsiteDataStore que l'app (session officielle de l'utilisateur,
/// cookies partagés), une visite à la fois (file série), extraction par
/// les mêmes fonctions JS que l'extension (www/*-extract.js, générés
/// par sync-web.py depuis extension/background.js).
/// Captcha / blocage : l'extracteur le signale, on s'arrête honnêtement,
/// aucune tentative de contournement.
final class VisiteurWeb: NSObject {
    static let partage = VisiteurWeb()

    private var file: [() -> Void] = []
    private var enCours = false
    private var webView: WKWebView?
    private var minuteur: Timer?
    private var essaisVides = 0

    private override init() { super.init() }

    /// Charge `url`, évalue `script` (doit renvoyer une chaîne JSON)
    /// toutes les 700 ms jusqu'à ce que `satisfait` accepte le résultat
    /// ou que le délai expire. `completion` reçoit le dernier résultat
    /// (dictionnaire vide si rien n'a pu être lu).
    func visiter(url: URL, delaiMs: Int, script: String,
                 satisfait: @escaping ([String: Any]) -> Bool,
                 completion: @escaping ([String: Any]) -> Void) {
        let tache: () -> Void = { [weak self] in
            self?.executer(url: url, delaiMs: delaiMs, script: script,
                           satisfait: satisfait, completion: completion)
        }
        DispatchQueue.main.async {
            self.file.append(tache)
            self.lancerSuivante()
        }
    }

    private func lancerSuivante() {
        guard !enCours, !file.isEmpty else { return }
        enCours = true
        file.removeFirst()()
    }

    private func executer(url: URL, delaiMs: Int, script: String,
                          satisfait: @escaping ([String: Any]) -> Bool,
                          completion: @escaping ([String: Any]) -> Void) {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        let web = WKWebView(
            frame: CGRect(x: 0, y: 0, width: 390, height: 844),
            configuration: config)
        web.customUserAgent = PontNatif.agentUtilisateur
        web.isHidden = true
        web.navigationDelegate = self
        webView = web
        // Dans la hiérarchie (masquée) pour que les timers de la page
        // tournent comme dans un vrai onglet.
        UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap { $0.windows }
            .first { $0.isKeyWindow }?
            .addSubview(web)

        var termine = false
        var dernier: [String: Any] = [:]
        essaisVides = 0
        let finir: ([String: Any]) -> Void = { [weak self] resultat in
            guard !termine else { return }
            termine = true
            self?.minuteur?.invalidate()
            self?.minuteur = nil
            web.stopLoading()
            web.load(URLRequest(url: URL(string: "about:blank")!))
            web.removeFromSuperview()
            if self?.webView === web { self?.webView = nil }
            self?.enCours = false
            completion(resultat)
            self?.lancerSuivante()
        }

        web.load(URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData,
                            timeoutInterval: 20))

        let limite = Date().addingTimeInterval(Double(delaiMs) / 1000)
        minuteur = Timer.scheduledTimer(withTimeInterval: 0.7, repeats: true) { [weak self] _ in
            guard let self, !termine else { return }
            if Date() >= limite {
                finir(dernier)
                return
            }
            web.evaluateJavaScript(script) { valeur, _ in
                guard !termine,
                      let texte = valeur as? String,
                      let donnees = texte.data(using: .utf8),
                      let objet = try? JSONSerialization.jsonObject(with: donnees),
                      let dico = objet as? [String: Any] else {
                    if Date() >= limite { finir(dernier) }
                    return
                }
                dernier = dico
                if satisfait(dico) {
                    finir(dico)
                } else if dico["bloque"] as? Bool == true {
                    finir(dico)
                } else {
                    self.essaisVides += 1
                    // Page chargée mais vraiment rien après 3 lectures
                    // espacées : on rend la main sans brûler le délai.
                    if self.essaisVides >= 6, Date() > limite.addingTimeInterval(-2) {
                        finir(dico)
                    }
                }
            }
        }
    }

    /// Contenu d'un extracteur www/*.js + appel renvoyant du JSON.
    static func scriptExtracteur(fichier: String, appel: String) -> String? {
        guard let dossier = Bundle.main.url(forResource: "www", withExtension: nil),
              let code = try? String(
                contentsOf: dossier.appendingPathComponent(fichier),
                encoding: .utf8) else { return nil }
        return "(function(){ try { \(code)\n return JSON.stringify(\(appel)); }"
            + " catch(e) { return JSON.stringify({erreur: String(e)}); } })()"
    }
}

extension VisiteurWeb: WKNavigationDelegate {
    func webView(_ webView: WKWebView,
                 decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        // La visite invisible reste sur le web http(s) ; aucun lien
        // applicatif externe ne doit s'ouvrir depuis l'arrière-plan.
        if let scheme = navigationAction.request.url?.scheme,
           scheme != "http", scheme != "https", scheme != "about" {
            decisionHandler(.cancel)
        } else {
            decisionHandler(.allow)
        }
    }
}
