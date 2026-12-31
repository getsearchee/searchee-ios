# Searchee iPhone — 100 % gratuit, AltStore Classic

Décision : **aucun compte Apple payant**. La vraie application iPhone
est distribuée en IPA non signé, re-signé gratuitement par AltStore
Classic avec l'identifiant Apple de chaque utilisateur.

## Ce que l'utilisateur fait

1. Installer AltServer sur son ordinateur (Mac ou Windows) et
   AltStore Classic sur son iPhone, depuis altstore.io.
2. Ajouter la source Searchee dans AltStore (Sources → +), ou ouvrir
   le lien `altstore://source?url=<URL encodée de source.json>`.
3. Installer Searchee depuis la source.
4. Renouvellement tous les 7 jours : automatique quand l'iPhone et
   l'ordinateur sont sur le même Wi-Fi avec AltServer ouvert.
   Limite Apple gratuite : 3 applications re-signées à la fois.
   Pas de push APNs ni d'App Group dans ce mode.

## Produire l'IPA (gratuit, mais il faut un Mac ou la CI macOS)

Le workflow `.github/workflows/ios.yml` contient le job
`ipa-altstore` : compilation Release sans signature sur macos-14,
empaquetage `Payload/Searchee.app` en `Searchee.ipa`, artefact
téléchargeable. GitHub Actions est gratuit pour un dépôt public.
Sans dépôt GitHub ni Mac, aucun IPA ne peut être produit depuis la
VM Linux : c'est le seul blocage restant, pas un blocage d'argent.

## Publier la source

1. Héberger `Searchee.ipa` à une URL HTTPS stable.
2. `python3 ios/altstore/generer-source.py Searchee.ipa <URL de l'IPA> source.json`
3. Héberger `source.json` (par exemple sur le site de vente) et
   mettre son lien `altstore://source?url=…` sur la carte iPhone.
4. À chaque version : nouvel IPA, régénérer la source (taille réelle).

Ne jamais publier une source pointant vers un IPA absent ou avec une
taille inventée : AltStore refuserait l'installation.
