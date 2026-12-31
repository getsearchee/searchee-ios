import Foundation
import Security

/// Stockage Keychain de la clé d'abonnement Searchee (et de tout secret
/// applicatif). Contrairement au localStorage de la WKWebView, le
/// Keychain survit à la désinstallation et n'est lisible par aucune
/// autre app. Service : fr.searchee.app.
enum Keychain {
    private static let service = "fr.searchee.app"

    static func ecrire(_ nom: String, valeur: String) -> Bool {
        let donnees = Data(valeur.utf8)
        let requete: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: nom,
        ]
        SecItemDelete(requete as CFDictionary)
        var ajout = requete
        ajout[kSecValueData as String] = donnees
        // Lisible seulement quand l'iPhone est déverrouillé, jamais
        // synchronisé iCloud : la clé reste sur cet appareil.
        ajout[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        return SecItemAdd(ajout as CFDictionary, nil) == errSecSuccess
    }

    static func lire(_ nom: String) -> String? {
        let requete: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: nom,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var resultat: CFTypeRef?
        guard SecItemCopyMatching(requete as CFDictionary, &resultat) == errSecSuccess,
              let donnees = resultat as? Data else { return nil }
        return String(data: donnees, encoding: .utf8)
    }

    @discardableResult
    static func effacer(_ nom: String) -> Bool {
        let requete: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: nom,
        ]
        let statut = SecItemDelete(requete as CFDictionary)
        return statut == errSecSuccess || statut == errSecItemNotFound
    }
}
