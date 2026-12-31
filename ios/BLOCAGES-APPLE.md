# Blocages Apple / Mac — ce qui attend l'accord de Thomas

État : coquille iOS complète en code (voir README.md), **aucun compte
créé, rien payé**, conformément à la consigne. La VM est sous Linux :
pas de Xcode, pas de compilation Swift, pas d'IPA possible ici.

## 1. Un Mac (ou la CI macOS) pour compiler

- Xcode ne tourne que sur macOS. Options : un Mac à Thomas/un proche,
  ou GitHub Actions `macos-14` (workflow déjà écrit dans
  `.github/workflows/ios.yml`, compilation simulateur sans signature).
- La première compilation réelle reste à faire : le code Swift a été
  écrit et relu sous Linux, jamais passé au compilateur.

## 2. Compte Apple Developer — 99 $/an (décision de Thomas)

Sans compte payant, avec un Apple ID gratuit (« Personal Team ») :
installation sur son propre iPhone pour **7 jours** renouvelables,
3 apps max, **pas** de TestFlight, **pas** d'App Store, **pas** de
push APNs, **pas** d'App Group (le partage passe alors uniquement par
le lien `searchee://`, ce qui fonctionne déjà).

Avec le compte payant (99 $/an, renouvelable chaque année, sinon
l'app disparaît de l'App Store) :
- TestFlight puis App Store ;
- push APNs (capability + entitlement `aps-environment`, fichier
  `Searchee.entitlements` déjà prêt mais **non activé** dans le
  projet pour ne pas casser les builds gratuits) ;
- App Group `group.fr.searchee.app` (partage extension ↔ app) ;
- clé APNs .p8 à créer et à mettre côté serveur Cloudflare pour
  envoyer les alertes (surveillance, messagerie).

Inscription : developer.apple.com, en tant que particulier (le nom
légal apparaît comme vendeur sur l'App Store — point d'anonymat à
trancher : ItZzz ne peut pas être le nom du compte individuel ;
une société/association changerait le nom affiché).

## 3. Paiements dans l'app : StoreKit obligatoire

Apple interdit Stripe (ou tout paiement externe) pour l'app et
l'abonnement Plus vendus **dans** l'app iOS (règle 3.1.1) :
- il faudra créer les produits dans App Store Connect (app payante
  0,99 € et/ou abonnements Plus / Plus Famille en achat intégré) ;
- Apple prend 15 % (Small Business Program, < 1 M$/an) à 30 % ;
- les clés achetées sur le site/Android : Apple tolère mal les
  écrans qui renvoient payer ailleurs ; la restauration par clé
  existante devra être présentée prudemment (risque de rejet à
  discuter avant soumission).
Le stub actuel n'ouvre aucun paiement depuis iOS.

## 4. Risques de rejet App Store à connaître avant de payer

- **4.2 Fonctionnalité minimale** : une coquille WKWebView autour
  d'une interface web peut être rejetée si Apple la juge « simple
  site emballé ». Les fonctions natives (photo, partage, push,
  Keychain, voix) aident, sans garantie.
- **5.2 Propriété intellectuelle / contenus tiers** : afficher les
  annonces Leboncoin/Vinted etc. sans autorisation des plateformes
  est un risque de rejet ou de retrait, comme sur les autres stores.
- **Confidentialité** : étiquettes de confidentialité App Store
  Connect + politique de confidentialité publique à jour (déjà
  existante côté site) ; `PrivacyInfo.xcprivacy` fourni.
- Compte de démonstration pour la review (clé de test) à prévoir.

## 5. Ordre proposé quand Thomas donnera son accord

1. CI macOS : première compilation simulateur, corriger ce qui casse.
2. Test sur iPhone réel avec compte gratuit (7 jours) si un iPhone
   et un Mac sont disponibles.
3. Décision compte payant (99 $/an) + nom vendeur affiché.
4. StoreKit Plus, push APNs + envoi serveur, App Group activés.
5. TestFlight, puis soumission App Store en connaissance des
   risques 4.2 / 5.2 ci-dessus.
