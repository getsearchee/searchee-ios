'use strict';
/* Searchee — même front que la maquette, moteur complet dans le navigateur (moteur.js).
   Favoris, alertes, thème et recherches récentes : sur l'appareil (localStorage). */

// Les 29 plateformes de la maquette, groupées par type.
// Rien coché = tous les sites.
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
// Mode Neuf : deuxième espace, mêmes écrans, accent violet, marchands FR.
const GROUPES_NEUF = [
  ['Comparateurs', [
    ['idealo','Idealo'],['ledenicheur','LeDénicheur'],['kelkoo','Kelkoo'],
    ['twenga','Twenga'],['bingshopping','Bing Shopping'],
  ]],
  ['Marchands', [
    ['amazon','Amazon'],['cdiscount','Cdiscount'],['fnac','Fnac'],['darty','Darty'],
    ['boulanger','Boulanger'],['leclerc','E.Leclerc'],['auchan','Auchan'],
    ['manomano','ManoMano'],['leroymerlin','Leroy Merlin'],['castorama','Castorama'],
    ['electrodepot','Electro Dépôt'],['rakuten','Rakuten'],
  ]],
  ['Tech / audio', [
    ['ldlc','LDLC'],['materiel','Materiel.net'],['rueducommerce','Rue du Commerce'],
    ['topachat','Top Achat'],['alternate','Alternate'],['sonvideo','Son-Vidéo'],
    ['cobra','Cobra'],['cultura','Cultura'],['decathlon','Decathlon'],
  ]],
  ['Autres pays', [
    ['amazon-de','Amazon Allemagne'],['amazon-es','Amazon Espagne'],['amazon-it','Amazon Italie'],
    ['amazon-nl','Amazon Pays-Bas'],['amazon-be','Amazon Belgique'],['amazon-uk','Amazon Royaume-Uni'],
    ['amazon-pl','Amazon Pologne'],['amazon-se','Amazon Suède'],['idealo-de','Idealo Allemagne'],
    ['idealo-es','Idealo Espagne'],['mediamarkt-de','MediaMarkt Allemagne'],['saturn-de','Saturn Allemagne'],
    ['alternate-de','Alternate Allemagne'],['bol-nl','bol Pays-Bas'],['coolblue-nl','Coolblue Pays-Bas'],
    ['pccomponentes-es','PcComponentes Espagne'],['mediaworld-it','MediaWorld Italie'],
    ['currys-uk','Currys Royaume-Uni'],['argos-uk','Argos Royaume-Uni'],
  ]],
  ['Tout internet', [
    ['bingweb','Recherche web (Bing)'],['ddgweb','Recherche web (DuckDuckGo)'],
    ['qwantweb','Recherche web (Qwant)'],
  ]],
];
const SITES_NEUF = GROUPES_NEUF.flatMap(([, sites]) => sites);
let modeNeuf = document.documentElement.dataset.mode === 'neuf';
const groupesActuels = () => modeNeuf ? GROUPES_NEUF : GROUPES_SITES;
const sitesActuels = () => modeNeuf ? SITES_NEUF : SITES;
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

let favoris = lire('searchee-favoris', []);        // favoris, à part
let enregistres = lire('searchee-enregistres', []); // enregistrés, à part
let panier = lire('searchee-panier', []);           // panier unique neuf + occasion + jour
let alertes = lire('searchee-alertes', []);        // {id,q,prixMax,sites,vues:[url],nouvelles:[]}
let dernier = null;                                 // dernière réponse du moteur
window.SearcheeAnnoncesVisibles = () => [...(dernier?.annonces || []),
  ...(dernier?.categories || []).flatMap((c) => c.annonces || []), ...(dernier?.pepites || []), ...favoris, ...enregistres, ...panier];
// 4.7.5 : pool IA = principal seulement. Avant, Demander à Searchee AI
// piochait dans Visibles (accessoires/pièces/favoris/panier mélangés) :
// « écran gaming » recommandait une batterie Xiaomi rangée en
// Accessoires. La visionneuse garde Visibles pour retrouver toute carte.
window.SearcheeAnnoncesPrincipales = () => [...new Map(
  (dernier?.annonces || []).filter((a) => a && (!a.categorie || a.categorie === 'principal'))
    .map((a) => [a.url || a.titre, a])).values()];
window.SearcheeModeNeuf = () => modeNeuf;
window.SearcheeContexteAnalyse = () => dernier ? {
  prixHabituel: dernier.prixHabituel ?? null,
  prixLeMoinsCher: dernier.prixLeMoinsCher ?? null,
  prixNeuf: modeNeuf ? (dernier.prixLeMoinsCher ?? null) : null,
  mefianceSous: dernier.mefianceSous ?? null,
  recherche: dernier.recherche || '',
} : {};
window.SearcheeBasculeMode = (produit) => {
  modeNeuf = !modeNeuf; dernier = null; inclusions.clear();
  appliquerMode(); $('#q').value = produit;
  sansVariantesProchainSubmit = true; montrer('recherche');
  $('#form-recherche').requestSubmit();
};
document.addEventListener('searchee-listes-change', () => {
  favoris = lire('searchee-favoris', []);
  enregistres = lire('searchee-enregistres', []);
  panier = lire('searchee-panier', []);
  afficherListes();
});

/* ---------- thème clair / sombre ---------- */
/* 4.9.5 : plus de bouton Clair/Sombre ; le choix reste dans
   la configuration, les paramètres et Personnaliser. */
function appliquerTheme() {}
function appliquerMode() {
  document.documentElement.dataset.mode = modeNeuf ? 'neuf' : 'occasion';
  try { localStorage.setItem('searchee-mode', modeNeuf ? 'neuf' : 'occasion'); } catch {}
  try { const u = new URL(location.href);
    u.searchParams.set('mode', modeNeuf ? 'neuf' : 'occasion');
    history.replaceState(null, '', u); } catch {}
  const btn = $('#btn-mode-neuf');
  if (btn) { btn.textContent = modeNeuf ? 'Recherche occasion' : 'Recherche neuf';
    btn.setAttribute('aria-pressed', String(modeNeuf)); }
  $('#q').placeholder = modeNeuf
    ? 'Machine à laver, canapé, vélo, manteau…'
    : 'Table en bois, vélo de ville, manteau, machine à laver…';
  // 2.3.7 : rien sélectionné de base = on cherche partout, sauf choix
  // explicite « plateformes par défaut » dans les paramètres.
  const prefPlateformes = window.SearcheeI18n?.reglages().plateformes;
  sitesSelectionnes = new Set(prefPlateformes === 'principales'
    ? ['leboncoin', 'vinted', 'ebay']
    : prefPlateformes === 'leboncoin' ? ['leboncoin'] : []);
  rendreSites();
}
$('#btn-mode-neuf')?.addEventListener('click', () => {
  modeNeuf = !modeNeuf; dernier = null; inclusions.clear();
  appliquerMode(); retourAccueil();
});
appliquerTheme();

/* ---------- vues ---------- */
function montrer(vue) {
  document.body.dataset.vue = vue;
  $('#vue-recherche').hidden = vue !== 'recherche';
  $('#vue-resultats').hidden = vue !== 'resultats';
  window.scrollTo({ top: 0 });
}

function retourAccueil() {
  arreterSurveillanceDispo();
  montrer('recherche');
  $('#panneau-variantes').hidden = true;
  $('#panneau-photo').hidden = true;
  const signaler = $('#panneau-signaler'); if (signaler) signaler.hidden = true;
  document.querySelectorAll('.message-fond,.analyse-fenetre').forEach((e) => e.remove());
  $('#etat-recherche').textContent = '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
  $('#q').focus({ preventScroll: true });
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-accueil]')) retourAccueil();
});
function compteurs() { afficherListes(); afficherAlertes(); afficherRecentes(); }

/* ---------- où chercher : rien sélectionné = partout ----------
   2.3.7 (ItZzz) : de base AUCUN site n'est sélectionné et la
   recherche regarde partout. ItZzz peut toucher autant de sites qu’il veut : la
   recherche ne regarde alors que ceux-là, sans limite de nombre. Retoucher un site le désélectionne ;
   quand il n'en reste aucun, on repart partout. */
let sitesSelectionnes = new Set();
const sitesChoisis = () => [...sitesSelectionnes]; // [] = partout, pour le moteur
function rendreSites() {
  let i = 0;
  $('#sites').innerHTML = groupesActuels().map(([groupe, sites]) =>
    `<div class="groupe-sites"><p class="groupe-titre">${esc(groupe)}</p><div class="groupe-liste">` +
    sites.map(([id, nom]) => { const coche = sitesSelectionnes.has(id);
      return `<button type="button" class="chip chip-site${coche ? ' actif' : ''}" data-site="${id}" aria-pressed="${coche}" title="${coche ? 'Sélectionné : la recherche porte uniquement sur ce site. Touchez pour retirer' : 'Touchez pour chercher uniquement sur ce site'}"><span class="coche" aria-hidden="true">${coche ? '✓' : ''}</span>${esc(nom)}</button>`; }).join('') +
    '</div></div>').join('');
  const n = sitesSelectionnes.size;
  $('#aide-sites').textContent = n === 0
    ? 'Aucun site n’est sélectionné : la recherche porte sur tous les sites. Vous pouvez aussi en choisir autant que vous le souhaitez : la recherche portera uniquement sur ceux-ci.'
    : `La recherche portera uniquement sur ${n === 1 ? 'ce site' : 'ces ' + n + ' sites'}. Vous pouvez en ajouter autant que vous le souhaitez, ou touchez « Chercher partout » pour revenir à tous les sites.`;
  const btn = $('#btn-tout-recocher');
  if (btn) btn.disabled = n === 0;
}
document.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-site]');
  if (chip) {
    const id = chip.dataset.site;
    if (sitesSelectionnes.has(id)) sitesSelectionnes.delete(id);
    else sitesSelectionnes.add(id);
    rendreSites(); return;
  }
  if (e.target.closest('[data-tout-recocher]')) {
    sitesSelectionnes = new Set(); // retour à « partout »
    rendreSites();
  }
});
rendreSites();
appliquerMode();

/* ---------- cartes d'annonces ---------- */
function dateLisible(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d)) return String(iso).length <= 30 ? String(iso) : null; // ex. 2ememain : « Hier », « 21 déc. 26 »
  const jours = Math.floor((Date.now() - d) / 864e5);
  if (jours <= 0) return "aujourd'hui";
  if (jours === 1) return 'hier';
  if (jours < 30) return `il y a ${jours} jours`;
  return 'le ' + d.toLocaleDateString('fr-FR');
}
const DRAPEAUX_PAYS = {}; // 2.3.7 : plus d'emoji drapeau, le nom du pays suffit
const LIBELLES_STATUT = { achat_en_cours: 'Achat en cours', reserve: 'Réservé', vendu: 'Vendu' };
// 2.4.1 : affaire claire, sans note cheap — écart au prix habituel,
// seulement sur la sélection (pas de surcharge sur toutes les cartes).
function etiquetteAffaire(a, etiquette) {
  const habituel = dernier?.prixHabituel;
  if (!etiquette || !habituel || a.prix == null || a.hs || a.statutAchat || !a.photo || ['Marktplaats','Kleinanzeigen','Subito','2dehands','2ememain'].includes(a.plateforme)
      || a.stock === 'Rupture de stock') return '';
  const ecart = Math.round((1 - a.prix / habituel) * 100);
  if (ecart < 5) return '';
  const mot = ecart >= 30 ? 'Excellente affaire'
    : ecart >= 15 ? 'Bonne affaire' : 'Prix intéressant';
  return `<span class="affaire-badge">${mot} · −${ecart} % sous le prix habituel</span>`;
}
// 2.4.1 : historique prix local par produit recherché (sur l'appareil,
// aucun compte) : plus bas observé, jamais vu aussi bas, tendance.
const resultatsHistorises = new WeakSet();
function historiquePrix(data) {
  if (!data || data.prixLeMoinsCher == null) return '';
  if (window.SearcheeI18n && !window.SearcheeI18n.reglages().historique)
    return '';
  const cle = (modeNeuf ? 'neuf|' : 'occasion|')
    + data.recherche.toLowerCase().trim();
  let tout = {};
  try { tout = JSON.parse(localStorage.getItem('searchee-historique-prix') || '{}'); } catch {}
  const entree = tout[cle] || { plusBas: null, observations: [] };
  const avant = entree.plusBas;
  if (!resultatsHistorises.has(data)) {
    resultatsHistorises.add(data);
    entree.observations = [...(entree.observations || []),
      { prix: data.prixLeMoinsCher, le: Date.now() }].slice(-40);
    entree.plusBas = avant == null
      ? data.prixLeMoinsCher : Math.min(avant, data.prixLeMoinsCher);
    tout[cle] = entree;
    const cles = Object.keys(tout);
    if (cles.length > 120) for (const k of cles.slice(0, cles.length - 120)) delete tout[k];
    try { localStorage.setItem('searchee-historique-prix', JSON.stringify(tout)); } catch {}
  }
  if (avant == null) return '';
  const obs = entree.observations || [];
  let tendance = '';
  if (obs.length >= 4) {
    const moitie = Math.floor(obs.length / 2);
    const moy = (l) => l.reduce((n, o) => n + o.prix, 0) / l.length;
    const debut = moy(obs.slice(0, moitie)), fin = moy(obs.slice(moitie));
    if (fin < debut * 0.93) tendance = ' · prix en baisse ces derniers temps';
    else if (fin > debut * 1.07) tendance = ' · prix en hausse ces derniers temps';
    else tendance = ' · prix stable';
  }
  return data.prixLeMoinsCher <= avant
    ? `<span class="historique-prix">Jamais vu aussi bas sur cet appareil (plus bas observé avant : ${esc(prixFmt(avant))})${tendance}</span>`
    : `<span class="historique-prix">Plus bas déjà observé sur cet appareil : ${esc(prixFmt(avant))}${tendance}</span>`;
}
function devScoresActifs() { // 3.9.9 : le réglage développeur fait vraiment quelque chose
  try { return !!JSON.parse(localStorage.getItem('searchee-dev') || '{}').scores; } catch { return false; }
}
function carte(a, etiquette, rang = 99) {
  const libelleStatut = a.libelleStatut || LIBELLES_STATUT[a.statutAchat]
    || (a.stock === 'Rupture de stock' ? 'Rupture de stock' : null);
  // Photos : les premières (sélection, haut de page) tout de suite, le reste
  // différé au défilement. La place est déjà réservée (aspect-ratio), donc
  // rien ne bouge et tout s'affiche d'un coup, comme demandé.
  const prioritaire = rang < 3;
  const fav = favoris.some((f) => f.url === a.url);
  const instant = !a.neuf && !libelleStatut && (/aujourd'hui|à l'instant/i.test(a.publieLe || '') || dateLisible(a.publieLe) === "aujourd'hui");
  const details = [libelleStatut ? `<span class="statut-achat">${esc(libelleStatut)}</span>` : '', `<span class="plateforme">${esc(a.plateforme)}</span>`,
    dateLisible(a.publieLe) ? `<span>Publiée ${esc(dateLisible(a.publieLe))}</span>` : '',
    a.lieu ? `<span>${esc(a.lieu)}</span>` : '',
    a.incluseAussi ? `<span>Incluse aussi : ${esc(a.incluseAussi)}</span>` : '',
    a.etat ? `<span>${esc(a.etat)}</span>` : '',
    ...(() => {
      // 4.9.24 : taille/pointure lue dans l'annonce, affichée telle
      // quelle ; si un filtre taille ou les tailles préférées sont
      // actifs et que l'annonce ne précise rien, on le dit sobrement.
      const cat = window.SearcheeMoteur?.categorieTaille?.(dernier?.recherche || '');
      if (!cat) return [];
      const connues = a.attributs?.[cat] || [];
      const lib = cat === 'pointure' ? 'Pointure' : 'Taille';
      if (connues.length) return [`<span>${lib} ${esc(connues.join(' / '))}</span>`];
      const r = window.SearcheeI18n?.reglages() || {};
      const prefs = cat === 'pointure' ? r.pointuresPreferees : r.taillesPreferees;
      const filtreActif = filtresDynamiques[cat] && filtresDynamiques[cat] !== '__toutes__';
      return (filtreActif || (Array.isArray(prefs) && prefs.length))
        ? [`<span>${lib} non précisée</span>`] : [];
    })(),
    a.stock && a.stock !== 'Rupture de stock' ? `<span class="stock-neuf stock-${esc(a.stock === 'En stock' ? 'ok' : a.stock === 'Précommande' ? 'precommande' : 'limite')}">${esc(a.stock)}</span>` : '',
    a.neuf && a.pays && a.paysCode !== 'FR' ? `<span class="pays-neuf">${DRAPEAUX_PAYS[a.paysCode] || ''} ${esc(a.pays)}</span>` : '',
    a.fraisLivraison === 0 ? '<span>Livraison gratuite</span>'
      : a.fraisLivraison != null ? `<span>Livraison ${esc(prixFmt(a.fraisLivraison))}</span>`
      : a.livraison ? '<span>Livraison possible</span>' : ''].filter(Boolean).join('');
  const pastilles = a.pastilles || window.SearcheeMoteur?.pastillesEtat?.(a) || [];
  const pastillesHtml = pastilles.slice(0, 2).length
    ? `<div class="pastilles-etat">${pastilles.slice(0, 2).map((p) => `<span class="pastille pastille-${esc(p.type)}">${esc(p.label)}</span>`).join('')}</div>` : '';
  const article = `<article class="carte${libelleStatut ? ' indisponible' : ''}" data-url-annonce="${esc(a.url)}" tabindex="0" role="button" aria-label="Voir en grand : ${esc(a.titre)}">
    <div class="photo-zone">
      ${a.photo ? `<img src="${esc(a.photo)}" data-photos-secours="${esc((a.photos || []).slice(1).join('|'))}" alt="${esc(a.titre)}" loading="${prioritaire ? 'eager' : 'lazy'}"${prioritaire ? ' fetchpriority="high"' : ''} decoding="async" referrerpolicy="no-referrer">` : '<span class="sans-photo"><span class="sans-photo-s" aria-hidden="true">S</span><span>Photo non disponible sur le site source</span></span>'}
      ${a.neuf && !libelleStatut && !a.hs ? '<span class="badge-neuf">Neuf</span>' : ''}
      ${a.neuf && a.paysCode && a.paysCode !== 'FR' ? `<span class="badge-pays">${DRAPEAUX_PAYS[a.paysCode] || ''} ${esc(a.pays)}</span>` : ''}
      ${libelleStatut ? `<span class="badge-achat badge-achat-${esc(a.statutAchat || 'rupture')}">${esc(libelleStatut)}</span>` : ''}
      ${instant ? '<span class="badge-instant">Aujourd’hui</span>' : ''}
      ${a.pepite && !libelleStatut && !instant ? `<span class="badge-pepite">${esc(a.pepite.etiquette)}</span>` : ''}
      ${a.hs ? '<span class="badge-hs">Hors service / pour pièces</span>' : ''}
      ${a.pastillePrix && !libelleStatut && !a.hs ? `<span class="badge-trop-cher">${esc(a.pastillePrix)}</span>` : ''}
    </div>
    <div class="corps">
      <div class="prix-ligne"><span class="prix">${esc(prixFmt(a.prix))}</span>${etiquetteAffaire(a, etiquette)}
      ${a.prixTotal != null && a.prix != null && a.prixTotal !== a.prix ? `<span class="prix-total">soit ${esc(prixFmt(a.prixTotal))} livraison comprise</span>` : ''}
      ${a.prixOriginal != null ? `<span class="prix-total">${esc(Number(a.prixOriginal).toLocaleString('fr-FR', { maximumFractionDigits: 2 }))} ${esc(a.devise)} ≈ ${esc(prixFmt(a.prix))} (taux approx. 1 ${esc(a.devise)} = ${esc(String(a.tauxConversion).replace('.', ','))} €)</span>` : ''}</div>
      ${a.avertissementPays ? `<p class="avertissement-pays">${esc(a.avertissementPays)}</p>` : ''}
      <p class="titre">${esc(a.titre)}</p>
      <div class="details">${details}</div>
      ${pastillesHtml}
      ${devScoresActifs() ? `<p class="dev-score">dev · nature ${esc(a.nature || a.categorie || 'principale')} · rang ${rang} · ${esc(a.plateforme || '')}${a.hs ? ' · HS' : ''}${a.pastillePrix ? ' · ' + esc(a.pastillePrix) : ''}</p>` : ''}
      ${a.pepite ? `<p class="pepite-raisons"><strong>${esc(a.pepite.niveau || 'Ressemblance')} · ${esc(a.pepite.pct ?? Math.round((a.pepite.score||0)*10))} %</strong> — ${esc((a.pepite.raisons||[]).join(' · '))}${a.pepite.notePhoto ? ' · ' + esc(a.pepite.notePhoto) : ''}<br>${esc(a.pepite.avertissement || 'Ressemblance seulement, pas une authentification.')} ${esc(a.pepite.verifier || '')}</p>` : ''}
    </div></article>`;
  return etiquette ? `<div class="selection-item"><p class="etiquette">${esc(etiquette)}</p>${article}</div>` : article;
}
document.addEventListener('click', (e) => {
  const btnAnalyse = e.target.closest('[data-analyser-annonce]');
  if (btnAnalyse && dernier) {
    const url = btnAnalyse.dataset.analyserAnnonce;
    const a = [...(dernier.annonces || []),
      ...(dernier.categories || []).flatMap((c) => c.annonces || []),
      ...(dernier.pepites || []), ...favoris].find((x) => x.url === url);
    if (a) window.SearcheeMessage?.analyserAnnonceUI(a, {
      prixHabituel: dernier.prixHabituel, prixLeMoinsCher: dernier.prixLeMoinsCher,
      mefianceSous: dernier.mefianceSous,
      annonces: [...(dernier.annonces || []),
        ...(dernier.categories || []).flatMap((c) => c.annonces || [])],
      recherche: dernier.recherche });
    return;
  }
  const bascule = e.target.closest('[data-bascule]');
  if (bascule) {
    const produit = bascule.dataset.bascule.trim();
    modeNeuf = !modeNeuf; dernier = null; inclusions.clear();
    appliquerMode();
    $('#q').value = produit;
    sansVariantesProchainSubmit = true;
    montrer('recherche');
    $('#form-recherche').requestSubmit();
    return;
  }
});
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-fav]');
  if (!btn) return;
  const url = btn.dataset.fav;
  if (favoris.some((f) => f.url === url)) {
    favoris = favoris.filter((f) => f.url !== url);
  } else {
    const a = [...(dernier?.annonces || []), ...(dernier?.categories || []).flatMap((c) => c.annonces || []), ...(dernier?.pepites || []), ...alertes.flatMap((al) => al.nouvelles || []), ...favoris]
      .find((x) => x.url === url);
    if (a) {
      favoris.unshift({ ...a, favoriDepuis: Date.now(), prixInitial: a.prix ?? null });
      // Serveur facultatif : surveillance baisse de prix entre utilisateurs.
      try { window.SearcheeServeur?.surveillerPrix?.(a.url, a.prix ?? null, a.titre || ''); } catch {}
    }
  }
  ecrire('searchee-favoris', favoris);
  compteurs();
  if (dernier) afficherResultats();
});

/* ---------- recherche : un seul appel, tout s'affiche d'un coup ---------- */
// Cache sur l'appareil : refaire la même recherche dans les 15 minutes
// (3 si des sites lents n'avaient pas été attendus) répond instantanément.
// 3.2.0 : messages d'erreur visibles 10 secondes maximum, puis ils partent.
let minuteurErreur = null;
function afficherErreur(texte) {
  const zone = $('#etat-recherche');
  if (!zone) return;
  zone.textContent = texte || '';
  zone.classList.add('message-erreur');
  clearTimeout(minuteurErreur);
  if (texte) minuteurErreur = setTimeout(() => {
    zone.textContent = ''; zone.classList.remove('message-erreur');
  }, 10000);
}
window.SearcheeErreur = afficherErreur;
function cacheLire(cle) {
  const c = lire('searchee-cache-recherches', {})[cle];
  return c && Date.now() - c.t < c.ttl ? { ...c.data, cache: true, dureeMs: 0 } : null;
}
function cacheEcrire(cle, data) {
  const partiel = (data.sites || []).some((s) => ['lent','erreur'].includes(s.statut)
    || (['Leboncoin','Vinted','eBay'].includes(s.site) && s.statut === 'bloque'));
  if (partiel) { // jamais de « Tout » tronqué gardé en cache
    const tout0 = lire('searchee-cache-recherches', {}); delete tout0[cle];
    ecrire('searchee-cache-recherches', tout0); return;
  }
  const tout = lire('searchee-cache-recherches', {});
  tout[cle] = { t: Date.now(), ttl: (cle.startsWith('neuf|') ? (partiel ? 3 : 10) : (partiel ? 3 : 15)) * 60 * 1000, data };
  for (const k of Object.keys(tout).sort((a, b) => tout[b].t - tout[a].t).slice(3))
    delete tout[k]; // on ne garde que les 3 dernières
  ecrire('searchee-cache-recherches', tout);
}
let recherchePoussee = null; // null = auto (art/vintage), true/false = choix ItZzz
function artOuVintage(q) {
  return /(dudouyt|prouve|perriand|royere|aalto|eames|meuble|buffet|commode|armoire|art deco|annees (30|40)|vintage|ancien|brocante|designer|ebeniste)/i
    .test(q.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
}
/* 2.3.3 : petite carte d'étapes, progression honnête liée aux vraies
   phases (pas de minuteur qui invente, pas de grand bloc de sites). */
let etapesDebut = 0;
function etapesRecherche(etape) {
  const bloc = $('#etapes-recherche'); if (!bloc) return;
  if (etape === 0) { bloc.hidden = true; return; }
  if (etape === 1) etapesDebut = Date.now();
  bloc.hidden = false;
  bloc.querySelectorAll('[data-etape]').forEach((li) => {
    const n = Number(li.dataset.etape);
    li.classList.toggle('faite', n < etape);
    li.classList.toggle('en-cours', n === etape);
  });
  const barre = $('#etapes-barre-remplie');
  if (barre) barre.style.width = Math.round(((etape - 0.5) / 5) * 100) + '%';
}
async function etapesTerminer() {
  etapesRecherche(5);
  const barre = $('#etapes-barre-remplie'); if (barre) barre.style.width = '100%';
  document.querySelectorAll('#etapes-recherche [data-etape]')
    .forEach((li) => { li.classList.add('faite'); li.classList.remove('en-cours'); });
  // Laisser la carte se voir un instant, sans ralentir pour rien.
  const reste = 750 - (Date.now() - etapesDebut);
  if (reste > 0) await new Promise((r) => setTimeout(r, reste));
  etapesRecherche(0);
}
let verificationEnCours = null; // affichage progressif : vérif en arrière-plan
let majBandeauVerif = null; // progression de la vérif profonde des volets
async function chercher(q, sites, sansCache = false, surEtape = null, differerVerif = false) {
  const cle = 'v240|' + (modeNeuf ? 'neuf|' : '') + q.toLowerCase() + '|' + [...(sites || [])].sort().join(',');
  if (!sansCache) { const enCache = cacheLire(cle); if (enCache) { surEtape?.(4); return enCache; } }
  surEtape?.(2); // Recherche sur les sites
  const data = modeNeuf
    ? await window.SearcheeMoteur.rechercherNeuf(q, { sites, sansCache })
    : await window.SearcheeMoteur.rechercher(q, { sites, sansCache,
        // Coupe-circuit serveur : recherche poussée coupée = jamais lancée.
        recherchePoussee: window.SearcheeServeur?.fonctionCoupee?.('recherche-poussee')
          ? false : recherchePoussee });
  surEtape?.(3); // Tri des annonces (fait par le moteur, affichage ensuite)
  const verifier = async () => {
    if (window.SearcheeMoteur.verifierImagesPrincipal) {
      surEtape?.(4); // Vérification prix / photos
      await window.SearcheeMoteur.verifierImagesPrincipal(data, q, modeNeuf ? 'neuf' : 'occasion').catch(() => {});
    }
    // 2.3.9 : pendant que ItZzz regarde la sélection, les volets sont
    // revérifiés annonce par annonce ; les cas douteux sont cherchés
    // sur le web (ce que c'est, pour quelle plateforme), avec cache.
    if (window.SearcheeMoteur.verifierCategoriesProfond && window.SearcheeMoteur.flagAdmin?.('verifProfonde') !== false) {
      await window.SearcheeMoteur.verifierCategoriesProfond(
        data, q, modeNeuf ? 'neuf' : 'occasion', {
          surProgres: (fait, total) => majBandeauVerif?.(fait, total),
        }).catch(() => {});
    }
    cacheEcrire(cle, data);
  };
  if (differerVerif) { verificationEnCours = verifier(); return data; }
  await verifier();
  return data;
}
// 2.0.0 : variante proposée avant les résultats (PS5 Slim/Digital/
// lecteur/Pro…) pendant que la recherche précharge en arrière-plan.
// « Tout » toujours là ; Entrée ou ignorer = Tout, jamais bloquant.
let resoudreChoixVariante = null;
let sansVariantesProchainSubmit = false;
function demanderVariante(variantes) {
  return new Promise((resolve) => {
    resoudreChoixVariante = resolve;
    $('#variantes-question').textContent = variantes.question;
    $('#variantes-options').innerHTML = variantes.options.map((o, i) =>
      `<button type="button" data-variante="${i}" class="${o.tout ? 'tout' : ''}">${esc(o.label)}${o.detail ? `<small>${esc(o.detail)}</small>` : ''}</button>`).join('');
    $('#panneau-variantes').hidden = false;
    $('#panneau-variantes').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    document.querySelector('[data-variante="0"]')?.focus({ preventScroll: true });
  });
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-variante]');
  if (!btn || !resoudreChoixVariante) return;
  const resolve = resoudreChoixVariante; resoudreChoixVariante = null;
  $('#panneau-variantes').hidden = true;
  resolve(Number(btn.dataset.variante));
});
$('#form-recherche').addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = $('#q').value.trim();
  if (!q) { $('#etat-recherche').textContent = 'Écrivez ce que vous cherchez, par exemple « table en bois » ou « vélo de ville ».'; return; }
  // Entrée pendant le choix de variante = Tout, sans relancer.
  if (resoudreChoixVariante) {
    const resolve = resoudreChoixVariante; resoudreChoixVariante = null;
    $('#panneau-variantes').hidden = true;
    resolve(0);
    return;
  }
  const btn = $('#btn-chercher');
  arreterSurveillanceDispo();
  btn.disabled = true;
  btn.textContent = 'Un instant…'; $('#etat-recherche').textContent = '';
  etapesRecherche(1); // Traitement de la demande
  try {
    inclusions.clear(); filtresDynamiques = {}; signatureFiltres = ''; voirToutPrincipal = false; voirToutGroupes.clear();
    // Préchargement immédiat : le choix de variante ne fait pas attendre.
    const promesse = chercher(q, sitesChoisis(), false, etapesRecherche, true);
    promesse.catch(() => {});
    let option = null;
    const variantes = sansVariantesProchainSubmit ? null
      : window.SearcheeMoteur.analyserVariantes?.(q);
    sansVariantesProchainSubmit = false;
    if (variantes?.options?.length > 1) {
      option = variantes.options[await demanderVariante(variantes)] || variantes.options[0];
    }
    dernier = await promesse;
    if (option && !(option.tout && !option.requetesAlt && !option.filtre)) {
      // Variante : on vérifie avant de copier, sinon la copie affichée
      // ne profiterait pas de la vérification en arrière-plan.
      if (verificationEnCours) { await verificationEnCours.catch(() => {}); verificationEnCours = null; }
      const copie = typeof structuredClone === 'function'
        ? structuredClone(dernier) : dernier;
      dernier = window.SearcheeMoteur.appliquerVariante(
        copie, option, modeNeuf ? 'neuf' : 'occasion');
      if (!option.tout && !option.filtre && option.requete
          && window.SearcheeMoteur.verifierImagesPrincipal)
        await window.SearcheeMoteur.verifierImagesPrincipal(
          dernier, option.requete, modeNeuf ? 'neuf' : 'occasion').catch(() => {});
    }
    enregistrerRecente(q);
    $('#etat-recherche').textContent = '';
      etapesRecherche(5); // Sélection des meilleures
    afficherResultats();
    await etapesTerminer();
    montrer('resultats');
    demarrerSurveillanceDispo();
    // Progressif : sélection déjà visible, vérification prix/photos et
    // tri approfondi des volets continuent en arrière-plan, sans saut.
    if (verificationEnCours) {
      const bandeau = $('#etapes-resultats');
      const rechercheAffichee = dernier;
      if (bandeau) { bandeau.hidden = false;
        bandeau.textContent = 'Vérification prix / photos en cours… la sélection peut encore évoluer légèrement.';
        majBandeauVerif = (fait, total) => {
          bandeau.textContent = `Tri approfondi des catégories : ${fait}/${total} annonces douteuses vérifiées…`;
        }; }
      verificationEnCours.then(() => {
        majBandeauVerif = null;
        if (dernier !== rechercheAffichee) return;
        const y = window.scrollY;
        afficherResultats();
        window.scrollTo({ top: y });
        const blocCats = $('#categories');
        if (blocCats) { blocCats.classList.remove('volets-maj');
          void blocCats.offsetWidth; blocCats.classList.add('volets-maj'); }
        if (bandeau) { bandeau.textContent = 'Vérification terminée : sélection et volets à jour.';
          bandeau.classList.add('terminee');
          setTimeout(() => { bandeau.hidden = true; bandeau.classList.remove('terminee'); }, 2600); }
        demarrerSurveillanceDispo();
      }).catch(() => { majBandeauVerif = null; if (bandeau) bandeau.hidden = true; });
      verificationEnCours = null;
    }
  } catch (err) {
    etapesRecherche(0);
    afficherErreur(err.message);
  } finally {
    btn.disabled = false; btn.textContent = 'Rechercher';
  }
});

/* ---------- 2.4.0 : stock/disponibilité revérifiés toutes les 30 s ----
   ItZzz veut le stock vérifié en continu, neuf ET occasion. Léger et
   honnête : seulement la sélection + le haut de liste (8 annonces max),
   seulement page de résultats visible et onglet au premier plan, arrêt
   dès qu'on quitte les résultats ou qu'on relance une recherche. Un
   site qui bloque n'est plus interrogé (voir moteur). Si une annonce
   mise en avant devient rupture/vendue/réservée, elle sort de la
   sélection, la suivante prend sa place, sans saut de défilement. */
let surveillanceDispo = null; // {timer, recherche, enCours}
function arreterSurveillanceDispo() {
  if (surveillanceDispo?.timer) clearInterval(surveillanceDispo.timer);
  surveillanceDispo = null;
}
function ciblesSurveillance() {
  if (!dernier) return [];
  const annonces = annoncesFiltrees();
  const selection = selectionDepuis(annonces).map(([, a]) => a);
  const haut = annonces.filter(a => !a.statutAchat && a.stock !== 'Rupture de stock').slice(0, 5);
  const vues = new Set(), out = [];
  for (const a of [...selection, ...haut])
    if (a?.url && !vues.has(a.url)) { vues.add(a.url); out.push(a); }
  return out.slice(0, 8);
}
async function verifierDispoMaintenant() {
  const s = surveillanceDispo;
  if (!s || s.enCours || !dernier || dernier !== s.recherche) return;
  if (document.visibilityState !== 'visible'
      || document.body.dataset.vue !== 'resultats') return;
  const cibles = ciblesSurveillance();
  if (!cibles.length) return;
  s.enCours = true;
  try {
    const stats = await window.SearcheeMoteur.verifierDisponibilite(cibles, { limite: 8 });
    if (!surveillanceDispo || dernier !== s.recherche) return;
    if (stats.changements.length) {
      // Prix le moins cher recalculé sur ce qui reste disponible.
      const dispo = (dernier.annonces || []).filter(a =>
        !a.statutAchat && a.stock !== 'Rupture de stock' && !a.hs && a.prix != null);
      if (dispo.length)
        dernier.prixLeMoinsCher = Math.min(...dispo.map(a => a.prixTotal ?? a.prix));
      const y = window.scrollY;
      afficherResultats();
      window.scrollTo({ top: y });
      const urls = new Set(stats.changements.map(c => c.url));
      document.querySelectorAll('[data-url-annonce]').forEach((el) => {
        if (urls.has(el.dataset.urlAnnonce)) el.classList.add('dispo-changee');
      });
      const bandeau = $('#etapes-resultats');
      if (bandeau) {
        const n = stats.changements.length;
        bandeau.hidden = false;
        bandeau.textContent = `Disponibilité revérifiée : ${n} annonce${n > 1 ? 's' : ''} plus disponible${n > 1 ? 's' : ''} (${stats.changements.map(c => c.apres).join(', ')}), sélection mise à jour.`;
        bandeau.classList.add('terminee');
        clearTimeout(bandeau._dispoTimer);
        bandeau._dispoTimer = setTimeout(() => {
          bandeau.hidden = true; bandeau.classList.remove('terminee');
        }, 5000);
      }
    }
  } catch { /* revérification ratée : on réessaiera au prochain passage */ }
  finally { if (surveillanceDispo === s) s.enCours = false; }
}
function demarrerSurveillanceDispo() {
  arreterSurveillanceDispo();
  if (!dernier || !window.SearcheeMoteur.verifierDisponibilite || window.SearcheeMoteur.flagAdmin?.('verifStock') === false) return;
  surveillanceDispo = { recherche: dernier, enCours: false, timer: null };
  // Résultats venus du cache (jusqu'à 15 min) : première vérification
  // presque tout de suite. Résultats frais : premier passage à 30 s.
  if (dernier.cache) setTimeout(verifierDispoMaintenant, 2000);
  surveillanceDispo.timer = setInterval(verifierDispoMaintenant, 30000);
}
/* Recherches récentes : {q, mode, sites cochés}. Ancien format (texte
   seul) toujours lu. Clic = relance immédiate, même mode, mêmes sites. */
function normaliserRecente(x) {
  if (typeof x === 'string') return { q: x, mode: 'occasion', sites: null };
  if (x && typeof x.q === 'string') return { q: x.q, mode: x.mode === 'neuf' ? 'neuf' : 'occasion',
    sites: Array.isArray(x.sites) ? x.sites : null };
  return null;
}
function lireRecentes() { return lire('searchee-recentes', []).map(normaliserRecente).filter(Boolean); }
function enregistrerRecente(q) {
  const entree = { q, mode: modeNeuf ? 'neuf' : 'occasion', sites: [...sitesSelectionnes] };
  const recentes = [entree, ...lireRecentes().filter((x) => !(x.q === q && x.mode === entree.mode))].slice(0, 6);
  ecrire('searchee-recentes', recentes);
  afficherRecentes();
}
function afficherRecentes() {
  const recentes = lireRecentes();
  $('#section-recentes').hidden = recentes.length === 0;
  $('#accueil-vide').hidden = recentes.length > 0;
  const btnTout = $('#btn-effacer-recentes');
  if (btnTout) btnTout.hidden = recentes.length === 0;
  $('#recentes').innerHTML = recentes.map((r, i) =>
    `<div class="recente"><button type="button" class="recente-relancer" data-recente="${i}" title="Relancer cette recherche"><span class="recente-texte">${esc(r.q)}</span><span class="recente-mode${r.mode === 'neuf' ? ' neuf' : ''}">${r.mode === 'neuf' ? 'Neuf' : 'Occasion'}</span><span class="recente-fleche" aria-hidden="true">↻</span></button><button type="button" class="recente-supprimer" data-supprimer-recente="${i}" title="Supprimer cette recherche" aria-label="Supprimer la recherche ${esc(r.q)}">✕</button></div>`).join('');
}
function supprimerRecente(i) {
  const recentes = lireRecentes();
  if (!recentes[i]) return;
  recentes.splice(i, 1);
  ecrire('searchee-recentes', recentes);
  afficherRecentes();
}
function effacerRecentes() {
  ecrire('searchee-recentes', []);
  afficherRecentes();
}
document.addEventListener('click', (e) => {
  const btnSuppr = e.target.closest('[data-supprimer-recente]');
  if (btnSuppr) { supprimerRecente(Number(btnSuppr.dataset.supprimerRecente)); return; }
  if (e.target.closest('[data-effacer-recentes]')) { effacerRecentes(); return; }
  const btn = e.target.closest('[data-recente]');
  if (!btn) return;
  const r = lireRecentes()[Number(btn.dataset.recente)];
  if (!r) return;
  modeNeuf = r.mode === 'neuf'; dernier = null; inclusions.clear();
  appliquerMode(); // tout recoché dans le bon mode, puis on remet ses sites
  if (r.sites?.length) {
    const valides = r.sites.filter((id) => sitesActuels().some(([i]) => i === id));
    if (valides.length) { sitesSelectionnes = new Set(valides); rendreSites(); }
  }
  $('#q').value = r.q;
  montrer('recherche');
  sansVariantesProchainSubmit = true;
  $('#form-recherche').requestSubmit(); // relance immédiate, animation d'étapes comprise
});
afficherRecentes();

/* ---------- affichage des résultats + filtres côté appareil ---------- */
const inclusions = new Map(); // modèle -> annonces ajoutées par « Inclure aussi »
function etatNormalise(etat) {
  const e = String(etat || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (!e) return null;
  if (/reconditionne|refurbished|occasion testee/.test(e)) return 'reconditionne';
  if (/comme neuf|like new|excellent|parfait/.test(e)) return 'comme-neuf';
  if (/tres bon|very good/.test(e)) return 'tres-bon';
  if (/mauvais|satisfaisant|pour pieces|defaut|fair/.test(e)) return 'mauvais';
  if (/^neuf|neuf avec|neuf sans|brand new|^new$|sealed/.test(e)) return 'neuf';
  if (/bon|good|occasion|used/.test(e)) return 'bon';
  return null;
}
function ageJours(publieLe) {
  if (!publieLe) return null;
  const s = String(publieLe).toLowerCase();
  if (/instant|aujourd/.test(s)) return 0;
  if (/hier/.test(s)) return 1;
  const m = s.match(/il y a (\d+) jour/); if (m) return Number(m[1]);
  const d = new Date(publieLe);
  return isNaN(d) ? null : Math.max(0, Math.floor((Date.now() - d) / 864e5));
}
const EDITIONS = ['512 Go','1 To','2 To','256 Go','128 Go','64 Go','Lecteur de disque','Digital','OLED','Lite','Pro','Max','Plus','Mini','Slim','Édition disque','All-Digital'];
function editionsPresentes(annonces) {
  return EDITIONS.filter(ed => annonces.some(a =>
    a.titre.toLowerCase().includes(ed.toLowerCase().replace(' go','')) ||
    a.titre.toLowerCase().includes(ed.toLowerCase())));
}
let filtresDynamiques = {}; // id -> valeur choisie (couleur, stockage…)
let signatureFiltres = '';
function appliquerFiltres(liste) {
  const prixMin = parseFloat($('#filtre-prix-min').value) || null;
  const prixMax = parseFloat($('#filtre-prix-max').value) || null;
  const etat = $('#filtre-etat').value;
  const recence = Number($('#filtre-recence').value) || null;
  const livraison = $('#filtre-livraison').value === 'oui';
  const reglages = window.SearcheeI18n?.reglages() || {};
  const prixMaxDefaut = parseFloat(reglages.prixMaxDefaut) || null;
  const exclues = String(reglages.plateformesExclues || '').split(',')
    .map(s => s.trim().toLowerCase()).filter(Boolean);
  const rangEtat = { 'mauvais':0, 'bon':1, 'tres-bon':2, 'comme-neuf':3, 'neuf':4, 'reconditionne':2 };
  const edition = $('#filtre-edition').value;
  const tri = $('#filtre-tri').value;
  let annonces = [...liste]
    .filter((a, i, arr) => arr.findIndex(x => x.url === a.url) === i)
    .filter(a => !prixMin || (a.prix != null && a.prix >= prixMin))
    .filter(a => !prixMax || (a.prix != null && a.prix <= prixMax))
    .filter(a => Object.entries(filtresDynamiques).every(([id,v]) => {
      if (!v || v === '__toutes__') return true;
      const vals = a.attributs?.[id] || [];
      // Taille/pointure : une autre taille connue est écartée, une
      // taille non précisée reste affichée (et signalée sur la carte).
      if (id === 'taille' || id === 'pointure')
        return !vals.length || vals.includes(v);
      return vals.includes(v);
    }))
    // 4.9.24 : tailles préférées des Paramètres, appliquées par
    // défaut sur les recherches vêtements/chaussures, sauf si
    // l'utilisateur choisit autre chose (ou « Toutes ») dans les filtres.
    .filter(a => {
      const cat = window.SearcheeMoteur?.categorieTaille?.(dernier?.recherche || '');
      if (!cat || filtresDynamiques[cat]) return true;
      const prefs = cat === 'pointure' ? reglages.pointuresPreferees : reglages.taillesPreferees;
      if (!Array.isArray(prefs) || !prefs.length) return true;
      const vals = a.attributs?.[cat] || [];
      return !vals.length || vals.some(v => prefs.includes(v));
    })
    .filter(a => !etat || etatNormalise(a.etat) === etat)
    .filter(a => !recence || (ageJours(a.publieLe) != null && ageJours(a.publieLe) <= recence))
    .filter(a => !livraison || a.livraison)
    .filter(a => !prixMaxDefaut || prixMax || (a.prix != null && a.prix <= prixMaxDefaut))
    .filter(a => !exclues.length || !exclues.includes(String(a.plateforme||'').toLowerCase()))
    .filter(a => reglages.modeRemise !== 'livraison' || a.livraison)
    .filter(a => reglages.modeRemise !== 'main-propre' || !a.livraison || a.lieu)
    .filter(a => !reglages.etatMin || modeNeuf
      || (rangEtat[etatNormalise(a.etat)] ?? 1) >= (rangEtat[reglages.etatMin] ?? 0))
    .filter(a => !edition || a.titre.toLowerCase().includes(edition.toLowerCase().replace(' go','')));
  const pasSerieux = (a) => !!(a.hs || a.prixSuspectVerifie || a.statutAchat);
  if (tri === 'pertinence')
    annonces.sort((x,y)=>(pasSerieux(x)-pasSerieux(y))
      || ((x.stock==='Rupture de stock')-(y.stock==='Rupture de stock'))
      || (x.prixTotal ?? x.prix ?? 1e9)-(y.prixTotal ?? y.prix ?? 1e9));
  if (tri === 'prix-asc') annonces.sort((x,y)=>(x.prixTotal ?? x.prix ?? 1e9)-(y.prixTotal ?? y.prix ?? 1e9));
  if (tri === 'prix-desc') annonces.sort((x,y)=>(y.prix ?? -1)-(x.prix ?? -1));
  if (tri === 'recent') annonces.sort((x,y)=>(ageJours(x.publieLe) ?? 9999)-(ageJours(y.publieLe) ?? 9999));
  annonces.sort((x,y)=>((!!x.statutAchat || x.stock==='Rupture de stock') - (!!y.statutAchat || y.stock==='Rupture de stock')));
  return annonces;
}
function annoncesFiltrees() {
  // Catégorie principale seulement : sélection et prix ne sont jamais
  // pollués par les jeux, accessoires, pièces ou autres modèles.
  return appliquerFiltres(dernier.annonces || []);
}
function categoriesFiltrees() {
  const cats = (dernier.categories || []).map(c => ({
    ...c, annonces: appliquerFiltres(c.annonces || []),
  })).filter(c => c.annonces.length);
  // Pas de volet « Autres modèles » : les autres modèles inclus en
  // arrière-plan ne s'affichent pas.
  return cats.filter(c => c.id !== 'voisins');
}
function selectionDepuis(annonces) {
  if (modeNeuf) {
    const dispo = annonces.filter(a => a.prix != null && a.stock !== 'Rupture de stock' && !a.hs && !a.tropCher && !a.prixSuspectVerifie)
      .sort((x,y)=>((x.paysCode&&x.paysCode!=='FR'?2:0)+(x.photo?0:1))-((y.paysCode&&y.paysCode!=='FR'?2:0)+(y.photo?0:1))||(x.prixTotal ?? x.prix)-(y.prixTotal ?? y.prix));
    const choix = [], vues = new Set();
    const ajouter = (etiquette, a) => { if (a && !vues.has(a.url)) { choix.push([etiquette,a]); vues.add(a.url); } };
    ajouter('Le moins cher', dispo[0]);
    ajouter('Choix fiable', dispo.find(a => a.stock === 'En stock' && a.url !== dispo[0]?.url)
      || dispo.find(a => a.livraison && a.url !== dispo[0]?.url));
    ajouter('Bonne affaire', dispo.find(a => a.prix > (dispo[0]?.prix ?? 0)));
    return choix.slice(0,3);
  }
  const ETR = ['Marktplaats','Kleinanzeigen','Subito','OLX Portugal','CustoJusto','willhaben','Tori','DoneDeal','2dehands','2ememain'];
  const rang = a => (ETR.includes(a.plateforme) ? 2 : 0) + (a.photo ? 0 : 1);
  const dispo = annonces.filter(a => !a.statutAchat && a.stock !== 'Rupture de stock' && a.prix != null && !a.hs && !a.prixSuspectVerifie)
    .sort((x,y)=>rang(x)-rang(y)||(x.prixTotal ?? x.prix)-(y.prixTotal ?? y.prix));
  const serieuses = dispo.filter(a => (dernier.mefianceSous == null || a.prix >= dernier.mefianceSous) && (!dernier.prixHabituel || a.prix <= dernier.prixHabituel * 1.6));
  const choix = [], vues = new Set();
  const ajouter = (etiquette, a) => { if (a && !vues.has(a.url)) { choix.push([etiquette,a]); vues.add(a.url); } };
  ajouter('Petit prix', serieuses[0]); // vraiment le moins cher sérieux
  ajouter('Meilleure affaire', serieuses.find(a => a.prix > (serieuses[0]?.prix ?? 0)));
  ajouter('Choix fiable', serieuses.find(a => a.type !== 'particuliers' && a.livraison)
    || serieuses.find(a => a.livraison));
  for (const a of serieuses) { if (choix.length >= 3) break; ajouter('Bonne affaire', a); }
  const ordre = ['Meilleure affaire','Petit prix','Choix fiable','Bonne affaire'];
  return choix.sort((x,y)=>ordre.indexOf(x[0])-ordre.indexOf(y[0])).slice(0,3);
}

/* ---------- 1.7.0 : moins cher d'abord, ligne, Voir tout ---------- */
let voirToutPrincipal = false;
const voirToutGroupes = new Set();
function ligneOffres(liste, etiquetteMoinsCher) {
  if (!liste.length) return '';
  const [moinsCher, ...autres] = liste;
  const etiquette = (moinsCher.hs || moinsCher.prixSuspectVerifie || moinsCher.statutAchat || moinsCher.stock === 'Rupture de stock') ? null : etiquetteMoinsCher;
  return `<div class="grille">${carte(moinsCher, etiquette, 0)}${autres.slice(0,2).map((a,i)=>carte(a,null,i+1)).join('')}</div>`
    + (autres.length > 2
      ? `<div class="rangee-offres" aria-label="Autres offres, de la moins chère à la plus chère">`
        + autres.slice(2).map((a, i) => carte(a, null, i + 3)).join('') + '</div>'
      : '');
}
function rendrePrincipal(annonces) {
  if (!annonces.length)
    return dernier.classement === 'libre'
      ? '<p class="aide">Aucun résultat avec ces filtres. Retirez un filtre.</p>'
      : '<p class="aide">Aucune annonce du modèle cherché avec ces filtres. Consultez les catégories triées à part ci-dessous, ou retirez un filtre.</p>';
  // Recherche générique : regroupée par modèle, moins cher d'abord.
  if (dernier.generique) {
    const parModele = new Map();
    for (const a of annonces) {
      const modele = a.modeleGroupe || 'Autres';
      if (!parModele.has(modele)) parModele.set(modele, []);
      parModele.get(modele).push(a);
    }
    const groupes = [...parModele.entries()]
      .map(([modele, liste]) => ({ modele, liste,
        moinsCher: Math.min(...liste.map(a => a.prixTotal ?? a.prix ?? 1e9)) }))
      .sort((x, y) => x.moinsCher - y.moinsCher);
    if (groupes.length > 1) return groupes.map(g =>
      `<section class="groupe-modele"><h3 class="groupe-modele-titre">${esc(g.modele)}`
      + `<span class="groupe-modele-prix">dès ${esc(prixFmt(g.moinsCher === 1e9 ? null : g.moinsCher))} · ${g.liste.length} offre${g.liste.length > 1 ? 's' : ''}</span></h3>`
      + (voirToutGroupes.has(g.modele)
        ? `<div class="grille">${g.liste.map((a, i) => carte(a, i === 0 ? 'Le moins cher' : null, i)).join('')}</div>`
        : ligneOffres(g.liste, 'Le moins cher'))
      + (g.liste.length > 2
        ? `<button type="button" class="btn-voir-tout" data-voir-tout-groupe="${esc(g.modele)}" aria-expanded="${voirToutGroupes.has(g.modele)}">${voirToutGroupes.has(g.modele) ? 'Réduire' : `Voir tout (${g.liste.length} offres)`}</button>`
        : '')
      + '</section>').join('');
  }
  // Modèle exact : le moins cher de tous les sites et pays en premier,
  // les autres offres exactes en une ligne, Voir tout déplie la grille.
  return (voirToutPrincipal
    ? `<div class="grille">${annonces.map((a, i) => carte(a, i === 0 ? 'La meilleure offre d’abord' : null, i)).join('')}</div>`
    : ligneOffres(annonces, 'La meilleure offre d’abord'))
    + (annonces.length > 2
      ? `<button type="button" class="btn-voir-tout" data-voir-tout aria-expanded="${voirToutPrincipal}">${voirToutPrincipal ? 'Réduire' : `Voir tout (${annonces.length} offres)`}</button>`
      : '');
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-voir-tout]')) {
    voirToutPrincipal = !voirToutPrincipal; afficherResultats(); return;
  }
  const g = e.target.closest('[data-voir-tout-groupe]');
  if (g) {
    const modele = g.dataset.voirToutGroupe;
    voirToutGroupes.has(modele) ? voirToutGroupes.delete(modele) : voirToutGroupes.add(modele);
    afficherResultats();
  }
});

function afficherResultats() {
  if (!dernier) return;
  const data = dernier;
  // Serveur facultatif, sans bloquer l'affichage : recherche sans aucun
  // résultat (mots agrégés anonymes) et prix vu plus bas sur un favori.
  try {
    const totalServeur = (data.nbAnnonces || 0)
      + (data.categories || []).reduce((n, c) => n + (c.annonces?.length || 0), 0)
      + (data.pepites || []).length;
    if (!totalServeur && data.recherche)
      window.SearcheeServeur?.recherchesVides?.(data.recherche);
    const urlsFavoris = new Map(favoris.filter((f) => f.url)
      .map((f) => [f.url, f.prixInitial ?? f.prix ?? null]));
    if (urlsFavoris.size) {
      let signales = 0;
      for (const a of [...(data.annonces || []),
          ...(data.categories || []).flatMap((c) => c.annonces || [])]) {
        if (signales >= 10) break;
        const avant = urlsFavoris.get(a.url);
        if (avant != null && a.prix != null && a.prix < avant) {
          window.SearcheeServeur?.signalerPrixVu?.(a.url, a.prix);
          signales++;
        }
      }
    }
  } catch {}
  $('#titre-resultats').textContent = data.recherche;
  const secondes = data.dureeMs ? ` en ${(data.dureeMs / 1000).toFixed(1).replace('.', ',')} s` : '';
  $('#resume').innerHTML =
    `<div class="gros">${esc(data.recherche)}${modeNeuf ? ' — neuf' : ''}</div><div class="details-resume">` +
    (data.prixHabituel != null ? `<span>Prix habituel ${modeNeuf ? 'en neuf' : 'en occasion'} : <strong>${esc(prixFmt(data.prixHabituel))}</strong></span>` : '') +
    (data.prixLeMoinsCher != null ? `<span>${modeNeuf ? 'Neuf le moins cher' : 'Prix le moins cher'} : <strong>${esc(prixFmt(data.prixLeMoinsCher))}</strong></span>` : '') +
    `<span>${data.nbAnnonces + (data.categories||[]).reduce((n,c)=>n+(c.annonces?.length||0),0) + (data.pepites?.length||0)} ${modeNeuf ? 'offre' : 'annonce'}${data.nbAnnonces > 1 ? 's' : ''} au total, dont ${data.nbAnnonces} ${data.classement === 'libre' ? 'en résultats directs' : 'du produit cherché'}${secondes}</span>` +
    historiquePrix(data) + `</div>` +
    (data.analyse?.ageTexte ? `<p class="age-produit">${esc(data.analyse.ageTexte)}</p>` : '');
  $('#mefiance').innerHTML = !modeNeuf && data.mefianceSous != null
    ? `<p class="mefiance-boite"><strong>Méfiance sous ${esc(prixFmt(data.mefianceSous))}.</strong></p>` : '';
  const desc = data.description;
  $('#description-produit').hidden = !desc;
  $('#description-produit').innerHTML = desc
    ? `<h2 class="description-titre">${esc(desc.titre)}</h2><p>${esc(desc.texte)}</p>` +
      (desc.ageNiveau ? `<p class="age-badge age-${esc(desc.ageNiveau)}">${desc.ageNiveau==='encore-bien'?'Encore bien aujourd’hui':desc.ageNiveau==='commence-dater'?'Commence à dater':desc.ageNiveau==='tres-vieux'?'Très vieux / obsolète':'Âge à vérifier'}</p>` : '')
    : '';
  // Filtres intelligents adaptés au produit, présents seulement si les
  // résultats offrent un vrai choix (couleur, stockage, pays…).
  const defsFiltres = data.filtresIntelligents || [];
  const reglagesFiltres = window.SearcheeI18n?.reglages() || {};
  const sig = (modeNeuf?'neuf|':'') + data.recherche + '|' + defsFiltres.map(d=>d.id+':'+d.valeurs.map(v=>v.valeur+'('+v.nb+')').join(',')).join('|')
    + '|prefs:' + [...(reglagesFiltres.taillesPreferees||[]), ...(reglagesFiltres.pointuresPreferees||[])].join(',');
  if (sig !== signatureFiltres) {
    signatureFiltres = sig;
    for (const id of Object.keys(filtresDynamiques))
      if (filtresDynamiques[id] !== '__toutes__'
          && !defsFiltres.some(d=>d.id===id && d.valeurs.some(v=>v.valeur===filtresDynamiques[id]))) delete filtresDynamiques[id];
    const catTailleUI = window.SearcheeMoteur?.categorieTaille?.(data.recherche || '');
    const prefsUI = catTailleUI === 'pointure' ? reglagesFiltres.pointuresPreferees
      : catTailleUI === 'taille' ? reglagesFiltres.taillesPreferees : null;
    const notePrefs = (catTailleUI && Array.isArray(prefsUI) && prefsUI.length
        && !filtresDynamiques[catTailleUI])
      ? `<p class="aide">Vos ${catTailleUI === 'pointure' ? 'pointures' : 'tailles'} préférées (${esc(prefsUI.join(', '))}) sont appliquées. Les annonces sans ${catTailleUI === 'pointure' ? 'pointure' : 'taille'} précisée restent affichées. Modifiez-les dans les Paramètres, ou choisissez « Toutes » ci-dessus.</p>` : '';
    $('#filtres-intelligents').innerHTML = defsFiltres.map(d =>
      `<label>${esc(d.label)} <select data-filtre-dyn="${esc(d.id)}" aria-label="Filtrer par ${esc(d.label.toLowerCase())}">` +
      ((d.id === 'taille' || d.id === 'pointure')
        ? `<option value="">${(d.id === catTailleUI && Array.isArray(prefsUI) && prefsUI.length) ? 'Mes tailles préférées' : 'Toutes'} (${data.annonces.length})</option>`
          + `<option value="__toutes__"${filtresDynamiques[d.id]==='__toutes__'?' selected':''}>Toutes les tailles</option>`
        : `<option value="">Tout (${data.annonces.length})</option>`) +
      d.valeurs.map(v=>`<option value="${esc(v.valeur)}"${filtresDynamiques[d.id]===v.valeur?' selected':''}>${esc(v.valeur)} (${v.nb})</option>`).join('') +
      '</select></label>').join('') + notePrefs;
    for (const sel of document.querySelectorAll('[data-filtre-dyn]'))
      sel.addEventListener('change', () => { filtresDynamiques[sel.dataset.filtreDyn] = sel.value; afficherResultats(); });
  }
  const inclure = modeNeuf ? [] : (data.inclureAussi || []);
  $('#inclure-aussi').hidden = !inclure.length;
  $('#inclure-aussi').innerHTML = inclure.length
    ? '<span>Inclure aussi :</span>' + inclure.map(m =>
      `<button type="button" data-inclure="${esc(m)}" class="${inclusions.has(m) ? 'actif' : ''}" aria-pressed="${inclusions.has(m)}">${esc(m)}</button>`).join('')
    : '';
  // Éditions présentes dans les résultats seulement.
  const eds = modeNeuf ? [] : editionsPresentes(data.annonces);
  const selEd = $('#filtre-edition'), valeurEd = selEd.value;
  selEd.innerHTML = '<option value="">Toutes</option>' + eds.map(ed =>
    `<option value="${esc(ed)}">${esc(ed)}</option>`).join('');
  if (eds.includes(valeurEd)) selEd.value = valeurEd;
  $('#filtre-edition-wrap').hidden = true; // remplacé par le filtre intelligent Édition / version

  $('#filtre-etat-wrap').hidden = modeNeuf;
  $('#filtre-recence-wrap').hidden = modeNeuf;
  $('#btn-creer-alerte').hidden = modeNeuf;
  $('#selection-aide').textContent = '';
  $('#titre-annonces').textContent = data.categoriePrincipale || (modeNeuf ? 'Toutes les offres neuves' : 'Toutes les annonces');
  const annonces = annoncesFiltrees();
  const selection = selectionDepuis(annonces);
  $('#selection').innerHTML = selection
    .map(([etiquette, a], i) => carte(a, etiquette, i)).join('')
    || '<p class="aide">Rien à mettre en avant avec ces filtres.</p>';
  // 4.9.24 : pas de doublon sélection / liste principale.
  const urlsSelection = new Set(selection.map(([, a]) => a.url));
  const restantes = annonces.filter(a => !urlsSelection.has(a.url));
  $('#annonces').innerHTML = rendrePrincipal(restantes.length ? restantes : annonces);
  const categories = categoriesFiltrees();
  $('#bloc-categories').hidden = !categories.length;
  const voletsOuverts = new Set([...document.querySelectorAll('#categories details.categorie[open]')]
    .map(d => d.dataset.catId));
  $('#categories').innerHTML = categories.map(c =>
    `<details class="categorie" data-cat-id="${esc(c.id)}"${voletsOuverts.has(c.id) ? ' open' : ''}><summary><span class="categorie-titre">${esc(c.label)}</span>` +
    `<span class="categorie-compteur">${c.annonces.length}</span></summary>` +
    `<div class="grille">${c.annonces.map((a,i) => carte(a, null, i + 3)).join('')}</div></details>`).join('');
  const pepites = modeNeuf ? [] : (data.pepites || []);
  $('#bloc-pepites').hidden = !pepites.length;
  if (pepites.length) {
    const info = data.pepitesInfo || {};
    const refs = (info.references || pepites[0]?.pepite?.references || []).slice(0, 4);
    $('#pepites-aide').innerHTML = 'Nom non étiqueté, ressemblance comparée au style, matériau, forme, motif et époque. Pas une authentification.' +
      (refs.length ? '<br>Références : ' + refs.map(r => `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.nom)}</a>`).join(' · ') : '') +
      (info.requetes?.length ? `<br><span>${info.requetes.length} recherches élargies lancées.</span>` : '');
    $('#pepites').innerHTML = pepites.map((a,i) => carte(a, null, i)).join('');
  }
  $('#nb-annonces').textContent = data.classement === 'libre'
    ? `${annonces.length} résultat${annonces.length > 1 ? 's' : ''} direct${annonces.length > 1 ? 's' : ''}`
    : `${annonces.length} ${modeNeuf ? 'offre' : 'annonce'}${annonces.length > 1 ? 's' : ''} du produit cherché`;
  const btnPoussee = $('#btn-recherche-poussee');
  if (btnPoussee) {
    const visible = !modeNeuf
      && !window.SearcheeServeur?.fonctionCoupee?.('recherche-poussee')
      && (artOuVintage(data.recherche) || (data.pepites || []).length > 0);
    btnPoussee.hidden = !visible;
    const actif = recherchePoussee !== false;
    btnPoussee.textContent = actif ? 'Recherche poussée : activée' : 'Recherche poussée';
    btnPoussee.setAttribute('aria-pressed', String(actif));
  }
}
for (const id of ['#filtre-prix-min','#filtre-prix-max','#filtre-tri','#filtre-etat','#filtre-recence','#filtre-livraison','#filtre-edition'])
  $(id).addEventListener('input', afficherResultats), $(id).addEventListener('change', afficherResultats);
$('#btn-filtres-reset').addEventListener('click', () => {
  $('#filtre-prix-min').value=''; $('#filtre-prix-max').value=''; $('#filtre-tri').value='pertinence';
  filtresDynamiques = {}; signatureFiltres = '';
  $('#filtre-etat').value=''; $('#filtre-recence').value='';
  $('#filtre-livraison').value=''; $('#filtre-edition').value='';
  afficherResultats();
});
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-inclure]');
  if (!btn || !dernier) return;
  const modele = btn.dataset.inclure;
  if (inclusions.has(modele)) { inclusions.delete(modele); afficherResultats(); return; }
  btn.disabled = true; btn.textContent = modele + '…';
  try {
    const data = await chercher(modele, sitesChoisis());
    inclusions.set(modele, (data.annonces || []).map(a => ({ ...a, incluseAussi: modele })));
  } catch { /* on garde les résultats actuels */ }
  afficherResultats();
});

/* ---------- panier / enregistrés / favoris : trois endroits séparés,
   toujours visibles, jamais oubliés. Panier unique neuf + occasion +
   annonces du jour ; achat toujours sur le site de l'annonce. ---------- */
function afficherListes() {
  for (const [sel, n] of [['[data-compteur-panier]', panier.length],
      ['[data-compteur-enregistres]', enregistres.length],
      ['[data-compteur-favoris]', favoris.length]])
    document.querySelectorAll(sel).forEach((el) => { el.textContent = String(n); });
  const videP = $('#panier-vide'); if (videP) videP.hidden = panier.length > 0;
  $('#liste-panier').innerHTML = panier.map((a) =>
    `<div class="panier-ligne">
       ${a.photo ? `<img src="${esc(a.photo)}" data-photos-secours="${esc((a.photos || []).slice(1).join('|'))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="panier-sans-photo">S</span>'}
       <span class="panier-infos"><strong>${esc(a.titre || '')}</strong>
       <span class="aide">${esc(a.plateforme || '')}${a.neuf ? ' · Neuf' : ' · Occasion'}</span></span>
       <span class="panier-prix">${esc(prixFmt(a.prix))}</span>
       <a class="panier-ouvrir" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">Ouvrir l’annonce ↗</a>
       <button type="button" class="panier-retirer" data-retirer-panier="${esc(a.url)}">Retirer</button>
     </div>`).join('');
  const total = panier.reduce((s, a) => s + (Number(a.prix) || 0), 0);
  const sansPrix = panier.filter((a) => !(Number(a.prix) > 0)).length;
  const elTotal = $('#panier-total');
  if (elTotal) { elTotal.hidden = panier.length === 0;
    elTotal.innerHTML = panier.length
      ? `<span class="panier-total-libelle">Total du panier<small>${panier.length} annonce${panier.length > 1 ? 's' : ''}${sansPrix ? ` · ${sansPrix} sans prix précisé` : ''}</small></span><strong class="panier-total-montant">${esc(prixFmt(total))}</strong>`
      : ''; }
  const videE = $('#enregistres-vide'); if (videE) videE.hidden = enregistres.length > 0;
  $('#liste-enregistres').innerHTML = enregistres.map((a) => carte(a)).join('');
  const videF = $('#favoris-vide'); if (videF) videF.hidden = favoris.length > 0;
  $('#liste-favoris').innerHTML = favoris.map((a) => carte(a)).join('');
}
function voirSection(id) {
  montrer('recherche'); afficherListes();
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-voir-panier]')) voirSection('section-panier');
  else if (e.target.closest('[data-voir-enregistres]')) voirSection('section-enregistres');
  else if (e.target.closest('[data-voir-favoris]')) voirSection('section-favoris');
  const retirer = e.target.closest('[data-retirer-panier]');
  if (retirer) {
    panier = panier.filter((a) => a.url !== retirer.dataset.retirerPanier);
    ecrire('searchee-panier', panier); afficherListes();
  }
});
for (const [hash, id] of [['#panier','section-panier'],['#enregistres','section-enregistres'],['#favoris','section-favoris']])
  if (location.hash === hash) setTimeout(() => voirSection(id), 60);
/* 4.1.5 : entrées du menu latéral depuis Annonces du jour. */
for (const [hash, sel] of [['#photo','#btn-photo'],['#neuf','#btn-mode-neuf'],
    ['#codebarres','#btn-codebarres'],['#vocal','#btn-vocal'],
    ['#lien','#btn-lien'],['#carte','#btn-carte'],['#ia','#btn-searchee-ai']])
  if (location.hash === hash)
    setTimeout(() => document.querySelector(sel)?.click(), 350);

if (location.hash === '#recherche')
  setTimeout(() => document.querySelector('#q')?.focus(), 350);

/* ---------- alertes locales paramétrables ---------- */
function creerAlerte(q, prixMax, sites) {
  const vues = (dernier && dernier.recherche.toLowerCase() === q.toLowerCase())
    ? dernier.annonces.map((a) => a.url) : [];
  alertes.unshift({ id: Date.now(), q, prixMax: prixMax || null,
    sites: sites || [], vues, nouvelles: [], verifieeLe: null });
  ecrire('searchee-alertes', alertes);
  compteurs();
}
$('#btn-creer-alerte').addEventListener('click', () => {
  if (!dernier) return;
  creerAlerte(dernier.recherche,
    parseFloat($('#filtre-prix-max').value) || null, sitesChoisis());
  retourAccueil(); afficherAlertes();
  $('#section-alertes').scrollIntoView({ behavior: 'smooth' });
});
function afficherAlertes() {
  $('#section-alertes').hidden = alertes.length === 0;
  $('#liste-alertes').innerHTML = alertes.map((al) => `
    <div class="alerte">
      <div class="ligne">
        <div><strong>${esc(al.q)}</strong>
          ${al.prixMax ? ` · sous ${esc(prixFmt(al.prixMax))}` : ' · dès qu’une nouvelle annonce arrive'}
          ${al.sites?.length ? ' · ' + esc(al.sites.map((id) =>
            SITES.find(([i]) => i === id)?.[1] || id).join(', ')) : ''}</div>
        <div>
          <button type="button" data-verifier="${al.id}">Vérifier</button>
          <button type="button" data-supprimer-alerte="${al.id}">Supprimer</button>
        </div>
      </div>
      ${al.nouvelles?.length
        ? `<p class="nouvelles">${al.nouvelles.length} nouvelle${al.nouvelles.length > 1 ? 's' : ''} annonce${al.nouvelles.length > 1 ? 's' : ''} :</p>
           <div class="grille">${al.nouvelles.map((a) => carte(a)).join('')}</div>`
        : al.verifieeLe ? '<p class="aide">Rien de nouveau à la dernière vérification.</p>' : ''}
    </div>`).join('');
}
$('#liste-alertes').addEventListener('click', async (e) => {
  const suppr = e.target.closest('[data-supprimer-alerte]');
  if (suppr) {
    alertes = alertes.filter((al) => al.id !== Number(suppr.dataset.supprimerAlerte));
    ecrire('searchee-alertes', alertes); compteurs(); afficherAlertes();
    return;
  }
  const btn = e.target.closest('[data-verifier]');
  if (!btn) return;
  const al = alertes.find((x) => x.id === Number(btn.dataset.verifier));
  if (!al) return;
  btn.disabled = true; btn.textContent = 'Recherche en cours…';
  try {
    const data = await chercher(al.q, al.sites);
    al.nouvelles = data.annonces.filter((a) =>
      !a.statutAchat && !al.vues.includes(a.url) && (!al.prixMax || (a.prix != null && a.prix <= al.prixMax)));
    al.vues = [...new Set([...al.vues, ...data.annonces.map((a) => a.url)])];
    al.verifieeLe = new Date().toISOString();
    ecrire('searchee-alertes', alertes);
  } catch {
    al.nouvelles = [];
  }
  afficherAlertes();
});

/* ---------- photo (en bas de l'accueil) ---------- */
// 2.3.5 : plus aucun modèle local (Chrome interdit le code distant aux
// extensions, ça plantait). Dès la photo choisie, identification
// visuelle directe, dans le flux Searchee, sans bouton séparé et sans
// message technique. Si l'envoi direct bloque, repli simple : partage
// du téléphone, sinon photo prête + page d'identification ouverte.
const URL_PRIX_LIB = new URL('./photo/prix.mjs', document.currentScript?.src || location.href).href;
let photoFichier = null;
let photoIdentification = null;
let photoPrixDemande = null;
let photoJeton = 0;
// 4.2.4 : pendant la recherche photo, le panneau ne montre QUE le
// petit logo IA animé. Jeton anti-course : fermer ou relancer une
// photo invalide l'ancien résultat (jamais d'affichage en retard).
function photoChargement(actif) {
  const panneau = $('#panneau-photo');
  panneau?.classList.toggle('photo-en-cours', !!actif);
  const zone = $('#photo-chargement');
  if (zone) zone.hidden = !actif;
}
function photoDebut() { photoChargement(true); return ++photoJeton; }
function photoFin(jeton) { if (jeton === photoJeton) photoChargement(false); }
// Requête « objets similaires » : catégorie + matière/style, sans
// marque ni code modèle. Ex. chaise bois ancienne -> estimation
// d'après des chaises similaires quand le modèle exact est inconnu.
function requeteSimilairePhoto(texte) {
  const t = String(texte || '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const categories = ['chaise','fauteuil','canape','table','bureau','commode','armoire','buffet','etagere','bibliotheque','lit','matelas','lampe','lampadaire','miroir','tapis','vase','horloge','pendule','vtt','vtc','bmx','velo electrique','velo','trottinette','poussette','guitare','piano','violon','console','telephone','smartphone','ordinateur','television','casque','ecouteurs','montre','sac','chaussures','manteau','robe','machine a laver','refrigerateur','four','aspirateur','cafetiere'];
  const precisions = ['bois massif','bois','cuir','metal','marbre','rotin','osier','velours','tissu','ancien','ancienne','vintage','antique','scandinave','industriel','rustique','moderne','electrique','sans fil'];
  const cat = categories.find((c) => new RegExp('\\b' + c.replace(/ /g, '\\s+') + 's?\\b').test(t));
  if (!cat) return '';
  const mots = [cat, ...precisions.filter((m) => new RegExp('\\b' + m.replace(/ /g, '\\s+') + '\\b').test(t))];
  return [...new Set(mots.join(' ').split(' '))].join(' ');
}
window.__searcheeRequeteSimilairePhoto = requeteSimilairePhoto;

// 4.3.0 : photo intelligente — si l'identification hésite entre
// l'objet complet et une pièce/coque seule (« capot supérieur de… »,
// « dossier de chaise »…), on DEMANDE avant de donner un prix, car
// le prix n'a rien à voir. Le choix relance la recherche de prix
// sur la bonne requête (complet ou pièce seule).
function ambiguitePhoto(id) {
  const nom = String(id?.nom || '').trim();
  if (!nom) return null;
  const titres = (id?.titres || []).join(' ');
  const sansAccents = (x) => String(x).toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const n = sansAccents(nom), tout = sansAccents(nom + ' ' + titres);
  // Pièces / coques / parties qui changent complètement le prix.
  const pieces = [
    [/capot( superieur| inferieur)?|coque|chassis|boitier|couvercle|carcasse|carter/, 'le capot / la coque'],
    [/ecran seul|dalle|vitre|tactile seul/, "l'écran seul"],
    [/batterie seule|batterie de remplacement/, 'la batterie seule'],
    [/carte mere|carte graphique seule|processeur seul/, 'la pièce électronique seule'],
    [/dossier( de| pour)?|assise( de| pour)?|pied( de| pour)?|accoudoir|coussin( de| pour)?/, 'une pièce du meuble'],
    [/cadre( de| pour)?|roue( de| pour)?|fourche/, 'une pièce du vélo'],
    [/housse|etui|protection|chargeur seul|manette seule/, "l'accessoire seul"],
    [/piece detachee|pour pieces|piece de rechange/, 'une pièce détachée'],
  ];
  const piece = pieces.find(([re]) => re.test(n));
  // Aussi : les résultats se partagent entre pièce et objet complet.
  const partTitres = pieces.some(([re]) => re.test(tout));
  if (!piece && !partTitres) return null;
  if (!piece && id?.niveau === 'sur') return null; // net : pas de question inutile
  // Objet complet déduit : on enlève les mots de pièce du nom.
  const complet = nom
    .replace(/^(capot( supérieur| inférieur)?|coque|châssis|boîtier|couvercle|carcasse|carter|écran seul|dalle|vitre|batterie( seule| de remplacement)?|carte mère|dossier|assise|pied|accoudoir|coussin|cadre|roue|fourche|housse|étui|protection|chargeur seul|manette seule|pièce détachée|pièce de rechange)\s+(de|du|des|pour|d['’])\s+/i, '')
    .replace(/\b(capot|coque|châssis|boîtier|couvercle|seul|seule|uniquement)\b/gi, '')
    .replace(/\s+/g, ' ').trim();
  const base = complet.length >= 3 ? complet : nom;
  const famille = /ordinateur|macbook|pc portable|laptop|notebook|imac/.test(tout) ? "l'ordinateur"
    : /iphone|smartphone|telephone|galaxy|pixel/.test(tout) ? 'le téléphone'
    : /ps5|ps4|xbox|switch|console|playstation/.test(tout) ? 'la console'
    : /chaise|fauteuil|canape|table|bureau|commode|armoire|buffet|etagere|lit\b|meuble/.test(tout) ? 'le meuble'
    : /velo|trottinette/.test(tout) ? 'le vélo'
    : "l'objet";
  const capotVu = /capot|coque|ferme|closed/.test(tout);
  const pieceLabel = piece ? piece[1]
    : capotVu ? 'le capot / la coque' : 'une pièce seule';
  return {
    question: famille === "l'ordinateur" && capotVu
      ? `Question avant le prix : sur votre photo, on voit surtout le dessus : s’agit-il de l'ordinateur complet fermé, ou seulement ${pieceLabel} ?`
      : `Question avant le prix : sur votre photo, s’agit-il de ${famille} complet, ou seulement ${pieceLabel} ?`,
    choix: [
      { label: `${famille.replace(/^l/, 'L')} complet`, requete: base, nom: base },
      { label: `Seulement ${pieceLabel}`,
        requete: piece ? nom : capotVu ? `capot ${base}` : nom,
        nom: piece ? nom : capotVu ? `Capot de ${base}` : nom },
      { label: 'Je ne sais pas', requete: base, nom: base, incertain: true },
    ],
  };
}
window.__searcheeAmbiguitePhoto = ambiguitePhoto;

// 4.9.22 : photo vraiment adaptée à l'objet. Avant, la détection
// « électronique » lisait aussi les titres des résultats similaires :
// un meuble dont les titres parlaient de TV ou d'écran héritait des
// options « Défaut / HS », absurdes pour un meuble. Maintenant :
// 1) la famille de l'objet vient d'abord du nom identifié (les titres
//    ne servent que si le nom est générique ou une marque seule) ;
// 2) un meuble reste un meuble, même « meuble TV » ou « bureau » ;
// 3) deux ou trois questions courtes maximum, propres à la famille
//    (meuble : surface, stabilité, complet ; électronique : marche /
//    défaut / HS ; vêtement : état, taille ; vélo : roule, révision…),
//    avec « Je ne sais pas » à chaque étape et un accès direct au prix ;
// 4) ce que le nom identifié dit déjà (matière, électrique, lot,
//    stockage, taille, rayures…) n'est pas redemandé ;
// 5) les réponses d'état ajustent l'estimation « pour le vôtre »
//    (facteur), les réponses de variante (lot, stockage, taille…)
//    précisent la recherche de prix.
function sansAccentsPhoto(x) {
  return String(x || '').toLowerCase().normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}
function familleDepuisTextePhoto(t) {
  if (/poussette|siege auto|lit bebe|chaise haute|transat bebe|nacelle/.test(t)) return 'puericulture';
  if (/lampe|lampadaire|lustre/.test(t)) return 'art-deco';
  if (/matelas|chaise|fauteuil|canape|table basse|table a manger|table de|table ronde|table rectangulaire|bureau|commode|armoire|buffet|etagere|bibliotheque|vitrine|secretaire|banquette|tabouret|chevet|paravent|meuble|console d.entree|console en bois|console marbre|\blit\b|sommiers?|tete de lit|dressing|penderie|coiffeuse|guéridon|gueridon/.test(t)) return 'meuble';
  if (/machine a laver|lave-linge|lave linge|seche-linge|lave-vaisselle|refrigerateur|frigo|congelateur|\bfour\b|micro-ondes|micro ondes|aspirateur|cafetiere|machine a cafe|nespresso|bouilloire|grille-pain|robot cuisine|robot menager|plaque de cuisson|hotte|cave a vin|climatiseur|radiateur electrique|batterie de cuisine|airfryer|friteuse/.test(t)) return 'electromenager';
  if (/\bvelo\b|trottinette|draisienne/.test(t)) return 'velo';
  if (/baskets?|sneakers?|chaussures?|bottes?|talons|mocassins|escarpins|sandales|nike dunk|dunk low|air force|air jordan|jordan \d|adidas samba|samba|converse|new balance (530|550|574|9060)/.test(t)) return 'chaussures';
  if (/sac a main|sacoche|valise|maroquinerie|portefeuille/.test(t)) return 'sac';
  if (/\brobe\b|manteau|\bjean\b|\bpull\b|veste|pantalon|chemise|\bjupe\b|\bshort\b|maillot|doudoune|parka|tailleur|costume|blouson|sweat|t-shirt|tee-shirt|hoodie|legging|polo|gilet|cardigan|trench|combinaison|pyjama|jogging|bermuda|tunique|debardeur/.test(t)) return 'vetement';
  if (/guitare|piano|violon|violoncelle|synthe|synthetiseur|\bampli\b|trompette|saxophone|clarinette|flute|ukulele|mandoline|accordeon/.test(t)) return 'instrument';
  if (/lego|playmobil|\bjouet\b|peluche|puzzle|console de jeu/.test(t)) return 'jouet';
  if (/\blivre\b|\bbd\b|bande dessinee|manga|\broman\b|encyclopedie|dictionnaire/.test(t)) return 'livre';
  if (/tapis de course|velo elliptique|\bskis?\b|raquette|paddle|halteres|planche de surf|kayak|tente de camping|sac de couchage|chaussures de ski|snowboard/.test(t)) return 'sport';
  if (/tondeuse|perceuse|visseuse|tronconneuse|taille-haie|debroussailleuse|nettoyeur haute pression|karcher|compresseur|scie circulaire|meuleuse|ponceuse/.test(t)) return 'outillage';
  if (/montre connectee|smartwatch/.test(t)) return 'electronique';
  if (/\bmontre\b|\bbague\b|collier|bracelet|boucles d.oreilles|pendentif/.test(t)) return 'montre-bijou';
  if (/tableau|peinture|\bvase\b|miroir|horloge|pendule|sculpture|lampe|lampadaire|lustre|\btapis\b|statuette|gravure|lithographie/.test(t)) return 'art-deco';
  if (/souris|mouse|clavier|iphone|smartphone|telephone|galaxy|pixel|redmi|ps5|ps4|xbox|switch|\bconsole\b|playstation|casque|ecouteurs|airpods|television|\btv\b|ecran|moniteur|ordinateur|macbook|pc portable|laptop|notebook|imac|appareil photo|camera|objectif|enceinte|drone|imprimante|tablette|ipad/.test(t)) return 'electronique';
  return null;
}
function categoriePhoto(id) {
  const nom = String(id?.nom || '').trim();
  const n = sansAccentsPhoto(nom);
  const directe = familleDepuisTextePhoto(n);
  if (directe) return directe;
  // Nom générique ou marque/modèle seul (ex. un nom de designer, un
  // modèle d'aspirateur) : les titres similaires donnent la famille.
  const titres = sansAccentsPhoto((id?.titres || []).join(' '));
  return familleDepuisTextePhoto(titres) || 'autre';
}
window.__searcheeCategoriePhoto = categoriePhoto;
// Ce que l'identification dit déjà : on l'affiche et on ne le
// redemande pas. Uniquement depuis le nom identifié, jamais depuis
// les titres d'annonces similaires (ce ne sont pas votre objet).
function vuSurPhoto(nom) {
  const n = sansAccentsPhoto(nom);
  const vu = [];
  const matiere = ['bois massif', 'bois', 'cuir', 'velours', 'rotin', 'osier', 'marbre', 'metal', 'tissu']
    .find((m) => new RegExp('\\b' + m + '\\b').test(n));
  if (matiere) vu.push('en ' + matiere);
  if (/electrique/.test(n)) vu.push('électrique');
  const lot = n.match(/lot de (\d+)/);
  if (lot) vu.push('lot de ' + lot[1]);
  const stockage = n.match(/\b(64|128|256|512)\s*(go|gb)\b/);
  if (stockage) vu.push(stockage[1] + ' Go');
  if (/ecran casse|vitre cassee/.test(n)) vu.push('écran cassé');
  if (/raye|rayures|taches|abime|a restaurer/.test(n)) vu.push('traces ou défauts signalés');
  if (/incomplet|manquant|sans accessoires/.test(n)) vu.push('incomplet');
  if (/neuf avec etiquette/.test(n)) vu.push('neuf avec étiquette');
  if (/avec boite|complet/.test(n)) vu.push('complet, avec boîte ou accessoires');
  return vu;
}
function questionPhoto(id) {
  const nom = String(id?.nom || '').trim();
  if (!nom) return null;
  const n = sansAccentsPhoto(nom);
  const tout = sansAccentsPhoto(nom + ' ' + (id?.titres || []).join(' '));
  const famille = categoriePhoto(id);
  const vu = vuSurPhoto(nom);
  const direct = { label: 'Donnez-moi le prix directement', requete: nom, nom, direct: true, facteur: 1 };
  // Choix d'état : facteur d'estimation. Choix de variante : suffixe
  // de recherche. requeteFinale : recherche entièrement différente.
  const etat = (label, facteur) => ({ label, requete: nom, nom, facteur, reponse: label });
  const variante = (label, suffixe, nomAffiche) => ({ label,
    requete: suffixe ? `${nom} ${suffixe}` : nom, nom: nomAffiche || nom,
    suffixe: suffixe || '', facteur: 1, reponse: label });
  const recherche = (label, requete, nomAffiche, facteur = 1) => ({ label,
    requete, requeteFinale: requete, nom: nomAffiche || requete, facteur, reponse: label });
  const saisPas = () => ({ label: 'Je ne sais pas', requete: nom, nom, facteur: 1, incertain: true });
  const etape = (question, choix, aide) => ({ question, choix, aide, famille, vu });
  const etatElectronique = () => etape(
    'Fonctionne-t-il bien ?',
    [etat('Fonctionne bien', 1), etat('Petit défaut ou bug', 0.65),
     recherche('HS, pour pièces', `${nom} HS pour pieces`, `${nom} HS / pour pièces`),
     saisPas()],
    'Un appareil qui fonctionne et un appareil HS ne valent pas du tout la même chose.');
  const completAccessoires = (quoi = 'ses accessoires') => etape(
    `L’avez-vous complet, avec ${quoi} ?`,
    [variante('Complet', 'complet accessoires', `${nom} complet`),
     variante('Objet seul', '', nom),
     etat('Il manque quelque chose', 0.85), saisPas()]);

  const construireEtapes = () => {
    // Modèle hésitant entre propositions vraiment différentes : le
    // plus intelligent est de demander lequel, avant tout prix.
    const alts = (id?.alternatives || []).filter((a) => a?.nom && a?.requete);
    if (id?.niveau === 'hesitant' && alts.length > 1 && !id?.similaire
        && famille === 'electronique') {
      return [etape('Sur votre photo, de quel modèle s’agit-il ?',
        alts.slice(0, 3).map((a) => recherche(a.nom, a.requete, a.nom)),
        'Nous hésitons entre ces modèles et le prix n’est pas le même.')];
    }
    switch (famille) {
      case 'meuble': {
        const etapes = [];
        if (/chaise|fauteuil|tabouret/.test(n) && !/lot de \d+/.test(n)) {
          etapes.push(etape('C’est un seul siège, ou un lot ?',
            [variante('Un seul', '', nom),
             recherche('Lot de 2', `lot 2 ${nom}`, `Lot de 2 — ${nom}`),
             recherche('Lot de 4 ou plus', `lot 4 ${nom}`, `Lot de 4 ou plus — ${nom}`),
             saisPas()]));
        }
        if (/matelas/.test(n)) {
          etapes.push(etape('Comment est le matelas ?',
            [etat('Propre, sans tache ni odeur', 1),
             etat('Quelques traces d’usage', 0.7),
             etat('Taches ou odeur', 0.4), saisPas()]));
          return etapes;
        }
        if (!/raye|rayures|taches|abime|a restaurer/.test(n)) {
          etapes.push(etape('Comment est la surface ?',
            [etat('Très propre, sans marque', 1.1),
             etat('Petites traces d’usage', 0.85),
             etat('Rayures ou taches visibles', 0.65),
             etat('Abîmé, à restaurer', 0.45), saisPas()],
            'Pour un meuble, c’est l’état de la surface qui fait le prix, pas un « HS ».'));
        }
        if (!/incomplet|manquant/.test(n)) {
          etapes.push(etape('Est-il stable et complet ?',
            [etat('Stable, tiroirs et portes fonctionnent', 1),
             etat('Un tiroir ou une porte coince', 0.85),
             etat('Pièce manquante', 0.75),
             etat('Branlant ou incomplet', 0.55), saisPas()]));
        }
        return etapes.length ? etapes : [etape('Comment est-il, dans l’ensemble ?',
          [etat('Très bon état', 1), etat('Traces d’usage', 0.8),
           etat('À restaurer', 0.5), saisPas()])];
      }
      case 'electronique': {
        const etapes = [];
        if (/\bsouris\b|mouse/.test(n)) {
          if (!/gaming|sans fil|filaire|wireless/.test(n)) etapes.push(etape(
            'C’est une souris gaming ou bureautique, sans fil ou filaire ?',
            [variante('Gaming sans fil', 'gaming sans fil'),
             variante('Gaming filaire', 'gaming filaire'),
             variante('Bureautique sans fil', 'bureautique sans fil'),
             variante('Bureautique filaire', 'bureautique filaire'), saisPas()]));
          else etapes.push(etape('Avez-vous le récepteur USB et le câble ?',
            [variante('Souris seule', '', nom),
             variante('Avec récepteur / câble', 'avec recepteur usb cable'),
             variante('Complète avec boîte', 'complet boite accessoires'), saisPas()]));
        } else if (/iphone|smartphone|telephone|galaxy|pixel|redmi/.test(n)) {
          if (!/\b(64|128|256|512)\s*(go|gb)\b|1\s*to/.test(n)) etapes.push(etape(
            'Quelle est sa capacité de stockage ?',
            ['64 Go', '128 Go', '256 Go', '512 Go'].map((x) => variante(x, x)).concat(saisPas())));
          else if (!/ecran casse/.test(n)) etapes.push(etape(
            'Comment sont l’écran et la batterie ?',
            [etat('Écran intact, batterie correcte', 1),
             recherche('Écran cassé', `${nom} ecran casse`, `${nom} écran cassé`),
             etat('Batterie fatiguée', 0.8), saisPas()]));
        } else if (/ps5|ps4|xbox|switch|console|playstation/.test(n)) {
          etapes.push(etape('C’est la console seule, ou avec manette et boîte ?',
            [variante('Console seule', 'console seule'),
             variante('Avec manette', 'avec manette'),
             variante('Complète avec boîte', 'complet boite manette'), saisPas()]));
        } else if (/casque|ecouteurs|airpods/.test(n)) {
          etapes.push(etape('Avez-vous le boîtier ou le chargeur avec ?',
            [variante('Casque / écouteurs seuls', '', nom),
             variante('Avec boîtier / chargeur', 'avec boitier chargeur'),
             variante('Complet avec boîte', 'complet boite'), saisPas()]));
        } else if (/television|\btv\b|ecran|moniteur/.test(n)
            && !/\b(24|27|32|43|50|55|65|75)\s*(pouces|")/.test(n)) {
          etapes.push(etape('Quelle est la taille de l’écran ?',
            ['24 pouces', '27 pouces', '32 pouces', '43 pouces', '55 pouces']
              .map((x) => variante(x, x)).concat(saisPas())));
        } else if (/appareil photo|camera|objectif/.test(n)) {
          etapes.push(etape('C’est le boîtier seul, ou avec un objectif ?',
            [variante('Boîtier seul', 'boitier seul'),
             variante('Avec objectif', 'avec objectif'),
             variante('Kit complet', 'kit complet'), saisPas()]));
        } else if (/clavier/.test(n) && !/gaming|mecanique|sans fil|filaire/.test(n)) {
          etapes.push(etape('C’est un clavier gaming mécanique ou bureautique ?',
            [variante('Gaming mécanique', 'gaming mecanique'),
             variante('Bureautique sans fil', 'bureautique sans fil'),
             variante('Bureautique filaire', 'bureautique filaire'), saisPas()]));
        }
        etapes.push(etatElectronique());
        return etapes;
      }
      case 'electromenager':
        return [etape('Fonctionne-t-il correctement ?',
            [etat('Oui, sans souci', 1),
             etat('Bruit, fuite ou petit souci', 0.65),
             etat('Ne fonctionne plus', 0.3), saisPas()]),
          completAccessoires('ses accessoires d’origine')];
      case 'velo': {
        const etapes = [];
        if (!/electrique|classique|musculaire/.test(n)) etapes.push(etape(
          'C’est électrique ou classique ?',
          [variante('Électrique', 'electrique'),
           variante('Classique, sans moteur', '', nom), saisPas()]));
        etapes.push(etape('Roule-t-il en l’état ?',
          [etat('Oui, prêt à rouler', 1),
           etat('Petite révision à prévoir (pneus, freins)', 0.8),
           etat('À réparer avant de rouler', 0.55), saisPas()]));
        if (/electrique/.test(n)) etapes.push(etape('La batterie tient-elle encore bien la charge ?',
          [etat('Batterie en bon état', 1), etat('Batterie fatiguée', 0.7), saisPas()]));
        return etapes;
      }
      case 'vetement': {
        const etapes = [etape('Comment est-il ?',
          [etat('Neuf avec étiquette', 1.15), etat('Très bon état', 1),
           etat('Usure visible', 0.75), etat('Taches ou trous', 0.45), saisPas()])];
        if (!/taille\s*(xs|s|m|l|xl|xxl|\d{2})\b/.test(n)) etapes.push(etape(
          'Quelle est sa taille ?',
          ['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((x) => variante('Taille ' + x, 'taille ' + x)).concat(saisPas())));
        return etapes;
      }
      case 'chaussures': {
        const etapes = [etape('Comment sont-elles ?',
          [etat('Comme neuves', 1.1), etat('Bon état', 1),
           etat('Semelles usées', 0.65), etat('Abîmées', 0.45), saisPas()])];
        if (!/\b(3[6-9]|4[0-7])\b/.test(n)) etapes.push(etape('Quelle est la pointure ?',
          ['38', '40', '41', '42', '43', '44', '46'].map((x) => variante('Pointure ' + x, 'pointure ' + x)).concat(saisPas())));
        return etapes;
      }
      case 'sac':
        return [etape('Comment est-il ?',
            [etat('Très bon état, coins propres', 1.1), etat('Bon état', 1),
             etat('Coins ou anses usés', 0.7), etat('Abîmé', 0.5), saisPas()]),
          etape('Avez-vous la housse, la boîte ou la facture ?',
            [variante('Avec housse / boîte / facture', 'avec housse boite facture'),
             variante('Sac seul', '', nom), saisPas()])];
      case 'instrument':
        return [etape('Comment est-il ?',
            [etat('Très bon état, prêt à jouer', 1.05), etat('Bon état', 1),
             etat('À régler ou petites réparations', 0.7),
             etat('Abîmé', 0.5), saisPas()]),
          completAccessoires('son étui et ses accessoires')];
      case 'puericulture':
        return [etape('Comment est-il ?',
            [etat('Très propre, tout fonctionne', 1.05), etat('Bon état', 1),
             etat('Tissus tachés ou usés', 0.65),
             etat('Une fonction ne marche plus', 0.5), saisPas()]),
          completAccessoires('tous ses accessoires')];
      case 'jouet':
        return [etape('Est-il complet ?',
          [variante('Complet, avec boîte et notice', 'complet boite notice'),
           variante('Complet, sans boîte', 'complet'),
           etat('Il manque des pièces', 0.6), saisPas()])];
      case 'livre':
        return [etape('Comment est-il ?',
          [etat('Comme neuf', 1.1), etat('Bon état', 1),
           etat('Couverture ou pages abîmées', 0.6), saisPas()])];
      case 'sport':
        return [etape('Comment est-il ?',
            [etat('Très bon état, prêt à utiliser', 1.05), etat('Bon état', 1),
             etat('Usure visible', 0.7), etat('À réparer', 0.5), saisPas()]),
          completAccessoires('ses accessoires')];
      case 'outillage':
        return [etape('Fonctionne-t-il correctement ?',
            [etat('Oui, sans souci', 1), etat('Petit souci', 0.7),
             etat('Ne fonctionne plus', 0.35), saisPas()]),
          completAccessoires('sa batterie, son chargeur ou ses accessoires')];
      case 'montre-bijou':
        return [etape('Comment est-elle ?',
            [etat('Très bon état', 1.05), etat('Bon état', 1),
             etat('Rayures ou usure visible', 0.7),
             etat('Ne fonctionne plus / abîmée', 0.45), saisPas()]),
          etape('Avez-vous la boîte ou les papiers ?',
            [variante('Avec boîte / papiers', 'avec boite papiers'),
             variante('Sans boîte ni papiers', '', nom), saisPas()])];
      case 'art-deco': {
        if (/lampe|lampadaire|lustre/.test(n)) return [etape('S’allume-t-elle ?',
            [etat('Oui, elle s’allume', 1),
             etat('Ne s’allume pas', 0.5), saisPas()]),
          etape('Comment est-elle, par ailleurs ?',
            [etat('Très bon état', 1), etat('Petites traces', 0.8),
             etat('Abîmée ou incomplète', 0.55), saisPas()])];
        return [etape('Comment est-il ?',
          [etat('Très bon état, sans défaut', 1.1), etat('Bon état', 1),
           etat('Petit défaut (fêlure, cadre, tache)', 0.65),
           etat('Abîmé', 0.45), saisPas()])];
      }
      default:
        return [etape('Comment est-il, dans l’ensemble ?',
            [etat('Très bon état', 1.05), etat('Bon état', 1),
             etat('Traces d’usage', 0.8),
             etat('Abîmé ou incomplet', 0.55), saisPas()]),
          completAccessoires()];
    }
  };

  // Enchaînement des étapes : chaque réponse mène à la suivante,
  // la dernière lance le prix. « Prix directement » dès la première.
  const chaîner = (etapes) => {
    for (let i = etapes.length - 1; i >= 0; i--) {
      etapes[i].etape = i + 1;
      etapes[i].total = etapes.length;
      etapes[i].choix = etapes[i].choix.map((c) => ({ ...c,
        suite: i + 1 < etapes.length ? etapes[i + 1] : null }));
      if (i === 0) etapes[i].choix.push(direct);
    }
    return etapes[0];
  };

  // Ambiguïté complet / pièce seule d'abord (le prix n'a rien à
  // voir), puis les questions de la famille pour l'objet complet.
  const ambiguite = ambiguitePhoto(id);
  if (ambiguite) {
    const suite = chaîner(construireEtapes());
    ambiguite.famille = famille;
    ambiguite.vu = vu;
    ambiguite.choix = ambiguite.choix.map((c, i) =>
      i === 1 ? c : { ...c, suite });
    return ambiguite;
  }
  // Ordinateur fermé photographié par le dessus : complet ou capot ?
  if (famille === 'electronique'
      && /ordinateur|macbook|pc portable|laptop|notebook|imac/.test(n)
      && (/capot|coque|ferme|closed|dessus|superieur/.test(tout) || id?.niveau !== 'sur')) {
    const suite = chaîner([etatElectronique()]);
    return { famille, vu, etape: 1, total: 2,
      question: 'Sur votre photo, on voit surtout le dessus : s’agit-il de l’ordinateur complet fermé, ou seulement le capot / la coque ?',
      aide: 'Fermé, on ne voit que le capot : le prix d’un ordinateur complet et celui d’un capot seul n’ont rien à voir.',
      choix: [
        { label: 'L’ordinateur complet', requete: nom, nom, facteur: 1, reponse: 'Ordinateur complet', suite },
        { label: 'Seulement le capot / la coque', requete: `capot ${nom}`,
          requeteFinale: `capot ${nom}`, nom: `Capot de ${nom}`, facteur: 1,
          reponse: 'Capot seul' },
        { label: 'Je ne sais pas', requete: nom, nom, facteur: 1, incertain: true, suite },
        direct,
      ] };
  }
  return chaîner(construireEtapes());
}
window.__searcheeQuestionPhoto = questionPhoto;
let photoAmbiguiteEnCours = null;
function afficherQuestionPhoto(ambiguite, accumule = null) {
  photoAmbiguiteEnCours = { ...ambiguite,
    reponses: accumule?.reponses || [],
    facteur: accumule?.facteur ?? 1,
    suffixes: accumule?.suffixes || [],
    requeteBase: accumule?.requeteBase || null,
    nomBase: accumule?.nomBase || null };
  photoChargement(false);
  const vu = (ambiguite.vu || []).length && !accumule
    ? `<p class="aide">D’après votre photo : ${esc(ambiguite.vu.join(', '))}. Nous ne vous le redemandons pas.</p>` : '';
  const progression = ambiguite.total > 1
    ? `<p class="aide">Question ${ambiguite.etape || 1} sur ${ambiguite.total} — « Je ne sais pas » est toujours possible, le prix s’affichera quand même.</p>` : '';
  $('#photo-resultat-direct').innerHTML =
    vu + progression +
    `<div class="gros">${esc(ambiguite.question)}</div>` +
    '<p class="aide">' + esc(ambiguite.aide || 'Votre réponse change le prix, nous préférons donc vous poser la question avant.') + '</p>' +
    '<div class="photo-choix">' +
    ambiguite.choix.map((c, i) =>
      `<button type="button" data-photo-choix="${i}">${esc(c.label)}</button>`).join('') +
    '</div>';
  $('#photo-resultat-direct').hidden = false;
  try { localStorage.setItem('searchee-photo-resultat', JSON.stringify({ produit: (typeof nomChoisi !== 'undefined' ? nomChoisi : '') || '', prixNeuf: (typeof prixNeufAffiche !== 'undefined' ? prixNeufAffiche : null), le: Date.now() })); } catch {}
}

function extraireNomIdentification(html) {
  const propre = (s) => String(s || '').replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
  const candidats = [];
  for (const m of String(html).matchAll(/data-title="([^"]{3,90})"/g)) candidats.push(m[1]);
  for (const m of String(html).matchAll(/"title":"([^"]{3,90})"/g)) candidats.push(m[1]);
  const og = String(html).match(/property="og:title" content="([^"]{3,90})"/);
  if (og) candidats.push(og[1]);
  return candidats.map(propre).filter(Boolean);
}
// 2.4.1 : identification par consensus. Avant, le premier titre venu
// gagnait (souvent générique ou un accessoire). Maintenant : nettoyage
// (prix, sites, « acheter »…), fréquence des mots entre résultats,
// codes modèle et marques valorisés, accessoires/génériques pénalisés.
// Niveau de confiance honnête selon l'accord entre résultats.
function nomDepuisTitres(titres) {
  const generiques = /^(google|search|recherche|résultats|results|images|exact matches|visual matches|all|tous|produits|products|shopping|correspondances|visually similar|related|plus|voir|avis|reviews|accueil|menu|connexion|panier)/i;
  const sites = /\b(amazon|ebay|leboncoin|vinted|fnac|darty|boulanger|cdiscount|rakuten|back ?market|idealo|kelkoo|wikipedia|youtube|pinterest|instagram|facebook|tiktok)\b/gi;
  const marques = /\b(sony|microsoft|nintendo|samsung|apple|xiaomi|logitech|jbl|bose|dyson|philips|lg|hp|dell|lenovo|asus|acer|msi|canon|nikon|gopro|garmin|soundcore|anker|razer|corsair|steelseries|hyperx|sega|atari|lego|ikea|herman miller|vitra|knoll)\b/i;
  const accessoire = /\b(coque|housse|étui|etui|chargeur|câble|cable|support|protection|verre trempé|adaptateur|remplacement|compatible avec|pour iphone|pour samsung|miniature|maquette|réplique|replique|imitation|jouet|affiche|poster|autocollant|sticker|décoration|decoration|pièce détachée|piece detachee|boîte vide|boite vide|notice seule)\b/i;
  const nettoyer = (brut) => String(brut || '')
    .replace(/\s+/g, ' ').trim()
    .replace(/\s*[-|–]\s*(google|search|recherche).*$/i, '')
    .replace(/\b\d{1,4}([.,]\d{2})?\s*(€|eur|\$|£)\b/gi, '')
    .replace(sites, '')
    .replace(/\b(acheter|buy|commander|livraison gratuite|en stock|occasion|reconditionné|prix|avis|test|comparatif|meilleur prix)\b/gi, '')
    .replace(/^(affiche|poster|miniature|maquette|réplique|replique|jouet|autocollant|sticker)\s+/i, '')
    .replace(/[|•·]+/g, ' ').replace(/\s+/g, ' ')
    .replace(/^[-–—:,\s]+|[-–—:,\s]+$/g, '').trim();
  const propres = [];
  for (const brut of titres || []) {
    const nom = nettoyer(brut);
    if (nom.length >= 3 && nom.length <= 80 && !generiques.test(nom)
        && /[a-zà-ÿ]/i.test(nom)
        && !propres.some(x => x.toLowerCase() === nom.toLowerCase()))
      propres.push(nom);
  }
  if (!propres.length) return null;
  const tokensDe = (s) => s.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || [];
  const freq = new Map();
  for (const nom of propres)
    for (const w of new Set(tokensDe(nom)))
      if (w.length >= 3) freq.set(w, (freq.get(w) || 0) + 1);
  const scorer = (nom, rang) => {
    const tokens = [...new Set(tokensDe(nom))].filter(w => w.length >= 3);
    let score = tokens.reduce((n, w) => n + Math.min(4, (freq.get(w) || 1) - 1) * 2, 0);
    if (tokens.some(w => /[a-z]/.test(w) && /\d/.test(w) && w.length >= 4)) score += 5; // code modèle
    if (tokens.some(w => /^\d{2,4}(go|gb|to|tb|pouces|cm|mm|w)$/.test(w))) score += 2; // capacité/taille
    if (/\b(pro|max|ultra|plus|mini|se|xl|slim|digital|oled|wireless|bluetooth)\b/i.test(nom)) score += 2; // variante précise
    if (marques.test(nom)) score += 4;
    if (/^(produit|objet|article|appareil|accessoire|modele|model|item)\b/i.test(nom)) score -= 6;
    if (accessoire.test(nom)) score -= 12;
    if (nom.length > 55) score -= 3;
    if (tokens.length <= 1) score -= 4;
    score += Math.max(0, 6 - rang); // les premiers résultats comptent plus
    return score;
  };
  const classes = propres.map((nom, i) => ({ nom, score: scorer(nom, i) }))
    .sort((x, y) => y.score - x.score);
  const meilleur = classes[0];
  const tokensMeilleur = new Set(tokensDe(meilleur.nom).filter(w => w.length >= 3));
  const accord = propres.filter(nom =>
    tokensDe(nom).filter(w => tokensMeilleur.has(w)).length >= Math.min(2, tokensMeilleur.size)).length;
  const marge = meilleur.score - (classes[1]?.score ?? -99);
  const niveau = accord >= 4 && meilleur.score >= 14 && marge >= 3 ? 'sur'
    : accord >= 2 && marge >= 1 ? 'probable' : 'hesitant';
  const alternatives = [];
  for (const c of classes) {
    // Alternatives vraiment différentes : code modèle / variante, pas
    // trois fois le même nom avec un mot en plus.
    const cle = tokensDe(c.nom).filter(w => /\d/.test(w)
      || /^(pro|max|ultra|plus|mini|se|xl|slim|digital|oled)$/.test(w)).join(' ')
      || tokensDe(c.nom).slice(0, 3).join(' ');
    if (!alternatives.some(a => tokensDe(a.nom).slice(0, 3).join(' ') === cle))
      alternatives.push({ nom: c.nom, requete: c.nom });
    if (alternatives.length >= 4) break;
  }
  return { nom: meilleur.nom, requete: meilleur.nom, niveau, alternatives,
    avertissement: niveau === 'sur'
      ? 'Identification nette d’après votre photo.'
      : 'Identifié d’après votre photo. Si ce n’est pas le bon modèle, touchez une autre proposition ou écrivez son nom.' };
}
async function fichierEnBase64(fichier) {
  const buf = new Uint8Array(await fichier.arrayBuffer());
  let bin = '';
  for (let i = 0; i < buf.length; i += 0x8000)
    bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}
// Photo réduite avant envoi : plus rapide, identification aussi bonne.
async function preparerPhoto(fichier, recadrerCentre = false) {
  try {
    if (!recadrerCentre && (!fichier || fichier.size < 900000)) return fichier;
    const bitmap = await createImageBitmap(fichier);
    // Recadrage central (72 %) : l'objet est presque toujours au centre,
    // ça enlève le fond qui perturbe l'identification.
    const sx = recadrerCentre ? bitmap.width * 0.14 : 0;
    const sy = recadrerCentre ? bitmap.height * 0.14 : 0;
    const sw = recadrerCentre ? bitmap.width * 0.72 : bitmap.width;
    const sh = recadrerCentre ? bitmap.height * 0.72 : bitmap.height;
    const echelle = Math.min(1, 1200 / Math.max(sw, sh));
    if (!recadrerCentre && echelle >= 1 && fichier.size < 2500000) return fichier;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(sw * echelle));
    canvas.height = Math.max(1, Math.round(sh * echelle));
    const ctx = canvas.getContext('2d');
    try { ctx.filter = 'contrast(1.06) saturate(1.05)'; } catch {}
    ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.82));
    return blob && (recadrerCentre || blob.size < fichier.size)
      ? new File([blob], 'photo.jpg', { type: 'image/jpeg' }) : fichier;
  } catch { return fichier; }
}
async function titresPhoto(fichier) {
  if (window.SearcheePhotoNative) {
    const r = await window.SearcheePhotoNative(
      await fichierEnBase64(fichier), fichier.type || 'image/jpeg');
    return [...(r?.titres || []),
      ...(r?.html ? extraireNomIdentification(r.html) : [])];
  }
  for (let essai = 0; essai < 2; essai++) {
    const form = new FormData();
    form.append('encoded_image', fichier, fichier.name || 'photo.jpg');
    const ctrl = new AbortController();
    const minuteur = setTimeout(() => ctrl.abort(), 9000);
    try {
      const rep = await fetch(`https://lens.google.com/v3/upload?stcs=${Date.now()}`,
        { method: 'POST', body: form, signal: ctrl.signal, credentials: 'include' });
      if (rep.status === 403 || rep.status === 429) throw new Error('bloque');
      if (!rep.ok) throw new Error('reseau');
      const titres = extraireNomIdentification(
        await rep.clone().text().catch(() => ''));
      if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage
          && /^https:\/\/www\.google\./.test(rep.url || '')) {
        const r = await chrome.runtime.sendMessage(
          { type: 'searchee-photo-resultats', url: rep.url });
        if (r?.bloque && !titres.length) throw new Error('bloque');
        return [...titres, ...(r?.titres || [])];
      }
      return titres;
    } catch (e) {
      if (e.message === 'bloque' || essai === 1) throw e;
    } finally { clearTimeout(minuteur); }
  }
  return [];
}
async function identifierPhotoDirecte(fichierBrut) {
  // 1) Photo entière. 2) Si hésitant ou rien : recadrage central,
  // titres fusionnés, consensus recalculé. Jamais d'insistance si
  // blocage. Aucun écran ni nom de service affiché.
  let titres = [];
  for (const recadrer of [false, true]) {
    const fichier = await preparerPhoto(fichierBrut, recadrer);
    titres = [...titres, ...(await titresPhoto(fichier))];
    const id = nomDepuisTitres(titres);
    if (id && id.niveau !== 'hesitant') return { ...id, titres };
    if (recadrer && id) return { ...id, titres,
      similaire: requeteSimilairePhoto(id.nom + ' ' + titres.join(' ')) };
  }
  // Modèle exact introuvable mais type d'objet lisible dans les
  // résultats similaires : on estime d'après les objets similaires
  // (ex. chaises en bois) au lieu de bloquer sur un formulaire.
  const similaire = requeteSimilairePhoto(titres.join(' '));
  if (similaire) return { nom: similaire, requete: similaire,
    niveau: 'hesitant', alternatives: [], titres, similaire,
    avertissement: 'Modèle exact non trouvé : estimation d’après des objets similaires.' };
  throw new Error('rien');
}
window.__searcheeNomDepuisTitres = nomDepuisTitres;
// Repli discret, DANS Searchee : pas de page externe, pas de partage,
// pas de message technique. ItZzz écrit le nom, les prix s'affichent.
function repliIdentificationPhoto() {
  photoChargement(false);
  $('#photo-message').textContent =
    'Nous n’avons pas réussi à identifier cette photo. Écrivez le nom de l’objet, nous vous donnerons son prix neuf et ses prix selon l’état.';
  $('#photo-nom-form').hidden = false;
  $('#photo-nom').focus();
}
// 2.3.7 : un seul geste — le bouton appareil photo ouvre la prise de
// photo, le prix s'affiche juste après, au même endroit. Pas de page
// en plus, pas de formulaire à remplir.
$('#btn-photo').addEventListener('click', () => {
  const promoPhotoWeekend = (() => { try {
    const av = JSON.parse(localStorage.getItem('searchee-promo-avantages') || '{}');
    return av.photoWeekend && [0, 6].includes(new Date().getDay());
  } catch { return false; } })();
  if (window.SearcheeMoteur?.flagAdmin?.('photo') === false && !promoPhotoWeekend) {
    afficherErreur('Recherche photo désactivée dans le panneau admin.'); return;
  }
  if (window.SearcheeServeur?.fonctionCoupee?.('photo')) {
    afficherErreur('Recherche par photo momentanément indisponible, réessayez plus tard.'); return;
  }
  $('#input-photo').click();
});
$('#btn-photo-fermer').addEventListener('click', () => {
  photoJeton++; photoChargement(false);
  $('#panneau-photo').hidden = true;
});
$('#input-photo').addEventListener('change', (e) => {
  photoFichier = e.target.files?.[0] || null;
  const apercu = $('#apercu-photo');
  if (photoFichier) {
    apercu.src = URL.createObjectURL(photoFichier);
    apercu.hidden = false;
    $('#panneau-photo').hidden = false;
    $('#photo-resultat-direct').hidden = true;
    $('#photo-nom-form').hidden = true;
    $('#photo-message').textContent = '';
    lancerPhoto();
  } else {
    apercu.hidden = true;
  }
});

function afficherPhotoResultat(nomChoisi, data, grille, prixNeuf, options = {}) {
  const similaire = !!options.similaire;
  // Prix neuf : réel si trouvé, sinon estimé depuis la grille
  // occasion (ligne Neuf), jamais inventé sans base.
  const neufGrille = grille?.grille?.find((g) => g.id === 'neuf')?.prix ?? null;
  const prixNeufAffiche = prixNeuf ?? neufGrille;
  const neufEstime = prixNeuf == null && neufGrille != null;
  // Estimation pour l'exemplaire photographié, d'après les réponses
  // adaptées à sa famille (un meuble rayé n'est pas « HS »). La
  // grille et le prix neuf restent les prix habituels du modèle.
  const facteur = Number(options.facteur) > 0 ? Number(options.facteur) : 1;
  const estimationVotre = grille?.prixHabituel != null
    ? Math.max(1, Math.round(grille.prixHabituel * facteur)) : null;
  const reponses = (options.reponses || []).filter(Boolean);
  photoPrixDemande = { prixNeuf: prixNeufAffiche,
    prixHabituel: estimationVotre ?? grille?.prixHabituel ?? null, nom: nomChoisi,
    prixBonEtat: estimationVotre
      ?? grille?.grille?.find((g) => g.id === 'bon')?.prix ?? null };
  const id = photoIdentification || { niveau: 'probable', alternatives: [], avertissement: '' };
  const intro = similaire ? 'Objets similaires :'
    : id.niveau === 'sur' ? 'On dirait :'
    : id.niveau === 'probable' ? 'Cela ressemble à :' : 'Nous hésitons entre :';
  const alternatives = (id.alternatives || []).filter((a) => a.requete);
  const aDesPrix = prixNeufAffiche != null || grille?.prixHabituel != null;
  $('#photo-resultat-direct').innerHTML =
    `<div class="gros">${esc(intro)} ${esc(nomChoisi)}</div>` +
    (similaire
      ? '<p class="aide photo-similaires">Modèle exact non trouvé : voici ce que ça peut valoir d’après des objets similaires.</p>'
      : `<p class="aide">${esc(id.avertissement || '')}</p>`) +
    (alternatives.length > 1
      ? '<p class="aide">Ce n’est pas le bon modèle ? Touchez la bonne proposition :</p><div class="photo-alternatives">' +
        alternatives.map((a) =>
          `<button type="button" data-photo-alt="${esc(a.requete)}" data-photo-nom="${esc(a.nom)}"${a.nom === nomChoisi ? ' class="actif"' : ''}>${esc(a.nom)}</button>`).join('') +
        '</div>'
      : '') +
    (aDesPrix
      ? (prixNeufAffiche != null
          ? `<p class="prix-neuf-gros">Prix neuf${neufEstime || similaire ? ' estimé' : ''} : <span>${esc(prixFmt(prixNeufAffiche))}</span></p>`
          : '<p class="aide">Prix neuf non trouvé pour cet objet.</p>') +
        (estimationVotre != null && reponses.length
          ? `<p class="prix-neuf-gros">Pour le vôtre, d’après vos réponses (${esc(reponses.join(' · ').toLowerCase())}) : <span>environ ${esc(prixFmt(estimationVotre))}</span></p>` +
            `<p class="aide">Fourchette raisonnable : ${esc(prixFmt(Math.max(1, Math.round(estimationVotre * 0.85))))} à ${esc(prixFmt(Math.round(estimationVotre * 1.15)))}. Le prix neuf et la grille ci-dessous restent les prix habituels du modèle.</p>`
          : '') +
        (grille.prixHabituel != null
          ? `<p>Prix habituel en occasion : <strong>${esc(prixFmt(grille.prixHabituel))}</strong>` +
            (grille.mefianceSous != null
              ? ` · <span class="mefiance">Méfiance sous ${esc(prixFmt(grille.mefianceSous))}</span>` : '') + '</p>'
          : '') +
        '<table class="grille-etats"><tr><th>État</th><th>Prix habituel</th></tr>' +
        grille.grille.map((g) =>
          `<tr><td>${esc(g.nom)}${g.source === 'estimation' || similaire ? ' (estimation)' : ''}</td><td>${esc(prixFmt(g.prix))}</td></tr>`).join('') +
        '</table>'
      : '<p>Pas assez d’annonces similaires pour estimer un prix. Écrivez le nom de l’objet si vous le connaissez.</p>') +
    '<div class="photo-actions">' +
    `<button type="button" data-photo-voir="occasion" data-photo-requete="${esc(nomChoisi)}">Voir les annonces occasion</button>` +
    `<button type="button" data-photo-voir="neuf" data-photo-requete="${esc(nomChoisi)}">Voir en neuf</button>` +
    `<button type="button" data-photo-liste="${esc(nomChoisi)}">Je l’ai acheté : ajouter à ma liste d’achat</button>` +
    '</div>' +
    '<label class="photo-prix-demande">Prix demandé par le vendeur (€, facultatif) ' +
    '<input type="number" min="0" step="1" inputmode="decimal" data-photo-prix></label>' +
    '<p class="aide" data-photo-verdict role="status"></p>';
  $('#photo-resultat-direct').hidden = false;
  try { localStorage.setItem('searchee-photo-resultat', JSON.stringify({ produit: (typeof nomChoisi !== 'undefined' ? nomChoisi : '') || '', prixNeuf: (typeof prixNeufAffiche !== 'undefined' ? prixNeufAffiche : null), le: Date.now() })); } catch {}
}

async function chercherDepuisPhoto(requete, nomChoisi, jeton = photoJeton, options = {}) {
  const { grillePrix } = await import(URL_PRIX_LIB);
  const avecDelai = (promesse, ms = 10000) => Promise.race([
    Promise.resolve(promesse).catch(() => null),
    new Promise((r) => setTimeout(() => r(null), ms))]);
  const lancer = async (q) => {
    const [occasion, neuf] = await Promise.all([
      avecDelai(window.SearcheeMoteur.rechercher(q, { sites: modeNeuf ? [] : sitesChoisis() })),
      avecDelai(window.SearcheeMoteur.rechercherNeuf(q, { sites: modeNeuf ? sitesChoisis() : [] })),
    ]);
    return { occasion, neuf,
      grille: grillePrix(occasion?.annonces || [], { prixHabituelRef: occasion?.prixHabituel }),
      prixNeuf: neuf?.prixLeMoinsCher ?? null };
  };
  let r = await lancer(requete);
  if (jeton !== photoJeton) return;
  // Exact insuffisant (peu d'annonces, pas de prix) : repli objets
  // similaires (catégorie + matière/style), estimation assumée.
  const insuffisant = (r.grille.nbAnnonces < 3 || r.grille.prixHabituel == null)
    && r.prixNeuf == null;
  const sim = photoIdentification?.similaire
    || requeteSimilairePhoto(nomChoisi + ' ' + requete)
    || (requete.trim().split(/\s+/).length <= 2 ? requete.trim() + ' adulte' : '');
  if (insuffisant && sim) {
    // Repli élargi : tous les sites, requête générique (ex. VTT).
    const r2 = await (async () => {
      const [occasion, neuf] = await Promise.all([
        avecDelai(window.SearcheeMoteur.rechercher(sim, {})),
        avecDelai(window.SearcheeMoteur.rechercherNeuf(sim, {}))]);
      return { occasion, neuf,
        grille: grillePrix(occasion?.annonces || [], { prixHabituelRef: occasion?.prixHabituel }),
        prixNeuf: neuf?.prixLeMoinsCher ?? null };
    })();
    if (jeton !== photoJeton) return;
    if (r2.grille.prixHabituel != null || r2.prixNeuf != null) {
      afficherPhotoResultat(sim, r2.occasion || r2.neuf, r2.grille, r2.prixNeuf,
        { similaire: true, facteur: options.facteur, reponses: options.reponses });
      return;
    }
  }
  afficherPhotoResultat(nomChoisi, r.occasion || r.neuf, r.grille, r.prixNeuf,
    { similaire: !!photoIdentification?.similaire
        && photoIdentification.similaire.toLowerCase() === requete.toLowerCase(),
      facteur: options.facteur, reponses: options.reponses });
}

$('#photo-resultat-direct').addEventListener('click', async (e) => {
  const choixBtn = e.target.closest('[data-photo-choix]');
  if (choixBtn && photoAmbiguiteEnCours) {
    const enCours = photoAmbiguiteEnCours;
    const choix = enCours.choix[Number(choixBtn.dataset.photoChoix)];
    if (!choix) return;
    // Accumulation des réponses d'étape en étape : facteur d'état,
    // précisions de recherche (lot, taille, stockage…), libellés.
    const accumule = {
      reponses: choix.direct || choix.incertain ? enCours.reponses
        : [...enCours.reponses, choix.reponse || choix.label],
      facteur: (enCours.facteur ?? 1) * (Number(choix.facteur) > 0 ? Number(choix.facteur) : 1),
      suffixes: choix.suffixe ? [...enCours.suffixes, choix.suffixe] : enCours.suffixes,
      requeteBase: choix.requeteFinale || enCours.requeteBase,
      nomBase: choix.requeteFinale ? choix.nom : enCours.nomBase,
    };
    if (choix.suite && !choix.direct) {
      afficherQuestionPhoto(choix.suite, accumule);
      return;
    }
    photoAmbiguiteEnCours = null;
    const nomBase = accumule.nomBase || choix.nom;
    const requete = accumule.requeteBase
      || (accumule.suffixes.length
        ? `${photoIdentification?.nom || nomBase} ${accumule.suffixes.join(' ')}`
        : choix.requete);
    const nomAffiche = accumule.suffixes.length && !accumule.requeteBase
      ? `${photoIdentification?.nom || nomBase} ${accumule.suffixes.join(' ')}`
      : nomBase;
    if (photoIdentification) photoIdentification = { ...photoIdentification,
      nom: nomAffiche, requete,
      avertissement: choix.direct
        ? 'Prix direct, sans précision supplémentaire.'
        : accumule.reponses.length
          ? 'Estimation d’après vos réponses : ' + accumule.reponses.join(' · ').toLowerCase() + '.'
          : 'Estimation sans précision d’état : la grille ci-dessous donne les prix selon l’état.' };
    const jeton = photoDebut();
    try {
      await chercherDepuisPhoto(requete, nomAffiche, jeton,
        { facteur: accumule.facteur, reponses: accumule.reponses });
    }
    catch { if (jeton === photoJeton) $('#photo-message').textContent = 'La recherche des prix n’a pas répondu, réessayez dans un instant.'; }
    finally { photoFin(jeton); }
    return;
  }
  const voir = e.target.closest('[data-photo-voir]');
  if (voir) {
    const veutNeuf = voir.dataset.photoVoir === 'neuf';
    if (veutNeuf !== modeNeuf) document.querySelector('#btn-mode-neuf')?.click();
    $('#q').value = voir.dataset.photoRequete;
    $('#panneau-photo').hidden = true;
    $('#form-recherche').requestSubmit();
    return;
  }
  const listeBtn = e.target.closest('[data-photo-liste]');
  if (listeBtn) {
    const nom = listeBtn.dataset.photoListe;
    const saisi = Number(document.querySelector('[data-photo-prix]')?.value);
    const prix = saisi > 0 ? saisi
      : (photoPrixDemande?.prixBonEtat ?? photoPrixDemande?.prixHabituel ?? 0);
    // Même liste partout : celle affichée (budget) + celle transférée
    // par la clé Plus. Avant, le bouton écrivait dans une autre liste
    // que celle visible : l'objet n'apparaissait jamais.
    const objets = lire('searchee-vide-grenier', []);
    objets.push({ nom, prix });
    ecrire('searchee-vide-grenier', objets.slice(-100));
    const liste = lire('searchee-liste-achat', []);
    liste.push({ nom, prix, date: new Date().toISOString() });
    ecrire('searchee-liste-achat', liste.slice(-100));
    window.dispatchEvent(new CustomEvent('searchee-liste-achat-maj'));
    const details = $('#photo-liste-achat');
    if (details) { details.open = true; details.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    listeBtn.textContent = 'Ajouté à votre liste d’achat ✓';
    listeBtn.disabled = true;
    return;
  }
  const btn = e.target.closest('[data-photo-alt]');
  if (!btn) return;
  btn.disabled = true;
  const jeton = photoDebut();
  try {
    await chercherDepuisPhoto(btn.dataset.photoAlt, btn.dataset.photoNom, jeton);
  } catch {
    if (jeton === photoJeton)
      $('#photo-message').textContent = 'La recherche des prix n’a pas répondu, réessayez dans un instant.';
  } finally {
    photoFin(jeton); btn.disabled = false;
  }
});

$('#photo-resultat-direct').addEventListener('input', (e) => {
  if (!e.target.matches('[data-photo-prix]')) return;
  const prix = Number(e.target.value);
  const verdict = document.querySelector('[data-photo-verdict]');
  if (!verdict || !prix || !photoPrixDemande) { if (verdict) verdict.textContent = ''; return; }
  const ref = photoPrixDemande.prixHabituel ?? photoPrixDemande.prixNeuf;
  if (!ref) { verdict.textContent = 'Pas de prix de référence pour juger.'; return; }
  const ecart = Math.round((prix / ref - 1) * 100);
  verdict.textContent = ecart <= -20 ? `Bonne affaire : ${-ecart} % sous le prix habituel.`
    : ecart <= 10 ? 'Prix dans la norme pour cet objet.'
    : `Cher : ${ecart} % au-dessus du prix habituel, négociez.`;
});
async function lancerPhoto() {
  if (!photoFichier) return;
  const jeton = photoDebut();
  try {
    photoIdentification = await identifierPhotoDirecte(photoFichier);
    if (jeton !== photoJeton) return;
    const ambiguite = questionPhoto(photoIdentification);
    if (ambiguite) { afficherQuestionPhoto(ambiguite); return; }
    await chercherDepuisPhoto(photoIdentification.requete, photoIdentification.nom, jeton);
  } catch {
    if (jeton === photoJeton) repliIdentificationPhoto();
  } finally {
    photoFin(jeton);
  }
}
$('#photo-nom-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nom = $('#photo-nom').value.trim();
  if (!nom) return;
  photoIdentification = { nom, requete: nom, niveau: 'probable', alternatives: [],
    avertissement: 'Prix d’après le nom que vous avez écrit.' };
  // Même intelligence que pour une photo identifiée : questions
  // adaptées à l'objet écrit (meuble, vêtement, électronique…).
  const question = questionPhoto(photoIdentification);
  if (question) { $('#photo-nom-form').hidden = true; afficherQuestionPhoto(question); return; }
  const jeton = photoDebut();
  try { await chercherDepuisPhoto(nom, nom, jeton); }
  catch { if (jeton === photoJeton) $('#photo-message').textContent = 'La recherche des prix n’a pas répondu, réessayez dans un instant.'; }
  finally { photoFin(jeton); }
});
compteurs();
// Lien direct possible : /?q=PS5 lance la recherche tout de suite.
const qUrl = new URLSearchParams(location.search).get('q');
if (qUrl) { $('#q').value = qUrl; $('#form-recherche').requestSubmit(); }

/* ---------- 1.8.0 : Recherche poussée + Signaler un problème ---------- */
$('#btn-recherche-poussee')?.addEventListener('click', async () => {
  if (!dernier) return;
  if (window.SearcheeServeur?.fonctionCoupee?.('recherche-poussee')) return;
  recherchePoussee = recherchePoussee === false ? true : false;
  dernier = await chercher(dernier.recherche, sitesChoisis(), true);
  afficherResultats();
});
// 4.0.0 panneau admin : modifier le classement auto-corrige tout de
// suite les résultats affichés, localement, sans relancer la recherche.
window.SearcheeDevClassement = {
  annonces: () => toutesAnnoncesAffichees(),
  recherche: () => dernier?.recherche || '',
  reclasser: () => {
    if (!dernier) return { deplacees: 0, total: 0, details: [] };
    const avant = new Map();
    for (const a of dernier.annonces || []) avant.set(a.url, 'principal');
    for (const c of dernier.categories || [])
      for (const a of c.annonces || []) avant.set(a.url, c.id);
    const toutes = [...new Map([...(dernier.annonces || []),
      ...(dernier.categories || []).flatMap((c) => c.annonces || []),
      ...(dernier.autresModeles || [])].filter((a) => a?.url)
      .map((a) => [a.url, a])).values()];
    const M = window.SearcheeMoteur;
    const tri = M.trierEnCategories(toutes, dernier.recherche,
      M.analyserRequete(dernier.recherche), modeNeuf ? 'neuf' : 'occasion');
    const parPrix = (l) => l.sort((x, y) =>
      (x.prixTotal ?? x.prix ?? 1e9) - (y.prixTotal ?? y.prix ?? 1e9));
    dernier.annonces = parPrix(tri.principal);
    dernier.categories = tri.categories;
    dernier.autresModeles = tri.autresModeles;
    dernier.groupes = tri.groupes;
    dernier.nbAnnonces = dernier.annonces.length;
    const urlsPrincipal = new Set(dernier.annonces.map((a) => a.url));
    if (Array.isArray(dernier.selection))
      dernier.selection = dernier.selection.filter((a) => urlsPrincipal.has(a.url));
    const details = [];
    const apres = new Map();
    for (const a of dernier.annonces) apres.set(a.url, 'principal');
    for (const c of dernier.categories)
      for (const a of c.annonces) apres.set(a.url, c.id);
    for (const a of toutes) {
      const de = avant.get(a.url), vers = apres.get(a.url) || 'exclu';
      if (de && de !== vers) details.push(`${a.titre} : ${de} → ${vers}`);
    }
    afficherResultats();
    return { deplacees: details.length, total: toutes.length, details };
  },
};
function toutesAnnoncesAffichees() {
  if (!dernier) return [];
  // 4.8.0 : garder le volet d'origine, indispensable pour apprendre
  // « bon produit rangé en accessoires » au lieu de deviner.
  return [...(dernier.annonces || []).map(a => ({ ...a, _categorieAvant: 'principal' })),
    ...(dernier.categories || []).flatMap((c) =>
      (c.annonces || []).map(a => ({ ...a, _categorieAvant: c.id }))),
    ...(dernier.pepites || []).map(a => ({ ...a, _categorieAvant: 'pepites' }))];
}
function ouvrirSignaler() {
  const panneau = $('#panneau-signaler'); if (!panneau) return;
  const sel = $('#signaler-resultat');
  const liste = toutesAnnoncesAffichees();
  sel.innerHTML = '<option value="">— Choisissez le résultat incorrect —</option>' +
    liste.map((a, i) => `<option value="${i}">${esc(a.plateforme)} · ${esc(prixFmt(a.prix))} · ${esc(a.titre.slice(0, 80))}</option>`).join('');
  $('#signaler-message').textContent = liste.length ? '' : 'Faites d’abord une recherche, puis signalez le résultat incorrect.';
  panneau.hidden = false;
  panneau.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
$('#btn-signaler')?.addEventListener('click', ouvrirSignaler);
$('#btn-signaler-fermer')?.addEventListener('click', () => { $('#panneau-signaler').hidden = true; });
$('#panneau-signaler')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const liste = toutesAnnoncesAffichees();
  const a = liste[Number($('#signaler-resultat').value)];
  const type = $('#signaler-type').value;
  const texte = $('#signaler-texte').value.trim();
  if (!a && !texte) { $('#signaler-message').textContent = 'Choisissez un résultat ou décrivez le problème.'; return; }
  const recherche = dernier?.recherche || '';
  const categorieAvant = a?._categorieAvant || a?.categorie || '';
  const titreNorm = (a?.titre || '').toLowerCase();
  // Destination déduite du contexte, pas toujours « voisins » :
  // un vrai écran rangé en accessoires doit revenir au principal.
  let categorieCible = 'voisins';
  if (type === 'hs') categorieCible = 'hs';
  else if (type === 'bon-produit-mauvais-volet'
      || (categorieAvant && categorieAvant !== 'principal'
        && /(ecran|monitor|moniteur|display|pantalla|schermo|g-master|odyssey|predator)/.test(titreNorm)))
    categorieCible = 'principal';
  else if (type === 'accessoire' && categorieAvant === 'principal')
    categorieCible = /(batterie|bateria|dalle|piece)/.test(titreNorm) ? 'accessoires' : 'accessoires';
  else if (type === 'autre-modele') categorieCible = 'voisins';
  const qTokens = recherche.toLowerCase().split(/[^a-z0-9à-ÿ]+/);
  const mots = (a?.titre || texte).toLowerCase().split(/[^a-z0-9à-ÿ]+/)
    .filter((w) => w.length >= 5 && !qTokens.includes(w));
  const regle = { q: recherche, recherche, url: a?.url || '',
    titre: a?.titre || '', plateforme: a?.plateforme || '',
    motCle: mots[0] || '', motifs: mots.slice(0, 3),
    categorieAvant, categorieCible, type, texte,
    exceptions: categorieCible === 'principal'
      ? ['support', 'pied', 'alimentation', 'dalle de remplacement', 'pour pieces', 'hs'] : [],
    confiance: 0.9, date: new Date().toISOString() };
  $('#signaler-message').textContent = 'Analyse en cours…';
  try {
    const M = window.SearcheeMoteur;
    if (M && a) regle.categorieAuto = M.categoriser({ ...a }, recherche,
      M.analyserRequete(recherche), 'occasion');
    if (M?.rechercheWebIA && (a?.titre || texte)) {
      const web = await M.rechercheWebIA((a?.titre || texte).slice(0, 120)).catch(() => null);
      const resultats = web?.resultats || web?.sources || [];
      regle.preuvesWeb = (Array.isArray(resultats) ? resultats : [])
        .slice(0, 5).map((r) => r.titre || r.title || r.url || '').filter(Boolean);
    }
  } catch { /* correction locale quand même */ }
  const regles = lire('searchee-corrections', []);
  regles.push(regle); ecrire('searchee-corrections', regles.slice(-200));
  // Serveur : analyse en arrière-plan + connaissance partagée.
  // Réponse attendue brièvement pour dire honnêtement si la règle
  // est déjà active pour tout le monde ou en modération.
  let retourServeur = null;
  try {
    retourServeur = await Promise.race([
      window.SearcheeServeur?.signalerApprentissage?.(regle),
      new Promise((r) => setTimeout(() => r(null), 3500))]);
  } catch {}
  // Correction immédiate à l'écran : déplacer, pas seulement effacer.
  if (dernier && a) {
    dernier.annonces = (dernier.annonces || []).filter((x) => x.url !== a.url);
    for (const c of dernier.categories || []) c.annonces = c.annonces.filter((x) => x.url !== a.url);
    dernier.pepites = (dernier.pepites || []).filter((x) => x.url !== a.url);
    const propre = { ...a }; delete propre._categorieAvant;
    propre.categorie = categorieCible;
    if (categorieCible === 'principal') {
      dernier.annonces.push(propre);
      dernier.annonces.sort((x, y) => (x.prix ?? 1e9) - (y.prix ?? 1e9));
    } else if (categorieCible !== 'voisins' && categorieCible !== 'exclu') {
      let cat = (dernier.categories || []).find(c => c.id === categorieCible);
      if (!cat) { cat = { id: categorieCible, label: categorieCible, annonces: [] };
        dernier.categories = [...(dernier.categories || []), cat]; }
      cat.annonces.push(propre); cat.nb = cat.annonces.length;
    }
    dernier.nbAnnonces = dernier.annonces.length;
    afficherResultats();
  }
  $('#signaler-message').textContent = retourServeur?.appris?.active
    ? 'Corrigé ici, et appris par le serveur : cette erreur ne se répétera pas pour les autres.'
    : retourServeur?.appris
      ? 'Corrigé ici. Le serveur a analysé le cas ; la règle partagée attend confirmation ou modération.'
      : 'Corrigé sur cet appareil. Avec le serveur actif, Searchee apprendra aussi pour tout le monde.';
});
$('#btn-signaler-export')?.addEventListener('click', async () => {
  const regles = lire('searchee-corrections', []);
  const rapport = 'Searchee — problèmes signalés\n' + regles.map((r) =>
    `- [${r.date}] recherche « ${r.q} » · ${r.type} · ${r.plateforme} · ${r.titre} · ${r.url}${r.texte ? ' · ' + r.texte : ''}`).join('\n');
  try { await navigator.clipboard.writeText(rapport);
    $('#signaler-message').textContent = 'Rapport copié : vous pouvez le coller où vous le souhaitez.';
  } catch { $('#signaler-texte').value = rapport; }
});

/* 2.3.5 photo : identification locale intégrée, automatique dès la
   photo choisie, dans Searchee. Aucun bouton séparé, aucune marque
   tierce affichée, aucune photo envoyée dehors par Searchee. Si
   l'identification hésite, les propositions s'affichent dans le flux
   et ItZzz peut écrire le nom lui-même. */
/* 2.1.0 web/PWA : un navigateur ne peut pas lire les pages d'autres sites
   en arrière-plan comme l'extension (CORS). Quand un site essentiel est
   bloqué en lecture directe, on propose d'ouvrir sa recherche dans un
   onglet, état clair, aucun contournement. */
function liensWebBloques(data) {
  if (!window.__SEARCHEE_WEB__ || !data?.sites) return '';
  const urls = {
    Leboncoin: q => 'https://www.leboncoin.fr/recherche?text=' + encodeURIComponent(q),
    Vinted: q => 'https://www.vinted.fr/catalog?search_text=' + encodeURIComponent(q),
    eBay: q => 'https://www.ebay.fr/sch/i.html?_nkw=' + encodeURIComponent(q),
    Amazon: q => 'https://www.amazon.fr/s?k=' + encodeURIComponent(q),
    Fnac: q => 'https://www.fnac.com/SearchResult/ResultList.aspx?SCat=0&Search=' + encodeURIComponent(q),
    Darty: q => 'https://www.darty.com/nav/recherche?text=' + encodeURIComponent(q),
  };
  const bloques = data.sites.filter(s => urls[s.site]
    && ['bloque','erreur','lent','pas_encore'].includes(s.statut));
  if (!bloques.length) return '';
  return '<p class="aide">En version web, certains sites refusent la lecture directe. Ouvrez leur recherche ici :</p><div class="web-bloques">'
    + bloques.map(s => `<a target="_blank" rel="noopener" href="${urls[s.site](data.recherche || '')}">Voir sur ${esc(s.site)} ↗</a>`).join('') + '</div>';
}

/* Liste d'achat : budget réglé ici ou dans les Paramètres, pas dans la Configuration. */
(function videGrenier() {
  const liste = document.querySelector('#vide-grenier-liste');
  if (!liste) return;
  const lireListe = () => { try {
    return JSON.parse(localStorage.getItem('searchee-vide-grenier') || '[]');
  } catch { return []; } };
  const champBudget = document.querySelector('#vide-grenier-budget');
  if (champBudget) {
    champBudget.value = window.SearcheeI18n?.reglages().budget || '';
    champBudget.addEventListener('change', () => {
      const r = window.SearcheeI18n?.reglages();
      if (r && window.SearcheeI18n?.ecrireReglages) {
        r.budget = champBudget.value; window.SearcheeI18n.ecrireReglages(r);
      }
      rendre();
    });
  }
  function rendre() {
    const objets = lireListe();
    const budget = Number(window.SearcheeI18n?.reglages().budget) || null;
    const total = objets.reduce((n, o) => n + (Number(o.prix) || 0), 0);
    document.querySelector('#vide-grenier-etat').textContent = objets.length
      ? `Total repéré : ${prixFmt(total)}`
        + (budget ? (total <= budget
          ? ` · il vous reste ${prixFmt(budget - total)} sur votre budget`
          : ` · ${prixFmt(total - budget)} au-dessus de votre budget`) : '')
      : 'Notez les objets repérés et leur prix, nous suivons votre budget.';
    liste.innerHTML = objets.map((o, i) =>
      `<p class="vide-grenier-ligne"><span>${esc(o.nom)}</span>`
      + `<strong>${esc(prixFmt(o.prix))}</strong>`
      + `<button type="button" data-vg-retirer="${i}" aria-label="Retirer ${esc(o.nom)}">✕</button></p>`).join('');
  }
  document.querySelector('#vide-grenier-form')
    ?.addEventListener('submit', (e) => {
      e.preventDefault();
      const nom = document.querySelector('#vide-grenier-nom').value.trim();
      const prix = Number(document.querySelector('#vide-grenier-prix').value);
      if (!nom || !(prix >= 0)) return;
      const objets = lireListe();
      objets.push({ nom, prix });
      try { localStorage.setItem('searchee-vide-grenier', JSON.stringify(objets));
        localStorage.setItem('searchee-liste-achat', JSON.stringify(objets)); } catch {}
      e.target.reset(); rendre();
      window.dispatchEvent(new CustomEvent('searchee-liste-achat-maj'));
    });
  liste.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-vg-retirer]');
    if (!btn) return;
    const objets = lireListe();
    objets.splice(Number(btn.dataset.vgRetirer), 1);
    try { localStorage.setItem('searchee-vide-grenier', JSON.stringify(objets));
      localStorage.setItem('searchee-liste-achat', JSON.stringify(objets)); } catch {}
    rendre();
    window.dispatchEvent(new CustomEvent('searchee-liste-achat-maj'));
  });
  window.addEventListener('searchee-liste-achat-maj', rendre);
  rendre();
})();


/* 4.2.5 : liste d'achat en cours sur l'accueil (badge rouge),
   rajout des oublis, « Terminer les achats » -> historique
   Menu -> Mes achats. */
function terminerAchatsSession(objets, historique, date = new Date()) {
  const items = (objets || []).filter((o) => o && o.nom)
    .map((o) => ({ nom: String(o.nom), prix: Number(o.prix) || 0 }));
  if (!items.length) return { historique: historique || [], total: 0, session: null };
  const total = items.reduce((n, o) => n + o.prix, 0);
  const session = { date: date.toISOString(), total, items };
  return { historique: [session, ...(historique || [])].slice(0, 100), total, session };
}
window.__searcheeTerminerAchats = terminerAchatsSession;
(function achatsAccueil() {
  const btn = document.querySelector('#btn-liste-achat-accueil');
  const panneau = document.querySelector('#panneau-achats');
  const contenu = document.querySelector('#achats-contenu');
  if (!btn || !panneau || !contenu) return;
  const lireObjets = () => lire('searchee-vide-grenier', []);
  const lireHisto = () => lire('searchee-mes-achats', []);
  const sauverObjets = (objets) => {
    ecrire('searchee-vide-grenier', objets.slice(-100));
    ecrire('searchee-liste-achat', objets.slice(-100));
    window.dispatchEvent(new CustomEvent('searchee-liste-achat-maj'));
  };
  function majBouton() {
    const objets = lireObjets();
    btn.hidden = !objets.length;
    const badge = btn.querySelector('[data-liste-achat-badge]');
    if (badge) badge.textContent = String(objets.length);
    const dernier = btn.querySelector('[data-liste-achat-dernier]');
    if (dernier) dernier.textContent = objets.length
      ? '· ' + objets[objets.length - 1].nom : '';
  }
  function ouvrirListe() {
    const objets = lireObjets();
    const budget = Number(window.SearcheeI18n?.reglages().budget) || null;
    const total = objets.reduce((n, o) => n + (Number(o.prix) || 0), 0);
    contenu.innerHTML = '<p class="photo-titre">Ma liste d’achat</p>'
      + (objets.length ? objets.map((o, i) =>
          `<p class="vide-grenier-ligne"><span>${esc(o.nom)}</span><strong>${esc(prixFmt(o.prix))}</strong>`
          + `<button type="button" data-achat-retirer="${i}" aria-label="Retirer ${esc(o.nom)}">✕</button></p>`).join('')
        : '<p class="aide">Rien pour le moment. Ajoutez un objet ci-dessous, ou depuis une photo.</p>')
      + `<p class="achats-total">Total : <strong>${esc(prixFmt(total))}</strong>`
      + (budget ? (total <= budget ? ` · il vous reste ${esc(prixFmt(budget - total))}`
          : ` · ${esc(prixFmt(total - budget))} au-dessus du budget`) : '') + '</p>'
      + '<form id="achats-ajout-form" class="photo-nom-ligne">'
      + '<input id="achats-ajout-nom" type="text" maxlength="80" placeholder="Objet oublié…" aria-label="Objet oublié">'
      + '<input id="achats-ajout-prix" type="number" min="0" inputmode="numeric" placeholder="Prix €" aria-label="Prix en euros">'
      + '<button type="submit" class="bouton-filtre">Ajouter</button></form>'
      + (objets.length
          ? '<button type="button" id="btn-terminer-achats" class="bouton-rechercher btn-terminer-achats">Terminer les achats</button>' : '')
      + '<p class="aide" id="achats-message" role="status"></p>';
    panneau.hidden = false;
    contenu.querySelector('#achats-ajout-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const nom = contenu.querySelector('#achats-ajout-nom').value.trim();
      const prix = Number(contenu.querySelector('#achats-ajout-prix').value);
      if (!nom || !(prix >= 0)) return;
      sauverObjets([...lireObjets(), { nom, prix }]); ouvrirListe();
    });
    contenu.querySelector('#btn-terminer-achats')?.addEventListener('click', () => {
      const r = terminerAchatsSession(lireObjets(), lireHisto());
      if (!r.session) return;
      ecrire('searchee-mes-achats', r.historique);
      sauverObjets([]);
      ouvrirHistorique('Achats terminés et rangés dans Mes achats ✓');
    });
  }
  function ouvrirHistorique(message = '') {
    const histo = lireHisto();
    contenu.innerHTML = '<p class="photo-titre">Mes achats</p>'
      + (message ? `<p class="aide">${esc(message)}</p>` : '')
      + (histo.length ? histo.map((s, i) =>
          '<div class="achats-session"><p class="achats-session-tete"><strong>'
          + esc(new Date(s.date).toLocaleDateString('fr-FR',
              { day: 'numeric', month: 'long', year: 'numeric' }))
          + `</strong> · ${esc(prixFmt(s.total))}`
          + `<button type="button" data-achat-session-suppr="${i}" aria-label="Supprimer cette session">✕</button></p>`
          + (s.items || []).map((o) =>
              `<p class="vide-grenier-ligne"><span>${esc(o.nom)}</span><strong>${esc(prixFmt(o.prix))}</strong></p>`).join('')
          + '</div>').join('')
        : '<p class="aide">Aucun achat terminé pour le moment. Lorsque vous terminez une liste d’achat, elle apparaît ici.</p>');
    panneau.hidden = false;
  }
  contenu.addEventListener('click', (e) => {
    const retirer = e.target.closest('[data-achat-retirer]');
    if (retirer) {
      const objets = lireObjets();
      objets.splice(Number(retirer.dataset.achatRetirer), 1);
      sauverObjets(objets); ouvrirListe(); return;
    }
    const suppr = e.target.closest('[data-achat-session-suppr]');
    if (suppr) {
      const histo = lireHisto();
      histo.splice(Number(suppr.dataset.achatSessionSuppr), 1);
      ecrire('searchee-mes-achats', histo); ouvrirHistorique();
    }
  });
  btn.addEventListener('click', ouvrirListe);
  document.querySelector('#btn-achats-fermer')
    ?.addEventListener('click', () => { panneau.hidden = true; });
  window.addEventListener('searchee-liste-achat-maj', majBouton);
  window.SearcheeAchats = { ouvrirListe, ouvrirHistorique, majBouton };
  majBouton();
  if (location.hash === '#mes-achats') ouvrirHistorique();
  if (location.hash === '#liste-achat') ouvrirListe();
})();

/* 3.0.0 : vocal, code-barres, lien, carte, hors-ligne.
   Réel quand l'appareil le permet, repli honnête sinon. */
(function modesRecherche() {
  const panneau = document.querySelector('#panneau-modes');
  const contenu = document.querySelector('#modes-contenu');
  if (!panneau || !contenu) return;
  let fluxCamera = null;
  const fermer = () => {
    panneau.hidden = true; panneau.classList.remove('panneau-carte-plein');
    fluxCamera?.getTracks().forEach((p) => p.stop());
    fluxCamera = null;
  };
  document.querySelector('#btn-modes-fermer')
    ?.addEventListener('click', fermer);
  const ouvrir = (html) => { contenu.innerHTML = html; panneau.hidden = false;
    panneau.classList.toggle('panneau-carte-plein', html.includes('carte-vue')); };
  /* 4.9.5 : Carte ouvrable directement depuis le menu latéral,
     sans dépendre du clic simulé sur le bouton de l'accueil
     (qui ne répondait pas depuis le menu sur le téléphone). */
  const ouvrirCarte = () => {
    let expliquee = false;
    try { expliquee = localStorage.getItem('searchee-carte-expliquee') === '1'; } catch {}
    if (!expliquee) { explicationCarte(false); return; }
    rendreCarte(); chargerCarte();
  };
  window.SearcheeOuvrirCarte = ouvrirCarte;
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (img?.dataset?.tuileSecours) { img.src = img.dataset.tuileSecours; delete img.dataset.tuileSecours; }
    else if (img?.dataset?.imgOptionnelle) img.remove();
  }, true);
  document.querySelector('#btn-carte')?.addEventListener('click', ouvrirCarte);
  const lancer = (q) => {
    fermer();
    document.querySelector('#q').value = q;
    document.querySelector('#form-recherche').requestSubmit();
  };

  /* 4.1.5 vocal : micro dans la barre de recherche. Sur Android,
     reconnaissance native du téléphone (SpeechRecognition n'existe pas
     en WebView) ; sur Chrome, reconnaissance du navigateur. */
  document.querySelector('#btn-vocal')?.addEventListener('click', async (e) => {
    const bouton = e.currentTarget;
    bouton.classList.add('ecoute');
    const fini = () => bouton.classList.remove('ecoute');
    if (window.SearcheeVocalNative) {
      ouvrir('<p class="aide" role="status">Je vous écoute… dites ce que vous cherchez.</p>');
      try {
        const r = await window.SearcheeVocalNative(
          window.SearcheeI18n?.langue() || 'fr');
        fini();
        if (r?.texte) { lancer(r.texte); return; }
        ouvrir('<p class="aide">' + esc(r?.message
          || 'Je n’ai pas entendu. Réessayez, ou écrivez votre recherche.') + '</p>');
      } catch { fini(); ouvrir('<p class="aide">Micro indisponible. Écrivez votre recherche.</p>'); }
      return;
    }
    const Reconnaissance = window.SpeechRecognition
      || window.webkitSpeechRecognition;
    if (!Reconnaissance) {
      fini();
      ouvrir('<p class="aide">La recherche vocale n’est pas disponible '
        + 'sur cet appareil ou ce navigateur. Écrivez votre recherche, '
        + 'ou utilisez la photo.</p>');
      return;
    }
    ouvrir('<p class="aide" role="status">Je vous écoute… dites ce que vous cherchez.</p>');
    const reco = new Reconnaissance();
    const langues = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', de: 'de-DE',
      it: 'it-IT', pt: 'pt-PT', nl: 'nl-NL', pl: 'pl-PL' };
    reco.lang = langues[window.SearcheeI18n?.langue()] || 'fr-FR';
    reco.interimResults = false;
    reco.onresult = (ev) => {
      fini();
      const texte = ev.results?.[0]?.[0]?.transcript?.trim();
      if (texte) lancer(texte);
    };
    reco.onerror = () => { fini(); ouvrir('<p class="aide">Je n’ai pas entendu. '
      + 'Réessayez, ou écrivez votre recherche.</p>'); };
    reco.onend = fini;
    try { reco.start(); } catch { fini(); }
  });

  /* 4.1.5 code-barres : caméra réelle + décodeur intégré EAN-13 /
     UPC-A / EAN-8 (BarcodeDetector absent en WebView Android), saisie
     manuelle et photo en secours. Le code trouvé lance la recherche. */
  const MOTIFS_CB = {
    L: ['0001101','0011001','0010011','0111101','0100011','0110001',
        '0101111','0111011','0110111','0001011'],
    G: ['0100111','0110011','0011011','0100001','0011101','0111001',
        '0000101','0010001','0001001','0010111'],
    R: ['1110010','1100110','1101100','1000010','1011100','1001110',
        '1010000','1000100','1001000','1110100'],
  };
  const PARITE_EAN13 = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG',
    'LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
  function decoderModules(bits) {
    // bits : chaîne 0/1, 1 = barre noire. EAN-13 (95), UPC-A (95), EAN-8 (67)
    const chiffre = (motif, types) => {
      for (const ty of types) {
        const i = MOTIFS_CB[ty].indexOf(motif);
        if (i >= 0) return { d: String(i), ty };
      }
      return null;
    };
    const controle = (code) => {
      let somme = 0;
      for (let i = 0; i < code.length - 1; i++)
        somme += Number(code[i]) * ((code.length - i) % 2 === 0 ? 3 : 1);
      return (10 - (somme % 10)) % 10 === Number(code[code.length - 1]);
    };
    if (bits.length === 95 && bits.startsWith('101')
        && bits.slice(45, 50) === '01010' && bits.endsWith('101')) {
      let gauche = '', parites = '';
      for (let i = 0; i < 6; i++) {
        const c = chiffre(bits.slice(3 + i * 7, 10 + i * 7), ['L', 'G']);
        if (!c) return null;
        gauche += c.d; parites += c.ty;
      }
      let droite = '';
      for (let i = 0; i < 6; i++) {
        const c = chiffre(bits.slice(50 + i * 7, 57 + i * 7), ['R']);
        if (!c) return null;
        droite += c.d;
      }
      const premier = PARITE_EAN13.indexOf(parites);
      if (premier < 0) return null;
      const code = String(premier) + gauche + droite;
      return controle(code) ? code : null;
    }
    if (bits.length === 67 && bits.startsWith('101')
        && bits.slice(31, 36) === '01010' && bits.endsWith('101')) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        const c = chiffre(bits.slice(3 + i * 7, 10 + i * 7), ['L']);
        if (!c) return null;
        code += c.d;
      }
      for (let i = 0; i < 4; i++) {
        const c = chiffre(bits.slice(36 + i * 7, 43 + i * 7), ['R']);
        if (!c) return null;
        code += c.d;
      }
      return controle(code) ? code : null;
    }
    return null;
  }
  function decoderLigne(grise) {
    // Une ligne d'image en niveaux de gris -> code ou null.
    const n = grise.length;
    if (n < 80) return null;
    let min = 255, max = 0;
    for (const v of grise) { if (v < min) min = v; if (v > max) max = v; }
    if (max - min < 40) return null;
    const seuil = (min + max) / 2;
    const runs = [];
    let noir = grise[0] < seuil, debut = 0;
    for (let i = 1; i <= n; i++) {
      const b = i < n && grise[i] < seuil;
      if (i === n || b !== noir) {
        runs.push({ noir, debut, fin: i, long: i - debut });
        noir = b; debut = i;
      }
    }
    for (let s = 0; s < runs.length; s++) {
      if (!runs[s].noir) continue;
      for (const total of [95, 67]) {
        // Nombre de runs attendu : garde 3 + chiffres*4 + centre 5 + garde 3
        const nbRuns = total === 95 ? 59 : 43;
        if (s + nbRuns > runs.length) continue;
        const segment = runs.slice(s, s + nbRuns);
        const largeur = segment[nbRuns - 1].fin - segment[0].debut;
        const module = largeur / total;
        if (module < 1.2) continue;
        // Échantillonner le centre de chaque module
        let bits = '';
        for (let m = 0; m < total; m++) {
          const x = Math.min(n - 1,
            Math.floor(segment[0].debut + (m + 0.5) * module));
          bits += grise[x] < seuil ? '1' : '0';
        }
        const code = decoderModules(bits)
          || decoderModules([...bits].reverse().join(''));
        if (code) return code;
      }
    }
    return null;
  }
  function decoderImageCodeBarres(source, largeur, hauteur) {
    const canvas = document.createElement('canvas');
    const W = Math.min(960, largeur), H = Math.max(1,
      Math.round(hauteur * W / largeur));
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, W, H);
    let data;
    try { data = ctx.getImageData(0, 0, W, H).data; } catch { return null; }
    for (const frac of [0.5, 0.42, 0.58, 0.35, 0.65, 0.28, 0.72, 0.2, 0.8]) {
      const y = Math.min(H - 1, Math.floor(H * frac));
      const grise = new Uint8Array(W);
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        grise[x] = (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000;
      }
      const code = decoderLigne(grise);
      if (code) return code;
    }
    return null;
  }
  window.SearcheeCodeBarres = { decoderModules, decoderLigne };

  document.querySelector('#btn-codebarres')?.addEventListener('click', async () => {
    ouvrir('<h3>Scanner un code-barres</h3>'
      + '<div class="scan-cadre"><video id="video-codebarres" autoplay '
      + 'playsinline muted></video><div class="scan-viseur"></div></div>'
      + '<p class="aide" role="status" data-scan-etat>Ouverture de la caméra… '
      + 'visez le code-barres du produit.</p>'
      + '<form id="form-codebarres" class="photo-nom-ligne">'
      + '<input id="champ-codebarres" type="text" inputmode="numeric" '
      + 'placeholder="Ou écrivez le code (chiffres sous les barres)" '
      + 'aria-label="Code-barres en chiffres">'
      + '<button type="submit" class="bouton-rechercher">Chercher</button></form>'
      + '<div class="scan-actions"><label class="bouton-filtre">'
      + 'Photo du code-barres<input type="file" accept="image/*" '
      + 'capture="environment" data-scan-photo hidden></label></div>');
    const etat = contenu.querySelector('[data-scan-etat]');
    contenu.querySelector('#form-codebarres').addEventListener('submit', (e) => {
      e.preventDefault();
      const code = contenu.querySelector('#champ-codebarres').value
        .replace(/[^0-9]/g, '');
      if (code.length >= 8) lancer(code);
      else etat.textContent = 'Écrivez au moins les 8 chiffres du code.';
    });
    contenu.querySelector('[data-scan-photo]').addEventListener('change', (e) => {
      const fichier = e.target.files?.[0];
      if (!fichier) return;
      const img = new Image();
      img.onload = () => {
        const code = decoderImageCodeBarres(img, img.naturalWidth,
          img.naturalHeight);
        URL.revokeObjectURL(img.src);
        if (code) lancer(code);
        else etat.textContent = 'Code illisible sur cette photo : '
          + 'reprenez-la de plus près, bien droite, ou écrivez les chiffres.';
      };
      img.src = URL.createObjectURL(fichier);
    });
    if (!navigator.mediaDevices?.getUserMedia) {
      etat.textContent = 'Caméra indisponible ici : prenez le code en '
        + 'photo ci-dessous, ou écrivez ses chiffres.';
      return;
    }
    try {
      fluxCamera = await navigator.mediaDevices.getUserMedia(
        { video: { facingMode: { ideal: 'environment' },
            width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false });
      const video = contenu.querySelector('#video-codebarres');
      if (!video) { fluxCamera.getTracks().forEach((p) => p.stop()); return; }
      video.srcObject = fluxCamera;
      await video.play().catch(() => {});
      etat.textContent = 'Visez le code-barres, bien droit, à 10-20 cm…';
      let detecteur = null;
      if ('BarcodeDetector' in window) {
        try { detecteur = new BarcodeDetector({ formats: ['ean_13',
          'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'] }); }
        catch { try { detecteur = new BarcodeDetector(); } catch {} }
      }
      let dernierEssai = 0;
      const boucle = async () => {
        if (panneau.hidden || !fluxCamera) return;
        if (video.readyState >= 2 && video.videoWidth) {
          let code = null;
          if (detecteur) {
            try {
              const codes = await detecteur.detect(video);
              code = codes?.[0]?.rawValue || null;
            } catch { /* repli décodeur intégré */ }
          }
          if (!code) code = decoderImageCodeBarres(video,
            video.videoWidth, video.videoHeight);
          if (code) {
            etat.textContent = 'Code trouvé : ' + code;
            lancer(String(code));
            return;
          }
        }
        dernierEssai = Date.now();
        setTimeout(boucle, 280);
      };
      boucle();
    } catch {
      etat.textContent = 'Caméra refusée ou indisponible : autorisez la '
        + 'caméra pour Searchee, ou prenez le code en photo ci-dessous, '
        + 'ou écrivez ses chiffres.';
    }
  });

  document.querySelector('#btn-lien')?.addEventListener('click', () => {
    ouvrir('<form id="form-lien" class="photo-nom-ligne">'
      + '<input id="champ-lien" type="url" inputmode="url" '
      + 'placeholder="Collez le lien d’une annonce…" aria-label="Lien d’une annonce">'
      + '<button type="submit" class="bouton-rechercher">Analyser</button></form>'
      + '<p class="aide">Nous lisons l’annonce et nous vous indiquons si c’est une bonne affaire.</p>');
    document.querySelector('#form-lien').addEventListener('submit', (e) => {
      e.preventDefault();
      const url = document.querySelector('#champ-lien').value.trim();
      if (!/^https?:\/\//.test(url)) return;
      fermer();
      if (window.SearcheeAndroid && /analyser\.html/.test('analyser.html')) {
        location.href = 'analyser.html?partage=' + encodeURIComponent(url);
        return;
      }
      window.SearcheeMessage?.analyserAnnonceUI(
        { url, titre: url, prix: null, plateforme: 'Lien collé' },
        { recherche: '' });
    });
  });

  /* 4.1.7 : Carte refaite. Première ouverture : explication du
     principe avec logos/icônes. Ensuite vraie carte Maps (lien Maps
     accepté), filtres annonces / favoris / enregistrés / panier /
     vide-greniers, vide-greniers des agendas autour de la ville,
     itinéraire par élément. Aucune coordonnée inventée : les lieux
     sont des textes, Maps les place. */
  /* CARTE-PARSER-DEBUT */
  const slugVilleCarte = (ville) => String(ville || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/\b\d{5}\b/g, ' ').replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const MOIS_CARTE = { janvier: 0, fevrier: 1, mars: 2, avril: 3, mai: 4,
    juin: 5, juillet: 6, aout: 7, septembre: 8, octobre: 9,
    novembre: 10, decembre: 11 };
  const sansAccentsCarte = (s) => String(s || '').normalize('NFD')
    .replace(/[̀-ͯ]/g, '').toLowerCase();
  function dateCarte(texte) {
    const t = sansAccentsCarte(texte);
    let m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = t.match(/\b(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})\b/);
    if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    m = t.match(/\b(\d{1,2})(?:er)?\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\s+(\d{4})\b/);
    if (m) return `${m[3]}-${String(MOIS_CARTE[m[2]] + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    return '';
  }
  function texteHtmlCarte(html) {
    return String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
      .replace(/&#39;|&apos;/gi, '’').replace(/&quot;/gi, '"')
      .replace(/\s+/g, ' ').trim();
  }

  function horairesDepuisTexte(texte) {
    const t = String(texte || '');
    let m = t.match(/\b(\d{1,2})h(\d{2})?\s*(?:à|a|-|–|—)\s*(\d{1,2})h(\d{2})?\b/i);
    if (m) return `${Number(m[1])}h${m[2] || ''} – ${Number(m[3])}h${m[4] || ''}`;
    m = t.match(/\b(?:dès|a partir de|à partir de)\s*(\d{1,2})h(\d{2})?\b/i);
    if (m) return `dès ${Number(m[1])}h${m[2] || ''}`;
    m = t.match(/\b(\d{1,2}):(\d{2})\s*(?:-|–|à)\s*(\d{1,2}):(\d{2})\b/);
    if (m) return `${Number(m[1])}h${m[2]} – ${Number(m[3])}h${m[4]}`;
    return '';
  }
  function imageDepuisHtml(html, base) {
    const brut = String(html || '');
    const og = brut.match(/<meta[^>]+(?:property|name)=["']og:image["'][^>]+content=["']([^"']+)["']/i)
      || brut.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image["']/i);
    const img = og || brut.match(/<img[^>]+(?:src|data-src)=["']([^"']+)["']/i);
    if (!img) return '';
    try {
      const u = new URL(img[1].replace(/&amp;/g, '&'), base || 'https://vide-greniers.org/');
      return /^https?:$/.test(u.protocol) && !/logo|icon|sprite|blank|pixel/i.test(u.pathname)
        ? u.href : '';
    } catch { return ''; }
  }
  function parseDetailVideGrenier(html, base) {
    const texte = texteHtmlCarte(html);
    const sortie = { image: imageDepuisHtml(html, base),
      horaires: horairesDepuisTexte(texte), adresse: '', description: '',
      entree: /entrée gratuite|entree gratuite/i.test(texte) ? 'Entrée gratuite' : '',
      exposants: (texte.match(/(\d{1,4})\s*exposants/i) || [])[0] || '' };
    const scripts = String(html || '').match(
      /<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi) || [];
    for (const bloc of scripts) {
      try {
        const data = JSON.parse(bloc.replace(/<[^>]+>/g, '').trim());
        const liste = Array.isArray(data) ? data : (data['@graph'] || [data]);
        for (const ev of liste) {
          if (!ev || !/event/i.test(String(ev['@type'] || ''))) continue;
          const loc = Array.isArray(ev.location) ? ev.location[0] : ev.location;
          const adresse = typeof loc?.address === 'string' ? loc.address
            : [loc?.address?.streetAddress, loc?.address?.postalCode,
               loc?.address?.addressLocality].filter(Boolean).join(' ');
          sortie.adresse = [loc?.name, adresse].filter(Boolean).join(' — ') || sortie.adresse;
          sortie.description = texteHtmlCarte(ev.description || '').slice(0, 500)
            || sortie.description;
          const img = Array.isArray(ev.image) ? ev.image[0] : ev.image;
          if (img) sortie.image = typeof img === 'string' ? img : (img.url || sortie.image);
          const debut = String(ev.startDate || '').match(/T(\d{2}):(\d{2})/);
          const fin = String(ev.endDate || '').match(/T(\d{2}):(\d{2})/);
          if (debut) sortie.horaires = `${Number(debut[1])}h${debut[2]}`
            + (fin ? ` – ${Number(fin[1])}h${fin[2]}` : '');
        }
      } catch { /* détail lu en texte ci-dessous */ }
    }
    if (!sortie.description) {
      const m = texte.match(/Informations générales\s+(.{20,420}?)(?:Contact|Publié le|Dates de l)/i);
      if (m) sortie.description = m[1].trim().slice(0, 500);
    }
    return sortie;
  }
  /* Horaires OpenStreetMap (Mo-Sa 09:00-18:00; Su off…) : ouvert /
     fermé seulement quand c'est lisible, sinon on le dit. */
  function etatOuverture(horaires, maintenant = new Date()) {
    const brut = String(horaires || '').trim();
    if (!brut) return { ouvert: null, libelle: 'Horaires non précisés' };
    if (/^24\/7$/.test(brut)) return { ouvert: true, libelle: 'Ouvert 24 h/24' };
    const jours = { Mo: 1, Tu: 2, We: 3, Th: 4, Fr: 5, Sa: 6, Su: 0 };
    const noms = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    const jour = maintenant.getDay();
    const minutes = maintenant.getHours() * 60 + maintenant.getMinutes();
    let regleJour = '';
    for (const regle of brut.split(';').map((s) => s.trim()).filter(Boolean)) {
      const m = regle.match(/^((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:\s*[-,]\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))*)\s+(.+)$/);
      const plages = m ? m[1].split(',').map((s) => s.trim()) : [null];
      const concerne = plages.some((p) => {
        if (!p) return true;
        const [a, b] = p.split('-').map((s) => jours[s.trim()]);
        if (b == null) return a === jour;
        const suite = [];
        for (let d = a; ; d = (d + 1) % 7) { suite.push(d); if (d === b) break; }
        return suite.includes(jour);
      });
      if (!concerne) continue;
      const reste = m ? m[2] : regle;
      if (/^(off|closed)$/i.test(reste)) regleJour = 'Fermé le ' + noms[jour];
      else {
        const heures = [...reste.matchAll(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/g)];
        for (const h of heures) {
          const debut = Number(h[1]) * 60 + Number(h[2]);
          const fin = Number(h[3]) * 60 + Number(h[4]);
          const fmt = (x) => `${Math.floor(x / 60)}h${String(x % 60).padStart(2, '0')}`;
          if (minutes >= debut && minutes < fin)
            return { ouvert: true, libelle: `Ouvert · ferme à ${fmt(fin)}` };
          if (minutes < debut)
            return { ouvert: false, libelle: `Fermé · ouvre à ${fmt(debut)}` };
        }
        if (heures.length) regleJour = 'Fermé pour aujourd’hui';
      }
    }
    return regleJour ? { ouvert: false, libelle: regleJour }
      : { ouvert: null, libelle: 'Horaires : ' + brut.slice(0, 80) };
  }
  function distanceEntreKm(a, b) {
    if (!a || !b || a.latitude == null || b.latitude == null) return null;
    const rad = (d) => d * Math.PI / 180;
    const dLat = rad(b.latitude - a.latitude);
    const dLon = rad(b.longitude - a.longitude);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude))
      * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
    return Math.round(6371 * 2 * Math.asin(Math.sqrt(h)) * 10) / 10;
  }
  const CATEGORIES_MAGASINS = { second_hand: 'Seconde main', charity: 'Magasin solidaire',
    antiques: 'Antiquaire / brocante', pawnbroker: 'Dépôt-vente',
    clothes: 'Friperie', books: 'Livres d’occasion' };
  function parseMagasinsOSM(elements, centre) {
    const vus = new Set(); const sortie = [];
    for (const el of elements || []) {
      const t = el.tags || {};
      const nom = String(t.name || t.brand || t.operator || '').trim();
      if (!nom) continue;
      const lat = el.lat ?? el.center?.lat; const lon = el.lon ?? el.center?.lon;
      if (lat == null || lon == null) continue;
      const cle = sansAccentsCarte(nom) + '|' + lat.toFixed(4) + '|' + lon.toFixed(4);
      if (vus.has(cle)) continue; vus.add(cle);
      const adresse = [[t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '),
        [t['addr:postcode'], t['addr:city']].filter(Boolean).join(' ')].filter(Boolean).join(', ');
      const image = /^https?:\/\//.test(t.image || '') ? t.image : '';
      sortie.push({ type: 'magasin', id: 'osm:' + el.type + '/' + el.id,
        badge: /emmaüs|emmaus/i.test(nom) ? 'Emmaüs'
          : (CATEGORIES_MAGASINS[t.shop] || 'Seconde main'),
        source: 'OpenStreetMap', titre: nom, lieu: adresse || t['addr:city'] || '',
        adresse, date: '', horaires: t.opening_hours || '',
        telephone: t.phone || t['contact:phone'] || '', image,
        latitude: lat, longitude: lon,
        distanceKm: distanceEntreKm(centre, { latitude: lat, longitude: lon }),
        description: [t.description, t['opening_hours'] ? 'Horaires : ' + t.opening_hours : '']
          .filter(Boolean).join(' · ') });
    }
    return sortie.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));
  }
  const cleLieuCarte = (it) => it.id || sansAccentsCarte(
    `${it.type}|${it.titre}|${it.lieu}|${it.date || ''}`).replace(/[^a-z0-9|]+/g, ' ').trim();
  function parseVideGreniers(html, source, base) {
    const items = [];
    const pousser = (it) => {
      if (!it || !(it.titre || it.lieu)) return;
      items.push({ type: 'vide-grenier', source, badge: 'Vide-grenier',
        titre: String(it.titre || 'Vide-grenier').slice(0, 140),
        lieu: String(it.lieu || '').slice(0, 160),
        adresse: String(it.adresse || it.lieu || '').slice(0, 200),
        date: it.date || '', horaires: it.horaires || '',
        image: it.image || '', description: String(it.description || '').slice(0, 500),
        entree: it.entree || '', exposants: it.exposants || '',
        distanceKm: it.distanceKm ?? null, url: it.url || '' });
    };
    // 1) Données structurées Event (quand l'agenda les publie).
    const scripts = String(html || '').match(
      /<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi) || [];
    for (const bloc of scripts) {
      try {
        const brut = bloc.replace(/<[^>]+>/g, '').trim();
        const data = JSON.parse(brut);
        const liste = Array.isArray(data) ? data
          : (data['@graph'] || [data]);
        for (const ev of liste) {
          if (!ev || !/event/i.test(String(ev['@type'] || ''))) continue;
          const loc = Array.isArray(ev.location) ? ev.location[0] : ev.location;
          const adresse = typeof loc?.address === 'string' ? loc.address
            : [loc?.address?.streetAddress, loc?.address?.postalCode,
               loc?.address?.addressLocality].filter(Boolean).join(' ');
          const debut = String(ev.startDate || '').match(/T(\d{2}):(\d{2})/);
          const fin = String(ev.endDate || '').match(/T(\d{2}):(\d{2})/);
          const imgEv = Array.isArray(ev.image) ? ev.image[0] : ev.image;
          pousser({ titre: ev.name, date: dateCarte(ev.startDate || ''),
            lieu: [loc?.name, adresse].filter(Boolean).join(' — '),
            adresse: [loc?.name, adresse].filter(Boolean).join(' — '),
            horaires: debut ? `${Number(debut[1])}h${debut[2]}` + (fin ? ` – ${Number(fin[1])}h${fin[2]}` : '') : '',
            image: typeof imgEv === 'string' ? imgEv : (imgEv?.url || ''),
            description: texteHtmlCarte(ev.description || ''),
            url: ev.url || '' });
        }
      } catch { /* bloc illisible : on continue avec le texte */ }
    }
    if (items.length) return items;
    // 2) Lignes d'agenda : blocs li/article/div, sinon lignes de texte.
    const chunks = String(html || '')
      .split(/<\/(?:li|article|tr)>/i)
      .filter((c) => /vide[- ]grenier|brocante|marché aux puces|marche aux puces|braderie|vide[- ]maison|foire à tout|bourse aux (jouets|vêtements|livres)/i
        .test(texteHtmlCarte(c)));
    const lignes = chunks.length ? chunks
      : texteHtmlCarte(html).split(/(?=\b\d{1,2}[\/.]\d{1,2}[\/.]\d{4}\b)/);
    for (const chunk of lignes.slice(0, 120)) {
      const texte = texteHtmlCarte(chunk);
      if (!/vide[- ]grenier|brocante|marché aux puces|marche aux puces|braderie|vide[- ]maison|foire à tout|bourse aux (jouets|vêtements|livres)/i.test(texte)) continue;
      const href = (String(chunk).match(/href=["']([^"']+)["']/i) || [])[1] || '';
      let url = '';
      try { url = href ? new URL(href, base).href : ''; } catch {}
      const dist = texte.match(/\b(\d{1,3}(?:[.,]\d)?)\s*km\b/i);
      const lieuM = texte.match(/([A-ZÀ-Þ][\wÀ-ÿ'’-]*(?:[ -][A-ZÀ-Þ][\wÀ-ÿ'’-]*)*)\s*\((\d{2,5})\)/);
      const date = dateCarte(texte);
      let titre = texte
        .replace(/\b\d{1,2}[\/.]\d{1,2}[\/.]\d{4}\b/g, ' ')
        .replace(/\b\d{1,3}(?:[.,]\d)?\s*km\b/gi, ' ')
        .replace(/\s+/g, ' ').trim();
      if (titre.length > 110) titre = titre.slice(0, 110).trim() + '…';
      pousser({ titre: titre || 'Vide-grenier',
        lieu: lieuM ? `${lieuM[1]} (${lieuM[2]})` : '',
        date, horaires: horairesDepuisTexte(texte),
        image: imageDepuisHtml(chunk, base),
        entree: /entrée gratuite|entree gratuite/i.test(texte) ? 'Entrée gratuite' : '',
        exposants: (texte.match(/(\d{1,4})\s*exposants/i) || [])[0] || '',
        distanceKm: dist ? Number(dist[1].replace(',', '.')) : null,
        url });
    }
    return items;
  }
  function fusionnerVideGreniers(listes) {
    const vues = new Map();
    for (const it of listes.flat()) {
      if (!it) continue;
      const cle = sansAccentsCarte(
        `${it.date}|${it.lieu}|${String(it.titre).slice(0, 60)}`)
        .replace(/[^a-z0-9|]+/g, ' ').trim();
      if (!vues.has(cle)) vues.set(cle, it);
    }
    return [...vues.values()].sort((a, b) =>
      String(a.date || '9999').localeCompare(String(b.date || '9999'))
      || (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));
  }
  /* 4.5.2 : brocantes et vide-greniers référencés sur les sites
     agendas spécialisés, centrés sur la ville quand le site le
     permet. Lecture automatique tentée en parallèle ; si un site
     la refuse, son agenda reste ouvert en un touche ci-dessous.
     Aucun événement inventé : seuls ceux lus sur les sites (ou
     notés par l'utilisateur) s'affichent dans la liste. */
  function sourcesBrocantes(ville) {
    const slug = slugVilleCarte(ville);
    const dept = (String(ville || '').match(/\b(\d{2})\d{3}\b/) || [])[1] || '';
    return [
      { nom: 'Vide-greniers.org', base: 'https://vide-greniers.org/',
        url: slug ? `https://vide-greniers.org/evenements/${slug}` : 'https://vide-greniers.org/',
        desc: 'Agenda national, autour de votre ville', lecture: true },
      { nom: 'Vide-greniers.com', base: 'https://www.vide-greniers.com/',
        url: 'https://www.vide-greniers.com/', lecture: true },
      { nom: 'Brocabrac', base: 'https://brocabrac.fr/',
        url: (slug && dept) ? `https://brocabrac.fr/${dept}/${slug}/vide-grenier/`
          : dept ? `https://brocabrac.fr/${dept}/` : 'https://brocabrac.fr/',
        desc: 'Brocantes, vide-greniers et marchés aux puces par département',
        lecture: true },
      ...(dept ? [{ nom: 'Brocabrac ce week-end', base: 'https://brocabrac.fr/',
        url: `https://brocabrac.fr/${dept}/week-end/`,
        desc: 'Uniquement samedi et dimanche dans votre département', lecture: false }] : []),
      { nom: 'Sabradou', base: 'https://sabradou.com/',
        url: 'https://sabradou.com/',
        desc: 'Agenda gratuit, très complet dans les Hauts-de-France et en Belgique',
        lecture: true },
      { nom: 'Mon Comptoir', base: 'https://www.mon-comptoir.com/',
        url: 'https://www.mon-comptoir.com/agenda/brocantes',
        desc: 'Prochains brocantes et vide-greniers par région', lecture: true },
      { nom: 'Alentoor', base: 'https://www.alentoor.fr/',
        url: slug ? `https://www.alentoor.fr/${slug}/agenda/brocante-vide-grenier`
          : 'https://www.alentoor.fr/',
        desc: 'Agenda local des brocantes autour de votre ville', lecture: true },
      { nom: 'vide.maison', base: 'https://vide.maison/',
        url: 'https://vide.maison/',
        desc: 'Vide-maisons, vide-greniers et brocantes entre particuliers',
        lecture: true },
    ];
  }
  function estWeekEndCarte(dateIso, maintenant = new Date()) {
    if (!dateIso) return false;
    const d = new Date(dateIso + 'T12:00:00');
    if (isNaN(d)) return false;
    const jour = maintenant.getDay(); // 0 dimanche … 6 samedi
    const samedi = new Date(maintenant); samedi.setHours(0, 0, 0, 0);
    samedi.setDate(samedi.getDate() + (jour === 0 ? -1 : 6 - jour));
    const dimanche = new Date(samedi); dimanche.setDate(dimanche.getDate() + 1);
    dimanche.setHours(23, 59, 59, 999);
    return d >= samedi && d <= dimanche;
  }
  /* CARTE-PARSER-FIN */
  window.SearcheeCarte = { parseVideGreniers, parseDetailVideGrenier,
    parseMagasinsOSM, etatOuverture, horairesDepuisTexte, cleLieuCarte,
    fusionnerVideGreniers, estWeekEndCarte, slugVilleCarte, sourcesBrocantes };

  const ICONES_CARTE = {
    annonce: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 11 3H4v7l9.6 10.4a2 2 0 0 0 2.8 0l4.2-4.2a2 2 0 0 0 0-2.8Z"/><circle cx="8" cy="7" r="1.4"/></svg>',
    favori: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7Z"/></svg>',
    videGrenier: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    filtre: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16l-6.5 7.5V19l-3 1.5v-8Z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z"/><circle cx="12" cy="10" r="2.6"/></svg>',
  };
  /* 4.8.7 Carte refaite : deux catégories seulement — Magasins
     fixes (seconde main, dépôt-vente, Emmaüs…) et Vide-greniers du
     week-end — plus les Favoris. Tout s'affiche dans Searchee :
     aucun lien vers les sites agendas. */
  let filtreCarte = 'magasins';
  let weekEndCarte = true;
  let ficheCarte = null;
  let vueCarte = null; // {lat, lon, zoom, cle} centre/zoom de la carte à points
  let etatVgCarte = { items: [], message: '', chargement: false };
  let etatMagasinsCarte = { items: [], message: '', chargement: false };
  const favorisLieuxCarte = () => lire('searchee-carte-favoris', []) || [];
  const estFavoriLieu = (it) =>
    favorisLieuxCarte().some((f) => cleLieuCarte(f) === cleLieuCarte(it));
  const basculerFavoriLieu = (it) => {
    const liste = favorisLieuxCarte();
    const cle = cleLieuCarte(it);
    const reste = liste.filter((f) => cleLieuCarte(f) !== cle);
    const nouveau = reste.length === liste.length
      ? [{ ...it, url: '' }, ...reste].slice(0, 100) : reste;
    try { localStorage.setItem('searchee-carte-favoris', JSON.stringify(nouveau)); } catch {}
    return nouveau.length > reste.length;
  };

  const reglagesCarte = () => {
    try { return window.SearcheeI18n?.reglages() || lire('searchee-reglages', {}); }
    catch { return lire('searchee-reglages', {}); }
  };
  const sauverReglagesCarte = (patch) => {
    const r = { ...lire('searchee-reglages', {}), ...patch };
    try { localStorage.setItem('searchee-reglages', JSON.stringify(r)); } catch {}
    return r;
  };
  const lienItineraire = (destination) =>
    'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(destination);

  function itemsCarte() {
    const profil = lire('searchee-extras', {}).profil || 'principal';
    const cleVg = profil === 'principal' ? 'searchee-vide-greniers'
      : 'searchee-vide-greniers-' + profil;
    const manuels = (lire(cleVg, []) || []).map((v) => ({
      type: 'vide-grenier', badge: 'Noté par vous', source: 'Noté par vous',
      titre: v.titre || 'Vide-grenier', lieu: v.lieu || '', adresse: v.lieu || '',
      date: v.date || '', horaires: v.horaires || '', image: '', description: '',
      prix: null, url: '', distanceKm: null }));
    return {
      magasins: etatMagasinsCarte.items,
      videGreniers: fusionnerVideGreniers([manuels, etatVgCarte.items]),
      favoris: favorisLieuxCarte(),
    };
  }

  function explicationCarte(retour) {
    ouvrir(`<div class="carte-vue"><section class="carte-explication">
      <div class="carte-logo-s" aria-hidden="true">S</div>
      <h3>La Carte Searchee</h3>
      <p><strong>Deux catégories simples : les magasins et les vide-greniers.</strong>
      Tout s’affiche ici, dans Searchee : vous n’êtes jamais redirigé vers
      un site agenda. Elle prend les couleurs de votre thème (bouton
      « Thème » en bas à droite de la carte).</p>
      <div class="carte-atouts">
        <div class="carte-atout"><span class="carte-icone">${ICONES_CARTE.pin}</span>
          <span><strong>Magasins fixes autour de vous</strong>
          <span>Seconde main, dépôt-vente, Emmaüs, ressourceries, friperies
          et brocantes, avec adresse, distance et ouvert ou fermé quand
          les horaires sont connus.</span></span></div>
        <div class="carte-atout"><span class="carte-icone">${ICONES_CARTE.videGrenier}</span>
          <span><strong>Vide-greniers du week-end</strong>
          <span>Ceux organisés samedi et dimanche autour de votre ville,
          lus sur les agendas spécialisés et affichés ici : date,
          horaires, lieu. Vérifiez toujours avant de partir : un
          organisateur peut annuler.</span></span></div>
        <div class="carte-atout"><span class="carte-icone">${ICONES_CARTE.favori}</span>
          <span><strong>Vos favoris</strong>
          <span>Le cœur sur un magasin ou un vide-grenier le conserve dans
          l’onglet Favoris, pour le retrouver sans rechercher.</span></span></div>
      </div>
      <button type="button" class="bouton-rechercher" data-carte-voir>
        ${retour ? 'Retour à la carte' : 'Voir la carte'}</button>
      </section></div>`);
    contenu.querySelector('[data-carte-voir]').addEventListener('click', () => {
      try { localStorage.setItem('searchee-carte-expliquee', '1'); } catch {}
      rendreCarte();
      chargerCarte();
    });
  }

  /* 4.2.2 : carte aux couleurs du thème, activée par défaut.
     L'iframe Maps est cross-origin : on ne peut pas repeindre ses
     tuiles une à une, on applique un filtre calculé depuis
     l'accent et le fond du thème actif (teinte + clair/sombre).
     Désactivable en bas à droite pour la vue normale. */
  const carteThemeActive = () => {
    try { return localStorage.getItem('searchee-carte-theme') !== '0'; }
    catch { return true; }
  };
  function filtreCarteTheme() {
    const cs = getComputedStyle(document.documentElement);
    const lireVar = (nom, defaut) => {
      const v = (cs.getPropertyValue(nom) || '').trim();
      if (!v) return defaut;
      const m = v.match(/^#([0-9a-f]{6})$/i) || v.match(/^#([0-9a-f]{3})$/i);
      if (m) { const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
        return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
      const rgb = v.match(/\d+(?:\.\d+)?/g);
      return rgb && rgb.length >= 3 ? rgb.slice(0, 3).map(Number) : defaut;
    };
    const accent = lireVar('--accent', [232, 93, 42]);
    const fond = lireVar('--bg', [13, 11, 9]);
    const [r, g, b] = accent.map((x) => x / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let teinte = 0;
    if (d) {
      if (max === r) teinte = 60 * (((g - b) / d) % 6);
      else if (max === g) teinte = 60 * ((b - r) / d + 2);
      else teinte = 60 * ((r - g) / d + 4);
    }
    teinte = (teinte + 360) % 360;
    const lumFond = (0.2126 * fond[0] + 0.7152 * fond[1] + 0.0722 * fond[2]) / 255;
    const sombre = lumFond < 0.45;
    // sepia ramène la carte vers une base chaude (~35°), puis on
    // tourne vers la teinte de l'accent ; sombre = inversion douce.
    const rotation = Math.round((teinte - 35 + 360) % 360);
    return sombre
      ? `invert(.88) hue-rotate(${180 + rotation}deg) saturate(1.25) brightness(.92) contrast(1.02)`
      : `grayscale(.28) sepia(.5) hue-rotate(${rotation}deg) saturate(1.45) brightness(1.02) contrast(1.01)`;
  }
  /* 4.9.1 : vraie carte à points (tuiles OpenStreetMap dessinées par
     Searchee, plus d'iframe Google) : chaque magasin / vide-grenier /
     favori géolocalisé est un point, toucher un point ouvre sa fiche
     ici, dans l'appli. Aucun lien agenda. */
  const projCarte = (lat, lon, zoom) => {
    const n = 2 ** zoom, rad = lat * Math.PI / 180;
    return { x: (lon + 180) / 360 * n,
      y: (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * n };
  };
  const deprojCarte = (x, y, zoom) => {
    const n = 2 ** zoom;
    return { lon: x / n * 360 - 180,
      lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI };
  };
  window.SearcheeCarte = { ...window.SearcheeCarte, carteThemeActive,
    filtreCarteTheme, projCarte, deprojCarte };
  /* Position rapide : dernière position gardée sur l'appareil,
     affichée tout de suite, puis précision progressive en fond. */
  const dernierePositionCarte = () => {
    const p = lire('searchee-derniere-position', null);
    if (!p || !Number.isFinite(Number(p.latitude))
        || !Number.isFinite(Number(p.longitude))) return null;
    if (Date.now() - Number(p.quand || 0) > 24 * 3600 * 1000) return null;
    return { latitude: Number(p.latitude), longitude: Number(p.longitude),
      precision: Number(p.precision) || null, quand: Number(p.quand) || 0 };
  };
  const garderPositionCarte = (latitude, longitude, precision) => {
    try { localStorage.setItem('searchee-derniere-position', JSON.stringify(
      { latitude, longitude, precision: precision || null, quand: Date.now() })); } catch {}
  };
  function centreConnuCarte(r, ville) {
    if (r.latitude && r.longitude)
      return { latitude: Number(r.latitude), longitude: Number(r.longitude) };
    const cache = lire('searchee-carte-centre', null);
    if (cache?.ville === ville && cache.latitude) return cache;
    return ville ? null : dernierePositionCarte();
  }
  function cartePointsHtml(r, ville, rayon, liste) {
    /* 4.9.25 : la carte s'affiche toujours. Sans ville ni position,
       vue de la France entière + invitation, jamais un écran vide. */
    const centreReel = centreConnuCarte(r, ville);
    const centre = centreReel || { latitude: 46.6, longitude: 2.5 };
    const cleVue = ville + '|' + rayon + '|' + centre.latitude.toFixed(3);
    if (!vueCarte || vueCarte.cle !== cleVue) {
      const zoom = !centreReel ? 6 : rayon <= 5 ? 13 : rayon <= 15 ? 12 : rayon <= 40 ? 11
        : rayon <= 100 ? 10 : 9;
      vueCarte = { lat: centre.latitude, lon: centre.longitude, zoom, cle: cleVue };
    }
    const { zoom } = vueCarte;
    const c = projCarte(vueCarte.lat, vueCarte.lon, zoom);
    const gauche = c.x - 1.5, haut = c.y - 1; // vue : 3 tuiles x 2
    let tuiles = '';
    for (let ty = Math.floor(haut); ty < haut + 2; ty++)
      for (let tx = Math.floor(gauche); tx < gauche + 3; tx++) {
        const n = 2 ** zoom, x = ((tx % n) + n) % n;
        if (ty < 0 || ty >= n) continue;
        tuiles += `<img class="carte-tuile" alt="" draggable="false"
          src="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${zoom}/${ty}/${x}"
          data-tuile-secours="https://tile.openstreetmap.org/${zoom}/${x}/${ty}.png"
          style="left:${(tx - gauche) / 3 * 100}%;top:${(ty - haut) / 2 * 100}%">`;
      }
    let points = '', poses = 0;
    liste.forEach((it, i) => {
      if (it.latitude == null || it.longitude == null) return;
      const m = projCarte(Number(it.latitude), Number(it.longitude), zoom);
      const px = (m.x - gauche) / 3 * 100, py = (m.y - haut) / 2 * 100;
      if (px < -4 || px > 104 || py < -6 || py > 106) return;
      poses++;
      const genre = filtreCarte === 'favoris' ? 'favori'
        : it.type === 'magasin' ? 'magasin' : 'vide-grenier';
      points += `<button type="button" class="carte-point ${genre}"
        data-carte-point="${i}" style="left:${px}%;top:${py}%"
        title="${esc(it.titre)}" aria-label="Voir la fiche : ${esc(it.titre)}">
        <span aria-hidden="true"></span></button>`;
    });
    const moi = projCarte(centre.latitude, centre.longitude, zoom);
    const mx = (moi.x - gauche) / 3 * 100, my = (moi.y - haut) / 2 * 100;
    const pointMoi = (centreReel && mx >= 0 && mx <= 100 && my >= 0 && my <= 100)
      ? `<span class="carte-point-moi" style="left:${mx}%;top:${my}%"
          title="Vous" aria-hidden="true"></span>` : '';
    const sansPosition = liste.filter((it) =>
      it.latitude == null || it.longitude == null).length;
    return `<div class="carte-zone carte-osm" data-carte-osm>
      <div class="carte-tuiles">${tuiles}</div>${pointMoi}${points}
      <div class="carte-zoom" role="group" aria-label="Zoom de la carte">
        <button type="button" data-carte-zoom="1" aria-label="Zoomer">+</button>
        <button type="button" data-carte-zoom="-1" aria-label="Dézoomer">−</button>
      </div>
      <span class="carte-attribution">© Esri, HERE, Garmin, © OpenStreetMap contributors</span>
      <span class="carte-points-compte">${centreReel ? `${poses} point(s) sur la carte` : 'Écrivez votre ville ou touchez « Ma position »'}${
        sansPosition ? ` · ${sansPosition} sans position précise (dans la liste)` : ''}</span>
    </div>`;
  }
  /* Géocodage doux des vide-greniers/favoris sans coordonnées
     (adresse ou lieu lu sur la fiche), caché sur l'appareil. */
  async function geocoderItemsCarte(items) {
    const cache = lire('searchee-carte-geocode', {}) || {};
    let change = false, demandes = 0;
    for (const it of items) {
      if (it.latitude != null && it.longitude != null) continue;
      const q = String(it.adresse || it.lieu || '').trim();
      if (q.length < 4) continue;
      const cle = q.toLowerCase();
      if (cle in cache) {
        if (cache[cle]) { it.latitude = cache[cle][0]; it.longitude = cache[cle][1]; change = true; }
        continue;
      }
      if (demandes >= 12) break;
      demandes++;
      try {
        const rep = await fetchCarte('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=fr&q='
          + encodeURIComponent(q));
        const data = rep.ok ? await rep.json() : [];
        cache[cle] = data[0] ? [Number(data[0].lat), Number(data[0].lon)] : null;
        if (cache[cle]) { it.latitude = cache[cle][0]; it.longitude = cache[cle][1]; change = true; }
      } catch { cache[cle] = null; }
      await new Promise((res) => setTimeout(res, 1100)); // Nominatim : 1 req/s
    }
    try { localStorage.setItem('searchee-carte-geocode', JSON.stringify(cache)); } catch {}
    return change;
  }

  function rendreCarte() {
    const r = reglagesCarte();
    const ville = String(r.ville || '').trim();
    const rayon = Number(r.rayon) > 0 ? Number(r.rayon) : 30;
    const centre = (r.latitude && r.longitude)
      ? `${r.latitude},${r.longitude}` : (ville || 'France');
    const groupes = itemsCarte();
    const vgWeekEnd = groupes.videGreniers.filter((it) => estWeekEndCarte(it.date));
    const compteurs = { magasins: groupes.magasins.length,
      'vide-greniers': (weekEndCarte ? vgWeekEnd : groupes.videGreniers).length,
      favoris: groupes.favoris.length };
    let liste = filtreCarte === 'vide-greniers'
      ? (weekEndCarte ? vgWeekEnd : groupes.videGreniers)
      : (groupes[filtreCarte] || []);
    liste = liste.filter((it) => it.distanceKm == null || it.distanceKm <= rayon);
    const chip = (id, nom) => `<button type="button" class="bouton-filtre"
      data-carte-filtre="${id}" aria-pressed="${filtreCarte === id}">
      ${nom} (${compteurs[id]})</button>`;
    const dateFr = (iso) => iso
      ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR',
          { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    const coeur = (it) => `<button type="button" class="carte-favori-btn${estFavoriLieu(it) ? ' actif' : ''}"
      data-carte-favori="${esc(cleLieuCarte(it))}" aria-pressed="${estFavoriLieu(it)}"
      aria-label="${estFavoriLieu(it) ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${esc(it.titre)}"
      title="Favori">${ICONES_CARTE.favori}</button>`;
    const etatHtml = (it) => {
      if (it.type === 'magasin') {
        const e = etatOuverture(it.horaires);
        return `<span class="carte-ouvert${e.ouvert === true ? ' oui' : e.ouvert === false ? ' non' : ''}">${esc(e.libelle)}</span>`;
      }
      return it.horaires ? `<span class="carte-ouvert">${esc(it.horaires)}</span>` : '';
    };
    const visuel = (it, grand) => it.image
      ? `<img src="${esc(it.image)}" alt="" loading="lazy" data-img-optionnelle="1">`
      : `<span class="carte-item-icone${grand ? ' grand' : ''}" aria-hidden="true">${it.type === 'magasin' ? ICONES_CARTE.pin : ICONES_CARTE.videGrenier}</span>`;
    const itemHtml = (it, i) => `<article class="carte-item" data-carte-item="${i}"
      tabindex="0" role="button" aria-label="Voir la fiche : ${esc(it.titre)}">
      <span class="carte-item-visuel">${visuel(it)}</span>
      <div class="carte-item-corps">
        <div class="carte-item-titre"><span class="carte-badge">${esc(it.badge || '')}</span>${esc(it.titre)}</div>
        <div class="carte-item-meta">${esc([it.adresse || it.lieu,
          it.date ? dateFr(it.date) : '',
          it.distanceKm != null ? it.distanceKm + ' km' : '',
          it.entree || '', it.exposants || ''].filter(Boolean).join(' · ')
          || 'Lieu non précisé')}</div>
        ${etatHtml(it)}
      </div>${coeur(it)}</article>`;
    const ficheHtml = (it) => {
      const destination = (it.latitude != null && it.longitude != null)
        ? `${it.latitude},${it.longitude}` : (it.adresse || it.lieu || it.titre);
      const lignes = [
        it.date ? ['Date', dateFr(it.date) + (it.horaires ? ' · ' + it.horaires : '')] : null,
        it.type === 'magasin' && it.horaires ? ['Horaires', it.horaires] : null,
        (it.adresse || it.lieu) ? ['Adresse', it.adresse || it.lieu] : null,
        it.distanceKm != null ? ['Distance', it.distanceKm + ' km'] : null,
        it.entree ? ['Entrée', it.entree] : null,
        it.exposants ? ['Exposants', it.exposants] : null,
        it.telephone ? ['Téléphone', it.telephone] : null,
      ].filter(Boolean);
      return `<section class="carte-fiche" aria-label="Fiche : ${esc(it.titre)}">
        <button type="button" class="bouton-filtre" data-carte-retour>← Retour à la liste</button>
        <div class="carte-fiche-visuel">${visuel(it, true)}${coeur(it)}</div>
        <h3 class="carte-fiche-titre"><span class="carte-badge">${esc(it.badge || '')}</span>${esc(it.titre)}</h3>
        ${etatHtml(it)}
        <dl class="carte-fiche-lignes">${lignes.map(([k, v]) =>
          `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        ${it.description ? `<p class="carte-fiche-desc">${esc(it.description)}</p>` : ''}
        <div class="carte-fiche-actions">
          <a class="bouton-rechercher" target="_blank" rel="noopener noreferrer"
            href="${esc(lienItineraire(destination))}">Itinéraire</a>
          <a class="bouton-filtre" target="_blank" rel="noopener noreferrer"
            href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destination)}">Voir sur Google Maps</a>
          ${it.latitude != null ? `<a class="bouton-filtre" target="_blank" rel="noopener noreferrer"
            href="https://www.openstreetmap.org/?mlat=${it.latitude}&mlon=${it.longitude}#map=16/${it.latitude}/${it.longitude}">Voir sur OpenStreetMap</a>` : ''}
          ${it.telephone ? `<a class="bouton-filtre" href="tel:${esc(it.telephone.replace(/[^+\d]/g, ''))}">Appeler</a>` : ''}
        </div>
        <p class="carte-etat">Informations affichées ici, dans Searchee. Dates et
        horaires peuvent changer : vérifiez avant de partir.</p>
      </section>`;
    };
    const chargement = etatMagasinsCarte.chargement || etatVgCarte.chargement;
    const message = filtreCarte === 'magasins' ? etatMagasinsCarte.message
      : filtreCarte === 'vide-greniers' ? etatVgCarte.message : '';
    const videTexte = !ville && !(r.latitude && r.longitude)
      ? 'Indiquez votre ville, ou sélectionnez « Ma position » : les magasins et les vide-greniers autour de vous apparaîtront ici.'
      : filtreCarte === 'magasins'
        ? 'Aucun magasin seconde main, dépôt-vente ou Emmaüs référencé dans ce rayon. Élargissez le rayon ou changez de ville.'
        : filtreCarte === 'vide-greniers'
          ? (weekEndCarte
            ? 'Aucun vide-grenier lu pour ce week-end autour de vous. Touchez « Tous les prochains » pour voir les dates suivantes.'
            : 'Aucun vide-grenier lu autour de vous pour le moment.')
          : 'Vous n’avez encore aucun lieu favori : sélectionnez le cœur sur un magasin ou un vide-grenier pour le conserver ici.';
    const defilement = panneau.scrollTop;
    ouvrir(`<div class="carte-vue">
      <h3 class="carte-titre-section">Carte</h3>
      <div class="carte-cadre${carteThemeActive() ? ' carte-theme' : ''}">
        ${cartePointsHtml(r, ville, rayon, liste)}
        <div class="carte-zone-boutons">
        <button type="button" class="carte-theme-bouton" data-carte-theme
          aria-pressed="${carteThemeActive()}"
          aria-label="Carte aux couleurs de mon thème"
          title="Carte aux couleurs de mon thème">
          <span class="carte-theme-pastille" aria-hidden="true"></span>
          <span>Thème</span></button>
        </div>
        ${ville ? `<div class="carte-cadre-pied">
          <span class="carte-lieu-actuel">Autour de ${esc(ville)} · rayon ${rayon} km</span>
        </div>` : ''}
      </div>
      <form class="carte-reglages" data-carte-form>
        <label class="carte-ville">Votre ville
          <input name="ville" maxlength="60" autocomplete="address-level2"
            value="${esc(ville)}" placeholder="Ville ou code postal"></label>
        <label class="carte-rayon">Rayon (km)
          <input name="rayon" type="number" min="1" max="200" inputmode="numeric"
            value="${rayon}"></label>
        <button type="submit" class="bouton-rechercher">Centrer</button>
        <button type="button" class="bouton-filtre" data-carte-position>Ma position</button>
      </form>
      <div class="carte-filtres" role="group" aria-label="Catégories de la carte">
        ${chip('magasins', 'Magasins')}${chip('vide-greniers', 'Vide-greniers')}${chip('favoris', 'Favoris')}
        ${filtreCarte === 'vide-greniers' ? `<button type="button" class="bouton-filtre"
          data-carte-weekend aria-pressed="${weekEndCarte}">${weekEndCarte ? 'Ce week-end' : 'Tous les prochains'}</button>` : ''}
      </div>
      ${ficheCarte ? ficheHtml(ficheCarte) : `
      ${chargement ? '<p class="carte-etat" role="status">Je cherche autour de vous…</p>' : ''}
      ${message ? `<p class="carte-etat" role="status">${esc(message)}</p>` : ''}
      <div class="carte-liste">${liste.length ? liste.slice(0, 80).map(itemHtml).join('')
        : `<p class="carte-etat">${esc(videTexte)}</p>`}</div>`}
    </div>`);
    panneau.scrollTop = defilement;
    const cadreCarte = contenu.querySelector('.carte-cadre');
    const appliquerFiltreCarte = () => {
      const tuiles = cadreCarte?.querySelector('.carte-tuiles');
      if (tuiles) tuiles.style.filter = carteThemeActive() ? filtreCarteTheme() : '';
    };
    appliquerFiltreCarte();
    contenu.querySelector('[data-carte-theme]')?.addEventListener('click', (e) => {
      const actif = !carteThemeActive();
      try { localStorage.setItem('searchee-carte-theme', actif ? '1' : '0'); } catch {}
      cadreCarte?.classList.toggle('carte-theme', actif);
      e.currentTarget.setAttribute('aria-pressed', String(actif));
      appliquerFiltreCarte();
    });
    contenu.querySelectorAll('[data-carte-filtre]').forEach((b) =>
      b.addEventListener('click', () => {
        filtreCarte = b.dataset.carteFiltre; ficheCarte = null; rendreCarte();
      }));
    contenu.querySelector('[data-carte-weekend]')?.addEventListener('click', () => {
      weekEndCarte = !weekEndCarte; rendreCarte();
    });
    contenu.querySelectorAll('[data-carte-item]').forEach((el) => {
      const ouvrirFiche = () => { ficheCarte = liste[Number(el.dataset.carteItem)]; rendreCarte(); };
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-carte-favori]')) return;
        ouvrirFiche();
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrirFiche(); }
      });
    });
    contenu.querySelectorAll('[data-carte-point]').forEach((b) =>
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        ficheCarte = liste[Number(b.dataset.cartePoint)];
        rendreCarte();
        contenu.querySelector('.carte-fiche')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }));
    contenu.querySelectorAll('[data-carte-zoom]').forEach((b) =>
      b.addEventListener('click', () => {
        if (!vueCarte) return;
        vueCarte.zoom = Math.max(8, Math.min(16,
          vueCarte.zoom + Number(b.dataset.carteZoom)));
        rendreCarte();
      }));
    const zoneOsm = contenu.querySelector('[data-carte-osm]');
    if (zoneOsm && vueCarte) {
      let depart = null;
      zoneOsm.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button')) return;
        depart = { x: e.clientX, y: e.clientY };
      });
      zoneOsm.addEventListener('pointerup', (e) => {
        if (!depart) return;
        const rect = zoneOsm.getBoundingClientRect();
        const dx = (e.clientX - depart.x) / rect.width * 3;
        const dy = (e.clientY - depart.y) / rect.height * 2;
        depart = null;
        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return;
        const c = projCarte(vueCarte.lat, vueCarte.lon, vueCarte.zoom);
        const nouveau = deprojCarte(c.x - dx, c.y - dy, vueCarte.zoom);
        vueCarte.lat = nouveau.lat; vueCarte.lon = nouveau.lon;
        rendreCarte();
      });
    }
    contenu.querySelectorAll('[data-carte-favori]').forEach((b) =>
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const it = ficheCarte && cleLieuCarte(ficheCarte) === b.dataset.carteFavori
          ? ficheCarte : liste.find((x) => cleLieuCarte(x) === b.dataset.carteFavori);
        if (it) { basculerFavoriLieu(it); rendreCarte(); }
      }));
    contenu.querySelector('[data-carte-retour]')?.addEventListener('click', () => {
      ficheCarte = null; rendreCarte();
    });
    contenu.querySelector('[data-carte-form]').addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(e.target);
      sauverReglagesCarte({ ville: String(data.get('ville') || '').trim().slice(0, 60),
        rayon: String(Math.max(1, Math.min(200, Number(data.get('rayon')) || 30))),
        latitude: null, longitude: null });
      try { localStorage.removeItem('searchee-carte-vg-cache');
        localStorage.removeItem('searchee-carte-magasins-cache'); } catch {}
      etatVgCarte = { items: [], message: '', chargement: false };
      etatMagasinsCarte = { items: [], message: '', chargement: false };
      ficheCarte = null;
      rendreCarte(); chargerCarte();
    });
    contenu.querySelector('[data-carte-position]').addEventListener('click', (e) => {
      // Position actuelle : autorisation demandée seulement ici, au
      // touche explicite, jamais à l'ouverture de la Carte.
      // 1) dernière position en cache : carte tout de suite.
      // 2) basse précision rapide (2,5 s max, cache système 10 min).
      // 3) haute précision seulement si besoin (5 s max), en fond.
      // Délai total borné : jamais d'attente de 8 s sans rien voir.
      const boutonPosition = e.currentTarget;
      boutonPosition.disabled = true;
      boutonPosition.textContent = 'Position…';
      let cleChargee = '', meilleurePrecision = Infinity, appliquee = false;
      const appliquer = (latitude, longitude, precision) => {
        garderPositionCarte(latitude, longitude, precision);
        sauverReglagesCarte({ latitude, longitude });
        appliquee = true;
        if (precision) meilleurePrecision = Math.min(meilleurePrecision, precision);
        const cle = latitude.toFixed(3) + '|' + longitude.toFixed(3);
        rendreCarte();
        if (cle !== cleChargee) {
          cleChargee = cle;
          try { localStorage.removeItem('searchee-carte-magasins-cache'); } catch {}
          chargerCarte();
        }
      };
      const cache = dernierePositionCarte();
      if (cache) appliquer(cache.latitude, cache.longitude, cache.precision);
      if (!navigator.geolocation) {
        if (!appliquee) {
          etatMagasinsCarte.message = 'Position indisponible sur cet appareil : écrivez votre ville.';
          rendreCarte();
        }
        return;
      }
      let fini = false;
      const garde = setTimeout(() => { fini = true; }, 8000);
      const terminer = () => { fini = true; clearTimeout(garde); };
      const echec = () => {
        terminer();
        if (appliquee) return; // cache déjà affiché : on le garde, sans blabla
        etatMagasinsCarte.message = 'Position non autorisée ou indisponible : écrivez votre ville, la carte fonctionnera de la même manière. Vous pourrez autoriser la position plus tard dans les réglages du téléphone.';
        rendreCarte();
      };
      const precise = () => {
        if (fini || meilleurePrecision <= 80) { terminer(); return; }
        navigator.geolocation.getCurrentPosition((pos) => {
          if (fini) return;
          appliquer(pos.coords.latitude, pos.coords.longitude,
            pos.coords.accuracy);
          terminer();
        }, echec, { timeout: 5000, maximumAge: 0, enableHighAccuracy: true });
      };
      navigator.geolocation.getCurrentPosition((pos) => {
        if (fini) return;
        appliquer(pos.coords.latitude, pos.coords.longitude,
          pos.coords.accuracy);
        precise();
      }, (err) => {
        if (err?.code === 1) echec(); // refus : ne pas redemander
        else precise();
      }, { timeout: 2500, maximumAge: 600000, enableHighAccuracy: false });
    });
  }

  const fetchCarte = async (url, options = {}, delai = 10000) => {
    const ctrl = new AbortController();
    const minuteur = setTimeout(() => ctrl.abort(), delai);
    try {
      return await fetch(url, { credentials: 'omit', ...options, signal: ctrl.signal });
    } finally { clearTimeout(minuteur); }
  };
  const repeindreCarte = () => {
    if (!panneau.hidden && contenu.querySelector('.carte-vue') && !ficheCarte) rendreCarte();
  };

  /* Centre de recherche : position touchée par l'utilisateur, sinon
     ville géocodée (OpenStreetMap/Nominatim, mis en cache). */
  async function centreCarte() {
    const r = reglagesCarte();
    if (r.latitude && r.longitude)
      return { latitude: Number(r.latitude), longitude: Number(r.longitude) };
    const ville = String(r.ville || '').trim();
    if (!ville) return dernierePositionCarte();
    const cache = lire('searchee-carte-centre', null);
    if (cache?.ville === ville && cache.latitude) return cache;
    try {
      const rep = await fetchCarte('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=fr&q='
        + encodeURIComponent(ville));
      const data = rep.ok ? await rep.json() : [];
      if (data[0]) {
        const centre = { ville, latitude: Number(data[0].lat),
          longitude: Number(data[0].lon) };
        try { localStorage.setItem('searchee-carte-centre', JSON.stringify(centre)); } catch {}
        return centre;
      }
    } catch { /* ville introuvable : message honnête ci-dessous */ }
    return null;
  }

  /* Magasins fixes réels via OpenStreetMap (Overpass) : seconde
     main, dépôt-vente, Emmaüs, ressourceries, friperies, brocantes.
     Aucun magasin inventé, horaires seulement si référencés. */
  async function chargerMagasins() {
    const rayon = Number(reglagesCarte().rayon) > 0 ? Number(reglagesCarte().rayon) : 30;
    const centre = await centreCarte();
    if (!centre) {
      etatMagasinsCarte = { items: [], chargement: false, message: '' };
      repeindreCarte(); return;
    }
    const cle = '4.8.7|' + centre.latitude.toFixed(3) + '|' + centre.longitude.toFixed(3) + '|' + rayon;
    const cache = lire('searchee-carte-magasins-cache', null);
    if (cache?.cle === cle && Date.now() - cache.quand < 6 * 3600 * 1000) {
      etatMagasinsCarte = { items: cache.items || [], message: '', chargement: false };
      repeindreCarte(); return;
    }
    etatMagasinsCarte = { ...etatMagasinsCarte, chargement: true, message: '' };
    repeindreCarte();
    const metres = Math.round(rayon * 1000);
    const autour = `(around:${metres},${centre.latitude},${centre.longitude})`;
    const requete = `[out:json][timeout:25];(`
      + `nwr["shop"~"^(second_hand|charity|antiques|pawnbroker)$"]${autour};`
      + `nwr["name"~"Emmaüs|Emmaus|ressourcerie|dépôt-vente|depot-vente|seconde main|brocante|friperie|Easy Cash|Cash Converters|Au Vide Grenier",i]${autour};`
      + `);out center tags 160;`;
    try {
      const rep = await fetchCarte('https://overpass-api.de/api/interpreter',
        { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(requete) }, 30000);
      if (!rep.ok) throw new Error('overpass ' + rep.status);
      const data = await rep.json();
      const items = parseMagasinsOSM(data.elements || [], centre)
        .filter((it) => it.distanceKm == null || it.distanceKm <= rayon).slice(0, 120);
      etatMagasinsCarte = { items, chargement: false,
        message: items.length
          ? `${items.length} magasin(s) seconde main, dépôt-vente, Emmaüs et brocantes dans ${rayon} km.`
          : '' };
      try { localStorage.setItem('searchee-carte-magasins-cache',
        JSON.stringify({ cle, quand: Date.now(), items })); } catch {}
    } catch {
      etatMagasinsCarte = { items: etatMagasinsCarte.items, chargement: false,
        message: 'Magasins momentanément illisibles (réseau). Réessayez dans un instant.' };
    }
    repeindreCarte();
  }

  async function chargerVideGreniers() {
    const r = reglagesCarte();
    const ville = String(r.ville || '').trim();
    if (!ville && !(r.latitude && r.longitude)) {
      etatVgCarte = { items: [], chargement: false, message: '' };
      repeindreCarte(); return;
    }
    const rayon = Number(r.rayon) > 0 ? Number(r.rayon) : 30;
    const cle = '4.8.7|' + slugVilleCarte(ville) + '|' + rayon;
    const cache = lire('searchee-carte-vg-cache', null);
    if (cache?.cle === cle && Date.now() - cache.quand < 6 * 3600 * 1000) {
      etatVgCarte = { items: cache.items || [], message: '', chargement: false };
      repeindreCarte(); return;
    }
    etatVgCarte = { ...etatVgCarte, chargement: true, message: '' };
    repeindreCarte();
    const sources = sourcesBrocantes(ville).filter((s) => s.lecture);
    const resultats = await Promise.all(sources.map(async (source) => {
      try {
        const reponse = await fetchCarte(source.url, {}, 8000);
        if (!reponse.ok) return { source, items: [], souci: true };
        const html = await reponse.text();
        return { source, items: parseVideGreniers(html, source.nom, source.base),
          souci: false };
      } catch { return { source, items: [], souci: true }; }
    }));
    const trouves = resultats.flatMap((x) => x.items);
    const aujourdhui = new Date(); aujourdhui.setHours(0, 0, 0, 0);
    let items = fusionnerVideGreniers([trouves])
      .filter((it) => it.distanceKm == null || it.distanceKm <= rayon)
      .filter((it) => !it.date
        || new Date(it.date + 'T23:59:59') >= aujourdhui)
      .slice(0, 80);
    /* Détails lus sur les fiches agendas (image, horaires, adresse,
       entrée, exposants) puis affichés ici : aucun lien agenda. */
    const aDetailler = items.filter((it) => it.url
      && (!it.image || !it.horaires || !it.adresse)).slice(0, 14);
    await Promise.all(aDetailler.map(async (it) => {
      try {
        const rep = await fetchCarte(it.url, {}, 8000);
        if (!rep.ok) return;
        const detail = parseDetailVideGrenier(await rep.text(), it.url);
        for (const champ of ['image', 'horaires', 'adresse', 'description',
          'entree', 'exposants'])
          if (!it[champ] && detail[champ]) it[champ] = detail[champ];
        if (detail.adresse && detail.adresse.length > (it.lieu || '').length)
          it.lieu = detail.adresse;
      } catch { /* fiche illisible : l'info de liste reste affichée */ }
    }));
    await geocoderItemsCarte(items); // points sur la carte
    items = items.map(({ url, ...reste }) => reste); // jamais de lien agenda gardé
    const weekEnd = items.filter((it) => estWeekEndCarte(it.date)).length;
    etatVgCarte = { items, chargement: false,
      message: items.length
        ? `${weekEnd} vide-grenier(s) ce week-end, ${items.length} au total autour de ${ville || 'votre position'} (${rayon} km) : informations affichées ici.`
        : '' };
    try { localStorage.setItem('searchee-carte-vg-cache',
      JSON.stringify({ cle, quand: Date.now(), items })); } catch {}
    repeindreCarte();
  }

  function chargerCarte() {
    chargerMagasins();
    chargerVideGreniers();
    const favs = favorisLieuxCarte();
    if (favs.some((f) => f.latitude == null))
      geocoderItemsCarte(favs).then((change) => {
        if (!change) return;
        try { localStorage.setItem('searchee-carte-favoris', JSON.stringify(favs)); } catch {}
        repeindreCarte();
      });
  }

  // Hors-ligne : favoris, enregistrés, panier et historique vivent sur
  // l'appareil, donc consultables sans connexion. On le dit simplement.
  const etatConnexion = () => {
    if (navigator.onLine) return;
    ouvrir('<p class="aide">Pas de connexion. Vos favoris, enregistrés, '
      + 'panier et historique restent consultables sur cet appareil. '
      + 'La recherche reprendra dès le retour du réseau.</p>');
  };
  window.addEventListener('offline', etatConnexion);
})();
