#!/usr/bin/env python3
"""Génère la source AltStore Classic (100 % gratuite) depuis un IPA réel.

Usage :
  python3 generer-source.py Searchee.ipa https://getsearchee.pages.dev/Searchee.ipa [sortie.json]

AltStore Classic re-signe l'IPA avec l'identifiant Apple gratuit de
chaque utilisateur (7 jours renouvelables, 3 apps max). Aucun compte
Apple Developer payant, aucune notarisation, aucune commission.
La taille et la date viennent du fichier réel : ne jamais publier une
source avec une taille inventée.
"""
import datetime, json, pathlib, sys
ipa = pathlib.Path(sys.argv[1]); url = sys.argv[2]
sortie = pathlib.Path(sys.argv[3]) if len(sys.argv) > 3 else pathlib.Path("source.json")
version = pathlib.Path(__file__).resolve().parents[2].joinpath(
    "extension/manifest.json")
version = json.loads(version.read_text())["version"]
date = datetime.datetime.fromtimestamp(
    ipa.stat().st_mtime, datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
desc = ("Searchee compare l'occasion et le neuf et ne conserve que les "
        "articles cherchés, avec le prix habituel pour comparer.")
source = {
  "name": "Searchee", "subtitle": "Les bonnes affaires, triées",
  "description": desc, "iconURL": "https://getsearchee.pages.dev/logo.png",
  "website": "https://getsearchee.pages.dev",
  "tintColor": "E85D2A", "featuredApps": ["fr.searchee.app"],
  "apps": [{
    "name": "Searchee", "bundleIdentifier": "fr.searchee.app",
    "developerName": "ItZzz", "subtitle": "Occasion et neuf comparés",
    "localizedDescription": desc,
    "iconURL": "https://getsearchee.pages.dev/logo.png",
    "tintColor": "E85D2A", "category": "shopping",
    "version": version, "versionDate": date,
    "versionDescription": "Mise à jour Searchee " + version,
    "downloadURL": url, "size": ipa.stat().st_size,
    "versions": [{"version": version, "date": date,
      "localizedDescription": "Mise à jour Searchee " + version,
      "downloadURL": url, "size": ipa.stat().st_size,
      "minOSVersion": "16.0"}],
    "appPermissions": {"entitlements": [], "privacy": {
      "NSCameraUsageDescription": "Photographiez un objet pour que Searchee estime son prix neuf et d'occasion.",
      "NSLocationWhenInUseUsageDescription": "La Carte montre les magasins d'occasion et vide-greniers autour de vous.",
      "NSMicrophoneUsageDescription": "Dictez votre recherche à la voix.",
      "NSPhotoLibraryUsageDescription": "Choisissez une photo pour que Searchee estime le prix de l'objet.",
      "NSSpeechRecognitionUsageDescription": "Searchee transforme votre voix en texte pour lancer la recherche."}}
  }], "news": []}
sortie.write_text(json.dumps(source, ensure_ascii=False, indent=2) + "\n")
print(sortie, version, ipa.stat().st_size, "octets")
