# Searchee iOS — vraie app iPhone (coquille Swift + WKWebView)

Version alignée sur l'extension/Android : **4.9.25** (lue dans
`extension/manifest.json` par `generer-projet.py`).

## Principe

Même recette qu'Android : l'interface est **celle de l'extension**,
copiée dans `www/` par `sync-web.py`, affichée dans une WKWebView
plein écran. Le natif Swift fournit tout ce que le web ne peut pas :

| Fichier | Rôle |
|---|---|
| `Searchee/ViewController.swift` | Coquille WKWebView, liens externes → app officielle/Safari, alertes JS natives, partage entrant |
| `Searchee/PontNatif.swift` | Pont JS↔natif, mêmes méthodes que le pont Android : fetch plateformes sans CORS, visites invisibles, photo, voix, partage, email, notifications locales |
| `Searchee/VisiteurWeb.swift` | WKWebView invisible (session officielle partagée) + extracteurs de l'extension (`www/*-extract.js`) : Leboncoin, neuf, annonce, recherche web, messagerie |
| `Searchee/Keychain.swift` | Clé d'abonnement en Keychain (survit à la désinstallation) ; miroir automatique de `searchee-cle-active-texte` dans `web-src/ios.js` |
| `Searchee/PhotoPicker.swift` | Photothèque (PHPicker, sans autorisation) + appareil photo → JPEG base64 pour la recherche photo |
| `Searchee/Notifications.swift` | Notifications locales + push APNs préparé (jeton remonté au JS par l'événement `searchee-push-jeton`) |
| `SearcheeShare/ShareViewController.swift` | Extension de partage « Analyser avec Searchee » → `searchee://analyser?url=…` |
| `web-src/ios.js` | Adapté d'`android.js` : même API `window.Searchee*`, transport `webkit.messageHandlers`, + `SearcheeKeychain`, `SearcheePhotoChoisir`, `SearcheePush` |

Règles reprises d'Android : messages préparés jamais envoyés
automatiquement, captcha = arrêt honnête sans contournement, annonce
ouverte dans l'app officielle si installée sinon Safari, aucun nom de
service d'identification photo affiché.

## Construire

Sur un Mac avec Xcode 15+ :

```bash
cd ios
python3 sync-web.py        # www/ depuis ../extension
python3 generer-projet.py  # Searchee.xcodeproj (si besoin de régénérer)
open Searchee.xcodeproj
```

- **Simulateur** : Run direct, aucune signature requise.
- **iPhone réel, compte Apple gratuit** : Signing & Capabilities →
  Team = compte personnel ; l'app s'installe 7 jours, max 3 apps,
  pas de push ni d'App Group.
- **Distribution retenue : 100 % gratuite, AltStore Classic.**
  IPA non signé re-signé par l'identifiant Apple gratuit de chaque
  utilisateur (7 jours renouvelables, 3 apps max, pas de push).
  Voir `altstore/LISEZ-MOI.md`. Aucun compte payant, rien payé.

CI : `.github/workflows/ios.yml` compile le simulateur et produit
l'IPA non signé AltStore sur `macos-14`, sans signature ni secret.

## À chaque nouvelle version

1. `python3 sync-web.py` (interface à jour depuis l'extension)
2. `python3 generer-projet.py` (version MARKETING_VERSION resynchronisée)
3. Mettre à jour `CFBundleShortVersionString` dans les deux
   `Info.plist` si la version change.

## Limites connues (honnêtes)

- **Jamais compilé** : écrit sur Linux, sans Xcode ni Swift. Syntaxe
  relue et structure validée par scripts, mais la première compilation
  sur Mac/CI peut révéler des erreurs à corriger.
- **Achat Plus** : Apple impose StoreKit dans l'app (règle 3.1.1),
  Stripe y est interdit. `acheterAbonnement` est un stub propre en
  attendant le compte payant + produits App Store Connect.
- **Arrière-plan** : iOS ne laisse pas tourner de service de
  surveillance comme Android ; les alertes passeront par le push
  serveur (APNs) une fois le compte payant actif.
- **Icône Plus / logos alternatifs** : stub (`majIconePlus`) ; les
  icônes alternatives iOS doivent être déclarées dans Info.plist.
- **Cookies fetch** : `fetchPlateforme` (URLSession) et la WKWebView
  ont des pots de cookies séparés ; la session connectée vit dans la
  WKWebView (visites invisibles), comme prévu pour la messagerie.

## Push iOS en un seul commit (éviter les autorisations répétées)
Préparer localement les fichiers modifiés (gros fichiers découpés en
`.partNN` de 90 000 octets dans `ios-repo/`), écrire le manifeste
NUL-délimité des chemins relatifs, puis UN seul appel :
`/opt/hatch/bin/github push-files --owner getsearchee --repo searchee-ios --branch main --message "Searchee X.Y.Z" --source-dir ~/workspace/searchee/ios-repo --paths-file <manifeste>`
Ne jamais pousser fichier par fichier via call-tool (une autorisation par fichier).
