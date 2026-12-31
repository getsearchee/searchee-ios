import Foundation
import UIKit
import UserNotifications

/// Notifications locales + push APNs préparés.
///
/// Le push distant exige : compte Apple Developer payant, capability
/// « Push Notifications » sur l'App ID, entitlement aps-environment
/// (voir Searchee.entitlements, non activé par défaut) et une clé APNs
/// (.p8) côté serveur Cloudflare pour envoyer. Tout le code client est
/// ici ; sans entitlement, registerForRemoteNotifications échoue
/// proprement et les notifications locales continuent de marcher.
enum Notifications {
    static let cleJeton = "searchee-push-jeton"

    static func demanderAutorisation(completion: @escaping (Bool) -> Void) {
        UNUserNotificationCenter.current()
            .requestAuthorization(options: [.alert, .badge, .sound]) { accorde, _ in
                DispatchQueue.main.async {
                    if accorde {
                        UIApplication.shared.registerForRemoteNotifications()
                    }
                    completion(accorde)
                }
            }
    }

    static func enregistrerJeton(_ jeton: Data) {
        let hex = jeton.map { String(format: "%02x", $0) }.joined()
        UserDefaults.standard.set(hex, forKey: cleJeton)
        NotificationCenter.default.post(
            name: .searcheeJetonPush, object: nil, userInfo: ["jeton": hex])
    }

    static var jeton: String? {
        UserDefaults.standard.string(forKey: cleJeton)
    }

    /// Notification locale immédiate (annonces du jour, surveillance).
    static func notifier(titre: String, texte: String, url: String? = nil) {
        let contenu = UNMutableNotificationContent()
        contenu.title = titre.isEmpty ? "Searchee" : titre
        contenu.body = texte
        contenu.sound = .default
        if let url { contenu.userInfo["url"] = url }
        let requete = UNNotificationRequest(
            identifier: "searchee-\(UUID().uuidString)",
            content: contenu, trigger: nil)
        UNUserNotificationCenter.current().add(requete)
    }
}

extension Notification.Name {
    static let searcheeJetonPush = Notification.Name("searcheeJetonPush")
    static let searcheePartageEntrant = Notification.Name("searcheePartageEntrant")
}
