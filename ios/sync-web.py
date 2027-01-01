#!/usr/bin/env python3
"""Copie l'extension (source unique de l'interface) dans ios/www,
avec les adaptations iPhone. L'extension elle-même n'est jamais
modifiée. À relancer à chaque nouvelle version, comme
android/sync-web.py, pour garder app/extension à la même version."""
import pathlib, shutil

ICI = pathlib.Path(__file__).resolve().parent
EXT = ICI.parent / "extension"
WWW = ICI / "www"
if WWW.exists():
    shutil.rmtree(WWW)
WWW.mkdir(parents=True)

for nom in ["index.html", "annonces-du-jour.html", "style.css", "theme.js",
            "i18n.js", "moteur.js", "message.js", "app.js", "jour.js",
            "animations.css", "animations.js", "extras.css", "extras.js",
            "plus.css", "plus.js", "admin.css", "admin.js", "dev50.css",
            "dev50.js", "dev100.js", "serveur.js", "messagerie.css", "playfair.woff2",
            "searchee-ai.js", "messagerie.js", "plus-animation.mp4"]:
    shutil.copy2(EXT / nom, WWW / nom)
shutil.copytree(EXT / "icons", WWW / "icons")
(WWW / "photo").mkdir(exist_ok=True)
shutil.copy2(EXT / "photo" / "prix.mjs", WWW / "photo" / "prix.mjs")
shutil.copy2(ICI / "web-src" / "ios.js", WWW / "ios.js")
shutil.copy2(ICI / "web-src" / "ios.css", WWW / "ios.css")
for nom in ["remplir.html", "remplir.js", "analyser.html", "analyser.js",
            "messagerie.html", "surveillance.html", "surveillance.js"]:
    shutil.copy2(ICI / "web-src" / nom, WWW / nom)


def patch(nom, paires):
    p = WWW / nom
    t = p.read_text(encoding="utf-8")
    for avant, apres in paires:
        assert avant in t, f"{nom}: motif introuvable: {avant[:70]}"
        t = t.replace(avant, apres)
    p.write_text(t, encoding="utf-8")


for page in ["index.html", "annonces-du-jour.html"]:
    patch(page, [
        ('<link rel="stylesheet" href="./style.css">',
         '<link rel="stylesheet" href="./style.css">\n'
         '<link rel="stylesheet" href="./ios.css">'),
        ('<script src="./moteur.js"></script>',
         '<script src="./ios.js"></script>\n'
         '<script src="./moteur.js"></script>'),
    ])

patch("annonces-du-jour.html", [
    ("Me prévenir par notification Chrome", "Me prévenir par notification"),
    ("Notifications Chrome", "Notifications"),
])

# Messages préparés : copie native + ouverture dans l'app officielle,
# jamais d'envoi automatique (même règle qu'Android).
patch("message.js", [
    ("""  async function copier(texte) {
    try { await navigator.clipboard.writeText(texte); return true; }
    catch { return false; }
  }""",
     """  async function copier(texte) {
    try {
      if (window.SearcheeIOS?.copier) return !!window.SearcheeIOS.copier(texte);
    } catch { /* repli presse-papiers web */ }
    try { await navigator.clipboard.writeText(texte); return true; }
    catch { return false; }
  }"""),
    ("""    const copie = await copier(texte);
    if (typeof chrome === 'undefined' || !chrome.tabs?.create) {""",
     """    const copie = await copier(texte);
    if (window.SearcheeIOS?.ouvrirAnnonce) {
      window.SearcheeIOS.ouvrirAnnonce(a.url, texte);
      retour('Annonce ouverte dans l’application officielle si elle est installée, sinon dans Safari. Message copié : cliquez sur « Contacter », collez-le, relisez-le, puis envoyez-le vous-même.');
      return;
    }
    if (typeof chrome === 'undefined' || !chrome.tabs?.create) {"""),
])

# Extracteurs : mêmes fonctions que le service worker de l'extension,
# lues par la WKWebView invisible iOS (visite réelle, session officielle).
bg = (EXT / "background.js").read_text(encoding="utf-8")


def extraire_fonction(nom, signature=None):
    debut = bg.index(signature or f"function {nom}()")
    i = bg.index("{", debut)
    prof = 0
    for j in range(i, len(bg)):
        if bg[j] == "{":
            prof += 1
        elif bg[j] == "}":
            prof -= 1
            if prof == 0:
                return bg[debut:j + 1]
    raise AssertionError(nom)


(WWW / "leboncoin-extract.js").write_text(
    extraire_fonction("extraireLeboncoin") + "\n", encoding="utf-8")
(WWW / "neuf-extract.js").write_text(
    extraire_fonction("extraireCartesNeuf") + "\n", encoding="utf-8")
(WWW / "annonce-extract.js").write_text(
    extraire_fonction("extraireAnnonce") + "\n", encoding="utf-8")
(WWW / "recherche-extract.js").write_text(
    extraire_fonction("extraireResultatsWeb") + "\n", encoding="utf-8")
(WWW / "messagerie-extract.js").write_text(
    extraire_fonction("extraireMessagerie") + "\n"
    + extraire_fonction("envoyerMessagerie",
                        "function envoyerMessagerie(texte)") + "\n"
    + extraire_fonction("proposerOffreMessagerie",
                        "function proposerOffreMessagerie(prixTexte)") + "\n",
    encoding="utf-8")

for page in ["remplir.html", "analyser.html", "messagerie.html"]:
    patch(page, [("</head>", '<link rel="stylesheet" href="./animations.css">\n</head>'),
                 ("</body>", '<script src="./animations.js"></script>\n</body>')])

print("www synchronisé depuis l'extension :",
      sum(1 for _ in WWW.rglob("*") if _.is_file()), "fichiers")
