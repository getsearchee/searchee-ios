import UIKit
import UniformTypeIdentifiers

/// Extension de partage « Analyser avec Searchee » : depuis n'importe
/// quelle app (Leboncoin, Vinted, Safari…), partage une annonce vers
/// Searchee. Dépose l'URL dans l'App Group si disponible, puis ouvre
/// l'app via searchee://analyser?url=… (le lien suffit à lui seul,
/// l'App Group exige un compte Apple Developer payant).
final class ShareViewController: UIViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        extrairePartage { [weak self] url, texte in
            self?.ouvrirSearchee(url: url, texte: texte)
        }
    }

    private func extrairePartage(
        completion: @escaping (String?, String?) -> Void
    ) {
        guard let item = extensionContext?.inputItems.first
                as? NSExtensionItem,
              let fournisseurs = item.attachments, !fournisseurs.isEmpty
        else {
            completion(nil, nil)
            return
        }
        var urlTrouvee: String?
        var texteTrouve: String? = item.attributedContentText?.string
        let groupe = DispatchGroup()
        for fournisseur in fournisseurs {
            if fournisseur.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
                groupe.enter()
                fournisseur.loadItem(forTypeIdentifier: UTType.url.identifier,
                                     options: nil) { valeur, _ in
                    if let url = valeur as? URL { urlTrouvee = url.absoluteString }
                    groupe.leave()
                }
            } else if fournisseur.hasItemConformingToTypeIdentifier(
                        UTType.plainText.identifier) {
                groupe.enter()
                fournisseur.loadItem(forTypeIdentifier: UTType.plainText.identifier,
                                     options: nil) { valeur, _ in
                    if let texte = valeur as? String {
                        texteTrouve = texte
                        if urlTrouvee == nil,
                           let detecteur = try? NSDataDetector(
                            types: NSTextCheckingResult.CheckingType.link.rawValue),
                           let lien = detecteur.firstMatch(
                            in: texte,
                            range: NSRange(texte.startIndex..., in: texte))?.url {
                            urlTrouvee = lien.absoluteString
                        }
                    }
                    groupe.leave()
                }
            }
        }
        groupe.notify(queue: .main) { completion(urlTrouvee, texteTrouve) }
    }

    private func ouvrirSearchee(url: String?, texte: String?) {
        var donnees: [String: String] = [:]
        if let url { donnees["url"] = url }
        if let texte { donnees["texte"] = String(texte.prefix(500)) }
        if let groupe = UserDefaults(suiteName: "group.fr.searchee.app") {
            groupe.set(donnees, forKey: "searchee-partage")
        }
        var composants = URLComponents()
        composants.scheme = "searchee"
        composants.host = "analyser"
        composants.queryItems = donnees.map {
            URLQueryItem(name: $0.key, value: $0.value)
        }
        if let lien = composants.url {
            // Une extension ne peut pas appeler UIApplication.open :
            // on remonte la chaîne des répondeurs jusqu'à l'application.
            var repondeur: UIResponder? = self
            while let suivant = repondeur?.next {
                repondeur = suivant
                if let app = repondeur as? UIApplication {
                    app.open(lien, options: [:], completionHandler: nil)
                    break
                }
            }
        }
        extensionContext?.completeRequest(returningItems: nil,
                                          completionHandler: nil)
    }
}
