'use strict';
/* Searchee — service worker.
   Clic sur l'icône = petit panneau (popup.html) d'abord, comme Adblock.
   Le plein onglet s'ouvre depuis le panneau.

   Leboncoin (1.0.0) : le fetch depuis l'extension est bloqué par DataDome
   même dans le navigateur de ItZzz (« Leboncoin bloqué pour le moment »
   sur les annonces du jour, 28/12/2026). On change de méthode : visite
   réelle de la page de recherche publique dans un onglet Chrome en
   arrière-plan (inactif), lecture de __NEXT_DATA__ / des cartes du DOM
   via scripting, puis fermeture de l'onglet. C'est la même visite que si
   ItZzz ouvrait la page lui-même : aucun contournement agressif, aucun
   captcha résolu, aucune insistance. Si Leboncoin affiche une
   vérification (captcha/DataDome), on le signale honnêtement et on ferme.
   File d'attente ici, dans le service worker : un seul onglet Leboncoin
   à la fois pour toute l'extension (recherche, annonces du jour,
   analyser la page), jamais d'onglets qui s'accumulent. */

// --- Extraction dans la page Leboncoin (fonction sérialisée par Chrome :
// elle doit être autonome, sans référence à l'extérieur) ---
function extraireLeboncoin() {
  const texte = (document.body?.innerText || '').slice(0, 20000);
  const iframes = [...document.querySelectorAll('iframe')]
    .map(f => f.src || '').join(' ');
  const bloque = /captcha|datadome|vérification de sécurité|are you a robot|accès temporairement restreint/i
    .test(texte + ' ' + iframes + ' ' + document.title);
  const brutes = [], vus = new Set();
  // Statut d'achat quand Leboncoin le donne : champ statut/transaction
  // dans __NEXT_DATA__, attributs, ou badge visible sur la carte
  // (« Un achat est en cours sur cet article », « Réservé », « Vendu »).
  const statutDepuisTexteLbc = (texte, badgeSeulement) => {
    const t = String(texte || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/\s+/g, ' ').trim();
    if (!t) return null;
    if (/(achat|transaction|paiement|commande) (est )?en cours/.test(t)) return 'achat_en_cours';
    if (badgeSeulement) {
      if (/^(article )?(reserve|reserved)\b/.test(t)) return 'reserve';
      if (/^(article )?(vendu|sold)\b/.test(t)) return 'vendu';
    } else {
      if (/\b(reserve|reserved)\b/.test(t)) return 'reserve';
      if (/\b(vendu|sold)\b/.test(t)) return 'vendu';
    }
    return null;
  };
  const statutDepuisNoeud = (noeud, profondeur = 0) => {
    if (!noeud || typeof noeud !== 'object' || profondeur > 2) return null;
    for (const [cle, valeur] of Object.entries(noeud)) {
      const k = cle.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z]/g, '');
      if (valeur === true) {
        if (/^(reserved|isreserved)$/.test(k)) return 'reserve';
        if (/^(sold|issold)$/.test(k)) return 'vendu';
        if (/^(pending|purchaseinprogress|transactioninprogress)$/.test(k)) return 'achat_en_cours';
      }
      if (typeof valeur === 'string'
          && /(status|state|availability|transaction|payment|reserved|sold|pending|purchase)/.test(k)) {
        const st = statutDepuisTexteLbc(valeur.replace(/[_-]+/g, ' '), false);
        if (st) return st;
        if (/inprogress|pending/.test(valeur.toLowerCase().replace(/[^a-z]/g, '')))
          return 'achat_en_cours';
      }
      if (valeur && typeof valeur === 'object'
          && /(status|state|transaction|payment|availability)/.test(k)) {
        const st = statutDepuisNoeud(valeur, profondeur + 1);
        if (st) return st;
      }
    }
    if (Array.isArray(noeud.attributes)) {
      for (const at of noeud.attributes) {
        if (!/(statut|status|etat|vente|transaction)/.test(String(at?.key || '').toLowerCase())) continue;
        const st = statutDepuisTexteLbc(at?.value_label || at?.value || '', false);
        if (st) return st;
      }
    }
    return null;
  };
  const ajouter = (a) => {
    if (!a || !a.titre || !a.url || vus.has(a.url) || brutes.length >= 40) return;
    vus.add(a.url); brutes.push(a);
  };
  // 1) __NEXT_DATA__ : les données de la page, parsées sur place pour ne
  // renvoyer que le minimum (le JSON complet pèse plusieurs Mo).
  try {
    const el = document.getElementById('__NEXT_DATA__');
    const data = el ? JSON.parse(el.textContent) : null;
    const visiter = (noeud, profondeur) => {
      if (!noeud || typeof noeud !== 'object' || profondeur > 14 || brutes.length >= 40) return;
      if (Array.isArray(noeud)) { noeud.forEach(x => visiter(x, profondeur + 1)); return; }
      const titre = noeud.subject || noeud.title;
      const id = noeud.list_id || noeud.id;
      const prixBrut = Array.isArray(noeud.price) ? noeud.price[0]
        : noeud.price ?? (noeud.price_cents != null ? noeud.price_cents / 100 : null);
      if (titre && id && (prixBrut != null || noeud.url)) {
        const url = noeud.url && String(noeud.url).startsWith('http')
          ? String(noeud.url).split('?')[0]
          : `https://www.leboncoin.fr/ad/${noeud.category_id || 'annonce'}/${id}`;
        const img = noeud.images || {};
        ajouter({
          titre: String(titre), prix: Number(prixBrut) || null, url,
          photo: img.urls_large?.[0] || img.urls?.[0] || img.thumb_url
            || noeud.images_url?.[0] || noeud.image_url || null,
          lieu: noeud.location?.city || noeud.location?.department_name || null,
          publieLe: noeud.first_publication_date || noeud.index_date || null,
          livraison: noeud.has_shipping === true || noeud.shippable === true ? true : null,
          statutAchat: statutDepuisNoeud(noeud),
        });
      }
      for (const v of Object.values(noeud)) visiter(v, profondeur + 1);
    };
    if (data) visiter(data.props?.pageProps ?? data, 0);
  } catch { /* JSON illisible : repli cartes DOM ci-dessous */ }
  // 2) Cartes du DOM (repli, ou si le JSON ne donne rien).
  if (!brutes.length) {
    for (const a of document.querySelectorAll('a[href*="/ad/"]')) {
      const href = (a.getAttribute('href') || '').split('?')[0];
      const m = href.match(/\/ad\/[^/]+\/\d+/);
      if (!m) continue;
      const url = 'https://www.leboncoin.fr' + m[0];
      const img = a.querySelector('img');
      const titre = (a.getAttribute('aria-label') || img?.alt
        || a.querySelector('p')?.textContent || '').trim();
      if (!titre || titre.length < 4) continue;
      const prixM = (a.innerText || '').match(/([\d\s\u202f]+(?:[.,]\d{2})?)\s*€/);
      const prix = prixM
        ? parseFloat(prixM[1].replace(/[\s\u202f]/g, '').replace(',', '.')) || null
        : null;
      const lignes = (a.innerText || '').split('\n');
      ajouter({ titre, prix, url, photo: img?.src || null,
        lieu: null, publieLe: null, livraison: null,
        statutAchat: statutDepuisTexteLbc(a.innerText || '', false)
          && /(achat|transaction|paiement) en cours/i.test(a.innerText || '')
          ? 'achat_en_cours'
          : lignes.map(l => statutDepuisTexteLbc(l, true)).find(Boolean) || null });
      if (brutes.length >= 40) break;
    }
  }
  return { bloque, annonces: brutes, titrePage: document.title || '' };
}

const attendre = (ms) => new Promise(r => setTimeout(r, ms));

/* 4.0.1 : sans clé valide entrée dans l'extension, tout est bloqué,
   y compris les visites en arrière-plan et la surveillance. L'état
   (jamais la clé elle-même) est synchronisé par plus.js. */
async function extensionDebloquee() {
  try {
    const stocke = await chrome.storage.local.get('searchee-extension-cle');
    const e = stocke['searchee-extension-cle'];
    return !!e && (!e.fin || Date.now() < e.fin);
  } catch { return false; }
}
const NOTE_CLE = 'Extension bloquée : ouvrez Searchee et saisissez votre clé personnelle.';

// Une visite Leboncoin : onglet inactif, attente du chargement, lecture,
// fermeture systématique (succès, blocage, timeout, onglet fermé par
// ItZzz : le finally ferme, remove sur onglet déjà fermé est ignoré).
async function visiterLeboncoin(q, delaiMs) {
  const url = `https://www.leboncoin.fr/recherche?text=${encodeURIComponent(q)}&sort=time&order=desc`;
  const limite = Date.now() + delaiMs;
  let onglet = null;
  try {
    onglet = await chrome.tabs.create({ url, active: false });
    // Attendre la fin du chargement (ou le timeout global).
    await new Promise((resolve) => {
      const reste = Math.max(0, limite - Date.now());
      const minuteur = setTimeout(() => { nettoyer(); resolve(); }, reste);
      const ecoute = (tabId, info) => {
        if (tabId === onglet.id && info.status === 'complete') { nettoyer(); resolve(); }
      };
      const ferme = (tabId) => { if (tabId === onglet.id) { nettoyer(); resolve(); } };
      const nettoyer = () => {
        clearTimeout(minuteur);
        chrome.tabs.onUpdated.removeListener(ecoute);
        chrome.tabs.onRemoved.removeListener(ferme);
      };
      chrome.tabs.onUpdated.addListener(ecoute);
      chrome.tabs.onRemoved.addListener(ferme);
      // Déjà chargé avant l'écoute ?
      chrome.tabs.get(onglet.id).then(t => {
        if (t?.status === 'complete') { nettoyer(); resolve(); }
      }).catch(() => { nettoyer(); resolve(); });
    });
    // Lecture : la page peut finir de se remplir après « complete »
    // (hydratation React). Quelques essais espacés, dans le délai global,
    // on s'arrête dès qu'on a des annonces ou un blocage clair.
    let dernier = null, essaisVides = 0;
    while (Date.now() < limite) {
      try {
        const [{ result }] = await chrome.scripting.executeScript({
          target: { tabId: onglet.id }, func: extraireLeboncoin,
        });
        dernier = result || null;
      } catch (e) {
        // Onglet fermé (par ItZzz) ou page non injectable.
        return { statut: 'erreur', code: null, annonces: [],
          note: 'Onglet Leboncoin fermé ou illisible.' };
      }
      if (dernier?.annonces?.length)
        return { statut: 'ok', code: 200, annonces: dernier.annonces };
      if (dernier?.bloque)
        return { statut: 'bloque', code: null, annonces: [],
          note: 'Leboncoin demande une vérification (captcha) : accès bloqué temporairement, sans nouvelle tentative automatique. Ouvrez leboncoin.fr une fois vous-même, puis réessayez.' };
      if (++essaisVides >= 3) break; // page chargée, vraiment rien
      await attendre(Math.min(700, Math.max(0, limite - Date.now())));
    }
    if (dernier) return { statut: 'vide', code: 200, annonces: [] };
    return { statut: 'lent', code: null, annonces: [],
      note: 'Leboncoin répond trop lentement pour le moment.' };
  } catch (e) {
    return { statut: 'erreur', code: null, annonces: [],
      note: String(e?.message || e).slice(0, 120) };
  } finally {
    if (onglet?.id != null) await chrome.tabs.remove(onglet.id).catch(() => {});
  }
}

// File d'attente : un seul onglet Leboncoin à la fois, dans l'ordre.
let fileLeboncoin = Promise.resolve();
function leboncoinEnFile(q, delaiMs) {
  const tache = fileLeboncoin.then(() => visiterLeboncoin(q, delaiMs));
  // La file continue même si une visite échoue.
  fileLeboncoin = tache.then(() => {}, () => {});
  return tache;
}

chrome.runtime.onMessage.addListener((msg, _sender, repondre) => {
  if (msg?.type !== 'searchee-leboncoin') return false;
  const q = String(msg.q || '').trim().slice(0, 80);
  const delaiMs = Math.min(15000, Math.max(3000, Number(msg.delaiMs) || 8000));
  if (!q) { repondre({ statut: 'vide', annonces: [] }); return false; }
  extensionDebloquee().then((ok) => {
    if (!ok) { repondre({ statut: 'bloque', code: null, annonces: [], note: NOTE_CLE }); return; }
    leboncoinEnFile(q, delaiMs)
      .then(repondre)
      .catch(e => repondre({ statut: 'erreur', annonces: [],
        note: String(e?.message || e).slice(0, 120) }));
  });
  return true; // réponse asynchrone
});

// --- Visite réelle mode Neuf (1.4.0) : marchands/comparateurs qui bloquent
// la lecture directe (Amazon, Fnac, Darty, Idealo…). Même principe que
// Leboncoin : onglet arrière-plan inactif, extraction des cartes produit
// rendues (titre, prix €, lien, photo), fermeture systématique, captcha =
// bloqué honnête. Max 3 onglets à la fois, jamais d'accumulation.
function extraireCartesNeuf() {
  const texte = (document.body?.innerText || '').slice(0, 30000);
  const iframes = [...document.querySelectorAll('iframe')].map(f => f.src || '').join(' ');
  const bloque = /captcha|datadome|vérification de sécurité|are you a robot|accès temporairement restreint|verify you are human|pardon our interruption/i
    .test(texte + ' ' + iframes + ' ' + document.title);
  const brutes = [], vus = new Set();
  const prixDe = (s) => {
    const txt = String(s || '').replace(/[\u202f\u00a0]/g, ' ');
    const symbole = '(?:€|£|\\$|zł|kr|CHF|EUR|GBP|USD|PLN|SEK|DKK|NOK|CZK|HUF|RON|BGN|ISK)';
    const nombre = '(?:\\d{1,3},\\d{5}|\\d{1,3}(?:[ .\'’]\\d{3})+(?:[,.]\\d{1,2})?|\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:[,.]\\d{1,2})?)';
    const re = new RegExp('(' + symbole + ')\\s*(' + nombre + ')|(' + nombre + ')\\s*(' + symbole + ')', 'gi');
    const nombreVersValeur = (brut, sym) => {
      let t = String(brut).trim();
      const colle = t.match(/^(\d{1,3})\s(\d{3})(\d{2})$/);
      if (colle) t = colle[1] + colle[2] + '.' + colle[3];
      else {
        t = t.replace(/[\s'’]/g, '');
        const v = (t.match(/,/g) || []).length, pt = (t.match(/\./g) || []).length;
        if (v && pt) {
          const dec = t.lastIndexOf(',') > t.lastIndexOf('.') ? ',' : '.';
          t = t.split(dec === ',' ? '.' : ',').join('').replace(dec, '.');
        } else if (v > 1) {
          const g = t.split(',');
          t = g[g.length - 1].length === 2 ? g.slice(0, -1).join('') + '.' + g[g.length - 1] : g.join('');
        } else if (pt > 1) {
          const g = t.split('.');
          t = g[g.length - 1].length === 2 ? g.slice(0, -1).join('') + '.' + g[g.length - 1] : g.join('');
        } else if (v === 1) {
          const [ent, frac] = t.split(',');
          if (frac.length === 5 && ent.length <= 3) t = ent + frac.slice(0, 3) + '.' + frac.slice(3);
          else if (frac.length === 3 && ent.length <= 3 && /^(£|\$|kr|zł)$/i.test(sym)) t = ent + frac;
          else t = ent + '.' + frac;
        } else if (pt === 1) {
          const [ent, frac] = t.split('.');
          if (frac.length === 3 && ent.length <= 3) t = ent + frac;
        }
      }
      const n = parseFloat(t);
      return Number.isFinite(n) && n > 1 ? n : null;
    };
    for (const m of txt.matchAll(re)) {
      const sym = m[1] || m[4], brut = m[2] || m[3];
      const contexte = (txt.slice(Math.max(0, m.index - 45), m.index)
        .split(/[·|\n;]/).pop() + ' ' + m[0] + ' '
        + txt.slice(m.index + m[0].length, m.index + m[0].length + 35)
          .split(/[·|\n;]/)[0]).toLowerCase();
      // Livraison/mensualité/prix au kilo : jamais le prix du produit.
      if (/(livraison|frais de port|shipping|delivery|\/\s*mois|par mois|mensual|monthly|acompte|par unité|\/\s*(kg|g|l|ml)|au kilo|prix au)/.test(contexte)) continue;
      const n = nombreVersValeur(brut, sym);
      if (n) return n;
    }
    return null;
  };
  for (const a of document.querySelectorAll('a[href]')) {
    if (brutes.length >= 40) break;
    const href = a.href || '';
    if (!href.startsWith('http') || vus.has(href)) continue;
    if (/\/(panier|cart|compte|account|login|connexion|aide|help|contact|blog|avis|review|wishlist|favoris)/i.test(href)) continue;
    const carte = a.closest('li, article, [class*="card"], [class*="product"], [class*="item"], [data-testid], [data-component-type]') || a;
    const texteCarte = (carte.innerText || '').slice(0, 1200);
    let prix = prixDe(carte.querySelector?.('.a-price .a-offscreen')?.innerText || '');
    if (!prix) {
      const entier = carte.querySelector?.('.a-price-whole')?.innerText;
      const centimes = carte.querySelector?.('.a-price-fraction')?.innerText;
      if (entier) {
        const basePrix = prixDe('kr ' + entier.trim());
        prix = basePrix != null ? basePrix + (centimes ? Number(centimes) / 100 : 0) : null;
      }
    }
    prix = prix || prixDe(texteCarte) || prixDe(a.innerText || '');
    if (!prix) continue;
    const img = carte.querySelector('img') || a.querySelector('img');
    const titre = (a.getAttribute('aria-label') || img?.alt
      || carte.querySelector('h2,h3,h4,[class*="title"],[class*="name"]')?.innerText
      || a.innerText || '').replace(/\s+/g, ' ').trim();
    if (!titre || titre.length < 4 || titre.length > 200) continue;
    if (/^(voir|acheter|ajouter|en savoir|détails|comparer|accueil|menu)/i.test(titre)) continue;
    vus.add(href);
    brutes.push({ titre, prix, url: href.split('#')[0],
      photo: img?.src || null, segment: texteCarte.slice(0, 600) });
  }
  return { bloque, annonces: brutes, titrePage: document.title || '' };
}

async function visiterNeuf(url, nom, delaiMs) {
  const limite = Date.now() + delaiMs;
  let onglet = null;
  try {
    onglet = await chrome.tabs.create({ url, active: false });
    await new Promise((resolve) => {
      const minuteur = setTimeout(() => { nettoyer(); resolve(); }, Math.max(0, limite - Date.now()));
      const ecoute = (tabId, info) => { if (tabId === onglet.id && info.status === 'complete') { nettoyer(); resolve(); } };
      const ferme = (tabId) => { if (tabId === onglet.id) { nettoyer(); resolve(); } };
      const nettoyer = () => { clearTimeout(minuteur);
        chrome.tabs.onUpdated.removeListener(ecoute);
        chrome.tabs.onRemoved.removeListener(ferme); };
      chrome.tabs.onUpdated.addListener(ecoute);
      chrome.tabs.onRemoved.addListener(ferme);
      chrome.tabs.get(onglet.id).then(t => { if (t?.status === 'complete') { nettoyer(); resolve(); } })
        .catch(() => { nettoyer(); resolve(); });
    });
    let dernier = null, essaisVides = 0;
    while (Date.now() < limite) {
      try {
        const [{ result }] = await chrome.scripting.executeScript({
          target: { tabId: onglet.id }, func: extraireCartesNeuf });
        dernier = result || null;
      } catch {
        return { statut: 'erreur', annonces: [], note: `Onglet ${nom} fermé ou illisible.` };
      }
      if (dernier?.annonces?.length)
        return { statut: 'ok', code: 200, annonces: dernier.annonces };
      if (dernier?.bloque)
        return { statut: 'bloque', annonces: [],
          note: `${nom} demande une vérification (captcha) : accès bloqué temporairement, sans nouvelle tentative automatique.` };
      if (++essaisVides >= 3) break;
      await attendre(Math.min(700, Math.max(0, limite - Date.now())));
    }
    if (dernier) return { statut: 'vide', code: 200, annonces: [] };
    return { statut: 'lent', annonces: [], note: `${nom} répond trop lentement pour le moment.` };
  } catch (e) {
    return { statut: 'erreur', annonces: [], note: String(e?.message || e).slice(0, 120) };
  } finally {
    if (onglet?.id != null) await chrome.tabs.remove(onglet.id).catch(() => {});
  }
}

// Sémaphore : 3 visites neuf en parallèle maximum.
let visitesNeufActives = 0;
const fileVisitesNeuf = [];
function visiteNeufEnFile(url, nom, delaiMs) {
  return new Promise((resolve) => {
    const lancer = () => {
      visitesNeufActives++;
      visiterNeuf(url, nom, delaiMs).then(resolve, () =>
        resolve({ statut: 'erreur', annonces: [] })).finally(() => {
        visitesNeufActives--;
        const suivant = fileVisitesNeuf.shift();
        if (suivant) suivant();
      });
    };
    if (visitesNeufActives < 3) lancer(); else fileVisitesNeuf.push(lancer);
  });
}

chrome.runtime.onMessage.addListener((msg, _sender, repondre) => {
  if (msg?.type !== 'searchee-visite-neuf') return false;
  const url = String(msg.url || '');
  const nom = String(msg.nom || 'Marchand').slice(0, 40);
  const delaiMs = Math.min(15000, Math.max(3000, Number(msg.delaiMs) || 9000));
  if (!/^https:\/\//.test(url)) { repondre({ statut: 'erreur', annonces: [] }); return false; }
  extensionDebloquee().then((ok) => {
    if (!ok) { repondre({ statut: 'bloque', annonces: [], note: NOTE_CLE }); return; }
    visiteNeufEnFile(url, nom, delaiMs).then(repondre)
      .catch(e => repondre({ statut: 'erreur', annonces: [],
        note: String(e?.message || e).slice(0, 120) }));
  });
  return true;
});

// --- Visite réelle d'une annonce (1.7.0, « Analyser l'annonce ») ---
// Sur clic seulement : onglet arrière-plan inactif, extraction de la page
// de l'annonce (description, photos, vendeur, date, lieu, livraison,
// statut), fermeture systématique. Captcha = bloqué honnête.
function extraireAnnonce() {
  const texte = (document.body?.innerText || '').slice(0, 60000);
  const iframes = [...document.querySelectorAll('iframe')]
    .map(f => f.src || '').join(' ');
  const bloque = /captcha|datadome|vérification de sécurité|are you a robot|accès temporairement restreint|verify you are human/i
    .test(texte.slice(0, 4000) + ' ' + iframes + ' ' + document.title);
  const norm = (s) => String(s || '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const tSans = norm(texte);
  const meta = (prop) => document.querySelector(
    `meta[property="${prop}"], meta[name="${prop}"]`)?.content || null;
  const annonce = { url: location.href.split('#')[0],
    titre: document.querySelector('h1')?.innerText?.trim()
      || meta('og:title') || document.title || null,
    description: meta('og:description') || null,
    photos: [], vendeur: {}, prix: null, lieu: null, publieLe: null,
    livraison: null, etat: null, statutAchat: null };
  // JSON-LD + __NEXT_DATA__ : description, vendeur, dates, images
  const profond = (noeud, profondeur, trouves) => {
    if (!noeud || typeof noeud !== 'object' || profondeur > 12) return;
    if (Array.isArray(noeud)) { noeud.forEach(x => profond(x, profondeur + 1, trouves)); return; }
    for (const [cle, valeur] of Object.entries(noeud)) {
      const k = norm(cle).replace(/[^a-z]/g, '');
      const champs = { description: ['description','body'],
        vendeurNom: ['ownername','sellername','username','login','storename','shopname'],
        membreDepuis: ['membersince','registrationdate','joinedat'],
        nbAvis: ['reviewcount','feedbackcount'],
        nbAnnonces: ['adcount','listingcount','itemcount','totalads'],
        lieu: ['city','ville'],
        publieLe: ['firstpublicationdate','publicationdate','indexdate'] };
      for (const [champ, motifs] of Object.entries(champs)) {
        if (trouves[champ] != null) continue;
        if (motifs.some(m => k === m || k.includes(m))
            && (typeof valeur === 'string' || typeof valeur === 'number')
            && String(valeur).trim().length >= 2) trouves[champ] = valeur;
      }
      if (valeur && typeof valeur === 'object') profond(valeur, profondeur + 1, trouves);
    }
  };
  const trouves = {};
  try {
    for (const el of document.querySelectorAll('script[type="application/ld+json"]')) {
      try { profond(JSON.parse(el.textContent), 0, trouves); } catch {}
    }
    const nd = document.getElementById('__NEXT_DATA__');
    if (nd) {
      const data = JSON.parse(nd.textContent);
      profond(data.props?.pageProps ?? data, 0, trouves);
      for (const m of JSON.stringify(data).matchAll(/https?:\\?\/\\?\/[^"\\ ]+\.(?:jpe?g|png|webp)[^"\\ ]*/gi)) {
        const u = m[0].replace(/\\\//g, '/');
        if (!/(avatar|logo|icon|sprite|placeholder)/i.test(u)) annonce.photos.push(u);
        if (annonce.photos.length >= 16) break;
      }
    }
  } catch { /* JSON illisible : texte visible ci-dessous */ }
  if (trouves.description && String(trouves.description).length > (annonce.description || '').length)
    annonce.description = String(trouves.description).slice(0, 4000);
  if (trouves.vendeurNom) annonce.vendeur.nom = String(trouves.vendeurNom);
  if (trouves.membreDepuis) annonce.vendeur.membreDepuis = String(trouves.membreDepuis);
  if (trouves.nbAvis != null) annonce.vendeur.nbAvis = Number(trouves.nbAvis);
  if (trouves.nbAnnonces != null) annonce.vendeur.nbAnnonces = Number(trouves.nbAnnonces);
  if (trouves.lieu && String(trouves.lieu).length < 60) annonce.lieu = String(trouves.lieu);
  if (trouves.publieLe) annonce.publieLe = String(trouves.publieLe);
  // Description visible : plus long bloc de texte de la page
  if (!annonce.description || annonce.description.length < 120) {
    const blocs = [...document.querySelectorAll('p, [class*="description"], [data-testid*="description"]')]
      .map(el => (el.innerText || '').trim())
      .filter(t => t.length >= 60 && t.length <= 4000)
      .sort((a, b) => b.length - a.length);
    if (blocs[0] && blocs[0].length > (annonce.description || '').length)
      annonce.description = blocs[0];
  }
  // Photos visibles, grandes d'abord
  const imgs = [...document.querySelectorAll('img')]
    .map(img => ({ src: img.currentSrc || img.src || '',
      w: img.naturalWidth || img.width || 0 }))
    .filter(x => /^https?:/.test(x.src)
      && !/(avatar|logo|icon|sprite|placeholder|tracking)/i.test(x.src))
    .sort((a, b) => b.w - a.w);
  for (const x of imgs) annonce.photos.push(x.src);
  if (meta('og:image')) annonce.photos.unshift(meta('og:image'));
  annonce.photos = [...new Set(annonce.photos)].slice(0, 12);
  // Vendeur / date / livraison / statut dans le texte visible
  const membre = tSans.match(/(?:membre depuis|inscrit(?:e)? depuis|sur (?:leboncoin|vinted|ebay) depuis|member since)\s*:?\s*([a-z]+ \d{4}|\d{4})/)
    || tSans.match(/membre (?:de [a-z.]+ )?depuis (\d+ (?:jours?|mois|ans?))/);
  if (membre && !annonce.vendeur.membreDepuis) annonce.vendeur.membreDepuis = membre[1];
  const nomVendeur = texte.match(/([A-Z][a-zà-ÿ]+ [A-Z]\.?|\b[A-Z][a-zà-ÿ]{2,}\b)\s+Membre (?:de|depuis)/);
  if (nomVendeur && !annonce.vendeur.nom) annonce.vendeur.nom = nomVendeur[1];
  const avis = tSans.match(/(\d+(?:[,.]\d)?)\s*\/\s*5[^.]{0,30}?(\d+)\s*avis/)
    || tSans.match(/(\d+)\s*avis[^.]{0,30}?(\d+(?:[,.]\d)?)\s*\/\s*5/);
  if (avis) {
    const a1 = parseFloat(avis[1].replace(',', '.')), a2 = parseFloat(avis[2].replace(',', '.'));
    annonce.vendeur.note = a1 <= 5 ? a1 : a2;
    if (annonce.vendeur.nbAvis == null) annonce.vendeur.nbAvis = Math.round(a1 <= 5 ? a2 : a1);
  }
  const nbAnn = tSans.match(/(\d+)\s*annonces?\s*(?:en ligne|actives?)?\b/);
  if (nbAnn && annonce.vendeur.nbAnnonces == null) annonce.vendeur.nbAnnonces = Number(nbAnn[1]);
  if (/\bvendeur professionnel\b|\bcompte professionnel\b/.test(tSans)) annonce.vendeur.type = 'professionnel';
  else if (/\bparticulier\b/.test(tSans)) annonce.vendeur.type = 'particulier';
  if (/livraison (possible|disponible|offerte|gratuite)|envoi possible/.test(tSans)) annonce.livraison = true;
  else if (/remise en main propre (uniquement|seulement)|pas d envoi|aucun envoi/.test(tSans)) annonce.livraison = false;
  const dateM = tSans.match(/(?:publie(?:e)? le|mise en ligne le|deposee le)\s*:?\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{1,2} [a-z]+ \d{4})/);
  if (dateM && !annonce.publieLe) annonce.publieLe = dateM[1];
  const dateTexte = texte.match(/\b(\d{1,2}\/\d{1,2}\/\d{4})\s*(?:à|a)\s*\d{1,2}h\d{2}/);
  if (dateTexte && !annonce.publieLe) annonce.publieLe = dateTexte[1];
  if (/(achat|transaction|paiement) (est )?en cours/.test(tSans)) annonce.statutAchat = 'achat_en_cours';
  else if (/^reserve\b|\barticle reserve\b/.test(tSans)) annonce.statutAchat = 'reserve';
  else if (/\barticle vendu\b|\bvendu\b/.test(tSans.slice(0, 2000))) annonce.statutAchat = 'vendu';
  const prixM = texte.match(/([\d\s\u202f]+(?:[.,]\d{2})?)\s*€/);
  if (prixM) annonce.prix = parseFloat(prixM[1].replace(/[\s\u202f]/g, '').replace(',', '.')) || null;
  return { bloque, annonce };
}

async function visiterAnnonce(url, delaiMs) {
  const limite = Date.now() + delaiMs;
  let onglet = null;
  try {
    onglet = await chrome.tabs.create({ url, active: false });
    await new Promise((resolve) => {
      const minuteur = setTimeout(() => { nettoyer(); resolve(); }, Math.max(0, limite - Date.now()));
      const ecoute = (tabId, info) => {
        if (tabId === onglet.id && info.status === 'complete') { nettoyer(); resolve(); }
      };
      const ferme = (tabId) => { if (tabId === onglet.id) { nettoyer(); resolve(); } };
      const nettoyer = () => { clearTimeout(minuteur);
        chrome.tabs.onUpdated.removeListener(ecoute);
        chrome.tabs.onRemoved.removeListener(ferme); };
      chrome.tabs.onUpdated.addListener(ecoute);
      chrome.tabs.onRemoved.addListener(ferme);
      chrome.tabs.get(onglet.id).then(t => {
        if (t?.status === 'complete') { nettoyer(); resolve(); }
      }).catch(() => { nettoyer(); resolve(); });
    });
    let dernier = null, essaisVides = 0;
    while (Date.now() < limite) {
      try {
        const [{ result }] = await chrome.scripting.executeScript({
          target: { tabId: onglet.id }, func: extraireAnnonce });
        dernier = result || null;
      } catch {
        return { statut: 'erreur', annonce: null, note: 'Onglet de l’annonce fermé ou illisible.' };
      }
      if (dernier?.annonce?.description || dernier?.annonce?.photos?.length)
        return { statut: 'ok', code: 200, annonce: dernier.annonce };
      if (dernier?.bloque)
        return { statut: 'bloque', annonce: null,
          note: 'Le site demande une vérification (captcha) : accès bloqué temporairement, sans nouvelle tentative automatique.' };
      if (++essaisVides >= 3) break;
      await attendre(Math.min(700, Math.max(0, limite - Date.now())));
    }
    if (dernier?.annonce) return { statut: 'ok', code: 200, annonce: dernier.annonce };
    return { statut: 'lent', annonce: null, note: 'La page de l’annonce répond trop lentement pour le moment.' };
  } catch (e) {
    return { statut: 'erreur', annonce: null,
      note: String(e?.message || e).slice(0, 120) };
  } finally {
    if (onglet?.id != null) await chrome.tabs.remove(onglet.id).catch(() => {});
  }
}

// Même file que Leboncoin : une visite d'annonce à la fois.
function annonceEnFile(url, delaiMs) {
  const tache = fileLeboncoin.then(() => visiterAnnonce(url, delaiMs));
  fileLeboncoin = tache.then(() => {}, () => {});
  return tache;
}

chrome.runtime.onMessage.addListener((msg, _sender, repondre) => {
  if (msg?.type !== 'searchee-visite-annonce') return false;
  const url = String(msg.url || '');
  const delaiMs = Math.min(20000, Math.max(4000, Number(msg.delaiMs) || 12000));
  if (!/^https:\/\//.test(url)) { repondre({ statut: 'erreur', annonce: null }); return false; }
  extensionDebloquee().then((ok) => {
    if (!ok) { repondre({ statut: 'bloque', annonce: null, note: NOTE_CLE }); return; }
    annonceEnFile(url, delaiMs).then(repondre)
      .catch(e => repondre({ statut: 'erreur', annonce: null,
        note: String(e?.message || e).slice(0, 120) }));
  });
  return true;
});


// --- Photo 2.3.8 : lecture invisible des résultats d'identification ---
// L'upload est fait par app.js ; ici on ouvre la page de résultats en
// onglet arrière-plan inactif, on lit les titres rendus, on ferme.
// ItZzz ne voit jamais cette page.
function extraireTitresPhoto() {
  // 2.4.1 : extraction riche pour le consensus côté Searchee :
  // titres, libellés, textes d'alternative des images, liens produit.
  const titres = [];
  const pousser = (s) => {
    const v = String(s || '').replace(/\s+/g, ' ').trim();
    if (v.length >= 3 && v.length <= 90 && !titres.includes(v)) titres.push(v);
  };
  document.querySelectorAll('h1, h2, h3, [role="heading"]')
    .forEach(el => pousser(el.textContent));
  document.querySelectorAll('a[aria-label]').forEach(el => pousser(el.getAttribute('aria-label')));
  document.querySelectorAll('img[alt]').forEach(el => pousser(el.getAttribute('alt')));
  document.querySelectorAll('a[href] div, a[href] span').forEach(el => {
    if (titres.length < 60) pousser(el.textContent);
  });
  return { titres: titres.slice(0, 60),
    bloque: /captcha|unusual traffic|avant de continuer|before you continue|trafic inhabituel/i
      .test(document.body?.innerText || '') };
}
async function lireResultatsPhoto(url) {
  let onglet = null;
  const limite = Date.now() + 20000;
  try {
    onglet = await chrome.tabs.create({ url, active: false });
    let dernier = null, precedent = -1, stable = 0;
    while (Date.now() < limite) {
      await attendre(900);
      try {
        const [{ result }] = await chrome.scripting.executeScript({
          target: { tabId: onglet.id }, func: extraireTitresPhoto });
        dernier = result || null;
      } catch { break; }
      if (dernier?.bloque) return { titres: [], bloque: true };
      const n = (dernier?.titres || []).length;
      // On attend que les résultats se stabilisent (avant : arrêt dès
      // 3 titres, souvent génériques = identification ratée).
      if (n >= 8 && n === precedent) { if (++stable >= 2) return dernier; }
      else stable = 0;
      precedent = n;
      if (n >= 40) return dernier;
    }
    return dernier || { titres: [] };
  } catch (e) {
    return { titres: [], erreur: String(e?.message || e).slice(0, 120) };
  } finally {
    if (onglet?.id != null) await chrome.tabs.remove(onglet.id).catch(() => {});
  }
}
chrome.runtime.onMessage.addListener((msg, _sender, repondre) => {
  if (msg?.type !== 'searchee-photo-resultats') return false;
  const url = String(msg.url || '');
  if (!/^https:\/\/www\.google\.[a-z.]+\/search\?/.test(url)) {
    repondre({ titres: [] }); return false;
  }
  extensionDebloquee().then((ok) => {
    if (!ok) { repondre({ titres: [], bloque: true, note: NOTE_CLE }); return; }
    lireResultatsPhoto(url).then(repondre)
      .catch(() => repondre({ titres: [] }));
  });
  return true;
});

// --- 2.4.1 : surveillance des centres d'intérêt, Chrome ouvert ---
// ItZzz veut une notification dès qu'une nouveauté apparaît, sans
// devoir garder la page Annonces du jour ouverte. Alarme toutes les
// 3 minutes (même rythme que la page, pas de martelage), moteur chargé
// dans le service worker, déduplication par URL partagée avec la page
// via chrome.storage, première charge = amorçage sans notification.
self.window = self;
self.localStorage = (() => {
  const memoire = new Map();
  return { getItem: (k) => memoire.get(k) ?? null,
    setItem: (k, v) => memoire.set(k, String(v)),
    removeItem: (k) => memoire.delete(k) };
})();
try { importScripts('moteur.js'); } catch (e) { /* surveillance indisponible, le reste marche */ }
// Le moteur appelle chrome.runtime.sendMessage pour Leboncoin : dans le
// service worker, on répond directement au lieu de s'envoyer un message.
const envoyerMessageOrigine = chrome.runtime.sendMessage.bind(chrome.runtime);
chrome.runtime.sendMessage = (msg, ...reste) => {
  if (msg?.type === 'searchee-leboncoin')
    return leboncoinEnFile(String(msg.q || '').slice(0, 80),
      Math.min(15000, Math.max(3000, Number(msg.delaiMs) || 8000)));
  if (msg?.type === 'searchee-visite-neuf')
    return visiteNeufEnFile(String(msg.url || ''), String(msg.nom || 'Marchand'),
      Math.min(15000, Math.max(3000, Number(msg.delaiMs) || 9000)));
  if (msg?.type === 'searchee-visite-annonce')
    return annonceEnFile(String(msg.url || ''),
      Math.min(20000, Math.max(4000, Number(msg.delaiMs) || 12000)));
  return envoyerMessageOrigine(msg, ...reste);
};
const CLE_SURVEILLANCE = 'searchee-surveillance';
let surveillanceEnCours = false;
const idNotification = (url) => 'searchee-annonce-'
  + [...String(url)].reduce((h, c) => ((h * 31) + c.charCodeAt(0)) >>> 0, 7).toString(36);
async function verifierSurveillance() {
  if (surveillanceEnCours || !self.SearcheeMoteur) return;
  if (!(await extensionDebloquee())) return; // sans clé : aucune surveillance
  surveillanceEnCours = true;
  try {
    const stocke = await chrome.storage.local.get(CLE_SURVEILLANCE);
    const config = stocke[CLE_SURVEILLANCE];
    if (!config?.notif || !config.interets?.length) return;
    if (config.heuresCalmesDebut && config.heuresCalmesFin) {
      const maintenant = new Date();
      const hm = maintenant.getHours() * 60 + maintenant.getMinutes();
      const [dh, dm] = config.heuresCalmesDebut.split(':').map(Number);
      const [fh, fm] = config.heuresCalmesFin.split(':').map(Number);
      const debut = dh * 60 + dm, fin = fh * 60 + fm;
      const calme = debut <= fin ? (hm >= debut && hm < fin) : (hm >= debut || hm < fin);
      if (calme) return; // heures calmes : pas de notification
    }
    const vues = new Set(config.vues || []);
    const nouvelles = [];
    for (const it of config.interets.slice(0, 8)) {
      let data;
      try {
        data = await self.SearcheeMoteur.rechercher(it.q,
          { sites: config.sites || [], sansCache: true, patient: true });
      } catch { continue; }
      for (const a of data.annonces || []) {
        if (!a.url || vues.has(a.url)) continue;
        vues.add(a.url);
        if (it.prixMax && (a.prix == null || a.prix > it.prixMax)) continue;
        if (a.hs || a.prixSuspectVerifie || a.statutAchat) continue;
        if (data.mefianceSous != null && a.prix != null && a.prix < data.mefianceSous) continue;
        nouvelles.push({ ...a, interet: it.q });
      }
    }
    config.vues = [...vues].slice(-600);
    const amorcage = !config.initialise;
    config.initialise = true;
    config.dernierControle = Date.now();
    await chrome.storage.local.set({ [CLE_SURVEILLANCE]: config });
    // 2.4.1 : alertes baisse de prix sur les favoris (max 5 par contrôle,
    // visite réelle fermée aussitôt, jamais d'insistance si blocage).
    if (!amorcage && config.favoris?.length) {
      for (const fav of config.favoris.slice(0, 5)) {
        try {
          const visite = await annonceEnFile(fav.url, 12000);
          const prixActuel = visite?.annonce?.prix ?? visite?.prix;
          if (prixActuel != null && prixActuel < fav.prix * 0.98) {
            await chrome.notifications.create(idNotification(fav.url + prixActuel), {
              type: 'basic',
              iconUrl: chrome.runtime.getURL('icons/icon128.png'),
              title: (config.prenom ? 'Bonjour ' + config.prenom + ' — ' : '') + 'Baisse de prix sur un favori', silent: config.sonNotif === false,
              message: `${fav.titre} : ${Math.round(fav.prix)} € → ${Math.round(prixActuel)} €`,
            });
            const liens = (await chrome.storage.local.get('searchee-notif-liens'))['searchee-notif-liens'] || {};
            liens[idNotification(fav.url + prixActuel)] = fav.url;
            await chrome.storage.local.set({ 'searchee-notif-liens': liens });
            fav.prix = prixActuel;
            await chrome.storage.local.set({ [CLE_SURVEILLANCE]: config });
          }
        } catch { /* favori illisible cette fois */ }
      }
    }
    if (amorcage || !nouvelles.length) return; // première charge : pas de flood
    const a = nouvelles[0];
    const prix = a.prix != null ? Math.round(a.prix) + ' €' : 'prix non précisé';
    await chrome.notifications.create(idNotification(a.url), {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title: (config.prenom ? 'Bonjour ' + config.prenom + ' — ' : '') + (nouvelles.length > 1
        ? `${nouvelles.length} nouvelles annonces Searchee`
        : `Nouvelle annonce : ${a.interet}`), silent: config.sonNotif === false,
      message: `${a.titre} — ${prix} sur ${a.plateforme}`,
    });
    const liens = (await chrome.storage.local.get('searchee-notif-liens'))['searchee-notif-liens'] || {};
    liens[idNotification(a.url)] = nouvelles.length > 1 ? null : a.url;
    await chrome.storage.local.set({ 'searchee-notif-liens': liens });
  } catch { /* surveillance silencieuse : on réessaiera à la prochaine alarme */ }
  finally { surveillanceEnCours = false; }
}
chrome.alarms?.create('searchee-surveillance', { periodInMinutes: 30 });
chrome.alarms?.onAlarm.addListener((alarme) => {
  if (alarme.name === 'searchee-surveillance') verifierSurveillance();
});
chrome.storage?.onChanged.addListener((changements, zone) => {
  // Config fraîchement synchronisée depuis la page : contrôle immédiat
  // (amorçage sans flood si c'est la première fois).
  if (zone === 'local' && changements[CLE_SURVEILLANCE]
      && Date.now() - (changements[CLE_SURVEILLANCE].newValue?.dernierControle || 0) > 10 * 60 * 1000)
    verifierSurveillance();
});
chrome.notifications?.onClicked.addListener(async (id) => {
  const liens = (await chrome.storage.local.get('searchee-notif-liens'))['searchee-notif-liens'] || {};
  const url = liens[id];
  const debloquee = await extensionDebloquee();
  chrome.tabs.create({ url: debloquee && url ? url
    : chrome.runtime.getURL(debloquee ? 'annonces-du-jour.html' : 'index.html') });
  chrome.notifications.clear(id);
});

/* 3.0.2 : recherche web rendue en arrière-plan (avis / question IA).
   Onglet inactif, extraction des résultats affichés, fermeture aussitôt.
   Captcha/consentement = bloqué, on n'insiste pas, repli autres moteurs. */
function extraireResultatsWeb() {
  const bloque = /captcha|unusual traffic|trafic inhabituel|avant de continuer|before you continue/i
    .test(document.body?.innerText || '');
  const out = [], vus = new Set();
  document.querySelectorAll('a[href] h3, a[href] h2').forEach((h) => {
    const a = h.closest('a[href]');
    if (!a) return;
    let url = a.href;
    try {
      const u = new URL(url);
      if (/google\./.test(u.hostname) && u.pathname === '/url')
        url = u.searchParams.get('q') || url;
      const hote = new URL(url).hostname.replace(/^www\./, '');
      if (/(google|youtube|bing|duckduckgo|facebook|instagram|tiktok|pinterest)\./.test(hote)) return;
    } catch { return; }
    if (vus.has(url)) return;
    vus.add(url);
    let bloc = a;
    for (let i = 0; i < 5 && bloc.parentElement; i++) {
      bloc = bloc.parentElement;
      if ((bloc.innerText || '').length > 180) break;
    }
    let source = '';
    try { source = new URL(url).hostname.replace(/^www\./, ''); } catch {}
    out.push({ titre: (h.innerText || '').trim(), url, source,
      extrait: (bloc.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 420) });
  });
  return { bloque, resultats: out.slice(0, 10) };
}
async function lireRechercheWeb(url, delaiMs) {
  let onglet = null;
  const limite = Date.now() + delaiMs;
  try {
    onglet = await chrome.tabs.create({ url, active: false });
    let dernier = null, precedent = -1, stable = 0;
    while (Date.now() < limite) {
      await attendre(900);
      try {
        const [{ result }] = await chrome.scripting.executeScript({
          target: { tabId: onglet.id }, func: extraireResultatsWeb });
        dernier = result || null;
      } catch { break; }
      if (dernier?.bloque) return { bloque: true, resultats: [] };
      const n = (dernier?.resultats || []).length;
      if (n >= 4 && n === precedent) { if (++stable >= 2) return dernier; }
      else stable = 0;
      precedent = n;
      if (n >= 10) return dernier;
    }
    return dernier || { bloque: false, resultats: [] };
  } catch (e) {
    return { bloque: false, resultats: [],
      erreur: String(e?.message || e).slice(0, 120) };
  } finally {
    if (onglet?.id != null) await chrome.tabs.remove(onglet.id).catch(() => {});
  }
}
function rechercheWebEnFile(url, delaiMs) {
  const tache = fileLeboncoin.then(() => lireRechercheWeb(url, delaiMs));
  fileLeboncoin = tache.then(() => {}, () => {});
  return tache;
}
chrome.runtime.onMessage.addListener((msg, _sender, repondre) => {
  if (msg?.type !== 'searchee-recherche-web') return false;
  const url = String(msg.url || '');
  if (!/^https:\/\/www\.google\.[a-z.]+\/search\?/.test(url)) {
    repondre({ bloque: false, resultats: [] }); return false;
  }
  extensionDebloquee().then((ok) => {
    if (!ok) { repondre({ bloque: true, resultats: [], note: NOTE_CLE }); return; }
    rechercheWebEnFile(url, Math.min(15000, Math.max(4000, Number(msg.delaiMs) || 12000)))
      .then(repondre).catch(() => repondre({ bloque: false, resultats: [] }));
  });
  return true;
});

/* 4.1.1 Messagerie unifiée : session officielle en onglet inactif,
   conversations relues et affichées dans Searchee, envoi uniquement
   sur clic explicite dans Searchee. Aucune API autorisée par les
   plateformes : blocage/captcha/reconnexion = on s'arrête, repli
   officiel côté interface. Aucun mot de passe, aucun contournement. */
function extraireMessagerie() {
  /* 4.1.6 : messagerie normale, semaine en cours seulement.
     Date/statut extraits : vendu/abandonné/archivé et > 7 jours
     sont masqués côté interface. Analyse réelle de la page officielle.
     - navigation / connexion / pied de page JAMAIS pris pour des
       conversations (bug Vinted « Aller au contenu »,
       « S'inscrire | Se connecter ») ;
     - conversation = lien avec identifiant de fil, personne, annonce,
       extrait, heure, non-lu, photo quand lisibles ;
     - messages du fil reconstruits avec sens (moi / l'autre), heure.
     Fonction autonome (sérialisée par Chrome, relue par Android). */
  const propre = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const sansAccent = (s) => propre(s).normalize('NFD')
    .replace(/[̀-ͯ]/g, '').toLowerCase();
  const texte = document.body?.innerText || '';
  const bloque = /captcha|je ne suis pas un robot|vérification de sécurité|security check|are you a robot|datadome|confirmation requise|s'agit-il de vous|activité inhabituelle|confirmez votre identité|vérifiez que vous êtes humain|press and hold|maintenez enfoncé/i
    .test(texte.slice(0, 8000));
  const NAV = /^(tout|tous|non lus|non lu|achats|ventes|all|unread|buying|selling|purchases|sales|archivé|archivés|archived|en cours|terminé|terminés|aller au contenu|skip to content|s'inscrire|se connecter|connexion|inscription|log in|sign in|sign up|accueil|home|menu|rechercher|search|vendre|sell|mes favoris|favoris|favorites|profil|profile|paramètres|settings|aide|help|messagerie|messages|inbox|boîte de réception|notifications|panier|cart|catégories|categories|femmes|hommes|enfants|maison|découvrir|discover|nouveautés|marques|brands|voir tout|see all|retour|back|fermer|close|conditions|confidentialité|privacy|cookies|à propos|about|contact|télécharger l'application|get the app)$/i;
  const estNav = (s) => {
    const x = propre(s);
    if (x.length < 2) return true;
    if (NAV.test(x)) return true;
    if (/s'inscrire\s*\|\s*se connecter|se connecter\s*\|\s*s'inscrire/i.test(x)) return true;
    if (/^(aller au|aller a|aller à|skip to|jump to)\b/i.test(x)) return true;
    if (/(pied de page|haut de page|footer|back to top|retour en haut)/i.test(x)) return true;
    return false;
  };
  // Lien de fil réel : identifiant dans le chemin ou les paramètres.
  const estFil = (url) => {
    let u;
    try { u = new URL(url); } catch { return false; }
    const chemin = u.pathname.replace(/\/+$/, '');
    if (/\/(login|signin|sign-in|signup|sign-up|auth|register|compte|account\/login)/i
        .test(chemin)) return false;
    if (/leboncoin\./i.test(u.hostname))
      return /\/(messages|messaging)\/[^/]+/i.test(chemin)
        || (/\/(messages|messaging)$/i.test(chemin)
          && /[?&](conversation|conversationId|thread|threadId|id)=/i.test(u.search));
    if (/vinted\./i.test(u.hostname))
      return /\/inbox\/[^/]+/i.test(chemin)
        || (/\/inbox$/i.test(chemin) && /[?&](thread|conversation|id)=/i.test(u.search));
    if (/ebay\./i.test(u.hostname))
      return /\/(messages|messaging)\/[^/]+/i.test(chemin)
        || /[?&](msg|message|thread|conversation)[^=]*=[^&]+/i.test(u.search);
    if (/facebook\./i.test(u.hostname))
      return /\/messages\/t\/[^/]+/i.test(chemin)
        || /\/marketplace\/inbox\/[^/]+/i.test(chemin);
    if (/etsy\./i.test(u.hostname))
      return /\/your\/conversations\/[^/]+/i.test(chemin);
    return /\/(messages|inbox|conversation|thread|chat)\/[^/]{2,}/i.test(chemin);
  };
  const prixDe = (s) => {
    const m = propre(s).match(/\d[\d\s.,]*\s*(€|eur\b)/i);
    return m ? propre(m[0]) : '';
  };
  const heureDe = (el, lignes) => {
    const t = el.querySelector?.('time');
    if (t) return propre(t.innerText || t.getAttribute('datetime') || '');
    const ligne = lignes.find((l) =>
      /^(\d{1,2}[:h]\d{2}|(hier|aujourd'hui|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)( \d{1,2}[:h]\d{2})?|\d{1,2}\/\d{1,2}(\/\d{2,4})?( \d{1,2}[:h]\d{2})?|\d{1,2}(er)? (janv?|févr?|mars|avr|mai|juin|juil|août|sept?|oct|nov|déc)\.?( \d{4})?|il y a \d+ (min|h|j|jours?|heures?|semaines?)|\d+ (min|h|j))$/i
        .test(propre(l)));
    return ligne ? propre(ligne) : '';
  };
  const convs = [], vus = new Set();
  document.querySelectorAll('a[href]').forEach((a) => {
    const url = a.href;
    if (!estFil(url) || vus.has(url)) return;
    if (a.closest('footer, header, nav, [role="navigation"], [role="contentinfo"], [role="banner"]')) return;
    try { const u = new URL(url);
      if (u.hash && u.pathname === location.pathname && !u.search) return;
    } catch { return; }
    const carte = a.closest('li, article, [role="listitem"]') || a;
    const brut = propre(carte.innerText || a.innerText || '');
    if (!brut || estNav(brut)) return;
    // Lignes visibles de la carte : personne / annonce / extrait / heure
    const lignes = (carte.innerText || a.innerText || '')
      .split(/\n+/).map(propre).filter((l) => l && !estNav(l));
    const utiles = lignes.filter((l) =>
      !/^(non lu|unread|nouveau|new|\d+)$/i.test(l));
    if (!utiles.length) return;
    const heure = heureDe(carte, lignes);
    const prix = prixDe(brut);
    // « personne - 29/12/2026 » (Leboncoin) : la méta donne la personne,
    // la 1re ligne est le titre de l'annonce, la 2e l'extrait.
    let personneMeta = '', dateMeta = '';
    const sansMeta = [];
    for (const l of utiles) {
      const mm = l.match(/^(.{1,60}?)\s*[-·—]\s*(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|hier|aujourd'hui|\d{1,2}[:h]\d{2}|il y a .+)$/i);
      if (mm && !personneMeta && !estNav(mm[1])) { personneMeta = propre(mm[1]); dateMeta = propre(mm[2]); }
      else if (l !== heure && l !== prix) sansMeta.push(l);
    }
    const img = carte.querySelector?.('img');
    const altImg = propre(img?.alt || '');
    let personne = personneMeta, annonce = '', extrait = '';
    if (personneMeta) {
      annonce = sansMeta[0] || altImg;
      extrait = sansMeta.length > 1 ? sansMeta[1] : '';
    } else if (altImg && !estNav(altImg) && sansMeta.length >= 2) {
      annonce = altImg; personne = sansMeta[0];
      extrait = sansMeta[sansMeta.length - 1] === personne ? '' : sansMeta[sansMeta.length - 1];
    } else if (sansMeta.length >= 3) {
      annonce = sansMeta[0]; extrait = sansMeta[1]; personne = sansMeta[2];
    } else if (sansMeta.length === 2) {
      annonce = sansMeta[0]; extrait = sansMeta[1]; personne = 'Conversation';
    } else { personne = sansMeta[0] || 'Conversation'; }
    if (estNav(personne) || estNav(annonce)) return;
    const heureFinale = heure || dateMeta;
    const nonLu = !!carte.querySelector?.(
      '[class*="unread" i], [data-testid*="unread" i], [aria-label*="non lu" i], [aria-label*="unread" i]')
      || /\bnon lu\b|\bunread\b/i.test(brut);
    const statut = /\b(vendu|vendue|sold|abandonné|abandonnee|archivé|archivee|terminé|terminee|annulé|annulee|clôturé|cloturee|indisponible|supprimé|supprimee)\b/i
      .test(brut) ? 'termine' : 'actuel';
    let dateISO = '';
    const dt = carte.querySelector?.('time[datetime]')?.getAttribute('datetime') || '';
    if (dt && !Number.isNaN(Date.parse(dt))) dateISO = new Date(dt).toISOString();
    if (!dateISO) {
      const rel = brut.match(/il y a\s+(\d+)\s*(min|minutes?|h|heures?|j|jours?|semaines?)/i);
      if (rel) {
        const n = Number(rel[1]), u = rel[2].toLowerCase();
        const ms = u.startsWith('min') ? n*6e4 : u.startsWith('h') ? n*36e5
          : u.startsWith('sem') ? n*7*864e5 : n*864e5;
        dateISO = new Date(Date.now() - ms).toISOString();
      } else if (/\bhier\b/i.test(brut) || /^\d{1,2}[:h]\d{2}$/.test(heureFinale)
          || /aujourd'hui|à l'instant/i.test(brut)) {
        // 4.4.0 : « 16:05 » = aujourd'hui 16:05, « hier » = hier —
        // avant tout valait « maintenant », tri impossible.
        const d = new Date(); d.setSeconds(0, 0);
        const hm = String(heureFinale).match(/(\d{1,2})[:h](\d{2})/);
        if (hm) d.setHours(+hm[1], +hm[2], 0, 0);
        if (/\bhier\b/i.test(heureFinale) || (/\bhier\b/i.test(brut) && !hm)) d.setDate(d.getDate() - 1);
        else if (hm && +d > Date.now() + 5 * 6e4) d.setDate(d.getDate() - 1);
        dateISO = d.toISOString();
      }
      else {
        const dm = brut.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
        if (dm) {
          const now = new Date();
          let an = dm[3] ? Number(dm[3]) : now.getFullYear();
          if (an < 100) an += 2000;
          let d = new Date(an, Number(dm[2])-1, Number(dm[1]));
          if (!dm[3] && d > now) d = new Date(an-1, Number(dm[2])-1, Number(dm[1]));
          if (!Number.isNaN(d)) dateISO = d.toISOString();
        } else {
          const jours = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
          const j = jours.findIndex((x) => new RegExp('\\b'+x+'\\b','i').test(brut));
          if (j >= 0) {
            const now = new Date(); let ecart = (now.getDay() - j + 7) % 7;
            dateISO = new Date(now - ecart*864e5).toISOString();
          }
        }
      }
    }
    const sens = /vous avez vendu|votre annonce|acheteur|vente (en cours|confirmée)|à expédier|colis à envoyer/i.test(brut)
      ? 'vente'
      : /vous avez acheté|vendeur|achat (en cours|confirmé)|commande|colis en route|livraison/i.test(brut)
        ? 'achat' : '';
    vus.add(url);
    convs.push({ sens, titre: personne.slice(0, 80), personne: personne.slice(0, 80),
      annonce: annonce.slice(0, 120), extrait: extrait.slice(0, 220),
      prix, heure: heureFinale, dateISO, statut, nonLu,
      photo: (img?.currentSrc || img?.src || img?.dataset?.src
        || (img?.srcset ? img.srcset.split(',').pop().trim().split(/\s+/)[0] : '') || ''), url });
  });
  // 4.3.3 : beaucoup de messageries modernes affichent des lignes
  // cliquables SANS lien <a> (div/bouton onClick). Sans ce repli,
  // extraction = 0 conversation alors que l'utilisateur est connecté
  // (constaté en test réel). On lit ces lignes et on reconstruit
  // l'URL du fil depuis l'identifiant porté par la ligne quand il
  // existe ; sinon la ligne est affichée mais renvoie à la boîte
  // officielle (jamais de fausse conversation inventée).
  if (convs.length === 0) {
    const baseFil = /leboncoin\./i.test(location.hostname) ? location.origin + '/messages/id/'
      : /vinted\./i.test(location.hostname) ? location.origin + '/inbox/'
      : /ebay\./i.test(location.hostname) ? location.origin + '/mye/myebay/messages/'
      : /facebook\./i.test(location.hostname) ? location.origin + '/messages/t/'
      : /etsy\./i.test(location.hostname) ? location.origin + '/your/conversations/'
      : location.origin + location.pathname.replace(/\/+$/, '') + '/';
    const lignes = [...document.querySelectorAll(
      '[data-testid*="conversation" i], [data-testid*="thread" i],'
      + ' [class*="conversation" i], [class*="thread-item" i],'
      + ' [class*="inbox-item" i], [role="listitem"], main li, main article')]
      .filter((el) => !el.closest('footer, header, nav, [role="navigation"], [role="banner"]'));
    const vusLigne = new Set();
    for (const el of lignes) {
      if (convs.length >= 60) break;
      // Ne garder que les feuilles : pas le conteneur de toute la liste.
      if (lignes.some((autre) => autre !== el && el.contains(autre)
          && propre(autre.innerText).length > 3)) continue;
      const brut = propre(el.innerText || '');
      if (brut.length < 4 || brut.length > 600 || estNav(brut)) continue;
      const ls = (el.innerText || '').split(/\n+/).map(propre)
        .filter((l) => l && !estNav(l)
          && !/^(non lu|unread|nouveau|new|\d+)$/i.test(l));
      if (!ls.length) continue;
      const lien = el.querySelector?.('a[href]');
      let url = lien && estFil(lien.href) ? lien.href : '';
      if (!url) {
        const anc = el.closest?.('[data-conversation-id],[data-thread-id],[data-id]');
        const idBrut = el.getAttribute?.('data-conversation-id')
          || el.getAttribute?.('data-thread-id') || el.getAttribute?.('data-id')
          || el.dataset?.conversationId || el.dataset?.threadId
          || anc?.getAttribute?.('data-conversation-id')
          || anc?.getAttribute?.('data-thread-id') || '';
        const id = String(idBrut).trim();
        if (/^[A-Za-z0-9_-]{2,80}$/.test(id)) url = baseFil + id;
      }
      if (!url) {
        // L'identifiant est souvent dans le HTML de la ligne
        // (href relatif, data-*, JSON inline) sans <a> cliquable.
        const html = String(el.innerHTML || '');
        const m = html.match(/\/(?:messages\/id|inbox|your\/conversations|messages\/t)\/([A-Za-z0-9_-]{2,80})/)
          || html.match(/(?:conversation|thread)[_-]?id["'\s:=]+["']?([A-Za-z0-9_-]{2,80})/i);
        if (m) url = baseFil + m[1];
      }
      const cle = url || brut.slice(0, 120);
      if (vusLigne.has(cle) || (url && vus.has(url))) continue;
      const heure = heureDe(el, ls);
      const prix = prixDe(brut);
      const sansMeta = ls.filter((l) => l !== heure && l !== prix);
      if (!sansMeta.length) continue;
      // 4.5.1 : un onglet/filtre seul (Tout, Non lus…) n'est pas une
      // conversation. Sans lien direct, exiger des preuves réelles :
      // heure/prix/photo ou au moins 2 lignes distinctes.
      const img0 = el.querySelector?.('img');
      if (!url && !heure && !prix && !(img0?.currentSrc || img0?.src) && sansMeta.length < 2) continue;
      if (sansMeta.length === 1 && estNav(sansMeta[0])) continue;
      const img = el.querySelector?.('img');
      const altImg = propre(img?.alt || '');
      let personne = 'Conversation', annonce = '', extrait = '';
      if (sansMeta.length >= 3) { annonce = sansMeta[0]; extrait = sansMeta[1]; personne = sansMeta[2]; }
      else if (sansMeta.length === 2) { annonce = sansMeta[0]; extrait = sansMeta[1]; }
      else { annonce = altImg || sansMeta[0]; extrait = altImg ? sansMeta[0] : ''; }
      if (estNav(personne) || estNav(annonce)) continue;
      vusLigne.add(cle); if (url) vus.add(url);
      convs.push({ sens: '', titre: personne.slice(0, 80),
        personne: personne.slice(0, 80), annonce: annonce.slice(0, 120),
        extrait: extrait.slice(0, 220), prix, heure, dateISO: '',
        statut: 'actuel',
        nonLu: /\bnon lu\b|\bunread\b/i.test(brut),
        photo: img?.currentSrc || img?.src || '',
        url: url || location.href, sansLienDirect: !url });
    }
  }
  // 4.3.6 : les SPA (Leboncoin/Vinted en Next.js) portent souvent
  // les conversations dans le JSON de la page alors que la liste
  // DOM est virtualisée/vide dans une WebView couverte. Lecture
  // générique et prudente : objet avec id de conversation + dernier
  // message/participant/annonce. Aucun appel réseau ajouté.
  let filsJson = 0;
  if (convs.length === 0) {
    try {
      const baseFilJson = /leboncoin\./i.test(location.hostname) ? location.origin + '/messages/id/'
        : /vinted\./i.test(location.hostname) ? location.origin + '/inbox/'
        : /ebay\./i.test(location.hostname) ? location.origin + '/mye/myebay/messages/'
        : /facebook\./i.test(location.hostname) ? location.origin + '/messages/t/'
        : /etsy\./i.test(location.hostname) ? location.origin + '/your/conversations/' : '';
      const txtDe = (v) => typeof v === 'string' ? propre(v)
        : propre(v?.body || v?.text || v?.content || v?.title || v?.name
          || v?.username || v?.login || '');
      const vusObj = new Set(); let budget = 20000;
      const marcher = (o, prof) => {
        if (!o || typeof o !== 'object' || prof > 12 || budget-- <= 0
            || vusObj.has(o) || convs.length >= 60) return;
        vusObj.add(o);
        if (!Array.isArray(o)) {
          const id = o.conversationId || o.conversation_id || o.threadId
            || o.thread_id || ((o.lastMessage || o.last_message
              || o.participant || o.otherUser || o.other_user) ? o.id : '');
          const dernier = o.lastMessage || o.last_message || o.lastMessageText || '';
          const part = o.participant || o.otherUser || o.other_user
            || o.interlocutor || o.sender || o.buyer || o.seller || '';
          const ann = o.ad || o.listing || o.item || o.product || o.subject || '';
          if (baseFilJson && /^[A-Za-z0-9_-]{2,80}$/.test(String(id || ''))
              && (dernier || part || ann)) {
            const url = baseFilJson + id;
            if (!vus.has(url)) {
              vus.add(url); filsJson++;
              const dateBrute = o.updatedAt || o.updated_at || o.lastMessageAt
                || o.last_message_at || o.createdAt || '';
              convs.push({ sens: '', titre: txtDe(part).slice(0, 80) || 'Conversation',
                personne: txtDe(part).slice(0, 80) || 'Conversation',
                annonce: txtDe(ann).slice(0, 120),
                extrait: txtDe(dernier).slice(0, 220),
                prix: prixDe(txtDe(ann) + ' ' + (o.price?.value ?? o.price ?? '')),
                heure: '', dateISO: dateBrute && !Number.isNaN(Date.parse(dateBrute))
                  ? new Date(dateBrute).toISOString() : '',
                statut: 'actuel',
                nonLu: !!(o.unread || o.unreadCount || o.unseenCount || o.isUnread),
                photo: propre(ann?.image?.url || ann?.photo?.url
                  || ann?.images?.[0]?.url || o.image?.url || ''), url });
            }
          }
        }
        for (const v of Object.values(o)) marcher(v, prof + 1);
      };
      document.querySelectorAll(
        'script[type="application/json"], script#__NEXT_DATA__, script[type="application/ld+json"]')
        .forEach((s) => { try { marcher(JSON.parse(s.textContent || ''), 0); } catch {} });
    } catch { /* JSON illisible : le DOM reste la source */ }
  }
  const consentement = convs.length === 0
    && /nous utilisons des cookies|accepter (tous )?les cookies|tout accepter|consentement|cookie consent/i
      .test(texte.slice(0, 6000));
  // Connexion requise : mot de passe, URL de login, ou aucun fil réel
  // avec un appel à se connecter bien visible (cas Vinted déconnecté).
  const appelConnexion = /s'inscrire\s*\|\s*se connecter|connectez-vous pour|se connecter pour (voir|accéder|lire)|log in to (see|view|access)/i
    .test(texte.slice(0, 6000));
  // 4.3.5 : un champ mot de passe CACHÉ dans le DOM (modale de
  // connexion de l'en-tête, fréquente chez Leboncoin) ne prouve pas
  // qu'on est déconnecté. Seul un champ visible compte, et des
  // conversations réelles prouvent la connexion quoi qu'il arrive.
  const mdpVisible = [...document.querySelectorAll('input[type="password"]')]
    .some((el) => { const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0
        && getComputedStyle(el).visibility !== 'hidden'; });
  const compteFort = /se déconnecter|déconnexion|log ?out|sign out|mon compte|mes annonces|mes ventes|mes achats|my account|mes transactions|mon portefeuille/i
    .test(texte.slice(0, 8000));
  const login = convs.length === 0 && (mdpVisible
    || /^auth\./i.test(location.hostname)
    || /\/(login|signin|sign-in|auth|connexion)\b/i.test(location.pathname)
    || (appelConnexion && !compteFort));
  // Fil ouvert : messages, sens et heure, doublons parent/enfant retirés.
  const candidats = [];
  document.querySelectorAll(
    '[data-testid*="message" i], [class*="message" i], [class*="bubble" i], [role="log"] p, main p')
    .forEach((el) => {
      const t = propre(el.innerText || '');
      if (t.length < 1 || t.length > 2000 || estNav(t)) return;
      if (/^(envoyer|send|répondre|reply|écrire un message|write a message)$/i.test(t)) return;
      candidats.push(el);
    });
  const feuilles = candidats.filter((el) =>
    !candidats.some((autre) => autre !== el && el.contains(autre)
      && propre(autre.innerText) === propre(el.innerText)));
  const messages = [];
  for (const el of feuilles) {
    const t = propre(el.innerText || '');
    // « Oui », « Merci » répétés sont de vrais messages : on ne retire
    // que le doublon DOM strictement adjacent (copie responsive).
    const prec = messages[messages.length - 1];
    const marqueurs = sansAccent((el.className || '') + ' '
      + (el.getAttribute?.('data-testid') || '') + ' '
      + (el.getAttribute?.('aria-label') || '') + ' '
      + (el.parentElement?.className || ''));
    let moi = /(^|[-_ ])(mine|me|own|sent|outgoing|sender|moi|envoye)([-_ ]|$)/.test(marqueurs)
      || /vous avez|you sent|message envoyé par vous/.test(marqueurs);
    if (!moi && !/(theirs|received|incoming|recu|other)/.test(marqueurs)) {
      try {
        const r = el.getBoundingClientRect();
        const parent = el.parentElement?.getBoundingClientRect();
        if (parent && parent.width > 0 && r.width < parent.width * 0.92)
          moi = (r.left - parent.left) > parent.width * 0.32;
      } catch { /* sens inconnu : affiché à gauche */ }
    }
    const heureEl = el.querySelector?.('time')
      || el.parentElement?.querySelector?.('time');
    // « Vu » seulement si la plateforme l'écrit (vu/lu/seen/read,
    // aria-label d'icône) — jamais deviné.
    const autour = sansAccent(((el.parentElement?.innerText || '') + ' '
      + (el.parentElement?.getAttribute?.('aria-label') || '') + ' '
      + [...(el.parentElement?.querySelectorAll?.('[aria-label]') || [])]
        .map((x) => x.getAttribute('aria-label')).join(' ')).slice(0, 600));
    const vu = !!moi && /\b(vu|lu|seen|read)\b/.test(autour.replace(
      sansAccent(t).slice(0, 200), ''));
    if (prec && prec.texte === t.slice(0, 2000) && prec.moi === !!moi
        && !heureEl) continue;
    messages.push({ texte: t.slice(0, 2000), moi: !!moi, vu,
      heure: heureEl ? propre(heureEl.innerText
        || heureEl.getAttribute('datetime') || '') : '' });
  }
  // En-tête du fil : personne + annonce liée, quand lisibles.
  let entete = null;
  const titrePage = propre(document.querySelector('h1, h2')?.innerText || '');
  const lienAnnonce = [...document.querySelectorAll('a[href]')].find((a) =>
    /\/(ad|annonce|items?|listing|marketplace\/item)\//i.test(a.href)
    && propre(a.innerText).length > 3);
  if (titrePage && !estNav(titrePage) || lienAnnonce) {
    entete = { personne: estNav(titrePage) ? '' : titrePage.slice(0, 80),
      annonce: lienAnnonce ? propre(lienAnnonce.innerText).slice(0, 120) : '',
      annonceUrl: lienAnnonce?.href || '',
      prix: prixDe(texte.slice(0, 3000)),
      photo: lienAnnonce?.querySelector?.('img')?.src || '' };
  }
  // Connecté prouvé (4.2.6) : fils/messages réels, boîte vide
  // explicite, ou marqueurs de compte. Sinon « inconnu » : on ne
  // marque JAMAIS connecté sur une page vide/illisible.
  const boiteVide = /aucune conversation|pas encore de (message|conversation)|aucun message|no messages|votre boîte de réception est vide|inbox is empty|vous n'avez (pas encore|aucun|pas de) (de )?(message|conversation)|pas de conversation|aucune conversation pour le moment/i
    .test(texte.slice(0, 6000));
  const compte = /se déconnecter|déconnexion|log ?out|sign out|mon compte|mes annonces|mes ventes|mes achats|my account|mes favoris|mes recherches|mes transactions|mon portefeuille|mes réservations|mes messages/i
    .test(texte.slice(0, 8000))
    || [...document.querySelectorAll('a[href]')].some((a) =>
      /\/(account|compte|profile|profil|mes-annonces|logout|deconnexion)(\/|$|\?)/i
        .test(new URL(a.href, location.href).pathname)
      && !/login|connexion|signin/i.test(a.href));
  const connecte = !login && !bloque
    && (convs.length > 0 || messages.length > 0 || boiteVide || compte);
  /* 4.9.27 offres : état lu dans le fil officiel (jamais deviné).
     Acceptée / refusée / expirée / en attente, montant quand la
     plateforme l'écrit. Sert au suivi dans la messagerie Searchee. */
  const offres = [];
  const montantDe = (s) => {
    const m = String(s || '').match(/(\d[\d\s]*(?:[.,]\d{1,2})?)\s*(?:€|eur\b)/i);
    return m ? Number(m[1].replace(/\s/g, '').replace(',', '.')) : null;
  };
  for (const m of messages) {
    const t = sansAccent(m.texte);
    if (!/offre|offer|proposition de prix|prix propose|vous avez propose|you offered/.test(t)) continue;
    let statutOffre = '';
    if (/offre acceptee|offer accepted|accepte votre offre|accepted your offer|offre validee/.test(t)) statutOffre = 'acceptee';
    else if (/offre refusee|offer declined|offer rejected|refuse votre offre|declined your offer/.test(t)) statutOffre = 'refusee';
    else if (/offre expiree|offer expired|offre annulee|offer cancelled|offer canceled/.test(t)) statutOffre = 'expiree';
    else if (/offre envoyee|offer sent|vous avez propose|you offered|offre en attente|offer pending|en attente de reponse/.test(t)) statutOffre = 'en_attente';
    if (statutOffre) offres.push({ statut: statutOffre,
      prix: montantDe(m.texte), texte: m.texte.slice(0, 220), moi: !!m.moi });
  }
  // Bouton d'offre présent sur la page (fil ou annonce) : l'interface
  // sait alors proposer le panneau d'offre, sinon état honnête.
  const offrePossible = [...document.querySelectorAll('button, a, [role="button"]')]
    .some((b) => /faire une offre|proposer un prix|make (an )?offer|best offer|envoyer une offre/i
      .test(propre((b.innerText || '') + ' ' + (b.getAttribute?.('aria-label') || ''))));
  return { bloque, login, connecte, consentement,
    conversations: convs.slice(0, 60),
    messages: messages.slice(-60), entete, offres, offrePossible,
    url: location.href, titre: document.title,
    diagnostic: { hote: location.hostname, chemin: location.pathname,
      titre: String(document.title || '').slice(0, 80),
      liens: document.querySelectorAll('a[href]').length,
      fils: convs.length, texte: texte.length,
      login, compte, compteFort, boiteVide, consentement, mdpVisible, filsJson,
      etat: bloque ? 'bloque' : login ? 'login' : connecte ? 'connecte' : 'inconnu' } };
}
function envoyerMessagerie(texte) {
  const visible = (el) => { if (!el || el.disabled) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0
      && getComputedStyle(el).visibility !== 'hidden'
      && getComputedStyle(el).display !== 'none'; };
  const champs = [...document.querySelectorAll(
    'textarea, [contenteditable="true"], input[type="text"]')].filter(visible);
  const champ = champs.find((el) => /message|répondre|reply|write/i.test(
      (el.placeholder || '') + ' ' + (el.getAttribute('aria-label') || '')))
    || champs.filter((el) => el.tagName === 'TEXTAREA' || el.isContentEditable).at(-1)
    || champs.at(-1);
  if (!champ) return { ok: false, raison: 'champ-introuvable' };
  champ.focus();
  if (champ.isContentEditable) {
    document.execCommand('selectAll', false, null);
    document.execCommand('insertText', false, texte);
  } else {
    const proto = champ.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(champ, texte);
    champ.value = texte;
  }
  champ.dispatchEvent(new InputEvent('input', { bubbles: true, data: texte }));
  champ.dispatchEvent(new Event('change', { bubbles: true }));
  const boutons = [...document.querySelectorAll('button, [role="button"]')];
  const envoyer = boutons.find((b) => {
    const t = ((b.innerText || '') + ' ' + (b.getAttribute('aria-label') || '')
      + ' ' + (b.title || '')).toLowerCase();
    return /(^|\s)(envoyer|send|répondre|reply)(\s|$)/.test(t) && visible(b);
  });
  if (!envoyer) {
    // Beaucoup de messageries envoient à Entrée, bouton icône sans texte.
    for (const type of ['keydown', 'keypress', 'keyup'])
      champ.dispatchEvent(new KeyboardEvent(type,
        { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
    return { ok: true, clique: true, viaEntree: true };
  }
  envoyer.click();
  return { ok: true, clique: true };
}
/* 4.9.27 proposer une offre sur la page officielle, uniquement
   après le clic explicite « Envoyer l'offre » dans Searchee.
   État gardé dans la page : les appels suivants renvoient le
   résultat (extension, Android et iOS sondent de la même façon).
   Aucun achat, aucun contournement : si le bouton, le champ prix
   ou la confirmation sont introuvables, échec honnête et
   l'interface renvoie vers l'annonce officielle. */
function proposerOffreMessagerie(prixTexte) {
  if (window.__sxOffreResult) return window.__sxOffreResult;
  if (window.__sxOffreEnCours) return { enCours: true };
  const prix = Number(String(prixTexte || '').replace(',', '.'));
  if (!prix || prix <= 0) return { ok: false, raison: 'prix-invalide',
    message: 'Prix d’offre invalide.' };
  window.__sxOffreEnCours = true;
  const visible = (el) => { if (!el || el.disabled) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0
      && getComputedStyle(el).visibility !== 'hidden'
      && getComputedStyle(el).display !== 'none'; };
  const propre = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const attendre = (ms) => new Promise((res) => setTimeout(res, ms));
  const boutons = () => [...document.querySelectorAll('button, a, [role="button"]')]
    .filter(visible);
  const texteBouton = (b) => propre((b.innerText || '') + ' '
    + (b.getAttribute?.('aria-label') || '') + ' ' + (b.title || ''));
  const finir = (r) => { window.__sxOffreResult = r;
    window.__sxOffreEnCours = false; return r; };
  (async () => {
    try {
      const textePage = document.body?.innerText || '';
      if (/captcha|je ne suis pas un robot|vérification de sécurité|datadome/i
          .test(textePage.slice(0, 8000)))
        return finir({ ok: false, raison: 'bloque',
          message: 'La plateforme demande une vérification : Searchee ne réessaie pas automatiquement.' });
      // 1) Ouvrir le panneau d'offre si un bouton le propose.
      let champ = null;
      const trouverChamp = () => [...document.querySelectorAll(
        'input[type="number"], input[inputmode="decimal"], input[inputmode="numeric"], input[type="text"]')]
        .filter(visible)
        .find((el) => /prix|offre|offer|€|montant|amount/i.test(
          (el.placeholder || '') + ' ' + (el.getAttribute('aria-label') || '')
          + ' ' + (el.name || '') + ' ' + (el.id || '')))
        || [...document.querySelectorAll('input[type="number"]')].filter(visible)[0]
        || null;
      champ = trouverChamp();
      if (!champ) {
        const ouvrir = boutons().find((b) =>
          /faire une offre|proposer un prix|make (an )?offer|best offer|envoyer une offre/i
            .test(texteBouton(b)));
        if (!ouvrir) return finir({ ok: false, raison: 'offre-indisponible',
          message: 'Cette plateforme ne propose pas d’offre sur cette page : ouvrez l’annonce officielle pour proposer votre prix.' });
        ouvrir.click();
        for (let i = 0; i < 12 && !champ; i++) {
          await attendre(350); champ = trouverChamp();
        }
      }
      if (!champ) return finir({ ok: false, raison: 'champ-introuvable',
        message: 'Champ de prix introuvable sur la page officielle : ouvrez l’annonce pour proposer votre prix.' });
      // 2) Écrire le prix choisi par l'utilisateur, rien d'autre.
      champ.focus();
      const proto = champ.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const valeur = String(prix).replace('.', ',');
      Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(champ, valeur);
      champ.value = valeur;
      champ.dispatchEvent(new InputEvent('input', { bubbles: true, data: valeur }));
      champ.dispatchEvent(new Event('change', { bubbles: true }));
      await attendre(450);
      // 3) Confirmer : bouton d'envoi d'offre, jamais annuler/acheter.
      const confirmer = boutons().find((b) => {
        const t = texteBouton(b);
        if (/annuler|cancel|retour|back|acheter|buy now|payer|pay/i.test(t)) return false;
        return /envoyer l['’]offre|envoyer mon offre|proposer|confirmer l['’]offre|send offer|submit offer|make offer|valider/i.test(t);
      });
      if (!confirmer) return finir({ ok: false, raison: 'confirmation-introuvable',
        message: 'Bouton d’envoi de l’offre introuvable : ouvrez l’annonce officielle, le prix est à saisir là-bas.' });
      confirmer.click();
      await attendre(1600);
      const apres = document.body?.innerText || '';
      const acceptee = /offre acceptée|offer accepted/i.test(apres);
      const envoyee = acceptee
        || /offre envoyée|offer sent|en attente de réponse|offre en attente|offer pending/i.test(apres);
      return finir({ ok: true, offreEnvoyee: true, confirmee: envoyee,
        statut: acceptee ? 'acceptee' : 'en_attente', prix });
    } catch (e) {
      return finir({ ok: false, raison: 'erreur',
        message: 'Offre impossible ici : ouvrez l’annonce officielle.' });
    }
  })();
  return { enCours: true };
}
const lecturesMessagerie = new Map();
async function messagerieEnArrierePlan(url, action, texte) {
  if (!/^https:\/\/(www\.)?(leboncoin\.fr|vinted\.fr|ebay\.fr|facebook\.com|etsy\.com)\//.test(url))
    return { ok: false, message: 'Plateforme non prise en charge.' };
  let onglet = null;
  try {
    onglet = await chrome.tabs.create({ url, active: false });
    let dernier = null;
    // 4.3.9 : sondage DOM local très rapide (aucune requête réseau
    // en plus) — première lecture dès 150 ms, puis toutes les 180 ms.
    for (let i = 0; i < 40; i++) {
      await attendre(i === 0 ? 150 : 180);
      try {
        if (i === 4 || i === 12) await chrome.scripting.executeScript(
          { target: { tabId: onglet.id },
            func: () => { window.scrollTo(0, document.body?.scrollHeight || 0);
              document.querySelectorAll('main,[role="main"]').forEach(
                (e) => { e.scrollTop = e.scrollHeight; }); } }).catch(() => {});
        const [{ result }] = await chrome.scripting.executeScript(
          { target: { tabId: onglet.id }, func: extraireMessagerie });
        dernier = result;
      } catch { break; }
      // Page intermédiaire (redirection après connexion, SPA qui
      // charge) : on laisse la page finir avant de conclure login.
      if ((dernier?.bloque || dernier?.login || dernier?.consentement) && i < 20) continue;
      if (dernier?.bloque) return { ok: false,
        message: 'La plateforme demande une vérification : Searchee ne réessaie pas automatiquement.' };
      if (dernier?.login) return { ok: false,
        message: 'Vous n’êtes pas connecté à cette plateforme dans ce navigateur ou sur cet appareil : ouvrez la messagerie officielle, connectez-vous une fois, puis sélectionnez Rafraîchir.' };
      if ((dernier?.conversations || []).length || (dernier?.messages || []).length) break;
      if (dernier?.consentement) return { ok: false, raison: 'consentement',
        message: 'La plateforme affiche son bandeau cookies : ouvrez Connecter, faites votre choix sur la page officielle, puis revenez.' };
      // Connecté prouvé mais liste encore vide : laisser 2 essais à la
      // page pour charger, puis ne pas faire attendre 9 s par plateforme.
      if (dernier?.connecte && i >= 3) break;
    }
    if (action === 'envoyer') {
      const avant = (dernier?.messages || []).filter((m) =>
        String(m.texte || '').includes(String(texte).slice(0, 60))).length;
      const [{ result }] = await chrome.scripting.executeScript(
        { target: { tabId: onglet.id }, func: envoyerMessagerie, args: [texte] });
      if (!result?.ok) return { ok: false,
        message: 'Champ ou bouton Envoyer introuvable sur la page officielle.' };
      await attendre(1800);
      try {
        const [{ result: apres }] = await chrome.scripting.executeScript(
          { target: { tabId: onglet.id }, func: extraireMessagerie });
        const vu = (apres?.messages || []).filter((m) =>
          String(m.texte || '').includes(String(texte).slice(0, 60))).length > avant;
        if (!vu) return { ok: false,
          message: 'Envoi non confirmé sur la page officielle : le message est conservé en attente.' };
      } catch { return { ok: false,
        message: 'Envoi non confirmé : le message est conservé en attente.' }; }
      return { ok: true, envoye: true, confirme: true };
    }
    if (action === 'offre') {
      // Offre uniquement sur clic explicite dans Searchee : on
      // lance, puis on sonde le résultat dans la même page.
      await chrome.scripting.executeScript(
        { target: { tabId: onglet.id }, func: proposerOffreMessagerie,
          args: [String(texte || '')] });
      for (let i = 0; i < 30; i++) {
        await attendre(400);
        const [{ result }] = await chrome.scripting.executeScript(
          { target: { tabId: onglet.id },
            func: () => window.__sxOffreResult || { enCours: true } });
        if (result && !result.enCours) return result;
      }
      return { ok: false, raison: 'delai',
        message: 'Offre non confirmée : vérifiez dans la conversation officielle avant de réessayer.' };
    }
    if (!dernier?.connecte) return { ok: false, connecte: false,
      diagnostic: dernier?.diagnostic || null,
      message: 'Connexion non confirmée sur cette plateforme : sélectionnez Connecter, connectez-vous sur la page officielle, puis revenez.'
        + (dernier?.diagnostic ? ' (page lue : ' + dernier.diagnostic.hote
          + dernier.diagnostic.chemin + ', ' + dernier.diagnostic.fils
          + ' conversation(s) repérée(s))' : '') };
    return { ok: true, connecte: true, conversations: dernier?.conversations || [],
      messages: dernier?.messages || [], entete: dernier?.entete || null,
      offres: dernier?.offres || [], offrePossible: !!dernier?.offrePossible,
      diagnostic: dernier?.diagnostic || null };
  } catch (e) {
    return { ok: false, message: 'Lecture en arrière-plan impossible : '
      + String(e?.message || e).slice(0, 100) };
  } finally {
    if (onglet?.id != null) await chrome.tabs.remove(onglet.id).catch(() => {});
  }
}
chrome.runtime.onMessage.addListener((msg, _sender, repondre) => {
  if (msg?.type !== 'searchee-messagerie') return false;
  extensionDebloquee().then((ok) => {
    if (!ok) { repondre({ ok: false, message: NOTE_CLE }); return; }
    // 4.3.7 : messagerie hors file Leboncoin série — chaque
    // plateforme a son onglet, toutes en parallèle ; une seule
    // lecture en cours par plateforme (anti-bot, pas de doublon).
    const urlMsg = String(msg.url || '');
    const actionMsg = String(msg.action || 'liste');
    const cle = urlMsg + '|' + actionMsg;
    if (actionMsg !== 'envoyer' && lecturesMessagerie.has(cle)) {
      lecturesMessagerie.get(cle).then(repondre)
        .catch(() => repondre({ ok: false }));
      return;
    }
    const tache = messagerieEnArrierePlan(urlMsg, actionMsg,
      String(msg.texte || '').slice(0, 2000));
    if (actionMsg !== 'envoyer') {
      lecturesMessagerie.set(cle, tache);
      tache.finally(() => lecturesMessagerie.delete(cle));
    }
    tache.then(repondre).catch(() => repondre({ ok: false }));
  });
  return true;
});
