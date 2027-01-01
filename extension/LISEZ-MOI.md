# Searchee — extension Chrome

Version 4.9.27 (même version que l'application Android).
L'extension est réservée aux abonnés Searchee Plus : achat dans
l'application mobile, puis clé personnelle à entrer ici.

La page Searchee est exactement la maquette : mêmes boutons, mêmes
emplacements, même interface noir/orange, rien d'ajouté dedans.
« Annonces du jour » est une autre page séparée, accessible depuis le
petit panneau.

## Installer
1. Décompressez `searchee-extension.zip` et conservez le dossier décompressé.
2. Dans Chrome, ouvrez `chrome://extensions`.
3. Activez « Mode développeur » (en haut à droite).
4. Cliquez « Charger l'extension non empaquetée » et choisissez le dossier
   décompressé qui contient `manifest.json`.
5. Épinglez l'icône S orange dans la barre de Chrome si vous le souhaitez.

Après une mise à jour du fichier : remplacez le dossier, puis dans
`chrome://extensions` cliquez sur la flèche « Recharger » sur Searchee.

## Le petit panneau (clic sur l'icône S)
Comme Adblock, un petit panneau s'ouvre d'abord, avec cinq options :
1. **Searchee** — ouvre Searchee en plein onglet, comme la maquette.
2. **Annonces du jour** — ouvre directement les annonces du jour sur
   vos centres d'intérêt.
3. **Analyser la page** — si vous êtes sur une annonce (Leboncoin, Vinted,
   eBay…), Searchee lit le titre, le prix et l'état de la page (seulement
   au moment du clic), compare avec le prix habituel sur les plateformes
   et dit simplement « Bonne affaire » ou « Pas une bonne affaire »,
   avec le prix habituel, « Méfiance sous X € » et l'écart en € et %.
   Si ce n'est pas une annonce : « Rien à analyser par ici. »
4. **Remplir mon annonce** — sur la page de création d'annonce
   (Leboncoin, Vinted, eBay ou autre formulaire), indiquez l'article à vendre,
   l'état, et un prix voulu si vous en avez un (sinon prix habituel
   conseillé). Searchee remplit titre, description, prix, état et
   catégorie si les champs sont évidents. Il ne publie **jamais** :
   vous vérifiez, vous ajoutez vos photos, vous publiez vous-même. Si la page
   n'est pas reconnue, le titre et la description sont prêts à copier-coller.
5. **Réponses préparées** — pour les questions fréquentes sur vos
   propres annonces (oui c'est disponible, état, prix, rendez-vous,
   envoi) : un clic copie la réponse et remplit le champ message si
   possible. Jamais d'envoi sans votre clic.

Sur chaque annonce des résultats et des annonces du jour, le bouton
**Envoyer un message** prépare un message simple au vendeur (intéressé,
« est-ce que c'est encore disponible ? », état, prix négociable en
option), le copie, ouvre l'annonce originale et remplit le champ
message si possible. Vous relisez et vous cliquez vous-même sur Envoyer :
aucun envoi automatique, aucun envoi indésirable.

## Dans le plein onglet
- Recherche normale comme la maquette : « Qu'est-ce qu'on *cherche*
  aujourd'hui ? », « Où chercher ? », sélection de 3 (meilleure affaire,
  petit prix = le moins cher, choix fiable) **et toutes
  les annonces dessous**, tri, prix max, « Méfiance sous X € », favoris,
  alertes, recherches récentes, clair/sombre. Pas de notes.
- **Les 29 plateformes de la maquette** dans « Où chercher ? »,
  groupées Particuliers / Reconditionné / Spécialisés. Tout est décoché
  par défaut : rien de coché = la recherche regarde partout. Cochez des
  sites pour ne chercher que là.
  - Particuliers : Leboncoin, Vinted, eBay, Etsy, 2ememain, TopAnnonces,
    Marktplaats, Kleinanzeigen, Subito, 2dehands, OLX Portugal,
    CustoJusto, willhaben, Tori, DoneDeal, Facebook Marketplace,
    Vestiaire Collective, ParuVendu.
  - Reconditionné / pro : refurbed, EasyCash, Smaaart, Apple
    reconditionné, Back Market.
  - Spécialisés : Selency, Pamono, Audiofanzine, Reverb, AutoScout24,
    La Centrale.
- **Annonces du jour** (page séparée, depuis le petit panneau) : mets
  vos centres d'intérêt en général (pas un seul produit), prix max
  optionnel. « Où chercher ? » comme dans Searchee : les 29 plateformes,
  tout décoché = partout, cochez par exemple Leboncoin + Vinted pour ne
  voir que là. La page s'ouvre déjà remplie avec les meilleures
  annonces du jour, Leboncoin en premier. Les nouvelles arrivent en
  haut toutes les 3 minutes avec le label vert « Annonce publiée à
  l'instant ». Notification Chrome seulement si vous cochez la case.

## Honnêtement, ce qui répond ou pas
- L'extension lit les pages publiques depuis **votre** navigateur, avec
  **votre** connexion : 1 requête légère par site et par recherche, aucun
  contournement agressif, aucun mot de passe demandé, pas de réessai
  en boucle. Si un site bloque, c'est écrit simplement « bloqué pour le
  moment » en bas des résultats, et les autres sites répondent.
- Sur les 29, celles qui répondaient aux tests du moteur le 28/12/2026 :
  2ememain, TopAnnonces, Marktplaats, Kleinanzeigen, Subito, Selency,
  Pamono, Audiofanzine, Reverb, AutoScout24 (voitures), refurbed,
  EasyCash, Apple reconditionné (produits Apple), 2dehands, OLX
  Portugal, CustoJusto, willhaben, Tori, DoneDeal, Smaaart.
  Leboncoin, Vinted et eBay sont lus depuis votre navigateur : c'est là
  qu'ils ont le plus de chances de répondre, mais ce n'est pas garanti
  (ils peuvent afficher « bloqué pour le moment »).
- Présentes comme dans la maquette mais **pas encore lisibles**
  proprement : Facebook Marketplace (compte demandé), Vestiaire
  Collective (annonces non visibles dans la page publique), ParuVendu
  (pas de recherche texte lisible ; TopAnnonces, même groupe, répond),
  Back Market et La Centrale (bloquent la lecture automatique).
  Leur état s'affiche honnêtement, sans contournement.
- eBay est lu sur sa page publique. Etsy n'est pas encore lisible
  proprement : son état s'affiche honnêtement, sans rien à configurer.
- **Photo** : le bouton « Rechercher avec une photo » est là comme dans
  la maquette, mais dans l'extension Chrome la reconnaissance ne peut
  pas charger son modèle (Chrome interdit le code distant aux
  extensions). Saisissez le nom de l'objet : la recherche fonctionne sur
  toutes les plateformes.
- Annonces du jour : ordinateur allumé et Chrome ouvert, sinon rien ne
  se vérifie (la dernière liste reste affichée à la réouverture).
- Non testée dans votre navigateur Chrome réel : votre essai déterminera si Leboncoin et Vinted répondent chez vous.

Rien n'est publié : l'extension reste sur votre ordinateur.

## Version 0.9.0 — Leboncoin dans les annonces du jour
- Leboncoin est lu en flux avec un délai plus long dans les annonces
  du jour (sa page est lourde : avant, il expirait en silence et il
  ne restait que Vinted). Repli de lecture si les données de la page
  changent de forme.
- L'état « Leboncoin · Vinted · eBay » est affiché en haut des
  annonces du jour : si Leboncoin bloque, c'est écrit en haut
  « Leboncoin (bloqué pour le moment) », jamais en silence.
- Résultats équilibrés par plateforme (Leboncoin, Vinted, eBay en
  alternance) pour qu'un site n'écrase pas les autres, et les
  annonces d'anciens centres d'intérêt retirés sont purgées.

## Version 1.0.0 — Leboncoin en visite réelle
- Le fetch Leboncoin restait bloqué par DataDome même dans votre
  navigateur (« Leboncoin bloqué pour le moment » sur les annonces du
  jour). Nouvelle méthode : Searchee ouvre la page de recherche
  Leboncoin dans un onglet Chrome en arrière-plan (inactif, vous pouvez le
  voir apparaître puis se fermer tout seul), lit les annonces comme si
  vous visitiez la page vous-même, puis ferme l'onglet. Un seul onglet à
  la fois, jamais d'onglets qui s'accumulent.
- Aucun captcha résolu, aucun contournement : si Leboncoin affiche une
  vérification, c'est écrit « bloqué pour le moment ». Dans ce cas,
  ouvrez leboncoin.fr une fois vous-même, effectuez la vérification si elle
  s'affiche, puis relancez la recherche.
- Vaut pour la recherche Searchee, les annonces du jour et « Analyser
  la page ». La recherche peut prendre quelques secondes de plus quand
  Leboncoin est demandé : c'est le temps de la visite réelle.

## Version 1.1.0 — Achat en cours, réservé, vendu
- Quand une plateforme le dit (Leboncoin « Un achat est en cours sur
  cet article », badge « Réservé » sur Vinted, « Vendu »…), l'annonce
  porte un badge bien visible « Achat en cours » / « Réservé » /
  « Vendu », sa photo est grisée, et elle est reléguée après les
  annonces encore disponibles. Vaut pour la recherche, la sélection,
  les annonces du jour, les favoris et les alertes.
- Ces annonces ne gagnent jamais la sélection de 3, ne comptent pas
  dans le prix habituel ni le prix le moins cher, et ne déclenchent
  ni label « publiée à l'instant » ni notification.
- Le message préparé s'adapte : « je vois qu'un achat est en cours…
  si ça ne se fait pas, je suis intéressé ». Pour un article vendu,
  le bouton message est désactivé. « Analyser la page » affiche aussi
  le statut au lieu de dire « Bonne affaire ».
- Détecté seulement quand la source donne le statut (champ, badge,
  disponibilité) : un titre qui contient « vendu pour pièces » n'est
  pas marqué vendu.


## Version 1.2.0 — Pépites, pertinence, filtres, photo directe
- « Charles Dudouyt » cherche aussi les meubles années 30/40/anciens non étiquetés qui pourraient correspondre : section « Pépites cachées », étiquette « Pourrait correspondre à du Charles Dudouyt », raisons simples, photo vérifiée sur l'appareil quand le site laisse la lire (sinon dit honnêtement).
- Tech stricte : « Xbox Series S » ne montre que la console (pas jeux, manettes seules, Series X, pour pièces). Voisins seulement en « Inclure aussi », optionnel.
- Filtres restaurés : tri, prix max, état, récence, livraison, édition/version ; la sélection de 3 se recalcule.
- Photo : choix de la photo = résultat direct, prix neuf en gros puis prix par état, prix demandé optionnel sans verdict imposé.

## Version 1.3.0 — Recherche neuf (violet)
- Un seul bouton « Recherche neuf » sur l'accueil (et dans le petit panneau) : même Searchee, deuxième espace, accent violet partout. Re-cliquer = retour occasion orange.
- Neuf : comparaison chez 14 marchands français (Amazon, Cdiscount, Fnac, Darty, Boulanger, E.Leclerc, Auchan, Leroy Merlin, Castorama, Electro Dépôt, LDLC, Materiel.net, Rue du Commerce, Rakuten), moins cher d'abord, stock/livraison seulement si le marchand le dit, état de chaque source affiché si bloqué. Aucun prix inventé.
- Filtres prix max / tri / livraison / marchands ; sélection Le moins cher / Choix sûr / Bonne affaire. Photo en mode neuf : prix neuf d'abord. Analyser la page suit le mode choisi.
- Annonces du jour reste en occasion.

## Version 1.7.0 — Modèle exact seulement, moins cher d'abord

Pertinence stricte : le principal ne contient que le modèle exact cherché
(marque + modèle + variante si précisée). Un autre modèle de la même
marque (G613/G815/G915 TKL quand on cherche G915, iPhone 13 Pro quand on
cherche iPhone 13, PS5 Pro quand on cherche PS5) va dans le volet fermé
« Autres modèles », jamais dans le principal. Les accessoires, jeux,
consommables et pièces ne sont gardés que s'ils sont pour le modèle exact
cherché ; un accessoire générique sans modèle va dans « À vérifier ».
Affichage : le moins cher de tous les sites et pays en premier, les autres
offres exactes en une ligne défilante, bouton « Voir tout » pour la grille
complète triée par prix. Recherche générique (clavier, imprimante) :
regroupée par modèle, moins cher d'abord. Sélection, filtres et prix
habituel calculés sur le modèle exact seulement.

« Apex pro TKL » sans marque = SteelSeries déduit : copies d'autres
marques et protèges-cartes Magic exclus du principal, Gen 3 distinguée
du modèle 2023, filtres adaptés (pas de pointure pour un clavier, pas
d'état/publié en neuf). Vérification par l'image, occasion et neuf :
forme de l'objet sur la photo comparée au type attendu (clavier large
vs paquet vertical, console vs manette, écouteurs vs coque) ; contradiction
nette = sortie du principal vers « À vérifier », image illisible = non
vérifié honnêtement. Bouton « Analyser l'annonce » sur chaque produit
occasion : photos, profil vendeur si lisible, prix vs habituel, signaux
d'arnaque dans la description, date, lieu, livraison, statut, doublons ;
verdict Bien / Pas bien / Méfiance avec raisons concrètes.

## Version 1.6.2 — Logo haute résolution

Icônes régénérées depuis le logo choisi (S orange serif sur anthracite) :
application Android toutes densités + adaptive icon nette, extension et
favicon du site de téléchargement en haute résolution. Aucun changement
d'interface ni de recherche.

## Version 1.6.1 — Tri strict, tous produits, tous modes

Le produit cherché d'abord, le reste en volets déroulants fermés en dessous
(Accessoires, Jeux, Consommables, Pièces / réparation, Lots, Services,
Autres modèles / générations, À vérifier), jamais mélangé au principal.
Occasion, neuf et annonces du jour. Pour une console (PS5…), seules les
vraies consoles sont dans le principal : manettes, casques, chargeurs,
coques, supports, câbles, jeux, cartes PSN et abonnements sont triés à part.

## Version 1.6.0 — Description du produit et filtres intelligents
- Chaque recherche (occasion, neuf, annonces du jour) d'un produit précis
  affiche en haut une description brève : ce que c'est, points à vérifier,
  et pour l'électronique si c'est encore bien aujourd'hui, si ça commence
  à dater ou si c'est très vieux / obsolète, avec la raison simple.
- Filtres adaptés au produit, présents seulement si les résultats offrent
  un vrai choix : prix min et max toujours, couleur, stockage, taille
  d'écran, édition/version, capacité, matière, dimensions, places,
  pointure/taille, carburant/année, technologie, marque, et en neuf
  marchand et pays. Compteurs affichés, « Tout effacer » remet à zéro,
  la sélection et les catégories se recalculent.

## Version 1.9.0 — Analyse annonce par annonce
Chaque candidat principal est ré-analysé avant sélection et moins cher :
titre, description, état, HS, prix suspect et photo. Un jeu vidéo
(« Football Manager 26, Console PS5 ») va en Jeux, un échange ou une
recherche (« Suche iPhone 16, biete PS5 Slim oder iPhone 15 ») va en
Échanges / recherches, dans toutes les langues courantes. Le titre doit
affirmer la vente du produit exact ; une mention de plateforme ou de
compatibilité ne suffit plus. HS jamais en sélection ni moins cher ;
prix trop alléchant sans photo cohérente = hors principal.

## Version 2.0.0 — HS à part et choix de variante

- Catégorie « HS / pour pièces » en volet fermé en dessous : tous les
  HS / pour pièces / en panne y sont, jamais principal ni sélection.
  « Échanges / recherches » idem, volet fermé.
- Avant les résultats, si le produit a des variantes importantes
  (PS5 : Toutes / Slim / Digital / avec lecteur / Pro ; Switch, Xbox,
  iPhone, AirPods, clavier AZERTY/QWERTY, imprimante laser/jet,
  canapé places/matière…), Searchee propose un choix rapide pendant
  que la recherche précharge en arrière-plan. « Tout » toujours là,
  Entrée ou ignorer = Tout, jamais bloquant. La variante choisie
  devient le principal exact, les autres partent en Autres modèles.
