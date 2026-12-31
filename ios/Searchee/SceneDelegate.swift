import UIKit

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene,
               willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard let sceneFenetre = scene as? UIWindowScene else { return }
        let fenetre = UIWindow(windowScene: sceneFenetre)
        fenetre.rootViewController = ViewController()
        fenetre.makeKeyAndVisible()
        window = fenetre
        if let url = connectionOptions.urlContexts.first?.url {
            traiterLien(url)
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        if let url = URLContexts.first?.url {
            traiterLien(url)
        }
    }

    /// searchee://analyser?url=… (extension de partage, raccourcis)
    /// et searchee://partage?url=…&texte=…
    private func traiterLien(_ url: URL) {
        guard url.scheme == "searchee" else { return }
        let composants = URLComponents(url: url, resolvingAgainstBaseURL: false)
        var donnees: [String: Any] = ["source": "lien",
                                      "action": url.host ?? "analyser"]
        for item in composants?.queryItems ?? [] {
            donnees[item.name] = item.value ?? ""
        }
        // Repli App Group (si activé) : l'extension y dépose le partage.
        if donnees["url"] == nil,
           let groupe = UserDefaults(suiteName: "group.fr.searchee.app"),
           let partage = groupe.dictionary(forKey: "searchee-partage") {
            donnees.merge(partage) { _, nouveau in nouveau }
            groupe.removeObject(forKey: "searchee-partage")
        }
        NotificationCenter.default.post(name: .searcheePartageEntrant,
                                        object: nil, userInfo: donnees)
    }
}
