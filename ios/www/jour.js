'use strict';
/* Searchee — Annonces du jour, page séparée de la maquette.
   Centres d'intérêt généraux, page déjà remplie, nouvelles toutes les
   3 minutes avec label vert. Même interface noir/orange que Searchee. */
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Devise des paramètres (conversion approximative, dite comme telle).
const prixFmt = (p) => {
  if (p == null) return 'Prix non précisé';
  const devise = window.SearcheeI18n?.reglages().devise || 'EUR';
  const taux = { EUR: [1, '€'], USD: [1.08, '$'], GBP: [0.85, '£'],
    CHF: [0.94, 'CHF'] }[devise] || [1, '€'];
  const v = Number(p) * taux[0];
  return (devise === 'EUR' ? '' : '≈ ')
    + v.toLocaleString('fr-FR', { maximumFractionDigits: v % 1 ? 2 : 0 })
    + ' ' + taux[1];
};
const lire = (cle, defaut) => { try { return JSON.parse(localStorage.getItem(cle)) ?? defaut; } catch { return defaut; } };
const ecrire = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch {} };
let favoris = lire('searchee-favoris', []);
let enregistres = lire('searchee-enregistres', []);
let panier = lire('searchee-panier', []);
/* 4.9.5 : plus de bouton Clair/Sombre (voir paramètres). */
function appliquerTheme() {}
appliquerTheme();
async function chercher(q, sites, sansCache = false) {
  // Patient : Annonces du jour laisse vraiment sa chance à Leboncoin
  // (page lourde) au lieu de répondre sans lui au bout de 3,4 s.
  const data = await window.SearcheeMoteur.rechercher(q, { sites, sansCache, patient: true });
  if (window.SearcheeMoteur.verifierImagesPrincipal)
    await window.SearcheeMoteur.verifierImagesPrincipal(data, q, 'occasion').catch(() => {});
  return data;
}
function dateLisible(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d)) return String(iso).length <= 30 ? String(iso) : null;
  const jours = Math.floor((Date.now() - d) / 864e5);
  if (jours <= 0) return "aujourd'hui";
  if (jours === 1) return 'hier';
  if (jours < 30) return `il y a ${jours} jours`;
  return 'le ' + d.toLocaleDateString('fr-FR');
}
const LIBELLES_STATUT = { achat_en_cours: 'Achat en cours', reserve: 'Réservé', vendu: 'Vendu' };
function carte(a, etiquette, rang = 99, raison = null) {
  const libelleStatut = a.libelleStatut || LIBELLES_STATUT[a.statutAchat] || null;
  const prioritaire = rang < 3;
  const fav = favoris.some((f) => f.url === a.url);
  const instant = !libelleStatut && (a.nouveau || dateLisible(a.publieLe) === "aujourd'hui");
  const details = [libelleStatut ? `<span class="statut-achat">${esc(libelleStatut)}</span>` : '', a.interet ? `<span class="interet-tag">${esc(a.interet)}</span>` : '',
    `<span class="plateforme">${esc(a.plateforme)}</span>`,
    a.marge > 0 ? `<span>≈ ${esc(prixFmt(a.marge))} sous le prix habituel</span>` : '',
    dateLisible(a.publieLe) ? `<span>Publiée ${esc(dateLisible(a.publieLe))}</span>` : '',
    `<span>${esc(a.lieu || 'Lieu non précisé')}</span>`,
    a.etat ? `<span>${esc(a.etat)}</span>` : '',
    a.livraison ? '<span>Livraison possible</span>' : ''].filter(Boolean).join('');
  const pastilles = a.pastilles || window.SearcheeMoteur?.pastillesEtat?.(a) || [];
  const pastillesHtml = pastilles.length
    ? `<div class="pastilles-etat">${pastilles.map((p) => `<span class="pastille pastille-${esc(p.type)}">${esc(p.label)}</span>`).join('')}</div>` : '';
  const article = `<article class="carte${libelleStatut ? ' indisponible' : ''}" data-url-annonce="${esc(a.url)}" tabindex="0" role="button" aria-label="Voir en grand : ${esc(a.titre)}">
    <div class="photo-zone">
      ${a.photo ? `<img src="${esc(a.photo)}" data-photos-secours="${esc((a.photos || []).slice(1).join('|'))}" alt="${esc(a.titre)}" loading="${prioritaire ? 'eager' : 'lazy'}"${prioritaire ? ' fetchpriority="high"' : ''} decoding="async" referrerpolicy="no-referrer">` : '<span class="sans-photo"><span class="sans-photo-s" aria-hidden="true">S</span><span>Photo non disponible sur le site source</span></span>'}
      <span class="badge-plateforme">${esc(a.plateforme)}</span>
      ${libelleStatut ? `<span class="badge-achat badge-achat-${esc(a.statutAchat)}">${esc(libelleStatut)}</span>` : ''}
      ${instant ? '<span class="badge-instant">Annonce publiée à l’instant</span>' : ''}
    </div>
    <div class="corps">
      <div class="prix-ligne"><span class="prix">${esc(prixFmt(a.prix))}</span>
      ${a.prixTotal != null && a.prix != null && a.prixTotal !== a.prix ? `<span class="prix-total">soit ${esc(prixFmt(a.prixTotal))} avec port</span>` : ''}</div>
      <p class="titre">${esc(a.titre)}</p>
      <div class="details">${details}</div>
      ${pastillesHtml}
    </div></article>`;
  return etiquette ? `<div class="selection-item"><p class="etiquette">${esc(etiquette)}</p>${raison ? `<p class="raison-top">${esc(raison)}</p>` : ''}${article}</div>` : article;
}
document.addEventListener('click', (e) => {
  const btnAnalyse = e.target.closest('[data-analyser-annonce]');
  if (btnAnalyse) {
    const a = fluxAnnonces.find((x) => x.url === btnAnalyse.dataset.analyserAnnonce)
      || Object.values(fluxCategories).flatMap((c) => c.annonces)
        .find((x) => x.url === btnAnalyse.dataset.analyserAnnonce);
    if (a) window.SearcheeMessage?.analyserAnnonceUI(a, {
      prixHabituel: a.prixHabituel ?? null, prixLeMoinsCher: null,
      mefianceSous: a.prixHabituel ? Math.round(a.prixHabituel * 0.35) : null,
      annonces: fluxAnnonces, recherche: a.interet || '' });
    return;
  }
  const btn = e.target.closest('[data-fav]');
  if (!btn) return;
  const url = btn.dataset.fav;
  if (favoris.some((f) => f.url === url)) favoris = favoris.filter((f) => f.url !== url);
  else {
    const a = fluxAnnonces.find((x) => x.url === url);
    if (a) { const { _scoreJour, ...propre } = a; favoris.unshift(propre); }
  }
  ecrire('searchee-favoris', favoris);
  majCompteurFavorisJour();
  afficherFlux();
});
function majCompteurFavorisJour() {
  for (const [sel, n] of [['[data-compteur-panier]', panier.length],
      ['[data-compteur-enregistres]', enregistres.length],
      ['[data-compteur-favoris]', favoris.length]])
    document.querySelectorAll(sel).forEach((el) => { el.textContent = String(n); });
}
majCompteurFavorisJour();
function montrer(vue) {
  document.querySelector('.page-accueil').hidden = vue !== 'recherche';
  $('#vue-direct').hidden = vue !== 'direct';
  window.scrollTo({ top: 0 });
}

/* ---------- où chercher : mêmes 29 plateformes que la maquette ----------
   2.3.5 : tout affiché directement, tout coché de base, coché = cherché.
   Touche un site pour le décocher. Choix gardé sur l'appareil. */
const GROUPES_SITES = [
  ['Particuliers', [
    ['leboncoin', 'Leboncoin'],
    ['vinted', 'Vinted'],
    ['ebay', 'eBay'],
    ['etsy', 'Etsy'],
    ['2ememain', '2ememain (Belgique)'],
    ['topannonces', 'TopAnnonces'],
    ['marktplaats', 'Marktplaats (Pays-Bas)'],
    ['kleinanzeigen', 'Kleinanzeigen (Allemagne)'],
    ['subito', 'Subito (Italie)'],
    ['2dehands', '2dehands (Belgique)'],
    ['olx', 'OLX (Portugal)'],
    ['custojusto', 'CustoJusto (Portugal)'],
    ['willhaben', 'willhaben (Autriche)'],
    ['tori', 'Tori (Finlande)'],
    ['donedeal', 'DoneDeal (Irlande)'],
    ['facebook', 'Facebook Marketplace'],
    ['vestiaire', 'Vestiaire Collective'],
    ['paruvendu', 'ParuVendu'],
  ]],
  ['Reconditionné / pro', [
    ['refurbed', 'refurbed'],
    ['easycash', 'EasyCash'],
    ['smaaart', 'Smaaart'],
    ['apple', 'Apple reconditionné'],
    ['backmarket', 'Back Market'],
  ]],
  ['Spécialisés', [
    ['selency', 'Selency (mobilier)'],
    ['pamono', 'Pamono (design vintage)'],
    ['audiofanzine', 'Audiofanzine (musique)'],
    ['reverb', 'Reverb (musique)'],
    ['autoscout24', 'AutoScout24 (auto)'],
    ['lacentrale', 'La Centrale (auto)'],
  ]],
];
const SITES = GROUPES_SITES.flatMap(([, sites]) => sites);
const sitesJourGardes = lire('searchee-jour-sites', null);
// 2.3.7 : rien sélectionné de base = partout. Ancien choix gardé seulement
// s'il est partiel (1 ou 2 sites) ; l'ancien « tout coché » repart à zéro.
let sitesSelectionnes = new Set((Array.isArray(sitesJourGardes)
  && sitesJourGardes.length && sitesJourGardes.length < SITES.length
  ? sitesJourGardes : [])
  .filter((id) => SITES.some(([i]) => i === id)));
const sitesChoisis = () => [...sitesSelectionnes]; // [] = partout, pour le moteur
function rendreSites() {
  let i = 0;
  $('#sites').innerHTML = GROUPES_SITES.map(([groupe, sites]) =>
    `<div class="groupe-sites"><p class="groupe-titre">${esc(groupe)}</p><div class="groupe-liste">` +
    sites.map(([id, nom]) => { const coche = sitesSelectionnes.has(id);
      return `<button type="button" class="chip chip-site${coche ? ' actif' : ''}" data-site="${id}" aria-pressed="${coche}" title="${coche ? 'Sélectionné : recherche limitée à ce site. Cliquez pour retirer' : 'Cliquez pour limiter la recherche à ce site'}"><span class="coche" aria-hidden="true">${coche ? '✓' : ''}</span>${esc(nom)}</button>`; }).join('') +
    '</div></div>').join('');
  const n = sitesSelectionnes.size;
  $('#aide-sites').textContent = n === 0
    ? 'Aucun site n’est sélectionné : les annonces du jour couvrent tous les sites. Vous pouvez aussi en sélectionner autant que vous le souhaitez : la recherche sera limitée à ceux-ci.'
    : `Les annonces du jour seront recherchées uniquement sur ${n === 1 ? 'ce site' : 'ces ' + n + ' sites'}. Vous pouvez en ajouter autant que vous le souhaitez, ou sélectionner « Chercher partout » pour revenir à tous les sites.`;
  const btn = $('#btn-tout-recocher');
  if (btn) btn.disabled = n === 0;
  ecrire('searchee-jour-sites', sitesChoisis());
}
// 1.8.1 : filtre d'affichage NON destructif. Avant, cocher Leboncoin
// supprimait définitivement les autres plateformes du flux, et « Tout »
// ne pouvait plus les faire revenir.
function nomsSitesChoisis() {
  if (sitesSelectionnes.size === 0) return null; // rien sélectionné = partout
  return new Set(sitesChoisis()
    .map((id) => window.SearcheeMoteur.SOURCES[id]?.nom).filter(Boolean));
}
function filtrerFluxSelonSites() { /* affichage seulement, voir afficherFlux */ }
document.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-site]');
  if (chip) {
    const id = chip.dataset.site;
    if (sitesSelectionnes.has(id)) sitesSelectionnes.delete(id);
    else sitesSelectionnes.add(id);
    rendreSites(); synchroniserSurveillance(); filtrerFluxSelonSites(); if (!$('#vue-direct').hidden) afficherFlux(); return;
  }
  if (e.target.closest('[data-tout-recocher]')) {
    sitesSelectionnes = new Set(); // retour à « partout »
    rendreSites(); synchroniserSurveillance(); if (!$('#vue-direct').hidden) afficherFlux();
  }
});
rendreSites();

/* ---------- Annonces du jour, en direct : centres d'intérêt de ItZzz ----------
   Pas une page vide qui attend les nouvelles : à l'ouverture, la page est
   déjà remplie avec les meilleures annonces du jour pour ses centres
   d'intérêt (récentes + prix intéressant par rapport au prix habituel,
   prix suspects écartés), Dernière liste
   gardée sur l'appareil pour s'afficher tout de suite, puis vérification
   immédiate et rafraîchissement léger toutes les 3 minutes : les
   nouvelles arrivent en haut avec le label vert. 1 requête légère par
   site et par intérêt, intérêts l'un après l'autre, toutes les 29 plateformes. */
let interets = lire('searchee-interets', []); // [{q, prixMax}]
let fluxAnnonces = lire('searchee-truc-du-jour', []); // dernière liste, affichée tout de suite
let fluxVues = new Set(lire('searchee-direct-vues', []));
let fluxCategories = {}; // catégories triées à part, volets fermés sous le fil
let minuteurFlux = null;
let fluxEnCours = false;
let fluxActif = false;        // direct démarré (bouton Arrêter = false)
let fluxGeneration = 0;       // incrémenté à l'arrêt : le passage en cours est abandonné
let reverifierApres = false;  // « Vérifier maintenant » cliqué pendant un passage
let fluxPremierPassage = true;
let fluxChargement = false;
let descriptionsJour = lire('searchee-jour-descriptions', {}); // intérêt -> description brève
window.SearcheeAnnoncesVisibles = () => [...fluxAnnonces,
  ...Object.values(fluxCategories).flatMap((c) => c.annonces), ...favoris];
// 4.7.5 : pool IA principal seulement (voir app.js).
window.SearcheeAnnoncesPrincipales = () => [...new Map(
  fluxAnnonces.filter((a) => a && (!a.categorie || a.categorie === 'principal'))
    .map((a) => [a.url || a.titre, a])).values()];
document.addEventListener('searchee-listes-change', () => {
  favoris = lire('searchee-favoris', []);
  enregistres = lire('searchee-enregistres', []);
  panier = lire('searchee-panier', []);
  majCompteurFavorisJour();
});
let filtresJour = {}; let signatureFiltresJour = '';

function afficherInterets() {
  $('#liste-interets').innerHTML = interets.map((it, i) =>
    `<span class="chip actif">${esc(it.q)}${it.prixMax ? ' · sous ' + esc(prixFmt(it.prixMax)) : ''}` +
    `<button type="button" class="supprimer-interet" data-supprimer-interet="${i}" aria-label="Retirer ${esc(it.q)}">✕</button></span>`).join('')
    || '<p class="aide">Aucun centre d’intérêt pour l’instant. Ajoutez par exemple « table ancienne » ou « vélo de ville ».</p>';
}
$('#form-interet').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('#interet-q').value.trim();
  if (!q) return;
  const prixSaisi = $('#interet-prix').value.trim();
  const prixMax = prixSaisi ? (parseFloat(prixSaisi) || null) : null; // prix max optionnel : vide accepté
  if (!interets.some((it) => it.q.toLowerCase() === q.toLowerCase()))
    interets.push({ q, prixMax });
  ecrire('searchee-interets', interets);
  synchroniserSurveillance();
  $('#interet-q').value = ''; $('#interet-prix').value = '';
  afficherInterets();
fusionnerVuesSurveillance().then(() => synchroniserSurveillance());
});
$('#liste-interets').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-supprimer-interet]');
  if (!btn) return;
  interets.splice(Number(btn.dataset.supprimerInteret), 1);
  ecrire('searchee-interets', interets);
  synchroniserSurveillance();
  afficherInterets();
});
function notifVoulue() {
  return $('#direct-notif').checked || $('#direct-notif-2').checked;
}
for (const id of ['#direct-notif', '#direct-notif-2']) {
  $(id).addEventListener('change', (e) => {
    $('#direct-notif').checked = e.target.checked;
    $('#direct-notif-2').checked = e.target.checked;
    ecrire('searchee-direct-notif', e.target.checked);
    synchroniserSurveillance();
  });
}
// 2.4.1 : notification activée par défaut (demande ItZzz), le réglage
// reste modifiable et gardé sur l'appareil.
if (lire('searchee-direct-notif', true)) {
  $('#direct-notif').checked = true; $('#direct-notif-2').checked = true;
}
// 2.4.1 : synchro de la surveillance arrière-plan. Extension : le
// service worker vérifie toutes les 3 minutes Chrome ouvert, page
// fermée ou non. Android : service de surveillance natif. Même config,
// même déduplication par URL, première charge sans flood.
let surveillanceInitialisee = lire('searchee-surveillance-initialisee', false);
function synchroniserSurveillance() {
  const favoris = (window.SearcheeI18n?.reglages().alertesPrix === false)
    ? [] : lire('searchee-favoris', [])
      .filter((f) => f.url && f.prix != null).slice(0, 20)
      .map((f) => ({ url: f.url, prix: f.prix, titre: f.titre }));
  const rSurv = window.SearcheeI18n?.reglages() || {};
  const config = { interets, sites: sitesChoisis(), notif: notifVoulue(), prenom: (rSurv.nom||'').trim().split(/\s+/)[0] || '', heuresCalmesDebut: rSurv.heuresCalmesDebut || '', heuresCalmesFin: rSurv.heuresCalmesFin || '', sonNotif: rSurv.sonNotif !== false,
    vues: [...fluxVues].slice(-600), initialise: surveillanceInitialisee,
    favoris };
  try { chrome.storage?.local?.set({ 'searchee-surveillance': config }); } catch {}
  try { window.SearcheeAndroid?.configurerSurveillance?.(JSON.stringify(config)); } catch {}
}
async function fusionnerVuesSurveillance() {
  try {
    const stocke = await chrome.storage?.local?.get('searchee-surveillance');
    const config = stocke?.['searchee-surveillance'];
    if (config?.vues) for (const u of config.vues) fluxVues.add(u);
    if (config?.initialise) surveillanceInitialisee = true;
  } catch {}
}
function notifier(nouvelles) {
  if (!notifVoulue() || !nouvelles.length) return;
  if (window.SearcheeI18n?.enHeuresCalmes?.()) return; // heures calmes
  const reglagesNotif = window.SearcheeI18n?.reglages() || {};
  if (reglagesNotif.vibrationNotif !== false) { try { navigator.vibrate?.(120); } catch {} }
  try {
    const a = nouvelles[0];
    const salutation = window.SearcheeI18n?.salutation?.() || '';
    const titre = (salutation ? salutation + ' — ' : '') + (nouvelles.length > 1
      ? `${nouvelles.length} nouvelles annonces Searchee`
      : `Nouvelle annonce : ${a.interet || 'centre d’intérêt'}`);
    const texte = `${a.titre} — ${prixFmt(a.prix)} sur ${a.plateforme}`;
    // Android : vraie notification système, clic = annonce ouverte.
    if (window.SearcheeAndroid?.notifierAnnonce) {
      window.SearcheeAndroid.notifierAnnonce(titre, texte,
        nouvelles.length > 1 ? '' : a.url);
      return;
    }
    const id = 'searchee-annonce-'
      + [...String(a.url)].reduce((h, c) => ((h * 31) + c.charCodeAt(0)) >>> 0, 7).toString(36);
    chrome.notifications.create(id, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title: titre, message: texte,
    });
    try {
      chrome.storage?.local?.get('searchee-notif-liens').then((s) => {
        const liens = s?.['searchee-notif-liens'] || {};
        liens[id] = nouvelles.length > 1 ? null : a.url;
        chrome.storage.local.set({ 'searchee-notif-liens': liens });
      });
    } catch {}
  } catch { /* notification refusée : le flux reste affiché, sans insister */ }
}
function trierFlux() {
  const date = (a) => Date.parse(a.publieLe || 0) || 0;
  // 2.3.2 : équilibre D'ABORD par centre d'intérêt, puis par plateforme.
  // Avant, seul l'équilibre par plateforme existait et le score marge
  // faisait que « écran gaming » (marges faciles, beaucoup d'annonces)
  // écrasait PS5 et Xbox Series S : que des écrans en haut.
  const priorite = (a) => a.plateforme === 'Leboncoin' ? 0
    : a.plateforme === 'Vinted' ? 1 : a.plateforme === 'eBay' ? 2 : 3;
  const dedupe = [...new Map(fluxAnnonces.map((a) => [a.url, a])).values()];
  const ordreInterets = interets.map((i) => i.q);
  const rangInteret = (q) => { const i = ordreInterets.indexOf(q); return i < 0 ? 999 : i; };
  const equilibrerPlateformes = (liste) => {
    const parPlateforme = new Map();
    for (const a of liste) {
      if (!parPlateforme.has(a.plateforme)) parPlateforme.set(a.plateforme, []);
      parPlateforme.get(a.plateforme).push(a);
    }
    for (const groupe of parPlateforme.values())
      groupe.sort((x, y) => (y._scoreJour || 0) - (x._scoreJour || 0)
        || date(y) - date(x) || (x.prix ?? 1e9) - (y.prix ?? 1e9));
    const plateformes = [...parPlateforme.entries()]
      .sort((a, b) => priorite({ plateforme: a[0] }) - priorite({ plateforme: b[0] })
        || (b[1][0]?._scoreJour || 0) - (a[1][0]?._scoreJour || 0));
    const out = [];
    let reste = true;
    while (reste) {
      reste = false;
      for (const [, groupe] of plateformes)
        if (groupe.length) { out.push(groupe.shift()); reste = true; }
    }
    return out;
  };
  // Rotation équitable : un tour = une annonce de chaque centre, dans
  // l'ordre des centres de ItZzz. Chaque intérêt est visible dès le haut.
  const equilibrerInterets = (liste) => {
    const parInteret = new Map();
    for (const a of liste) {
      const q = a.interet || '';
      if (!parInteret.has(q)) parInteret.set(q, []);
      parInteret.get(q).push(a);
    }
    const groupes = [...parInteret.entries()]
      .sort((a, b) => rangInteret(a[0]) - rangInteret(b[0]))
      .map(([, g]) => equilibrerPlateformes(g));
    const out = [];
    let reste = true;
    while (reste) {
      reste = false;
      for (const g of groupes)
        if (g.length) { out.push(g.shift()); reste = true; }
    }
    return out;
  };
  const nouvelles = dedupe.filter((a) => a.nouveau && !a.statutAchat);
  const autres = dedupe.filter((a) => !a.nouveau && !a.statutAchat);
  const indisponibles = dedupe.filter((a) => a.statutAchat);
  fluxAnnonces = [...equilibrerInterets(nouvelles), ...equilibrerInterets(autres),
    ...equilibrerInterets(indisponibles)];
}
function rendreDescriptionsEtFiltresJour() {
  const descs = interets.map(it => descriptionsJour[it.q]).filter(Boolean);
  $('#descriptions-jour').innerHTML = descs.map(d =>
    `<div class="description-produit"><h2 class="description-titre">${esc(d.titre)}</h2><p>${esc(d.texte)}</p>` +
    (d.ageNiveau ? `<p class="age-badge age-${esc(d.ageNiveau)}">${d.ageNiveau==='encore-bien'?'Toujours adapté aujourd’hui':d.ageNiveau==='commence-dater'?'Commence à vieillir':d.ageNiveau==='tres-vieux'?'Très vieux / obsolète':'Âge à vérifier'}</p>` : '') +
    '</div>').join('');
  const defs = window.SearcheeMoteur.filtresIntelligents
    ? window.SearcheeMoteur.filtresIntelligents(fluxAnnonces, interets.map(i=>i.q).join(' '), 'occasion') : [];
  const sig = defs.map(d=>d.id+':'+d.valeurs.map(v=>v.valeur+'('+v.nb+')').join(',')).join('|');
  if (sig !== signatureFiltresJour) {
    signatureFiltresJour = sig;
    for (const id of Object.keys(filtresJour))
      if (!defs.some(d=>d.id===id && d.valeurs.some(v=>v.valeur===filtresJour[id]))) delete filtresJour[id];
    $('#jour-filtres-intelligents').innerHTML = defs.map(d =>
      `<label>${esc(d.label)} <select data-jour-filtre="${esc(d.id)}" aria-label="Filtrer par ${esc(d.label.toLowerCase())}">` +
      `<option value="">Tout (${fluxAnnonces.length})</option>` +
      d.valeurs.map(v=>`<option value="${esc(v.valeur)}"${filtresJour[d.id]===v.valeur?' selected':''}>${esc(v.valeur)} (${v.nb})</option>`).join('') +
      '</select></label>').join('');
    for (const sel of document.querySelectorAll('[data-jour-filtre]'))
      sel.addEventListener('change', () => { filtresJour[sel.dataset.jourFiltre] = sel.value; afficherFlux(); });
  }
}
let voirToutJour = false;
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-voir-tout-jour]')) { voirToutJour = !voirToutJour; afficherFlux(); }
  const btn = e.target.closest('[data-meilleur-modele]');
  if (btn) {
    const q = btn.dataset.meilleurModele;
    const zone = btn.parentElement.querySelector('.reponse-meilleur-modele');
    const liste = fluxAnnonces.filter((a) => a.interet === q);
    const m = meilleurModeleSection(q, liste);
    if (!zone) return;
    zone.hidden = false;
    zone.innerHTML = m
      ? `<p>En performance de base, le meilleur modèle ici : <strong>${esc(m.annonce.titre)}</strong>`
        + (m.traits.length ? ` — ${esc([m.marque, ...m.traits].filter(Boolean).join(', '))}.` : '.')
        + ` Évalué d’après les caractéristiques du modèle indiquées dans les annonces, et non d’après l’état de cette annonce précise (${esc(prixFmt(m.annonce.prix))} sur ${esc(m.annonce.plateforme)}).</p>`
      : '<p>Annonces insuffisantes dans cette section pour déterminer le meilleur modèle de façon fiable.</p>';
  }
});
/*TOP-DEBUT*/
/* 2.3.3 : petit top en haut de CHAQUE section (une section par centre).
   Centre générique sans modèle précis (ex. « écran gaming ») : Le meilleur
   (marque/modèle/perf déduits des seules specs écrites dans les annonces),
   Le moins cher sérieux, Meilleure affaire si distincte.
   Produit précis (PS5, Xbox Series S) : sélection habituelle meilleure
   affaire / bon plan petit prix / choix sûr, jamais « meilleur modèle ».
   HS, échanges, accessoires, jeux, indisponibles et prix suspects sont
   exclus du top. Aucune spec absente de l'annonce n'est inventée. */
const sansAccJour = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function centreGeneriqueJour(q) {
  const qs = sansAccJour(q);
  if (/\b(ps[1-5]|playstation \d|xbox|switch|iphone \d|galaxy s\d)/.test(qs)) return false;
  try {
    const idn = window.SearcheeMoteur?.identiteRecherche?.(q);
    if (idn) return !!idn.generique;
  } catch {}
  // Repli : un code modèle (lettre+chiffre ou chiffre+lettre) = précis.
  return !/\b(?=[a-z0-9]*\d)(?=[a-z0-9]*[a-z])[a-z0-9]{3,}\b/.test(qs);
}
function annonceExclueTop(a) {
  if (!a || a.statutAchat || a.hs || a.prixSuspectVerifie) return true;
  if (a.defautGrave || window.SearcheeMoteur?.defautGrave?.(a)) return true; // écran cassé & co : jamais dans le top
  if (a.prix == null || !(a.prix > 0)) return true;
  const t = sansAccJour([a.titre, a.description, a.etat].filter(Boolean).join(' '));
  try {
    if (window.SearcheeMoteur?.estHS?.(a)?.hs) return true;
    if (window.SearcheeMoteur?.estEchangeRecherche?.(a.titre, a.description)) return true;
    if (window.SearcheeMoteur?.estJeuVideo?.(sansAccJour(a.titre), a.url || '')) return true;
  } catch {}
  if (/\b(hs|hors service|pour pieces|en panne|ne fonctionne pas|a reparer|defectueux|ecran casse|dalle cassee|pixels? morts?)\b/.test(t)
      && !/\b(pas|non|aucun) (hs|defectueux|pour pieces|en panne)\b/.test(t)) return true;
  if (/\b(je cherche|je recherche|recherche un|echange|troc|swap|wanted|looking for|suche|tausche|cerco|busco|zoek|szukam)\b/.test(t)
      && !/\b(pas d echange|aucun echange|no swap)\b/.test(t)) return true;
  // Accessoires / pas le produit : support, bras, câble, jeu, manette seule…
  if (/^(support|bras|pied|socle|cable|adaptateur|alimentation|chargeur|coque|housse|etui|protection|verre trempe|dalle seule|carte mere|telecommande seule|manette seule|jeu|jeux)\b/.test(t.trim())) return true;
  if (/\b(support (mural|ecran|moniteur)|bras (articule|ecran|moniteur)|pied d ecran|socle seul|alimentation seule|cable seul|manette seule|controller only|boite seule|boite vide|notice seule|pour pieces)\b/.test(t)) return true;
  return false;
}
function specsJour(a) {
  const t = sansAccJour([a.titre, a.description, a.etat].filter(Boolean).join(' '));
  const traits = []; let score = 0;
  const taille = t.match(/\b(1[7-9]|2[0-9]|3[0-9]|4[0-9]|5[0-9])(?:[.,](\d))?\s*(pouces|inch|")/)
    || (a.attributs?.ecran?.[0] ? [null, String(a.attributs.ecran[0]).replace(',', '.')] : null);
  if (taille) { const v = parseFloat(String(taille[1]).replace(',', '.')); traits.push(`${String(v).replace('.', ',')} pouces`); score += Math.min(18, Math.max(0, (v - 21) * 1.4)); }
  const hz = t.match(/\b(60|75|100|120|144|160|165|170|180|200|240|280|360|480)\s*hz\b/);
  if (hz) { traits.push(`${hz[1]} Hz`); score += Math.min(30, (+hz[1] - 60) / 6); }
  if (/\b(4k|uhd|3840|2160p)\b/.test(t)) { traits.push('4K'); score += 26; }
  else if (/\b(qhd|wqhd|1440p|2560\s*x\s*1440|2k)\b/.test(t)) { traits.push('QHD (1440p)'); score += 20; }
  else if (/\b(full ?hd|fhd|1080p|1920\s*x\s*1080)\b/.test(t)) { traits.push('Full HD (1080p)'); score += 10; }
  else if (/\b(hd|720p)\b/.test(t)) { traits.push('HD (720p)'); score += 3; }
  if (/\boled\b/.test(t)) { traits.push('dalle OLED'); score += 18; }
  else if (/mini[ -]?led/.test(t)) { traits.push('dalle Mini-LED'); score += 15; }
  else if (/\b(nano ?ips|ips)\b/.test(t)) { traits.push('dalle IPS'); score += 10; }
  else if (/\bva\b/.test(t)) { traits.push('dalle VA'); score += 7; }
  else if (/\btn\b/.test(t)) { traits.push('dalle TN'); score += 3; }
  if (/\bhdr\b/.test(t)) { traits.push('HDR'); score += 4; }
  if (/\b1\s*ms\b/.test(t)) { traits.push('1 ms'); score += 4; }
  if (/(g-?sync|freesync)/.test(t)) { traits.push(/g-?sync/.test(t) ? 'G-Sync' : 'FreeSync'); score += 4; }
  if (/(incurve|curved|ultrawide|21:9)/.test(t)) { traits.push('incurvé'); score += 4; }
  const stock = t.match(/\b(1|2|4)\s*(to|tb)\b/) || t.match(/\b(128|256|512|825|1000)\s*(go|gb)\b/);
  if (stock && !hz) { traits.push(`${stock[1]} ${/to|tb/.test(stock[2]) ? 'To' : 'Go'}`); score += Math.min(12, Math.log2(parseFloat(stock[1]) * (/to|tb/.test(stock[2]) ? 1000 : 1)) ); }
  // Marques reconnues dans le titre : petit bonus seulement, les specs
  // écrites priment toujours sur le nom.
  const marque = (a.attributs?.marque?.[0])
    || ['LG','Samsung','Asus','MSI','Dell','BenQ','AOC','Iiyama','Gigabyte','HP','Acer','ViewSonic','Philips','Huawei','Xiaomi','Sony','Apple','Logitech','SteelSeries','Razer']
      .find((m) => new RegExp(`\\b${sansAccJour(m)}\\b`).test(t));
  if (marque) { score += 5; }
  if (/(neuf|comme neuf)/.test(t)) { traits.push('comme neuf'); score += 8; }
  else if (/tres bon etat/.test(t)) { traits.push('très bon état'); score += 6; }
  else if (/bon etat/.test(t)) { traits.push('bon état'); score += 3; }
  if (/(rayure|raye|defaut|trace d usure|mauvais etat|etat moyen)/.test(t)) score -= 10;
  if (a.photo) score += 3;
  if (a.livraison) score += 2;
  return { traits, marque: marque || null, score };
}
function topPourSection(q, liste) {
  const serieuses0 = (liste || []).filter((a) => !annonceExclueTop(a));
  if (!serieuses0.length) return [];
  const prixTries = serieuses0.map((a) => a.prix).sort((x, y) => x - y);
  const mediane = prixTries[Math.floor(prixTries.length / 2)] || null;
  // Prix suspectement bas vs le reste de la section : jamais dans le top.
  // Seuil bas : en générique les prix varient légitimement (24" pas cher
  // vs 32" 4K) ; seuls les prix vraiment suspects sortent du top.
  const serieuses = serieuses0.filter((a) => !mediane || serieuses0.length < 4 || a.prix >= mediane * 0.25);
  if (!serieuses.length) return [];
  const parPrix = [...serieuses].sort((x, y) => (x.prixTotal ?? x.prix) - (y.prixTotal ?? y.prix));
  const moinsCher = parPrix[0];
  const marge = (a) => (a.marge != null ? a.marge
    : (a.prixHabituel && a.prixHabituel > a.prix ? a.prixHabituel - a.prix : 0));
  const meilleureAffaire = [...serieuses]
    .filter((a) => a.prix > moinsCher.prix)
    .sort((x, y) => (marge(y) - marge(x)) || ((y._scoreJour || 0) - (x._scoreJour || 0))
      || (x.prix - y.prix))[0] || null;
  const choix = []; const vues = new Set();
  const ajouter = (etiquette, a, raison) => {
    if (a && !vues.has(a.url)) { choix.push({ etiquette, annonce: a, raison }); vues.add(a.url); }
  };
  if (centreGeneriqueJour(q)) {
    // Le meilleur : perf déduite des specs écrites, prix cohérent exigé
    // (pas un prix délirant, pas un prix suspect).
    const notes = serieuses.map((a) => {
      const s = specsJour(a);
      const ratio = mediane ? a.prix / mediane : 1;
      const penalitePrix = ratio > 1 ? Math.min(22, (ratio - 1) * 16) : 0;
      return { a, ...s, total: s.score - penalitePrix + Math.min(8, (a._scoreJour || 0) / 8) };
    }).sort((x, y) => y.total - x.total || x.a.prix - y.a.prix);
    const top = notes[0];
    const details = [top.marque, ...top.traits].filter(Boolean).join(', ');
    ajouter('Le meilleur', top.a, details
      ? `${details} : le plus complet parmi les annonces du jour pour « ${q} », à un prix cohérent.`
      : `Le meilleur compromis relevé dans les annonces du jour pour « ${q} » (état et prix), sans caractéristique précisée dans l’annonce.`);
    if (moinsCher.url === top.a.url) {
      choix[0].raison += ' C’est également l’annonce sérieuse la moins chère.';
    } else {
      ajouter('Le moins cher', moinsCher,
        'Le prix le plus bas parmi les annonces sérieuses de cette section aujourd’hui.');
    }
    if (meilleureAffaire && meilleureAffaire.url !== top.a.url)
      ajouter('Meilleure affaire', meilleureAffaire,
        marge(meilleureAffaire) > 0
          ? `≈ ${prixFmt(marge(meilleureAffaire))} sous le prix habituel.`
          : 'Bon rapport état/prix dans cette section.');
    return choix.slice(0, 3);
  }
  // Produit précis : sélection habituelle, pas de « meilleur modèle ».
  ajouter('Meilleure affaire', meilleureAffaire || moinsCher,
    meilleureAffaire && marge(meilleureAffaire) > 0
      ? `≈ ${prixFmt(marge(meilleureAffaire))} sous le prix habituel.` : 'La plus intéressante de cette section.');
  ajouter('Petit prix', moinsCher, 'Le prix le plus bas parmi les annonces sérieuses de cette section.');
  const sur = serieuses.find((a) => a.type && a.type !== 'particuliers' && a.livraison)
    || serieuses.find((a) => a.livraison && a.photo)
    || serieuses.find((a) => a.photo);
  ajouter('Choix fiable', sur, sur && sur.type && sur.type !== 'particuliers'
    ? 'Vendeur professionnel / reconditionné, livraison possible.' : 'Photo et livraison disponibles.');
  for (const a of parPrix) { if (choix.length >= 3) break; ajouter('Bonne affaire', a, ''); }
  const ordre = ['Meilleure affaire', 'Petit prix', 'Choix fiable', 'Bonne affaire'];
  return choix.sort((x, y) => ordre.indexOf(x.etiquette) - ordre.indexOf(y.etiquette)).slice(0, 3);
}
function meilleurModeleSection(q, liste) {
  // Performance de base du MODÈLE seulement : specs écrites (taille,
  // résolution, Hz, dalle, stockage), jamais l'état de l'annonce,
  // ni photo, livraison ou marge.
  const serieuses = (liste || []).filter((a) => !annonceExclueTop(a));
  if (!serieuses.length) return null;
  const notes = serieuses.map((a) => {
    const s = specsJour(a);
    const traits = s.traits.filter((x) => !/(neuf|bon état|état)/i.test(x));
    let score = s.score;
    if (/(neuf|comme neuf)/.test(sansAccJour(a.titre + ' ' + (a.etat || '')))) score -= 8;
    else if (/tres bon etat/.test(sansAccJour(a.titre + ' ' + (a.etat || '')))) score -= 6;
    else if (/bon etat/.test(sansAccJour(a.titre + ' ' + (a.etat || '')))) score -= 3;
    if (a.photo) score -= 3;
    if (a.livraison) score -= 2;
    return { annonce: a, traits, marque: s.marque, score };
  }).sort((x, y) => y.score - x.score || x.annonce.prix - y.annonce.prix);
  return notes[0];
}
/*TOP-FIN*/
function afficherFlux() {
  trierFlux();
  rendreDescriptionsEtFiltresJour();
  const prixMinJ = parseFloat($('#jour-prix-min')?.value) || null;
  const prixMaxJ = parseFloat($('#jour-prix-max')?.value) || null;
  const nomsSites = nomsSitesChoisis();
  const fluxAffiche = fluxAnnonces
    .filter(a => !nomsSites || nomsSites.has(a.plateforme))
    .filter(a => !prixMinJ || (a.prix != null && a.prix >= prixMinJ))
    .filter(a => !prixMaxJ || (a.prix != null && a.prix <= prixMaxJ))
    .filter(a => Object.entries(filtresJour).every(([id,v]) => !v || (a.attributs?.[id] || []).includes(v)));
  const vide = fluxChargement
    ? '<p class="chargement-jour">Préparation de vos annonces du jour : recherche des meilleures annonces correspondant à vos centres d’intérêt…</p>'
    : '<p class="aide">Aucune annonce intéressante à afficher pour le moment pour vos centres d’intérêt. Nouvelle vérification dans 3 minutes.</p>';
  // 2.3.2/2.3.3 : une section par centre d'intérêt, chacune visible,
  // avec son petit top en haut. Un centre sans résultat le dit.
  const sectionsJour = () => {
    const ordre = interets.map((i) => i.q);
    const parInteret = new Map(ordre.map((q) => [q, []]));
    for (const a of fluxAffiche) {
      if (!parInteret.has(a.interet || '')) parInteret.set(a.interet || '', []);
      parInteret.get(a.interet || '').push(a);
    }
    return [...parInteret.entries()].map(([q, liste]) => {
      const top = topPourSection(q, liste);
      const urlsTop = new Set(top.map((t) => t.annonce.url));
      const reste = liste.filter((a) => !urlsTop.has(a.url));
      return `<section class="jour-section-interet" aria-label="Annonces du jour : ${esc(q)}">`
      + `<h3 class="jour-section-titre">${esc(q)} <span class="categorie-compteur">${liste.length}</span></h3>`
      + (liste.length && centreGeneriqueJour(q)
        ? `<button type="button" class="btn-meilleur-modele" data-meilleur-modele="${esc(q)}">Lequel est le meilleur ?</button><div class="reponse-meilleur-modele" hidden role="status"></div>`
        : '')
      + (liste.length
        ? (top.length
            ? `<div class="jour-top"><p class="jour-top-titre">La sélection — ${esc(q)}</p>`
              + `<div class="rangee-offres jour-top-rangee">${top.map((t, i) => carte(t.annonce, t.etiquette, i, t.raison)).join('')}</div></div>`
            : '')
          + (reste.length
            ? (voirToutJour
              ? `<div class="grille">${reste.map((a, i) => carte(a, null, i + top.length)).join('')}</div>`
              : `<div class="rangee-offres">${reste.map((a, i) => carte(a, null, i + top.length)).join('')}</div>`)
            : '')
        : '<p class="aide">Aucune annonce intéressante pour ce centre d’intérêt pour le moment. Nouvelle vérification dans 3 minutes.</p>')
      + '</section>';
    }).join('');
  };
  $('#flux-direct').innerHTML = fluxAffiche.length
    ? sectionsJour()
      + (fluxAffiche.length > 2
        ? `<button type="button" class="btn-voir-tout" data-voir-tout-jour aria-expanded="${voirToutJour}">${voirToutJour ? 'Réduire' : `Voir tout (${fluxAffiche.length} annonces)`}</button>` : '')
    : (fluxAnnonces.length ? '<p class="aide">Aucune annonce du jour ne correspond à ces filtres. Retirez un filtre ou cliquez sur Tout effacer.</p>' : vide);
  const catsJour = Object.values(fluxCategories)
    .map(c => ({ ...c, annonces: c.annonces.filter(a => !nomsSites || nomsSites.has(a.plateforme)) }))
    .filter((c) => c.annonces.length && c.id !== 'voisins');
  const blocCats = $('#bloc-categories-jour');
  if (blocCats) {
    blocCats.hidden = !catsJour.length;
    $('#categories-jour').innerHTML = catsJour.map((c) =>
      `<details class="categorie"><summary><span class="categorie-titre">${esc(c.label)}</span>` +
      `<span class="categorie-compteur">${c.annonces.length}</span></summary>` +
      `<div class="grille">${c.annonces.map((a, i) => carte(a, null, i)).join('')}</div></details>`).join('');
  }
  $('#direct-compte').textContent = fluxAffiche.length
    ? `${fluxAffiche.length} annonce${fluxAffiche.length > 1 ? 's' : ''} du jour` : '';
}
async function passageDirect() {
  if (!interets.length) return;
  if (fluxEnCours) {
    // Pas un clic dans le vide : on revérifie dès la fin du passage en cours.
    reverifierApres = true;
    $('#direct-etat').textContent = 'Vérification déjà en cours… une nouvelle vérification suivra immédiatement.';
    return;
  }
  fluxEnCours = true;
  const generation = fluxGeneration;
  const abandonne = () => generation !== fluxGeneration;
  $('#btn-direct-maintenant').textContent = 'Vérification en cours…';
  fluxChargement = fluxAnnonces.length === 0;
  afficherFlux();
  const sites = sitesChoisis();
  // Purge : les annonces d'anciens centres d'intérêt retirés ne doivent
  // pas rester en haut et masquer le nouvel intérêt (bug « pods AirPods » :
  // l'ancien flux Vinted gardé sur l'appareil écrasait tout).
  const interetsActuels = new Set(interets.map((i) => i.q));
  fluxAnnonces = fluxAnnonces.filter((a) => !a.interet || interetsActuels.has(a.interet));
  for (const id of Object.keys(fluxCategories))
    fluxCategories[id].annonces = fluxCategories[id].annonces.filter((a) => !a.interet || interetsActuels.has(a.interet));
  const etats = [];
  const essentiels = []; // Leboncoin/Vinted/eBay, affichés en haut, jamais enterrés
  const nouvelles = [];
  try {
    for (const it of interets) {
      if (abandonne()) return;
      const data = await chercher(it.q, sites, true);
      if (data.description) { descriptionsJour[it.q] = data.description; ecrire('searchee-jour-descriptions', descriptionsJour); }
      if (abandonne()) return; // arrêté entre-temps : on ne touche plus à rien
      const libelleSite = (s) => s.statut === 'bloque' ? 'bloqué temporairement'
        : s.statut === 'ok' ? s.nb + ' annonce' + (s.nb > 1 ? 's' : '')
        : s.statut === 'lent' ? 'trop lent cette fois'
        : s.statut === 'pas_encore' ? 'pas encore lisible'
        : s.statut === 'vide' ? 'aucun résultat' : 'problème temporaire';
      etats.push(...data.sites.map((s) => `${it.q} · ${s.site} (${libelleSite(s)})`));
      for (const nom of ['Leboncoin', 'Vinted', 'eBay']) {
        const s = data.sites.find((x) => x.site === nom);
        if (s) essentiels.push(`${nom} (${libelleSite(s)})`);
      }
      // État des essentiels visible tout de suite, en haut de la page.

      for (const a of data.annonces) {
        if (it.prixMax && (a.prix == null || a.prix > it.prixMax)) continue;
        if (a.hs || a.prixSuspectVerifie) continue;
        if (data.mefianceSous != null && a.prix != null && a.prix < data.mefianceSous) continue;
        const dejaVue = fluxVues.has(a.url);
        const dejaAffichee = fluxAnnonces.some((x) => x.url === a.url);
        const propre = { ...a };
        propre.interet = it.q;
        propre.prixHabituel = data.prixHabituel;
        propre.marge = (data.prixHabituel && a.prix && data.prixHabituel > a.prix)
          ? Math.round(data.prixHabituel - a.prix) : null;
        const ratioMarge = (data.prixHabituel && a.prix)
          ? Math.max(0, Math.min(0.65, 1 - a.prix / data.prixHabituel)) : 0;
        const ageJours = a.publieLe ? Math.max(0, (Date.now() - Date.parse(a.publieLe)) / 864e5) : 30;
        const bonusRecence = ageJours <= 1 ? 18 : ageJours <= 3 ? 12 : ageJours <= 7 ? 7 : ageJours <= 30 ? 3 : 0;
        propre._scoreJour = Math.round(ratioMarge * 60) + bonusRecence + (a.photo ? 6 : 0);
        propre.nouveau = !fluxPremierPassage && !dejaVue && !a.statutAchat;
        if (a.statutAchat) { propre.marge = null; propre._scoreJour = 0; }
        if (propre.nouveau) { propre.apparueLe = Date.now(); nouvelles.push(propre); }
        fluxVues.add(a.url);
        if (dejaAffichee) {
          const ancien = fluxAnnonces.find((x) => x.url === a.url);
          Object.assign(ancien, propre, { nouveau: ancien.nouveau || propre.nouveau,
            apparueLe: propre.apparueLe || ancien.apparueLe });
        } else {
          fluxAnnonces.push(propre);
        }
      }
      for (const c of (data.categories || []).filter((c) => c.id !== 'voisins')) {
        fluxCategories[c.id] = fluxCategories[c.id] || { id: c.id, label: c.label, annonces: [] };
        for (const a of c.annonces) {
          if (it.prixMax && (a.prix == null || a.prix > it.prixMax)) continue;
          if (!fluxCategories[c.id].annonces.some((x) => x.url === a.url))
            fluxCategories[c.id].annonces.push({ ...a, interet: it.q });
        }
      }
      fluxChargement = false;
      afficherFlux();
    }
    if (abandonne()) return;
    trierFlux();
    ecrire('searchee-direct-vues', [...fluxVues].slice(-600));
    ecrire('searchee-truc-du-jour', fluxAnnonces.slice(0, 300));
    const heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    $('#direct-etat').textContent =
      `Vérifié à ${heure}.`
      + (nouvelles.length ? ` ${nouvelles.length} nouvelle${nouvelles.length > 1 ? 's' : ''} annonce${nouvelles.length > 1 ? 's' : ''} en haut !` : '');
  
    afficherFlux();
    notifier(nouvelles);
    surveillanceInitialisee = true;
    ecrire('searchee-surveillance-initialisee', true);
    synchroniserSurveillance();
    fluxPremierPassage = false;
  } catch {
    if (abandonne()) return;
    $('#direct-etat').textContent = fluxAnnonces.length
      ? 'Problème temporaire pendant la vérification : voici néanmoins vos annonces du jour. Nouvelle tentative dans 15 minutes.'
      : 'Problème temporaire pendant la vérification. Nouvelle tentative dans 15 minutes.';
    afficherFlux();
  } finally {
    fluxEnCours = false;
    fluxChargement = false;
    $('#btn-direct-maintenant').textContent = 'Vérifier maintenant';
    if (reverifierApres && fluxActif) {
      reverifierApres = false;
      passageDirect();
    } else {
      reverifierApres = false;
    }
  }
}
function demarrerFluxDirect() {
  if (!interets.length) {
    $('#direct-etat-accueil').textContent =
      'Ajoutez d’abord un centre d’intérêt, puis consultez vos annonces du jour.';
    $('#interet-q').focus();
    return;
  }
  montrer('direct');
  filtrerFluxSelonSites();
  const interetsActuels = new Set(interets.map((i) => i.q));
  fluxAnnonces = fluxAnnonces
    .filter((a) => !a.interet || interetsActuels.has(a.interet))
    .map((a) => ({ ...a, nouveau: false, apparueLe: null }));
  fluxChargement = fluxAnnonces.length === 0;
  afficherFlux();
  $('#direct-etat').textContent = fluxAnnonces.length
    ? 'Voici vos annonces du jour. Vérification des nouvelles annonces en cours…'
    : 'Préparation de vos annonces du jour…';
  fluxActif = true;
  $('#btn-direct-arreter').disabled = false;
  passageDirect();
  if (minuteurFlux) clearInterval(minuteurFlux);
  minuteurFlux = setInterval(() => { if (!document.hidden) passageDirect(); }, 15 * 60 * 1000);
}
function arreterFluxDirect() {
  fluxActif = false;
  fluxGeneration++; // abandonne le passage en cours : plus rien ne s'ajoute, l'état reste « Arrêté »
  reverifierApres = false;
  if (minuteurFlux) { clearInterval(minuteurFlux); minuteurFlux = null; }
  $('#btn-direct-arreter').disabled = true;
  $('#btn-direct-maintenant').textContent = 'Vérifier maintenant';
}
$('#btn-direct-demarrer').addEventListener('click', demarrerFluxDirect);
$('#btn-direct-arreter').addEventListener('click', () => {
  arreterFluxDirect();
  $('#direct-etat').textContent = 'Recherche arrêtée, mais vos annonces du jour restent affichées. Vos centres d’intérêt sont conservés sur cet ordinateur.';
});
$('#btn-direct-maintenant').addEventListener('click', () => {
  if (!interets.length) return;
  fluxActif = true;
  $('#btn-direct-arreter').disabled = false;
  if (!fluxEnCours)
    $('#direct-etat').textContent = 'Vérification des nouvelles annonces en cours…';
  passageDirect();
});
afficherInterets();


for (const id of ['#jour-prix-min','#jour-prix-max'])
  $(id)?.addEventListener('input', afficherFlux);
$('#jour-filtres-reset')?.addEventListener('click', () => {
  $('#jour-prix-min').value=''; $('#jour-prix-max').value='';
  filtresJour = {}; signatureFiltresJour = ''; afficherFlux();
});
