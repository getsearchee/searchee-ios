'use strict';
/* Searchee — moteur complet de la maquette, porté dans le navigateur de
   ItZzz : mêmes 29 plateformes de la maquette, 1 requête légère par site, aucun
   contournement agressif, blocage signalé sans insister. */
// Searchee — moteur de recherche autonome.
// Pensé pour les extension Chrome, dans le navigateur de ItZzz : une requête
// par site et par recherche, tous les sites en parallèle, cache 15 minutes.
// Aucun contournement agressif : pas de captcha contourné, pas de retry en
// boucle, on s'arrête dès qu'un site répond 403/429 et on le signale.
// Vitesse (28/12/2026) : on n'attend plus le site le plus lent. Délai court
// par site, réponse dès qu'on a assez d'annonces (≥ 2,2 s, ≥ 120 annonces,
// ≥ 8 sites OK) et plafond dur à 3,4 s quoi qu'il arrive.

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
// Les sources ajoutées le 28/12/2026 (2e vague) sont lues avec un
// User-Agent honnête qui dit qui on est : elles répondent proprement ainsi,
// aucun déguisement nécessaire. 1 requête par site et par recherche.
const UA_HONNETE = 'Searchee/0.1 (comparateur occasion en developpement; lecture legere, cache 15 min)';
const TIMEOUT_MS = 3200;          // délai par site (avant : 8000, on attendait le plus lent)
const DELAI_MAX_MS = 3400;        // plafond dur de la réponse, tous sites confondus
const DELAI_MIN_MS = 2200;        // avant ça, on laisse leur chance aux sites normaux
const ASSEZ_ANNONCES = 120;       // au-delà, attendre un site lent n'apporte presque rien
const ASSEZ_SITES_OK = 8;
const CACHE_TTL_MS = 15 * 60 * 1000;
const CACHE_PARTIEL_MS = 3 * 60 * 1000; // réponse sans les sites lents : on réessaiera plus tôt
const cache = new Map(); // best-effort : vit le temps de l'instance serverless

async function getText(url, headers = {}, ua = UA, delai = TIMEOUT_MS) {
  const r = await fetch(url, {
    headers: { 'accept-language': 'fr-FR,fr;q=0.9', 'user-agent': ua, ...headers },
    credentials: 'include',
    signal: AbortSignal.timeout(delai),
    redirect: 'follow',
  });
  const text = await r.text();
  return { status: r.status, text };
}

const _cacheSansAccents = new Map();
const sansAccents = (s = '') => {
  const cle = String(s);
  let v = _cacheSansAccents.get(cle);
  if (v === undefined) {
    v = cle.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ø/g, 'o')
      .replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ß/g, 'ss');
    if (_cacheSansAccents.size > 4000) _cacheSansAccents.clear();
    _cacheSansAccents.set(cle, v);
  }
  return v;
};
const slug = (q) => sansAccents(q).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Prix toutes locales : « 1 595 € », « 567,98 € », « 1.299,00 € » (DE),
// « £1,299.00 » (UK/US), « 2 037,20 kr » (SE), « kr2,03720 » (Amazon :
// symbole avant, milliers à la virgule, centimes en exposant collés).
// Le 2e argument est un indice de devise quand le symbole est ambigu.
function prixFr(s, deviseIndice) {
  if (s == null || s === '') return null;
  if (typeof s === 'number') return Number.isFinite(s) && s > 0 ? s : null;
  const brut = String(s).replace(/[\u202f\u00a0]/g, ' ');
  const devise = deviseIndice || (/£|\bGBP\b/.test(brut) ? 'GBP'
    : /\$|\bUSD\b/.test(brut) ? 'USD'
    : /zł|\bPLN\b/.test(brut) ? 'PLN'
    : /\bCHF\b/.test(brut) ? 'CHF'
    : /\bSEK\b/.test(brut) ? 'SEK'
    : /\bDKK\b/.test(brut) ? 'DKK'
    : /\bNOK\b/.test(brut) ? 'NOK' : null);
  const m = brut.match(/\d[\d\s.,'’]*\d|\d/);
  if (!m) return null;
  let t = m[0].trim();
  // Exposant collé après un groupe de milliers séparé par un espace :
  // « 2 03720 » = 2 037,20 (et pas 203720).
  const colleEspace = t.match(/^(\d{1,3})\s(\d{3})(\d{2})$/);
  if (colleEspace) t = colleEspace[1] + colleEspace[2] + '.' + colleEspace[3];
  else {
    t = t.replace(/[\s'’]/g, '');
    const virgules = (t.match(/,/g) || []).length;
    const points = (t.match(/\./g) || []).length;
    if (virgules && points) {
      // Le dernier séparateur suivi de 1-2 chiffres est le décimal,
      // l'autre est le séparateur de milliers (1,299.00 / 1.299,00).
      const dec = t.lastIndexOf(',') > t.lastIndexOf('.') ? ',' : '.';
      const mil = dec === ',' ? '.' : ',';
      t = t.split(mil).join('').replace(dec, '.');
    } else if (virgules > 1) {
      const groupes = t.split(',');
      // 1,299,000 = milliers ; 1,299,00 = décimal final.
      t = groupes[groupes.length - 1].length === 2
        ? groupes.slice(0, -1).join('') + '.' + groupes[groupes.length - 1]
        : groupes.join('');
    } else if (points > 1) {
      const groupes = t.split('.');
      t = groupes[groupes.length - 1].length === 2
        ? groupes.slice(0, -1).join('') + '.' + groupes[groupes.length - 1]
        : groupes.join('');
    } else if (virgules === 1) {
      const [ent, frac] = t.split(',');
      if (frac.length === 5 && ent.length <= 3 && /^\d{3}\d{2}$/.test(frac))
        t = ent + frac.slice(0, 3) + '.' + frac.slice(3); // kr2,03720
      else if (frac.length === 3 && ent.length <= 3
          && ['GBP', 'USD', 'SEK', 'DKK', 'NOK', 'PLN'].includes(devise))
        t = ent + frac; // £1,299 / kr2,037 = milliers, pas 1,299
      else t = ent + '.' + frac;
    } else if (points === 1) {
      const [ent, frac] = t.split('.');
      // 1.299 (DE/PL milliers) ; un prix ne s'écrit pas avec 3 décimales.
      if (frac.length === 3 && ent.length <= 3) t = ent + frac;
    }
  }
  const n = parseFloat(t);
  return Number.isFinite(n) && n > 0 ? n : null;
}
function nextData(text) {
  const m = text.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  try { return m ? JSON.parse(m[1]) : null; } catch { return null; }
}
function blocsJsonLd(text) {
  const out = [];
  for (const m of text.matchAll(/application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try { out.push(JSON.parse(m[1])); } catch { /* bloc illisible : on passe */ }
  }
  return out;
}
// Pour les boutiques reconditionnées : le titre doit contenir le produit et
// le numéro de modèle cherché (iPhone 13 ≠ iPhone 16 suggéré à côté).
function correspondModele(titre, q) {
  const t = sansAccents(titre), mots = sansAccents(q).split(/[^a-z0-9]+/).filter(Boolean);
  const chiffres = mots.filter(w => /\d/.test(w));
  return (!mots[0] || t.includes(mots[0])) && chiffres.every(c => t.includes(c));
}

const decode = (s = '') => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&nbsp;/g, ' ').trim();


// --- Statut d'achat : « un achat est en cours sur cet article » (Leboncoin),
// réservé (Vinted…), vendu. Détecté seulement quand la source le donne
// (champ statut, badge, disponibilité), jamais deviné depuis le titre.
const LIBELLES_STATUT_ACHAT = {
  achat_en_cours: 'Achat en cours', reserve: 'Réservé', vendu: 'Vendu',
};
function statutDepuisTexte(texte, badgeSeulement = false) {
  if (!texte) return null;
  let morceaux = [String(texte)];
  if (/<[a-z][^>]*>/i.test(morceaux[0])) {
    // HTML : on ne regarde que les petits textes visibles (badges),
    // pas les descriptions qui racontent « vendu pour pièces » etc.
    morceaux = [...morceaux[0].matchAll(/>([^<]{2,80})</g)].map(m => m[1]);
    badgeSeulement = true;
  }
  for (const brut of morceaux) {
    const t = sansAccents(decode(brut)).replace(/\s+/g, ' ').trim();
    if (!t) continue;
    if (/(achat|transaction|paiement|commande) (est )?en cours|purchase in progress|sale pending|pending sale|verkauf lauft|acquisto in corso/.test(t))
      return 'achat_en_cours';
    const reserve = /^(article |item )?(reserve|reserved|reserviert|riservato|gereserveerd|varattu|reservado)\b/;
    const vendu = /^(article |item )?(vendu|sold|verkauft|venduto|verkocht|myyty|vendido)\b|^(vente|enchere) terminee\b|^(sold out|out of stock|currently unavailable|rupture de stock|indisponible|epuise|ausverkauft|nicht verfugbar|agotado|esaurito|uitverkocht|loppuunmyyty)\b|email me when it'?s back in stock|notify me when (it'?s )?back|prevenez[- ]moi (quand|des)|me prevenir (quand|des le retour)/;
    if (badgeSeulement) {
      if (reserve.test(t)) return 'reserve';
      if (vendu.test(t)) return 'vendu';
    } else {
      if (/\b(reserve|reserved|reserviert|riservato|gereserveerd|varattu|reservado)\b/.test(t)) return 'reserve';
      if (/\b(vendu|sold|verkauft|venduto|verkocht|myyty|vendido|soldout|outofstock)\b/.test(t)
          || /(vente|enchere) terminee/.test(t)) return 'vendu';
    }
  }
  return null;
}
function statutDepuisObjet(obj, profondeur = 0) {
  if (!obj || typeof obj !== 'object' || profondeur > 2) return null;
  for (const [cle, valeur] of Object.entries(obj)) {
    const k = sansAccents(cle).replace(/[^a-z]/g, '');
    if (valeur === true) {
      if (/^(reserved|isreserved|reservation)$/.test(k)) return 'reserve';
      if (/^(sold|issold|vendu)$/.test(k)) return 'vendu';
      if (/^(pending|purchaseinprogress|transactioninprogress|saleinprogress)$/.test(k))
        return 'achat_en_cours';
    }
    if (typeof valeur === 'string'
        && /(status|state|availability|transaction|payment|reserved|sold|pending|purchase|etatvente)/.test(k)) {
      const st = statutDepuisTexte(valeur.replace(/[_-]+/g, ' '));
      if (st) return st;
      const v = sansAccents(valeur);
      if (/inprogress|pending/.test(v.replace(/[^a-z]/g, ''))) return 'achat_en_cours';
    }
    if (valeur && typeof valeur === 'object'
        && /(status|state|transaction|payment|availability|offer)/.test(k)) {
      const st = statutDepuisObjet(valeur, profondeur + 1);
      if (st) return st;
    }
  }
  // Attributs façon Leboncoin : [{key, value, value_label}]
  if (Array.isArray(obj.attributes)) {
    for (const at of obj.attributes) {
      const st = statutDepuisTexte(at?.value_label || at?.value || '');
      if (st && /(statut|status|etat|vente|transaction)/.test(sansAccents(at?.key || ''))) return st;
    }
  }
  return null;
}
function statutAchatDe(o) {
  if (LIBELLES_STATUT_ACHAT[o.statutAchat]) return o.statutAchat;
  return statutDepuisTexte(o.statutTexte)
    || statutDepuisTexte(o.statutHtml)
    || statutDepuisObjet(o.statutBrut);
}

/* Photos partout (2.3.5) : une annonce garde TOUTES ses photos
   récupérables, nettoyées. La première s'affiche ; si elle casse au
   chargement, l'interface essaie les suivantes avant le repli propre.
   Jamais de placeholder/logo du site source pris pour une photo. */
function nettoyerPhoto(u) {
  if (!u || typeof u !== 'string') return null;
  let x = decode(u).trim().replace(/&amp;/g, '&').replace(/\\\//g, '/');
  if (x.startsWith('//')) x = 'https:' + x;
  if (!/^https?:\/\//i.test(x)) return null;
  if (/(placeholder|no[-_ ]?image|no[-_ ]?photo|sprite|logo|icon|favicon|blank|pixel|tracking|avatar|default[-_ ]?(image|photo))/i.test(x)) return null;
  return x;
}
function normaliserPhotos(a) {
  const brutes = [a.photo, ...(Array.isArray(a.photos) ? a.photos : []),
    a.image, ...(Array.isArray(a.images) ? a.images : [])]
    .map(x => nettoyerPhoto(typeof x === 'string' ? x
      : (x?.url || x?.src || x?.href || x?.cdnBaseUrl || x?._links?.thumbnail?.href || null)))
    .filter(Boolean);
  a.photos = [...new Set(brutes)].slice(0, 6);
  a.photo = a.photos[0] || null;
  return a;
}
/* Pastilles d'état (2.3.5) : seulement si le titre, la description ou
   l'état le disent CLAIREMENT. Rien d'inventé depuis la photo : un
   écran cassé ne se devine pas, il doit être écrit. Négations
   respectées (« pas de rayure » ne donne pas « Rayures »). */
function pastillesEtat(a) {
  const t = ' ' + sansAccents([a.titre, a.description, a.etat].filter(Boolean).join(' '))
    .replace(/['’]/g, ' ') + ' ';
  const trouve = (re) => { const m = t.match(re); if (!m) return false;
    const avant = t.slice(Math.max(0, m.index - 32), m.index);
    return !/(pas de|pas d|aucun|aucune|sans|non|jamais|ni)\s+(\w+\s+){0,2}$/.test(avant); };
  const regles = [
    ['Écran cassé', 'defaut', /(ecran|vitre|dalle)[^.]{0,24}(casse|fissure|brise|eclate)|(casse|fissure)[^.]{0,16}(ecran|vitre)|display ?(bruch|kaputt|defekt|gerissen|gesprungen|schaden)|bildschirm[^.]{0,20}(kaputt|gerissen|defekt|bruch)|glasbruch|frontglas (kaputt|gerissen)|cracked (screen|display|glass)|screen (crack|damage|broken)|broken (screen|display)|pantalla (rota|danada|quebrada)|cristal roto|schermo (rotto|danneggiato)|vetro rotto|scherm (kapot|gebroken|beschadigd)|gebroken scherm|zbity (ekran|wyswietlacz)|pekniety ekran|sprucken skarm|trasig skarm|naarmu (rikki|haljennut)|ecra (partido|rachado|quebrado)|tela (quebrada|rachada)/],
    ['Coque arrière cassée', 'defaut', /(coque arriere|dos|arriere)[^.]{0,24}(casse|fissure|brise)|ruckseite (kaputt|gerissen|gebrochen)|back ?(glass|cover)[^.]{0,16}(cracked|broken)|tapa trasera rota|retro (rotto|danneggiato)|achterkant (kapot|gebroken)/],
    ['Batterie à changer', 'defaut', /batterie[^.]{0,24}(a changer|hs|gonflee|morte|faible|ne tient plus)|akku (kaputt|defekt|schwach|muss getauscht)|battery (dead|faulty|needs replacing|swollen)|bateria (hinchada|defectuosa)|batteria (gonfia|da sostituire)/],
    ['Ne charge plus', 'defaut', /ne charge (plus|pas)|ladt nicht|does ?n.t charge|no carga|non carica|laadt niet/],
    ['Rayures visibles', 'defaut', /rayures? (visibles?|profondes?|sur l ecran|importantes?)|ecran raye|tres raye|starke kratzer|kratzer (auf|im) display|deep scratches|scratches on (the )?screen|rayones|graffi (evidenti|profondi)|krassen op|glebokie rysy/],
    ['Impacts / enfoncements', 'defaut', /\b(bosses?|coups? sur|enfonce|pocs?)\b/],
    ['Sans boîte', 'defaut', /sans (la )?boite|boite (perdue|absente|non fournie)|ohne (ovp|originalverpackung|verpackung)|no (original )?box|sin caja|senza scatola|zonder doos|bez pudelka/],
    ['Sans chargeur', 'defaut', /sans chargeur|chargeur (absent|non fourni|manquant)/],
    ['Manette manquante', 'defaut', /sans manette|manette (absente|non fournie|manquante)/],
    ['Taches', 'defaut', /\btaches?\b[^.]{0,20}(visible|sur|importante)/],
    ['Boîte d’origine', 'plus', /boite d origine|avec (la |sa )?boite|boite (incluse|fournie|d origine incluse)|\bovp\b|originalverpackung|original box|con caja|con scatola|met doos/],
    ['Facture fournie', 'plus', /facture (d achat |fournie|incluse|disponible|a l appui)|rechnung (vorhanden|dabei|inklusive)|invoice (included|available)|con factura|con fattura/],
    ['Garantie en cours', 'plus', /garantie (encore|constructeur|jusqu|en cours|valable)|garantie (bis|noch|vorhanden)|restgarantie|warranty (until|remaining)|con garantia|con garanzia/],
    ['Batterie neuve', 'plus', /batterie (neuve|remplacee|changee)/],
    ['Chargeur inclus', 'plus', /chargeur (inclus|fourni|d origine inclus)/],
    ['Comme neuf', 'plus', /comme neuf|etat neuf|jamais (utilise|servi)|neuf sous blister|sous blister|scelle|wie neu|neuwertig|like new|como nuevo|come nuovo|als nieuw/],
    ['Sans rayure', 'plus', /sans rayure|aucune rayure|pas de rayure|keine kratzer|ohne kratzer|no scratches|sin rayones|senza graffi|geen krassen/],
    ['Première main', 'plus', /premiere main|1ere main/],
    ['Pneus neufs', 'plus', /pneus neufs/],
    ['Révisé / entretenu', 'plus', /revision (faite|recente)|entretenu chez|carnet d entretien/],
  ];
  const out = [];
  for (const [label, type, re] of regles) {
    if (out.length >= 4) break;
    if (label === 'Sans boîte' && out.some(x => x.label === 'Boîte d’origine')) continue;
    if (label === 'Boîte d’origine' && /sans (la )?boite/.test(t)) continue;
    if (trouve(re)) out.push({ label, type });
  }
  return out;
}
/* Sélection : trois annonces différentes, et la Meilleure affaire /
   le Choix sûr ont une photo dès qu'une annonce sérieuse en a une
   (carte Meilleure affaire sans photo = bug ItZzz). Le petit prix
   reste le vrai moins cher sérieux, photo ou non. */
const DEFAUTS_GRAVES = ['Écran cassé', 'Coque arrière cassée', 'Batterie à changer', 'Ne charge plus'];
function defautGrave(a) {
  return (a.pastilles || pastillesEtat(a)).some(p => DEFAUTS_GRAVES.includes(p.label));
}
/* 4.8.0 intelligence des prix : le marché décide, pas une annonce
   isolée. Médiane + quartiles robustes ; un prix très au-dessus du
   marché (ex. 700 € quand tout est à 50 €) ne peut jamais devenir
   « meilleure affaire », « choix sûr » ni entrer dans le top 3
   rapport qualité-prix, même avec photo, bel état ou livraison.
   Les annonces au même prix sont des candidates différentes : avant,
   « reste = prix strictement supérieur au petit prix » écartait tous
   les 50 € et couronnait le 700 €. */
function statistiquesPrix(annonces) {
  const prix = (annonces || []).map(a => (typeof a === 'number' ? a : a?.prix))
    .filter(p => typeof p === 'number' && p > 0).sort((x, y) => x - y);
  if (!prix.length) return null;
  const quantile = (f) => {
    if (prix.length === 1) return prix[0];
    const pos = f * (prix.length - 1), bas = Math.floor(pos);
    return prix[bas] + (prix[Math.min(bas + 1, prix.length - 1)] - prix[bas]) * (pos - bas);
  };
  const med = quantile(0.5), q1 = quantile(0.25), q3 = quantile(0.75);
  const iqr = Math.max(0, q3 - q1);
  const ecarts = prix.map(p => Math.abs(p - med)).sort((x, y) => x - y);
  const mad = ecarts.length % 2 ? ecarts[(ecarts.length - 1) / 2]
    : (ecarts[ecarts.length / 2 - 1] + ecarts[ecarts.length / 2]) / 2;
  // Plafond sain : jamais sous 1,6x la médiane (marchés dispersés),
  // jamais au-delà de Q3 + 1,5 IQR quand le marché est resserré.
  // Marché à 50 EUR : plafond 80 EUR, un 700 EUR est aberrant, point.
  const plafond = Math.max(med * 1.6, Math.min(med * 3, q3 + 1.5 * iqr || med * 1.6));
  const plancher = iqr > 0
    ? Math.max(med * 0.15, Math.min(med * 0.6, q1 - 1.5 * iqr)) : med * 0.25;
  const sains = prix.filter(p => p >= plancher && p <= plafond);
  const medTronquee = sains.length ? sains[Math.floor(sains.length / 2)] : med;
  return { n: prix.length, min: prix[0], max: prix[prix.length - 1],
    mediane: med, medianeTronquee: medTronquee, q1, q3, iqr, mad, plafond, plancher,
    nbAberrants: prix.length - sains.length,
    fiable: prix.length >= 4 && (iqr / Math.max(1, med)) < 1.2,
    dispersion: med ? Math.round((iqr / med) * 100) / 100 : null };
}
function prixAberrantHaut(a, stats) {
  return !!(stats && stats.n >= 3 && a?.prix > stats.plafond
    && a.prix > stats.mediane * 1.6);
}
function scoreValeur(a, stats) {
  if (!a || !(a.prix > 0) || !stats) return -Infinity;
  if (a.vetoSanite?.recommandation) return -Infinity;
  if (prixAberrantHaut(a, stats)) return -Infinity;
  const refBrute = a.prixHabituel ?? a.prixReference;
  // Une référence individuelle gonflée ne bat jamais le marché :
  // elle est plafonnée à 1,25× la médiane observée.
  const ref = refBrute > 0 ? Math.min(refBrute, stats.mediane * 1.25)
    : stats.mediane;
  let score = (ref - a.prix) / Math.max(1, ref) * 100;
  score -= Math.max(0, (a.prix / stats.mediane - 1)) * 35;
  if (a.photo) score += 3; else score -= 25;
  if (estEtrangere(a)) score -= 20;
  if (a.livraison) score += 2;
  if (/tres bon|comme neuf|excellent/i.test(a.etat || '')) score += 4;
  else if (/bon etat/i.test(a.etat || '')) score += 2;
  if (defautGrave(a)) score -= 40;
  return score;
}
function topRapportQualitePrix(annonces, limite = 3) {
  const stats = statistiquesPrix(annonces);
  if (!stats) return [];
  const vus = new Set(), vendeursVus = new Set();
  return [...(annonces || [])]
    .filter(a => a && a.prix > 0 && !a.statutAchat && !a.hs && !a.tropCher
      && !a.prixSuspectVerifie && !a.vetoSanite?.recommandation
      && !(a.douteux && (a.confianceClassement ?? 1) < 0.5)
      && a.stock !== 'Rupture de stock' && !prixAberrantHaut(a, stats)
      && (stats.n < 4 || a.prix >= stats.plancher))
    .sort((x, y) => scoreValeur(y, stats) - scoreValeur(x, stats)
      || x.prix - y.prix)
    .filter(a => { const cle = a.url || (a.titre + '|' + a.prix);
      if (vus.has(cle)) return false; vus.add(cle);
      // Un même vendeur ne remplit pas le top 3 avec la même annonce.
      const vend = cleVendeur(a);
      if (vend) { const kv = vend + '|' + sansAccents(a.titre || '').slice(0, 40);
        if (vendeursVus.has(kv)) return false; vendeursVus.add(kv); }
      return true; })
    .slice(0, limite)
    .map(a => ({ annonce: a, score: Math.round(scoreValeur(a, stats)),
      ecartMedianePct: Math.round((1 - a.prix / stats.mediane) * 100),
      mediane: stats.mediane, plafond: Math.round(stats.plafond) }));
}
/* 4.8.0 moteur de raisonnement partagé par TOUS les outils
   (Analyser, Comparer, Demander, Photo, Remplir, Annonces du jour) :
   une référence n'est utilisée que si elle est cohérente avec le
   marché observé ; sinon elle est écartée et dite non fiable, au
   lieu d'afficher « neuf 4 €, +3550 % ». Les preuves web sont
   synthétisées (consensus / contradictions), jamais déversées. */
function nettoyerNomVendeur(nom) {
  let s = String(nom || '').replace(/\s+/g, ' ').trim()
    .replace(/\b(vendeur|seller|boutique|shop)\s*:\s*/gi, '');
  // « Jean Dupont Jean Dupont », « Jean Jean », lignes répétées.
  const moitie = Math.floor(s.length / 2);
  if (s.length % 2 === 0 && s.slice(0, moitie) === s.slice(moitie)) s = s.slice(0, moitie).trim();
  const mots = s.split(' '), dedup = [];
  for (const m of mots) if (dedup[dedup.length - 1]?.toLowerCase() !== m.toLowerCase()) dedup.push(m);
  s = dedup.join(' ');
  const pair = s.match(/^(.{3,40}?)\s+\1$/i);
  if (pair) s = pair[1];
  return s.slice(0, 60);
}
function referencePrixFiable(reference, prixAnnonce, annonces = []) {
  const ref = Number(reference);
  if (!(ref > 0)) return { fiable: false, valeur: null, raison: 'référence absente' };
  const stats = statistiquesPrix(annonces);
  const med = stats?.mediane || null;
  // Garde absolue : un produit complet à 80 EUR et plus n'a pas de
  // référence neuve à 4-20 EUR (accessoire, mensualité, lecture fausse).
  if (prixAnnonce >= 80 && ref < 20)
    return { fiable: false, valeur: null,
      raison: `référence écartée : ${Math.round(ref)} € est incohérent, ce ne peut pas être le prix neuf complet d’un produit vendu ${Math.round(prixAnnonce)} € en occasion` };
  if (stats?.n >= 4 && (ref < stats.q1 * 0.35 || ref > Math.max(stats.q3 * 3, stats.mediane * 6)))
    return { fiable: false, valeur: null,
      raison: `référence écartée : ${Math.round(ref)} € est hors de la fourchette du marché observé (${Math.round(stats.q1)}-${Math.round(stats.q3)} €)` };
  const base = med || prixAnnonce || null;
  if (base && ref < base * 0.3)
    return { fiable: false, valeur: null,
      raison: `référence écartée : ${Math.round(ref)} € est incohérent avec le marché observé (${Math.round(base)} €), probable accessoire, mensualité ou erreur de lecture` };
  if (base && ref > base * 6)
    return { fiable: false, valeur: null,
      raison: `référence écartée : ${Math.round(ref)} € est très au-dessus du marché observé (${Math.round(base)} €)` };
  if (prixAnnonce && ref < prixAnnonce * 0.2)
    return { fiable: false, valeur: null,
      raison: 'référence écartée : elle vaut moins du cinquième du prix de l’annonce, ce n’est pas le même produit complet' };
  return { fiable: true, valeur: ref, raison: 'cohérente avec le marché observé' };
}
function raisonnerPrix(prix, reference, annonces = []) {
  const controle = referencePrixFiable(reference, prix, annonces);
  if (!controle.fiable) return { ...controle, ecartPct: null,
    texte: controle.raison + '. Aucun pourcentage n’est donc calculé sur cette base.' };
  const ecartPct = Math.round((prix / controle.valeur - 1) * 100);
  if (Math.abs(ecartPct) > 300)
    return { fiable: false, valeur: null, ecartPct: null,
      raison: 'référence écartée : écart supérieur à 300 %, ce n’est pas le même produit complet',
      texte: 'Référence écartée : écart supérieur à 300 %, aucun pourcentage affiché.' };
  return { ...controle, ecartPct,
    texte: ecartPct <= 0 ? `${-ecartPct} % sous la référence fiable`
      : `${ecartPct} % au-dessus de la référence fiable` };
}
function prixReferenceMarche(annonces, mode = 'occasion') {
  const stats = statistiquesPrix(annonces);
  if (!stats) return { moinsCher: null, mediane: null, stats: null };
  const sains = (annonces || []).filter(a => a?.prix > 0
    && !prixAberrantHaut(a, stats)
    && (stats.n < 4 || a.prix >= stats.plancher));
  const pool = sains.length ? sains : (annonces || []).filter(a => a?.prix > 0);
  return { moinsCher: pool.length ? Math.min(...pool.map(a => a.prix)) : null,
    mediane: stats.mediane, stats, ecartes: (annonces || []).length - pool.length };
}
function synthesePreuves(resultats, sujet = '') {
  const propres = [], vus = new Set();
  for (const r of resultats || []) {
    const titre = String(r.titre || '').replace(/\s+/g, ' ').trim();
    const extrait = String(r.extrait || '').replace(/https?:\/\/\S+/g, '')
      .replace(/\s+/g, ' ').trim().slice(0, 300);
    const cle = sansAccents(titre + '|' + extrait.slice(0, 80));
    if (!titre || vus.has(cle)) continue;
    vus.add(cle); propres.push({ ...r, titre, extrait });
  }
  const prixLus = propres.flatMap(r =>
    [...(r.titre + ' ' + r.extrait).matchAll(/(\d{2,5}(?:[.,]\d{2})?)\s*€/g)]
      .map(m => parseFloat(m[1].replace(',', '.')))).filter(p => p > 0);
  const stats = prixLus.length >= 3
    ? statistiquesPrix(prixLus.map(prix => ({ prix }))) : null;
  const notes = propres.map(r => r.note).filter(Boolean);
  return { sources: propres.slice(0, 3), nbSources: propres.length,
    consensusPrix: stats ? Math.round(stats.mediane) : null,
    prixEcartes: stats ? prixLus.filter(p => p > stats.plafond || p < stats.plancher).length : 0,
    notes,
    texte: propres.length
      ? `Raisonnement sur ${propres.length} source(s) pertinente(s)${sujet ? ' pour ' + sujet : ''} : `
        + (stats ? `les prix cités convergent autour de ${Math.round(stats.mediane)} € (médiane, extrêmes écartés). ` : '')
        + (notes.length ? `Notes lues : ${[...new Set(notes)].join(', ')}. ` : '')
        + 'Le consensus est retenu, les contradictions sont signalées, et les résultats bruts ne sont pas recopiés.'
      : 'Aucune preuve web pertinente : l’analyse repose uniquement sur les annonces affichées, sans extrapolation.' };
}
/* 4.9.24 : annonces étrangères (titres/langues/sites hors France)
   déclassées : jamais en sélection ni en tête quand une annonce
   française avec photo existe. Capture du 2027-01-01 : PS5
   Digital, Subito Italie sans photo en « moins cher », 2dehands/
   Marktplaats à 600-650 € avec badge « bonne affaire ». */
const PLATEFORMES_ETRANGERES = new Set(['Marktplaats','Kleinanzeigen','Subito','OLX Portugal','CustoJusto','willhaben','Tori','DoneDeal','2dehands','2ememain']);
function estEtrangere(a) {
  if (!a) return false;
  if (PLATEFORMES_ETRANGERES.has(a.plateforme)) return true;
  if (a.paysCode && a.paysCode !== 'FR') return true;
  return /\((Italie|Belgique|Pays-Bas|Allemagne|Portugal|Autriche|Finlande|Irlande|Espagne)\)/.test(a.lieu || '');
}
function rangAffichage(a) { // 0 = FR+photo … 3 = étrangère sans photo
  return (estEtrangere(a) ? 2 : 0) + (a.photo ? 0 : 1);
}
function choisirSelection(parPrix, criteresChoixSur = []) {
  const disponibles = parPrix.filter(a => !a.statutAchat
    && a.stock !== 'Rupture de stock' && !a.hs && !a.prixSuspectVerifie
    && !a.vetoSanite?.recommandation
    && !(a.douteux && (a.confianceClassement ?? 1) < 0.5));
  if (disponibles.length) parPrix = disponibles;
  const abordables = parPrix.filter(a => !a.tropCher);
  if (abordables.length) parPrix = abordables;
  const saines = parPrix.filter(a => !defautGrave(a));
  if (saines.length) parPrix = saines;
  parPrix = [...parPrix].sort((x, y) => (x.prix ?? 1e9) - (y.prix ?? 1e9));
  const stats = statistiquesPrix(parPrix);
  const sains = parPrix.filter(a => !prixAberrantHaut(a, stats));
  const pool = sains.length ? sains : parPrix;
  const poolTrie = [...pool].sort((x,y)=>rangAffichage(x)-rangAffichage(y)||(x.prix??1e9)-(y.prix??1e9));
  const petit = poolTrie[0] || null;
  // Meilleure affaire = meilleur rapport qualité-prix du top 3,
  // hors petit prix, même prix accepté (autre annonce à 50 €).
  const top3 = topRapportQualitePrix(pool, 3);
  const meilleure = top3.map(x => x.annonce).find(a => a !== petit && a.photo)
    || poolTrie.find(a => a !== petit && a.photo)
    || top3.map(x => x.annonce).find(a => a !== petit && a.photo)
    || poolTrie.find(a => a !== petit) || null;
  let choix = null;
  for (const crit of criteresChoixSur) {
    choix = poolTrie.find(a => a !== petit && a !== meilleure && crit(a) && a.photo)
      || poolTrie.find(a => a !== petit && a !== meilleure && crit(a)) || null;
    if (choix) break;
  }
  if (!choix) choix = top3.map(x => x.annonce)
      .find(a => a !== petit && a !== meilleure && a.photo)
    || poolTrie.find(a => a !== petit && a !== meilleure && a.photo)
    || poolTrie.find(a => a !== petit && a !== meilleure) || null;
  return { bonPlanPetitPrix: petit, meilleureAffaire: meilleure,
    choixSur: choix, topRapportQualitePrix: top3,
    statistiquesPrix: stats };
}

// 3.2.0 : titres nettoyés partout (eBay collait « La page s'ouvre dans
// une nouvelle fenêtre ou un nouvel onglet » au titre, sans espace).
function nettoyerTitreAnnonce(titre) {
  return String(titre || '')
    .replace(/\s*La page s['’]ouvre dans une nouvelle fenêtre ou un nouvel onglet\.?/gi, '')
    .replace(/\s*Opens in a new window or tab\.?/gi, '')
    .replace(/\s*Öffnet in einem neuen Fenster oder Tab\.?/gi, '')
    .replace(/\s*Se abre en una ventana o pestaña nueva\.?/gi, '')
    .replace(/\s*Si apre in una nuova finestra o scheda\.?/gi, '')
    .replace(/\s*Opent in een nieuw venster of tabblad\.?/gi, '')
    .replace(/\s*Otwiera się w nowym oknie lub karcie\.?/gi, '')
    .replace(/^Nouvelle annonce\s*/i, '')
    .replace(/\s+/g, ' ').trim();
}
// 3.2.0 : détail annonce par annonce — boîtier/étui seul, écouteur seul,
// pièce détachée = Pièces ; complet affirmé = normal. On lit titre ET
// description, pas seulement le titre (exemple Soundcore P41i).
function pieceSeule(a) {
  const t = sansAccents([a.titre, a.description].filter(Boolean).join(' '))
    .replace(/['’]/g, ' ');
  const complet = /(complet|complete|avec (les |des |2 |deux )?ecouteurs|ecouteurs (inclus|fournis)|les deux ecouteurs|paire complete|ensemble complet|set complet|komplett|full set|complete set)/.test(t)
    && !/(sans ecouteurs|ecouteurs absents|sans les ecouteurs|no earbuds|ohne kopfhorer|boitier seul|etui seul)/.test(t);
  if (complet) return false;
  return /(boitier seul|etui seul|boitier de charge seul|etui de charge seul|charging case only|case only|nur ladecase|ladehulle allein|alleen oplaadcase|ecouteur (droit|gauche) (seul|unique)|oreillette (droite|gauche) (seule|unique)|single (right|left) earbud|right earbud only|left earbud only|piece detachee|pieces detachees|spare part|replacement part|ersatzteil|vendu sans (les )?ecouteurs|sans les ecouteurs|ecouteurs absents|no earbuds|ohne kopfhorer|boitier vide|etui vide|empty case)/.test(t);
}
function annonce(o) {
  return {
    titre: nettoyerTitreAnnonce(decode(String(o.titre || '').replace(/\\u([0-9a-f]{4})/gi, (_,h)=>String.fromCharCode(parseInt(h,16))))).slice(0, 160),
    prix: (typeof o.prix === 'number' && o.prix > 1) ? Math.round(o.prix * 100) / 100 : null,
    prixTotal: (typeof o.prixTotal === 'number' && o.prixTotal > 1) ? Math.round(o.prixTotal * 100) / 100 : null,
    plateforme: o.plateforme,
    type: o.type, // particuliers | reconditionne | specialise
    url: o.url,
    ...(() => { const tmp = normaliserPhotos({ photo: o.photo, photos: o.photos, image: o.image, images: o.images }); return { photo: tmp.photo, photos: tmp.photos }; })(),
    lieu: o.lieu || null,
    etat: o.etat || null,
    publieLe: o.publieLe || null,
    livraison: o.livraison ?? null,
    nouveau: !!o.nouveau,
    statutAchat: statutAchatDe(o), // achat_en_cours | reserve | vendu | null
    libelleStatut: LIBELLES_STATUT_ACHAT[statutAchatDe(o)] || null,
    description: o.description ? decode(o.description).slice(0, 220) : null,
    stock: o.stock || null,          // mode neuf, seulement si la source le dit
    fraisLivraison: (typeof o.fraisLivraison === 'number' && o.fraisLivraison >= 0)
      ? Math.round(o.fraisLivraison * 100) / 100 : null,
    neuf: !!o.neuf,
    pays: o.pays || null, paysCode: o.paysCode || null,
    devise: o.devise || null, deviseDetectee: o.deviseDetectee || null, deviseSymbole: o.deviseSymbole || null, vendeur: o.vendeur || null,
    prixOriginal: o.prixOriginal ?? null,
    tauxConversion: o.tauxConversion ?? null,
    livraisonFrance: o.livraisonFrance ?? null,
    avertissementPays: o.avertissementPays || null,
    segment: o.segment ? String(o.segment).slice(0, 600) : null,
    pastilles: pastillesEtat(o),
  };
}

// --- Vinted : lecture légère de la page catalogue publique (1 requête) ---
async function vinted(q, delai = TIMEOUT_MS) {
  // Page catalogue très lourde : on lit en flux et on s'arrête dès qu'on a
  // assez d'annonces (plus léger pour Vinted, plus rapide pour nous).
  const r = await fetch(
    `https://www.vinted.fr/catalog?search_text=${encodeURIComponent(q)}`,
    { headers: { 'user-agent': UA, 'accept-language': 'fr-FR,fr;q=0.9' },
      signal: AbortSignal.timeout(delai) });
  if (r.status !== 200) { await r.body?.cancel().catch(() => {});
    return { statut: 'bloque', code: r.status, annonces: [] }; }
  let text = '';
  const reader = r.body.getReader(), dec = new TextDecoder();
  while (text.length < 2_500_000) {
    const { done, value } = await reader.read();
    if (done) break;
    text += dec.decode(value, { stream: true });
    if ((text.match(/product-item-id-\d+--image--img/g) || []).length >= 30) break;
  }
  await reader.cancel().catch(() => {});
  const out = [], seen = new Set();
  const re = /<img src="([^"]+)" alt="([^"]+)"[^>]*data-testid="product-item-id-(\d+)--image--img"/g;
  let m;
  while ((m = re.exec(text)) && out.length < 30) {
    const [, photo, altRaw, id] = m;
    if (seen.has(id)) continue; seen.add(id);
    const alt = decode(altRaw);
    // alt = "Titre, marque: X, état: Y, 50.00 €, 53.20 €" (prix, prix avec protection)
    const prix = [...alt.matchAll(/([\d\s]+[.,]\d{2})\s*€/g)]
      .map(x => parseFloat(x[1].replace(/\s/g, '').replace(',', '.')));
    const titre = alt.split(', marque:')[0].split(/, état:/)[0];
    const etat = (alt.match(/état:\s*([^,]+)/) || [])[1] || null;
    // Badge « Réservé » / « Vendu » dans le reste de cette carte seulement
    // (on coupe au début de la carte suivante pour ne pas contaminer).
    const apres = text.slice(m.index, m.index + 3500);
    const autreCarte = [...apres.matchAll(/product-item-id-(\d+)/g)]
      .find((x) => x[1] !== id && x.index > 0);
    const segment = autreCarte ? apres.slice(0, autreCarte.index) : apres;
    const statutAlt = alt.split(',').map((part) => statutDepuisTexte(part, true)).find(Boolean);
    out.push(annonce({
      titre, prix: prix[0] ?? null, prixTotal: prix[1] ?? prix[0] ?? null,
      plateforme: 'Vinted', type: 'particuliers', etat, photo,
      statutAchat: statutAlt || null, statutHtml: segment,
      url: `https://www.vinted.fr/items/${id}`, livraison: true,
    }));
  }
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// --- 2ememain : page de recherche publique, données __NEXT_DATA__ ---
async function deuxiememain(q, delai = TIMEOUT_MS) {
  const slug = encodeURIComponent(q.toLowerCase().replace(/\s+/g, '-'));
  const { status, text } = await getText(`https://www.2ememain.be/q/${slug}/`);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const m = text.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return { statut: 'vide', annonces: [] };
  const listings = JSON.parse(m[1])?.props?.pageProps
    ?.searchRequestAndResponse?.listings || [];
  const out = listings.slice(0, 30).map(l => annonce({
    titre: l.title,
    prix: l.priceInfo?.priceCents ? l.priceInfo.priceCents / 100 : null,
    plateforme: '2ememain', type: 'particuliers', statutBrut: l,
    url: l.vipUrl ? `https://www.2ememain.be${l.vipUrl}` : `https://www.2ememain.be/q/${slug}/`,
    photos: l.imageUrls || [],
    lieu: l.location?.cityName || null,
    publieLe: l.date || null,
  })).filter(a => a.titre);
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// --- Reverb : API publique (spécialisé musique) ---
async function reverb(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://reverb.com/api/listings?query=${encodeURIComponent(q)}&per_page=20`,
    { accept: 'application/json', 'x-accept-version': '3.0' }, UA, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const d = JSON.parse(text);
  const mots = q.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const out = (d.listings || [])
    .filter(l => !mots.length || mots.some(w => (l.title || '').toLowerCase().includes(w)))
    .slice(0, 20).map(l => annonce({
      titre: l.title,
      prix: l.price?.amount ? parseFloat(l.price.amount) : null,
      plateforme: 'Reverb', type: 'specialise', statutBrut: l, statutTexte: l.state?.slug || l.state?.display_name || null,
      url: l._links?.web?.href || `https://reverb.com/item/${l.id}`,
      photos: (l.photos || []).map(ph => ph?._links?.thumbnail?.href || ph?._links?.large?.href),
      lieu: l.shop_location || null, etat: l.condition?.display_name || null,
      publieLe: l.created_at || null, livraison: true,
    }));
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// --- eBay : page publique, lue depuis le navigateur de ItZzz ---
async function ebayPage(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(`https://www.ebay.fr/sch/i.html?_nkw=${encodeURIComponent(q)}&_sop=10&LH_PrefLoc=1`, {}, UA, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const out = [];
  for (const li of doc.querySelectorAll('li.s-item, li.s-card')) {
    const lien = li.querySelector('a.s-item__link, a.s-card__link, a[href*="/itm/"]');
    const titreEl = li.querySelector('.s-item__title, .s-card__title');
    if (!lien || !titreEl) continue;
    const titre = titreEl.textContent.replace(/^Nouvelle annonce/i, '').trim();
    if (!titre || /shop on ebay/i.test(titre)) continue;
    const prix = prixFr(li.querySelector('.s-item__price, .s-card__price')?.textContent);
    const port = prixFr(li.querySelector('.s-item__shipping, .s-item__logisticsCost')?.textContent);
    const img = li.querySelector('img');
    const badge = li.querySelector('[class*="sold" i], .s-item__title--tagblock, .s-card__caption')?.textContent || '';
    out.push(annonce({
      titre, prix, prixTotal: prix != null ? prix + (port || 0) : null,
      statutTexte: badge, statutHtml: li.innerHTML,
      plateforme: 'eBay', type: 'particuliers', url: lien.href.split('?')[0],
      photo: img?.getAttribute('src') || img?.getAttribute('data-src') || null,
      lieu: li.querySelector('.s-item__location')?.textContent.replace(/^De\s+/i, '').trim() || null,
      etat: li.querySelector('.SECONDARY_INFO, .s-item__subtitle')?.textContent.trim() || null,
      livraison: port != null ? true : null,
    }));
    if (out.length >= 40) break;
  }
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

async function ebay(q, delai = TIMEOUT_MS) { return ebayPage(q, delai); }

// --- Leboncoin : visite réelle dans un onglet Chrome en arrière-plan ---
// 1.0.0 (28/12/2026) : le fetch depuis l'extension est bloqué par
// DataDome même dans le navigateur de ItZzz. Le service worker
// (background.js) ouvre la page de recherche publique dans un onglet
// inactif, lit __NEXT_DATA__ / les cartes du DOM, puis ferme l'onglet.
// Un seul onglet à la fois (file d'attente), aucun captcha résolu, aucun
// contournement agressif : si Leboncoin demande une vérification, état
// « bloque » honnête. Réutilisé par la recherche, les annonces du jour
// et « Analyser la page » (tous passent par rechercher()).
async function leboncoin(q, delai = 8000) {
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage)
    return { statut: 'erreur', code: null, annonces: [],
      note: 'Leboncoin se lit dans un onglet Chrome : extension requise.' };
  let r;
  try {
    r = await Promise.race([
      chrome.runtime.sendMessage({ type: 'searchee-leboncoin', q, delaiMs: delai }),
      // File d'attente + visite : marge au-delà du délai de la visite.
      new Promise((_, rej) => setTimeout(
        () => rej(new Error('Leboncoin répond trop lentement pour le moment.')), delai + 4000)),
    ]);
  } catch (e) {
    return { statut: 'lent', code: null, annonces: [],
      note: String(e?.message || e).slice(0, 120) };
  }
  if (!r || typeof r !== 'object')
    return { statut: 'erreur', code: null, annonces: [],
      note: 'Pas de réponse du service worker Searchee.' };
  const annonces = (r.annonces || []).map(a => annonce({
    titre: a.titre, prix: a.prix, plateforme: 'Leboncoin',
    type: 'particuliers', url: a.url, photo: a.photo || null,
    lieu: a.lieu || null, publieLe: a.publieLe || null,
    livraison: a.livraison ?? null, statutAchat: a.statutAchat || null,
  })).filter(a => a.titre && a.url);
  return { statut: annonces.length ? 'ok' : (r.statut || 'vide'),
    code: r.code ?? null, note: r.note || null, annonces: annonces.slice(0, 40) };
}

// --- TopAnnonces (groupe ParuVendu) : recherche publique ?q=, cartes HTML ---
async function topannonces(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://www.topannonces.fr/?q=${encodeURIComponent(q)}`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const out = [];
  for (const m of text.matchAll(/<a class="ta-carte" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const [, href, corps] = m;
    const titre = (corps.match(/ta-carte-titre">([^<]+)</) || [])[1];
    if (!titre) continue;
    out.push(annonce({
      titre, prix: prixFr((corps.match(/ta-carte-prix">([^<]+)</) || [])[1]),
      plateforme: 'TopAnnonces', type: 'particuliers', statutHtml: corps,
      url: `https://www.topannonces.fr${href}`,
      photo: decode((corps.match(/ta-carte-image[\s\S]*?<img src="([^"]+)"/) || [])[1] || '') || null,
      lieu: (corps.match(/ta-carte-commune">([^<]+)</) || [])[1] || null,
    }));
    if (out.length >= 30) break;
  }
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// --- Marktplaats (Pays-Bas, même famille que 2ememain) : __NEXT_DATA__ ---
async function marktplaats(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://www.marktplaats.nl/q/${encodeURIComponent(slug(q))}/`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const listings = nextData(text)?.props?.pageProps
    ?.searchRequestAndResponse?.listings || [];
  const out = listings.slice(0, 30).map(l => annonce({
    titre: l.title,
    prix: l.priceInfo?.priceCents ? l.priceInfo.priceCents / 100 : null,
    plateforme: 'Marktplaats', type: 'particuliers', statutBrut: l,
    url: l.vipUrl ? `https://www.marktplaats.nl${l.vipUrl}` : 'https://www.marktplaats.nl',
    photos: l.imageUrls || [],
    lieu: l.location?.cityName ? `${l.location.cityName} (Pays-Bas)` : 'Pays-Bas',
    publieLe: l.date || null,
  })).filter(a => a.titre);
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// --- Kleinanzeigen (Allemagne) : cartes HTML publiques ---
async function kleinanzeigen(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://www.kleinanzeigen.de/s-${encodeURIComponent(slug(q))}/k0`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const out = [];
  for (const m of text.matchAll(/<article[^>]*data-href="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)) {
    const [, href, corps] = m;
    const titre = (corps.match(/"title":"([^"]+)"/) || [])[1];
    if (!titre) continue;
    const texte = corps.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
    if (/\bGesuch\b/.test(texte)) continue; // « je cherche », pas une vente
    out.push(annonce({
      titre, prix: prixFr((texte.match(/([\d.]+)\s*€/) || [])[1]),
      plateforme: 'Kleinanzeigen', type: 'particuliers', statutHtml: corps,
      url: `https://www.kleinanzeigen.de${href}`,
      photo: (corps.match(/<img[^>]+src="([^"]+)"/) || [])[1] || null,
      lieu: (() => { const v = ((texte.match(/\b\d{5}\s+([A-ZÄÖÜ][\wäöüß -]{1,40})/) || [])[1] || '')
        .replace(/\s+(Heute|Gestern).*$/, '').trim();
        return v ? `${v} (Allemagne)` : 'Allemagne'; })(),
      livraison: texte.includes('Versand möglich'),
    }));
    if (out.length >= 30) break;
  }
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// --- Subito (Italie) : __NEXT_DATA__ initialState.items ---
async function subito(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://www.subito.it/annunci-italia/vendita/usato/?q=${encodeURIComponent(q)}`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const ads = nextData(text)?.props?.pageProps?.initialState?.items?.originalList || [];
  const out = ads.slice(0, 30).map(ad => annonce({
    titre: ad.subject,
    prix: parseFloat(ad.features?.['/price']?.values?.[0]?.key) || null,
    plateforme: 'Subito', type: 'particuliers', statutBrut: ad,
    url: ad.urls?.default || 'https://www.subito.it',
    photos: (ad.images || []).map(im => im?.cdnBaseUrl || im?.url || im?.uri || im?.path || (typeof im === 'string' ? im : null)),
    lieu: ad.geo?.town?.value ? `${ad.geo.town.value} (Italie)` : 'Italie',
    etat: ad.features?.['/item_condition']?.values?.[0]?.value || null,
    publieLe: ad.date || null,
    livraison: !!ad.features?.['/item_shipping_type'],
  })).filter(a => a.titre);
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// --- Selency (mobilier / design vintage) : cartes HTML /s/<recherche> ---
async function selency(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://www.selency.fr/s/${encodeURIComponent(slug(q))}`, {}, UA_HONNETE, delai);
  if (status === 404) return { statut: 'vide', annonces: [] };
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const out = [];
  for (const morceau of text.split('data-testid="card-product"').slice(1, 31)) {
    const titre = (morceau.match(/card-product-title">([^<]+)</) || [])[1];
    const href = (morceau.match(/href="(\/p\/[^"#]+)/) || [])[1];
    if (!titre || !href) continue;
    // Mobilier/design : si le titre ne parle pas de la recherche, ce n'est
    // pas un résultat (ex. « PS5 » ne doit pas remonter des canapés).
    if (!sansAccents(q).split(/[^a-z0-9]+/).filter(w => w.length >= 3)
      .some(w => sansAccents(titre).includes(w))) continue;
    out.push(annonce({
      titre, prix: prixFr((morceau.match(/product-price-value">([^<]+)</) || [])[1]),
      plateforme: 'Selency', type: 'specialise', statutHtml: morceau,
      url: `https://www.selency.fr${href}`,
      photo: decode((morceau.match(/https:\/\/images\.selency\.com\/[^" ]+/) || [])[0] || '') || null,
      livraison: true,
    }));
  }
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// --- Pamono (design / vintage) : recherche publique, cartes HTML ---
async function pamono(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://www.pamono.fr/catalogsearch/result/?q=${encodeURIComponent(q)}`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const out = [];
  for (const morceau of text.split('class="product-card"').slice(1, 31)) {
    const lien = morceau.match(/class="link-wrapper" href="([^"]+)" title="([^"]+)"/);
    if (!lien) continue;
    if (!sansAccents(q).split(/[^a-z0-9]+/).filter(w => w.length >= 3)
      .some(w => sansAccents(lien[2]).includes(w))) continue;
    out.push(annonce({
      titre: lien[2],
      prix: prixFr((morceau.match(/itemprop="price" content="([\d.]+)"/) || [])[1]),
      plateforme: 'Pamono', type: 'specialise', statutHtml: morceau, url: lien[1],
      photo: (morceau.match(/data-lazy="([^"]+)"/) || [])[1] || null,
      livraison: true,
    }));
  }
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// --- Audiofanzine (instruments) : petites annonces publiques ---
async function audiofanzine(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://fr.audiofanzine.com/petites-annonces/?q=${encodeURIComponent(q)}`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const liens = [...text.matchAll(/href="(\/[^"]*petites-annonces\/i\.\d+\.html)"/g)];
  let out = liens.slice(0, 40).map((m, i) => {
    const corps = text.slice(m.index, liens[i + 1]?.index ?? m.index + 6000);
    return annonce({
      titre: (corps.match(/playlist-row-title">([^<]+)</) || [])[1] || '',
      prix: prixFr((corps.match(/main-price">([^<]+)</) || [])[1]),
      prixTotal: prixFr((corps.match(/looper-amount">([^<]+)</) || [])[1]),
      plateforme: 'Audiofanzine', type: 'specialise', statutHtml: corps,
      url: `https://fr.audiofanzine.com${m[1]}`,
      photo: decode((corps.match(/<img src="(https:\/\/img\.audiofanzine\.com[^"]+)"/) || [])[1] || '') || null,
      lieu: (corps.match(/classified-place[^>]*>([^<]+)</) || [])[1]?.trim() || null,
      etat: (corps.match(/playlist-row-state-label">([^<]+)</) || [])[1] || null,
      publieLe: (corps.match(/time-posted">\s*·\s*([^<]+)</) || [])[1]?.trim() || null,
      livraison: corps.includes('Livraison possible'),
    });
  }).filter(a => a.titre);
  // Leur recherche est très large : si des titres correspondent vraiment,
  // on ne garde que ceux-là ; sinon (ex. « guitare ») on garde la liste du site.
  const mots = sansAccents(q).split(/[^a-z0-9]+/).filter(w => w.length >= 3);
  const pertinents = out.filter(a => mots.some(w => sansAccents(a.titre).includes(w)));
  if (pertinents.length >= 3) out = pertinents;
  return { statut: out.length ? 'ok' : 'vide', annonces: out.slice(0, 30) };
}

// --- refurbed (reconditionné) : recherche publique, cartes HTML ---
async function refurbed(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://www.refurbed.fr/search/?query=${encodeURIComponent(q)}`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const out = [];
  for (const morceau of text.split('data-test="product-tile"').slice(1, 41)) {
    const titre = (morceau.match(/href="\/p\/[^"]+"[^>]*>[\s\S]*?<h3[^>]*>\s*([^<]+?)\s*<\/h3>/) || [])[1]
      || (morceau.match(/alt="([^"]+)"/) || [])[1];
    const href = (morceau.match(/href="(\/p\/[^"]+)"/) || [])[1];
    if (!titre || !href || !correspondModele(titre, q)) continue;
    out.push(annonce({
      titre, prix: prixFr((morceau.match(/data-test="product-price">\s*([^<]+)</) || [])[1]),
      plateforme: 'refurbed', type: 'reconditionne', statutHtml: morceau,
      url: `https://www.refurbed.fr${href}`,
      photo: decode((morceau.match(/data-original="([^"]+)"/) || [])[1] || '') || null,
      etat: 'Reconditionné', livraison: true,
    }));
    if (out.length >= 20) break;
  }
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// --- EasyCash (occasion pro, testé/garanti) : recherche publique ---
async function easycash(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://bons-plans.easycash.fr/catalog/search?q=${encodeURIComponent(q)}`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const out = [], seen = new Set();
  for (const m of text.matchAll(/data-href="(https:\/\/bons-plans\.easycash\.fr\/[^"]+)"\s+data-layer-click="([^"]+)"/g)) {
    if (seen.has(m[1])) continue; seen.add(m[1]);
    let item = null;
    try { item = JSON.parse(decode(m[2]))?.ecommerce?.items?.[0]; } catch { /* on passe */ }
    if (!item?.item_name) continue;
    const apres = text.slice(m.index, m.index + 4000);
    out.push(annonce({
      titre: item.item_name, prix: parseFloat(item.price) || null,
      plateforme: 'EasyCash', type: 'reconditionne', url: m[1], statutHtml: apres,
      photo: decode((apres.match(/<img[^>]+src="([^"]+)"/) || [])[1] || '') || null,
      etat: 'Occasion testée', livraison: true,
    }));
    if (out.length >= 20) break;
  }
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// --- Apple Refurbished : page publique par famille, JSON-LD Product ---
// Interrogé seulement si la recherche parle d'un produit Apple.
async function appleRefurb(q, delai = TIMEOUT_MS) {
  const qBas = sansAccents(q);
  const famille = [['iphone', 'iphone'], ['ipad', 'ipad'], ['macbook', 'mac'],
    ['imac', 'mac'], ['mac', 'mac'], ['apple watch', 'watch'], ['airpods', 'airpods']]
    .find(([mot]) => qBas.includes(mot))?.[1];
  if (!famille) return { statut: 'vide', annonces: [],
    note: 'Apple reconditionné interrogé seulement pour un produit Apple.' };
  const { status, text } = await getText(
    `https://www.apple.com/fr/shop/refurbished/${famille}`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const out = blocsJsonLd(text)
    .filter(d => d?.['@type'] === 'Product' && correspondModele(d.name || '', q))
    .slice(0, 20).map(d => annonce({
      titre: d.name, prix: d.offers?.[0]?.price ?? null,
      plateforme: 'Apple reconditionné', type: 'reconditionne', url: d.url, statutTexte: d.offers?.[0]?.availability || null,
      photo: d.image || null, etat: 'Reconditionné Apple', livraison: true,
    }));
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// --- AutoScout24 (auto) : page publique marque/modèle, __NEXT_DATA__ ---
// Interrogé seulement si la recherche commence par une marque auto connue.
const MARQUES_AUTO = { peugeot: 'peugeot', renault: 'renault', citroen: 'citroen',
  volkswagen: 'volkswagen', vw: 'volkswagen', audi: 'audi', bmw: 'bmw',
  mercedes: 'mercedes-benz', toyota: 'toyota', dacia: 'dacia', fiat: 'fiat',
  ford: 'ford', opel: 'opel', nissan: 'nissan', hyundai: 'hyundai', kia: 'kia',
  tesla: 'tesla', mini: 'mini', jeep: 'jeep', seat: 'seat', skoda: 'skoda',
  volvo: 'volvo', mazda: 'mazda', honda: 'honda', suzuki: 'suzuki',
  porsche: 'porsche', alfa: 'alfa-romeo', ds: 'ds', cupra: 'cupra' };
async function autoscout24(q, delai = TIMEOUT_MS) {
  const mots = slug(q).split('-').filter(Boolean);
  const marque = MARQUES_AUTO[mots[0]];
  if (!marque) return { statut: 'vide', annonces: [],
    note: 'AutoScout24 interrogé seulement pour une marque de voiture (ex. Peugeot 208).' };
  const modele = mots.slice(1).join('-');
  const { status, text } = await getText(
    `https://www.autoscout24.fr/lst/${marque}${modele ? '/' + modele : ''}`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const listings = nextData(text)?.props?.pageProps?.listings || [];
  const out = listings.slice(0, 20).map(l => annonce({
    titre: [l.title, l.vehicle?.modelVersionInput].filter(Boolean).join(' '),
    prix: l.price?.priceRaw ?? null,
    plateforme: 'AutoScout24', type: 'specialise', statutBrut: l,
    url: l.url ? `https://www.autoscout24.fr${l.url}` : 'https://www.autoscout24.fr',
    photos: l.images || [],
    lieu: l.location?.city || null,
    etat: [l.tracking?.firstRegistration, l.tracking?.mileage
      ? `${l.tracking.mileage} km` : null].filter(Boolean).join(' · ') || null,
  })).filter(a => a.titre);
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// --- Etsy : pas encore lisible proprement depuis le navigateur ---
async function etsy() {
  return { statut: 'pas_encore', annonces: [],
    note: 'Etsy n’est pas encore lisible de façon fiable.' };
}

// --- 3e vague (28/12/2026) : sources publiques euro testées une à une ---
// 1 requête légère, User-Agent honnête, aucun login, aucun contournement.
// Écartées après test : Vestiaire/Wallapop (coquille vide), Depop/Gens de
// Confiance/GameCash/Quoka (403), ParuVendu/Geev/Troc/CertiDeal (pas de
// recherche texte lisible), Fnac/Darty (neuf, pas occasion), Ammareal/
// Vivastreet/Shpock (recherche ignorée), Delcampe (prix convertis $US).

// 2dehands (Belgique néerlandophone, même famille que 2ememain)
async function deuxdehands(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://www.2dehands.be/q/${encodeURIComponent(slug(q))}/`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const listings = nextData(text)?.props?.pageProps
    ?.searchRequestAndResponse?.listings || [];
  const out = listings.slice(0, 30).map(l => annonce({
    titre: l.title,
    prix: l.priceInfo?.priceCents ? l.priceInfo.priceCents / 100 : null,
    plateforme: '2dehands', type: 'particuliers', statutBrut: l,
    url: l.vipUrl ? `https://www.2dehands.be${l.vipUrl}` : 'https://www.2dehands.be',
    photos: l.imageUrls || [],
    lieu: l.location?.cityName ? `${l.location.cityName} (Belgique)` : 'Belgique',
    publieLe: l.date || null,
  })).filter(a => a.titre);
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// OLX Portugal : cartes HTML publiques (data-testid)
async function olxPortugal(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://www.olx.pt/ads/q-${encodeURIComponent(slug(q))}/`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const out = [];
  for (const m of text.matchAll(/aria-label="([^"]+)"[^>]*data-testid="card-title-link" href="([^"]+)"/g)) {
    const apres = text.slice(m.index, m.index + 6000);
    const prix = prixFr((apres.match(/data-testid="ad-price"[^>]*>([^<]+)</) || [])[1]);
    const avant = text.slice(Math.max(0, m.index - 4000), m.index);
    const photo = [...avant.matchAll(/<img[^>]+src="(https:[^"]+)"/g)].pop()?.[1] || null;
    out.push(annonce({
      titre: m[1], prix, plateforme: 'OLX Portugal', type: 'particuliers', statutHtml: apres,
      url: `https://www.olx.pt${decode(m[2]).split('?')[0]}`, photo,
      lieu: 'Portugal',
    }));
    if (out.length >= 30) break;
  }
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// CustoJusto (Portugal) : __NEXT_DATA__ listItems
async function custojusto(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://www.custojusto.pt/portugal?q=${encodeURIComponent(q)}`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const items = nextData(text)?.props?.pageProps?.listItems || [];
  const out = items.slice(0, 30).map(l => annonce({
    titre: l.title, prix: typeof l.price === 'number' ? l.price : null,
    plateforme: 'CustoJusto', type: 'particuliers', statutBrut: l,
    url: l.url ? `https://www.custojusto.pt${l.url}` : 'https://www.custojusto.pt',
    photo: l.imageFullURL || null,
    lieu: l.locationNames?.district ? `${l.locationNames.district} (Portugal)` : 'Portugal',
    publieLe: l.listTime || null,
  })).filter(a => a.titre);
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// willhaben (Autriche) : __NEXT_DATA__ searchResult
async function willhaben(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://www.willhaben.at/iad/kaufen-und-verkaufen/marktplatz?keyword=${encodeURIComponent(q)}`,
    {}, UA_HONNETE);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const ads = nextData(text)?.props?.pageProps?.searchResult
    ?.advertSummaryList?.advertSummary || [];
  const out = ads.slice(0, 30).map(ad => {
    const attr = {};
    for (const x of ad.attributes?.attribute || []) attr[x.name] = x.values?.[0];
    return annonce({
      titre: attr.HEADING || ad.description,
      prix: parseFloat(attr['PRICE/AMOUNT']) || null,
      plateforme: 'willhaben', type: 'particuliers', statutTexte: attr.AD_STATUS || attr.STATUS || null,
      url: attr.SEO_URL ? `https://www.willhaben.at/iad/${attr.SEO_URL}` : 'https://www.willhaben.at',
      photos: (ad.advertImageList?.advertImage || []).map(im => im?.mainImageUrl || im?.thumbnailImageUrl || im?.referenceImageUrl),
      photo: attr.IMAGE_URL || attr.image_url || ad.advertImageList?.advertImage?.[0]?.mainImageUrl || null,
      description: attr.HEADING && ad.description !== attr.HEADING ? ad.description : null,
      lieu: attr.LOCATION ? `${attr.LOCATION} (Autriche)` : 'Autriche',
      publieLe: attr.PUBLISHED_String || null,
      livraison: attr.p2penabled === 'true',
    });
  }).filter(a => a.titre);
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// Tori (Finlande) : JSON-LD ItemList de Product occasion
async function tori(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://www.tori.fi/recommerce/forsale/search?q=${encodeURIComponent(q)}`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const out = [];
  for (const bloc of blocsJsonLd(text)) {
    for (const el of bloc?.mainEntity?.itemListElement || []) {
      const p = el.item || el;
      if (!p?.name || !p?.url) continue;
      out.push(annonce({
        titre: p.name, prix: parseFloat(p.offers?.price) || null,
        plateforme: 'Tori', type: 'particuliers', url: p.url, statutTexte: p.offers?.availability || null,
        photo: p.image || null, lieu: 'Finlande', etat: 'Occasion',
      }));
      if (out.length >= 30) break;
    }
    if (out.length >= 30) break;
  }
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// DoneDeal (Irlande) : cartes HTML publiques
async function donedeal(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://www.donedeal.ie/all?words=${encodeURIComponent(q)}`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const out = [];
  for (const m of text.matchAll(/SearchCard-styled__Title[^>]*><a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)) {
    const apres = text.slice(m.index, m.index + 4000);
    const prix = prixFr((apres.match(/aria-label="Current price €([\d,]+)"/) || [])[1]?.replace(/,/g, ''));
    const metas = [...apres.matchAll(/MetaInfoItem[^>]*>([^<]+)</g)].map(x => x[1]);
    out.push(annonce({
      titre: m[2], prix, plateforme: 'DoneDeal', type: 'particuliers', statutHtml: apres,
      url: `https://www.donedeal.ie${decode(m[1]).split('?')[0]}`,
      lieu: metas[1] ? `${metas[1]} (Irlande)` : 'Irlande',
    }));
    if (out.length >= 30) break;
  }
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// Smaaart (reconditionné FR) : cartes PrestaShop publiques
async function smaaart(q, delai = TIMEOUT_MS) {
  const { status, text } = await getText(
    `https://smaaart.fr/recherche?controller=search&s=${encodeURIComponent(q)}`, {}, UA_HONNETE, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [] };
  const out = [];
  for (const morceau of text.split('product-miniature js-product-miniature').slice(1, 41)) {
    const titre = (morceau.match(/data-title="([^"]+)"/) || [])[1];
    const href = (morceau.match(/href="(https:\/\/smaaart\.fr\/[^"]+\.html)"/) || [])[1];
    if (!titre || !href || !correspondModele(titre, q)) continue;
    out.push(annonce({
      titre, prix: prixFr((morceau.match(/class="price"[^>]*>\s*([^<]+)</) || [])[1]),
      plateforme: 'Smaaart', type: 'reconditionne', statutHtml: morceau, url: href,
      photo: (morceau.match(/<img src="([^"]+)"/) || [])[1] || null,
      etat: 'Reconditionné', livraison: true,
    }));
    if (out.length >= 20) break;
  }
  return { statut: out.length ? 'ok' : 'vide', annonces: out };
}

// timeoutMs : délai propre au site. Court pour ceux qui bloquent souvent
// (inutile d'attendre) et les spécialisés souvent vides ; normal sinon.
// --- Sources de la maquette présentes mais pas encore lisibles proprement ---
// 1 requête légère vers la page publique de recherche, lecture JSON-LD
// générique si elle existe. Si le site bloque, demande un compte ou ne
// montre rien de lisible : état honnête, aucun contournement, pas de retry.
function annoncesJsonLdGeneriques(text, plateforme, type, base) {
  const out = [];
  const visiter = (n) => {
    if (!n || typeof n !== 'object' || out.length >= 30) return;
    if (Array.isArray(n)) { n.forEach(visiter); return; }
    if (n['@type'] === 'Product' && n.name && (n.url || n.offers)) {
      const offre = Array.isArray(n.offers) ? n.offers[0] : n.offers;
      const url = n.url ? (String(n.url).startsWith('http') ? n.url : base + n.url) : base;
      if (!out.some(a => a.url === url)) out.push(annonce({
        titre: n.name, prix: parseFloat(offre?.price) || null,
        plateforme, type, url, statutTexte: offre?.availability || null,
        photo: Array.isArray(n.image) ? n.image[0] : (n.image || null),
        etat: 'Occasion', livraison: true,
      }));
    }
    Object.values(n).forEach(visiter);
  };
  blocsJsonLd(text).forEach(visiter);
  return out;
}
async function sourcePasEncore(q, delai, { url, plateforme, type, base, note }) {
  const { status, text } = await getText(url, {}, UA, delai);
  if (status !== 200) return { statut: 'bloque', code: status, annonces: [], note };
  if (/login|connexion requise|connectez-vous|sign in/i.test(text.slice(0, 4000))
      && !text.includes('application/ld+json'))
    return { statut: 'bloque', code: status, annonces: [], note };
  const out = annoncesJsonLdGeneriques(text, plateforme, type, base);
  return out.length ? { statut: 'ok', annonces: out }
    : { statut: 'pas_encore', annonces: [], note };
}
async function facebookMarketplace(q, delai = TIMEOUT_MS) {
  return sourcePasEncore(q, delai, {
    url: `https://www.facebook.com/marketplace/search/?query=${encodeURIComponent(q)}`,
    plateforme: 'Facebook Marketplace', type: 'particuliers',
    base: 'https://www.facebook.com',
    note: 'Facebook Marketplace requiert un compte : lecture non disponible pour le moment.' });
}
async function vestiaire(q, delai = TIMEOUT_MS) {
  return sourcePasEncore(q, delai, {
    url: `https://fr.vestiairecollective.com/search/?q=${encodeURIComponent(q)}`,
    plateforme: 'Vestiaire Collective', type: 'particuliers',
    base: 'https://fr.vestiairecollective.com',
    note: 'Vestiaire Collective n’affiche pas ses annonces sur la page publique : lecture non disponible pour le moment.' });
}
async function paruvendu(q, delai = TIMEOUT_MS) {
  return sourcePasEncore(q, delai, {
    url: `https://www.paruvendu.fr/annonces/?q=${encodeURIComponent(q)}`,
    plateforme: 'ParuVendu', type: 'particuliers',
    base: 'https://www.paruvendu.fr',
    note: 'ParuVendu n’a pas de recherche texte lisible (TopAnnonces, même groupe, répond).' });
}
async function backmarket(q, delai = TIMEOUT_MS) {
  return sourcePasEncore(q, delai, {
    url: `https://www.backmarket.fr/fr-fr/search?q=${encodeURIComponent(q)}`,
    plateforme: 'Back Market', type: 'reconditionne',
    base: 'https://www.backmarket.fr',
    note: 'Back Market bloque temporairement la lecture automatique.' });
}
async function lacentrale(q, delai = TIMEOUT_MS) {
  return sourcePasEncore(q, delai, {
    url: `https://www.lacentrale.fr/recherche?query=${encodeURIComponent(q)}`,
    plateforme: 'La Centrale', type: 'specialise',
    base: 'https://www.lacentrale.fr',
    note: 'La Centrale bloque temporairement la lecture automatique (AutoScout24 couvre l’automobile).' });
}

const SOURCES = {
  leboncoin: { nom: 'Leboncoin', type: 'particuliers', fn: leboncoin, timeoutMs: 8000 },
  vinted: { nom: 'Vinted', type: 'particuliers', fn: vinted, timeoutMs: 2800 },
  ebay: { nom: 'eBay', type: 'particuliers', fn: ebay },
  '2ememain': { nom: '2ememain', type: 'particuliers', fn: deuxiememain },
  topannonces: { nom: 'TopAnnonces', type: 'particuliers', fn: topannonces },
  marktplaats: { nom: 'Marktplaats', type: 'particuliers', fn: marktplaats },
  kleinanzeigen: { nom: 'Kleinanzeigen', type: 'particuliers', fn: kleinanzeigen, timeoutMs: 1800 },
  subito: { nom: 'Subito', type: 'particuliers', fn: subito, timeoutMs: 1800 },
  selency: { nom: 'Selency', type: 'specialise', fn: selency, timeoutMs: 2200 },
  pamono: { nom: 'Pamono', type: 'specialise', fn: pamono, timeoutMs: 2200 },
  audiofanzine: { nom: 'Audiofanzine', type: 'specialise', fn: audiofanzine, timeoutMs: 2600 },
  reverb: { nom: 'Reverb', type: 'specialise', fn: reverb, timeoutMs: 2600 },
  autoscout24: { nom: 'AutoScout24', type: 'specialise', fn: autoscout24 },
  refurbed: { nom: 'refurbed', type: 'reconditionne', fn: refurbed },
  easycash: { nom: 'EasyCash', type: 'reconditionne', fn: easycash },
  apple: { nom: 'Apple reconditionné', type: 'reconditionne', fn: appleRefurb },
  etsy: { nom: 'Etsy', type: 'particuliers', fn: etsy },
  '2dehands': { nom: '2dehands', type: 'particuliers', fn: deuxdehands },
  olx: { nom: 'OLX Portugal', type: 'particuliers', fn: olxPortugal, timeoutMs: 3200 },
  custojusto: { nom: 'CustoJusto', type: 'particuliers', fn: custojusto, timeoutMs: 3200 },
  willhaben: { nom: 'willhaben', type: 'particuliers', fn: willhaben, timeoutMs: 3200 },
  tori: { nom: 'Tori', type: 'particuliers', fn: tori },
  donedeal: { nom: 'DoneDeal', type: 'particuliers', fn: donedeal },
  smaaart: { nom: 'Smaaart', type: 'reconditionne', fn: smaaart },
  facebook: { nom: 'Facebook Marketplace', type: 'particuliers', fn: facebookMarketplace, timeoutMs: 2000 },
  vestiaire: { nom: 'Vestiaire Collective', type: 'particuliers', fn: vestiaire, timeoutMs: 2000 },
  paruvendu: { nom: 'ParuVendu', type: 'particuliers', fn: paruvendu, timeoutMs: 2000 },
  backmarket: { nom: 'Back Market', type: 'reconditionne', fn: backmarket, timeoutMs: 2000 },
  lacentrale: { nom: 'La Centrale', type: 'specialise', fn: lacentrale, timeoutMs: 2000 },
};

function mediane(nums) {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}


// --- 1.2.0 : compréhension de la recherche ---
// Tech de marque = produit exact d'abord, jamais de copies ni de voisins
// dans les résultats principaux (ils vont en « Inclure aussi », optionnel).
// Art / meuble / design / vintage = pépites cachées : on cherche aussi les
// annonces non étiquetées qui pourraient correspondre (ex. Charles Dudouyt).
const MARQUES_TECH = ['xbox','playstation','ps5','ps4','ps3','nintendo','switch','iphone','ipad','macbook','imac','airpods','samsung','galaxy','pixel','logitech','steelseries','razer','corsair','hyperx','dyson','thermomix','nespresso','sony','bose','jbl','marshall','canon','nikon','fujifilm','gopro','steam deck','oculus','meta quest','apple watch','garmin','fitbit','lenovo','asus','msi','hp','dell','acer','huawei','xiaomi','oneplus','nothing','kindle','soundcore','anker','ps vita','game boy','gameboy'];
const DESIGNERS_PEPITES = [
  { cles: ['charles dudouyt','dudouyt','dudouit'], nom: 'Charles Dudouyt',
    requetes: ['meuble années 30 chêne massif','meuble années 40 chêne massif','buffet ancien chêne massif sculpté','chaise ancienne chêne massif pieds tournés','meuble art déco chêne massif','buffet chêne massif cercles concentriques','commode chêne massif sculptée années 40','fauteuil chêne massif paille tourné','tabouret chêne massif pieds tournés chapelet','table chêne massif pieds tournés ancienne','meuble chêne massif marqueterie géométrique','armoire chêne massif art déco sculptée','console chêne massif années 30','meuble rustique moderniste chêne massif'] },
  { cles: ['jean prouve','prouve','prouvé'], nom: 'Jean Prouvé',
    requetes: ['meuble industriel métal années 50','chaise métal bois années 50','bureau industriel ancien métal'] },
  { cles: ['charlotte perriand','perriand'], nom: 'Charlotte Perriand',
    requetes: ['meuble bois années 50 design','chaise bois paille années 50','tabouret bois design vintage'] },
  { cles: ['le corbusier','jeanneret'], nom: 'Le Corbusier / Jeanneret',
    requetes: ['fauteuil cuir tube chromé années 30','chaise bois cannage années 50','meuble moderniste années 30'] },
  { cles: ['jean royere','royere','royère'], nom: 'Jean Royère',
    requetes: ['fauteuil années 50 design français','meuble design français années 50','canapé vintage années 50'] },
  { cles: ['alvar aalto','aalto'], nom: 'Alvar Aalto',
    requetes: ['chaise bois courbé scandinave vintage','tabouret bois scandinave années 50','meuble scandinave vintage bois'] },
  { cles: ['charles eames','eames'], nom: 'Charles Eames',
    requetes: ['fauteuil lounge cuir vintage','chaise coque fibre vintage','meuble mid century vintage'] },
  { cles: ['pierre guariche','guariche'], nom: 'Pierre Guariche',
    requetes: ['chaise design français années 50','fauteuil années 50 design','meuble français années 50'] },
  { cles: ['mathieu mategot','matégot','mategot'], nom: 'Mathieu Matégot',
    requetes: ['meuble métal perforé vintage','table métal design années 50','chaise métal vintage design'] },
];
const MOTS_VINTAGE = ['meuble ancien','meubles anciens','art deco','art déco','vintage','brocante','antiquite','antiquité','designer','ebeniste','ébéniste','annees 30','années 30','annees 40','années 40'];
function inclureAussiPour(qSans) {
  const regles = [
    [/xbox series s/, ['Xbox Series X','Xbox One S','Xbox One X']],
    [/xbox series x/, ['Xbox Series S','Xbox One X','Xbox One S']],
    [/xbox one s/, ['Xbox One X','Xbox Series S','Xbox One']],
    [/xbox one/, ['Xbox Series S','Xbox Series X','Xbox 360']],
    [/\bps5\b|playstation 5/, ['PS4','PS5 Pro','PS4 Pro']],
    [/\bps4\b|playstation 4/, ['PS5','PS3','PS4 Pro']],
    [/switch lite/, ['Nintendo Switch','Nintendo Switch OLED','Nintendo Switch 2']],
    [/switch oled/, ['Nintendo Switch','Nintendo Switch Lite','Nintendo Switch 2']],
    [/nintendo switch/, ['Nintendo Switch OLED','Nintendo Switch Lite','Nintendo Switch 2']],
    [/airpods pro/, ['AirPods 4','AirPods Max','AirPods 3']],
    [/airpods max/, ['AirPods Pro','AirPods 4','Casque Sony']],
    [/airpods/, ['AirPods Pro','AirPods Max','AirPods 4']],
    [/iphone (\d+)/, null], // rempli plus bas
  ];
  for (const [re, liste] of regles) {
    const m = qSans.match(re);
    if (!m) continue;
    if (liste) return liste;
    const n = parseInt(m[1], 10);
    return [`iPhone ${n+1}`, `iPhone ${n-1}`, `iPhone ${n} Pro`].filter(x=>!/iPhone 0\b/.test(x));
  }
  return [];
}
function ageProduit(qSans) { return etatElectronique(qSans)?.texte || null; }

// --- 1.6.0 : description brève + filtres intelligents adaptés au produit ---
// Règles locales seulement, titres/offres lus : aucune spec inventée.
// Électronique : on dit clairement encore bien / commence à dater /
// très vieux obsolète, avec la raison simple, sans date incertaine.
const COULEURS_FILTRE = [
  ['Noir', /\b(noir|noire|black|jet black|midnight|graphite|anthracite)\b/],
  ['Blanc', /\b(blanc|blanche|white|blanc casse|ivoire|creme)\b/],
  ['Gris', /\b(gris|grise|grey|gray|silver)\b/],
  ['Bleu', /\b(bleu|bleue|blue|bleu nuit|marine|turquoise|cyan)\b/],
  ['Rouge', /\b(rouge|red|bordeaux|burgundy)\b/],
  ['Vert', /\b(vert|verte|green|kaki|olive)\b/],
  ['Jaune', /\b(jaune|yellow|dore|gold)\b/],
  ['Rose', /\b(rose|pink)\b/],
  ['Orange', /\b(orange|terracotta|rouille)\b/],
  ['Violet', /\b(violet|violette|purple|lilas|lavande)\b/],
  ['Marron', /\b(marron|brun|brune|brown|cognac|tan|camel|beige)\b/],
];
const MATIERES_FILTRE = ['cuir','velours','tissu','lin','coton','laine','bois massif','bois','chene','noyer','erable','metal','verre','marbre','rotin','cannage','plastique','ceramique'];
const MARQUES_FILTRE = ['Sony','Microsoft','Nintendo','Apple','Samsung','Soundcore','Anker','Logitech','SteelSeries','Razer','Bose','JBL','Dyson','Philips','HP','Canon','Epson','Brother','Lexmark','Lenovo','Asus','Dell','Xiaomi','Garmin','Ikea','Peugeot','Renault','Citroen','Volkswagen','Toyota'];

// --- 4.9.24 : gestion de la taille (vêtements et chaussures) ---
// Les sneakers/vêtements sans taille, ce n'est pas mis au point.
// On détecte la catégorie aussi sur les modèles connus
// (« Nike Dunk », « Jordan 1 », « Samba »…) et les articles courants,
// on extrait la taille seulement quand l'annonce la dit vraiment
// (jamais inventée), et le filtre taille/pointure est toujours
// proposé pour ces recherches, même avec peu de valeurs connues.
const RE_CHAUSSURES = /\b(chaussures?|baskets?|sneakers?|bottes?|bottines?|sandales?|mocassins?|escarpins?|talons?|derbies|richelieus?|pointure|nike dunk|dunk low|dunk high|air force|air jordan|jordan \d|new balance (530|550|574|9060|2002|990)|adidas (samba|gazelle|campus|superstar|stan smith|ultraboost)|samba og|converse|vans (old skool|authentic|sk8)|puma (suede|rs x|palermo)|asics gel|salomon xt|hoka (clifton|bondi)|on cloud|reebok (club c|classic leather)|dr martens|timberland (boots?|bottes?))\b/;
const RE_VETEMENT = /\b(vetements?|robes?|pantalons?|vestes?|manteaux?|jeans?|t shirts?|tee shirts?|pulls?|sweats?|hoodies?|jupes?|chemises?|shorts?|maillots?|doudounes?|blousons?|costumes?|tailleurs?|leggings?|polos?|gilets?|cardigans?|parkas?|trenchs?|combinaisons?|pyjamas?|soutien gorge|gants?|bonnets?|echarpes?|ceintures?|chaussettes?|sous vetements?|lingerie|smoking|impermeables?|coupe vent|survetements?|jogging|bermudas?|corsaires?|tuniques?|debardeurs?|crop top|body)\b/;
function categorieTaille(q = '') {
  const qs = ' ' + sansAccents(q).replace(/[^a-z0-9]+/g, ' ') + ' ';
  if (RE_CHAUSSURES.test(qs)) return 'pointure';
  if (RE_VETEMENT.test(qs)) return 'taille';
  return null;
}
const POINTURES_STANDARD = ['36','37','38','39','40','41','42','42,5','43','44','44,5','45','46','47'];
const TAILLES_STANDARD = ['XS','S','M','L','XL','XXL','36','38','40','42','44','46'];
function titreSans(a){ return ' ' + sansAccents([a.titre,a.etat,a.lieu].filter(Boolean).join(' ')).replace(/[^a-z0-9]+/g,' ') + ' '; }
function extraireAttributs(a, q=''){
  const t = titreSans(a), qs = sansAccents(q), at = {};
  const ajout = (id, v) => { if(v){ at[id] = at[id] || []; if(!at[id].includes(v)) at[id].push(v); } };
  for (const [nom,re] of COULEURS_FILTRE) if (re.test(t)) ajout('couleur', nom);
  // 4.3.9 : la RAM n'est pas du stockage (« 8 Go de mémoire »),
  // et 1000/1024 Go = 1 To (même valeur, un seul filtre).
  for (const m of t.matchAll(/\b(8|16|32|64|120|128|250|256|320|500|512|750|1000|1024|2000|2048)\s*(go|gb)\b(?!\s*(ram|de ram|memoire|de memoire))/g)) {
    const go = +m[1];
    ajout('stockage', go >= 1000 ? Math.round(go/1000)+' To' : go+' Go');
  }
  for (const m of t.matchAll(/\b(1|2|4)\s*(to|tb)\b/g)) ajout('stockage', m[1]+' To');
  const brut = ' ' + String(a.titre || '') + ' ';
  for (const m of t.matchAll(/\b(1[0-9]|[2-9][0-9]|1[0-9]{2})(?:[.,](\d))?\s*(pouces|inch)\b/g)) ajout('ecran', m[1]+(m[2]?','+m[2]:'')+' pouces');
  for (const m of brut.matchAll(/\b(1[0-9]|[2-9][0-9]|1[0-9]{2})(?:[.,](\d))?\s*(?:"|″|’’)/g)) ajout('ecran', m[1]+(m[2]?','+m[2]:'')+' pouces');
  const editions = [['Gen 3',/\bgen ?3\b/],['Gen 2',/\bgen ?2\b/],['2023',/\b2023\b/],['Sans fil',/\b(wireless|sans fil|wl)\b/],['Filaire',/\b(filaire|wired|usb)\b/],['AZERTY',/\bazerty\b/],['QWERTY',/\bqwerty\b/],['Édition limitée',/\b(edition limitee|limited edition)\b/]];
  if (/(ps5|playstation 5|ps4|playstation 4|switch)/.test(qs))
    editions.push(['Slim',/\bslim\b/],['OLED',/\boled\b/],['Lite',/\blite\b/],['Digital',/\b(digital|sans lecteur)\b/],['Lecteur de disque',/\b(lecteur de disque|disc edition|edition disque)\b/]);
  for (const [nom,re] of editions) if (re.test(t) && !qs.includes(sansAccents(nom))) ajout('edition', nom);
  for (const m of t.matchAll(/\b(\d{1,3})\s*(litres?|l)\b/g)) if(+m[1]>=2 && +m[1]<=600) ajout('capacite', m[1]+' L');
  for (const m of t.matchAll(/\b(\d{1,2})\s*kg\b/g)) ajout('capacite', m[1]+' kg');
  for (const m of t.matchAll(/\b(\d{2,4})\s*ml\b/g)) ajout('capacite', m[1]+' ml');
  for (const m of t.matchAll(/\b(\d{3,4})\s*wh\b/g)) ajout('batterie', m[1]+' Wh');
  for (const mat of MATIERES_FILTRE) if (t.includes(' '+mat+' ') || t.includes(' '+mat+'s ')) ajout('matiere', mat==='chene'?'Chêne':mat[0].toUpperCase()+mat.slice(1));
  for (const m of t.matchAll(/\b(\d{2,3})\s*x\s*(\d{2,3})(?:\s*x\s*(\d{2,3}))?\s*cm\b/g)) ajout('dimensions', m[1]+' × '+m[2]+(m[3]?' × '+m[3]:'')+' cm');
  if (/(lit|matelas|canape|table|bureau|armoire|buffet|commode|tapis)/.test(qs))
    for (const m of t.matchAll(/\b(\d{2,3})\s*x\s*(\d{2,3})\b(?!\s*cm)/g))
      if (+m[1] >= 50 && +m[2] >= 50) ajout('dimensions', m[1]+' × '+m[2]+' cm');
  for (const m of t.matchAll(/\b([1-6])\s*places?\b/g)) ajout('places', m[1]+' places');
  const catTaille = categorieTaille(q);
  if (catTaille === 'pointure') {
    for (const m of t.matchAll(/\b(?:pointure|taille|eu|fr)\s*(3[5-9]|4[0-9]|5[0-2])(?:[.,](5))?\b/g))
      ajout('pointure', m[1]+(m[2]?',5':''));
    // Plage ou double pointure annoncée (« 40 41 », « 42/43 » devenu
    // « 42 43 » après normalisation) : les deux sont proposées.
    for (const m of t.matchAll(/\b(3[6-9]|4[0-9]|5[0-2])\s+(3[6-9]|4[0-9]|5[0-2])\b/g))
      if (Math.abs(+m[1] - +m[2]) <= 2) { ajout('pointure', m[1]); ajout('pointure', m[2]); }
    // Pointure seule en fin de titre (« Nike Dunk Low Panda 42 »,
    // « Samba 42 5 » pour 42,5) : très fréquent sur Vinted/Leboncoin.
    const fin = t.trim().match(/\b(3[5-9]|4[0-9]|5[0-2])(?:\s(5))?$/);
    if (fin && !at.pointure) ajout('pointure', fin[1]+(fin[2]?',5':''));
    // Pointure seule juste avant un mot d'état (« Dunk 42 neuf »).
    if (!at.pointure) {
      const avant = t.match(/\b(3[6-9]|4[0-9]|5[0-2])\s+(neuf|neuve|neuves|occasion|tres bon etat|bon etat|comme neuf)\b/);
      if (avant) ajout('pointure', avant[1]);
    }
  }
  if (catTaille === 'taille') {
    for (const m of t.matchAll(/\btaille\s*(xxs|xs|s|m|l|xl|xxl|xxxl|3[4-9]|4[0-9]|5[0-6])\b/g))
      ajout('taille', m[1].toUpperCase());
    // « T.38 », « T38 » devenu « t 38 ».
    for (const m of t.matchAll(/\bt\s(3[4-9]|4[0-9]|5[0-6])\b/g)) ajout('taille', m[1]);
    // Jean : W32 L32 / 32/32 devenu « w32 l32 » ou « 32 32 ».
    for (const m of t.matchAll(/\bw\s?(2[4-9]|3[0-9]|4[0-4])\b/g)) ajout('taille', 'W' + m[1]);
    // Taille lettre seule en fin de titre ou avant l'état
    // (« Pull Nike M », « Robe Zara S neuf »).
    const finL = t.trim().match(/\b(xxs|xs|s|m|l|xl|xxl|xxxl)$/);
    if (finL && !at.taille) ajout('taille', finL[1].toUpperCase());
    if (!at.taille) {
      const avantL = t.match(/\b(xxs|xs|xl|xxl|xxxl)\s+(neuf|neuve|occasion|tres bon etat|bon etat|comme neuf)\b/);
      if (avantL) ajout('taille', avantL[1].toUpperCase());
    }
    // Taille nombre seule en fin de titre (« Robe Zara 38 »), hors jean
    // déjà en W : seulement si aucune taille lettre/W trouvée.
    if (!at.taille) {
      const finN = t.trim().match(/\b(3[4-9]|4[0-9]|5[0-6])$/);
      if (finN) ajout('taille', finN[1]);
    }
  }
  const vehicule = /(voiture|peugeot|renault|citroen|volkswagen|toyota|moto|bateau|voilier|scooter|velo electrique|trottinette)/.test(qs)
    || ['AutoScout24','La Centrale'].includes(a.plateforme);
  if (vehicule) for (const [nom,re] of [['Essence',/\bessence\b/],['Diesel',/\b(diesel|hdi|dci|tdi)\b/],['Hybride',/\b(hybride|hybrid|phev)\b/],['Électrique',/\b(electrique|electric|ev)\b/],['GPL',/\bgpl\b/]])
    if (re.test(t)) ajout('carburant', nom);
  const auto = vehicule;
  if (auto) for (const m of t.matchAll(/\b(19[8-9]\d|20[0-2]\d)\b/g)) ajout('annee', m[1]);
  for (const [nom,re] of [['Laser',/\blaser\b/],['Jet d’encre',/\b(jet d encre|inkjet|deskjet|pixma|ecotank)\b/],['Multifonction',/\b(multifonction|3 en 1|4 en 1|scan|scanner)\b/],['Bluetooth',/\bbluetooth\b/],['Réduction de bruit',/\b(reduction de bruit|anc|antibruit)\b/]])
    if (re.test(t)) ajout('technologie', nom);
  if (/(imprimante|enceinte|televiseur|tv|box|routeur)/.test(qs) && /\b(wifi|wi fi)\b/.test(t))
    ajout('technologie', 'Wi-Fi');
  for (const marque of MARQUES_FILTRE) if (t.includes(' '+sansAccents(marque)+' ')) ajout('marque', marque);
  ajout('plateforme', a.plateforme);
  if (a.neuf) { ajout('marchand', a.plateforme); ajout('pays', a.pays || 'France'); }
  return at;
}
const LIBELLES_FILTRES = { couleur:'Couleur', stockage:'Stockage', ecran:'Taille d’écran', edition:'Édition / version', capacite:'Capacité', matiere:'Matière', dimensions:'Dimensions', places:'Places', pointure:'Pointure', taille:'Taille', carburant:'Carburant', annee:'Année', technologie:'Technologie', batterie:'Batterie', marque:'Marque', marchand:'Marchand', pays:'Pays', plateforme:'Site' };
function filtresIntelligents(annonces, q='', mode='occasion'){
  const qs = sansAccents(q);
  const permis = (id) => {
    if (id==='pointure') return categorieTaille(q) === 'pointure';
    if (id==='taille') return categorieTaille(q) === 'taille'
      || /(casque|bague|selle|ski|surf)/.test(qs);
    if (id==='places') return /(canape|sofa|tente|siege|voiture|table)/.test(qs);
    if (id==='dimensions') return /(canape|sofa|table|bureau|armoire|buffet|commode|lit|matelas|tapis|aquarium|surf|ski|voilier|bateau|piano|chaise|fauteuil|lampe|miroir)/.test(qs);
    if (id==='matiere') return /(canape|sofa|fauteuil|chaise|table|meuble|buffet|commode|armoire|bureau|veste|manteau|sac|bague|bijou|selle|robe|tapis|chaussure)/.test(qs);
    if (id==='carburant') return /(voiture|peugeot|renault|citroen|volkswagen|toyota|moto|bateau|voilier)/.test(qs);
    if (id==='annee') return /(voiture|peugeot|renault|citroen|volkswagen|toyota|moto|velo|bateau|voilier|vinyle|livre)/.test(qs);
    if (id==='capacite') return /(refrigerateur|frigo|lave|four|chauffe|ballon|climatiseur|machine|aquarium|tente|poussette|parfum|cafe)/.test(qs);
    if (id==='batterie') return /(velo|trottinette|drone|batterie)/.test(qs);
    if (id==='ecran') return /(ecran|moniteur|televiseur|tv|portable|laptop|macbook|tablette|ipad|drone|camera|appareil)/.test(qs);
    if (id==='stockage') return /(iphone|galaxy|pixel|smartphone|telephone|ps5|ps4|playstation|xbox|switch|macbook|ordinateur|portable|tablette|ipad|disque|ssd|drone|camera|appareil)/.test(qs);
    return true;
  };
  const ordre0 = mode==='neuf'
    ? ['marchand','pays','couleur','stockage','ecran','edition','capacite','batterie','matiere','dimensions','places','pointure','taille','technologie','marque','carburant','annee']
    : ['plateforme','couleur','stockage','ecran','edition','capacite','batterie','matiere','dimensions','places','pointure','taille','carburant','annee','technologie','marque'];
  let ordre = ordre0.filter(permis);
  // 4.9.24 : la taille/pointure passe en premier quand elle concerne
  // la recherche, c'est le critère qui décide pour ces produits.
  const catTailleF = categorieTaille(q);
  if (catTailleF) ordre = [catTailleF, ...ordre.filter(id => id !== catTailleF)];
  const out = [];
  for (const id of ordre){
    const compte = new Map();
    for (const a of annonces) for (const v of (a.attributs?.[id] || [])) compte.set(v, (compte.get(v)||0)+1);
    // Présent seulement si les résultats offrent un vrai choix.
    // Exception taille/pointure : toujours proposé pour ces
    // recherches, avec les tailles courantes même à 0 annonce
    // précise (les annonces sans taille restent affichées).
    const estTaille = id === catTailleF;
    if (compte.size < 2 && !estTaille) continue;
    if (estTaille)
      for (const v of (id === 'pointure' ? POINTURES_STANDARD : TAILLES_STANDARD))
        if (!compte.has(v)) compte.set(v, 0);
    if (id==='marque' && identiteRecherche(q).precise) continue;
    if (id==='edition' && [...compte.values()].filter(n=>n>=2).length < 1) continue;
    let valeurs = [...compte.entries()].map(([valeur,nb])=>({valeur,nb}));
    // 4.3.9 : pas de mur de valeurs uniques quand il y a beaucoup
    // de résultats (filtre illisible, choix sans intérêt).
    if (annonces.length >= 20 && valeurs.length > 6 && !estTaille)
      valeurs = valeurs.filter(v => v.nb >= 2);
    if (valeurs.length < 2) continue;
    const NUMERIQUES = ['stockage','ecran','capacite','batterie','annee','pointure','places','dimensions'];
    const nombreDe = (v) => { const n = String(v).match(/[\d]+(?:[.,]\d+)?/);
      let x = n ? parseFloat(n[0].replace(',','.')) : 0;
      if (/\bTo\b/.test(v)) x *= 1000; if (/\bL\b/.test(v)) x *= 1000; return x; };
    const RANG_TAILLE = { XXS:0, XS:1, S:2, M:3, L:4, XL:5, XXL:6, XXXL:7 };
    valeurs = valeurs
      .sort((x,y)=> id === 'taille'
        ? ((RANG_TAILLE[x.valeur] ?? 10 + nombreDe(x.valeur)) - (RANG_TAILLE[y.valeur] ?? 10 + nombreDe(y.valeur)))
        : NUMERIQUES.includes(id)
        ? nombreDe(x.valeur)-nombreDe(y.valeur) || y.nb-x.nb
        : y.nb-x.nb || String(x.valeur).localeCompare(String(y.valeur),'fr',{numeric:true}))
      .slice(0, ['plateforme','marchand','pays'].includes(id) ? 80 : estTaille ? 24 : 14); // Site/Marchand/Pays : jamais tronqués
    if (estTaille || valeurs.reduce((n,v)=>n+v.nb,0) >= 2) out.push({ id, label: LIBELLES_FILTRES[id], valeurs, nbTotal: annonces.length });
  }
  return out.slice(0,10);
}
function annoterAttributs(liste, q){ for (const a of liste) a.attributs = extraireAttributs(a, q); return liste; }
// Obsolescence électronique : niveau clair + raison simple, jamais de
// date de fin de mises à jour inventée.
function etatElectronique(qSans){
  const tres = (r)=>({niveau:'tres-vieux', texte:'Très vieux / obsolète : '+r});
  const date = (r)=>({niveau:'commence-dater', texte:'Commence à dater : '+r});
  const bien = (r)=>({niveau:'encore-bien', texte:'Encore bien aujourd’hui : '+r});
  if (/\b(ps1|ps2|ps3|playstation [123]|xbox 360|wii|game ?boy|ps vita|nintendo ds|3ds)\b/.test(qSans))
    return tres('génération remplacée depuis longtemps : les jeux et services récents ne sont plus pris en charge. À réserver au rétro, et non comme machine principale.');
  if (/\b(ps4|playstation 4|xbox one)\b/.test(qSans))
    return date('la PS5 et les Xbox Series ont pris la relève ; les nouveautés y arrivent en priorité. Elle reste très adaptée pour accéder à un large catalogue à prix réduit.');
  if (/\b(ps5|playstation 5|xbox series|switch 2)\b/.test(qSans))
    return bien('génération actuelle ou récente : les jeux et services actuels sont conçus pour elle.');
  if (/switch (lite|oled)?\b/.test(qSans) && /nintendo|switch/.test(qSans))
    return date('la Switch 2 est disponible : la première Switch conserve un catalogue très important, mais les nouveautés migreront progressivement.');
  const iphone = qSans.match(/iphone\s*(\d{1,2})\b/);
  if (iphone){ const n=+iphone[1];
    if (n<=10) return tres('plusieurs générations de retard : écran, photo et batterie sont nettement en retrait par rapport aux modèles actuels, et les applications finissent par ne plus être prises en charge.');
    if (n<=13) return date('des modèles plus récents ont pris la relève ; photo et batterie sont en retrait. Il reste utilisable au quotidien si la batterie est en bon état.');
    return bien('modèle récent, encore largement adapté à un usage quotidien.');
  }
  const galaxy = qSans.match(/galaxy s(\d{1,2})\b/);
  if (galaxy){ const n=+galaxy[1];
    if (n<=10) return tres('plusieurs générations de retard : mises à jour et photo sont nettement en retrait par rapport aux modèles actuels.');
    if (n<=21) return date('des modèles plus récents ont pris la relève. Il reste utilisable si la batterie et l’écran sont en bon état.');
    return bien('modèle récent, encore largement adapté.');
  }
  if (/\b(airpods (1|2)|airpods premiere|airpods deuxieme)\b/.test(qSans))
    return tres('la batterie des écouteurs est souvent usée à cet âge, et les modèles plus récents sont nettement supérieurs en son et en autonomie.');
  if (/\b(soundcore p41i|soundcore|anker)\b/.test(qSans) && /\bp41i\b/.test(qSans))
    return bien('modèle récent d’écouteurs sans fil, sans obsolescence : vérifiez l’autonomie annoncée et l’état du boîtier.');
  if (/apex pro|g915|g pro x|blackwidow|huntsman/.test(qSans)) return bien('clavier gaming récent, sans obsolescence : la génération (Gen 3 pour l’Apex Pro TKL) et la disposition des touches comptent davantage que l’âge.');
  const annee = qSans.match(/\b(20[0-2]\d)\b/);
  if (annee && /(macbook|imac|iphone|ipad|pc portable|ordinateur)/.test(qSans)){ const y=+annee[1];
    if (y<=2018) return tres('machine ancienne : les mises à jour, la batterie et la connectique finissent par limiter l’usage.');
    if (y<=2021) return date('des modèles plus récents ont pris la relève ; batterie et performances sont en retrait.');
    return bien('modèle récent, encore adapté.');
  }
  return null;
}
const DESCRIPTIONS_CONNUES = [
  [/\bps4\b|playstation 4/, 'Console de salon Sony, très large catalogue de jeux à prix réduit en occasion. Vérifiez si la manette est incluse, ainsi que la capacité du disque et le bruit du ventilateur.'],
  [/\bps5\b|playstation 5/, 'Console de salon Sony de génération actuelle, jeux récents et chargement rapide. Vérifiez s’il s’agit de la version avec lecteur de disque ou digitale, et si la manette est incluse.'],
  [/xbox series s/, 'Console Microsoft compacte, pensée pour le dématérialisé et le Game Pass. Sans lecteur de disque : les jeux sont téléchargés.'],
  [/xbox series x/, 'Console Microsoft la plus puissante de sa génération, avec lecteur de disque. Vérifiez la manette et la capacité de stockage.'],
  [/switch lite/, 'Nintendo Switch portable uniquement, manettes intégrées. Idéale en voyage, mais sans jeu sur téléviseur.'],
  [/switch oled/, 'Nintendo Switch avec un écran OLED de meilleure qualité, portable et sur téléviseur. Vérifiez les Joy-Con et le dock.'],
  [/nintendo switch/, 'Console Nintendo portable et sur téléviseur, très large catalogue familial. Vérifiez les Joy-Con, le dock et l’état de l’écran.'],
  [/apex pro tkl/, 'Clavier gaming SteelSeries Apex Pro TKL, format compact sans pavé numérique, switches magnétiques OmniPoint réglables. Vérifiez s’il s’agit de la Gen 3 ou de l’ancien modèle 2023, sans fil ou filaire, et la disposition AZERTY ou QWERTY.'],
  [/apex pro/, 'Clavier gaming SteelSeries Apex Pro, switches magnétiques OmniPoint réglables. Vérifiez le format (TKL, Mini ou grand format), la génération et la disposition AZERTY ou QWERTY.'],
  [/g915/, 'Clavier gaming Logitech G915, fin et sans fil. Vérifiez la disposition AZERTY ou QWERTY et l’état de la batterie.'],
  [/soundcore p41i/, 'Écouteurs sans fil Soundcore (Anker) avec boîtier de charge qui peut également servir de chargeur de téléphone, selon les annonces. Bon rapport qualité-prix ; vérifiez l’autonomie et les embouts fournis.'],
  [/airpods pro/, 'Écouteurs Apple avec réduction de bruit, particulièrement adapté à un iPhone. Vérifiez l’autonomie réelle et l’état du boîtier.'],
  [/airpods/, 'Écouteurs sans fil Apple, particulièrement adapté à un iPhone. Vérifiez l’autonomie réelle, le boîtier et les embouts.'],
  [/iphone \d+/, 'Smartphone Apple : la photo, l’écran et la batterie font la différence selon l’état. Vérifiez la santé de la batterie, Face ID et le stockage.'],
  [/charles dudouyt|dudouyt/, 'Mobilier français des années 30-40, souvent chêne massif, pieds tournés en chapelet et motifs sculptés. De nombreuses annonces ne mentionnent pas son nom : la signature au dos fait foi.'],
  [/canape cuir/, 'Canapé en cuir : confort et patine, mais l’état du cuir est déterminant (craquelures, assise affaissée). Vérifiez les dimensions, le nombre de places et la livraison avant de vous décider.'],
  [/canape/, 'Canapé : vérifiez les dimensions exactes, le nombre de places, l’état de l’assise et la possibilité de livraison.'],
  [/imprimante/, 'Imprimante : le coût réel est celui des cartouches ou du toner. Laser pour un usage texte important, jet d’encre pour la couleur et la photo ; vérifiez le Wi-Fi et le recto-verso si vous en avez besoin.'],
  [/guitare/, 'Guitare : vérifiez l’état du manche, des frettes et de l’électronique, et demandez si un étui est inclus.'],
  [/peugeot 208|renault clio|citroen c3/, 'Citadine française répandue, pièces faciles à trouver. Vérifiez l’année, le kilométrage, le carburant et le contrôle technique.'],
];
function descriptionProduit(q, annonces=[], mode='occasion'){
  const qs = sansAccents(q).trim();
  const analyse = analyserRequete(q);
  const age = etatElectronique(qs);
  const connue = DESCRIPTIONS_CONNUES.find(([re])=>re.test(qs));
  const idnDesc = identiteRecherche(q);
  const precis = analyse.tech || analyse.pepites || !!modeleConnu(q) || /\d/.test(qs) || !!connue
    || idnDesc.precise || (idnDesc.categories.length && (idnDesc.marques.length || idnDesc.tokens.length >= 2))
    || MARQUES_FILTRE.some(m=>qs.includes(sansAccents(m)));
  if (!precis && !connue) return null;
  let texte = connue ? connue[1] : null;
  if (!texte){
    // Repli honnête, construit depuis les annonces : on ne devine pas de specs.
    const couleurs = [...new Set(annonces.flatMap(a=>a.attributs?.couleur||[]))].slice(0,4);
    const stockages = [...new Set(annonces.flatMap(a=>a.attributs?.stockage||[]))].slice(0,4);
    const details = [stockages.length?'stockages vus : '+stockages.join(', '):'', couleurs.length?'couleurs vues : '+couleurs.join(', '):''].filter(Boolean).join(' · ');
    const catDesc = idnDesc.categories[0] || '';
    const CONSEILS = {
      guitare:'Vérifiez manche, frettes, électronique et étui inclus.',
      montre:'Vérifiez mouvement, révision, bracelet et authenticité.',
      parfum:'Vérifiez contenance, concentration et flacon plein ou entamé.',
      lego:'Vérifiez set complet, notice, boîte et pièces manquantes.',
      carte:'Vérifiez édition, langue, état des bords et gradation éventuelle.',
      moto:'Vérifiez année, kilométrage, entretien et carte grise.',
      voilier:'Vérifiez coque, gréement, moteur, place de port et papiers.',
      piano:'Vérifiez accord, mécanique, touches et coût du transport.',
      vinyle:'Vérifiez pressage, état du disque et de la pochette.',
      drone:'Vérifiez batteries, hélices, crashs et réglementation.',
      frigo:'Vérifiez volume, froid réel, joints et dimensions de passage.',
      refrigerateur:'Vérifiez volume, froid réel, joints et dimensions de passage.',
      four:'Vérifiez dimensions d’encastrement, pyrolyse et accessoires.',
      climatiseur:'Vérifiez puissance, type split ou mobile et installation.',
      perceuse:'Vérifiez batteries, chargeur, mandrin et couple.',
      tondeuse:'Vérifiez batterie, fil ou sans fil, lames et surface couverte.',
      poussette:'Vérifiez pliage, roues, harnais et âge de l’enfant.',
      siege:'Vérifiez norme, groupe, fixation Isofix et accident éventuel.',
      tente:'Vérifiez places réelles, étanchéité, arceaux et montage.',
      ski:'Vérifiez taille, fixations, semelles et carres.',
      surf:'Vérifiez longueur, volume, pains et réparations.',
      planche:'Vérifiez longueur, volume, état et réparations.',
      selle:'Vérifiez taille, arçon, cuir et adaptation au cheval.',
      aquarium:'Vérifiez volume, fuites, filtration, éclairage et meuble.',
      plante:'Vérifiez taille, racines, parasites et pot inclus.',
      bague:'Vérifiez métal, poinçon, taille et pierres.',
      lunette:'Vérifiez modèle, verres, branches et étui.',
      casque:'Vérifiez taille, norme, date et chute éventuelle.',
      trottinette:'Vérifiez autonomie réelle, batterie, freins et pneus.',
      skateboard:'Vérifiez plateau, trucks, roues et roulements.',
      machine:'Vérifiez système de capsules ou grain, détartrage et fuites.',
      cafe:'Vérifiez système de capsules ou grain, détartrage et fuites.',
      chaussure:'Vérifiez pointure, usure des semelles et authenticité.',
      robe:'Vérifiez taille, matière, longueur et état.',
      sac:'Vérifiez matière, fermetures, coins et authenticité.',
      velo:'Vérifiez taille du cadre, batterie, moteur et freins.',
      appareil:'Vérifiez obturateur, capteur, objectif et accessoires.',
      camera:'Vérifiez capteur, objectif, batteries et accessoires.',
    };
    texte = analyse.tech
      ? `Produit électronique précis. Comparez l’état, accessoires inclus et prix total avant de choisir${details?' ('+details+')':''}.`
      : `${CONSEILS[catDesc] || 'Comparez l’état, dimensions, accessoires inclus et prix total avant de choisir.'}${details?' ('+details+')':''}`;
  }
  if (age) texte += ' ' + age.texte;
  else if (analyse.tech) texte += ' Âge exact du modèle non confirmé ici : vérifiez sa date de sortie et les mises à jour avant d’acheter, afin d’éviter un modèle obsolète.';
  return { titre: q.trim(), texte, ageNiveau: age?.niveau || (analyse.tech?'inconnu':null), ageTexte: age?.texte || null };
}

function analyserRequete(q) {
  const intention = normaliserRequete(q);
  const qNet = intention.requeteNettoyee;
  const qSans = sansAccents(qNet);
  const designer = DESIGNERS_PEPITES.find(d => d.cles.some(c => qSans.includes(sansAccents(c))));
  const vintage = MOTS_VINTAGE.some(m => qSans.includes(sansAccents(m)));
  const tech = MARQUES_TECH.some(m => new RegExp(`(^|[^a-z0-9])${m.replace(/ /g, '\\s+')}([^a-z0-9]|$)`).test(qSans));
  let pepites = null;
  if (designer) pepites = { nom: designer.nom, requetes: requetesPoussee(designer), profil: profilDesigner(designer.nom), references: referencesDesigner(designer.nom) };
  else if (!tech && vintage) pepites = { nom: qNet.trim(), requetes: requetesPoussee(null, qNet), profil: profilDesigner(null), references: referencesDesigner(qNet) };
  return { tech, vintage, pepites, inclureAussi: inclureAussiPour(qSans), ageTexte: ageProduit(qSans),
    precise: intention.precise, generique: intention.generique,
    intention, budgetMax: intention.budgetMax, budgetMin: intention.budgetMin,
    exclusions: intention.exclusions, variantes: intention.variantes,
    typeProduit: intention.typeProduit, requeteNettoyee: qNet };
}
// Mots qui disent que l'annonce n'est PAS le produit cherché (tech).
const PAS_LE_PRODUIT = ['jeu','jeux','game pass','abonnement','compte','code de telechargement','code digital','dlc','skin','sticker','autocollant','coque','housse','etui','support','stand','ventilateur','refroidisseur','batterie','cable','chargeur seul','adaptateur','boite seule','boite vide','notice','manuel','pour pieces','hs','defectueux','ne fonctionne pas','a reparer','reparation','manette seule','controller only','lot de jeux','figurine','poster','t-shirt','casquette','sac de transport','protection ecran','verre trempe','station de charge','dock seul','joy-con seul','volant','casque seul','micro seul','carte cadeau','gift card'];
const JEUX_CONNUS = /(tetris|pac ?man|football manager|\bfm 2[0-9]\b|sports? manager|farming simulator|euro truck|flight simulator|age of empires|civilization|total war|crusader kings|europa universalis|hearts of iron|stellaris|cities skylines|planet (zoo|coaster)|two point|transport fever|railway empire|snowrunner|mudrunner|assetto corsa|efootball|pro evolution|\bpes 2[0-9]\b|top spin|pro cycling|super smash|smash bros|dark souls|bloodborne|sekiro|fallout|skyrim|elder scrolls|wolfenstein|dishonored|warhammer|tony hawk|riders republic|trackmania|hot wheels|fifa|ea sports fc|ea fc|\bfc 2[0-9]\b|call of duty|\bcod\b|\bgta\b|grand theft|minecraft|fortnite|god of war|gran turismo|forza|\bhalo\b|assassin|elden ring|cyberpunk|red dead|zelda|mario kart|pokemon|animal crossing|the witcher|hogwarts|spider-?man|ratchet|horizon forbidden|last of us|uncharted|battlefield|apex legends|rocket league|fall guys|overwatch|diablo|starfield|baldur|astro bot|silent hill|demon'?s souls|stellar blade|black myth|final fantasy|resident evil|tekken|street fighter|mortal kombat|nba 2k|wwe 2k|just dance|\bsonic\b|crash bandicoot|spyro|helldivers|death stranding|ghost of (tsushima|yotei)|returnal|sackboy|\bkena\b|\bstray\b|it takes two|overcooked|lego (star wars|harry|marvel|batman|jurassic)|star wars (outlaws|jedi)|dragon age|kingdom come|indiana jones|\bdoom\b|persona|yakuza|like a dragon|metaphor|lies of p|suicide squad|avatar frontiers|f1 2[0-9]|\bwrc\b|tour de france|rugby|tennis world|pga tour|mlb the show|roblox|genshin|warzone|destiny 2|rainbow six|ghost recon|far cry|watch dogs|the crew|need for speed|nfs|dirt|grid legends|motogp|super mario|luigi|kirby|metroid|fire emblem|xenoblade|pikmin|splatoon|\barms\b|ring fit|nintendo switch sports|everybody 1-2|princess peach|paper mario|mario party|mario vs|donkey kong)/;
function tokensModele(q) {
  return sansAccents(q).split(/[^a-z0-9]+/).filter(w => w.length >= 2 && !['de','la','le','les','avec','pour','console'].includes(w));
}
// --- 1.7.0 : identité stricte du modèle ---
// Principal = modèle exact uniquement. Un autre modèle de la même marque
// (Logitech G613 quand on cherche G915, iPhone 13 Pro quand on cherche
// iPhone 13, PS5 Pro quand on cherche PS5) n'est JAMAIS principal : il va
// dans « Autres modèles ». Recherche générique (clavier, imprimante,
// canapé cuir) : catégorie principale, regroupée par modèle à l'affichage.
const MOTS_CATEGORIE = new Set(['clavier','keyboard','souris','mouse','casque','headset','ecouteurs','earbuds','imprimante','printer','multifonction','console','telephone','smartphone','tablette','ordinateur','pc','portable','laptop','ecran','moniteur','guitare','canape','sofa','table','chaise','fauteuil','buffet','commode','armoire','bureau','lampe','velo','voiture','aspirateur','cafetiere','montre','enceinte','camera','drone','trottinette','chaussures','baskets','sneakers','robe','pantalon','veste','manteau','jean','pull','miroir','tapis','meuble','meubles','machine','appareil','objectif','micro','enceintes','haut','parleur','four','lave','linge','vaisselle','refrigerateur','frigo','televiseur','tv','jeu','jeux','societe','manette','coque','housse','etui','chargeur','cable','support','cartouche','toner','accessoire','accessoires']);
const MARQUES_CONNUES = new Set(['logitech','steelseries','razer','corsair','hyperx','soundcore','anker','sony','bose','jbl','marshall','apple','samsung','xiaomi','huawei','oneplus','nothing','google','pixel','nintendo','microsoft','xbox','playstation','hp','canon','epson','brother','lexmark','lenovo','asus','dell','acer','msi','dyson','philips','rowenta','tefal','moulinex','nespresso','thermomix','garmin','fitbit','canon','nikon','fujifilm','gopro','ikea','peugeot','renault','citroen','volkswagen','toyota','fender','gibson','yamaha','keychron','ducky','wooting','glorious','keychron','endgame','pulsar','zowie','benq','lg','aoc','iiyama','viewsonic','sennheiser','audio','technica','beyerdynamic','shure','rode','elgato','streamdeck','oculus','meta','valve','steam','kindle','kobo','airpods','iphone','ipad','macbook','imac','galaxy','switch','ps5','ps4','ps3','ps2','ps1']);
const MOTS_DESCRIPTIFS = new Set(['gaming','gamer','mecanique','bluetooth','sans','fil','wireless','rgb','azerty','qwerty','noir','noire','blanc','blanche','gris','grise','bleu','bleue','rouge','vert','verte','jaune','rose','orange','violet','marron','beige','cuir','velours','tissu','lin','coton','laine','bois','massif','chene','noyer','metal','verre','marbre','rotin','ancien','ancienne','vintage','occasion','neuf','neuve','pas','cher','bon','etat','tres','comme','avec','pour','de','la','le','les','du','des','un','une','et','en','a','au','aux','sur','annees','annee','ans','pouces','go','to','gb','tb','litres','litre','kg','cm','mm','places','place','laser','jet','encre','wifi','wi','fi','electrique','essence','diesel','hybride','automatique','manuelle','rond','ronde','carre','rectangulaire','grand','grande','petit','petite','haut','basse','profond','convertible','angle','droit','gauche','fixe','reglable','pliable','electrique','numerique','argentique','optique','zoom','grand','angle','stabilise','waterproof','etanche','sport','running','ville','route','electrique','assistance']);

// 2.3.0 : vocabulaire général élargi après essai sur 50 thèmes très
// différents. Une catégorie connue n'est jamais un « modèle » : « montre
// automatique », « robe été », « tente camping » sont des recherches
// génériques réfléchies, pas des modèles exacts imaginaires.
['montre','sac','parfum','lego','carte','moto','voilier','bateau','piano','lampe','tapis','livre','vinyle','disque','frigo','refrigerateur','climatiseur','clim','perceuse','tondeuse','poussette','siege','tente','ski','surf','planche','canne','selle','aquarium','plante','bague','bijou','lunette','skateboard','skate','longboard','cafe','chaussure','basket','sneaker','ecouteur','enceinte','aspirateur','guitare','velo','trottinette','casque','robe','jupe','chemise','sweat','chapeau','gant','botte','sandale','bijoux','collier','bracelet','boucle','pendentif','valise','sacoche','portefeuille','ceinture','echarpe','bonnet','maillot','combinaison','veste','manteau','pantalon','jean','pull','tshirt','short','legging','pyjama','sous','vetement','jouet','peluche','figurine','puzzle','jeu','console','manette','clavier','souris','ecran','moniteur','televiseur','enceinte','amplificateur','platine','microphone','objectif','trepied','flash','batterie','chargeur','cable','adaptateur','disque','ssd','memoire','processeur','carte','graphique','boitier','ventilateur','radiateur','climatisation','chauffe','ballon','chaudiere','poele','cheminee','four','plaque','hotte','lave','seche','congelateur','cave','cafetiere','bouilloire','grille','mixeur','blender','robot','cuisine','aspirateur','nettoyeur','perceuse','visseuse','scie','ponceuse','meuleuse','debroussailleuse','tronconneuse','taille','haie','souffleur','karcher','nettoyeur','piscine','spa','trampoline','toboggan','balanfoire','poussette','landau','berceau','lit','matelas','sommier','couette','oreiller','drap','serviette','rideau','store','volet','porte','fenetre','escalier','parquet','carrelage','peinture','papier','peint','outil','coffret','echelle','echafaudage','remorque','caravane','camping','car','van','fourgon','utilitaire','camion','scooter','quad','jet','ski','paddle','kayak','canoe','bateau','voilier','moteur','hors','bord','annexe','bouée','bouee','gilet','sauvetage','peche','chasse','equitation','cheval','poney','chien','chat','oiseau','poisson','rongeur','terrarium','cage','niche','laisse','collier','harnais','museliere','gamelle','litiere','arbre','griffoir'].forEach(w=>MOTS_CATEGORIE.add(w));
['dior','chanel','guerlain','lego','pokemon','nike','adidas','puma','new','balance','vans','converse','ray','ban','oakley','seiko','tissot','casio','swatch','rolex','omega','cartier','quechua','decathlon','cybex','chicco','bebe','confort','husqvarna','gardena','bosch','makita','dewalt','milwaukee','ryobi','black','decker','karcher','rowenta','moulinex','tefal','seb','philips','braun','oral','dyson','shark','irobot','roborock','ecovacs','samsung','lg','whirlpool','electrolux','brandt','fagor','smeg','miele','siemens','neff','aeg','beko','indesit','hotpoint','candy','haier','hisense','tcl','thomson','grundig','panasonic','toshiba','sharp','jvc','pioneer','denon','marantz','yamaha','onkyo','harman','kardon','bose','jbl','sonos','marshall','fender','gibson','epiphone','squier','ibanez','cort','taylor','martin','kawai','roland','korg','casio','nord','moog','arturia','native','instruments','dji','parrot','autel','gopro','insta360','canon','nikon','sony','fujifilm','olympus','lumix','leica','hasselblad','sigma','tamron','samyang','viltrox','peugeot','renault','citroen','dacia','volkswagen','audi','bmw','mercedes','toyota','honda','nissan','hyundai','kia','ford','opel','fiat','alfa','romeo','jeep','land','rover','volvo','skoda','seat','cupra','mini','smart','tesla','yamaha','honda','kawasaki','suzuki','ducati','triumph','ktm','harley','davidson','beneteau','jeanneau','hanse','bavaria','dufour','lagoon','fountaine','pajot','zodiac','bombard','quicksilver','bayliner','sea','ray','rossignol','salomon','atomic','head','dynastar','elan','volkl','fischer','k2','burton','dc','quiksilver','billabong','ripcurl','oneill','mystic','ion','north','duotone','cabrinha','f-one','naish','gaastra','seiko','citizen','orient','longines','tissot','hamilton','certina','mido','rado','tag','heuer','breitling','iwc','panerai','hublot','audemars','piguet','patek','philippe','vacheron','constantin','jaeger','lecoultre','zenith','oris','tudor','grand','seiko'].forEach(w=>MARQUES_CONNUES.add(w));
['ete','hiver','printemps','automne','design','persan','berbere','oriental','encastrable','robot','camping','main','auto','equitation','automatique','quartz','connectee','connecte','mecanique','electrique','thermique','hybride','essence','diesel','manuel','manuelle','pliant','pliable','gonflable','rigide','souple','leger','legere','compact','compacte','portable','fixe','mobile','split','monobloc','reversible','inverter','pyrolyse','catalyse','chaleur','tournante','vapeur','induction','vitroceramique','gaz','bois','granules','pellet','fioul','solaire','geothermie','aerothermie','cuir','tissu','velours','lin','coton','laine','soie','satin','dentelle','jean','denim','polaire','nylon','polyester','elastique','impermeable','respirant','chaud','froid','frais','sec','humide','ancien','ancienne','antique','vintage','retro','moderne','contemporain','scandinave','industriel','rustique','campagne','boheme','minimaliste','luxe','premium','haut','gamme','entree','milieu','professionnel','amateur','debutant','confirme','expert','enfant','bebe','adulte','homme','femme','fille','garcon','mixte','unisexe','grand','petit','moyen','large','etroit','long','court','haut','bas','profond','epais','fin','leger','lourd','solide','resistant','durable','ecologique','bio','naturel','synthetique','artificiel','veritable','authentique','original','copie','replique','imitation','occasion','neuf','reconditionne','renove','restaure','patine','use','abime','casse','defectueux','hs','pour','pieces','a','reparer','fonctionnel','teste','garanti','facture','boite','notice','accessoires','complet','incomplet','lot','pack','bundle','set','kit','ensemble','paire','double','simple','triple','quadruple','x2','x3','x4','or','argent','plaque','dore','argente'].forEach(w=>MOTS_DESCRIPTIFS.add(w));

const MOTS_VARIANTE = new Set(['pro','max','plus','mini','lite','oled','ultra','fe','tkl','tenkeyless','xl','se','neo','edge','fold','flip','air','studio','elite','core','prime','advanced','x','s','e','v2','v3','gen2','gen3']);
const SYNONYMES_CATEGORIE = {
  imprimante: ['imprimante','multifonction','printer','stampante','drucker','skrivare','drukarka','deskjet','envy','pixma','ecotank','laserjet','officejet','expression','maxify','workforce','dcp','mfc','hl','uprint','smart','tank'],
  clavier: ['clavier','keyboard','tastatur','teclado','tastiera'],
  souris: ['souris','mouse','maus','raton'],
  casque: ['casque','headset','headphones','kopfhorer'],
  ecouteurs: ['ecouteurs','earbuds','true','wireless','airpods','buds'],
  canape: ['canape','sofa'],
  aspirateur: ['aspirateur','vacuum','staubsauger'],
  guitare: ['guitare','guitar','gitarre'],
  velo: ['velo','bike','bicicleta','fahrrad'],
  ecran: ['ecran','moniteur','monitor','bildschirm','pantalla','ecra','schermo','scherm','display','g master','odyssey','predator','ultragear'],
  moniteur: ['moniteur','ecran','monitor','bildschirm','pantalla','ecra','schermo','scherm','display'],
  telephone: ['telephone','smartphone','iphone','galaxy','pixel'],
  smartphone: ['smartphone','telephone','iphone','galaxy','pixel'],
  montre: ['montre','watch','smartwatch'],
  enceinte: ['enceinte','speaker','haut'],
  camera: ['camera','appareil','gopro'],
  table: ['table'], chaise: ['chaise','chair'], fauteuil: ['fauteuil','armchair'],
  meuble: ['meuble','buffet','commode','armoire','table','chaise','fauteuil','bureau'],
};
Object.assign(SYNONYMES_CATEGORIE, {
  frigo:['frigo','refrigerateur'], refrigerateur:['refrigerateur','frigo'],
  vinyle:['vinyle','disque','33','tours','lp'], disque:['disque','vinyle','33','tours'],
  skateboard:['skateboard','skate'], skate:['skate','skateboard'],
  surf:['surf','board'], planche:['planche','board','surf','skate'],
  selle:['selle'], equitation:['equitation','cheval'],
  tente:['tente'], camping:['camping'],
  ski:['ski','skis'], chaussure:['chaussure','basket','sneaker','pointure','jordan','dunk','samba','gazelle','converse','force'],
  lunette:['lunette','lunettes'], plante:['plante','monstera'],
  machine:['machine','cafetiere'], cafe:['cafe','cafetiere','nespresso'],
  siege:['siege'], auto:['auto','voiture'],
  voilier:['voilier','bateau'], bateau:['bateau','voilier'],
  piano:['piano','clavier'], montre:['montre'],
  sac:['sac'], parfum:['parfum','eau','toilette','sauvage'],
  carte:['carte'], lego:['lego'], moto:['moto'],
  four:['four'], climatiseur:['climatiseur','clim'],
  perceuse:['perceuse','visseuse'], tondeuse:['tondeuse','robot'],
  poussette:['poussette','landau'], aquarium:['aquarium'],
  bague:['bague'], chaise:['chaise','fauteuil'], fauteuil:['fauteuil','chaise'], casque:['casque'],
  trottinette:['trottinette'], canne:['canne'], peche:['peche'],
});
const _cacheTokens = new Map();
function tokensTitre(s) {
  const cle = String(s || '');
  const enCache = _cacheTokens.get(cle);
  if (enCache) return enCache.slice();
  const resultat = sansAccents(s || '').replace(/['’]/g, ' ')
    .replace(/\b(skis|chaussures|lunettes|ecouteurs|baskets|sneakers|places|tours|cartes|jeux|roues|lames|gants|bottes|chaussettes|lacets|piquets|batons|leurres|embouts|coussinets|touches|capsules|dosettes|cartouches|filtres|piles|ampoules|vis|boulons|ecrous)\b/g,
      w => ({skis:'ski',chaussures:'chaussure',lunettes:'lunette',ecouteurs:'ecouteur',baskets:'basket',sneakers:'sneaker',places:'place',tours:'tour',cartes:'carte',jeux:'jeu',roues:'roue',lames:'lame',gants:'gant',bottes:'botte',chaussettes:'chaussette',lacets:'lacet',piquets:'piquet',batons:'baton',leurres:'leurre',embouts:'embout',coussinets:'coussinet',touches:'touche',capsules:'capsule',dosettes:'dosette',cartouches:'cartouche',filtres:'filtre',piles:'pile',ampoules:'ampoule',vis:'vis',boulons:'boulon',ecrous:'ecrou'}[w] || w))
    .replace(/steel\s+series/g, 'steelseries')
    .replace(/\bgen\s*([0-9])\b/g, 'gen $1')
    .replace(/\bwl\b/g, 'wireless')
    .split(/[^a-z0-9]+/).filter(Boolean);
  if (_cacheTokens.size > 4000) _cacheTokens.clear();
  _cacheTokens.set(cle, resultat);
  return resultat.slice();
}
// Modèles connus : marque et type déduits même si ItZzz tape seulement
// « Apex pro TKL ». Un clavier MAGIC-REFINER qui cite Apex Pro TKL, ou
// des protèges-cartes Magic, ne sont jamais le SteelSeries cherché.
const MODELES_CONNUS = [
  { re:/\bapex (pro|[3579])\b/, marque:'steelseries', categorie:'clavier' },
  { re:/\barctis\b/, marque:'steelseries', categorie:'casque' },
  { re:/\b(g915|g613|g815|g pro|mx master|mx keys|mx mechanical)\b/, marque:'logitech', categorie:'clavier' },
  { re:/\b(blackwidow|huntsman|deathstalker)\b/, marque:'razer', categorie:'clavier' },
  { re:/\b(k70|k95|k100)\b/, marque:'corsair', categorie:'clavier' },
  { re:/\bairpods\b/, marque:'apple', categorie:'ecouteurs' },
  { re:/\bwh 1000xm\d\b/, marque:'sony', categorie:'casque' },
];
function modeleConnu(q){ const qs=tokensTitre(q).join(' '); return MODELES_CONNUS.find(m=>m.re.test(qs)) || null; }
const MOTS_REMPLISSAGE = new Set(['a','au','aux','de','des','du','la','le','les',
  'pour','vendre','vend','vente','occasion','france','livraison','urgent',
  'cher','pas','bon','etat','comme','petit','prix','recherche','cherche',
  'achat','acheter','annonce','annonces','pres','chez','moi','svp','merci']);
function identiteRecherche(q) {
  // 4.3.9 (1000 tests) : « écran gaming à vendre », « Peugeot 208
  // France » vidaient le principal — vendre/France/occasion… sont du
  // remplissage, jamais un modèle exigé dans le titre.
  const tokens = tokensTitre(q).filter(w => !MOTS_REMPLISSAGE.has(w));
  const marques = tokens.filter(w => MARQUES_CONNUES.has(w));
  const categories = tokens.filter(w => MOTS_CATEGORIE.has(w));
  const codes = [], modeles = [];
  tokens.forEach((w, i) => {
    if (MARQUES_CONNUES.has(w) || MOTS_CATEGORIE.has(w) || MOTS_DESCRIPTIFS.has(w)) return;
    if (/^\d+$/.test(w) && (tokens[i-1] === 'annees' || /^(19|20)\d\d$/.test(w)
        || ['go','to','gb','tb','pouces','litres','kg','cm','mm','places'].includes(tokens[i+1]))) return;
    if (/\d/.test(w)) codes.push(w); else modeles.push(w);
  });
  // « G Pro », « Apex Pro », « MX Keys » : mots modèle sans chiffre.
  const precise = codes.length > 0 || modeles.length > 0
    || tokens.some(w => ['ps1','ps2','ps3','ps4','ps5','switch'].includes(w))
    || /playstation \d|xbox (series|one)/.test(tokens.join(' '));
  return { tokens, marques, categories, codes, modeles, precise,
    generique: !precise };
}
// Position du code/modèle dans le titre (token exact, ou collé/espacé :
// « P41i » = « P 41i », jamais « P40i » ni « G915X » pour « G915 »).
function positionCode(tTokens, code) {
  for (let i = 0; i < tTokens.length; i++) {
    if (tTokens[i] === code) return i;
    if (i + 1 < tTokens.length && tTokens[i] + tTokens[i+1] === code) return i + 1;
    if (i + 2 < tTokens.length && tTokens[i] + tTokens[i+1] + tTokens[i+2] === code) return i + 2;
  }
  return -1;
}
function varianteEnConflit(tTokens, pos, qTokens, autorisees = []) {
  if (pos < 0) return false;
  const apres = tTokens[pos + 1];
  const avant = tTokens[pos - 1];
  const conflit = (w) => !!(w && MOTS_VARIANTE.has(w)
    && !qTokens.includes(w) && !autorisees.includes(w));
  return conflit(apres) || (avant && ['tkl','tenkeyless','oled','lite','mini'].includes(avant) && conflit(avant));
}
function correspondExact(titre, q, analyse = analyserRequete(q)) {
  const tTokens = tokensTitre(titre);
  const t = ' ' + tTokens.join(' ') + ' ';
  const qSans = sansAccents(q);
  const idn = identiteRecherche(q);
  // Consoles : génération exacte, variante précisée respectée.
  // PS5 cherchée : Slim/Digital/lecteur = PS5, Pro = autre modèle.
  if (/xbox series s/.test(qSans)) return /xbox/.test(t) && /series s/.test(t) && !/series x/.test(t.replace(/series s/g,''));
  if (/xbox series x/.test(qSans)) return /xbox/.test(t) && /series x/.test(t) && !/series s/.test(t.replace(/series x/g,''));
  if (/xbox one s/.test(qSans)) return /xbox one s/.test(t) && !/series/.test(t);
  if (/xbox one x/.test(qSans)) return /xbox one x/.test(t) && !/series/.test(t);
  if (/\bps5 pro\b|playstation 5 pro/.test(qSans)) return /\bps5 pro\b|playstation 5 pro/.test(t);
  if (/\bps5 slim\b|playstation 5 slim/.test(qSans))
    return /\bps5\b|playstation 5/.test(t) && /\bslim\b/.test(t) && !/\bpro\b/.test(t);
  if (/\bps5 (digital|digitale)\b|playstation 5 (digital|digitale)/.test(qSans))
    return /\bps5\b|playstation 5/.test(t) && /(digital|digitale|sans lecteur|all digital)/.test(t) && !/\bpro\b/.test(t);
  if (/\bps5 (avec )?lecteur\b|playstation 5 (avec )?lecteur|\bps5 edition disque\b/.test(qSans))
    return /\bps5\b|playstation 5/.test(t)
      && /(lecteur de disque|avec lecteur|edition disque|disc edition|version disque|standard)/.test(t)
      && !/(digital|digitale|sans lecteur)/.test(t) && !/\bpro\b/.test(t);
  if (/\bps4 slim\b|playstation 4 slim/.test(qSans))
    return /\bps4\b|playstation 4/.test(t) && /\bslim\b/.test(t) && !/\bpro\b/.test(t);
  if (/\bps5\b|playstation 5/.test(qSans))
    return /\bps5\b|playstation 5/.test(t)
      && !/\bps5 pro\b|playstation 5 pro/.test(t)
      && !/\bps4\b|playstation 4/.test(t.replace(/ps5|playstation 5/g,''));
  if (/\bps4 pro\b|playstation 4 pro/.test(qSans)) return /\bps4 pro\b|playstation 4 pro/.test(t);
  if (/\bps4\b|playstation 4/.test(qSans))
    return /\bps4\b|playstation 4/.test(t)
      && !/\bps4 pro\b|playstation 4 pro/.test(t)
      && !/\bps5\b|playstation 5/.test(t.replace(/ps4|playstation 4/g,''));
  if (/switch lite/.test(qSans)) return /switch lite/.test(t);
  if (/switch oled/.test(qSans)) return /switch/.test(t) && /oled/.test(t) && !/switch lite/.test(t);
  if (/switch 2/.test(qSans)) return /switch 2/.test(t);
  if (/\bswitch\b/.test(qSans) && !/lite|oled/.test(qSans))
    return /\bswitch\b/.test(t) && !/switch (lite|oled|2)\b/.test(t);
  // iPhone : numéro exact ET variante exacte (13 ≠ 13 Pro ≠ 13 mini).
  const ip = qSans.match(/iphone (\d+)( pro max| pro| plus| mini| max)?/);
  if (ip) {
    const variante = (ip[2] || '').trim();
    const numeros = [...t.matchAll(/iphone ?(\d+)/g)].map(x => x[1]);
    if (!numeros.length || numeros.some(n => n !== ip[1])) return false;
    const m = t.match(new RegExp(`iphone ?${ip[1]}( pro max| pro| plus| mini| max)?(?= |\\b)`));
    if (!m) return false;
    return (m[1] || '').trim() === variante;
  }
  // Designer / nom précis : le nom doit être dans le titre, sinon pépite
  // ou autre modèle, jamais principal.
  if (analyse.pepites) {
    const nom = tokensTitre(analyse.pepites.nom).filter(w => w.length >= 3);
    return nom.length > 0 && nom.every(w => tTokens.includes(w));
  }
  if (idn.generique) {
    // Catégorie (+ marque si précisée) : « clavier Logitech » = claviers
    // Logitech, regroupés par modèle ; « imprimante » = imprimantes.
    if (idn.marques.length && !idn.marques.some(m => tTokens.includes(m))) return false;
    if (!idn.categories.length)
      return idn.tokens.every(w => MOTS_DESCRIPTIFS.has(w) || tTokens.includes(w));
    if (!idn.categories.some(c =>
      (SYNONYMES_CATEGORIE[c] || [c]).some(syn => tTokens.includes(syn) || t.includes(' ' + syn + ' ')))) return false;
    if (idn.categories.length >= 2) {
      const [teteCat, ...contexte] = idn.categories;
      const teteOk = (SYNONYMES_CATEGORIE[teteCat] || [teteCat])
        .some(syn => tTokens.includes(syn) || t.includes(' ' + syn + ' '))
        || (teteCat === 'planche' && tTokens.includes('surf'));
      const contexteOk = contexte.every(c =>
        (SYNONYMES_CATEGORIE[c] || [c]).some(syn => tTokens.includes(syn) || t.includes(' ' + syn + ' ')));
      if (!teteOk || !contexteOk) return false;
    }
    // Format différent = autre produit (CD quand on cherche un vinyle…)
    if (idn.categories.includes('vinyle') && /\b(cd|dvd|blu ray|cassette)\b/.test(t)
        && !/\b(vinyle|33 tours|lp)\b/.test(t)) return false;
    if (idn.tokens.includes('cd') && /\b(vinyle|33 tours)\b/.test(t)
        && !/\bcd\b/.test(t)) return false;
    // Descriptifs forts tapés par ItZzz : ils font partie de la demande.
    // « canapé cuir » ≠ canapé tissu, « montre automatique » ≠ quartz,
    // « robe été » ≠ robe de soirée, « tapis persan » ≠ berbère.
    const REQUIS = { cuir:['cuir'], automatique:['automatique'], electrique:['electrique'],
      persan:['persan'], ancien:['ancien','ancienne','antique'], ancienne:['ancienne','ancien','antique'],
      ete:['ete'], encastrable:['encastrable'], robot:['robot'], marbre:['marbre'],
      basse:['basse'], main:['main'], design:['design','designer','annees'], vintage:['vintage','ancien','ancienne','annees'],
      thermique:['thermique'], pliant:['pliant','pliable'], gonflable:['gonflable'], or:['or'], argent:['argent'] };
    for (const w of idn.tokens)
      if (REQUIS[w] && !REQUIS[w].some(syn => tTokens.includes(syn))) return false;
    return true;
  }
  if (idn.categories.includes('vinyle') && /\b(cd|dvd|blu ray|cassette)\b/.test(t)
      && !/\b(vinyle|33 tours|lp)\b/.test(t)) return false;
  // Modèle connu sans marque tapée (« Apex pro TKL ») : la vraie marque
  // est exigée, les copies / compatibles d'autres marques sortent.
  const connu = modeleConnu(q);
  if (connu && !tTokens.includes(connu.marque)
      && !idn.tokens.some(w => MARQUES_CONNUES.has(w) && tTokens.includes(w))) return false;
  // Génération précisée (« Gen 3 ») : seule cette génération.
  const genQ = qSans.match(/gen ?(\d)/);
  if (genQ && !new RegExp('gen ?'+genQ[1]+'\\b').test(t)) return false;
  // Modèle précis : chaque code exact, chaque mot modèle exact.
  let dernierePos = -1;
  for (const code of idn.codes) {
    const pos = positionCode(tTokens, code);
    if (pos < 0) return false;
    dernierePos = Math.max(dernierePos, pos);
  }
  for (const mot of idn.modeles) {
    const pos = tTokens.indexOf(mot);
    if (pos < 0) return false;
    dernierePos = Math.max(dernierePos, pos);
  }
  // Variante non demandée juste après le modèle = autre modèle
  // (G915 TKL / G915 X quand on cherche G915, P41i Pro, Envy 6032e…).
  if (varianteEnConflit(tTokens, dernierePos, idn.tokens)) return false;
  // Marque précisée : exigée, sauf code distinctif présent (« P41i |… »
  // sur la boutique officielle, « G915 » sans Logitech dans le titre).
  if (idn.marques.length && !idn.marques.some(m => tTokens.includes(m))) {
    const codeDistinctif = idn.codes.some(c => c.length >= 4 && /[a-z]/.test(c));
    const phraseModele = idn.modeles.length >= 2;
    if (!codeDistinctif && !phraseModele) return false;
  }
  return true;
}
// Accessoire / jeu / consommable / pièce : compatible seulement si le
// modèle exact cherché est dans le titre. Générique sans modèle =
// pas compatible (décidé), autre modèle = Autres modèles.
function compatiblePour(titre, q, analyse = analyserRequete(q)) {
  const idn = identiteRecherche(q);
  if (idn.generique) {
    const tTokens = tokensTitre(titre);
    if (idn.marques.length && !idn.marques.some(m => tTokens.includes(m))) return false;
    return true; // catégorie générique : accessoires de la catégorie OK
  }
  return correspondExact(titre, q, analyse);
}
function autreModelePresent(titre, q) {
  const idn = identiteRecherche(q);
  const tTokens = tokensTitre(titre);
  if (idn.marques.some(m => tTokens.includes(m))
      && tTokens.some(w => (/[a-z]/.test(w) && /\d/.test(w) || /^\d{3,}$/.test(w))
        && !idn.codes.includes(w)))
    return true;
  return /\b(ps[1-5]|playstation [1-5]|xbox|switch|iphone \d+)\b/.test(' ' + tTokens.join(' ') + ' ');
}
// Recherche générique : regrouper par modèle, moins cher d'abord.
function modeleDeAnnonce(a, q) {
  const tTokens = tokensTitre(a.titre);
  const idn = identiteRecherche(q);
  const marque = tTokens.find(w => MARQUES_CONNUES.has(w));
  const code = tTokens.find(w => /\d/.test(w) && w.length >= 3
    && !/^(19|20)\d\d$/.test(w));
  const mots = [];
  if (marque) mots.push(marque);
  // Mots modèle entre marque et code (DeskJet, Envy, G, MX…)
  const debut = marque ? tTokens.indexOf(marque) + 1 : 0;
  for (let i = debut; i < Math.min(tTokens.length, debut + 3); i++) {
    const w = tTokens[i];
    if (w === code) break;
    if (!MOTS_CATEGORIE.has(w) && !MOTS_DESCRIPTIFS.has(w) && w.length >= 2) mots.push(w);
    if (mots.length >= 3) break;
  }
  if (code && !mots.includes(code)) mots.push(code);
  if (!mots.length) {
    const utiles = tTokens.filter(w => !MOTS_DESCRIPTIFS.has(w)).slice(0, 3);
    mots.push(...utiles);
  }
  const label = mots.map(w => w.length <= 3 ? w.toUpperCase()
    : w[0].toUpperCase() + w.slice(1)).join(' ');
  return label || 'Autres';
}
function grouperParModele(principal, q) {
  const parModele = new Map();
  for (const a of principal) {
    a.modeleGroupe = modeleDeAnnonce(a, q);
    if (!parModele.has(a.modeleGroupe)) parModele.set(a.modeleGroupe, []);
    parModele.get(a.modeleGroupe).push(a);
  }
  const prix = (a) => a.prixTotal ?? a.prix ?? 1e9;
  return [...parModele.entries()]
    .map(([modele, annonces]) => ({ modele,
      annonces: annonces.sort((x, y) => prix(x) - prix(y)),
      moinsCher: Math.min(...annonces.map(prix)) }))
    .sort((x, y) => x.moinsCher - y.moinsCher);
}

function filtrerPertinence(annonces, q, analyse = analyserRequete(q)) {
  const qSans = sansAccents(q);
  const chercheAccessoire = /(jeu|manette|coque|chargeur|cable|housse|casque|support)/.test(qSans);
  return annonces.filter(a => {
    const t = sansAccents(a.titre);
    if (estEchangeRecherche(a.titre, a.description)) return false;
    if (!correspondExact(a.titre, q, analyse)) return false;
    if (analyse.tech && !chercheAccessoire) {
      if (PAS_LE_PRODUIT.some(w => t.includes(w))) {
        // « console + jeu offert », « avec manette » restent le produit.
  const produitAussi = /(console|pack|bundle|avec manette|\+ *\d+ jeux|edition)/.test(t) && !/^(jeu|manette|coque|housse|support)/.test(t);
        if (!produitAussi) return false;
        if (/^(jeu|manette seule|coque|housse|support|chargeur)/.test(t)) return false;
      }
      if (estJeuVideo(t, sansAccents(a.url || '')) && !packConsoleAvecJeu(t)) return false;
      if (/manette|dualshock|dualsense|controller|joy-con/.test(t) && !/(console|pack|bundle|avec|\+)/.test(t)) return false;
    }
    return true;
  });
}

// --- 1.5.0 : tri intelligent par catégories ---
// On regarde TOUTES les annonces, on réfléchit, puis on affiche :
// le produit principal d'abord, le reste en catégories en dessous
// (jeux, accessoires, consommables, pièces, lots, services, voisins).
// Rien n'est supprimé sauf doublons ; prix habituel, méfiance et
// sélection ne sont calculés que sur la catégorie principale.
const CATEGORIES = [
  ['principal', null], ['jeux', 'Jeux'], ['accessoires', 'Accessoires'],
  ['textiles', 'Housses et textiles'],
  ['consommables', 'Consommables'], ['hs', 'Hors service / pour pièces'],
  ['pieces', 'Pièces / réparation'],
  ['lots', 'Lots'], ['services', 'Services'],
  ['echanges', 'Échanges / recherches'],
  ['voisins', 'Autres modèles / générations'], ['exclu', null],
];
// --- 2.2.0 : onglets/catégories réfléchis selon la recherche ---
// Produit précis (tech, marque, modèle) : classement produit sensé
// (accessoires compatibles, jeux, consommables, HS, échanges, autres
// modèles), seulement si le volet a un contenu réel.
// Art, mobilier, designer, vintage, recherche large : PAS de classement
// produit. Résultats directs, pépites/recherche poussée à part. Jamais
// « Accessoires pour Charles Dudouyt » ni accessoires pour une personne.
// Seuls HS et échanges restent séparés : ce n'est pas un classement
// produit, c'est un état / une nature d'annonce, utile partout.
const MOTS_ART_MOBILIER = /\b(meuble|meubles|mobilier|canape|sofa|fauteuil|chaise|table|buffet|commode|armoire|bibliotheque|bureau|secretaire|chevet|console murale|etagere|vitrine|paravent|lampe|applique|suspension|lustre|miroir|tapis|vase|tableau|peinture|sculpture|statue|oeuvre|art|deco|decoration|antiquite|brocante|ebeniste|designer|vintage|ancien|ancienne|art deco|annees (30|40|50|60|70))\b/;
const MOTS_MODE_LIBRE = /\b(robe|pantalon|veste|manteau|jean|pull|chemise|jupe|chaussures|baskets|sneakers|sac a main)\b/;
function planClassement(q, analyse = analyserRequete(q)) {
  const qSans = sansAccents(q || '').replace(/['’]/g, ' ');
  const idn = identiteRecherche(q || '');
  const produitPrecis = !!(idn.precise || analyse.tech || modeleConnu(q || ''));
  const artMobilier = !!(analyse.pepites || analyse.vintage || MOTS_ART_MOBILIER.test(qSans));
  if (artMobilier && !analyse.tech)
    return { type: 'libre', raison: 'art-mobilier' };
  if (!produitPrecis && MOTS_MODE_LIBRE.test(qSans))
    return { type: 'libre', raison: 'mode' };
  // Recherche large sans produit ni catégorie produit identifiable
  // (« cadeau », « objet design », « truc ancien ») : résultats directs.
  const tokens = tokensTitre(qSans);
  const categorieProduit = tokens.some(w => MOTS_CATEGORIE.has(w)
    && !MOTS_ART_MOBILIER.test(w) && !MOTS_MODE_LIBRE.test(w));
  if (!produitPrecis && !analyse.tech && !categorieProduit)
    return { type: 'libre', raison: 'recherche-large' };
  return { type: 'produit', raison: produitPrecis ? 'produit-precis' : 'categorie-produit' };
}
function labelPrincipal(q) {
  const qSans = sansAccents(q);
  if (planClassement(q).type === 'libre') return q.trim();
  if (/\bps[1-5]\b|playstation|xbox|nintendo switch|switch lite|switch oled/.test(qSans) && !/(jeu|manette|coque|etui)/.test(qSans))
    return 'Consoles ' + q.trim() + ' — modèle exact';
  if (identiteRecherche(q).precise) return q.trim() + ' — modèle exact';
  if (/imprimante/.test(qSans)) return 'Imprimantes';
  if (/canape|sofa/.test(qSans)) return 'Canapés';
  if (/ecouteurs|airpods|soundcore/.test(qSans)) return 'Écouteurs ' + q.trim();
  return q.trim();
}
function typeCherche(qSans) {
  if (/\b(hs|hors service|pour pieces)\b/.test(qSans)) return 'hs';
  if (/^(echange|troc|swap|trade)\b/.test(qSans)) return 'echanges';
  if (/(^|\s)(jeu|jeux)(\s|$)/.test(qSans) && !/jeu de societe/.test(qSans)) return 'jeux';
  if (/(cartouche|toner|encre|papier|capsule|filtre)/.test(qSans)) return 'consommables';
  if ((/(^|\s)(piece|pieces|ecran)(\s|$)|reparation|ecran seul|batterie seule/.test(qSans) || (/\bbatterie\b/.test(qSans) && !/(electronique|lithium|externe|voiture|moto|velo|solaire|station)/.test(qSans))) && !/(ecran (pc|gaming|de projection|plat|oled|led|tactile|24|27|32)|moniteur)/.test(qSans)) return 'pieces';
  if (/(reparation|location|installation|abonnement|nettoyage|service)/.test(qSans) && !/(piece|pieces)/.test(qSans)) return 'services';
  if (/(^|\s)lot(\s|$)/.test(qSans)) return 'lots';
  if (/(manette|coque|etui|housse|chargeur|cable|support|dock|protection|embouts|coussinets|boitier de charge|keycaps?|touches de clavier|repose-?poignets|wrist rest)/.test(qSans)) return 'accessoires';
  return 'principal';
}
// 1.6.1 : tri strict pour TOUT produit, TOUS modes (occasion, neuf,
// annonces du jour). Principal d'abord ; accessoires, jeux, consommables,
// pièces, lots, services, autres modèles en volets fermés en dessous,
// jamais mélangés au principal. Pour une console cherchée, le principal
// est une liste blanche : seule une vraie console y entre.
const MOTS_ACCESSOIRE = /(manette|controller|dualshock|dualsense|joy-?con|pro controller|casque|headset|pulse (elite|explore|3d)|station de charge|charging station|chargeur|charger|ladestation|cable|kabel|cavo|coque|cover|facades?|faceplates?|plaques? (ps5|console)|housse|etui|case|schutzhulle|funda|custodia|beschermhoes|hoesje|oslona|fodral|support(?![a-z])|stand(?![a-z])|holder|mount|dock(?![a-z])|ventilateur|refroidisseur|cooler|ssd|disque dur|extension (de )?stockage|carte (memoire|microsd|sd)|lecteur de disque (amovible|externe|seul)|disc drive|telecommande|remote control|volant|racing wheel|micro|clavier|souris|skin|sticker|autocollant|sac (a dos|de transport)|sacoche|backpack|protection|verre trempe|base de chargement|kit (d )?accessoires|accessoires|accessories|zubehor|accesorios|accessori|adaptateur|adapter|batterie|grips?|thumbsticks?|joystick (de remplacement|seul)|boutons (de remplacement|seuls)|coussinets|embouts|boitier de charge|hub usb|multiprise|figurine|poster|peluche|porte-?cles|tapis de souris|repose-?poignets|station d accueil|nakladki|uchwyty|oordopjes|vervangende|ersattnings|stacja ladujaca|thumb|grip caps|joystick caps|silicone caps|hoes\b|skal\b|skyddande|beschermhoes|schutzhulle)/;

// 1.7.0 : accessoire contextuel. « clavier » est le produit quand on
// cherche un clavier, un accessoire quand on cherche une PS5. Avant,
// un mot accessoire dans la recherche désactivait toute la détection :
// « repose-poignets G915 » et « touches G915 » polluaient le principal.
const PHRASES_ACCESSOIRE = ['halterung','wandhalterung','teline','jalusta','ohjaimen','standaard','controllerstandaard','suoja','caixa','pecas','filter set','polarizer','mochila','bateria','batteria','akku','batterij','pantalla','ecra','schermo','display','pied ecran','pied moniteur','alimentation ecran','bloc alimentation','sling handle','gimbal','nettoyage','surchauffe','deodorant','gel douche','apres rasage','lait corporel','creme mains','sac','chaussure','combinaison','epuisette','gants','visiere','bracelet montre','boite montre','boite vide','flacon vide','echantillon','notice seule','notice','pochette','jantes','jante','echappement','voile de','remorque','moteur hors bord','tabouret','ampoule','abat jour','sous tapis','marque page','t shirt','brosse','clayette','grille four','fil peripherique','lames','piquets','batons','leash','moulinet','leurres','tapis de selle','bombe equitation','bottes equitation','eclairage aquarium','engrais','coffret','visiere','roues','lacets','chaussettes','ceinture','bandouliere','pot plante','poissons','filtre aquarium','housse pluie','protege','dessous de verre','sous verre','cirage','baume cuir','creme cuir','entretien cuir','nettoyant cuir','pions','cordon','sangle','fermeture eclair','boutons','doublure','semelles','talons','brides','boucles','fermoir','chaine','pendentif seul','perles','aiguilles','bobine','canette','pied de biche','aiguille','fil a coudre','tissu au metre','coupon','patron','grille pain','verseuse','porte filtre','moulin a cafe seul','reservoir','bac recuperateur','joint','membrane','soupape','thermostat','sonde','capteur','interrupteur','bouton poussoir','telecommande','antenne','parabole','decodeur','box internet','routeur','modem','switch reseau','hub','dock','station','station accueil','support mural','bras articule','bras ecran','bras moniteur','fixation','visserie','chevilles','clous','vis','boulons','ecrous','rondelles','charniere','poignee','serrure','cylindre','cle','cadenas','chaine antivol','antivol','alarme','camera surveillance','detecteur','sirene','station de charge','charging station','base de chargement','boitier de charge','repose-poignets','repose poignets','wrist rest','tapis de souris','verre trempe','kit accessoires','kit d accessoires','lecteur de disque amovible','lecteur de disque externe','extension de stockage','carte memoire','disque dur','sac de transport','sac a dos','pro controller','pulse elite','pulse explore','pulse 3d','manette','controller','dualshock','dualsense','joy-con','joycon','casque','headset','chargeur','charger','cable','kabel','coque','cover','facade','facades','faceplate','faceplates','plaques','housse','etui','case','support','stand','holder','mount','dock','ventilateur','refroidisseur','cooler','ssd','telecommande','volant','micro','clavier','souris','skin','sticker','autocollant','sacoche','backpack','protection','accessoires','accessories','zubehor','adaptateur','adapter','batterie','grips','grip','thumbsticks','thumbstick','coussinets','embouts','hub usb','figurine','poster','peluche','porte-cles','keycaps','keycap','touches','dongle','recepteur usb','switches','interrupteurs','stabilisateur','plaque','plate','coussin','oreillettes de rechange','handycover','schutzhulle','handyhulle','custodia','funda','hoesje','beschermhoes','lcd','austausch','reparatur','displaytausch','ersatzdisplay','scherm','ecran de remplacement','kuori','suojakuori','suojakalvo','naytonsuojakalvo','naytonsuoja','panssarilasi','quad lock','fodral','skal','hoes','beschermglas','screen protector','protector de pantalla','vetro temperato','displayschutz','panzerglas','screenprotector','gehard glas','camera protector','lens protector','protecteur','hard case','travel case','keyboard case','futeral','twardy','etui rigide','sacoche clavier','tasche','proteges cartes','protege cartes','card sleeves','deck box','tangentbordsvaska','vaska','kompatibel','vastaanotin','vaihto','echange contre','tausche','keyboard bag','sac clavier','recepteur seul','oordopjesetui','siliconen','silicone tips','ear tips','eartips','embouts silicone','almohadillas','ohrstopsel','koncowki','nakladki silikonowe','geekria','earbud case','earbuds case','charging case cover','etui de charge','ladehulle','ladeetui','opbergdoos','bewaarhoes','carcasa','vervangende oordopjes','replacement ear','oreillettes silicone','skyddsfodral','skyddsskal','hardcase','travelcase','opbergtas','bewaartas','schutzhuelle','ladehuelle','fodralet','skalet','etuiet','hoesje voor','case voor','cover voor','hulle fur','huelle fuer','funda para','custodia per','capa para','pokrowiec','etui do','futerał','futeral do','ochranny obal','puzdro'];
function accessoireContextuel(t, qSans) {
  const qTokens = tokensTitre(qSans);
  const tTokens = tokensTitre(t);
  for (const phrase of PHRASES_ACCESSOIRE) {
    const pTokens = tokensTitre(phrase);
    // Si ItZzz cherche précisément cet accessoire, ce n'est pas un piège.
    if (pTokens.length && pTokens.every(w => qTokens.includes(w))) continue;
    // Le mot de la catégorie cherchée n'est pas un accessoire
    // (« clavier Logitech G915 » cherché, titre « clavier … G915 »).
    if (pTokens.length === 1 && MOTS_CATEGORIE.has(pTokens[0])
        && (qTokens.includes(pTokens[0]) || modeleConnu(qSans)?.categorie === pTokens[0])) continue;
    // 4.7.5 : synonyme étranger de la catégorie cherchée = le produit,
    // pas un accessoire (« Pantalla gaming » cherché « écran gaming »,
    // « Gaming scherm » idem). Hors recherche écran, ces mêmes mots
    // restent des pièces (« Pantalla iPhone 13 » ≠ iPhone 13).
    if (pTokens.length === 1 && !MOTS_CATEGORIE.has(pTokens[0])
        && qTokens.some(w => (SYNONYMES_CATEGORIE[w] || []).includes(pTokens[0]))) continue;
    // « touches » seul ne suffit pas (« touches mécaniques » = descriptif
    // d'un clavier) : il faut touches de remplacement / keycaps / pour.
    if (phrase === 'touches' && !/(touches (de remplacement|seules|pour)|jeu de touches|set de touches)/.test(t)) continue;
    if (phrase === 'plaque' && !/(plaque (pour|de remplacement|clavier)|plate)/.test(t)) continue;
    if (phrase === 'switches' && !/(switches (pour|de remplacement|seuls)|lot de switches)/.test(t)) continue;
    if (phrase === 'coussin' && !/(coussin (pour|de remplacement)|coussinets)/.test(t)) continue;
    if (phrase === 'case' && !/(case (pour|for)|carrying case|travel case)/.test(t)) continue;
    if (phrase === 'support' && /(supporte|supportant)/.test(t)) continue;
    const idx = tTokens.findIndex((w, i) =>
      pTokens.every((p, j) => tTokens[i + j] === p));
    if (idx >= 0) {
      // 3.4.0 : « avec chargeur et boîte », « manette incluse » =
      // accessoire FOURNI avec le produit, pas l'objet vendu seul.
      const avant = tTokens.slice(Math.max(0, idx - 4), idx);
      const apres = tTokens.slice(idx + pTokens.length, idx + pTokens.length + 3);
      if (avant.some(w => ['avec','inclus','incluse','incluses','fourni','fournie','fournis','plus'].includes(w))
          && !apres.some(w => ['uniquement','seul','seule','only'].includes(w))) continue;
      // 4.7.5 : batterie INTÉGRÉE / santé batterie = caractéristique du
      // produit complet (« écran gaming portable batterie intégrée »,
      // « iPhone 13 santé batterie 100 % »), pas une batterie seule.
      if (['batterie','bateria','batteria','akku','batterij'].includes(phrase)
          && (apres.some(w => ['integree','integre','integrada','integrado','inclusa','incluso','built','sante','health'].includes(w))
            || avant.some(w => ['sante','health','etat'].includes(w)))) continue;
      return phrase;
    }
  }
  return null;
}

// 1.8.0 : HS / hors service — jamais principal sérieux, jamais sélection.
const MOTIFS_HS = [
  /hors service/, /\bhs\b/, /pour pieces/, /en panne/,
  /ne (fonctionne|marche) (pas|plus)/, /ne s allume (pas|plus)/,
  /ne demarre (pas|plus)/, /ecran noir/, /defectueux/, /a reparer/,
  /pour bricoleur/, /ne charge plus/, /batterie (hs|morte|a changer)/,
  /(carte mere|lecteur|disque dur|moteur) hs/, /bloque sur (le )?(logo|demarrage)/,
  /probleme de fonctionnement/, /vendu en l etat.*(panne|defaut|hs|reparer)/,
  /out of order/, /for parts/, /not working/, /does not work/, /wont turn on/, /won t turn on/,
  /broken/, /faulty/, /spares or repair/, /black screen/,
  /defekt/, /kaputt/, /beschadigt/, /funktioniert nicht/, /geht nicht an/,
  /startet nicht/, /schaltet nicht ein/, /nur ersatzteile/, /ersatzteil/,
  /bastler/, /reparaturbedurftig/, /displayschaden/,
  /roto/, /averiado/, /no funciona/, /para piezas/, /para repuestos/,
  /guasto/, /rotto/, /difettoso/, /non funziona/, /per ricambi/, /da riparare/,
  /kapot/, /werkt niet/, /voor onderdelen/, /defect\b/,
  /uszkodzona/, /uszkodzony/, /niesprawna/, /niesprawny/, /na czesci/, /do naprawy/,
  /avariado/, /avariada/, /nao funciona/, /nie dziala/, /para pecas/, /estragado/,
];
function estHS(a) {
  let txt = sansAccents([a?.titre, a?.description, a?.etat].filter(Boolean).join(' '))
    .replace(/['’]/g, ' ');
  // Négations : « pas HS », « non défectueux », « pas pour pièces »
  txt = txt.replace(/\b(pas|non|aucun|sans|nao|nie|not|kein|keine|sin|senza|geen) (hs|defectueux|pour pieces|en panne|avariado|avariada|uszkodzony|uszkodzona|defekt|kaputt|roto|rotto|kapot)\b/g, ' ');
  const motif = MOTIFS_HS.find(re => re.test(txt));
  return motif ? { hs: true, motif: (txt.match(motif) || [])[0] || 'hors service' } : { hs: false };
}
// 1.8.0 : corrections apprises localement (bouton « Signaler un problème »).
// Règle = {q, url, titre, plateforme, motCle, type, date}. Appliquée tout
// de suite et aux recherches suivantes, sur cet appareil seulement.
function reglesApprises() {
  let locales = [], serveur = [];
  try { locales = JSON.parse(localStorage.getItem('searchee-corrections') || '[]'); } catch {}
  try { serveur = JSON.parse(localStorage.getItem('searchee-corrections-serveur') || '[]'); } catch {}
  // Corrections approuvées par l'admin sur le serveur : motif + destination.
  const partagees = (Array.isArray(serveur) ? serveur : []).map((r) => ({
    ...r, motCle: r.motif || r.motCle || (r.motifs || [])[0] || '',
    motifs: r.motifs || (r.motif ? [r.motif] : []),
    exceptions: r.exceptions || [],
    categorieCible: r.destination || r.categorieCible || '' }));
  return [...(Array.isArray(locales) ? locales : []), ...partagees];
}
// 4.0.0 panneau admin : « Modifier » le classement d'une annonce ou d'un
// type d'annonce. La règle est apprise localement (cet appareil) et
// auto-corrige le classement tout de suite et aux recherches suivantes,
// sans modifier le code publié. categorieCible = principal, jeux,
// accessoires, consommables, hs, pieces, lots, services, echanges,
// voisins, exclu.
function correctionClassement(a, q) {
  const cibles = CATEGORIES.map(([id]) => id);
  const titre = sansAccents(a?.titre || '');
  const qNorm = sansAccents(q || '');
  const qTokens = tokensTitre(q || '');
  // Règles les plus précises/confiantes d'abord ; une connaissance
  // serveur ne s'applique que dans son contexte (famille/recherche),
  // avec ses exceptions, jamais comme un mot-clé universel.
  const regles = [...reglesApprises()].sort((x, y) =>
    (y.confiance || 0) - (x.confiance || 0));
  for (const r of regles) {
    if (!r.categorieCible || !cibles.includes(r.categorieCible)) continue;
    if (r.url && a?.url === r.url) return r.categorieCible;
    const exceptions = (r.exceptions || []).map(x => sansAccents(x));
    if (exceptions.some(x => x.length >= 3 && titre.includes(x))
        && r.categorieCible === 'principal') continue;
    const motifs = (r.motifs?.length ? r.motifs : [r.motCle])
      .map(x => sansAccents(x || '').trim()).filter(x => x.length >= 3);
    if (!motifs.some(m => titre.includes(m))) continue;
    const contexte = sansAccents(r.q || r.recherche || '');
    const contexteTokens = tokensTitre(contexte);
    const familleOk = !r.famille || r.famille === 'general'
      || qNorm.includes(r.famille)
      || (r.famille === 'ecran' && /\b(ecran|monitor|moniteur|display|gaming)\b/.test(qNorm));
    const contexteOk = !contexteTokens.length
      || contexteTokens.some(w => qTokens.includes(w)) || familleOk;
    const plateformeOk = !r.plateforme || a?.plateforme === r.plateforme;
    if (contexteOk && (plateformeOk || r.source === 'serveur-apprentissage'))
      return r.categorieCible;
  }
  return null;
}

// 4.1.1 panneau admin avancé (25 outils) : règles automatiques, vendeurs,
// mots, prix forcé, plateformes désactivées, réseau forcé, santé/stats,
// alertes admin, interrupteurs cachés. Tout est local (localStorage),
// rien n'est envoyé, et sans réglage admin le moteur ne change pas.
let _adminCache = { t: 0, v: {} };
function adminLire(cle, defaut) {
  const now = Date.now();
  if (now - _adminCache.t > 400) _adminCache = { t: now, v: {} };
  if (!(cle in _adminCache.v)) {
    try { _adminCache.v[cle] = JSON.parse(localStorage.getItem(cle) || 'null') ?? defaut; }
    catch { _adminCache.v[cle] = defaut; }
  }
  return _adminCache.v[cle];
}
function adminEcrire(cle, v) {
  _adminCache.v[cle] = v;
  try { localStorage.setItem(cle, JSON.stringify(v)); } catch {}
}
const adminNorm = (s) => sansAccents(String(s || '')).trim();
function adminRegleAuto(a) {
  const vendeurs = adminLire('searchee-admin-vendeurs', {});
  const vendeur = adminNorm(a?.vendeur || a?.seller || '');
  if (vendeur && (vendeurs.masques || []).some(v => adminNorm(v) && vendeur.includes(adminNorm(v))))
    return { cible: 'exclu', raison: 'vendeur masqué (admin)' };
  if (vendeur && (vendeurs.confiance || []).some(v => adminNorm(v) && vendeur.includes(adminNorm(v))))
    a.vendeurConfiance = true;
  const titre = adminNorm(a?.titre);
  const mots = adminLire('searchee-admin-mots', {});
  const accepte = (mots.acceptes || []).some(m => adminNorm(m).length >= 3 && titre.includes(adminNorm(m)));
  if (!accepte && (mots.interdits || []).some(m => adminNorm(m).length >= 3 && titre.includes(adminNorm(m))))
    return { cible: 'exclu', raison: 'mot interdit (admin)' };
  for (const r of adminLire('searchee-admin-regles-auto', [])) {
    const contient = adminNorm(r.contient);
    if (contient.length < 3 || !r.cible) continue;
    const champ = r.champ === 'vendeur' ? vendeur
      : r.champ === 'plateforme' ? adminNorm(a?.plateforme) : titre;
    if (champ.includes(contient)) return { cible: r.cible, raison: `règle automatique admin : ${r.champ || 'titre'} contient « ${r.contient} »` };
  }
  return null;
}
function prixForceAdmin(q) {
  const forces = adminLire('searchee-admin-prix-forces', {});
  const cle = adminNorm(q);
  const v = Number(forces[cle]);
  return Number.isFinite(v) && v > 0 ? Math.round(v) : null;
}
function plateformeDesactiveeAdmin(nomOuId) {
  const off = adminLire('searchee-admin-plateformes-off', {});
  const jusqua = Number(off[adminNorm(nomOuId)] || 0);
  return jusqua > Date.now() ? jusqua : 0;
}
function reseauAdmin() { return adminLire('searchee-admin-reseau', 'normal'); }
function signatureAdmin() {
  try { return ['searchee-admin-regles-auto','searchee-admin-vendeurs','searchee-admin-mots',
    'searchee-admin-prix-forces','searchee-admin-plateformes-off','searchee-admin-reseau',
    'searchee-admin-flags','searchee-corrections']
    .map(k => (localStorage.getItem(k) || '').length).join('.'); } catch { return ''; }
}
function flagAdmin(nom, defaut = true) {
  const f = adminLire('searchee-admin-flags', {});
  return nom in f ? !!f[nom] : defaut;
}
function alerteAdmin(type, texte) {
  const alertes = adminLire('searchee-admin-alertes', []);
  const derniere = alertes[alertes.length - 1];
  if (derniere && derniere.texte === texte && Date.now() - derniere.date < 3600000) return;
  alertes.push({ date: Date.now(), type, texte, lu: false });
  adminEcrire('searchee-admin-alertes', alertes.slice(-100));
}
function noterSanteStats(resultats, annonces, med) {
  try {
    const sante = adminLire('searchee-admin-sante', {});
    for (const r of resultats) {
      const s = sante[r.site] || { succes: 0, echecs: 0 };
      s.etat = r.statut; s.latenceMs = r.dureeMs ?? null; s.nb = r.nb ?? 0;
      s.dernierTest = Date.now();
      if (['ok', 'partiel'].includes(r.statut) || (r.nb || 0) > 0) { s.succes++; s.dernierSucces = Date.now(); }
      else if (['bloque', 'erreur', 'lent'].includes(r.statut)) {
        s.echecs++;
        if (r.statut === 'bloque') alerteAdmin('plateforme', `${r.site} semble bloquer la lecture.`);
        if (s.echecs >= 3 && s.echecs % 3 === 0)
          alerteAdmin('erreur-repetee', `${r.site} : ${s.echecs} échecs de lecture cumulés.`);
      }
      sante[r.site] = s;
    }
    adminEcrire('searchee-admin-sante', sante);
    const stats = adminLire('searchee-admin-stats', {});
    for (const a of annonces || []) {
      if (!a.plateforme) continue;
      const s = stats[a.plateforme] || { annonces: 0, affaires: 0, meilleurEcartPct: 0 };
      s.annonces++;
      if (med && a.prix && a.prix < med * 0.8) {
        s.affaires++;
        s.meilleurEcartPct = Math.max(s.meilleurEcartPct, Math.round((1 - a.prix / med) * 100));
      }
      stats[a.plateforme] = s;
    }
    adminEcrire('searchee-admin-stats', stats);
  } catch {}
}
// 4.1.1 « Pourquoi cette annonce est là ? » : classement + raisons,
// preuves lisibles et doutes, sans inventer de certitude.
function expliquerClassement(a, q, mode = 'occasion') {
  const copie = { ...a };
  const categorie = categoriser(copie, q, analyserRequete(q), mode);
  const raisons = [], doutes = [];
  const copieAuto = { ...a }; const auto = adminRegleAuto(copieAuto);
  const corr = correctionClassement(a, q);
  if (corr) raisons.push(`Classement modifié dans le panneau admin → ${corr}.`);
  else if (auto) raisons.push(auto.raison + ` → ${auto.cible}.`);
  const hs = estHS(a);
  if (hs.hs) raisons.push(`Signal hors service détecté : « ${hs.motif} ».`);
  if (estEchangeRecherche(a.titre, a.description)) raisons.push('Titre d’échange / recherche, pas une vente du produit.');
  if (copieAuto.vendeurConfiance) raisons.push('Vendeur de confiance (admin).');
  if (!a.photo) doutes.push('Pas de photo lisible : modèle et état non vérifiés par l’image.');
  if (a.prix == null) doutes.push('Prix absent ou illisible.');
  try { if (annonceDouteusePrincipal(a, q)) doutes.push('Annonce jugée douteuse pour le principal (titre/prix/nature à vérifier).'); } catch {}
  if (!raisons.length) raisons.push(categorie === 'principal'
    ? 'Le titre affirme le produit cherché, sans signal contraire détecté.'
    : `Classée « ${categorie} » par les règles de nature/compatibilité du moteur.`);
  let classement = a.classement || null;
  try { classement = scorerAnnonce({ ...a }, q, analyserRequete(q),
    { voletRegles: categorie, mode }); } catch {}
  if (classement?.raisons) raisons.push(...classement.raisons);
  if (classement?.douteux) doutes.push('Classement douteux (confiance '
    + Math.round((classement.confiance || 0) * 100)
    + ' %) : candidat à la vérification IA serveur si elle est configurée.');
  return { categorie: classement?.volet || categorie, raisons: [...new Set(raisons)], doutes,
    confiance: classement?.confiance ?? null, douteux: !!classement?.douteux,
    signaux: classement?.signaux || null,
    preuves: [a.plateforme, a.prix != null ? a.prix + ' €' : null, a.etat, a.lieu].filter(Boolean) };
}

function correctionMatch(a, q) {
  const titre = sansAccents(a.titre || '');
  const qTokens = tokensTitre(q || '');
  for (const r of reglesApprises()) {
    if (r.categorieCible) continue; // classement modifié : ranger, pas écarter
    if (r.url && a.url === r.url) return r;
    const mot = sansAccents(r.motCle || '').trim();
    if (mot.length >= 6 && titre.includes(mot)) {
      // Même famille de recherche ou même marchand : on écarte ce type.
      const rTokens = tokensTitre(r.q || '');
      if (!rTokens.length || rTokens.some(w => qTokens.includes(w))
          || (r.plateforme && a.plateforme === r.plateforme)) return r;
    }
  }
  return null;
}

// --- 1.9.0 : analyse annonce par annonce, titre d'abord ---
// Un titre doit AFFIRMER la vente du produit exact. Mention de plateforme
// (« Football Manager 26, Console PS5 »), compatibilité (« pour PS5 »),
// échange ou recherche (« Suche iPhone 16, biete PS5 Slim oder iPhone 15 »)
// ne sont jamais le produit principal, dans aucune langue courante.
function estEchangeRecherche(titre, description = '') {
  let t = sansAccents([titre, description].filter(Boolean).join(' ')).replace(/['’]/g, ' ');
  // Négations : vente normale, échange refusé.
  t = t.replace(/\b(sans echange|pas d echange|aucun echange|vente uniquement|echange (non|refuse|impossible)|kein tausch|no (swap|trade|trades)|geen ruil|sin intercambio|niente scambi|bez wymiany)\b/g, ' ');
  if (/\bswap\b/.test(t.replace(/hot[- ]swap/g,' '))) return true;
  if (/\b(suche|gesucht|gesuch|tausche|tauschen|tausch|zum tausch|nur tausch|kein verkauf|nicht zu verkaufen|swapping|for trade|trade only|only trade|trade for|trading for|wanted|wtb|looking for|in search of|not for sale|je recherche|je cherche|j achete|rachat|echange|echanger|a echanger|troc|troquer|permuta|scambio|scambiare|cerco|cercasi|busco|busca|intercambio|cambio por|gezocht|zoek|ruilen|ruil|te koop gevraagd|szukam|kupie|zamienie|wymiana|wymienie|procuro|troca|troco|pas de vente)\b/.test(t)) return true;
  if (/^(recherche|cherche|achète|achete|suche|cerco|busco|zoek|szukam|wanted|looking for|iso|lf)\b/.test(t.trim())) return true;
  if (/\brecherche (un|une|des|d occasion)\b/.test(t)) return true;
  // « biete » seul = je vends (annonce normale) ; avec suche/oder/gegen
  // = échange. « oder » entre deux produits différents = alternative,
  // pas l'affirmation de vente du produit exact.
  if (/\bbiete\b/.test(t) && /\b(suche|oder|tausche|gegen|tausch)\b/.test(t)) return true;
  if (/\bgegen\b/.test(t) && /\b(tausche|tausch|biete|suche)\b/.test(t)) return true;
  if (/\boder\b/.test(t)) {
    const familles = [/iphone/, /\bps[1-5]\b|playstation/, /xbox/, /switch/, /galaxy/, /macbook/, /ipad/, /airpods/]
      .filter(re => re.test(t)).length;
    if (familles >= 2) return true;
  }
  if (/\b(contre|against|gegen)\b[^,]{0,30}\b(iphone|ps[1-5]|playstation|xbox|switch|galaxy|macbook)\b/.test(t)
      && /\b(echange|tausche|swap|trade|scambio|intercambio|ruil|wymiana)\b/.test(t)) return true;
  return false;
}
// Jeu vidéo, tous formats et langues : jamais la console principale,
// même si le titre dit « Console PS5 » (plateforme du jeu).
function estJeuVideo(t, url = '') {
  // « Game Boy » est le nom d'une console, pas un jeu (« Game Boy
  // originale Nintendo DMG » ne va jamais dans Jeux).
  t = t.replace(/\b(game ?boy( color| advance( sp)?| pocket| micro)?|gamecube|game gear|game ?watch)\b/g, 'console retro');
  if (JEUX_CONNUS.test(t)) return true;
  if (/\b(jeu|jeux|game|games|spiel|spiele|juego|juegos|gioco|giochi|spel|gra|gry|video ?game|videogame|videojuego|videogioco|computerspiel|consolenspiel|ps[1-5] ?spiel|xbox ?spiel)\b/.test(t)
      && !/\b(console de jeux?|jeux? inclus|avec \d+ jeux?|\+ ?\d+ jeux?)\b/.test(t)) return true;
  if (/\b(pegi|usk|esrb)\b/.test(t)) return true;
  if (/(jeux-(autre|sony|video)|\/jeux-video\/jeux\/|\/games?\/|spiele|juegos|giochi)/.test(url)) return true;
  // Nom + année + plateforme = jeu de sport/manager (« Football Manager 26 »,
  // « FC 26 PS5 », « F1 25 Xbox »), sauf affirmation console explicite.
  if (/\b(20)?2[0-9]\b/.test(t) && /\b(ps[1-5]|playstation ?[1-5]|xbox|switch|nintendo)\b/.test(t)
      && !/^(console|pack|sony|microsoft|nintendo|playstation|ps[1-5]|xbox|switch)\b/.test(t.trim())
      && !/\b(console|pack|slim|oled|lite|digital|digitale|lecteur de disque|825 ?go|1 ?to|2 ?to)\b/.test(t.replace(/console ?(ps[1-5]|playstation ?[1-5]|xbox|switch)?\s*$/, '')))
    return true;
  // Suffixe plateforme : « <nom>, Console PS5 », « <nom> (PS5) »,
  // « <nom> pour/für/para/per/voor PS5 » = jeu ou accessoire compatible,
  // pas la vente de la console.
  if (/[,(\-–]\s*(console\s*)?(ps[1-5]|playstation ?[1-5]|xbox( series [sx])?|nintendo switch|switch)\)?\s*$/.test(t.trim())
      && !/^(console|pack|sony|microsoft|nintendo|playstation|ps[1-5]|xbox|switch)\b/.test(t.trim())) return true;
  if (/\b(pour|for|fur|fuer|para|per|voor|do|a)\s+(la\s+|le\s+)?(console\s*)?(ps[1-5]|playstation ?[1-5]|xbox|switch)\b/.test(t)
      && !/^(console|pack)\b/.test(t.trim())) return true;
  // Éditions de jeu avec plateforme, sans console affirmée.
  if (/\b(edition (deluxe|ultimate|gold|complete|standard)|deluxe edition|ultimate edition|gold edition|game of the year|goty|steelbook)\b/.test(t)
      && /\b(ps[1-5]|playstation|xbox|switch)\b/.test(t)
      && !/\bconsole\b/.test(t.replace(/console ?(ps[1-5]|playstation ?[1-5])?\s*$/, ''))) return true;
  return false;
}
// Pack console + jeu(x) affirmé : le produit reste la console.
function packConsoleAvecJeu(t) {
  return /^(vente |vends |biete |verkaufe |console|pack|sony|microsoft|nintendo|playstation|ps[1-5]|xbox|switch)\b/.test(t.trim())
    && /(\b(console|pack|bundle|slim|oled|lite|digital|digitale|lecteur de disque|edition disque|825 ?go|1 ?to|2 ?to)\b|avec (1 |2 |une |deux )?manettes?|\+ ?(1 |2 )?manettes?)/.test(t)
    && /(\+|avec|inclu|mit|con|com|met)/.test(t);
}
// --- 2.3.8 : compatibilité plateforme / écosystème, universelle ---
// Une recherche précise une plateforme (PS5, Xbox Series, Switch,
// iPhone, Galaxy, Pixel…). Une annonce qui ne porte que les marqueurs
// d'une AUTRE plateforme n'a rien à faire dans les résultats : ni
// principal, ni Jeux, ni Accessoires — exclue partout. Ce n'est pas un
// patch par exemple (« protège Joy-Con » dans une recherche PS5) mais
// une règle d'écosystème : génération de console, manette liée à sa
// console (DualSense = PS5, DualShock = PS4/PS3, Joy-Con = Switch),
// famille de téléphone (Apple / Samsung Galaxy / Google Pixel…).
// Exceptions : accessoire générique multiplateforme qui cite vraiment
// la plateforme cherchée (casque PS5/Xbox/Switch), pack console qui
// affirme la console cherchée, lot contenant l'objet cherché, et les
// échanges (traités avant, ils citent forcément l'autre produit).
// Marqueur : { id, famille, pos, exclusif, generique }.
// exclusif = objet lié à une seule plateforme (manette constructeur…) :
// un simple « pour PS5 » bourré de mots-clés ne le rend pas compatible.
// generique = famille sans génération/modèle (« PlayStation », « Xbox »,
// « Nintendo », « Apple », « Samsung ») : compatible avec toute la
// famille, mais ne prouve pas la génération précise.
const MARQUEURS_PLATEFORME = [
  // PlayStation, par génération
  ['ps5', 'playstation', /\b(ps5|playstation ?5)\b/],
  ['ps5', 'playstation', /\b(dualsense|pulse (3d|elite|explore))\b/, true],
  ['psvr2', 'playstation', /\b(psvr ?2|playstation vr ?2|vr2)\b/, true],
  ['psportal', 'playstation', /\b(playstation portal|ps portal|ps5 portal|portal ps5)\b/, true],
  ['ps4', 'playstation', /\b(ps4|playstation ?4)\b/],
  ['ps4', 'playstation', /\bdualshock ?(4|v2)\b/, true],
  ['ps3', 'playstation', /\b(ps3|playstation ?3)\b/],
  ['ps3', 'playstation', /\bdualshock ?3\b/, true],
  ['ps4', 'playstation', /\bdualshock\b/, true],
  ['ps2', 'playstation', /\b(ps2|playstation ?2)\b/],
  ['ps1', 'playstation', /\b(ps1|psx|playstation ?1)\b/],
  ['psvita', 'playstation', /\b(ps ?vita|playstation vita)\b/],
  ['psp', 'playstation', /\bpsp\b/],
  ['playstation', 'playstation', /\b(playstation|psn)\b/, false, true],
  // Xbox, par génération
  ['xbox-series', 'xbox', /\bxbox series( [sx])?\b/],
  ['xbox-one', 'xbox', /\bxbox one( [sx])?\b/],
  ['xbox-360', 'xbox', /\bxbox ?360\b/],
  ['xbox-og', 'xbox', /\bxbox (originale|original|classic|classique|premiere)\b/],
  ['xbox', 'xbox', /\b(elite controller|manette elite)\b/, true],
  ['xbox', 'xbox', /\bxbox\b/, false, true],
  // Nintendo, par console
  ['switch2', 'nintendo', /\b(nintendo )?switch ?2\b/],
  ['switch2', 'nintendo', /\bjoy-?con ?2\b/, true],
  ['switch', 'nintendo', /\bjoy-?con\b/, true],
  ['switch', 'nintendo', /\b(nintendo|switch)[^,]{0,24}\bpro controller\b|\bpro controller\b[^,]{0,24}\b(nintendo|switch)\b/, true],
  ['switch', 'nintendo', /\b(nintendo switch|switch( lite| oled)?)\b(?!\s*(reseau|ethernet|network|2\b))/],
  ['wiiu', 'nintendo', /\bwii ?u\b/],
  ['wii', 'nintendo', /\bwii\b(?!\s*u\b)/],
  ['gamecube', 'nintendo', /\bgame ?cube\b/],
  ['gameboy', 'nintendo', /\bgame ?boy( color| advance( sp)?| pocket| micro)?\b/],
  ['n64', 'nintendo', /\b(nintendo ?64|n64)\b/],
  ['snes', 'nintendo', /\b(super nintendo|snes)\b/],
  ['3ds', 'nintendo', /\b(nintendo )?(3ds|2ds)( xl)?\b/],
  ['ds', 'nintendo', /\bnintendo ds(i| lite)?\b|\bds lite\b/],
  ['nintendo', 'nintendo', /\bnintendo\b/, false, true],
  // Autres consoles / casques VR
  ['steamdeck', 'steamdeck', /\bsteam ?deck\b/],
  ['quest', 'quest', /\b(meta quest|oculus quest|quest ?[23](s)?|oculus)\b/],
  ['rogally', 'rogally', /\brog ally\b/],
  // Apple, par appareil (une coque iPad n'est pas un accessoire iPhone)
  ['iphone', 'apple', /\biphone\b/],
  ['ipad', 'apple', /\bipad\b/],
  ['airpods', 'apple', /\bairpods\b/],
  ['applewatch', 'apple', /\bapple watch\b/],
  ['mac', 'apple', /\b(macbook|imac|mac mini|mac studio|mac pro)\b/],
  ['appletv', 'apple', /\bapple tv\b/],
  ['apple', 'apple', /\b(apple|ios)\b/, false, true],
  // Samsung Galaxy, par appareil
  ['galaxy-tab', 'samsung', /\bgalaxy tab\b/],
  ['galaxy-buds', 'samsung', /\bgalaxy buds\b/],
  ['galaxy-watch', 'samsung', /\bgalaxy watch\b/],
  ['galaxy-phone', 'samsung', /\bgalaxy (s|a|z|m|f) ?\d|\bgalaxy (fold|flip|note)\b/],
  ['galaxy', 'samsung', /\bgalaxy\b/, false, true],
  ['samsung', 'samsung', /\bsamsung\b/, false, true],
  // Google Pixel, par appareil
  ['pixel-buds', 'google', /\bpixel buds\b/],
  ['pixel-watch', 'google', /\bpixel watch\b/],
  ['pixel-tab', 'google', /\bpixel tablet\b/],
  ['pixel-phone', 'google', /\bpixel ?\d|\bpixel fold\b/],
  ['pixel', 'google', /\bpixel\b/, false, true],
  // Autres téléphones Android + Android générique
  ['xiaomi', 'xiaomi', /\b(xiaomi|redmi|poco)\b/],
  ['huawei', 'huawei', /\bhuawei\b/],
  ['oneplus', 'oneplus', /\bone ?plus\b/],
  ['oppo', 'oppo', /\boppo\b/],
  ['honor', 'honor', /\bhonor (magic|\d)/],
  ['realme', 'realme', /\brealme\b/],
  ['motorola', 'motorola', /\b(motorola|moto g\d)/],
  ['android', 'android', /\bandroid\b/, false, true],
];
const FAMILLES_ANDROID = ['samsung', 'google', 'xiaomi', 'huawei', 'oneplus',
  'oppo', 'honor', 'realme', 'motorola', 'android'];
const FAMILLES_CONSOLE = ['playstation', 'xbox', 'nintendo', 'steamdeck',
  'quest', 'rogally'];
function detecterPlateformes(texte) {
  const t = sansAccents(texte || '').replace(/['’]/g, ' ');
  const trouves = [];
  for (const [id, famille, re, exclusif, generique] of MARQUEURS_PLATEFORME) {
    const m = t.match(re);
    if (!m) continue;
    // « switch réseau » = commutateur Ethernet, pas la Nintendo.
    if (id === 'switch' && /\bswitch (reseau|ethernet|network)\b/.test(t)
        && !/\b(nintendo|joy-?con|switch (lite|oled|2))\b/.test(t)) continue;
    trouves.push({ id, famille, pos: m.index, exclusif: !!exclusif,
      generique: !!generique });
  }
  // Un marqueur générique de famille (« PlayStation » dans « PlayStation
  // 5 », « Nintendo » dans « Nintendo Switch », « Samsung » dans
  // « Samsung Galaxy S23 ») ne doit pas rendre l'annonce compatible
  // avec toutes les générations : le précis écrase le générique.
  const precises = trouves.filter(m => !m.generique);
  const gardes = trouves.filter(m => !m.generique
    || !precises.some(p => p.famille === m.famille));
  // Un seul marqueur par id : le plus tôt, l'exclusif d'abord à égalité.
  const parId = new Map();
  for (const m of gardes.sort((x, y) => x.pos - y.pos
      || (y.exclusif - x.exclusif))) {
    const deja = parId.get(m.id);
    if (!deja || (m.exclusif && !deja.exclusif && m.pos <= deja.pos + 24))
      parId.set(m.id, m);
  }
  return [...parId.values()].sort((x, y) => x.pos - y.pos
    || (y.exclusif - x.exclusif));
}
// q = marqueur cherché, m = marqueur de l'annonce.
function plateformesCompatibles(q, m) {
  if (q.id === m.id) return true;
  if (q.generique && q.famille === m.famille) return true;
  if (m.generique && m.famille === q.famille) return true;
  // « Galaxy » générique couvre les appareils Galaxy, et inversement.
  if (q.id === 'galaxy' && m.id.startsWith('galaxy-')) return true;
  if (m.id === 'galaxy' && q.id.startsWith('galaxy-')) return true;
  if (q.id === 'pixel' && m.id.startsWith('pixel-')) return true;
  if (m.id === 'pixel' && q.id.startsWith('pixel-')) return true;
  // Android générique : compatible avec les téléphones Android, jamais
  // avec Apple ; un accessoire « Android » peut servir un Galaxy/Pixel.
  if (q.id === 'android' && FAMILLES_ANDROID.includes(m.famille)) return true;
  if (m.id === 'android' && FAMILLES_ANDROID.includes(q.famille)) return true;
  return false;
}
// Forme d'annonce liée à UNE plateforme : un jeu, une coque/protection,
// une façade, une console/un téléphone en tête ne sont pas
// multiplateformes, même si le titre cite plusieurs plateformes.
function formePlateformeExclusive(t, url = '') {
  const tete = t.trim();
  if (/^(protege|proteges|protection|coque|housse|etui|facades?|plaques?|skin|verre trempe|pochette)\b/.test(tete)) return true;
  if (/^(jeu|jeux|pack|kit|set) (de |d )?(protege|protection|coque|housse|etui|facades?|plaques?|skin)\b/.test(tete)) return true;
  if (/^(console|pack|bundle)\b/.test(tete)) return true;
  if (/^(iphone|ipad|airpods|apple watch|macbook|samsung|galaxy|pixel|xiaomi|redmi|huawei|one ?plus|oppo|steam ?deck|meta quest|nintendo|playstation|ps[1-5]|xbox|switch|wii|game ?boy|game ?cube)\b/.test(tete)) return true;
  if (estJeuVideo(t, url)) return true;
  return false;
}
// Le titre affirme-t-il la vente du produit cherché (pack console en
// tête, marqueur compatible dominant) malgré un autre marqueur cité ?
function affirmationProduitCherche(t, compatibles, autres) {
  const tete = t.trim();
  const premierCompat = Math.min(...compatibles.map(m => m.pos));
  const premierAutre = autres.length
    ? Math.min(...autres.map(m => m.pos)) : Infinity;
  if (/^(vente |vends |biete |verkaufe |for sale |vendo |se vende |te koop )?(console|pack|bundle)\b/.test(tete)
      && premierCompat < premierAutre) return true;
  if (packConsoleAvecJeu(t) && premierCompat <= premierAutre) return true;
  // Lot/pack contenant l'objet exclusif cherché : il est bien dedans.
  if (/\b(lot|pack|bundle)\b/.test(t)
      && compatibles.some(m => m.exclusif)) return true;
  return false;
}
// true = annonce d'une autre plateforme/écosystème : exclue partout.
function plateformeIncompatible(t, qSans, url = '') {
  const cherches = detecterPlateformes(qSans);
  if (!cherches.length) return false;
  const marqueurs = detecterPlateformes(t);
  if (!marqueurs.length) return false;
  const compatibles = marqueurs.filter(m =>
    cherches.some(q => plateformesCompatibles(q, m)));
  const autres = marqueurs.filter(m => !compatibles.includes(m));
  if (!autres.length) return false;
  // Que des marqueurs d'une autre plateforme : exclue, point.
  if (!compatibles.length) return true;
  // Les deux cités : le produit cherché affirmé (pack console, lot)
  // reste ; sinon l'objet décide, pas le bourrage de mots-clés.
  if (affirmationProduitCherche(t, compatibles, autres)) return false;
  // Objet lié à l'autre plateforme (Joy-Con, DualSense…) sans l'objet
  // cherché : « Protège Joy-Con pour PS5 » n'est pas un accessoire PS5.
  if (autres.some(m => m.exclusif)
      && !compatibles.some(m => m.exclusif)) return true;
  // Forme exclusive (jeu, coque, console…) : le marqueur dominant, le
  // premier cité, est celui de l'objet vendu.
  if (formePlateformeExclusive(t, url)
      || marqueurs.some(m => m.exclusif)) {
    const dominant = marqueurs[0];
    if (!compatibles.includes(dominant)) return true;
  }
  // Sinon accessoire générique multiplateforme citant la plateforme
  // cherchée (casque/support/chargeur PS5 + Xbox + Switch) : il reste.
  return false;
}
// 3.3.0 (test 10000 recherches) : nature explicite en tête de titre,
// multilingue, générique — service, notice seule, boîte vide, boîtier
// seul, pièce, écouteur seul, carte cadeau/abonnement/code, accessoire
// ou chargeur en tête ne sont jamais le produit principal, quelle que
// soit la recherche (précise ou libre), sauf si c'est ce qui est cherché.
function natureExplicite(t, qSans, cherche) {
  const tete = t.trim();
  const qTete = qSans.trim().split(' ')[0];
  const teteMot = tete.split(' ')[0];
  // 4.5.3 (full test) : imitation/hommage/style de marque ≠ produit
  // de la marque, même en recherche précise (« Montre style Rolex
  // homage », « Sac imitation Louis Vuitton » jamais en principal).
  if (!/\b(imitation|homage|replique|style|contrefacon)\b/.test(qSans)
      && (/\b(homage|imitation|replique|contrefacon)\b/.test(t)
        || (/\bstyle\b/.test(t) && qSans.split(' ')
          .some(w => w.length >= 4 && new RegExp('\\bstyle\\b[^,]{0,25}\\b' + w + '\\b').test(t)))))
    return 'voisins';
  // 4.5.3 : tête d'accessoire/pièce d'un autre produit — ampli ou
  // cordes pour une guitare, méthode pour un piano, bracelet pour une
  // montre, dust bag seul pour un sac : jamais le produit cherché.
  // 4.7.5 : pièce étrangère en tête hors recherche écran/batterie —
  // « Pantalla iPhone 13 », « Ecra iPhone 13 », « Bateria Xiaomi… »
  // ne sont jamais le produit complet cherché.
  if (cherche !== 'pieces' && !/\b(ecran|moniteur|monitor|pantalla|ecra|schermo|scherm|display)\b/.test(qSans)
      && /^(pantalla|ecra|schermo|scherm|display)\b/.test(tete))
    return 'pieces';
  if (cherche !== 'accessoires' && !/\b(batterie|bateria|batteria|akku|batterij)\b/.test(qSans)
      && /^(bateria|batteria|akku|batterij)\b/.test(tete))
    return 'accessoires';
  if (cherche !== 'accessoires' && qTete !== teteMot
      && /^(ampli|amplificateur|cordes|mediator|sangle|accordeur|capodastre|dust bag|bracelet|fermoir)\b/.test(tete)
      && !new RegExp('\\b' + teteMot + '\\b').test(qSans))
    return 'accessoires';
  if (cherche !== 'voisins' && /^(methode|livre de|partition)\b/.test(tete)
      && !/^(methode|livre|partition)\b/.test(qSans))
    return 'voisins';
  if (cherche !== 'pieces' && qTete !== teteMot
      && /^(plateau|pieds|pied)\b[^,]{0,40}\b(seule?|seuls|uniquement)\b/.test(tete))
    return 'pieces';
  // 4.5.3 : type de vélo opposé ≠ produit (« vélo de route » ≠ VTT).
  if (/\broute\b/.test(qSans) && !/\bvtt\b/.test(qSans) && /\bvtt\b/.test(t))
    return 'voisins';
  if (/\bvtt\b/.test(qSans) && /\bde route\b/.test(t) && !/\bvtt\b/.test(t))
    return 'voisins';
  if (cherche !== 'services' && qTete !== teteMot
      && /^(reparation|reparer|reparateur|repair|reparatur|reparacion|riparazione|conserto|reparo|naprawa|aluguer|wynajem|prestation|prestacao|entretien|nettoyage|deblocage|location|installation|depannage|formation|cours|montage|demenagement|service|technicien|abonnement|assinatura|abonament|code)\b/.test(tete))
    return 'services';
  if (cherche !== 'services'
      && /\b(abonnement|assinatura|abonament|carte cadeau|carte prepayee|cartao presente|gift card|game pass|playstation plus|code de telechargement|code digital|code psn)\b/.test(t)
      && !/\b(avec|inclu|\+)\b[^,]{0,30}\b(abonnement|carte cadeau|gift card)\b/.test(t))
    return 'services';
  // 3.4.0 (test 100000) : nature en suffixe aussi — « PS5 notice
  // uniquement », « iPhone coque seule », « Switch disque de jeu
  // uniquement », « service de réparation » après le produit.
  const qContient = (mot) => new RegExp('\\b' + mot + '\\b').test(qSans);
  if (cherche !== 'services' && !qContient('reparation')
      && /\b(service de reparation|depannage a domicile|reparation a domicile|reparation express|prestation a domicile|service apres vente|atelier de reparation)\b/.test(t))
    return 'services';
  if (cherche !== 'jeux' && !qContient('jeu') && !qContient('societe') && !qContient('jogo') && !qContient('gra')
      && (/^jeu\b/.test(tete) && !/^jeu de societe\b/.test(tete)
        || /\b(jeu|disque de jeu|cartouche de jeu|jogo|gra)\b[^,]{0,30}\b(uniquement|seule?|only|apenas|tylko)\b/.test(t)
        || /^(jogo para|gra na)\b/.test(tete)))
    return 'jeux';
  if (cherche !== 'pieces'
      && /\b(notice|manuel|documentation|livret|emballage|boite|boitier|etui de charge|coque de charge|carton|packaging|estojo|dalle|moteur|ecouteur|carte mere|pieces detachees|cartouche|disque de jeu)\b[^,]{0,35}\b(uniquement|seule?|vide|only|empty|apenas|tylko|sans produit|sans appareil|sans ecouteurs)\b/.test(t)
      && !/\b(avec|inclus|incluse|fourni|fournie)\b[^,]{0,25}\b(boite|notice|manuel)\b(?![^,]{0,20}\b(vide|uniquement)\b)/.test(t))
    return 'pieces';
  if (cherche !== 'accessoires'
      && (/\b(coque|housse|accessoire|accessoires|chargeur|cable|adaptateur|capa|pokrowiec|sacoche|protection ecran|pochette|support)\b[^,]{0,30}\b(uniquement|seule?|only|apenas|tylko)\b/.test(t)
        || /^pour\b[^:]{0,40}:\s*(housse|coque|chargeur|cable|etui|protection)\b/.test(tete))
      && !qContient('coque') && !qContient('housse') && !qContient('chargeur'))
    return 'accessoires';
  if (cherche !== 'pieces'
      && (/^(notice|manuel|mode d emploi|manual|anleitung|libretto|boite vide|boite seule|emballage vide|empty box|leerkarton|caja vacia|scatola vuota|boitier seul|etui seul|nur gehause|solo custodia|piece detachee|pieces detachees|pieces|ecran de remplacement|batterie de remplacement|carte mere|spare part|ersatzteil|repuesto|ricambio|un seul ecouteur|ecouteur droit|ecouteur gauche|right earbud|left earbud|nur rechter kopfhorer|auricular derecho solo|auricular izquierdo solo|auricular esquerdo|auricular direito|sluchawka|caixa vazia|puste pudelko|estojo|instrukcja|peca de reposicao|czesc zamienna|livret|documentation)\b/.test(tete)
        || /\b(boite|boitier|etui)\b[^,]{0,40}\bsans (produit|ecouteurs|les ecouteurs)\b/.test(t)
        || /\b(notice|manuel)\b[^,]{0,40}\b(seule?|uniquement|sans produit)\b/.test(t))
      && qTete !== teteMot)
    return 'pieces';
  if (cherche !== 'accessoires' && qTete !== teteMot
      && /^(coque|housse|etui|protection ecran|film de protection|support|case for|hulle fur|huelle fuer|funda para|custodia per|hoesje|capa para|etui para|pokrowiec|futeral|sacoche|range-cables|chargeur|cable|adaptateur|charger|ladegerat|cargador|caricatore|carregador|ladowarka|bloc chargeur|station de charge|pochette|protege)\b/.test(tete))
    return 'accessoires';
  if (cherche !== 'jeux' && /^(jeu pour|jeux pour|disque de jeu|game for|spiel fur)\b/.test(tete))
    return 'jeux';
  if (cherche !== 'consommables' && qTete !== 'cartouche'
      && /^cartouche\b/.test(tete))
    return 'consommables';
  // 3.7.0 (1000 recherches thèmes ultra différents) : une représentation
  // de l'objet n'est pas l'objet. Affiche, miniature, maquette, jouet
  // imitation, photo encadrée, autocollant, vêtement imprimé, décoration
  // seule : voisins, sauf si c'est exactement ce qui est cherché.
  const qRepresentation = /\b(affiche|poster|miniature|maquette|replique|imitation|jouet|autocollant|sticker|decoration|decoratif|photo encadree|t shirt|tee shirt)\b/.test(qSans);
  if (!qRepresentation && (/^(affiche|poster|photo encadree|miniature|maquette|replique miniature|replique|jouet imitation|jouet|autocollant|sticker|t[- ]shirt imprime|tee[- ]shirt imprime|sweat imprime|mug imprime|tasse imprimee)\b/.test(tete)
      || /\b(decoration seulement|pour decoration|decoration vitrine|gonflable decoratif|objet decoratif uniquement|replique miniature|miniature de collection)\b/.test(t)
      || /\b(miniature|maquette|replique|imitation)\b[^,]{0,30}\b(uniquement|seule?|only)\b/.test(t)))
    return 'voisins';
  // Service autour de l'objet : expertise, estimation, transport,
  // location en suffixe, cours. Sauf recherche de ce service.
  if (cherche !== 'services' && !/\b(location|louer|cours|expertise|estimation|transport|demenagement)\b/.test(qSans)
      && (/^(expertise|estimation|service de transport|transport de|location de|cours de|cours pour|formation a)\b/.test(tete)
        || /\b(en location|a louer|location week end|location a la journee|location longue duree)\b/.test(t)))
    return 'services';
  // Sans le produit / pièce de rechange uniquement / rangement pour :
  // jamais le produit complet.
  if (cherche !== 'pieces' && !/\b(piece|rechange)\b/.test(qSans)
      && /\b(sans le produit principal|sans produit principal|vendu sans|piece de rechange uniquement|piece de rechange seule)\b/.test(t))
    return 'pieces';
  if (cherche !== 'accessoires' && !/\b(rangement|boite de rangement)\b/.test(qSans)
      && /^(boite de rangement|sac de rangement|mallette de rangement|organisateur)\b[^,]{0,20}\bpour\b/.test(tete))
    return 'accessoires';
  return null;
}
function categoriser(a, q, analyse = analyserRequete(q), mode = 'occasion') {
  // 4.0.0 : classement modifié dans le panneau admin = prioritaire,
  // auto-corrigé localement à chaque recherche.
  const cibleAdmin = correctionClassement(a, q);
  if (cibleAdmin) { a.categorieAdmin = cibleAdmin; return cibleAdmin; }
  const regleAuto = adminRegleAuto(a);
  if (regleAuto) { a.categorieAdmin = regleAuto.cible; a.raisonAdmin = regleAuto.raison; return regleAuto.cible; }
  // 3.4.0 : négations explicites retirées avant classement —
  // « pas HS », « sans échange, vente uniquement » = vente normale.
  const t = sansAccents(a.titre || '').replace(/['’]/g, ' ')
    .replace(/\b(pas|non|sans|aucun|nao|nie|not|kein|keine|sin|senza|geen) (hs|defectueux|en panne|pour pieces|avariado|avariada|uszkodzony|uszkodzona|defekt|kaputt|roto|rotto|kapot)\b/g, ' ')
    .replace(/\b(sans echange|pas d echange|aucun echange|vente uniquement|pas de troc|sans troc)\b/g, ' vente ');
  const url = sansAccents(a.url || '');
  const qSans = sansAccents(q).replace(/['’]/g, ' ');
  const cherche = typeCherche(qSans);
  const cat = (id) => id === cherche ? 'principal' : id;
  // 2.2.0 : art/mobilier/designer/vintage/recherche large = résultats
  // directs, aucun classement produit. HS et échanges seulement à part.
  if (planClassement(q, analyse).type === 'libre') {
    if (cherche !== 'echanges' && estEchangeRecherche(a.titre, a.description))
      return 'echanges';
    // 2.3.8 : même en classement libre, une plateforme précise cherchée
    // exclut les annonces d'une autre plateforme/écosystème.
    if (cherche !== 'echanges' && plateformeIncompatible(t, qSans, url))
      return 'exclu';
    const hsLibre = estHS(a);
    if (hsLibre.hs) { a.hs = true; a.badgeHS = 'Hors service / pour pièces';
      if (cherche !== 'hs') return 'hs'; }
    // 4.5.3 (full test) : housse/coussin d'un meuble cherché =
    // volet Housses et textiles visible, pas disparu en voisins.
    if (/\b(canape|sofa|fauteuil|chaise|table|lit|matelas)\b/.test(qSans)
        && /^(housse|coussin|coussins|plaid|couverture|nappe|jetee|drap|protege|dessous)\b/.test(t))
      return 'textiles';
    const natLibre = natureExplicite(t, qSans, cherche);
    if (natLibre) return (natLibre === 'accessoires' || natLibre === 'jeux') ? 'voisins' : natLibre;
    // 3.2.1 (test 1000 recherches) : libre ne veut pas dire service,
    // pièce seule ou accessoire en principal. « Réparation canapé »,
    // « Boîte vide… », « Notice… seule », « Coque… » sortent du principal
    // partout, art/mobilier/mode compris, sans créer d'« Accessoires
    // pour Charles Dudouyt » : services/pièces sont une nature d'annonce.
    if (cherche !== 'services' && /^(reparation|reparer|reparateur|location|installation|nettoyage|depannage|formation|cours|service|technicien|montage|demenagement)\b/.test(t))
      return 'services';
    if (cherche !== 'pieces' && (pieceSeule(a)
        || /^(boite vide|boite seule|manuel seul|piece detachee|pieces detachees)\b/.test(t) || /^notice\b.*\bseule?\b/.test(t)
        || /\b(boitier seul|etui seul|piece detachee|pieces detachees)\b/.test(t)))
      return 'pieces';
    if (cherche !== 'accessoires' && /^(coque|housse|etui|chargeur|cable|support|protection|protege|pochette|bandouliere|ceinture|lacets|chaussettes|ampoule|abat-jour|abat jour)\b/.test(t)
        && !new RegExp('^' + qSans.split(' ')[0] + '\\b').test(t))
      return 'voisins';
    // Catégorie naturelle seulement, si vraiment utile : chercher un
    // canapé/une table, une housse ou un coussin seul n'est pas la pièce.
    if (/\b(canape|sofa|fauteuil|chaise|table|lit|matelas)\b/.test(qSans)
        && /^(housse|coussin|coussins|plaid|couverture|nappe|jetee|drap|protege|dessous)\b/.test(t))
      return 'textiles';
    // 2.3.0 : libre ne veut pas dire n'importe quoi en principal.
    // Designer : seul le nom étiqueté est principal ; le ressemblant non
    // étiqueté relève de la recherche poussée, le moderne/IKEA sort.
    const tTokensLibre = tokensTitre(t);
    if (/(dans le gout de|esprit|style|inspire de|imitation|reproduction|copie de|faux|indo persan|design persan|style persan)/.test(t)
        && !/(style de vie|life ?style)/.test(t)) return 'voisins';
    if (analyse.pepites) {
      const nomTokens = tokensTitre(analyse.pepites.nom).filter(w => w.length >= 3);
      const nomPresent = nomTokens.length && tTokensLibre.includes(nomTokens[nomTokens.length-1]);
      const catQ = tokensTitre(qSans).find(w => MOTS_CATEGORIE.has(w)
        && !nomTokens.includes(w));
      if (nomPresent && (!catQ || tTokensLibre.includes(catQ)
          || (SYNONYMES_CATEGORIE[catQ] || []).some(s => tTokensLibre.includes(s))))
        return 'principal';
      return 'voisins';
    }
    // Art/mobilier/mode large : les mots forts de la demande doivent
    // être là (canapé CUIR, tapis PERSAN, livre ANCIEN, lampe DESIGN,
    // table BASSE MARBRE, robe ÉTÉ). Sinon autres résultats, en volet.
    const idnLibre = identiteRecherche(q);
    const accessoireLibre = accessoireContextuel(t, qSans);
    if (accessoireLibre && !tTokensLibre.slice(0,2).some(w => idnLibre.categories.includes(w)))
      return 'voisins';
    if (/^(ampoule|abat|sous|marque|coussin|housse|dessous|ceinture|bandouliere|lacets|chaussettes)\b/.test(t))
      return 'voisins';
    // Entretien du cuir (cirage, baume…) et simili : jamais le produit
    // en cuir cherché (« Cirage veste cuir », « Veste simili cuir »).
    if (/^(cirage|baume|creme|nettoyant|entretien|huile|spray|impermeabilisant)\b/.test(t)
        && !/^(cirage|baume|creme|nettoyant|entretien)/.test(qSans)) return 'voisins';
    if (/cuir/.test(qSans) && !/(simili|faux)/.test(qSans)
        && /\b(simili|faux cuir|cuir synthetique|cuir artificiel)\b/.test(t)) return 'voisins';
    const REQUIS_LIBRE = { cuir:['cuir'], persan:['persan'], ancien:['ancien','ancienne','antique','relie','xixe','19e'],
      ancienne:['ancienne','ancien','antique'], design:['design','designer','annees','poulsen','eames','prouve','perriand'],
      marbre:['marbre','travertin'], basse:['basse'], ete:['ete'], vintage:['vintage','ancien','ancienne','annees'],
      velours:['velours'], angle:['angle','meridienne'], convertible:['convertible','clic'], main:['main'] };
    for (const w of idnLibre.tokens)
      if (REQUIS_LIBRE[w] && !REQUIS_LIBRE[w].some(syn => tTokensLibre.includes(syn)))
        return 'voisins';
    if (idnLibre.categories.length
        && !idnLibre.categories.some(c => (SYNONYMES_CATEGORIE[c] || [c])
          .some(syn => tTokensLibre.includes(syn))))
      return 'voisins';
    return 'principal';
  }
  // 1.7.0 : accessoire/jeu/consommable/pièce seulement pour le modèle
  // exact cherché. Autre modèle = Autres modèles, générique sans modèle
  // = décidé. Jamais dans Accessoires, jamais principal.
  const idn = identiteRecherche(q);
  const compat = compatiblePour(a.titre, q, analyse);
  const ranger = (id) => {
    // 2.3.3 strict, volet par volet : Accessoires = uniquement un
    // accessoire physique compatible avec le produit EXACT cherché
    // (DualSense/Pulse = PS5 même sans « PS5 » dans le titre). Un casque
    // « universel », une manette Xbox ou un réparateur ne sont jamais
    // des accessoires PS5. Jeux/Pièces/Consommables/Lots : même règle,
    // autre plateforme/modèle = Autres modèles. Services : service lié
    // au produit cherché, sinon rien sans rapport nulle part.
    if (id === 'services') {
      const lie = compat || tokensTitre(qSans).some(w => w.length >= 3 && tokensTitre(t).includes(w))
        || /\b(ps[1-5]|playstation|psn|xbox|switch|console|manette|ordinateur|pc|informatique|smartphone|iphone)\b/.test(t);
      return lie ? cat(id) : 'exclu'; // sans rapport : nulle part
    }
    if (idn.precise && !compat) {
      // 2.3.8 universel : pour une console, le marqueur de génération
      // compatible dans le titre suffit à prouver la compatibilité du
      // volet (DualSense/Pulse = PS5, Joy-Con = Switch, jeu Xbox Series
      // pour une Xbox Series S, station Joy-Con pour une Switch…),
      // même sans le modèle exact tapé. Un marqueur générique de
      // famille (« PlayStation », « Xbox ») ne prouve pas la génération.
      // Téléphones : le marqueur d'écosystème ne suffit pas (coque
      // iPhone 13 ≠ iPhone 14), le modèle exact reste exigé.
      const cherches = detecterPlateformes(qSans);
      const marqueurs = detecterPlateformes(t);
      const consoleCompatible = cherches.some(qm =>
        FAMILLES_CONSOLE.includes(qm.famille)
        && marqueurs.some(m => plateformesCompatibles(qm, m)
          && (!m.generique || qm.generique)));
      if (consoleCompatible
          && ['accessoires', 'jeux', 'pieces', 'consommables', 'lots'].includes(id))
        return cat(id);
      // Accessoire générique explicitement multiplateforme citant la
      // plateforme cherchée (casque PS5/Xbox/Switch pour une Xbox
      // Series S, chargeur iPhone/Galaxy/Pixel) : compatible, volet
      // Accessoires. Les formes exclusives (jeu, coque…) sont déjà
      // tranchées par la plateforme dominante, avant ce rangement.
      const famillesTitre = new Set(marqueurs.map(m => m.famille));
      const multiplateforme = famillesTitre.size >= 2
        && cherches.some(qm => marqueurs.some(m =>
          plateformesCompatibles(qm, m)))
        && !formePlateformeExclusive(t, url);
      if (id === 'accessoires' && multiplateforme) return cat(id);
      return 'voisins';
    }
    return cat(id);
  };
  const consoleCherchee = /\bps[1-5]\b|playstation|xbox|switch/.test(qSans) && cherche === 'principal'
    && !/(portal|vr2|dualsense|manette|casque)/.test(qSans);
  // 1.9.0 : échange / recherche / wanted — jamais principal, jamais
  // sélection, même si le produit exact est cité (« Suche iPhone 16,
  // biete PS5 Slim oder iPhone 15 » n'est pas une PS5 à vendre).
  // L'échange se juge AVANT la plateforme : il cite forcément l'autre
  // produit, et il doit rester dans Échanges.
  if (cherche !== 'echanges' && estEchangeRecherche(a.titre, a.description))
    return 'echanges';
  // 2.3.8 : plateforme/écosystème incompatible = exclu partout (ni
  // principal, ni Jeux, ni Accessoires, ni HS), avant tout classement.
  if (cherche !== 'echanges' && plateformeIncompatible(t, qSans, url))
    return 'exclu';
  // 1.8.0 : HS / hors service (titre, description ou état) = Pièces,
  // badge clair, jamais choix sûr ni sélection ni moins cher sérieux.
  const hs = estHS(a);
  if (hs.hs) { a.hs = true; a.badgeHS = 'Hors service / pour pièces';
    if (cherche !== 'hs') return 'hs'; }
  // 3.2.0 : boîtier seul / pièce détachée (détails lus) = Pièces,
  // sauf si c'est exactement ce qui est cherché.
  if (pieceSeule(a) && !/(boitier|etui|piece|ecouteur (droit|gauche))/.test(qSans))
    return ranger('pieces');
  const nat = natureExplicite(t, qSans, cherche);
  if (nat) return nat === 'jeux' && !consoleCherchee ? 'exclu' : ranger(nat);
  if (/cuir/.test(qSans) && !/(simili|faux)/.test(qSans)
      && /\b(simili|faux cuir|cuir synthetique|cuir artificiel)\b/.test(t)) return 'voisins';
  if (cherche === 'jeux' && /(console|pack|bundle)/.test(t) && !/\bjeux?\b/.test(t)) return 'voisins';
  if (cherche === 'accessoires' && /\bconsole\b/.test(t) && !/(manette|casque|coque|housse|support|chargeur)/.test(t.split('console')[0])) return 'voisins';
  if (cherche === 'accessoires' && /(manette|controller)/.test(qSans)
      && /(dualsense|dualshock|joy-?con|pro controller)/.test(t)
      && !/(station|chargeur|coque|housse|support|cable|batterie)/.test(t)) {
    // DualSense = PS5, DualShock 4 = PS4, Joy-Con = Switch : pas de mélange.
    if (/ps5|playstation 5/.test(qSans) && !/dualsense|ps5|playstation 5/.test(t)) return 'voisins';
    if (/ps4|playstation 4/.test(qSans) && !/dualshock|ps4|playstation 4/.test(t)) return 'voisins';
    if (/switch/.test(qSans) && !/joy-?con|switch|pro controller/.test(t)) return 'voisins';
    return 'principal';
  }
  // 2.3.8 : on cherche un accessoire, l'annonce doit être un accessoire.
  // Le produit nu (« iPhone 14 128 Go » pour « coque iPhone 14 ») n'est
  // pas l'accessoire cherché, même si le modèle exact est cité.
  if (cherche === 'accessoires' && !estJeuVideo(t, url)
      && !/^(protege|proteges|protection|coque|support|bras|station|base de chargement|chargeur|manette|casque|housse|etui|pochette|facades?|plaques?|sac|sacoche|dock|ventilateur|refroidisseur|telecommande|volant|cable|adaptateur|hub|grip|grips|thumbsticks?|batterie|skin|sticker|autocollant|verre trempe|carte memoire|ssd|disque dur|boitier|embouts|coussinets|keycaps?|fixation|dualsense|dualshock|joy-?con|pro controller|pulse)\b/.test(t)
      && !/\b(coque|housse|etui|pochette|protection|protege|support|chargeur|station de charge|facades?|plaques?|skin|verre trempe)\b/.test(t))
    return 'voisins';
  // Le produit cherché est-il inclus, accessoire en plus ? (« PS5 avec
  // manette », « imprimante avec cartouches », « P41i avec boîtier »)
  const avecAccessoireInclus = /\b(avec|inclu[st]?|mit|con|com|met|\+)\b[^,]{0,40}(manette|controller|jeu|jeux|cartouche|boitier|chargeur|casque|etui|housse|cable)/.test(t)
    && !/^(manette|casque|coque|etui|housse|chargeur|jeu)\b/.test(t);
  // 1.9.0 : affirmation de vente seulement. « Console » en suffixe de
  // plateforme (« Football Manager 26, Console PS5 »), compatibilité
  // (« pour PS5 ») ou autre produit en tête (« iPhone 16 … PS5 »)
  // n'affirment pas la vente de la console.
  const autreProduitEnTete = /^(iphone|ipad|macbook|galaxy|samsung|pixel|manette|controller|dualsense|dualshock|casque|headset|clavier|souris|ecouteurs|airpods|jeu|jeux|game|spiel|coque|housse|etui|chargeur|cable|support|station|facade|faceplate)\b/.test(t.trim());
  const consoleIncluse = consoleCherchee
    && !/^(reparation|reparer|reparateur|location|installation|nettoyage|depannage|service|technicien|formation|cours|notice|boite vide|boite seule|piece detachee)\b/.test(t.trim())
    && !autreProduitEnTete
    && (!estJeuVideo(t, url) || packConsoleAvecJeu(t))
    && !/(sans console|no console|console (cover|case)|accessoires|accessories|zubehor|coque|housse|facades?|faceplates?|support|protection|station de charge|charging station|ventilateur|refroidisseur|sac|etui|skin|sticker|lecteur de disque amovible)/.test(t)
    && !(/\bchargeur\b/.test(t) && !/\b(avec|inclus|incluse|fourni|fournie)\b[^,]{0,25}\bchargeur\b/.test(t))
    && (/^(vente |vends |biete |verkaufe |zu verkaufen |for sale |vendo |se vende |te koop )?(console( de jeux?)?|pack) (sony |microsoft |nintendo )?(playstation ?[1-5]|ps[1-5]|xbox series [sx]|xbox one [sx]?|nintendo switch|switch)\b/.test(t.trim())
      || /\bpack (console|ps[1-5]|xbox|switch|playstation)/.test(t)
      || /\bbundle\b/.test(t) && /(ps[1-5]|playstation|xbox|switch)/.test(t)
      || /^(sony |microsoft |nintendo )?(playstation ?[1-5]|ps[1-5]|xbox series [sx]|xbox one [sx]?|nintendo switch|switch)( (slim|pro|oled|lite|edition|digital|digitale|disque|standard|825|1 ?to|2 ?to|512 ?go|1 ?tb|2 ?tb|avec|\+|,|\((slim|pro|oled|lite)|$))/.test(t)
      || /\b(ps[1-5]|playstation ?[1-5]|xbox series [sx]|switch) (slim|pro|oled|lite|digital|digitale|edition disque|standard|825 ?go|1 ?to|2 ?to)\b/.test(t)
        && !MOTS_ACCESSOIRE.test(t) && !JEUX_CONNUS.test(t)
        && !/\b(iphone|galaxy|macbook|ipad|airpods)\b/.test(t)
      || /\b(ps[1-5]|playstation ?[1-5]|xbox series [sx]|switch)\b[^,]{0,30}\b(avec (1 |2 |une |deux )?manettes?|\+ ?(1 |2 )?manettes?|lecteur de disque|825 ?go|1 ?to|2 ?to)\b/.test(t)
        && !MOTS_ACCESSOIRE.test(t.replace(/manettes?/g, ''))
      // 2.4.0 : « Je vends ma PS5… », « PS5 à vendre », « PS5 bon état » :
      // affirmations de vente courantes sur Leboncoin/Vinted.
      || /^(je vends|vends|vente de|a vendre|for sale|zu verkaufen|te koop)\b[^,]{0,24}\b(ps[1-5]|playstation ?[1-5]|xbox series [sx]|xbox one|nintendo switch|switch)\b/.test(t.trim())
      || /^(ps[1-5]|playstation ?[1-5]|xbox series [sx]|xbox one|nintendo switch|switch)\b.{0,35}\b(a vendre|en vente|vente|for sale|zu verkaufen|te koop|bon etat|tres bon etat|comme neuve?|comme neuf|excellent etat|parfait etat|complet|boite d origine|avec facture|garantie|occasion|peu servie?|fonctionne|fonctionnel|fonctionnelle|teste|testee|parfaitement|avec chargeur|avec cable|avec boite|avec manette|facture|sprawny|komplet|funciona|funcionando|dziala)\b/.test(t.trim()));
  const nomProduit = { imprimante: /\b(imprimante|multifonction|printer|stampante|drucker|skrivare|drukarka)\b/,
    aspirateur: /\baspirateur\b/, canape: /\b(canape|sofa)\b/ }[tokensModele(q)[0]];
  const produitNomme = !!(nomProduit && nomProduit.test(t)
    && !/^(cartouche|toner|encre|papier|filtre|housse|coque|support|reparation|reparer|reparateur|location|installation|nettoyage|depannage|service|technicien)/.test(t)
    && (!idn.precise || correspondExact(a.titre, q, analyse)));
  const produitAussi = consoleIncluse || avecAccessoireInclus || produitNomme
    || (cherche === 'principal' && !consoleCherchee
      && new RegExp('^' + qSans.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(t)
      && !MOTS_ACCESSOIRE.test(t.slice(qSans.length, qSans.length + 30)));
  if (/(je transforme|transformation|reparateur|reparatrice|technicien|reparation|reparer|depannage|entretien|revision|nettoyage|surchauffe|installation|installer|pose de|montage|demenagement|location|louer|formation|cours de|cours particulier|lecons|a domicile|devis gratuit|intervention|assistance technique|support technique|service apres vente|\bsav\b)/.test(t)
      && !consoleIncluse && !produitNomme && cherche !== 'services'
      && !/^(manette|casque|coque|housse|support|station|chargeur|cable|facades?|jeu|jeux)\b/.test(t))
    return ranger('services');
  // Services / dématérialisé / cartes / abonnements
  if ((/^(reparation|reparer|reparateur|location|installation|abonnement|nettoyage|deblocage|formation|cours|service|depannage|technicien)\b/.test(t)
      || /(game pass|playstation plus|ps plus|psn\b|carte (psn|playstation|xbox|nintendo|cadeau|prepayee)|compte (psn|xbox|nintendo)|code de telechargement|code digital|code psn|dlc\b|gift card|extension de garantie|abonnement|membership|voucher)/.test(t))
      && !consoleIncluse && !produitNomme) return ranger('services');
  // HS / pour pièces : volet fermé en dessous, jamais principal.
  if (/(pour pieces|en panne|hors service|ne fonctionne (pas|plus)|ne marche (pas|plus)|ne s allume (pas|plus)|defectueux|\bhs\b|a reparer|pour bricoleur)/.test(t)
      && !consoleIncluse) { a.hs = true; a.badgeHS = 'Hors service / pour pièces';
    return cherche === 'hs' ? 'principal' : 'hs'; }
  // Pièces détachées (écran seul, carte mère…) : volet Pièces.
  if (/(piece detachee|pieces detachees|ecran seul|carte mere|bloc optique|lecteur( de)? disque( ps[1-5]| xbox| switch)? seul|disc drive only|no console|sans console|boite (seule|vide)|notice\b[^,]{0,40}\bseule?\b|manuel seul|de remplacement|remplacement (joystick|port|connecteur|ventilateur|lecteur|ecran|batterie)|port hdmi seul|connecteur hdmi|kit vis|visserie|nappe|ventilateur (ps[1-5]|xbox|switch|console)|alimentation (ps[1-5]|xbox|switch|console) seule)/.test(t)
      && !consoleIncluse)
    return ranger('pieces');
  // Consommables d'entretien : jamais en accessoires.
  if (/(pate thermique|thermal paste|nettoyant|bombe a air|lingettes|produit nettoyant)/.test(t) && !consoleIncluse)
    return ranger('consommables');
  // Neuf : reconditionné/occasion n'est pas du neuf
  if (mode === 'neuf' && /(reconditionne|refurbished|odnowiona|renoverad|gebraucht|occasione|usado|occasion|seconde main)/.test(t) && !qSans.includes('reconditionne'))
    return 'voisins';
  // Autres appareils de la même famille (Portal, VR2…) : voisins, pas principal
  if (consoleCherchee && /(playstation portal|ps portal|\bvr2\b|playstation vr)/.test(t) && !consoleIncluse
      && !/(protection|coque|housse|etui|support|chargeur|cable|sac)/.test(t))
    return 'voisins';
  // Lots : leur propre volet, même lot de jeux/accessoires.
  if (/^(lot|pack de \d+|bundle de)\b/.test(t) && !produitAussi) return ranger('lots');
  // 2.3.8 : accessoire physique en tête (« Protège Joy-Con », « Support
  // de manette PS5 », « Protection écran… », « Manette… », « Station… ») :
  // classé Accessoires (si compatible, la plateforme a déjà tranché)
  // AVANT toute détection de jeu, universellement — même si le titre
  // cite un jeu, « édition jeu » ou « pour PS5 » (qui faisait passer un
  // protège-manette pour un jeu). « Jeu de protection… » aussi : l'objet
  // est la protection, pas un jeu.
  if (cherche !== 'accessoires' && !consoleIncluse && !avecAccessoireInclus
      && (/^(protege|proteges|protection|coque|support|bras|station|base de chargement|chargeur|manette|casque|housse|etui|pochette|facades?|plaques?|sac|sacoche|dock|ventilateur|refroidisseur|telecommande|volant|cable|adaptateur|hub|grip|grips|thumbsticks?|batterie|skin|sticker|autocollant|verre trempe|carte memoire|ssd|disque dur|boitier|embouts|coussinets|keycaps?|fixation)\b/.test(t)
        || /^(jeu|jeux|pack|kit|set) (de |d )?(protege|protection|coque|support|station|manette|housse|etui|chargeur|cable|facades?|plaques?|grip|dock|pochette)\b/.test(t))
      && accessoireContextuel(t, qSans))
    return ranger('accessoires');
  // Jeux : jamais mélangés quand on cherche autre chose. Analyse du
  // titre entier, toutes langues, suffixe plateforme compris. Seule
  // exception : pack console affirmé avec jeu inclus.
  // 2.3.8 : le volet Jeux n'existe que si on cherche une console (ou
  // explicitement des jeux, traité en principal). Chercher une manette,
  // un casque, un téléphone ou un clavier ne montre aucun jeu, même de
  // la bonne plateforme : exclu, pas un volet surprise.
  const marqueursCherches = detecterPlateformes(qSans);
  const rechercheConsole = cherche === 'principal'
    && (marqueursCherches.some(m => FAMILLES_CONSOLE.includes(m.famille))
      || /\bconsole\b/.test(qSans))
    && !marqueursCherches.some(m => m.exclusif)
    && (!/\b(manette|casque|coque|housse|etui|chargeur|support|station|protection|protege|dock|cable|facades?|volant|telecommande|grip|pochette|skin)\b/.test(qSans)
      || /^(console|pack)\b/.test(qSans)
      || /\bavec (une |la |1 |2 )?manettes?\b/.test(qSans));
  if (cherche !== 'jeux' && !/jeu de societe/.test(qSans) && !packConsoleAvecJeu(t) && estJeuVideo(t, url)
      && (consoleCherchee || analyse.tech || /\b(ps[1-5]|playstation|xbox|switch|nintendo)\b/.test(t)
        || /^(jeu|jeux|game|spiel|juego|gioco|spel|gra)\b/.test(t.trim())))
    return rechercheConsole ? ranger('jeux') : 'exclu';
  // Consommables
  if (!avecAccessoireInclus && !produitNomme && (
      /^(cartouche|toner|encre|papier|filtre|capsule|sac aspirateur|rouleau|tambour|tete d impression|bac a papier|piles?|capsules|dosettes)\b/.test(t)
      || /\b(cartouche|toner|encre|papier|filtre|capsule|tete d impression|tambour|rouleau) (pour|compatible|d origine|de remplacement)?\b/.test(t) && /^(cartouche|toner|encre|papier|filtre|capsule|tete d impression|tambour|rouleau)\b/.test(t)
      || (/(imprimante|aspirateur|machine a cafe|cafetiere)/.test(qSans)
        && /\b(cartouche|toner|encre|papier photo|filtre|sac aspirateur|capsule|dosette|detartrant)\b/.test(t)
        && !/\bimprimante\b|\baspirateur\b/.test(t.slice(0, 25)))))
    return ranger('consommables');
  // Accessoires : le mot accessoire n'importe où dans le titre, sauf si
  // c'est le produit cherché, inclus avec le produit, ou console incluse.
  const accessoireTrouve = accessoireContextuel(t, qSans);
  if (cherche !== 'accessoires' && accessoireTrouve
      && !consoleIncluse && !avecAccessoireInclus) {
    // Seule exception : partie incluse du produit en fin de titre
    // (« Soundcore P41i écouteurs… boîtier de charge », écouteurs cherchés).
    const partieIncluse = !consoleCherchee && correspondExact(a.titre, q, analyse)
      && /boitier de charge/.test(t)
      && (/(ecouteurs|airpods|buds)/.test(qSans) || /(ecouteurs|airpods|buds)/.test(t))
      && !/^(boitier|coque|etui|housse|embouts|coussinets)\b/.test(t)
      && !/(pour|compatible avec) (les? )?(soundcore|airpods|ecouteurs)/.test(t);
    if (!partieIncluse) return ranger('accessoires');
  }
  if (/\((xbox series |ps[1-5] |nintendo )?(accessoires|accessories)\)/.test(t) && cherche !== 'accessoires') return ranger('accessoires');
  // Meuble/design : la déco ne pollue pas la pièce principale
  if ((analyse.pepites || analyse.vintage) && /^(lampe|applique|suspension|lustre|vase|cadre|miroir|tapis|coussin|decoration|objet decoratif)\b/.test(t))
    return ranger('accessoires');
  // Console cherchée : principal = liste blanche, sinon à vérifier.
  if (consoleCherchee) {
    if (!correspondExact(a.titre, q, analyse)) return 'voisins';
    if (consoleIncluse) {
      // Neuf : une « console » à 49 € est un accessoire mal étiqueté.
      if (mode === 'neuf' && a.prix != null && a.prix < 150) return ranger('accessoires');
      return 'principal';
    }
    return 'voisins';
  }
  // Autre modèle / génération / produit voisin
  if (!correspondExact(a.titre, q, analyse)) return 'voisins';
  const mots = tokensModele(q).filter(w => w.length >= 3 || /\d/.test(w));
  const synonymes = { ps5:['playstation 5','playstation5'], ps4:['playstation 4'], ps3:['playstation 3'],
    imprimante:['multifonction','stampante','drucker','printer','skrivare','drukarka','pixma','ecotank','deskjet','officejet','laserjet','expression home','maxify','workforce','uprint','dcp-','hl-l','mfc-','envy 6','envy 5'], canape:['sofa'], ecouteurs:['earbuds','true wireless'] };
  const tCompact = t.replace(/[^a-z0-9]/g, '');
  const touche = !mots.length || mots.some(w => t.includes(w) || tCompact.includes(w.replace(/[^a-z0-9]/g,''))
    || [...(synonymes[w] || []), ...(SYNONYMES_CATEGORIE[w] || [])].some(syn => t.includes(syn) || tCompact.includes(syn.replace(/[^a-z0-9]/g,''))));
  if (!touche) return 'voisins';
  // Écran GAMING cherché : il faut un signe gaming réel (mot gaming,
  // gamme gaming connue, ou 120 Hz et plus). Un « écran bureautique
  // 22 pouces » n'est jamais un écran gaming principal.
  if (/(gaming|gamer)/.test(qSans) && /(ecran|moniteur)/.test(qSans)) {
    const hz = Math.max(0, ...[...t.matchAll(/(\d{2,3})\s*hz/g)].map(m => +m[1]));
    if (!/(gaming|gamer|predator|odyssey|ultragear|\brog\b|alienware|legion|nitro|omen|tuf|aoc|msi|mobius|g master|red eagle|black hawk|samsung g\d|lg g[pnr])/.test(t) && hz < 120)
      return 'voisins';
  }
  if (analyse.tech && cherche === 'principal') {
    const avecChiffre = mots.filter(w => /\d/.test(w));
    if (avecChiffre.length && !avecChiffre.every(w => tCompact.includes(w.replace(/[^a-z0-9]/g,''))
        || (synonymes[w] || []).some(syn => tCompact.includes(syn.replace(/[^a-z0-9]/g,'')))))
      return 'voisins';
  }
  return 'principal';
}

// --- 2.0.0 : choix de variante avant la recherche ---
// ItZzz tape « PS5 » : on lui propose Slim / Digital / lecteur / Pro
// pendant que la recherche démarre déjà en arrière-plan. « Tout »
// toujours présent, jamais bloquant : Entrée ou ignorer = Tout.
function analyserVariantes(q) {
  const qSans = sansAccents(q || '').replace(/['’]/g, ' ');
  const base = (q || '').trim();
  const tout = (label, requetesAlt) => ({ label, requete: base, tout: true,
    ...(requetesAlt ? { requetesAlt } : {}) });
  if (/\bps5\b|playstation 5/.test(qSans)
      && !/(slim|digital|digitale|lecteur|pro|standard|cfi|825|1 ?to|2 ?to)/.test(qSans))
    return { question: 'Quelle PS5 ?', options: [
      tout('Toutes les PS5', ['PS5', 'PS5 Pro']),
      { label: 'PS5 Slim', requete: 'PS5 Slim' },
      { label: 'PS5 Digital', detail: 'sans lecteur', requete: 'PS5 Digital' },
      { label: 'PS5 avec lecteur', requete: 'PS5 lecteur de disque' },
      { label: 'PS5 Pro', requete: 'PS5 Pro' },
    ]};
  if (/\bps4\b|playstation 4/.test(qSans) && !/(slim|pro|fat)/.test(qSans))
    return { question: 'Quelle PS4 ?', options: [
      tout('Toutes les PS4', ['PS4', 'PS4 Pro']),
      { label: 'PS4 Slim', requete: 'PS4 Slim' },
      { label: 'PS4 Pro', requete: 'PS4 Pro' },
    ]};
  if (/\bswitch\b/.test(qSans) && !/(lite|oled|switch 2|manette|joy)/.test(qSans))
    return { question: 'Quelle Switch ?', options: [
      tout('Toutes les Switch', ['Switch', 'Switch Lite', 'Switch OLED', 'Switch 2']),
      { label: 'Switch classique', requete: 'Switch' },
      { label: 'Switch Lite', requete: 'Switch Lite' },
      { label: 'Switch OLED', requete: 'Switch OLED' },
      { label: 'Switch 2', requete: 'Switch 2' },
    ]};
  if (/\bxbox\b/.test(qSans) && !/(series [sx]|one [sx]|360)/.test(qSans))
    return { question: 'Quelle Xbox ?', options: [
      tout('Toutes les Xbox', ['Xbox Series X', 'Xbox Series S', 'Xbox One X', 'Xbox One S']),
      { label: 'Xbox Series X', requete: 'Xbox Series X' },
      { label: 'Xbox Series S', requete: 'Xbox Series S' },
      { label: 'Xbox One X', requete: 'Xbox One X' },
      { label: 'Xbox One S', requete: 'Xbox One S' },
    ]};
  const ip = qSans.match(/\biphone (\d+)( pro max| pro| plus| mini| max)?\b/);
  if (ip && !ip[2] && !/(coque|housse|etui|chargeur|ecran|batterie)/.test(qSans))
    return { question: `Quel iPhone ${ip[1]} ?`, options: [
      tout(`Tous les iPhone ${ip[1]}`,
        [`iPhone ${ip[1]}`, `iPhone ${ip[1]} Pro`, `iPhone ${ip[1]} Pro Max`, `iPhone ${ip[1]} Plus`, `iPhone ${ip[1]} mini`]),
      { label: `iPhone ${ip[1]}`, requete: `iPhone ${ip[1]}` },
      { label: `iPhone ${ip[1]} Pro`, requete: `iPhone ${ip[1]} Pro` },
      { label: `iPhone ${ip[1]} Pro Max`, requete: `iPhone ${ip[1]} Pro Max` },
    ]};
  if (ip && ip[2] && !/\b(64|128|256|512|1 ?to)\b/.test(qSans)
      && !/(coque|housse|etui|chargeur|ecran|batterie)/.test(qSans))
    return { question: 'Quel stockage ?', options: [
      tout('Tout'),
      ...[128, 256, 512].map(go => ({ label: go + ' Go', requete: base,
        filtre: '\\b' + go + ' ?(go|gb)\\b' })),
    ]};
  // 4.9.24 : « AirPod » au singulier (et « air pods ») doit aussi
  // déclencher la question du modèle, comme toute la tech à variantes.
  if (/\bair ?pods? pro\b/.test(qSans) && !/(pro ?[123]|coque|etui)/.test(qSans)
      && !/(coque|etui|boitier seul)/.test(qSans))
    return { question: 'Quels AirPods Pro ?', options: [
      tout('Tous les AirPods Pro', ['AirPods Pro 3', 'AirPods Pro 2', 'AirPods Pro']),
      { label: 'AirPods Pro 3', requete: 'AirPods Pro 3' },
      { label: 'AirPods Pro 2', requete: 'AirPods Pro 2' },
      { label: 'AirPods Pro 1', requete: 'AirPods Pro 1' },
    ]};
  if (/\bair ?pods?\b/.test(qSans) && !/(pro|max|\b[234]\b|coque|etui)/.test(qSans))
    return { question: 'Quels AirPods ?', options: [
      tout('Tous les AirPods', ['AirPods 4', 'AirPods Pro 3', 'AirPods Pro 2', 'AirPods Max', 'AirPods 3']),
      { label: 'AirPods 4', requete: 'AirPods 4' },
      { label: 'AirPods Pro', requete: 'AirPods Pro' },
      { label: 'AirPods Max', requete: 'AirPods Max' },
      { label: 'AirPods 3', requete: 'AirPods 3' },
    ]};
  const galaxy = qSans.match(/\bgalaxy s(\d{1,2})\b/);
  if (galaxy && !/(ultra|plus|fe|coque|etui|ecran|batterie)/.test(qSans))
    return { question: `Quel Galaxy S${galaxy[1]} ?`, options: [
      tout(`Tous les Galaxy S${galaxy[1]}`,
        [`Galaxy S${galaxy[1]}`, `Galaxy S${galaxy[1]} Ultra`, `Galaxy S${galaxy[1]}+`]),
      { label: `Galaxy S${galaxy[1]}`, requete: `Galaxy S${galaxy[1]}` },
      { label: `Galaxy S${galaxy[1]} Ultra`, requete: `Galaxy S${galaxy[1]} Ultra` },
      { label: `Galaxy S${galaxy[1]}+`, requete: `Galaxy S${galaxy[1]} Plus` },
    ]};
  const pixel = qSans.match(/\bpixel (\d{1,2})\b/);
  if (pixel && !/(pro|xl|\ba\b|coque|etui|ecran|batterie)/.test(qSans))
    return { question: `Quel Pixel ${pixel[1]} ?`, options: [
      tout(`Tous les Pixel ${pixel[1]}`,
        [`Pixel ${pixel[1]}`, `Pixel ${pixel[1]} Pro`, `Pixel ${pixel[1]}a`]),
      { label: `Pixel ${pixel[1]}`, requete: `Pixel ${pixel[1]}` },
      { label: `Pixel ${pixel[1]} Pro`, requete: `Pixel ${pixel[1]} Pro` },
      { label: `Pixel ${pixel[1]}a`, requete: `Pixel ${pixel[1]}a` },
    ]};
  if (/\bipad\b/.test(qSans) && !/(air|pro|mini|generation|gen \d|coque|etui|clavier)/.test(qSans))
    return { question: 'Quel iPad ?', options: [
      tout('Tous les iPad', ['iPad Air', 'iPad Pro', 'iPad mini', 'iPad']),
      { label: 'iPad', requete: 'iPad' },
      { label: 'iPad Air', requete: 'iPad Air' },
      { label: 'iPad Pro', requete: 'iPad Pro' },
      { label: 'iPad mini', requete: 'iPad mini' },
    ]};
  if (/\bmacbook\b/.test(qSans) && !/(air|pro|coque|housse|chargeur)/.test(qSans))
    return { question: 'Quel MacBook ?', options: [
      tout('Tous les MacBook', ['MacBook Air', 'MacBook Pro']),
      { label: 'MacBook Air', requete: 'MacBook Air' },
      { label: 'MacBook Pro', requete: 'MacBook Pro' },
    ]};
  if (/apple watch/.test(qSans) && !/(series|ultra|\bse\b|bracelet|coque)/.test(qSans))
    return { question: 'Quelle Apple Watch ?', options: [
      tout('Toutes les Apple Watch', ['Apple Watch Series', 'Apple Watch Ultra', 'Apple Watch SE']),
      { label: 'Apple Watch Series', requete: 'Apple Watch Series' },
      { label: 'Apple Watch Ultra', requete: 'Apple Watch Ultra' },
      { label: 'Apple Watch SE', requete: 'Apple Watch SE' },
    ]};
  if (/\bconsole\b/.test(qSans) && !/(ps5|ps4|playstation|xbox|switch|manette|jeu)/.test(qSans))
    return { question: 'Quelle console ?', options: [
      tout('Toutes les consoles', ['PS5', 'Xbox Series X', 'Nintendo Switch']),
      { label: 'PS5', requete: 'PS5' },
      { label: 'Xbox Series', requete: 'Xbox Series X' },
      { label: 'Nintendo Switch', requete: 'Nintendo Switch' },
    ]};
  if (/^(smartphone|telephone|téléphone)\b/.test(qSans.trim())
      && !/(iphone|galaxy|pixel|samsung|xiaomi|coque)/.test(qSans))
    return { question: 'Quel smartphone ?', options: [
      tout('Tous les smartphones', ['iPhone', 'Samsung Galaxy', 'Google Pixel']),
      { label: 'iPhone', requete: 'iPhone' },
      { label: 'Samsung Galaxy', requete: 'Samsung Galaxy' },
      { label: 'Google Pixel', requete: 'Google Pixel' },
    ]};
  // 4.9.25 : « casque Sony » / « casque Bose » sans modèle = question
  // du modèle, comme le reste de la tech à variantes.
  if (/casque sony/.test(qSans) && !/(wh|wf|xm\d|ch\d|coque|etui|coussinets)/.test(qSans))
    return { question: 'Quel casque Sony ?', options: [
      tout('Tous les casques Sony', ['Sony WH-1000XM5', 'Sony WH-1000XM4', 'Sony WH-CH720N']),
      { label: 'WH-1000XM5', requete: 'Sony WH-1000XM5' },
      { label: 'WH-1000XM4', requete: 'Sony WH-1000XM4' },
      { label: 'WH-CH720N', requete: 'Sony WH-CH720N' },
    ]};
  if (/casque bose/.test(qSans) && !/(quietcomfort|qc|ultra|coque|etui|coussinets)/.test(qSans))
    return { question: 'Quel casque Bose ?', options: [
      tout('Tous les casques Bose', ['Bose QuietComfort Ultra', 'Bose QuietComfort 45', 'Bose QuietComfort']),
      { label: 'QuietComfort Ultra', requete: 'Bose QuietComfort Ultra' },
      { label: 'QuietComfort 45', requete: 'Bose QuietComfort 45' },
      { label: 'QuietComfort', requete: 'Bose QuietComfort' },
    ]};
  if (/^casque\b/.test(qSans.trim()) && !/(moto|velo|ski|gaming|bluetooth|sans fil|filaire|sony|bose|apple|airpods)/.test(qSans))
    return { question: 'Quel casque ?', options: [
      tout('Tout'),
      { label: 'Sans fil', requete: base, filtre: '(sans fil|bluetooth|wireless)' },
      { label: 'Réduction de bruit', requete: base, filtre: '(reduction de bruit|anc|antibruit)' },
      { label: 'Gaming', requete: base, filtre: '(gaming|micro|ps5|xbox|pc)' },
      { label: 'Filaire', requete: base, filtre: '(filaire|jack|usb)' },
    ]};
  if (/^ecouteurs?\b/.test(qSans.trim()) && !/(sans fil|bluetooth|filaire|airpods|galaxy buds|pixel buds)/.test(qSans))
    return { question: 'Quels écouteurs ?', options: [
      tout('Tout'),
      { label: 'Sans fil', requete: base, filtre: '(sans fil|bluetooth|wireless|true wireless)' },
      { label: 'Réduction de bruit', requete: base, filtre: '(reduction de bruit|anc|antibruit)' },
      { label: 'Filaires', requete: base, filtre: '(filaire|jack|usb c|lightning)' },
    ]};
  if (/^(tv|televiseur|television)\b/.test(qSans.trim()) && !/(oled|qled|led|\d{2,3} pouces|coque)/.test(qSans))
    return { question: 'Quelle TV ?', options: [
      tout('Tout'),
      { label: 'OLED', requete: base, filtre: '\\boled\\b' },
      { label: 'QLED', requete: base, filtre: '\\bqled\\b' },
      { label: 'LED', requete: base, filtre: '\\bled\\b' },
    ]};
  if (/galaxy buds/.test(qSans) && !/(pro|fe|\b[234]\b|coque|etui)/.test(qSans))
    return { question: 'Quels Galaxy Buds ?', options: [
      tout('Tous les Galaxy Buds', ['Galaxy Buds Pro', 'Galaxy Buds']),
      { label: 'Galaxy Buds Pro', requete: 'Galaxy Buds Pro' },
      { label: 'Galaxy Buds', requete: 'Galaxy Buds' },
    ]};
  if (/(clavier|keyboard)/.test(qSans) && !/(azerty|qwerty)/.test(qSans)
      && !/(coque|etui|housse|touches|keycaps)/.test(qSans))
    return { question: 'Quel clavier ?', options: [
      tout('Tout'),
      { label: 'AZERTY', requete: base, filtre: '\\bazerty\\b' },
      { label: 'QWERTY', requete: base, filtre: '\\bqwerty\\b' },
      { label: 'Sans fil', requete: base, filtre: '(sans fil|wireless|bluetooth)' },
      { label: 'Mécanique', requete: base, filtre: '(mecanique|mechanical|switch)' },
    ]};
  if (/imprimante/.test(qSans) && !/(laser|jet d encre|cartouche|toner)/.test(qSans))
    return { question: 'Quelle imprimante ?', options: [
      tout('Tout'),
      { label: 'Laser', requete: base, filtre: '\\blaser\\b' },
      { label: 'Jet d’encre', requete: base, filtre: '(jet d encre|inkjet|ecotank|pixma|deskjet|envy)' },
      { label: 'Wi-Fi', requete: base, filtre: '(wi fi|wifi|wireless)' },
      { label: 'Multifonction', requete: base, filtre: '(multifonction|multifunction|scanner|3 en 1|4 en 1)' },
    ]};
  if (/(canape|sofa)/.test(qSans) && !/(places|angle|cuir|tissu|velours|convertible)/.test(qSans))
    return { question: 'Quel canapé ?', options: [
      tout('Tout'),
      { label: '2 places', requete: base, filtre: '\\b2 places\\b' },
      { label: '3 places', requete: base, filtre: '\\b3 places\\b' },
      { label: 'Angle', requete: base, filtre: "(d angle|angle|meridienne)" },
      { label: 'Cuir', requete: base, filtre: '\\bcuir\\b' },
      { label: 'Tissu', requete: base, filtre: '(tissu|velours|lin)' },
    ]};
  const variantesSimples = [
    [/velo electrique/, 'Quel vélo électrique ?', [['Pliant','(pliant|pliable)'],['VTT','(vtt|mountain)'],['Ville','(ville|urbain|hollandais)'],['Cargo','(cargo|longtail)']]],
    [/^guitare\b|guitare (?!fender|gibson)/, 'Quelle guitare ?', [['Électrique','(electrique|stratocaster|telecaster|les paul)'],['Acoustique','(acoustique|folk|dreadnought)'],['Classique','(classique|nylon)'],['Basse','(basse|bass)']]],
    [/^montre\b/, 'Quelle montre ?', [['Automatique','automatique'],['Quartz','quartz'],['Connectée','(connectee|smartwatch|apple watch|galaxy watch)']]],
    [/tente/, 'Quelle tente ?', [['2 places','\\b2 places\\b'],['4 places','\\b4 places\\b'],['6 places et +','\\b[6-9] places\\b'],['Gonflable','gonflable']]],
    [/frigo|refrigerateur/, 'Quel frigo ?', [['Combiné','combine'],['Américain','americain'],['Mini','mini'],['Congélateur','congelateur']]],
    [/four encastrable/, 'Quel four ?', [['Pyrolyse','pyrolyse'],['Catalyse','catalyse'],['Vapeur','vapeur']]],
    [/climatiseur/, 'Quel climatiseur ?', [['Split','split'],['Mobile','mobile'],['Réversible','reversible']]],
    [/perceuse/, 'Quelle perceuse ?', [['Sans fil','(sans fil|18v|12v|batterie)'],['Filaire','filaire'],['À percussion','percussion']]],
    [/poussette/, 'Quelle poussette ?', [['Canne','canne'],['Combinée','(combinee|trio|nacelle)'],['Tout-terrain','(tout terrain|3 roues)']]],
    [/siege auto/, 'Quel siège auto ?', [['Pivotant','pivotant'],['Isofix','isofix'],['Réhausseur','rehausseur']]],
    [/casque moto/, 'Quel casque moto ?', [['Intégral','integral'],['Jet','\\bjet\\b'],['Modulable','modulable'],['Cross','cross']]],
    [/trottinette electrique/, 'Quelle trottinette ?', [['Légère','(legere|pliable)'],['Grande autonomie','(autonomie|longue distance)'],['Tout-terrain','(tout terrain|off road)']]],
    [/machine a cafe|cafetiere|nespresso/, 'Quelle machine à café ?', [['Capsules','(capsule|nespresso|dolce|tassimo)'],['Grains','(grain|broyeur|expresso)'],['Filtre','filtre']]],
    [/aquarium/, 'Quel aquarium ?', [['Petit (≤ 60 L)','\\b([1-5][0-9]|60) litres\\b'],['Moyen (80-150 L)','\\b(80|100|120|150) litres\\b'],['Grand (200 L et +)','\\b(200|240|300|400|500) litres\\b']]],
    [/^ski\b|skis\b/, 'Quels skis ?', [['Alpin','(alpin|piste)'],['Randonnée','(randonnee|touring)'],['Fond','(fond|nordique)'],['Freeride','freeride']]],
    [/parfum/, 'Quel parfum ?', [['Eau de parfum','eau de parfum'],['Eau de toilette','eau de toilette'],['Extrait','extrait']]],
  ];
  for (const [re, question, opts] of variantesSimples)
    if (re.test(qSans) && !opts.some(([,f]) => new RegExp(f).test(qSans)))
      return { question, options: [tout('Tout'),
        ...opts.map(([label, filtre]) => ({ label, requete: base, filtre }))] };
  return null;
}
// Applique le choix sur les résultats déjà préchargés : la variante
// choisie devient le principal exact, les autres variantes partent en
// « Autres modèles », HS et échanges restent dans leurs volets fermés.
function appliquerVariante(data, option, mode = 'occasion') {
  if (!data || !option || (option.tout && !option.requetesAlt && !option.filtre))
    return data;
  const requete = option.requete || data.recherche;
  const cats = (data.categories || []).map(c => ({ ...c, annonces: [...(c.annonces || [])] }));
  const voisins = cats.find(c => c.id === 'voisins');
  const pool = [...(data.annonces || []).map(a => [a, true]),
    ...(((data.autresModeles || voisins?.annonces) || []).map(a => [a, false]))];
  const principal = [], autres = [], deplaces = [];
  for (const [a, etaitPrincipal] of pool) {
    if (a.hs || estHS(a).hs) { a.hs = true; a.badgeHS = 'Hors service / pour pièces';
      deplaces.push([a, 'hs']); continue; }
    if (estEchangeRecherche(a.titre, a.description)) { deplaces.push([a, 'echanges']); continue; }
    let ok;
    if (option.filtre)
      ok = etaitPrincipal && new RegExp(option.filtre).test(sansAccents(a.titre || ''));
    else {
      const requetes = option.requetesAlt || [requete];
      ok = requetes.some(r => categoriser(a, r, analyserRequete(r), mode) === 'principal');
    }
    (ok ? principal : autres).push(a);
  }
  const prixDe = a => a.prixTotal ?? a.prix ?? 1e9;
  principal.sort((x, y) => (!!x.statutAchat - !!y.statutAchat) || prixDe(x) - prixDe(y));
  autres.sort((x, y) => prixDe(x) - prixDe(y));
  principal.forEach(a => { a.categorie = 'principal'; });
  autres.forEach(a => { a.categorie = 'voisins'; });
  const labels = Object.fromEntries(CATEGORIES.filter(([id]) => id !== 'principal'));
  const planVar = planClassement(requete);
  let categories = cats.filter(c => c.id !== 'voisins' && c.annonces.length
    && (planVar.type !== 'libre' || ['hs', 'echanges', 'textiles', 'voisins'].includes(c.id)));
  for (const [a, id] of deplaces) {
    a.categorie = id;
    let cat = categories.find(c => c.id === id);
    if (!cat) { cat = { id, label: labels[id] || id, annonces: [] }; categories.push(cat); }
    if (!cat.annonces.includes(a)) cat.annonces.push(a);
  }
  // Pas de volet Autres modèles : les autres variantes sortent des
  // résultats (internes seulement, pour re-basculer de variante).
  const ordre = CATEGORIES.map(([id]) => id);
  categories.sort((x, y) => ordre.indexOf(x.id) - ordre.indexOf(y.id));
  categories.forEach(c => { c.nb = c.annonces.length;
    c.annonces.sort((x, y) => prixDe(x) - prixDe(y)); });
  annoterAttributs(principal, requete);
  const dispo = principal.filter(a => !a.statutAchat && a.stock !== 'Rupture de stock' && !a.hs && a.prix != null && a.prix > 0);
  const prix = dispo.map(a => a.prix);
  const med0 = mediane(prix);
  const medCalcule = med0 ? Math.round(mediane(prix.filter(p => p >= med0 * 0.35 && p <= med0 * 3)) || med0) : null;
  const med = prixForceAdmin(q) ?? medCalcule; // 4.1.1 prix habituel forcé (admin)
  const serieux = dispo.filter(a => !med || a.prix >= med * 0.35);
  return { ...data,
    recherche: option.tout ? data.recherche : (option.filtre ? data.recherche : requete),
    varianteChoisie: option.label,
    annonces: principal, nbAnnonces: principal.length, categories, autresModeles: autres,
    categoriePrincipale: option.tout && option.requetesAlt
      ? option.label : labelPrincipal(requete),
    precise: planVar.type === 'produit', generique: false, groupes: [],
    classement: planVar.type,
    prixHabituel: med,
    prixLeMoinsCher: serieux.length ? Math.min(...serieux.map(a => a.prix)) : null,
    mefianceSous: med ? Math.round(med * 0.35) : null,
    description: descriptionProduit(requete, principal, mode),
    filtresIntelligents: filtresIntelligents(principal, requete, mode),
    inclureAussi: analyserRequete(requete).inclureAussi,
  };
}

// 3.2.0 : pastille rouge prix. Occasion > prix neuf de référence =
// PLUS CHER QUE NEUF ; neuf >> prix habituel neuf = TROP CHER.
function annoterTropCher(annonces, reference, mode) {
  if (!reference || reference <= 0) return annonces;
  for (const a of annonces || []) {
    if (a.prix == null) continue;
    if (mode === 'neuf' && a.prix > reference * 1.35) {
      a.tropCher = true; a.pastillePrix = 'TROP CHER';
    } else if (mode !== 'neuf' && a.prix > reference) {
      a.tropCher = true; a.pastillePrix = 'PLUS CHER QUE NEUF';
    }
  }
  return annonces;
}
function trierEnCategories(annonces, q, analyse, mode = 'occasion') {
  analyse = analyse || analyserRequete(q);
  const intention = analyse.intention || normaliserRequete(q);
  // Passe 1 : nature/compatibilité (règles), dédoublonnage annonce+vendeur.
  const brutes = [];
  const vus = new Set(), vusVendeur = new Set();
  for (const a of annonces || []) {
    const titreNorm = sansAccents(a.titre || '').replace(/[^a-z0-9]+/g, ' ').trim();
    if (/^(liste|mosaique|cote \d+|accueil|menu|voir tout)$/.test(titreNorm)) continue;
    const cleDoublon = (a.url || '') + '|' + titreNorm + '|' + (a.prix ?? '');
    const cleTitrePrix = titreNorm + '|' + (a.prix ?? '');
    if (vus.has(cleDoublon) || vus.has(cleTitrePrix)) continue;
    const vend = cleVendeur(a);
    const cleVend = vend ? vend + '|' + titreNorm.slice(0, 60) : null;
    if (cleVend && vusVendeur.has(cleVend)) continue; // même vendeur, même annonce
    if (correctionMatch(a, q)) continue; // signalé par ItZzz : écarté
    vus.add(cleDoublon); vus.add(cleTitrePrix);
    if (cleVend) vusVendeur.add(cleVend);
    normaliserPhotos(a);
    a.pastilles = pastillesEtat(a);
    a.defautGrave = defautGrave(a);
    a._voletRegles = categoriser(a, intention.requeteNettoyee, analyse, mode);
    brutes.push(a);
  }
  // Statistiques du marché principal candidat : le prix devient un signal.
  const statsPrincipal = statistiquesPrix(
    brutes.filter(a => a._voletRegles === 'principal' && !a.hs && !a.statutAchat));
  // Passe 2 : scoring multi-signaux + confiance. Le volet règles ne
  // change que sur preuve forte contraire (batterie en tête, écran de
  // marque gaming rangé accessoire, budget explicite dépassé, exclusion).
  const parId = new Map(CATEGORIES.map(([id]) => [id, []]));
  for (const a of brutes) {
    const sc = scorerAnnonce(a, intention.requeteNettoyee, analyse, { stats: statsPrincipal, mode,
      voletRegles: a._voletRegles, intention });
    a.classement = { volet: sc.volet, confiance: sc.confiance,
      douteux: sc.douteux, raisons: sc.raisons, signaux: sc.signaux,
      probabilites: sc.probabilites, source: sc.source, veto: sc.veto };
    a.confianceClassement = sc.confiance;
    a.douteux = sc.douteux;
    a.categorie = sc.volet;
    delete a._voletRegles;
    if (!parId.has(sc.volet)) parId.set(sc.volet, []);
    parId.get(sc.volet).push(a);
  }
  const parPrix = (liste) => liste.sort((x, y) =>
    (!!x.statutAchat - !!y.statutAchat)
    || (x.stock === 'Rupture de stock') - (y.stock === 'Rupture de stock')
    || (x.prixTotal ?? x.prix ?? 1e9) - (y.prixTotal ?? y.prix ?? 1e9));
  parPrix(parId.get('principal'));
  for (const [id, liste] of parId) if (id !== 'principal') parPrix(liste);
  const idn = identiteRecherche(q);
  const plan = planClassement(q, analyse);
  const qSansTri = sansAccents(q);
  const consoleOuJeuCherche = /\b(ps[1-5]|playstation|xbox|switch|nintendo|game ?boy|gamecube|console|jeu|jeux)\b/.test(qSansTri);
  const categories = CATEGORIES
    .filter(([id]) => id !== 'principal' && id !== 'exclu' && id !== 'voisins' && parId.get(id).length
      && (id !== 'jeux' || consoleOuJeuCherche)
      && (plan.type !== 'libre' || ['hs', 'echanges', 'textiles', 'services', 'pieces'].includes(id)))
    .map(([id, label]) => ({ id,
      label: id === 'accessoires' && plan.type === 'produit' && idn.precise
        ? 'Accessoires pour ' + q.trim() : label,
      nb: parId.get(id).length, annonces: parId.get(id) }));
  return { principal: parId.get('principal'), categories, autresModeles: parId.get('voisins'),
    labelPrincipal: labelPrincipal(q),
    precise: plan.type === 'produit' && idn.precise,
    generique: plan.type === 'produit' && idn.generique,
    classement: plan.type, intention,
    statistiquesPrix: statsPrincipal,
    nbDouteuses: brutes.filter(a => a.douteux).length,
    groupes: plan.type === 'produit' && idn.generique
      ? grouperParModele(parId.get('principal'), q) : [],
    nbTotal: (annonces || []).length };
}
function scorePertinence(a, q) {
  const t = sansAccents(a.titre), mots = tokensModele(q);
  let s = mots.filter(w => t.includes(w)).length * 10;
  if (t.includes(sansAccents(q))) s += 25;
  if (a.photo) s += 3;
  if (a.livraison) s += 2;
  if (a.statutAchat) s -= 100;
  return s;
}

// --- 3.4.0 : Recherche poussée renforcée ---
// Références réelles (catalogues/marchands spécialisés) pour comparer
// style, matériau, forme, motif et époque. Aucune authentification :
// ressemblance seulement, signature/preuve à vérifier sur la pièce.
const PROFILS_DESIGN = {
  'Charles Dudouyt': {
    epoques: ['années 30','années 40','1930','1940','art deco','art déco'],
    materiaux: [['chene massif','chêne massif'],['chene','chêne'],['bois massif','bois massif'],['paille','assise paille'],['rotin','rotin'],['cuivre','ferrures cuivre'],['laiton','ferrures laiton']],
    formes: [['pieds tournes','pieds tournés'],['chapelet','tournage en chapelet'],['boules tournees','boules tournées'],['montants tournes','montants tournés'],['entretoise','entretoises tournées'],['buffet','buffet'],['commode','commode'],['fauteuil','fauteuil bas'],['chaise','chaise'],['tabouret','tabouret'],['console','console'],['armoire','armoire'],['table','table']],
    motifs: [['cercles concentriques','cercles concentriques'],['marqueterie geometrique','marqueterie géométrique'],['marqueterie','marqueterie'],['motifs sculptes','motifs sculptés'],['sculpte','sculpté'],['geometrique','motif géométrique'],['losange','losanges sculptés'],['carres','carrés sculptés']],
    style: [['rustique moderniste','rustique moderniste'],['rustique','esprit rustique'],['brutaliste','esprit brutaliste'],['primitif','forme primitive'],['patine','patine ancienne'],['ancien','ancien'],['vintage','vintage']],
    exclusions: /ikea|conforama|but\b|maisons du monde|action|plastique|melamine|agglomere|mdf|reproduction moderne|style dudouyt neuf/,
    verifier: 'Vérifiez la signature/cachet au dos ou sous la pièce, les assemblages anciens et demandez des photos du dos, des pieds et des motifs en gros plan.',
    references: [
      { nom: 'Pamono — pièces Charles Dudouyt', url: 'https://www.pamono.fr/catalogsearch/result/?q=Charles+Dudouyt', type: 'catalogue marchand' },
      { nom: 'Pamono — chaises Art déco 1940, chêne massif', url: 'https://www.pamono.com/french-art-deco-chairs-by-charles-dudouyt-1940-set-of-6/', type: 'référence forme/matériau' },
      { nom: '1stDibs — buffet chêne et cuivre, cercles concentriques', url: 'https://www.1stdibs.com/fr/meubles/meubles-de-rangement-et-armoires/cr%C3%A9dences/buffet-fran%C3%A7ais-dudouyt-%C3%A0-deux-corps-en-ch%C3%AAne-et-cuivre-vers-1940/id-f_49970652/', type: 'référence motif' },
      { nom: 'Proantic — fauteuil chêne massif, montants tournés', url: 'https://www.proantic.com/1578814-fauteuil-bas-charles-dudouyt-chene-massif-paille-neuve-annees-40.html', type: 'référence forme' },
      { nom: 'Selency — recherche Charles Dudouyt', url: 'https://www.selency.fr/recherche?q=Charles+Dudouyt', type: 'marchand spécialisé' },
    ],
  },
};
const PROFIL_GENERIQUE = {
  epoques: ['années 30','années 40','années 50','1930','1940','1950','art deco','vintage','ancien'],
  materiaux: [['chene massif','chêne massif'],['bois massif','bois massif'],['noyer','noyer'],['teck','teck'],['rotin','rotin'],['cannage','cannage'],['cuir','cuir'],['metal','métal'],['laiton','laiton']],
  formes: [['buffet','buffet'],['commode','commode'],['fauteuil','fauteuil'],['chaise','chaise'],['table','table'],['bureau','bureau'],['armoire','armoire'],['pieds tournes','pieds tournés'],['pieds compas','pieds compas']],
  motifs: [['sculpte','sculpté'],['marqueterie','marqueterie'],['geometrique','motif géométrique'],['cannage','cannage']],
  style: [['art deco','Art déco'],['scandinave','scandinave'],['mid century','mid-century'],['rustique','rustique'],['patine','patine ancienne'],['vintage','vintage']],
  exclusions: /ikea|conforama|plastique|melamine|agglomere|mdf/,
  verifier: 'Vérifiez signature/cachet, matériaux, assemblages et demandez des photos du dos et des détails.',
  references: [
    { nom: 'Pamono — design vintage', url: 'https://www.pamono.fr/', type: 'catalogue marchand' },
    { nom: 'Selency — mobilier vintage', url: 'https://www.selency.fr/', type: 'marchand spécialisé' },
  ],
};
function profilDesigner(nom) {
  if (!nom) return PROFIL_GENERIQUE;
  const cle = Object.keys(PROFILS_DESIGN).find(k => sansAccents(k) === sansAccents(nom));
  if (cle) return PROFILS_DESIGN[cle];
  // Profil générique mais références ciblées sur le nom cherché.
  const q = encodeURIComponent(nom);
  return { ...PROFIL_GENERIQUE, references: [
    { nom: `Pamono — ${nom}`, url: `https://www.pamono.fr/catalogsearch/result/?q=${q}`, type: 'catalogue marchand' },
    { nom: `Selency — ${nom}`, url: `https://www.selency.fr/recherche?q=${q}`, type: 'marchand spécialisé' },
    { nom: `1stDibs — ${nom}`, url: `https://www.1stdibs.com/fr/recherche/?q=${q}`, type: 'catalogue marchand' },
  ]};
}
function referencesDesigner(nom) { return profilDesigner(nom).references; }
function requetesPoussee(designer, q = '') {
  const base = designer?.requetes?.length ? [...designer.requetes]
    : ['meuble années 30 chêne massif','meuble années 40 bois massif','meuble ancien sculpté','buffet ancien chêne massif','chaise ancienne bois massif','fauteuil vintage bois massif','commode ancienne bois massif','meuble art déco bois massif'];
  const formes = ['buffet','commode','fauteuil','chaise','table','armoire'];
  const matieres = designer?.nom === 'Charles Dudouyt'
    ? ['chêne massif sculpté','chêne massif pieds tournés','chêne massif années 40']
    : ['bois massif vintage','bois massif années 50','ancien sculpté'];
  for (const f of formes) for (const m of matieres) base.push(`${f} ${m}`);
  if (q && !designer) base.unshift(q.trim());
  return [...new Set(base.map(s => s.trim()).filter(Boolean))].slice(0, 16);
}
function analyserRessemblance(a, nom) {
  const profil = profilDesigner(nom);
  const t = ' ' + sansAccents([a.titre, a.description, a.etat].filter(Boolean).join(' ')).replace(/[^a-z0-9]+/g, ' ') + ' ';
  const axes = {}; const raisons = [];
  const scorer = (liste, max) => {
    const trouves = [];
    for (const [mot, libelle] of liste) if (t.includes(' ' + sansAccents(mot) + ' ') || t.includes(sansAccents(mot))) {
      if (!trouves.includes(libelle)) trouves.push(libelle);
    }
    return { points: Math.min(max, trouves.length * (max / 2)), trouves };
  };
  const mat = scorer(profil.materiaux, 25), forme = scorer(profil.formes, 25),
        motif = scorer(profil.motifs, 25), style = scorer(profil.style, 15);
  axes.materiau = mat.trouves; axes.forme = forme.trouves;
  axes.motif = motif.trouves; axes.style = style.trouves;
  const epoque = profil.epoques.some(e => t.includes(sansAccents(e)));
  axes.epoque = epoque ? ['époque compatible'] : [];
  let pct = mat.points + forme.points + motif.points + style.points + (epoque ? 10 : 0);
  if (a.photo) pct += 0; // photo seule ne prouve rien
  const exclu = profil.exclusions.test(t);
  if (exclu) pct = Math.min(pct, 15);
  pct = Math.max(0, Math.min(100, Math.round(pct)));
  for (const [lib, liste] of [['matériau', mat.trouves], ['forme', forme.trouves], ['motif', motif.trouves], ['style', style.trouves]])
    if (liste.length) raisons.push(`${lib} : ${liste.slice(0, 2).join(', ')}`);
  if (epoque) raisons.push('époque compatible');
  const nbAxes = [mat, forme, motif, style].filter(x => x.trouves.length).length + (epoque ? 1 : 0);
  const niveau = pct >= 75 && nbAxes >= 3 ? 'ressemblance forte'
    : pct >= 55 && nbAxes >= 2 ? 'ressemblance sérieuse'
    : pct >= 40 && nbAxes >= 2 ? 'ressemblance possible' : 'ressemblance faible';
  return { pct, score: pct / 10, niveau, raisons: raisons.slice(0, 4), axes, nbAxes, exclu,
    references: profil.references, verifier: profil.verifier,
    avertissement: 'Ressemblance seulement, pas une authentification.' };
}

// --- Pépites cachées : ressemblance titre + photo ---
const INDICES_PEPITE = [
  [/chene massif|chene/, 'chêne massif'],
  [/pieds tournes|chapelet|pieds en chapelet/, 'pieds tournés en chapelet'],
  [/marqueterie|geometrique|géométrique/, 'marqueterie géométrique'],
  [/sculpte|sculpté|motifs/, 'motifs sculptés'],
  [/patine|ancien|ancienne|antique/, 'patine ancienne'],
  [/annees 30|années 30|1930/, 'années 30'],
  [/annees 40|années 40|1940/, 'années 40'],
  [/art deco|art déco/, 'esprit Art déco'],
  [/rustique|ferme|campagne/, 'esprit rustique'],
  [/buffet|commode|armoire|table|chaise|fauteuil|bureau|bibliotheque|meuble/, 'meuble de la bonne famille'],
  [/bois massif/, 'bois massif'],
  [/tourne|tourné/, 'bois tourné'],
];
function scoreRessemblance(a, nom) {
  const r = analyserRessemblance(a, nom);
  return { score: r.score, pct: r.pct, niveau: r.niveau, raisons: r.raisons, axes: r.axes, nbAxes: r.nbAxes, exclu: r.exclu, references: r.references, verifier: r.verifier };
}
// Analyse visuelle sur l'appareil, honnête : si la photo est lisible
// (CORS), on mesure les tons bois chauds ; sinon on le dit, sans inventer.
async function analyserPhotoPepite(url) {
  if (!url || typeof Image === 'undefined' || typeof document === 'undefined')
    return { analysee: false, note: '' };
  try {
    const img = await Promise.race([
      new Promise((res, rej) => { const i = new Image(); i.crossOrigin='anonymous'; i.referrerPolicy='no-referrer'; i.onload=()=>res(i); i.onerror=rej; i.src=url; }),
      new Promise((_, rej) => setTimeout(rej, 1500)),
    ]);
    const c = document.createElement('canvas'); c.width=32; c.height=32;
    const ctx = c.getContext('2d'); ctx.drawImage(img,0,0,32,32);
    const d = ctx.getImageData(0,0,32,32).data; // lève si CORS bloque
    let bois=0, total=0;
    for (let i=0;i<d.length;i+=16){ const r=d[i],g=d[i+1],b=d[i+2]; total++;
      if (r>70 && r<210 && g>40 && g<r && b<g && r-b>25) bois++; }
    const part = total ? bois/total : 0;
    return { analysee: true, partBois: Math.round(part*100),
      note: part>=0.25 ? 'photo : tons bois cohérents'
        : part>=0.12 ? 'photo : tons bois présents'
        : 'photo : peu de bois visible' };
  } catch {
    return { analysee: false, note: '' };
  }
}
async function chercherPepites(q, analyse, sites, urlsCertaines) {
  if (!analyse.pepites) return [];
  const sitesPepites = (sites && sites.length) ? sites
    : ['leboncoin','vinted','ebay','selency','pamono','topannonces','2ememain','etsy','paruvendu'];
  const lots = await Promise.all(analyse.pepites.requetes.map(r =>
    rechercher(r, { sites: sitesPepites, sansPepites: true }).catch(() => null)));
  const parUrl = new Map();
  for (const lot of lots) for (const a of (lot?.annonces || [])) {
    if (urlsCertaines.has(a.url) || a.statutAchat) continue;
    if (sansAccents(a.titre).includes(sansAccents(analyse.pepites.nom).split(' ').pop())) continue; // déjà étiqueté = certain
    const r = analyserRessemblance(a, analyse.pepites.nom);
    const { score, raisons } = r;
    if (r.exclu || r.pct < 40 || r.nbAxes < 2) continue; // ressemblance réelle seulement
    if (estHS(a).hs || correctionMatch(a, q)) continue;
    const existant = parUrl.get(a.url);
    if (!existant || score > existant.pepite.score)
      parUrl.set(a.url, { ...a, pepite: { etiquette: `Pourrait correspondre à du ${analyse.pepites.nom}`, raisons, score, pct: r.pct, niveau: r.niveau, axes: r.axes, references: r.references, verifier: r.verifier, avertissement: r.avertissement } });
  }
  const candidates = [...parUrl.values()].sort((x,y)=>y.pepite.score-x.pepite.score).slice(0,32);
  // Effort réel sur les photos des meilleures candidates, en parallèle.
  await Promise.all(candidates.map(async a => {
    const photo = await analyserPhotoPepite(a.photo);
    a.pepite.photoAnalysee = photo.analysee;
    a.pepite.notePhoto = photo.note;
    if (photo.analysee && photo.partBois >= 25) { a.pepite.score += 1; a.pepite.pct = Math.min(100, a.pepite.pct + 10); }
    else if (photo.analysee && photo.partBois < 8) { a.pepite.score -= 0.5; a.pepite.pct = Math.max(0, a.pepite.pct - 5); }
  }));
  return candidates.filter(a => a.pepite.pct >= 40)
    .sort((x,y)=>y.pepite.pct-x.pepite.pct || (x.prix??1e9)-(y.prix??1e9)).slice(0,16);
}

async function rechercher(q, { sites = null, prixMax = null, sansCache = false, patient = false, sansPepites = false, recherchePoussee = null } = {}) {
  q = (q || '').trim().slice(0, 80);
  if (!q) throw new Error('Recherche vide');
  // Annonces du jour (patient) : on laisse vraiment leur chance à
  // Leboncoin/Vinted/eBay (page Leboncoin lourde), plafond 8 s.
  // Recherche normale : plafond dur 3,4 s, vitesse d'abord.
  const delaiMax = patient ? 15000 : 12000; // Leboncoin = visite réelle en onglet
  // 1.8.1 : TOUT c'est TOUT. Une sélection qui couvre tous les sites
  // vaut « aucune restriction » (même cache, mêmes sources que rien coché).
  const tousIds = Object.keys(SOURCES);
  if (sites?.length && tousIds.every(id => sites.includes(id))) sites = null;
  const cle = `v230|${q.toLowerCase()}|${[...(sites || [])].sort().join(',')}|${prixMax || ''}|${patient ? 'patient' : ''}|poussee:${recherchePoussee}|admin:${signatureAdmin()}`;
  const hit = cache.get(cle);
  if (!sansCache && hit && Date.now() - hit.t < (hit.ttl ?? CACHE_TTL_MS))
    return { ...hit.data, cache: true, dureeMs: 0 };

  const nomsTous = (sites?.length ? sites : Object.keys(SOURCES))
    .filter(n => SOURCES[n]);
  const noms = nomsTous.filter(n => !plateformeDesactiveeAdmin(n)
    && !plateformeDesactiveeAdmin(SOURCES[n].nom));
  const nomsOff = nomsTous.filter(n => !noms.includes(n));
  const debut = Date.now();
  // On collecte au fil de l'eau et on répond sans attendre les sites lents :
  // tout est là, ou plafond dur, ou déjà assez d'annonces après le délai
  // minimal. Les sites pas attendus sont signalés « lent », jamais inventés.
  const recus = new Map();
  let reveiller;
  const promesses = noms.map(async nom => {
    const t0 = Date.now();
    try {
      if (reseauAdmin() === 'hors-ligne') throw new Error('Hors-ligne forcé (admin)');
      if (reseauAdmin() === 'lent') await new Promise(r => setTimeout(r, 2500));
      const essentiel = ['leboncoin', 'vinted', 'ebay'].includes(nom);
      const delaiSite = patient && nom === 'leboncoin' ? 11000
        : patient && essentiel ? 7000
        : (SOURCES[nom].timeoutMs ?? TIMEOUT_MS);
      const r = await SOURCES[nom].fn(q, delaiSite);
      recus.set(nom, { site: SOURCES[nom].nom, statut: r.statut, code: r.code || null,
        note: r.note || null, nb: r.annonces.length,
        dureeMs: Date.now() - t0, annonces: r.annonces });
    } catch (e) {
      const expire = e?.name === 'TimeoutError' || e?.name === 'AbortError';
      recus.set(nom, { site: SOURCES[nom].nom, statut: expire ? 'lent' : 'erreur', code: null,
        note: String(e.message || e).slice(0, 120), nb: 0,
        dureeMs: Date.now() - t0, annonces: [] });
    }
    reveiller?.();
  });
  // 1.8.1 : on attend TOUS les sites demandés (chacun a son délai propre).
  // Avant, « assez d'annonces » répondait tôt quand beaucoup de sites
  // étaient demandés, alors qu'un seul site (Leboncoin) était attendu
  // jusqu'au bout : « Tout » donnait moins que « Leboncoin ». Fini.
  const assez = () => recus.size >= noms.length || Date.now() - debut >= delaiMax;
  while (!assez()) {
    const attente = Math.max(50, delaiMax - (Date.now() - debut));
    await Promise.race([
      new Promise(r => { reveiller = r; }),
      new Promise(r => setTimeout(r, attente)),
    ]);
  }
  void Promise.allSettled(promesses); // les retardataires finissent seuls, on ne les attend pas
  const partiel = recus.size < noms.length;
  // Leboncoin en premier dans l'état des sites, puis Vinted, eBay,
  // quel que soit l'ordre de sélection de ItZzz.
  const ordreEssentiels = ['leboncoin', 'vinted', 'ebay'];
  const nomsOrdre = [...noms].sort((a, b) =>
    (ordreEssentiels.indexOf(a) < 0 ? 99 : ordreEssentiels.indexOf(a))
    - (ordreEssentiels.indexOf(b) < 0 ? 99 : ordreEssentiels.indexOf(b)));
  const resultatsOff = nomsOff.map(nom => ({ site: SOURCES[nom].nom,
    statut: 'desactivee', code: null, nb: 0, dureeMs: 0, annonces: [],
    note: 'Désactivée temporairement dans le panneau admin.' }));
  const resultats = [...resultatsOff, ...nomsOrdre.map(nom => recus.get(nom) || {
    site: SOURCES[nom].nom, statut: 'lent', code: null,
    note: 'Réponse trop lente pour le moment ; la recherche n’a pas été prolongée.', nb: 0,
    dureeMs: Date.now() - debut, annonces: [],
  })];

  let toutes = resultats.flatMap(r => r.annonces);
  toutes = [...new Map(toutes.map(a => [a.url, a])).values()];
  const analyse = analyserRequete(q);
  if (prixMax) toutes = toutes.filter(a => a.prix != null && a.prix <= prixMax);
  // 1.5.0 : on regarde toutes les annonces, on trie en catégories
  // intelligentes avant d'afficher. Principal d'abord, reste en dessous.
  const tri = trierEnCategories(toutes, q, analyse, 'occasion');
  // 1.7.0 : le moins cher en premier, tous sites/pays, modèle exact seul.
  const trierListe = (liste) => liste.sort((a, b) => (!!a.statutAchat - !!b.statutAchat)
    || rangAffichage(a) - rangAffichage(b)
    || (a.prixTotal ?? a.prix ?? 1e9) - (b.prixTotal ?? b.prix ?? 1e9)
    || scorePertinence(b, q) - scorePertinence(a, q));
  let annonces = trierListe(tri.principal);
  tri.categories.forEach(c => trierListe(c.annonces));
  annoterAttributs(annonces, q);
  tri.categories.forEach(c => annoterAttributs(c.annonces, q));

  // Prix habituel calculé sur le marché proche (France/Belgique + boutiques) :
  // les annonces pro étrangères (PS5 neuve à 850 € en NL/IT) le fausseraient.
  // Elles restent affichées, avec leur lieu, et peuvent gagner la sélection.
  const voisines = [...PLATEFORMES_ETRANGERES];
  const disponibles = annonces.filter(a => !a.statutAchat && a.stock !== 'Rupture de stock' && !a.hs);
  const locales = disponibles.filter(a => !voisines.includes(a.plateforme));
  const autos = disponibles.filter(a => a.plateforme === 'AutoScout24' && a.prix != null);
  const generalistes = locales.filter(a => a.type !== 'specialise' && a.prix != null);
  const basePrix = autos.length >= 5 ? autos
    : generalistes.length >= 5 ? generalistes
    : (locales.filter(a => a.prix != null).length >= 5 ? locales : []);
  const prix = basePrix.map(a => a.prix).filter(p => p != null && p > 0);
  // Prix habituel robuste : médiane, puis médiane des prix dans la fourchette
  // raisonnable autour d'elle (évite accessoires à 10 € et enchères à 950 €).
  const med0 = mediane(prix);
  const med = med0 ? Math.round(mediane(prix.filter(p => p >= med0 * 0.35 && p <= med0 * 3)) || med0) : null;
  annoterTropCher(annonces, med ? med * 2.2 : null, 'occasion');
  tri.categories.forEach(c => annoterTropCher(c.annonces, med ? med * 2.2 : null, 'occasion'));
  const serieux = disponibles.filter(a => a.prix != null && !a.tropCher && (!med || a.prix >= med * 0.35))
    .sort((a,b)=>(a.prixTotal ?? a.prix) - (b.prixTotal ?? b.prix));
  const data = {
    recherche: q, cache: false, dureeMs: Date.now() - debut,
    nbAnnonces: annonces.length, nbTotal: tri.nbTotal,
    categoriePrincipale: tri.labelPrincipal, categories: tri.categories, autresModeles: tri.autresModeles,
    precise: tri.precise, generique: tri.generique, groupes: tri.groupes,
    classement: tri.classement,
    prixHabituel: med, prixForce: prixForceAdmin(q), prixLeMoinsCher: serieux[0]?.prix ?? (prix.length ? Math.min(...prix) : null),
    mefianceSous: med ? Math.round(med * 0.35) : null,
    sites: resultats.map(({ annonces: _a, ...r }) => r),
    // Petit prix = vraiment le moins cher sérieux ; Meilleure affaire
    // et Choix sûr avec photo dès que possible, trois différentes.
    selection: choisirSelection(serieux,
      [a => a.type !== 'particuliers' && a.livraison, a => a.livraison]),
    annonces,
    description: descriptionProduit(q, annonces, 'occasion'),
    filtresIntelligents: filtresIntelligents(annonces, q, 'occasion'),
    analyse: { tech: analyse.tech, ageTexte: analyse.ageTexte },
    inclureAussi: analyse.inclureAussi,
    pepites: [],
  };
  // 1.8.0 : Recherche poussée (art / meubles anciens). Activée d'office
  // pour designer/vintage, activable sinon, jamais pour la tech de marque.
  if (recherchePoussee === true && !analyse.pepites && !analyse.tech)
    analyse.pepites = { nom: q.trim(), requetes: requetesPoussee(null, q), profil: profilDesigner(q), references: referencesDesigner(q) };
  if (analyse.pepites && !sansPepites && recherchePoussee !== false && flagAdmin('recherchePoussee')) {
    try { data.pepites = await chercherPepites(q, analyse, sites, new Set(annonces.map(a=>a.url))); }
    catch { data.pepites = []; }
    annoterAttributs(data.pepites || [], q);
    data.pepitesInfo = { nom: analyse.pepites.nom, requetes: analyse.pepites.requetes, references: analyse.pepites.references || referencesDesigner(analyse.pepites.nom), verifier: profilDesigner(analyse.pepites.nom).verifier };
    data.dureeMs = Date.now() - debut;
  }
  noterSanteStats(resultats, annonces, med);
  const essentielBloque = resultats.some(r => ['Leboncoin','Vinted','eBay'].includes(r.site) && ['bloque','lent','erreur'].includes(r.statut));
  // Réponse partielle jamais en cache : sinon « Tout » reste tronqué.
  if (!partiel && !essentielBloque) cache.set(cle, { t: Date.now(), data, ttl: CACHE_TTL_MS });
  else cache.delete(cle);
  return data;
}


// ================= MODE NEUF (1.3.0) =================
// Même Searchee, deuxième espace : marchands français, produit neuf,
// moins cher d'abord. 1 requête légère par marchand, aucun contournement,
// aucun prix/stock inventé : si un site bloque ou ne montre rien de
// lisible, son état est affiché tel quel.
const textePropre = (s='') => decode(String(s).replace(/\\u([0-9a-f]{4})/gi, (_,h)=>String.fromCharCode(parseInt(h,16))).replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim();
const DEVISE_SYMBOLE = { '€': 'EUR', '£': 'GBP', '$': 'USD', 'zł': 'PLN',
  'CHF': 'CHF', 'EUR': 'EUR', 'GBP': 'GBP', 'USD': 'USD', 'PLN': 'PLN',
  'SEK': 'SEK', 'DKK': 'DKK', 'NOK': 'NOK', 'CZK': 'CZK', 'HUF': 'HUF',
  'RON': 'RON', 'BGN': 'BGN', 'ISK': 'ISK', 'kr': null };
function prixEtDeviseDepuisHtml(s) {
  if (!s) return { prix: null, devise: null };
  const txt = textePropre(String(s).replace(/<sup[^>]*>\s*(?:€|&euro;|&#x20AC;)\s*<\/sup>\s*(\d{2})/gi, ',$1 €')
    .replace(/<sup[^>]*>\s*(?:€|&euro;|&#x20AC;)\s*(\d{2})\s*<\/sup>/gi, ',$1 €')
    .replace(/€\s*<sup[^>]*>(\d{2})<\/sup>/gi, ',$1 €')
    .replace(/(\d)\s*€\s*<sup[^>]*>(\d{2})<\/sup>/gi, '$1,$2 €')
    .replace(/&#x20AC;|&euro;/gi, '€').replace(/&#163;|&pound;/gi, '£')
    .replace(/&#36;|&dollar;/gi, '$'));
  const symbole = '(?:€|£|\\$|zł|kr|CHF|EUR|GBP|USD|PLN|SEK|DKK|NOK|CZK|HUF|RON|BGN|ISK)';
  const nombre = '(?:\\d{1,3},\\d{5}|\\d{1,3}(?:[ .\u202f\'’]\\d{3})+(?:[,.]\\d{1,2})?|\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:[,.]\\d{1,2})?)';
  const re = new RegExp('(' + symbole + ')\\s*(' + nombre + ')|(' + nombre + ')\\s*(' + symbole + ')', 'gi');
  const candidats = [];
  for (const m of txt.matchAll(re)) {
    const sym = m[1] || m[4], brut = m[2] || m[3];
    const devise = sym.toLowerCase() === 'kr' ? 'KR'
      : (DEVISE_SYMBOLE[sym] ?? DEVISE_SYMBOLE[sym.toUpperCase()] ?? null);
    const prix = prixFr(brut, devise || (sym.toLowerCase() === 'kr' ? 'SEK' : null));
    if (!prix) continue;
    // Un petit prix secondaire (livraison, mensualité, prix au kilo…)
    // ne doit jamais devenir le prix du produit : c'est lui qui donnait
    // « 2,37 € » quand le vrai prix en kr n'était pas lu.
    const avantCtx = txt.slice(Math.max(0, m.index - 45), m.index)
      .split(/[·|\n;]/).pop();
    const apresCtx = txt.slice(m.index + m[0].length,
      m.index + m[0].length + 35).split(/[·|\n;]/)[0];
    const contexte = sansAccents(avantCtx + ' ' + m[0] + ' ' + apresCtx);
    const secondaire = /(livraison|frais de port|port\s|shipping|delivery|\/\s*mois|par mois|mensual|monthly|acompte|par unite|\/\s*(kg|g|l|ml|unite)|au kilo|prix au)/.test(contexte);
    candidats.push({ prix, devise, secondaire, index: m.index });
  }
  const choisi = candidats.find(c => !c.secondaire) || null;
  return choisi ? { prix: choisi.prix, devise: choisi.devise,
      deviseSymbole: choisi.devise === 'KR' ? 'kr' : null,
      deviseAmbigue: choisi.devise === 'KR' }
    : { prix: null, devise: null };
}
function prixDepuisHtml(s) { return prixEtDeviseDepuisHtml(s).prix; }
function livraisonDepuis(segment) {
  const s = sansAccents(textePropre(segment));
  if (/livraison gratuite|livraison offerte|port offert|frais de port offerts/.test(s))
    return { livraison: true, fraisLivraison: 0, livraisonTexte: 'Livraison gratuite' };
  const m = s.match(/livraison[^.]{0,40}?(\d+(?:[,.]\d{1,2})?)\s*(?:€|eur)/);
  if (m) { const f = prixFr(m[1]); return { livraison: true, fraisLivraison: f, livraisonTexte: `Livraison ${f} €` }; }
  if (/livraison|expedie|retrait (en )?magasin|retrait des/.test(s))
    return { livraison: true, fraisLivraison: null, livraisonTexte: /retrait/.test(s) ? 'Retrait magasin' : 'Livraison possible' };
  return { livraison: null, fraisLivraison: null, livraisonTexte: null };
}
// 2.4.0 : stock lu dans les données du marchand, toutes langues des
// sites cherchés. « Out of stock. Email me when it's back in stock. »
// (capture ItZzz) doit sortir de la sélection, pas y trôner.
function stockDepuis(segment) {
  const s = sansAccents(textePropre(segment)).replace(/['’]/g, ' ');
  if (/outofstock|soldout/.test(s.replace(/[^a-z]/g, ''))) return 'Rupture de stock';
  if (/rupture de stock|out of stock|sold out|currently unavailable|temporarily unavailable|indisponible|epuise|non disponible|plus en stock|stock epuise|email me when it s back|notify me when|prevenez moi|me prevenir (quand|des)|ausverkauft|nicht (mehr )?verfugbar|derzeit nicht|agotado|sin stock|esaurito|non disponibile|uitverkocht|niet (meer )?leverbaar|loppuunmyyty|ei saatavilla|wyprzedane|brak w magazynie|slutsald|utsalt/.test(s))
    return 'Rupture de stock';
  if (/precommande|pre-commande|preorder|pre-order|vorbestell|reserva anticipada|preordine|voorbestel|ennakkotilaus|przedsprzedaz/.test(s))
    return 'Précommande';
  if (/stock limite|plus que \d+ (en stock|exemplaires?|articles?)|only \d+ left|derniers exemplaires|quantite limitee|limited (stock|availability)|nur noch \d+|ultimas unidades|ultimi pezzi|nog maar \d+/.test(s))
    return 'Stock limité';
  if (/en stock|in stock|disponible|available|retrait des 1h|retrait en magasin|auf lager|lieferbar|en existencia|disponibile|op voorraad|varastossa|w magazynie|i lager/.test(s))
    return 'En stock';
  return null;
}
function stockDepuisAvailability(valeur) {
  const v = String(valeur || '').replace(/[^a-z]/gi, '').toLowerCase();
  if (!v) return null;
  // Segment de carte avec les deux (produits voisins) : ambigu, on ne conclut pas.
  if (/instock/.test(v) && /(outofstock|soldout)/.test(v)) return null;
  if (/outofstock|soldout|discontinued/.test(v)) return 'Rupture de stock';
  if (/preorder|presale/.test(v)) return 'Précommande';
  if (/limitedavailability/.test(v)) return 'Stock limité';
  if (/instock|onlineonly|instoreonly/.test(v)) return 'En stock';
  return null;
}
const TAUX_APPROX = { EUR: 1, GBP: 1.17, USD: 0.92, PLN: 0.23, SEK: 0.088,
  DKK: 0.134, NOK: 0.094, CHF: 1.05, CZK: 0.041, HUF: 0.0026, RON: 0.20,
  BGN: 0.51, ISK: 0.0067 };
function offreNeuve(o) {
  let liv = o.livraisonTexte !== undefined ? { ...o } : { ...o, ...livraisonDepuis(o.segment || '') };
  const pays = liv.pays || 'France', paysCode = liv.paysCode || 'FR';
  let devise = liv.devise || liv.deviseDetectee || 'EUR';
  if (devise === 'KR' || liv.deviseSymbole === 'kr') {
    devise = { SE: 'SEK', DK: 'DKK', NO: 'NOK', IS: 'ISK' }[paysCode] || 'KR';
  }
  const taux = TAUX_APPROX[devise];
  let prixOriginal = liv.prixOriginal ?? (devise !== 'EUR' ? liv.prix ?? null : null);
  // Devise inconnue (kr sans pays) : on ne fait pas semblant que 1 = 1 €.
  if (taux == null) liv.prix = null;
  if (devise !== 'EUR' && liv.prix != null && liv.prixOriginal == null) {
    prixOriginal = liv.prix;
    liv.prix = Math.round(liv.prix * taux * 100) / 100;
    if (liv.fraisLivraison != null) liv.fraisLivraison = Math.round(liv.fraisLivraison * taux * 100) / 100;
  }
  // Livraison vers la France : seulement si la page le dit, sinon à vérifier.
  const seg = sansAccents(textePropre(liv.segment || '') + ' ' + (liv.description || ''));
  let livraisonFrance = paysCode === 'FR' ? true : null;
  if (paysCode !== 'FR') {
    if (/(livraison|expedition|delivery|shipping|vers|to|nach|hacia|verso)[^.]{0,50}(france|frankreich|francia|frankrijk)/.test(seg)
        || /(france)[^.]{0,30}(livraison|delivery|shipping)/.test(seg)) livraisonFrance = true;
    else if (/(ne livre pas|no delivery|kein versand)[^.]{0,40}(france|frankreich)/.test(seg)) livraisonFrance = false;
    if (livraisonFrance !== true) {
      liv.livraison = livraisonFrance === false ? false : null;
      liv.fraisLivraison = null;
      liv.livraisonTexte = livraisonFrance === false
        ? 'Ne livre pas en France (indiqué)' : 'Livraison vers la France à vérifier';
    } else if (!liv.livraisonTexte) liv.livraisonTexte = 'Livraison vers la France indiquée';
  }
  return annonce({ ...liv, type: 'neuf', etat: 'Neuf', neuf: true,
    pays, paysCode, devise, deviseSymbole: devise === 'KR' ? 'kr' : (liv.deviseSymbole || null),
    prixOriginal: devise === 'KR' ? (prixOriginal ?? liv.prix ?? null) : prixOriginal,
    tauxConversion: devise !== 'EUR' ? (taux ?? null) : null, livraisonFrance,
    avertissementPays: paysCode !== 'FR'
      ? 'Pays différent : vérifiez la garantie, la prise électrique et les conditions de retour.' : null,
    lieu: pays + (liv.livraisonTexte ? ' · ' + liv.livraisonTexte : ''),
    stock: liv.stock ?? stockDepuis(liv.segment || ''),
    prixTotal: (liv.prix != null && liv.fraisLivraison != null) ? liv.prix + liv.fraisLivraison : null });
}
function enrichirPays(annonces, m) {
  return annonces.map(a => offreNeuve({ ...a, pays: m.pays || 'France',
    paysCode: m.paysCode || 'FR', devise: a.deviseDetectee || m.devise || 'EUR',
    segment: a.segment || a.description || '',
    livraisonTexte: (m.paysCode && m.paysCode !== 'FR') ? undefined : a.lieu,
    fraisLivraison: a.fraisLivraison, livraison: a.livraison }));
}
// Cartes LDLC / Rue du Commerce (même famille, pdt-item)
function parsePdtItem(text, plateforme, base) {
  const out = [];
  for (const morceau of text.split('pdt-item').slice(1, 41)) {
    const lien = morceau.match(/href="(\/fiche\/[^"]+|\/p\/[^"]+)"/);
    const titre = textePropre((morceau.match(/title-3[^>]*>(?:<a[^>]*>)?([^<]+)/) || [])[1]
      || (morceau.match(/<img[^>]+alt="([^"]+)"/) || [])[1] || '');
    const desc = textePropre((morceau.match(/class="desc">([\s\S]*?)<\/p>/) || [])[1]
      || (morceau.match(/visually-hidden">([^<]+)/) || [])[1] || '');
    const prix = prixDepuisHtml((morceau.match(/<div class="price">([\s\S]*?)<\/div>/) || [])[1]
      || (morceau.match(/class="price"[^>]*>([\s\S]*?)<\//) || [])[1] || morceau.slice(0, 6000));
    if (!lien || !titre || !prix) continue;
    out.push(offreNeuve({ titre, description: desc, prix, plateforme, segment: morceau.slice(0,6000),
      url: base + decode(lien[1]).split('?')[0],
      photo: (morceau.match(/<img src="([^"]+)"/) || [])[1] || null }));
  }
  return out;
}
function parseMateriel(text) {
  const out = [];
  for (const morceau of text.split('c-products-list__item').slice(1, 41)) {
    const titre = textePropre((morceau.match(/c-product__title">([^<]+)/) || [])[1] || '');
    const lien = morceau.match(/href="(https:\/\/www\.materiel\.net\/produit\/[^"]+)"/);
    const desc = textePropre((morceau.match(/c-product__description">([\s\S]*?)<\/p>/) || [])[1] || '');
    const prix = prixDepuisHtml((morceau.match(/o-product__price">([\s\S]*?)<\/span>/) || [])[1] || '');
    if (!titre || !lien || !prix) continue;
    out.push(offreNeuve({ titre, description: desc, prix, plateforme: 'Materiel.net',
      segment: morceau.slice(0,6000), url: lien[1].split('?')[0],
      photo: (morceau.match(/<img[^>]+src="([^"]+)"/) || [])[1] || null }));
  }
  return out;
}
function parseElectroDepot(text) {
  const out = [], vus = new Set();
  for (const m of text.matchAll(/"itemUrl":"(https:\\\/\\\/www\.electrodepot\.fr\\\/[^"]+?\.html)","imageUrl":"([^"]*)"/g)) {
    const apres = text.slice(m.index, m.index + 2500);
    const nom = (apres.match(/"name":"([^"]+)"/) || [])[1];
    const avant = text.slice(Math.max(0, m.index - 40000), m.index);
    const prixM = [...avant.matchAll(/"standardPrice":\{"attributeName":"standardPrice"[\s\S]{0,220}?"value":"([\d.]+)"/g)].pop()
      || [...avant.matchAll(/"price":\{"attributeName":"Prix"[\s\S]{0,220}?"value":"([\d.]+)"/g)].pop();
    const split = apres.match(/"splitPrice":\{"unit":"(\d+)","decimal":"(\d{2})"\}/);
    const prix = split ? parseFloat(split[1] + '.' + split[2])
      : (prixM ? parseFloat(prixM[1]) : null);
    const url = m[1].replace(/\\\//g, '/');
    if (!nom || !prix || vus.has(url)) continue;
    const stockM = [...avant.matchAll(/"stock":\{"attributeName":"Stock[\s\S]{0,220}?"value":"([\d.]+)"/g)].pop();
    vus.add(url);
    out.push(offreNeuve({ titre: nom, prix, plateforme: 'Electro Dépôt', url,
      photo: m[2].replace(/\\\//g, '/') || null,
      stock: stockM ? (parseFloat(stockM[1]) > 0 ? 'En stock' : 'Rupture de stock') : null,
      livraison: true, livraisonTexte: 'Livraison / retrait magasin' }));
    if (out.length >= 30) break;
  }
  return out;
}
function parseAuchan(text) {
  const out = [];
  for (const morceau of text.split('product-thumbnail__details-wrapper').slice(1, 41)) {
    const seg = morceau.slice(0, 14000);
    const lien = seg.match(/href="(\/[^"]+\/pr-[^"]+)"/);
    const titre = textePropre((seg.match(/itemprop="brand">([^<]+)<\/strong>\s*([^<]+)/)
      ? RegExp.$1 + ' ' + RegExp.$2 : '')
      || (seg.match(/<img alt="([^"]+)"/) || [])[1] || '');
    const prix = prixFr((seg.match(/itemprop="price" content="([\d.]+)"/) || [])[1]);
    if (!lien || !titre || !prix) continue;
    out.push(offreNeuve({ titre, prix, plateforme: 'Auchan', segment: seg,
      url: 'https://www.auchan.fr' + decode(lien[1]).split('?')[0],
      photo: (seg.match(/itemprop="image" content="([^"]+)"/) || [])[1]?.replace(/&amp;/g,'&') || null,
      stock: stockDepuisAvailability(seg) || stockDepuis(seg) }));
  }
  return out;
}
// Lecture générique honnête : JSON-LD Product, sinon rien d'inventé.
function parseJsonLdNeuf(text, plateforme, base) {
  const out = [];
  const visiter = (n) => {
    if (!n || typeof n !== 'object' || out.length >= 30) return;
    if (Array.isArray(n)) { n.forEach(visiter); return; }
    if (n['@type'] === 'Product' && n.name) {
      const offres = Array.isArray(n.offers) ? n.offers : (n.offers ? [n.offers] : []);
      for (const offre of offres) {
        const prix = prixFr(String(offre?.price ?? offre?.lowPrice ?? ''),
          offre?.priceCurrency || n.priceCurrency || null);
        if (!prix) continue;
        const urlBrute = offre.url || n.url || base;
        out.push(offreNeuve({ titre: n.name, description: n.description || '',
          prix, plateforme, deviseDetectee: offre?.priceCurrency || n.priceCurrency || null,
          url: String(urlBrute).startsWith('http') ? urlBrute : base + urlBrute,
          photo: Array.isArray(n.image) ? n.image[0] : (n.image || null),
          stock: stockDepuisAvailability(offre.availability),
          livraison: true, livraisonTexte: 'Livraison possible' }));
      }
    }
    Object.values(n).forEach(visiter);
  };
  blocsJsonLd(text).forEach(visiter);
  return out;
}
// --- Lecture générique (1.4.0) : tout internet lisible, pas que quelques
// sites. JSON-LD, __NEXT_DATA__, cartes génériques lien+prix. Jamais de
// prix inventé : sans prix lu dans la page, pas d'offre.
function urlAbsolue(href, base) {
  try { return new URL(decode(href), base).href.split('#')[0]; } catch { return null; }
}
function parseNextDataNeuf(text, plateforme, base) {
  const out = [], vus = new Set();
  const data = nextData(text);
  if (!data) return out;
  const visiter = (n, prof) => {
    if (!n || typeof n !== 'object' || prof > 12 || out.length >= 30) return;
    if (Array.isArray(n)) { n.forEach(x => visiter(x, prof + 1)); return; }
    const titre = n.name || n.title || n.productName || n.label;
    const prixBrut = n.price ?? n.currentPrice ?? n.salePrice ?? n.priceValue
      ?? n.offers?.price ?? n.offers?.lowPrice;
    const deviseN = n.priceCurrency || n.currency || n.currencyCode
      || n.offers?.priceCurrency || null;
    const prix = typeof prixBrut === 'number' ? prixBrut
      : (typeof prixBrut === 'string' ? prixFr(prixBrut, deviseN) : null);
    const href = n.url || n.href || n.link || n.productUrl || n.permalink;
    if (titre && prix > 1 && href && typeof titre === 'string' && titre.length > 3) {
      const url = urlAbsolue(String(href), base);
      if (url && !vus.has(url)) {
        vus.add(url);
        const img = n.image || n.imageUrl || n.thumbnail || n.picture;
        out.push(offreNeuve({ titre, prix, plateforme, url, deviseDetectee: deviseN,
          photo: typeof img === 'string' ? img : (img?.url || img?.src || null),
          segment: JSON.stringify(n).slice(0, 800) }));
      }
    }
    Object.values(n).forEach(x => visiter(x, prof + 1));
  };
  visiter(data, 0);
  return out;
}
function parseGeneriqueNeuf(text, plateforme, base) {
  const out = [], vus = new Set();
  // Ancres produit : titre (texte, alt, title) + prix € dans les 2500
  // caractères qui suivent, dans la même carte.
  const re = /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]{0,1200}?)<\/a>/gi;
  let m;
  while ((m = re.exec(text)) && out.length < 40) {
    const href = decode(m[1]);
    if (!href || href.startsWith('#') || href.startsWith('javascript')
        || /\/(panier|cart|compte|account|login|connexion|aide|help|contact|blog|avis|review)/i.test(href)) continue;
    const url = urlAbsolue(href, base);
    if (!url || vus.has(url)) continue;
    const interieur = m[2];
    const avant = text.slice(Math.max(0, m.index - 1800), m.index);
    const titre = textePropre((interieur.match(/<img[^>]+alt="([^"]{4,})"/) || [])[1]
      || (m[0].match(/\btitle="([^"]{4,})"/) || [])[1]
      || (m[0].match(/aria-label="([^"]{4,})"/) || [])[1]
      || interieur
      || ([...avant.matchAll(/<img[^>]+alt="([^"]{4,})"/g)].pop() || [])[1] || '');
    if (!titre || titre.length < 4 || titre.length > 180) continue;
    let titreFinal = titre;
    if (!/[a-zà-ÿ]{3,}/i.test(titre) || /^[\d\s.,€()]+$/.test(titre)) {
      const seg = text.slice(m.index, m.index + 3500);
      titreFinal = textePropre((seg.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/) || [])[1]
        || (seg.match(/<img[^>]+alt="([^"]{4,})"/) || [])[1] || '');
      if (!titreFinal || !/[a-zà-ÿ]{3,}/i.test(titreFinal)) continue;
    }
    if (/^(voir|acheter|ajouter|en savoir|détails|details|comparer|accueil|menu)/i.test(titre)) continue;
    const segment = text.slice(m.index, m.index + 6500);
    const { prix, devise: deviseDetectee } = prixEtDeviseDepuisHtml(segment);
    if (!prix || prix < 2) continue;
    vus.add(url);
    out.push(offreNeuve({ titre: titreFinal, prix, plateforme, url, segment, deviseDetectee,
      photo: (segment.match(/<img[^>]+(?:src|data-src)="([^"]+)"/) || [])[1]?.replace(/&amp;/g, '&') || null }));
  }
  return out;
}
// Filet recherche web : résultats Bing / DuckDuckGo / Qwant avec prix lu
// dans le titre ou l'extrait. Étiquette « via recherche web », marchand =
// domaine du résultat. Aucun prix deviné.
function parseRechercheWeb(text, moteur) {
  const out = [], vus = new Set();
  const blocs = text.split(/<li class="b_algo"|<div class="result[^"]*"|<article[^>]*>/).slice(1, 31);
  for (const bloc of blocs) {
    const lien = bloc.match(/href="(https?:\/\/[^"]+)"/);
    if (!lien) continue;
    let url = decode(lien[1]);
    const uddg = url.match(/[?&]uddg=([^&]+)/);
    if (uddg) { try { url = decodeURIComponent(uddg[1]); } catch { /* garde */ } }
    let hote = '';
    try { hote = new URL(url).hostname.replace(/^www\./, ''); } catch { continue; }
    if (/(bing|duckduckgo|qwant|google|youtube|wikipedia|facebook|instagram|tiktok|pinterest)\./.test(hote)) continue;
    if (vus.has(url)) continue;
    const titre = textePropre((bloc.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/) || [])[1]
      || (bloc.match(/class="result__a"[^>]*>([\s\S]*?)<\/a>/) || [])[1] || '');
    const extrait = textePropre(bloc).slice(0, 600);
    let { prix, devise: deviseDetectee } = prixEtDeviseDepuisHtml(titre + ' ' + extrait);
    // « kr » seul est ambigu (SEK/DKK/NOK) : le domaine tranche, sinon
    // on ne publie pas un prix en euros inventé.
    if (prix && !deviseDetectee && /\bkr\b/i.test(titre + ' ' + extrait)) {
      deviseDetectee = /\.se$/.test(hote) ? 'SEK' : /\.dk$/.test(hote) ? 'DKK'
        : /\.no$/.test(hote) ? 'NOK' : null;
      if (!deviseDetectee) continue;
    }
    if (!titre || !prix) continue;
    vus.add(url);
    out.push(offreNeuve({ titre, description: extrait, prix, url, deviseDetectee,
      plateforme: hote + ' (via ' + moteur + ')', segment: extrait,
      livraison: null, livraisonTexte: null, stock: null }));
  }
  return out;
}
function parseAmazon(text, plateforme = 'Amazon France', base = 'https://www.amazon.fr') {
  const out = [], vus = new Set();
  for (const morceau of text.split(/data-component-type="s-search-result"/).slice(1, 41)) {
    const seg = morceau.slice(0, 12000);
    const lien = seg.match(/href="(\/[^"]*\/dp\/[A-Z0-9]{10}[^"]*)"/)
      || seg.match(/href="(\/dp\/[A-Z0-9]{10}[^"]*)"/);
    const titre = textePropre((seg.match(/<h2[^>]*>[\s\S]*?<span[^>]*>([^<]+)<\/span>/) || [])[1]
      || (seg.match(/<img[^>]+alt="([^"]+)"/) || [])[1] || '');
    const horsEcran = (seg.match(/class="a-offscreen">([^<]+)</) || [])[1];
    let { prix, devise: deviseDetectee } = prixEtDeviseDepuisHtml(horsEcran || '');
    if (!prix) {
      // Prix visuel Amazon : symbole, partie entière, centimes en exposant
      // (« kr » + « 2,037 » + « 20 ») — jamais le petit prix d'à côté.
      const entier = (seg.match(/class="a-price-whole">([\d\s.,']+)</) || [])[1];
      const centimes = (seg.match(/class="a-price-fraction">(\d{1,2})</) || [])[1];
      const symbole = (seg.match(/class="a-price-symbol">([^<]+)</) || [])[1]?.trim();
      if (entier) {
        const basePrix = prixFr(entier, symbole === 'kr' ? 'SEK' : null);
        prix = basePrix != null ? basePrix + (centimes ? Number(centimes) / 100 : 0) : null;
        deviseDetectee = DEVISE_SYMBOLE[symbole] ?? null;
      }
    }
    if (!prix) ({ prix, devise: deviseDetectee } = prixEtDeviseDepuisHtml(seg));
    if (!lien || !titre || !prix) continue;
    const url = base + decode(lien[1]).split('?')[0].split('/ref=')[0];
    if (vus.has(url)) continue;
    vus.add(url);
    out.push(offreNeuve({ titre, prix, plateforme, url, segment: seg, deviseDetectee,
      photo: (seg.match(/<img[^>]+src="([^"]+)"/) || [])[1] || null }));
  }
  return out;
}
const MARCHANDS_NEUF = {
  // Comparateurs : ils regardent des centaines de marchands d'un coup.
  idealo: { nom: 'Idealo', visite: true, url: q => `https://www.idealo.fr/prixcomparatif/chercher.html?q=${encodeURIComponent(q)}`, base: 'https://www.idealo.fr' },
  ledenicheur: { nom: 'LeDénicheur', visite: true, url: q => `https://www.ledenicheur.fr/search?query=${encodeURIComponent(q)}`, base: 'https://www.ledenicheur.fr' },
  kelkoo: { nom: 'Kelkoo', visite: true, url: q => `https://www.kelkoo.fr/search?query=${encodeURIComponent(q)}`, base: 'https://www.kelkoo.fr' },
  twenga: { nom: 'Twenga', visite: true, url: q => `https://www.twenga.fr/search/?q=${encodeURIComponent(q)}`, base: 'https://www.twenga.fr' },
  bingshopping: { nom: 'Bing Shopping', url: q => `https://www.bing.com/shop?q=${encodeURIComponent(q)}&setlang=fr&cc=FR`, base: 'https://www.bing.com' },
  // Grands marchands FR (visite réelle si la lecture directe bloque).
  amazon: { nom: 'Amazon France', pays: 'France', paysCode: 'FR', visite: true, parse: parseAmazon, url: q => `https://www.amazon.fr/s?k=${encodeURIComponent(q)}`, base: 'https://www.amazon.fr' },
  cdiscount: { nom: 'Cdiscount', visite: true, url: q => `https://www.cdiscount.com/search/10/${encodeURIComponent(q)}.html`, base: 'https://www.cdiscount.com' },
  fnac: { nom: 'Fnac', visite: true, url: q => `https://www.fnac.com/SearchResult/ResultList.aspx?SCat=0%211&Search=${encodeURIComponent(q)}`, base: 'https://www.fnac.com' },
  darty: { nom: 'Darty', visite: true, url: q => `https://www.darty.com/nav/recherche?text=${encodeURIComponent(q)}`, base: 'https://www.darty.com' },
  boulanger: { nom: 'Boulanger', visite: true, url: q => `https://www.boulanger.com/resultats?tr=${encodeURIComponent(q)}`, base: 'https://www.boulanger.com' },
  leclerc: { nom: 'E.Leclerc', visite: true, url: q => `https://www.e.leclerc/recherche?q=${encodeURIComponent(q)}`, base: 'https://www.e.leclerc' },
  auchan: { nom: 'Auchan', url: q => `https://www.auchan.fr/recherche?text=${encodeURIComponent(q)}`, base: 'https://www.auchan.fr', parse: parseAuchan },
  manomano: { visite: true, nom: 'ManoMano', url: q => `https://www.manomano.fr/recherche/${encodeURIComponent(q)}`, base: 'https://www.manomano.fr' },
  leroymerlin: { nom: 'Leroy Merlin', visite: true, url: q => `https://www.leroymerlin.fr/recherche?q=${encodeURIComponent(q)}`, base: 'https://www.leroymerlin.fr' },
  castorama: { visite: true, nom: 'Castorama', url: q => `https://www.castorama.fr/search?term=${encodeURIComponent(q)}`, base: 'https://www.castorama.fr' },
  electrodepot: { nom: 'Electro Dépôt', url: q => `https://www.electrodepot.fr/catalogsearch/result/?q=${encodeURIComponent(q)}`, base: 'https://www.electrodepot.fr', parse: parseElectroDepot },
  rakuten: { nom: 'Rakuten', visite: true, url: q => `https://fr.shopping.rakuten.com/search/${encodeURIComponent(q)}`, base: 'https://fr.shopping.rakuten.com' },
  // Tech / audio spécialisés.
  ldlc: { nom: 'LDLC', url: q => `https://www.ldlc.com/recherche/${encodeURIComponent(q)}/`, base: 'https://www.ldlc.com', parse: (t) => parsePdtItem(t, 'LDLC', 'https://www.ldlc.com') },
  materiel: { nom: 'Materiel.net', url: q => `https://www.materiel.net/recherche/${encodeURIComponent(q)}/`, base: 'https://www.materiel.net', parse: parseMateriel },
  rueducommerce: { nom: 'Rue du Commerce', url: q => `https://www.rueducommerce.fr/recherche/${encodeURIComponent(q)}`, base: 'https://www.rueducommerce.fr', parse: (t) => parsePdtItem(t, 'Rue du Commerce', 'https://www.rueducommerce.fr') },
  topachat: { visite: true, nom: 'Top Achat', url: q => `https://www.topachat.com/pages/recherche.php?cat=&cherche=${encodeURIComponent(q)}`, base: 'https://www.topachat.com' },
  alternate: { visite: true, nom: 'Alternate', url: q => `https://www.alternate.fr/html/search.html?query=${encodeURIComponent(q)}`, base: 'https://www.alternate.fr' },
  sonvideo: { nom: 'Son-Vidéo', visite: true, url: q => `https://www.son-video.com/recherche?query=${encodeURIComponent(q)}`, base: 'https://www.son-video.com' },
  cobra: { visite: true, nom: 'Cobra', url: q => `https://www.cobra.fr/recherche?controller=search&s=${encodeURIComponent(q)}`, base: 'https://www.cobra.fr' },
  cultura: { nom: 'Cultura', visite: true, url: q => `https://www.cultura.com/search?q=${encodeURIComponent(q)}`, base: 'https://www.cultura.com' },
  decathlon: { nom: 'Decathlon', visite: true, url: q => `https://www.decathlon.fr/search?Ntt=${encodeURIComponent(q)}`, base: 'https://www.decathlon.fr' },
  // Autres pays : comparer aussi hors France (visite réelle si bloqué).
  'amazon-de': { nom: 'Amazon Allemagne', pays: 'Allemagne', paysCode: 'DE', visite: true, parse: t => parseAmazon(t, 'Amazon Allemagne', 'https://www.amazon.de'), url: q => `https://www.amazon.de/s?k=${encodeURIComponent(q)}`, base: 'https://www.amazon.de' },
  'amazon-es': { nom: 'Amazon Espagne', pays: 'Espagne', paysCode: 'ES', visite: true, parse: t => parseAmazon(t, 'Amazon Espagne', 'https://www.amazon.es'), url: q => `https://www.amazon.es/s?k=${encodeURIComponent(q)}`, base: 'https://www.amazon.es' },
  'amazon-it': { nom: 'Amazon Italie', pays: 'Italie', paysCode: 'IT', visite: true, parse: t => parseAmazon(t, 'Amazon Italie', 'https://www.amazon.it'), url: q => `https://www.amazon.it/s?k=${encodeURIComponent(q)}`, base: 'https://www.amazon.it' },
  'amazon-nl': { nom: 'Amazon Pays-Bas', pays: 'Pays-Bas', paysCode: 'NL', visite: true, parse: t => parseAmazon(t, 'Amazon Pays-Bas', 'https://www.amazon.nl'), url: q => `https://www.amazon.nl/s?k=${encodeURIComponent(q)}`, base: 'https://www.amazon.nl' },
  'amazon-be': { nom: 'Amazon Belgique', pays: 'Belgique', paysCode: 'BE', visite: true, parse: t => parseAmazon(t, 'Amazon Belgique', 'https://www.amazon.com.be'), url: q => `https://www.amazon.com.be/s?k=${encodeURIComponent(q)}`, base: 'https://www.amazon.com.be' },
  'amazon-uk': { nom: 'Amazon Royaume-Uni', pays: 'Royaume-Uni', paysCode: 'GB', devise: 'GBP', visite: true, parse: t => parseAmazon(t, 'Amazon Royaume-Uni', 'https://www.amazon.co.uk'), url: q => `https://www.amazon.co.uk/s?k=${encodeURIComponent(q)}`, base: 'https://www.amazon.co.uk' },
  'amazon-pl': { nom: 'Amazon Pologne', pays: 'Pologne', paysCode: 'PL', devise: 'PLN', visite: true, parse: t => parseAmazon(t, 'Amazon Pologne', 'https://www.amazon.pl'), url: q => `https://www.amazon.pl/s?k=${encodeURIComponent(q)}`, base: 'https://www.amazon.pl' },
  'amazon-se': { nom: 'Amazon Suède', pays: 'Suède', paysCode: 'SE', devise: 'SEK', visite: true, parse: t => parseAmazon(t, 'Amazon Suède', 'https://www.amazon.se'), url: q => `https://www.amazon.se/s?k=${encodeURIComponent(q)}`, base: 'https://www.amazon.se' },
  'idealo-de': { nom: 'Idealo Allemagne', pays: 'Allemagne', paysCode: 'DE', visite: true, url: q => `https://www.idealo.de/preisvergleich/MainSearchProductCategory.html?q=${encodeURIComponent(q)}`, base: 'https://www.idealo.de' },
  'idealo-es': { nom: 'Idealo Espagne', pays: 'Espagne', paysCode: 'ES', visite: true, url: q => `https://www.idealo.es/precios/comparador.html?q=${encodeURIComponent(q)}`, base: 'https://www.idealo.es' },
  'mediamarkt-de': { nom: 'MediaMarkt Allemagne', pays: 'Allemagne', paysCode: 'DE', visite: true, url: q => `https://www.mediamarkt.de/de/search.html?query=${encodeURIComponent(q)}`, base: 'https://www.mediamarkt.de' },
  'saturn-de': { nom: 'Saturn Allemagne', pays: 'Allemagne', paysCode: 'DE', visite: true, url: q => `https://www.saturn.de/de/search.html?query=${encodeURIComponent(q)}`, base: 'https://www.saturn.de' },
  'alternate-de': { nom: 'Alternate Allemagne', pays: 'Allemagne', paysCode: 'DE', visite: true, url: q => `https://www.alternate.de/html/search.html?query=${encodeURIComponent(q)}`, base: 'https://www.alternate.de' },
  'bol-nl': { nom: 'bol Pays-Bas', pays: 'Pays-Bas', paysCode: 'NL', visite: true, url: q => `https://www.bol.com/nl/nl/s/?searchtext=${encodeURIComponent(q)}`, base: 'https://www.bol.com' },
  'coolblue-nl': { nom: 'Coolblue Pays-Bas', pays: 'Pays-Bas', paysCode: 'NL', visite: true, url: q => `https://www.coolblue.nl/zoeken?query=${encodeURIComponent(q)}`, base: 'https://www.coolblue.nl' },
  'pccomponentes-es': { nom: 'PcComponentes Espagne', pays: 'Espagne', paysCode: 'ES', visite: true, url: q => `https://www.pccomponentes.com/buscar/?query=${encodeURIComponent(q)}`, base: 'https://www.pccomponentes.com' },
  'mediaworld-it': { nom: 'MediaWorld Italie', pays: 'Italie', paysCode: 'IT', visite: true, url: q => `https://www.mediaworld.it/it/search.html?query=${encodeURIComponent(q)}`, base: 'https://www.mediaworld.it' },
  'currys-uk': { nom: 'Currys Royaume-Uni', pays: 'Royaume-Uni', paysCode: 'GB', devise: 'GBP', visite: true, url: q => `https://www.currys.co.uk/search?q=${encodeURIComponent(q)}`, base: 'https://www.currys.co.uk' },
  'argos-uk': { nom: 'Argos Royaume-Uni', pays: 'Royaume-Uni', paysCode: 'GB', devise: 'GBP', visite: true, url: q => `https://www.argos.co.uk/search/${encodeURIComponent(q)}/`, base: 'https://www.argos.co.uk' },
  // Filet tout internet : recherche web publique avec prix.
  bingweb: { nom: 'Recherche web (Bing)', web: 'Bing', url: q => `https://www.bing.com/search?q=${encodeURIComponent('"' + q + '" acheter prix €')}&setlang=fr&cc=FR`, base: 'https://www.bing.com' },
  ddgweb: { nom: 'Recherche web (DuckDuckGo)', web: 'DuckDuckGo', url: q => `https://html.duckduckgo.com/html/?q=${encodeURIComponent('"' + q + '" acheter prix')}`, base: 'https://html.duckduckgo.com' },
  qwantweb: { nom: 'Recherche web (Qwant)', web: 'Qwant', url: q => `https://www.qwant.com/?q=${encodeURIComponent('"' + q + '" acheter prix')}&t=web`, base: 'https://www.qwant.com' },
};
// Boutiques officielles des marques, ajoutées quand la marque est cherchée.
const MARQUES_NEUF = [
  ['soundcore', 'Soundcore (officiel)', q => `https://fr.soundcore.com/search?q=${encodeURIComponent(q)}`, 'https://fr.soundcore.com'],
  ['anker', 'Anker (officiel)', q => `https://fr.anker.com/search?q=${encodeURIComponent(q)}`, 'https://fr.anker.com'],
  ['samsung', 'Samsung (officiel)', q => `https://www.samsung.com/fr/search/?searchvalue=${encodeURIComponent(q)}`, 'https://www.samsung.com'],
  ['apple', 'Apple (officiel)', q => `https://www.apple.com/fr/search/${encodeURIComponent(q)}`, 'https://www.apple.com'],
  ['sony', 'Sony (officiel)', q => `https://www.sony.fr/search?query=${encodeURIComponent(q)}`, 'https://www.sony.fr'],
  ['logitech', 'Logitech (officiel)', q => `https://www.logitech.com/fr-fr/search?q=${encodeURIComponent(q)}`, 'https://www.logitech.com'],
  ['jbl', 'JBL (officiel)', q => `https://fr.jbl.com/search?q=${encodeURIComponent(q)}`, 'https://fr.jbl.com'],
  ['bose', 'Bose (officiel)', q => `https://www.bose.fr/fr_fr/search.html?q=${encodeURIComponent(q)}`, 'https://www.bose.fr'],
  ['dyson', 'Dyson (officiel)', q => `https://www.dyson.fr/search-results?q=${encodeURIComponent(q)}`, 'https://www.dyson.fr'],
  ['philips', 'Philips (officiel)', q => `https://www.philips.fr/search.html#q=${encodeURIComponent(q)}`, 'https://www.philips.fr'],
  ['xiaomi', 'Xiaomi (officiel)', q => `https://www.mi.com/fr/search?q=${encodeURIComponent(q)}`, 'https://www.mi.com'],
  ['honor', 'Honor (officiel)', q => `https://www.hihonor.com/fr/search/?q=${encodeURIComponent(q)}`, 'https://www.hihonor.com'],
  ['rowenta', 'Rowenta (officiel)', q => `https://www.rowenta.fr/search?q=${encodeURIComponent(q)}`, 'https://www.rowenta.fr'],
  ['tefal', 'Tefal (officiel)', q => `https://www.tefal.fr/search?q=${encodeURIComponent(q)}`, 'https://www.tefal.fr'],
  ['moulinex', 'Moulinex (officiel)', q => `https://www.moulinex.fr/search?q=${encodeURIComponent(q)}`, 'https://www.moulinex.fr'],
  ['garmin', 'Garmin (officiel)', q => `https://www.garmin.com/fr-FR/search/?q=${encodeURIComponent(q)}`, 'https://www.garmin.com'],
];
function marchandsPour(q, sites) {
  const qSans = sansAccents(q);
  const liste = Object.entries(MARCHANDS_NEUF)
    .filter(([id]) => !sites?.length || sites.includes(id))
    .map(([id, m]) => ({ id, ...m }));
  if (!sites?.length) {
    for (const [cle, nom, url, base] of MARQUES_NEUF)
      if (new RegExp(`(^|[^a-z0-9])${cle}([^a-z0-9]|$)`).test(qSans))
        liste.push({ id: 'marque-' + cle, nom, url, base, visite: true });
  }
  return liste;
}
// Visite réelle (onglet arrière-plan extension / WebView invisible appli),
// comme Leboncoin : même visite que si ItZzz ouvrait la page. Captcha =
// bloqué honnête, aucun contournement. Plafond de visites par recherche.
let visitesNeufRestantes = 0;
async function visiteReelleNeuf(m, q) {
  if (visitesNeufRestantes <= 0) return null;
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) return null;
  visitesNeufRestantes--;
  try {
    const r = await chrome.runtime.sendMessage({
      type: 'searchee-visite-neuf', url: m.url(q), nom: m.nom, delaiMs: 9000 });
    if (!r) return null;
    const annonces = enrichirPays((r.annonces || []).map(a => offreNeuve({
      titre: a.titre, prix: a.prix, plateforme: a.plateforme || m.nom,
      url: a.url, photo: a.photo || null, segment: a.segment || '' })), m);
    return { statut: annonces.length ? 'ok' : (r.statut || 'vide'),
      code: r.code || null, annonces, note: r.note || null };
  } catch { return null; }
}
async function marchandNeuf(m, q, delai = 6000) {
  let direct = null;
  try {
    const { status, text } = await getText(m.url(q), {}, UA, delai);
    if (status === 200 && text.length >= 500) {
      let out = m.web ? parseRechercheWeb(text, m.web)
        : (m.parse ? m.parse(text) : []);
      if (!out.length && !m.web) out = parseJsonLdNeuf(text, m.nom, m.base);
      if (!out.length && !m.web) out = parseNextDataNeuf(text, m.nom, m.base);
      if (!out.length && !m.web) out = parseGeneriqueNeuf(text, m.nom, m.base);
      if (out.length) return { statut: 'ok', annonces: enrichirPays(out, m) };
      direct = { statut: 'pas_encore', annonces: [],
        note: `${m.nom} n’affiche pas ses prix sur la page publique lisible.` };
    } else {
      direct = { statut: 'bloque', code: status, annonces: [],
        note: `${m.nom} bloque temporairement la lecture automatique.` };
    }
  } catch (e) {
    const expire = e?.name === 'TimeoutError' || e?.name === 'AbortError';
    direct = { statut: expire ? 'lent' : 'erreur', annonces: [],
      note: String(e.message || e).slice(0, 120) };
  }
  // Lecture directe bloquée/vide : visite réelle si ce marchand le mérite.
  if (m.visite && !m.web) {
    const visite = await visiteReelleNeuf(m, q);
    if (visite?.annonces?.length) return visite;
    if (visite?.statut === 'bloque') return visite;
  }
  return direct;
}
// Pertinence neuf : produit exact (P41i = P 41i = P41I), pas les
// accessoires/consommables seuls.
const ACCESSOIRES_NEUF = ['cartouche','toner','encre','papier','cable','chargeur','housse','coque','etui','tete d impression','bac a papier','rouleau','tambour','kit de nettoyage','support','adaptateur','batterie','filtre','sac ','aspirateur a main seul','notice','extension de garantie','garantie','installation','location','abonnement','reconditionne','occasion','pour pieces'];
const compact = (s) => sansAccents(s).replace(/[^a-z0-9]/g, '');
function filtrerNeuf(offres, q) {
  const qSans = sansAccents(q);
  const chercheAccessoire = /(coque|etui|housse|chargeur|cable|cartouche|toner)/.test(qSans);
  return offres.filter(a => {
    const titre = sansAccents(a.titre);
    if (!chercheAccessoire && ACCESSOIRES_NEUF.some(w => titre.startsWith(w))) return false;
    if (/(reconditionne|occasion|pour pieces)/.test(titre) && !qSans.includes('reconditionne')) return false;
    if (/cartouche|toner/.test(titre) && !/cartouche|toner/.test(qSans)) return false;
    return correspondExact(a.titre, q, analyserRequete(q));
  });
}
const cacheNeuf = new Map();
async function rechercherNeuf(q, { sites = null, prixMax = null, sansCache = false } = {}) {
  q = (q || '').trim().slice(0, 80);
  if (!q) throw new Error('Recherche vide');
  // 1.8.1 : sélection = tous les marchands connus => aucune restriction,
  // donc aussi boutiques officielles de marques (ajoutées si rien coché).
  if (sites?.length && Object.keys(MARCHANDS_NEUF).every(id => sites.includes(id))) sites = null;
  const cle = 'v230|' + q.toLowerCase() + '|' + [...(sites || [])].sort().join(',') + '|' + (prixMax || '') + '|admin:' + signatureAdmin();
  const hit = cacheNeuf.get(cle);
  if (!sansCache && hit && Date.now() - hit.t < hit.ttl)
    return { ...hit.data, cache: true, dureeMs: 0 };
  const marchands = marchandsPour(q, sites)
    .filter(m => !plateformeDesactiveeAdmin(m.nom));
  visitesNeufRestantes = 12; // plafond visites réelles par recherche
  const debut = Date.now();
  const resultats = await Promise.all(marchands.map(async m => {
    const t0 = Date.now();
    try {
      if (reseauAdmin() === 'hors-ligne') throw new Error('Hors-ligne forcé (admin)');
      if (reseauAdmin() === 'lent') await new Promise(r => setTimeout(r, 2500));
      const r = await marchandNeuf(m, q);
      return { site: m.nom, statut: r.statut, code: r.code || null,
        note: r.note || null, nb: r.annonces.length, dureeMs: Date.now() - t0, annonces: r.annonces };
    } catch (e) {
      const expire = e?.name === 'TimeoutError' || e?.name === 'AbortError';
      return { site: m.nom, statut: expire ? 'lent' : 'erreur', code: null,
        note: String(e.message || e).slice(0, 120), nb: 0, dureeMs: Date.now() - t0, annonces: [] };
    }
  }));
  let offres = resultats.flatMap(r => r.annonces);
  // Déduplication : même URL, ou même marchand + même prix + même titre.
  const vus = new Set();
  offres = offres.filter(a => {
    const k1 = a.url, k2 = a.plateforme + '|' + a.prix + '|' + compact(a.titre).slice(0, 60);
    if (vus.has(k1) || vus.has(k2)) return false;
    vus.add(k1); vus.add(k2); return true;
  });
  if (prixMax) offres = offres.filter(a => a.prix != null && a.prix <= prixMax);
  // 1.5.0 : catégories intelligentes aussi en neuf (imprimante d'abord,
  // cartouches/papier/accessoires en dessous, rien supprimé).
  const triNeuf = trierEnCategories(offres, q, analyserRequete(q), 'neuf');
  const trierNeuf = (liste) => liste.sort((a, b) => (a.stock === 'Rupture de stock') - (b.stock === 'Rupture de stock') || rangAffichage(a) - rangAffichage(b) || (a.prixTotal ?? a.prix ?? 1e9) - (b.prixTotal ?? b.prix ?? 1e9));
  offres = trierNeuf(triNeuf.principal);
  triNeuf.categories.forEach(c => trierNeuf(c.annonces));
  annoterAttributs(offres, q);
  triNeuf.categories.forEach(c => annoterAttributs(c.annonces, q));
  const prix = offres.filter(a => a.stock !== 'Rupture de stock').map(a => a.prix).filter(p => p != null);
  const med = prixForceAdmin(q) ?? (prix.length ? Math.round(mediane(prix)) : null);
  annoterTropCher(offres, med, 'neuf');
  triNeuf.categories.forEach(c => annoterTropCher(c.annonces, med, 'neuf'));
  const dispo = offres.filter(a => a.stock !== 'Rupture de stock' && a.prix != null && !a.hs && !a.tropCher);
  const data = {
    recherche: q, mode: 'neuf', cache: false, dureeMs: Date.now() - debut,
    nbAnnonces: offres.length, nbTotal: triNeuf.nbTotal,
    categoriePrincipale: triNeuf.labelPrincipal, categories: triNeuf.categories, autresModeles: triNeuf.autresModeles,
    precise: triNeuf.precise, generique: triNeuf.generique, groupes: triNeuf.groupes,
    classement: triNeuf.classement,
    prixHabituel: med,
    prixLeMoinsCher: dispo[0]?.prix ?? null, mefianceSous: null,
    sites: resultats.map(({ annonces: _a, ...r }) => r),
    selection: choisirSelection(dispo,
      [a => a.stock === 'En stock', a => a.livraison]),
    annonces: offres,
    description: descriptionProduit(q, offres, 'neuf'),
    filtresIntelligents: filtresIntelligents(offres, q, 'neuf'),
    analyse: { tech: analyserRequete(q).tech, ageTexte: ageProduit(sansAccents(q)) },
    inclureAussi: [], pepites: [],
  };
  noterSanteStats(resultats, offres, med);
  const partiel = resultats.some(r => ['bloque','lent','erreur','pas_encore'].includes(r.statut));
  cacheNeuf.set(cle, { t: Date.now(), data, ttl: (partiel ? 3 : 10) * 60 * 1000 }); // cache court
  return data;
}


// --- Vérification du bon produit par l'image ---
// Forme de l'objet sur la photo (boîte englobante, proportions) comparée
// au type attendu. Contradiction nette seulement (clavier attendu, objet
// vertical type paquet de cartes) : l'offre sort du principal vers
// rangé à part. Image illisible = non vérifié, jamais de devinette.
// Pas de modèle de vision : forme/type, pas le modèle exact sur la photo.
function typeAttenduImage(q){
  const qs = tokensTitre(q).join(' ');
  const connu = modeleConnu(q);
  if (connu) return connu.categorie;
  if (/\b(ps5|ps4|playstation|xbox|switch|console)\b/.test(qs)) return 'console';
  if (/\b(clavier|keyboard)\b/.test(qs)) return 'clavier';
  if (/\b(ecouteurs|airpods|buds)\b/.test(qs)) return 'ecouteurs';
  if (/\b(casque|headset)\b/.test(qs)) return 'casque';
  if (/\b(iphone|smartphone|telephone|galaxy|pixel)\b/.test(qs)) return 'telephone';
  if (/\b(imprimante|printer)\b/.test(qs)) return 'imprimante';
  if (/\b(canape|sofa)\b/.test(qs)) return 'canape';
  if (/\b(manette|dualsense|dualshock|joy con)\b/.test(qs)) return 'manette';
  // 4.7.5 : écran/moniteur/TV — avant, aucun type, donc aucune
  // vérification d'image pour « écran gaming » (capture ItZzz).
  if (/\b(ecran|moniteur|monitor|bildschirm|pantalla|ecra|schermo|scherm|televiseur|tv)\b/.test(qs)) return 'ecran';
  if (/\b(souris|mouse)\b/.test(qs)) return 'souris';
  return null;
}
function classerFormeImage(mesures, type){
  if (!mesures || !type) return { statut:'non-verifie', raison:'image non lisible ou type inconnu' };
  const a = mesures.aspectBoite;
  if (type==='clavier'){
    if (a < 0.95) return { statut:'contradiction', raison:'photo : objet vertical, pas la forme large d’un clavier (paquet/cartes ?)' };
    if (a >= 1.7) return { statut:'coherent', raison:'photo : forme large de clavier' };
    return { statut:'non-verifie', raison:'photo : forme pas assez nette pour conclure' };
  }
  if (type==='console'){
    if (a >= 2.3 && mesures.remplissage < 0.45) return { statut:'contradiction', raison:'photo : forme large et basse, plutôt manette/accessoire que console' };
    // Objet vertical plein cadre : téléphone ou boîte de jeu possibles.
    // Pas une preuve seul (console debout), mais avec un prix suspect
    // ou un titre qui n'affirme pas la console, ça sort du principal.
    if (a < 0.95 && mesures.remplissage > 0.45) return { statut:'forme-suspecte', raison:'photo : objet vertical plein cadre, plutôt téléphone ou boîte de jeu' };
    if (a >= 1.1) return { statut:'coherent', raison:'photo : forme compatible avec une console' };
    return { statut:'non-verifie', raison:'photo : forme compatible sans certitude' };
  }
  if (type==='ecouteurs'){
    if (a >= 2.2) return { statut:'contradiction', raison:'photo : objet très large, pas des écouteurs/boîtier' };
    return { statut:'non-verifie', raison:'photo : forme compatible sans certitude' };
  }
  if (type==='telephone'){
    if (a >= 1.5) return { statut:'contradiction', raison:'photo : objet horizontal, pas la forme d’un téléphone' };
    if (a <= 0.75) return { statut:'coherent', raison:'photo : forme verticale de téléphone' };
    return { statut:'non-verifie', raison:'photo : forme pas assez nette' };
  }
  if (type==='ecran'){
    // Un écran/moniteur est large. Objet vertical plein cadre =
    // batterie de téléphone, téléphone, boîte : contradiction nette.
    if (a < 0.8) return { statut:'contradiction', raison:'photo : objet vertical, pas la forme large d’un écran (batterie/téléphone ?)' };
    if (a >= 1.25) return { statut:'coherent', raison:'photo : forme large d’écran' };
    return { statut:'non-verifie', raison:'photo : forme pas assez nette pour conclure' };
  }
  if (type==='casque'){
    if (a >= 2.2) return { statut:'contradiction', raison:'photo : objet très large, pas un casque' };
    return { statut:'non-verifie', raison:'photo : forme compatible sans certitude' };
  }
  if (type==='manette'){
    if (a < 0.8 || a >= 2.8) return { statut:'contradiction', raison:'photo : pas la forme d’une manette' };
    if (a >= 1.15 && a <= 2.3) return { statut:'coherent', raison:'photo : forme de manette' };
    return { statut:'non-verifie', raison:'photo : forme pas assez nette' };
  }
  if (type==='imprimante'){
    if (a < 0.75) return { statut:'contradiction', raison:'photo : objet vertical, pas une imprimante' };
    return { statut:'non-verifie', raison:'photo : forme compatible sans certitude' };
  }
  if (type==='souris'){
    if (a >= 1.6) return { statut:'contradiction', raison:'photo : objet horizontal large, pas une souris' };
    return { statut:'non-verifie', raison:'photo : forme compatible sans certitude' };
  }
  if (type==='canape'){
    if (a < 1.1) return { statut:'contradiction', raison:'photo : objet vertical, pas un canapé' };
    return { statut:'non-verifie', raison:'photo : forme compatible sans certitude' };
  }
  return { statut:'non-verifie', raison:'type non classable par la forme' };
}
const cacheMesureImage = new Map();
function mesurerImage(url){
  if (cacheMesureImage.has(url)) return cacheMesureImage.get(url);
  const promesse = mesurerImageBrute(url);
  cacheMesureImage.set(url, promesse);
  if (cacheMesureImage.size > 300)
    cacheMesureImage.delete(cacheMesureImage.keys().next().value);
  return promesse;
}
function mesurerImageBrute(url){
  return new Promise((resolve)=>{
    if (typeof Image==='undefined' || typeof document==='undefined' || !url) return resolve(null);
    const img = new Image(); img.crossOrigin='anonymous';
    const fini = setTimeout(()=>resolve(null), 2500);
    img.onload = ()=>{
      clearTimeout(fini);
      try{
        const N=64, cv=document.createElement('canvas'); cv.width=N; cv.height=N;
        const cx=cv.getContext('2d'); cx.drawImage(img,0,0,N,N);
        const d=cx.getImageData(0,0,N,N).data;
        const lum=[]; for(let i=0;i<N*N;i++) lum.push((d[i*4]+d[i*4+1]+d[i*4+2])/3);
        const fond=(lum[0]+lum[N-1]+lum[N*(N-1)]+lum[N*N-1])/4;
        let minX=N,maxX=0,minY=N,maxY=0,nb=0;
        for(let y=0;y<N;y++)for(let x=0;x<N;x++){
          if(Math.abs(lum[y*N+x]-fond)>28){ nb++; if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y; }
        }
        if(nb<80 || maxX<=minX || maxY<=minY) return resolve(null);
        const ratioImg=(img.naturalWidth||1)/(img.naturalHeight||1);
        const aspectBoite=((maxX-minX+1)/(maxY-minY+1))*ratioImg;
        resolve({ aspectBoite, remplissage:nb/(N*N), largeur:img.naturalWidth, hauteur:img.naturalHeight });
      }catch(e){ resolve(null); }
    };
    img.onerror=()=>{ clearTimeout(fini); resolve(null); };
    img.src=url;
  });
}
async function verifierImagesPrincipal(data, q, mode = 'occasion') {
  if (!data?.annonces?.length) return data;
  const type = typeAttenduImage(q);
  const analyse = analyserRequete(q);
  const plan = planClassement(q, analyse); // libre = directs, pas de reclassement produit
  const prixDe = a => a.prixTotal ?? a.prix ?? null;
  const prixTri = data.annonces.filter(a=>!a.hs && !a.statutAchat).map(prixDe).filter(p=>p!=null && p>0).sort((x,y)=>x-y);
  const med = data.prixHabituel || (prixTri.length ? prixTri[Math.floor(prixTri.length/2)] : null);
  const seuilSuspect = med ? med * 0.35 : null;
  // 1.9.0 : CHAQUE candidat principal est ré-analysé annonce par annonce
  // avant sélection / moins cher : titre (jeu ? échange ? autre produit ?),
  // état et HS (titre + description + état), prix suspect, photo (forme).
  // Temps plus long accepté par ItZzz ; concurrence limitée pour ne pas
  // saturer. Ce qui ne tient pas sort du principal, décidé, pas « à vérifier ».
  const sorties = [];
  const file = [...data.annonces];
  async function examiner(a) {
    const cat = categoriser(a, q, analyse, mode);
    if (cat !== 'principal') { sorties.push([a, cat]); return; }
    if (a.hs || estHS(a).hs) { a.hs = true; a.badgeHS = 'Hors service / pour pièces';
      sorties.push([a, 'hs']); return; }
    const suspect = !!(seuilSuspect && prixDe(a) != null && prixDe(a) < seuilSuspect);
    let contradiction = false, formeSuspecte = false;
    const urlPhoto = sansAccents(a.photo || a.image || '');
    if (type === 'console' && /(iphone|smartphone|telephone|game-cover|jaquette|pochette|football-manager|cover-art)/.test(urlPhoto))
      contradiction = true;
    // 4.7.5 : l'image est vérifiée aussi par son URL/alt quand ils
    // nomment une pièce (« …/bateria-xiaomi… » pour un écran cherché).
    const texteImage = sansAccents([a.photo, a.image, a.photoAlt, a.alt].filter(Boolean).join(' '));
    if (type && type !== 'telephone'
        && /(bateria|batteria|battery|batterie|akku|batterij)[-_/ ]/.test(texteImage)
        && !/(batterie|bateria|batteria|akku)/.test(sansAccents(q)))
      contradiction = true;
    if (type === 'ecran'
        && /(smartphone|telephone|iphone|galaxy|pixel)[-_/ ]/.test(texteImage)
        && !/(telephone|smartphone|iphone)/.test(sansAccents(q)))
      contradiction = true;
    if (type && (a.photo || a.image)) {
      const verdict = classerFormeImage(await mesurerImage(a.photo || a.image).catch(() => null), type);
      a.imageStatut = verdict.statut; a.imageNote = verdict.raison;
      contradiction = contradiction || verdict.statut === 'contradiction';
      formeSuspecte = verdict.statut === 'forme-suspecte';
    }
    if (contradiction && plan.type === 'produit') {
      const t = sansAccents(a.titre || '');
      sorties.push([a, estJeuVideo(t, sansAccents(a.url || '')) ? 'jeux'
        : accessoireContextuel(t, sansAccents(q)) ? 'accessoires' : 'voisins']);
      return;
    }
    if (suspect) {
      const txt = sansAccents([a.titre, a.description].filter(Boolean).join(' '));
      const signaux = SIGNAUX_ARNAQUE.some(([re]) => re.test(txt));
      // Prix trop alléchant + photo incohérente/illisible/absente ou
      // signaux d'arnaque : pas le bon produit, ou pas prouvable.
      // Il ne sera ni moins cher, ni sélection, ni principal.
      if (plan.type === 'produit' && (signaux || formeSuspecte)) { sorties.push([a, 'voisins']); return; }
      if (plan.type === 'produit' && a.imageStatut !== 'coherent' && prixDe(a) < med * 0.25) {
        sorties.push([a, 'voisins']); return;
      }
      if (plan.type === 'produit' && !(a.photo || a.image)) { sorties.push([a, 'voisins']); return; }
      a.prixSuspectVerifie = true; // titre + photo cohérents : reste, hors sélection/moins cher
    } else if (plan.type === 'produit' && formeSuspecte && type === 'console'
        && !/^(console|pack|sony|microsoft|nintendo|playstation|ps[1-5]|xbox|switch)\b/.test(sansAccents(a.titre || '').trim())) {
      // Photo téléphone/boîte de jeu et titre qui n'affirme pas la console.
      sorties.push([a, 'voisins']); return;
    }
  }
  await Promise.all(Array.from({ length: Math.min(12, file.length) }, async () => {
    while (file.length) await examiner(file.shift());
  }));
  if (sorties.length) {
    const ids = new Set(sorties.map(([a]) => a));
    data.annonces = data.annonces.filter(a => !ids.has(a));
    data.categories = data.categories || [];
    const labels = { accessoires: 'Accessoires', hs: 'Hors service / pour pièces', pieces: 'Pièces / réparation',
      voisins: plan.type === 'libre' ? 'Autres résultats' : 'Autres modèles',
      jeux: 'Jeux', echanges: 'Échanges / recherches',
      consommables: 'Consommables', lots: 'Lots', services: 'Services' };
    for (const [a, id] of sorties) {
      if (id === 'voisins') { a.categorie = id;
        data.autresModeles = [...(data.autresModeles || []), a]; continue; }
      if (plan.type === 'libre' && !['hs', 'echanges', 'textiles'].includes(id)) continue;
      a.categorie = id;
      let cat = data.categories.find(c => c.id === id);
      if (!cat) { cat = { id, label: labels[id] || id, annonces: [] }; data.categories.push(cat); }
      if (!cat.annonces.includes(a)) cat.annonces.push(a);
      cat.nb = cat.annonces.length;
    }
    // Ordre des catégories stable, comme à l'affichage.
    const ordre = CATEGORIES.map(([id]) => id);
    data.categories.sort((x, y) => ordre.indexOf(x.id) - ordre.indexOf(y.id));
    data.categories.forEach(c => c.annonces.sort((x, y) =>
      (prixDe(x) ?? 1e9) - (prixDe(y) ?? 1e9)));
  }
  // Moins cher = moins cher SÉRIEUX : suspect/HS/statut après les sérieux,
  // jamais en tête, jamais en sélection.
  const serieux = a => !a.hs && !a.statutAchat && a.stock !== 'Rupture de stock' && !a.prixSuspectVerifie
    && prixDe(a) != null && (data.mefianceSous == null || mode === 'neuf' || a.prix >= data.mefianceSous);
  data.annonces.sort((x, y) => (!serieux(x) - !serieux(y))
    || (!!x.statutAchat - !!y.statutAchat)
    || (prixDe(x) ?? 1e9) - (prixDe(y) ?? 1e9));
  data.nbAnnonces = data.annonces.length;
  const dispo = data.annonces.filter(serieux);
  data.prixLeMoinsCher = prixReferenceMarche(dispo, mode).moinsCher;
  if (data.selection && typeof data.selection === 'object') {
    const parPrix = [...dispo].sort((x, y) => prixDe(x) - prixDe(y));
    data.selection = choisirSelection(parPrix,
      [a => a.type !== 'particuliers' && a.livraison,
       a => a.stock === 'En stock', a => a.livraison]);
  }
  if (data.groupes?.length) data.groupes = grouperParModele(data.annonces, q);
  return data;
}


// --- 2.3.9 : vérification approfondie des volets, en arrière-plan ---
// ItZzz : la sélection s'affiche vite, puis les catégories triées à
// part sont revérifiées annonce par annonce pendant qu'il regarde les
// premiers résultats. Quand le titre ne dit pas clairement ce que c'est
// (nom de produit inconnu, code modèle, volet sans signal fort), on
// cherche sur le web ce que c'est et à quoi ça sert, puis on reclasse
// ou on exclut. Honnête : règles + preuves web, pas un serveur IA —
// en cas de preuve faible ou de blocage, on ne bouge rien.
function noyauProduit(titre, q) {
  const qTokens = new Set(tokensTitre(q || ''));
  const vus = new Set();
  // Codes modèle gardés entiers (« ZQX-9000 », pas « zqx 9000 ») :
  // c'est eux qu'on cherche sur le web.
  return (sansAccents(titre || '').match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || [])
    .filter(w => w.length >= 3 && !qTokens.has(w) && !vus.has(w) && vus.add(w))
    .slice(0, 7).join(' ');
}
function annonceDouteuse(a, q, catId) {
  if (!a || ['hs', 'echanges', 'textiles'].includes(catId)) return false;
  const t = sansAccents(a.titre || '').replace(/['’]/g, ' ');
  const qSans = sansAccents(q || '');
  const tokens = tokensTitre(t);
  const plateformes = detecterPlateformes(t);
  const codeInconnu = tokens.some(w => /[a-z]/.test(w) && /\d/.test(w)
    && w.length >= 4 && !tokensTitre(qSans).includes(w)
    && !/^(ps[1-5]|xbox|iphone|ipad|galaxy|pixel|switch)/.test(w));
  const signalJeu = estJeuVideo(t, sansAccents(a.url || ''))
    || /\b(jeu|jeux|game|spiel|juego|gioco|spel)\b/.test(t);
  const signalAccessoire = !!accessoireContextuel(t, qSans);
  // Volet sans le signal qui le justifie : douteux.
  if (catId === 'jeux' && !signalJeu) return true;
  if (catId === 'accessoires' && !signalAccessoire && !plateformes.length) return true;
  // 2.4.1 : élargi — code inconnu même avec plateforme citée (souvent
  // bourrée dans le titre), titre sans aucun mot de la recherche,
  // prix/photo suspects : on vérifie sur le web au lieu de deviner.
  if (codeInconnu) return true;
  const qTokens = tokensTitre(qSans);
  if (qTokens.length && !qTokens.some(w => tokens.includes(w)) && !plateformes.length) return true;
  if (a.prixSuspectVerifie || a.imageStatut === 'forme-suspecte'
      || a.imageStatut === 'contradiction') return true;
  if (tokens.length <= 3 && !plateformes.length && !signalJeu && !signalAccessoire) return true;
  return false;
}
// 2.4.1 : le PRINCIPAL et la sélection aussi sont revérifiés. Une
// annonce principale douteuse (accessoire/jeu déguisé, autre plateforme,
// code inconnu, titre qui ne rattache à rien, prix/photo suspects) part
// en vérification web ; preuve nette = déplacée/exclue, sélection et
// moins cher recalculés. C'est là que « n'importe quoi » faisait mal.
function annonceDouteusePrincipal(a, q) {
  if (!a || a.hs || a.statutAchat) return false;
  const t = sansAccents(a.titre || '').replace(/['’]/g, ' ');
  const qSans = sansAccents(q || '');
  const cherche = typeCherche(qSans);
  if (cherche !== 'accessoires' && accessoireContextuel(t, qSans)) return true;
  if (cherche !== 'jeux' && estJeuVideo(t, sansAccents(a.url || ''))) return true;
  const cherches = detecterPlateformes(qSans);
  const marqueurs = detecterPlateformes(t);
  if (cherches.length && marqueurs.length
      && !marqueurs.some(m => cherches.some(c => plateformesCompatibles(c, m)))) return true;
  if (a.prixSuspectVerifie || a.imageStatut === 'forme-suspecte'
      || a.imageStatut === 'contradiction') return true;
  return annonceDouteuse(a, q, 'principal');
}
const MOTIFS_NATURE_WEB = {
  jeux: /\b(jeu video|jeux video|video game|videogame|spiel fur|juego para|gioco per|game for|edition (standard|deluxe|collector)|disque de jeu|cartouche de jeu)\b/g,
  accessoires: /\b(accessoire|accessoires|accessory|accessories|zubehor|accesorio|accessorio|coque|housse|etui|support|chargeur|manette|controller|casque|headset|protection|protege|adaptateur|station de charge)\b/g,
  services: /\b(reparation|repair|installation|depannage|location|abonnement|subscription|service de|prestation)\b/g,
  pieces: /\b(piece detachee|pieces detachees|spare part|replacement part|ersatzteil|carte mere|ecran de remplacement|batterie de remplacement)\b/g,
  consommables: /\b(consommable|cartouche d encre|toner|recharge|filtre de remplacement|consommables)\b/g,
};
const MOTIF_PRODUIT_PRINCIPAL = /\b(console de jeux|console ps[1-5]|smartphone|telephone portable|ordinateur portable|pc portable|television|tv oled|ecran gaming|moniteur gaming|aspirateur|machine a laver|refrigerateur|velo electrique|trottinette electrique|appareil photo|imprimante|canapé|fauteuil|table basse)\b/g;
function interpreterPreuveWeb(a, q, catId, texteWeb) {
  // 2.4.1 : consensus entre sources. Les preuves peuvent venir de deux
  // moteurs (séparées par ---SOURCE---) : une nature n'est retenue que
  // si elle est nette, et si les deux sources sont là, si elles ne se
  // contredisent pas. Preuve faible = on ne bouge rien.
  const sources = String(texteWeb || '').split('\n---SOURCE---\n')
    .map(s => sansAccents(s).replace(/['’]/g, ' ')).filter(s => s.length >= 40);
  const preuves = sources.join(' ');
  if (preuves.length < 80) return null;
  const qSans = sansAccents(q || '');
  const cherches = detecterPlateformes(qSans);
  if (cherches.length) {
    const marqueurs = detecterPlateformes(preuves);
    const compatibles = marqueurs.filter(m =>
      cherches.some(c => plateformesCompatibles(c, m)));
    const autres = marqueurs.filter(m => !compatibles.includes(m));
    // Autre plateforme partout, jamais la cherchée, dans chaque source.
    const autrePartout = sources.every(s => {
      const ms = detecterPlateformes(s);
      return ms.length && !ms.some(m => cherches.some(c => plateformesCompatibles(c, m)));
    });
    if (autres.length && !compatibles.length && (sources.length < 2 || autrePartout))
      return { categorie: 'exclu', raison: 'autre plateforme selon le web' };
  }
  const scoresParSource = sources.map(s => {
    const sc = {};
    for (const [id, re] of Object.entries(MOTIFS_NATURE_WEB))
      sc[id] = (s.match(re) || []).length;
    return sc;
  });
  const scores = {};
  for (const id of Object.keys(MOTIFS_NATURE_WEB))
    scores[id] = scoresParSource.reduce((n, sc) => n + (sc[id] || 0), 0);
  const classement = Object.entries(scores).sort((x, y) => y[1] - x[1]);
  const [nature, score] = classement[0] || [null, 0];
  const second = classement[1]?.[1] || 0;
  const sourcesDaccord = scoresParSource.filter(sc => (sc[nature] || 0) >= 1).length;
  const consensus = sources.length < 2
    ? score >= 2 && score > (scores[catId] || 0) + 1
    : score >= 3 && sourcesDaccord >= 2 && score >= second + 2;
  if (nature && nature !== catId && consensus) {
    if (nature === 'jeux'
        && !/\b(ps[1-5]|playstation|xbox|switch|nintendo|game ?boy|gamecube|console|steam ?deck|quest)\b/.test(qSans))
      return { categorie: 'exclu', raison: 'jeu hors console cherchée' };
    // Si ItZzz cherche cet accessoire/jeu lui-même, il reste principal.
    if (catId === 'principal' && typeCherche(qSans) === nature) return null;
    // Casque/manette/clavier cherchés eux-mêmes : le web les décrit
    // comme « accessoires », ce n'est pas une raison de les déplacer.
    if (nature === 'accessoires'
        && /\b(casque|headset|manette|controller|clavier|keyboard|souris|mouse|chargeur|support|coque|housse|etui)\b/.test(qSans)
        && new RegExp('\\b(' + qSans.split(/\s+/).filter(w => w.length >= 4).join('|') + ')\\b').test(sansAccents(a?.titre || '')))
      return null;
    return { categorie: nature, raison: 'nature confirmée par le web : ' + nature };
  }
  // Sauvetage : un volet contient en fait le produit principal cherché
  // (preuve produit nette, aucune nature accessoire/jeu dominante,
  // titre rattaché à la recherche) -> retour au principal.
  if (catId !== 'principal' && catId !== 'hs' && catId !== 'echanges') {
    const produit = (preuves.match(MOTIF_PRODUIT_PRINCIPAL) || []).length;
    const qTokens = tokensTitre(qSans);
    const tTokens = tokensTitre(sansAccents(a?.titre || ''));
    if (produit >= 2 && score < 2 && qTokens.some(w => tTokens.includes(w)))
      return { categorie: 'principal', raison: 'produit principal confirmé par le web' };
  }
  return null;
}
function extraitsWeb(html) {
  const blocs = String(html || '')
    .split(/<li class="b_algo"|<div class="result[^"]*"|<div class="g[ "]|<div class="MjjYud"/)
    .slice(1, 11);
  const texte = blocs.map(b => textePropre(b).slice(0, 420)).join(' ');
  return texte.length >= 80 ? texte : textePropre(html).slice(0, 3000);
}

/* 3.0.2 : recherche web multi-sources pour l'IA de Searchee.
   Google + Bing + DuckDuckGo en parallèle, consensus ensuite.
   Honnête : Google répond souvent par une coquille JS, un consentement
   ou un captcha en lecture directe. Dans ce cas on tente, seulement
   sur demande explicite de l'utilisateur (avis, question), une lecture
   rendue en arrière-plan (onglet inactif extension / WebView invisible
   Android, fermée aussitôt). Si c'est bloqué, la source est comptée
   bloquée et on continue avec les autres : on ne prétend jamais
   qu'une source a répondu si elle n'a rien donné. Aucun nom de moteur
   n'est affiché dans l'interface. */
const MOTEURS_WEB = [
  ['google', q => 'https://www.google.com/search?q=' + encodeURIComponent(q)
    + '&hl=fr&gl=FR&num=10'],
  ['bing', q => 'https://www.bing.com/search?q=' + encodeURIComponent(q)
    + '&setlang=fr&cc=FR'],
  ['duckduckgo', q => 'https://html.duckduckgo.com/html/?q='
    + encodeURIComponent(q)],
];
function pageWebBloquee(html) {
  const s = sansAccents(String(html || '').slice(0, 20000));
  return /captcha|unusual traffic|trafic inhabituel|avant de continuer|before you continue|consent\.google|enablejs|httpservice\/retry/.test(s);
}
function resultatsDepuisHtml(html) {
  // Résultats structurés {titre,url,extrait} depuis Bing/DDG/Google.
  const out = [], vus = new Set();
  const blocs = String(html || '')
    .split(/<li class="b_algo"|<div class="result[^"]*"|<div class="g[ "]|<div class="MjjYud"|<article[^>]*>/)
    .slice(1, 31);
  for (const bloc of blocs) {
    const liens = [...bloc.matchAll(/href="(https?:\/\/[^"]+)"/g)]
      .map(m => decode(m[1]));
    let url = null;
    for (let u of liens) {
      const uddg = u.match(/[?&]uddg=([^&]+)/);
      if (uddg) { try { u = decodeURIComponent(uddg[1]); } catch {} }
      const g = u.match(/google\.[a-z.]+\/url\?q=([^&]+)/);
      if (g) { try { u = decodeURIComponent(g[1]); } catch {} }
      let hote = '';
      try { hote = new URL(u).hostname.replace(/^www\./, ''); } catch { continue; }
      if (/(bing|duckduckgo|qwant|google|youtube|wikipedia|facebook|instagram|tiktok|pinterest)\./.test(hote)) continue;
      url = u; break;
    }
    if (!url || vus.has(url)) continue;
    const titre = textePropre((bloc.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/) || [])[1]
      || (bloc.match(/class="result__a"[^>]*>([\s\S]*?)<\/a>/) || [])[1] || '');
    if (!titre) continue;
    vus.add(url);
    let source = '';
    try { source = new URL(url).hostname.replace(/^www\./, ''); } catch {}
    out.push({ titre, url, source,
      extrait: textePropre(bloc).replace(/^[>\s]+/, '').slice(0, 420) });
    if (out.length >= 10) break;
  }
  return out;
}
const cacheRechercheWeb = new Map();
async function rechercheWebIA(requete, { onglet = false, delai = 7000 } = {}) {
  const cle = sansAccents(requete) + '|' + (onglet ? 'onglet' : 'direct');
  if (cacheRechercheWeb.has(cle)) return cacheRechercheWeb.get(cle);
  const promesse = (async () => {
    const sources = [];
    const bloquees = [];
    await Promise.all(MOTEURS_WEB.map(async ([moteur, fabrique]) => {
      if (HOTES_WEB_BLOQUES.has(moteur)) { bloquees.push(moteur); return; }
      try {
        const { status, text } = await getText(fabrique(requete), {}, UA, delai);
        if (status === 403 || status === 429) {
          HOTES_WEB_BLOQUES.add(moteur); bloquees.push(moteur); return;
        }
        if (status === 200 && text.length > 200 && !pageWebBloquee(text)) {
          const resultats = resultatsDepuisHtml(text);
          const extraits = extraitsWeb(text);
          if (resultats.length || extraits.length >= 80) {
            sources.push({ moteur, resultats, extraits });
            return;
          }
        }
        // Coquille JS / consentement / vide : source muette, pas un succès.
        if (moteur !== 'google') bloquees.push(moteur);
      } catch { if (moteur !== 'google') bloquees.push(moteur); }
      // Google muet en direct : lecture rendue en arrière-plan, seulement
      // si l'utilisateur a demandé (avis/question), jamais en boucle.
      if (moteur === 'google' && onglet
          && typeof chrome !== 'undefined' && chrome.runtime?.sendMessage) {
        try {
          const r = await chrome.runtime.sendMessage({
            type: 'searchee-recherche-web',
            url: fabrique(requete), delaiMs: 12000 });
          if (r?.bloque) { HOTES_WEB_BLOQUES.add('google'); bloquees.push('google'); }
          else if (r?.resultats?.length) {
            sources.push({ moteur, resultats: r.resultats,
              extraits: r.resultats.map(x => x.titre + ' ' + (x.extrait || '')).join(' ') });
          } else bloquees.push('google');
        } catch { bloquees.push('google'); }
      } else if (moteur === 'google') bloquees.push('google');
    }));
    // Ordre stable : google, bing, duckduckgo (consensus lisible).
    sources.sort((a, b) => MOTEURS_WEB.findIndex(m => m[0] === a.moteur)
      - MOTEURS_WEB.findIndex(m => m[0] === b.moteur));
    return { sources, bloquees,
      resultats: sources.flatMap(s => s.resultats),
      extraitsParSource: sources.map(s => s.extraits).filter(x => x.length >= 40) };
  })();
  cacheRechercheWeb.set(cle, promesse);
  if (cacheRechercheWeb.size > 60)
    cacheRechercheWeb.delete(cacheRechercheWeb.keys().next().value);
  return promesse;
}
const CACHE_VERIF_CLE = 'searchee-verif-web';
function cacheVerifLire() {
  try { return JSON.parse(localStorage.getItem(CACHE_VERIF_CLE) || '{}'); }
  catch { return {}; }
}
function cacheVerifEcrire(cache) {
  try {
    const entrees = Object.entries(cache)
      .sort((x, y) => (y[1].t || 0) - (x[1].t || 0)).slice(0, 200);
    localStorage.setItem(CACHE_VERIF_CLE, JSON.stringify(Object.fromEntries(entrees)));
  } catch { /* stockage plein/indisponible : tant pis */ }
}
const HOTES_WEB_BLOQUES = new Set(); // 403/429 : on n'insiste plus de la session
async function preuveWebProduit(noyau) {
  // 3.0.2 : Google + Bing + DuckDuckGo en parallèle (lecture directe,
  // pas d'onglet dans la boucle de filtrage : trop visible/lent).
  // Consensus ensuite : interpreterPreuveWeb exige l'accord des sources.
  const r = await rechercheWebIA('"' + noyau + '"', { onglet: false });
  return r.extraitsParSource.length
    ? r.extraitsParSource.join('\n---SOURCE---\n') : null;
}
const prixDeAnnonce = a => a.prixTotal ?? a.prix ?? null;
async function verifierCategoriesProfond(data, q, mode = 'occasion',
    { surProgres = null, limite = 60 } = {}) {
  const stats = { examines: 0, deplaces: 0, exclus: 0, depuisCache: 0,
    bloques: 0, principalExamines: 0, principalDeplaces: 0, webAppels: 0 };
  if (!data || (!data.categories?.length && !data.annonces?.length)) return stats;
  if (planClassement(q, analyserRequete(q)).type === 'libre') return stats;
  // IA serveur d'abord (douteux seulement, cache local, lots de 12) :
  // ce qu'elle tranche ne part pas en vérification web. Sans serveur
  // ou quota épuisé, le chemin web historique prend le relais.
  try {
    const ia = await classerAvecIA(data, q, mode, { surProgres, limite });
    stats.ia = ia;
    if (ia.deplaces) stats.deplaces += ia.deplaces;
  } catch { stats.ia = { indisponible: true }; }
  data.categories = data.categories || [];
  data.annonces = data.annonces || [];
  // File prioritaire : sélection d'abord, puis principal douteux du
  // moins cher au plus cher, puis les volets. C'est ce que ItZzz voit.
  const urlsSelection = new Set(Object.values(data.selection || {})
    .filter(Boolean).map(a => a.url));
  const file = [];
  const principalTrie = [...data.annonces]
    .sort((x, y) => (prixDeAnnonce(x) ?? 1e9) - (prixDeAnnonce(y) ?? 1e9));
  principalTrie.forEach((a, i) => {
    if (!a.classementIA && annonceDouteusePrincipal(a, q))
      file.push({ a, catId: 'principal',
        priorite: urlsSelection.has(a.url) ? 0 : i < 10 ? 1 : 2 });
  });
  for (const cat of data.categories)
    for (const a of cat.annonces || [])
      if (!a.classementIA && annonceDouteuse(a, q, cat.id)) file.push({ a, catId: cat.id, priorite: 3 });
  file.sort((x, y) => x.priorite - y.priorite);
  const aExaminer = file.slice(0, limite);
  const totalAExaminer = aExaminer.length;
  if (!aExaminer.length) { data.verifProfonde = stats; return stats; }
  const cache = cacheVerifLire();
  const TTL = 30 * 24 * 3600 * 1000;
  let fait = 0;
  const mouvements = [];
  const preuvesEnCours = new Map(); // même produit : un seul appel web
  const preuvesMemoire = new Map();
  async function preuvesPour(noyau) {
    const cleN = sansAccents(noyau);
    if (preuvesMemoire.has(cleN)) return preuvesMemoire.get(cleN);
    if (!preuvesEnCours.has(cleN)) {
      stats.webAppels++;
      preuvesEnCours.set(cleN, preuveWebProduit(noyau)
        .then(p => { preuvesMemoire.set(cleN, p); return p; }));
    }
    return preuvesEnCours.get(cleN);
  }
  async function examiner({ a, catId }) {
    const noyau = noyauProduit(a.titre, q);
    if (noyau.length < 4) { fait++; surProgres?.(fait, totalAExaminer, stats); return; }
    const cle = sansAccents(noyau) + '|' + sansAccents(q) + '|' + catId;
    let verdict = null;
    const enCache = cache[cle];
    if (enCache && Date.now() - (enCache.t || 0) < TTL) {
      verdict = enCache.verdict; stats.depuisCache++;
    } else {
      const preuves = await preuvesPour(noyau);
      if (preuves == null) stats.bloques++;
      else verdict = interpreterPreuveWeb(a, q, catId, preuves);
      // Ne pas mettre en cache un échec de blocage : réessayer plus tard.
      if (preuves != null) cache[cle] = { t: Date.now(), verdict };
      await new Promise(r => setTimeout(r, 80)); // rythme doux anti-blocage
    }
    stats.examines++;
    if (catId === 'principal') stats.principalExamines++;
    if (verdict && verdict.categorie !== catId) {
      a.verifWeb = verdict.raison;
      mouvements.push([a, catId, verdict.categorie]);
    }
    fait++; surProgres?.(fait, totalAExaminer, stats);
  }
  await Promise.all(Array.from({ length: Math.min(3, aExaminer.length) }, async () => {
    while (aExaminer.length) await examiner(aExaminer.shift());
  }));
  cacheVerifEcrire(cache);
  if (mouvements.length) {
    const labels = Object.fromEntries(CATEGORIES);
    labels.accessoires = 'Accessoires';
    for (const [a, de, vers] of mouvements) {
      if (de === 'principal') {
        data.annonces = data.annonces.filter(x => x !== a);
        stats.principalDeplaces++;
      } else {
        const source = data.categories.find(c => c.id === de);
        if (source) source.annonces = source.annonces.filter(x => x !== a);
      }
      if (vers === 'exclu') { stats.exclus++; continue; }
      if (vers === 'voisins') {
        data.autresModeles = [...(data.autresModeles || []), a]; continue;
      }
      if (vers === 'principal') {
        a.categorie = 'principal';
        if (!data.annonces.includes(a)) data.annonces.push(a);
        stats.deplaces++;
        continue;
      }
      a.categorie = vers;
      let cible = data.categories.find(c => c.id === vers);
      if (!cible) {
        cible = { id: vers, label: labels[vers] || vers, annonces: [] };
        data.categories.push(cible);
      }
      if (!cible.annonces.includes(a)) cible.annonces.push(a);
      stats.deplaces++;
    }
    const ordre = CATEGORIES.map(([id]) => id);
    data.categories = data.categories.filter(c => c.annonces.length);
    data.categories.sort((x, y) => ordre.indexOf(x.id) - ordre.indexOf(y.id));
    data.categories.forEach(c => { c.nb = c.annonces.length; });
    // Principal touché : tri, moins cher et sélection recalculés.
    const serieux = a => !a.hs && !a.statutAchat && a.stock !== 'Rupture de stock'
      && !a.prixSuspectVerifie && prixDeAnnonce(a) != null
      && (data.mefianceSous == null || mode === 'neuf' || a.prix >= data.mefianceSous);
    data.annonces.sort((x, y) => (!serieux(x) - !serieux(y))
      || (!!x.statutAchat - !!y.statutAchat)
      || (prixDeAnnonce(x) ?? 1e9) - (prixDeAnnonce(y) ?? 1e9));
    data.nbAnnonces = data.annonces.length;
    const dispo = data.annonces.filter(serieux);
    data.prixLeMoinsCher = prixReferenceMarche(dispo, mode).moinsCher;
    if (data.selection && typeof data.selection === 'object') {
      const parPrix = [...dispo].sort((x, y) => prixDeAnnonce(x) - prixDeAnnonce(y));
      data.selection = choisirSelection(parPrix,
        [a => a.type !== 'particuliers' && a.livraison,
         a => a.stock === 'En stock', a => a.livraison]);
    }
    if (data.groupes?.length) data.groupes = grouperParModele(data.annonces, q);
  }
  data.verifProfonde = stats;
  return stats;
}


// --- 2.4.0 : disponibilité revérifiée pendant l'affichage ---
// ItZzz : « vérifie toutes les 30 secondes le stock », neuf ET occasion.
// Honnête et léger : on ne re-sonde PAS toutes les annonces de tous les
// sites toutes les 30 s (martelage = blocages/captchas). On revérifie
// seulement ce qui est mis en avant (sélection + haut de liste, 8 max),
// page par page, 2 à la fois. Un site qui répond 403/429 ou un captcha
// n'est plus interrogé de la session. Leboncoin/Facebook exclus : leur
// lecture passe par une visite réelle (onglet/WebView), la répéter
// toutes les 30 s serait visible et agressif ; leur statut vient des
// données de la recherche. Preuve nette seulement : en cas de doute,
// on ne change rien.
function disponibiliteDepuisHtml(html, url = '') {
  const texte = String(html || '');
  if (texte.length < 80) return { etat: null, preuve: null };
  // 1) JSON-LD : disponibilité de l'offre principale.
  const stocksLd = [];
  const visiterLd = (n) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(visiterLd); return; }
    const offres = Array.isArray(n.offers) ? n.offers : (n.offers ? [n.offers] : []);
    for (const o of offres) {
      const s = stockDepuisAvailability(o?.availability);
      if (s) stocksLd.push(s);
    }
    Object.values(n).forEach(visiterLd);
  };
  blocsJsonLd(texte).forEach(visiterLd);
  if (stocksLd.length) {
    if (stocksLd.includes('En stock')) return { etat: 'disponible', preuve: 'données du marchand : en stock' };
    if (stocksLd.includes('Stock limité')) return { etat: 'limite', preuve: 'données du marchand : stock limité' };
    if (stocksLd.includes('Précommande')) return { etat: 'precommande', preuve: 'données du marchand : précommande' };
    return { etat: 'rupture', preuve: 'données du marchand : rupture de stock' };
  }
  // 2) Meta disponibilité produit.
  const meta = metaHtml(texte, 'product:availability') || metaHtml(texte, 'og:availability');
  const stockMeta = stockDepuisAvailability(meta) || stockDepuis(meta || '');
  if (stockMeta === 'Rupture de stock') return { etat: 'rupture', preuve: 'page du marchand : rupture de stock' };
  if (stockMeta === 'En stock') return { etat: 'disponible', preuve: 'page du marchand : en stock' };
  if (stockMeta === 'Précommande') return { etat: 'precommande', preuve: 'page du marchand : précommande' };
  if (stockMeta === 'Stock limité') return { etat: 'limite', preuve: 'page du marchand : stock limité' };
  // 3) Données structurées de la page (__NEXT_DATA__ : Vinted, marchands…).
  const nd = nextData(texte);
  if (nd) {
    const st = statutDepuisObjet(nd);
    if (st) return { etat: st, preuve: 'statut donné par la plateforme' };
    const dispoNd = [...JSON.stringify(nd).matchAll(/"availability"\s*:\s*"([^"]+)"/g)]
      .map(m => stockDepuisAvailability(m[1])).filter(Boolean);
    if (dispoNd.length && !dispoNd.includes('En stock'))
      return { etat: 'rupture', preuve: 'données de la page : rupture de stock' };
    if (dispoNd.includes('En stock'))
      return { etat: 'disponible', preuve: 'données de la page : en stock' };
  }
  // 4) Badge visible (« Réservé », « Vendu », « Out of stock »…).
  const badge = statutDepuisTexte(texte);
  if (badge === 'vendu'
      && /out of stock|rupture de stock|email me when|notify me when/.test(
        sansAccents(texteVisibleHtml(texte)).replace(/['’]/g, ' ')))
    return { etat: 'rupture', preuve: 'page du marchand : rupture de stock' };
  if (badge) return { etat: badge, preuve: 'badge affiché sur la page' };
  // 5) Phrase nette dans le texte visible, sans bouton d'achat :
  //    « Out of stock. Email me when it's back in stock. » (capture ItZzz).
  const visible = sansAccents(texteVisibleHtml(texte)).replace(/['’]/g, ' ');
  const achatPossible = /ajouter au panier|add to (cart|basket)|acheter maintenant|buy now|commander|in den warenkorb|anadir al carrito|aggiungi al carrello/.test(visible);
  const stockTexte = stockDepuis(visible.slice(0, 20000));
  if (stockTexte === 'Rupture de stock' && !achatPossible)
    return { etat: 'rupture', preuve: 'page du marchand : rupture de stock' };
  if (stockTexte === 'Précommande' && !/en stock|in stock/.test(visible.slice(0, 20000)))
    return { etat: 'precommande', preuve: 'page du marchand : précommande' };
  if (stockTexte === 'En stock' && achatPossible)
    return { etat: 'disponible', preuve: 'page du marchand : en stock' };
  return { etat: null, preuve: null };
}
const HOTES_DISPO_BLOQUES = new Set(); // 403/429/captcha : on n'insiste plus
const HOTES_DISPO_EXCLUS = /(^|\.)(leboncoin\.fr|facebook\.com)$/;
async function verifierDisponibilite(annonces, { limite = 8, lirePage = null } = {}) {
  const stats = { verifiees: 0, changements: [], bloques: 0, ignores: 0 };
  const vues = new Set();
  const file = [];
  for (const a of annonces || []) {
    if (!a?.url || !/^https:\/\//.test(a.url) || vues.has(a.url)) continue;
    vues.add(a.url);
    if (a.statutAchat === 'vendu' || a.stock === 'Rupture de stock') { stats.ignores++; continue; }
    let hote = '';
    try { hote = new URL(a.url).hostname; } catch { continue; }
    if (HOTES_DISPO_EXCLUS.test(hote) || HOTES_DISPO_BLOQUES.has(hote)) { stats.ignores++; continue; }
    file.push([a, hote]);
    if (file.length >= limite) break;
  }
  const lire = lirePage || ((url) => getText(url, {}, UA, 6000));
  async function examiner([a, hote]) {
    if (HOTES_DISPO_BLOQUES.has(hote)) { stats.ignores++; return; }
    let reponse;
    try { reponse = await lire(a.url); }
    catch { stats.bloques++; return; } // réseau/CORS : on ne conclut rien
    const { status, text } = reponse || {};
    if (status === 403 || status === 429) {
      HOTES_DISPO_BLOQUES.add(hote); stats.bloques++; return;
    }
    const avant = a.statutAchat || a.stock || null;
    let verdict = { etat: null, preuve: null };
    if (status === 404 || status === 410)
      verdict = { etat: a.neuf ? 'rupture' : 'vendu', preuve: 'page introuvable sur le site source' };
    else if (status === 200 && text) {
      verdict = disponibiliteDepuisHtml(text, a.url);
      if (!verdict.etat
          && /captcha|are you a robot|verify you are human|acces refuse|access denied|pardon our interruption/i.test(text)) {
        HOTES_DISPO_BLOQUES.add(hote); stats.bloques++; return;
      }
    } else { stats.bloques++; return; }
    stats.verifiees++;
    a.disponibiliteVerifieeLe = Date.now();
    if (!verdict.etat) return;
    if (verdict.etat === 'rupture') a.stock = 'Rupture de stock';
    else if (verdict.etat === 'precommande') a.stock = 'Précommande';
    else if (verdict.etat === 'limite') a.stock = 'Stock limité';
    else if (verdict.etat === 'disponible') {
      if (a.neuf) a.stock = 'En stock';
      if (a.statutAchat) { a.statutAchat = null; a.libelleStatut = null; }
    } else { // vendu | reserve | achat_en_cours
      a.statutAchat = verdict.etat;
      a.libelleStatut = LIBELLES_STATUT_ACHAT[verdict.etat] || null;
    }
    a.disponibilitePreuve = verdict.preuve;
    const apres = a.statutAchat || a.stock || null;
    if (apres !== avant)
      stats.changements.push({ url: a.url, titre: a.titre, avant, apres, preuve: verdict.preuve });
  }
  await Promise.all(Array.from({ length: Math.min(2, file.length) }, async () => {
    while (file.length) await examiner(file.shift());
  }));
  return stats;
}

// --- 1.7.0 : « Analyser l'annonce » (occasion) ---
// Analyse profonde, sur clic seulement : page de l'annonce lue en visite
// réelle si la lecture directe bloque (extension : onglet arrière-plan,
// appli : WebView invisible), photos examinées sur l'appareil, profil
// vendeur si lisible, prix comparé, description scrutée, doublons cherchés.
// Verdict Bien / Pas bien / Méfiance avec raisons concrètes. Ce qui n'a
// pas pu être lu est dit « non vérifié », jamais inventé.
function texteVisibleHtml(html) {
  return decode(String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}
function metaHtml(html, prop) {
  const m = String(html).match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i'))
    || String(html).match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i'));
  return m ? decode(m[1]) : null;
}
function chercherProfond(noeud, cles, profondeur = 0, trouves = {}) {
  if (!noeud || typeof noeud !== 'object' || profondeur > 12) return trouves;
  if (Array.isArray(noeud)) { noeud.forEach(x => chercherProfond(x, cles, profondeur + 1, trouves)); return trouves; }
  for (const [cle, valeur] of Object.entries(noeud)) {
    const k = sansAccents(cle).replace(/[^a-z]/g, '');
    for (const [champ, motifs] of Object.entries(cles)) {
      if (trouves[champ] != null) continue;
      if (motifs.some(m => k === m || k.includes(m))
          && (typeof valeur === 'string' || typeof valeur === 'number')
          && String(valeur).trim().length >= 2)
        trouves[champ] = valeur;
    }
    if (valeur && typeof valeur === 'object')
      chercherProfond(valeur, cles, profondeur + 1, trouves);
  }
  return trouves;
}
function extraireAnnonceHtml(html, url = '') {
  const texte = texteVisibleHtml(html).slice(0, 60000);
  const tSans = sansAccents(texte);
  const out = { url, titre: metaHtml(html, 'og:title') || null,
    description: metaHtml(html, 'og:description') || null,
    photos: [], vendeur: {}, prix: null, lieu: null, publieLe: null,
    livraison: null, etat: null, statutAchat: statutDepuisTexte(texte.slice(0, 4000), true) };
  const ogImg = metaHtml(html, 'og:image');
  if (ogImg && !/(logo|icon|sprite|placeholder|osm\.|static\/\?center)/i.test(ogImg)) out.photos.push(ogImg);
  // JSON-LD
  for (const bloc of blocsJsonLd(html)) {
    const noeuds = Array.isArray(bloc) ? bloc : [bloc, ...(bloc['@graph'] || [])];
    for (const n of noeuds) {
      if (!n || typeof n !== 'object') continue;
      if (n.description && String(n.description).length > (out.description || '').length)
        out.description = decode(String(n.description)).slice(0, 4000);
      const imgs = Array.isArray(n.image) ? n.image : n.image ? [n.image] : [];
      for (const im of imgs) {
        const u = typeof im === 'string' ? im : im?.url;
        if (u && /^https?:/.test(u)) out.photos.push(u);
      }
      const offre = Array.isArray(n.offers) ? n.offers[0] : n.offers;
      if (offre?.price != null) {
        const brut = prixFr(String(offre.price), offre.priceCurrency || null);
        const taux = TAUX_APPROX[offre.priceCurrency || 'EUR'];
        if (brut && taux != null) out.prix = Math.round(brut * taux * 100) / 100;
      }
      const vendeur = offre?.seller || n.seller;
      if (vendeur?.name) out.vendeur.nom = String(vendeur.name);
      const note = n.aggregateRating || vendeur?.aggregateRating;
      if (note?.ratingValue != null) out.vendeur.note = Number(note.ratingValue);
      if (note?.reviewCount != null) out.vendeur.nbAvis = Number(note.reviewCount);
    }
  }
  // __NEXT_DATA__ (Leboncoin, Vinted web, marchands…)
  const nd = nextData(html);
  if (nd) {
    const trouves = chercherProfond(nd, {
      description: ['description', 'body', 'desc'],
      vendeurNom: ['ownername', 'sellername', 'username', 'login', 'storename', 'shopname'],
      membreDepuis: ['membersince', 'createdat', 'registrationdate', 'joinedat', 'inscription'],
      note: ['rating', 'score', 'note'],
      nbAvis: ['reviewcount', 'reviews_count', 'nbavis', 'feedbackcount'],
      nbAnnonces: ['adcount', 'listingcount', 'itemcount', 'nbannonces', 'totalads'],
      lieu: ['city', 'ville', 'location'],
      publieLe: ['firstpublicationdate', 'publicationdate', 'createdat', 'indexdate'],
    });
    if (trouves.description && String(trouves.description).length > (out.description || '').length)
      out.description = decode(String(trouves.description)).slice(0, 4000);
    if (trouves.vendeurNom) out.vendeur.nom = String(trouves.vendeurNom);
    if (trouves.membreDepuis) out.vendeur.membreDepuis = String(trouves.membreDepuis);
    if (trouves.note != null && Number(trouves.note) <= 5) out.vendeur.note = Number(trouves.note);
    if (trouves.nbAvis != null) out.vendeur.nbAvis = Number(trouves.nbAvis);
    if (trouves.nbAnnonces != null) out.vendeur.nbAnnonces = Number(trouves.nbAnnonces);
    if (trouves.lieu && String(trouves.lieu).length < 60) out.lieu = String(trouves.lieu);
    if (trouves.publieLe) out.publieLe = String(trouves.publieLe);
    // URLs d'images dans le JSON
    for (const m of JSON.stringify(nd).matchAll(/https?:\\?\/\\?\/[^"\\ ]+\.(?:jpe?g|png|webp)[^"\\ ]*/gi)) {
      const u = m[0].replace(/\\\//g, '/');
      if (!/(avatar|logo|icon|sprite|placeholder)/i.test(u)) out.photos.push(u);
      if (out.photos.length >= 16) break;
    }
  }
  // Images du HTML
  for (const m of String(html).matchAll(/<img[^>]+(?:src|data-src)=["'](https?:[^"']+)["']/gi)) {
    if (!/(avatar|logo|icon|sprite|placeholder|tracking|osm\.|static\/\?center)/i.test(m[1])) out.photos.push(decode(m[1]));
    if (out.photos.length >= 16) break;
  }
  out.photos = [...new Set(out.photos)].slice(0, 12);
  // Signaux vendeur dans le texte visible
  const membre = tSans.match(/(?:membre depuis|inscrit(?:e)? depuis|sur (?:leboncoin|vinted|ebay) depuis|member since)\s*:?\s*([a-z]+ \d{4}|\d{4}|\d{1,2}[\/.-]\d{2,4})/);
  if (membre && !out.vendeur.membreDepuis) out.vendeur.membreDepuis = membre[1];
  const avis = tSans.match(/(\d+(?:[,.]\d)?)\s*\/\s*5[^.]{0,30}?(\d+)\s*avis/)
    || tSans.match(/(\d+)\s*avis[^.]{0,30}?(\d+(?:[,.]\d)?)\s*\/\s*5/);
  if (avis) {
    const a1 = parseFloat(avis[1].replace(',', '.')), a2 = parseFloat(avis[2].replace(',', '.'));
    if (out.vendeur.note == null) out.vendeur.note = a1 <= 5 ? a1 : a2;
    if (out.vendeur.nbAvis == null) out.vendeur.nbAvis = a1 <= 5 ? Math.round(a2) : Math.round(a1);
  }
  const nbAnn = tSans.match(/(\d+)\s*annonces?\s*(?:en ligne|actives?|publiees?)?\b/);
  if (nbAnn && out.vendeur.nbAnnonces == null) out.vendeur.nbAnnonces = Number(nbAnn[1]);
  if (/\bvendeur professionnel\b|\bcompte professionnel\b|\bboutique\b/.test(tSans)) out.vendeur.type = 'professionnel';
  else if (/\bparticulier\b/.test(tSans)) out.vendeur.type = 'particulier';
  if (/livraison (possible|disponible|offerte|gratuite)|envoi possible|expedition/.test(tSans)) out.livraison = true;
  else if (/remise en main propre (uniquement|seulement)|pas d envoi|aucun envoi/.test(tSans)) out.livraison = false;
  const dateM = tSans.match(/(?:publie(?:e)? le|mise en ligne le|deposee le)\s*:?\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{1,2} [a-z]+ \d{4})/);
  if (dateM && !out.publieLe) out.publieLe = dateM[1];
  if (!out.description || out.description.length < 80
      || /achetez et vendez gratuitement|petites annonces gratuites/i.test(out.description)) {
    const phrases = texte.split(/(?<=[.!?])\s+/)
      .map(x => x.trim()).filter(x => x.length >= 40 && x.length <= 600
        && !/(rechercher|deposer une annonce|nos conseils|favoris|partager|consentement|cookies|mentions legales)/i.test(sansAccents(x)));
    const bonjour = texte.match(/(bonjour[\s\S]{40,900}?)(?:\d[\d\s]*€|caracteristiques|reference\s)/i);
    if (bonjour) out.description = bonjour[1].replace(/\s+/g, ' ').trim().slice(0, 2000);
    else {
      const utiles = phrases.filter(x => /(bonjour|je vends|a vendre|etat|manette|facture|garantie|emballe|negociable|contacter)/i.test(sansAccents(x)));
      if (utiles.length) out.description = utiles.slice(0, 4).join(' ').slice(0, 2000);
    }
  }
  const membreJours = tSans.match(/membre (?:de [a-z.]+ )?depuis (\d+ (?:jours?|mois|ans?))/);
  if (membreJours && !out.vendeur.membreDepuis) out.vendeur.membreDepuis = membreJours[1];
  const nomVendeur = texte.match(/([A-Z][a-zà-ÿ]+ [A-Z]\.?|\b[A-Z][a-zà-ÿ]{2,}\b)\s+Membre (?:de|depuis)/);
  if (nomVendeur && !out.vendeur.nom) out.vendeur.nom = nomVendeur[1];
  const dateTexte = texte.match(/\b(\d{1,2}\/\d{1,2}\/\d{4})\s*(?:à|a)\s*\d{1,2}h\d{2}/);
  if (dateTexte && !out.publieLe) out.publieLe = dateTexte[1];
  out.texteExtrait = texte.slice(0, 3000);
  return out;
}
async function lireAnnonce(a) {
  const url = a?.url || '';
  if (!/^https:\/\//.test(url)) return { statut: 'erreur', annonce: null, note: 'Lien illisible.' };
  const visiteReelle = async () => {
    if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) return null;
    try {
      const r = await chrome.runtime.sendMessage(
        { type: 'searchee-visite-annonce', url, delaiMs: 12000 });
      return r || null;
    } catch { return null; }
  };
  // Leboncoin bloque la lecture directe : visite réelle d'emblée.
  if (/leboncoin\.fr/.test(url)) {
    const r = await visiteReelle();
    if (r?.annonce) return r;
    return r || { statut: 'bloque', annonce: null, note: 'Page Leboncoin non lisible pour le moment.' };
  }
  try {
    const { status, text } = await getText(url, {}, UA, 7000);
    if (status === 200 && text.length > 200) {
      const annonce = extraireAnnonceHtml(text, url);
      if (annonce.description || annonce.photos.length || annonce.vendeur.nom)
        return { statut: 'ok', annonce };
    }
  } catch { /* repli visite réelle */ }
  const r = await visiteReelle();
  if (r?.annonce) return r;
  return r || { statut: 'bloque', annonce: null,
    note: 'Page de l’annonce non lisible (site qui bloque ou demande une connexion).' };
}
// Photos examinées sur l'appareil : nombre, netteté, lumière, doublons.
// On ne prétend pas « voir » un défaut fin sans modèle de vision : ce qui
// est mesuré est dit, le reste est « à vérifier à l'œil » avec les photos.
async function analyserPhotosAnnonce(photos) {
  const res = { nb: photos.length, lisibles: 0, floues: 0, sombres: 0,
    petites: 0, doublons: 0, hashes: [] };
  if (typeof Image === 'undefined' || typeof document === 'undefined')
    return { ...res, nonVerifie: 'Photos non examinables dans cet environnement.' };
  const hashes = new Set();
  await Promise.all(photos.slice(0, 8).map(async (url) => {
    try {
      const img = await Promise.race([
        new Promise((ok, ko) => { const i = new Image();
          i.crossOrigin = 'anonymous'; i.referrerPolicy = 'no-referrer';
          i.onload = () => ok(i); i.onerror = ko; i.src = url; }),
        new Promise((_, ko) => setTimeout(ko, 2500)),
      ]);
      const c = document.createElement('canvas'); c.width = 32; c.height = 32;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, 32, 32);
      const d = ctx.getImageData(0, 0, 32, 32).data; // lève si CORS bloque
      res.lisibles++;
      if (Math.min(img.naturalWidth, img.naturalHeight) < 400) res.petites++;
      let somme = 0; const gris = [];
      for (let i = 0; i < d.length; i += 4) {
        const g = 0.3 * d[i] + 0.59 * d[i+1] + 0.11 * d[i+2];
        gris.push(g); somme += g;
      }
      const moy = somme / gris.length;
      if (moy < 45) res.sombres++;
      let variance = 0;
      for (let y = 1; y < 31; y++) for (let x = 1; x < 31; x++) {
        const idx = y * 32 + x;
        variance += Math.abs(gris[idx] - gris[idx-1]) + Math.abs(gris[idx] - gris[idx-32]);
      }
      if (variance / 900 < 6) res.floues++;
      const hash = gris.filter((_, i) => i % 16 === 0)
        .map(g => g > moy ? '1' : '0').join('');
      if (hashes.has(hash)) res.doublons++; else hashes.add(hash);
      res.hashes.push(hash);
    } catch { /* photo non lisible : comptée dans nb, pas dans lisibles */ }
  }));
  return res;
}
const SIGNAUX_ARNAQUE = [
  [/whatsapp|telegram|signal\b/, 'contact hors plateforme (WhatsApp/Telegram) demandé'],
  [/virement (bancaire|instantane)|western union|moneygram|carte cadeau|coupon|pcs\b|transcash/, 'paiement hors plateforme demandé (virement, carte cadeau…)'],
  [/paiement (hors|en dehors)|hors (du )?site|sans passer par (le site|la plateforme)/, 'paiement hors plateforme proposé'],
  [/je suis (actuellement )?(a l etranger|en deplacement|en mission)|envoi depuis l etranger|colis (deja )?envoye/, 'vendeur « à l’étranger », envoi promis après paiement'],
  [/urgent|premier arrive|prix (tres )?bas car|depart (immediat|urgent)|vente urgente/, 'pression à l’urgence dans le texte'],
  [/contactez[- ]moi (par|via) (mail|e-?mail)|mon (mail|e-?mail) ?:/, 'contact par e-mail direct demandé'],
  [/frais de (livraison|transport) a (avancer|payer) (avant|d avance)/, 'frais à avancer avant réception'],
];
const DEFAUTS_MENTIONNES = /\b(rayures?|rayee?s?|fissures?|fissuree?s?|cassee?s?|ecran (casse|fissure|raye)|batterie (faible|fatiguee|a changer|hs)|ne (fonctionne|marche) (pas|plus)|en panne|pour pieces|taches?|trous?|dechiree?s?|usee?s?|usure|jaunie?s?|oxydee?s?|rouille|a reparer|hs)\b|\bsans (chargeur|boite|accessoires?)\b/;

/* 2.3.4 avis/tests web du modèle exact + déduction modèle.
   Sources : recherche web publique Bing/DuckDuckGo (déjà utilisées pour
   le neuf), extraits lus tels quels, liens cliquables rendus à l'UI.
   Aucune note/avis inventé : si rien de fiable, on le dit. En version
   web, CORS peut bloquer la lecture : dit honnêtement. */
function nomModeleExact(a, recherche = '') {
  const titre = String(a?.titre || '');
  const idn = identiteRecherche(titre);
  const tokens = tokensTitre(titre);
  const utiles = tokens.filter(w => !MOTS_CATEGORIE.has(w) && !MOTS_DESCRIPTIFS.has(w)
    && !['vends','vend','occasion','etat','bon','tres','comme','neuf','neuve','avec','pour','prix','urgent','affaire'].includes(w));
  const nom = utiles.slice(0, 5).join(' ').trim();
  const exact = idn.codes.length > 0 || /ps[1-5]|xbox series|switch|iphone \d/.test(sansAccents(titre));
  return { nom: nom || String(recherche || '').trim(), exact,
    codes: idn.codes, marques: idn.marques };
}
const HOTE_AVIS = /(lesnumeriques|01net|clubic|frandroid|numerama|tomshardware|rtings|displayninja|pcworld|techradar|idealo|ledenicheur|kelkoo|hardwarecooking|cowcotland|guru3d|techpowerup|tftcentral|monitors\.unboxed|versus\.com|kimovil|gsmarena)/;
function parseAvisWeb(text, modele) {
  const out = [], vus = new Set();
  const codes = (modele.codes || []).map(c => sansAccents(c));
  const blocs = String(text).split(/<li class="b_algo"|<div class="result[^"]*"|<article[^>]*>/).slice(1, 31);
  for (const bloc of blocs) {
    const lien = bloc.match(/href="(https?:\/\/[^"]+)"/);
    if (!lien) continue;
    let url = decode(lien[1]);
    const uddg = url.match(/[?&]uddg=([^&]+)/);
    if (uddg) { try { url = decodeURIComponent(uddg[1]); } catch {} }
    let hote = '';
    try { hote = new URL(url).hostname.replace(/^www\./, ''); } catch { continue; }
    if (/(bing|duckduckgo|qwant|google|youtube|wikipedia|facebook|instagram|tiktok|pinterest|leboncoin|vinted|ebay)\./.test(hote)) continue;
    if (vus.has(url)) continue;
    const titre = textePropre((bloc.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/) || [])[1]
      || (bloc.match(/class="result__a"[^>]*>([\s\S]*?)<\/a>/) || [])[1] || '');
    const extrait = textePropre(bloc).replace(/^[>\s]+/, '').slice(0, 420);
    if (!titre) continue;
    const tout = sansAccents(titre + ' ' + extrait);
    if (codes.length && !codes.some(c => tout.replace(/[^a-z0-9]/g, '').includes(c.replace(/[^a-z0-9]/g, '')))) continue;
    const avis = HOTE_AVIS.test(hote) || /\b(test|avis|review|comparatif|benchmark)\b/.test(tout);
    if (!avis) continue;
    const noteM = (titre + ' ' + extrait).match(/(\d(?:[.,]\d)?)\s*\/\s*(5|10)\b/);
    vus.add(url);
    out.push({ titre, url, source: hote, extrait,
      note: noteM ? noteM[1].replace('.', ',') + '/' + noteM[2] : null,
      priorite: HOTE_AVIS.test(hote) ? 0 : 1 });
  }
  return out.sort((x, y) => x.priorite - y.priorite).slice(0, 4);
}
const cacheAvis = new Map();
async function chercherAvisModele(modele) {
  if (!modele?.nom) return { avis: [], statut: 'sans-modele', sourcesLues: 0 };
  const cle = sansAccents(modele.nom);
  if (cacheAvis.has(cle)) return cacheAvis.get(cle);
  const q = '"' + modele.nom + '" test avis';
  // 3.0.2 : Google + Bing + DuckDuckGo, lecture rendue en arrière-plan
  // si Google est muet en direct (demande explicite : Analyser).
  const web = await rechercheWebIA(q, { onglet: true });
  const codes = (modele.codes || []).map(c => sansAccents(c));
  const vus = new Set(), avis = [];
  for (const a of web.resultats) {
    if (vus.has(a.url)) continue;
    const tout = sansAccents(a.titre + ' ' + a.extrait);
    if (codes.length && !codes.some(c =>
      tout.replace(/[^a-z0-9]/g, '').includes(c.replace(/[^a-z0-9]/g, '')))) continue;
    if (!HOTE_AVIS.test(a.source)
        && !/\b(test|avis|review|comparatif|benchmark)\b/.test(tout)) continue;
    const noteM = (a.titre + ' ' + a.extrait).match(/(\d(?:[.,]\d)?)\s*\/\s*(5|10)\b/);
    vus.add(a.url);
    avis.push({ ...a, note: noteM ? noteM[1].replace('.', ',') + '/' + noteM[2] : null,
      priorite: HOTE_AVIS.test(a.source) ? 0 : 1 });
  }
  avis.sort((x, y) => x.priorite - y.priorite);
  const res = { avis: avis.slice(0, 4),
    statut: web.sources.length ? 'lu' : 'bloque',
    sourcesLues: web.sources.length, sourcesBloquees: web.bloquees.length };
  cacheAvis.set(cle, res);
  return res;
}
async function analyserAnnonce(a, contexte = {}) {
  const lecture = await lireAnnonce(a).catch(() => ({ statut: 'erreur', annonce: null }));
  const page = lecture.annonce || {};
  const vendeur = { ...(page.vendeur || a.vendeur || {}) };
  vendeur.nom = nettoyerNomVendeur(vendeur.nom || a.vendeur?.nom || '');
  const description = page.description || a.description || '';
  const descSans = sansAccents(description);
  const photos = [...new Set([...(page.photos || []), a.photo].filter(Boolean))];
  const analysePhotos = await analyserPhotosAnnonce(photos);
  const typePhoto = typeAttenduImage(contexte.recherche || a.titre || '');
  const formePhoto = photos.length
    ? classerFormeImage(await mesurerImage(photos[0]).catch(() => null), typePhoto)
    : { statut: 'non-verifie', raison: 'aucune photo' };
  const sections = { Prix: [], Photos: [], Vendeur: [], Description: [], Annonce: [] };
  const hsAnnonce = estHS({ titre: a.titre, description, etat: a.etat || page.etat });
  if (hsAnnonce.hs) sections.Description.push(`Hors service / pour pièces (« ${hsAnnonce.motif} ») : ce n’est pas un choix fiable ; le prix doit être évalué uniquement comme pièce détachée.`);
  if (estEchangeRecherche(a.titre, description))
    sections.Annonce.push('Échange / recherche : le titre ne dit pas que ce produit est à vendre, il est cherché ou proposé en échange. Ne payez rien sur cette base.');
  if (estJeuVideo(sansAccents(a.titre || ''), sansAccents(a.url || '')) && !packConsoleAvecJeu(sansAccents(a.titre || '')))
    sections.Annonce.push('Le titre ressemble à un jeu vidéo (nom du jeu + plateforme), pas à la console elle-même.');
  const nonVerifie = [];
  let score = 0, alerte = false;
  if (estHS({ titre: a.titre, description, etat: a.etat || page.etat }).hs) { alerte = true; score -= 5; }
  if (estEchangeRecherche(a.titre, description)) { alerte = true; score -= 5; }
  if (estJeuVideo(sansAccents(a.titre || ''), sansAccents(a.url || '')) && !packConsoleAvecJeu(sansAccents(a.titre || ''))) { alerte = true; score -= 4; }
  const fmt = (n) => n == null ? '?' : Number(n).toLocaleString('fr-FR',
    { maximumFractionDigits: n % 1 ? 2 : 0 }) + ' €';
  // Prix vs habituel / moins cher
  const prix = a.prix ?? page.prix ?? null;
  const comparables = (contexte.annonces || [])
    .filter(x => x && x.prix > 0 && !x.hs && !x.statutAchat)
    .map(x => x.prix).sort((x, y) => x - y);
  const medianeComp = comparables.length >= 4
    ? comparables[Math.floor(comparables.length / 2)] : null;
  const habituel = contexte.prixHabituel ?? a.prixHabituel ?? medianeComp;
  const moinsCher = contexte.prixLeMoinsCher
    ?? (comparables.length ? comparables[0] : null);
  if (prix != null && habituel) {
    const ecart = Math.round((habituel - prix) / habituel * 100);
    if (contexte.mefianceSous != null && prix < contexte.mefianceSous) {
      alerte = true; score -= 4;
      sections.Prix.push(`${fmt(prix)}, sous le seuil de méfiance (${fmt(contexte.mefianceSous)}) pour un prix habituel de ${fmt(habituel)} : prix anormalement bas : vérifiez tout avant de payer.`);
    } else if (ecart >= 20) { score += 3;
      sections.Prix.push(`${fmt(prix)}, soit ${ecart} % sous le prix habituel (${fmt(habituel)}) : réelle bonne affaire si l’état est conforme.`);
    } else if (ecart >= 5) { score += 2;
      sections.Prix.push(`${fmt(prix)}, ${ecart} % sous le prix habituel (${fmt(habituel)}).`);
    } else if (ecart >= -10) { score += 1;
      sections.Prix.push(`${fmt(prix)}, dans les prix habituels (${fmt(habituel)}).`);
    } else { score -= 2;
      sections.Prix.push(`${fmt(prix)}, ${-ecart} % au-dessus du prix habituel (${fmt(habituel)}) : prix élevé : négociez ou renoncez à cet achat.`);
    }
    if (moinsCher != null && prix <= moinsCher) sections.Prix.push('C’est l’annonce la moins chère parmi celles du modèle exact trouvées.');
    else if (moinsCher != null) sections.Prix.push(`Le prix le plus bas trouvé est de ${fmt(moinsCher)}.`);
  } else nonVerifie.push('prix habituel (annonces comparables insuffisantes)');
  // Photos
  if (!photos.length) { score -= 2; alerte = true;
    sections.Photos.push('Aucune photo lisible : impossible d’évaluer l’état ; demandez des photos réelles avant toute décision.');
  } else {
    if (formePhoto.statut === 'contradiction') { alerte = true; score -= 3;
      sections.Photos.push('' + formePhoto.raison + ' : la photo ne semble pas correspondre au produit annoncé : prudence.');
    } else if (formePhoto.statut === 'forme-suspecte') { alerte = true; score -= 2;
      sections.Photos.push('' + formePhoto.raison + ' : vérifiez que la photo montre bien le produit annoncé, pas un téléphone ou une boîte de jeu.');
    } else if (formePhoto.statut === 'coherent') { score += 1;
      sections.Photos.push(formePhoto.raison + ' : cohérent avec le titre (forme et type uniquement ; modèle exact non lisible sur la photo).');
    } else nonVerifie.push('forme du produit sur la photo (' + formePhoto.raison + ')');
    sections.Photos.push(`${photos.length} photo${photos.length > 1 ? 's' : ''} dans l’annonce, ${analysePhotos.lisibles} examinée${analysePhotos.lisibles > 1 ? 's' : ''} sur l’appareil (netteté, lumière, doublons).`);
    if (photos.length >= 4) { score += 1; sections.Photos.push('Plusieurs photos : élément positif, le vendeur montre l’objet sous plusieurs angles.'); }
    if (photos.length === 1) { score -= 1; sections.Photos.push('Une seule photo : demandez les autres faces, l’écran allumé et les défauts en gros plan.'); }
    if (analysePhotos.floues) { score -= 1; sections.Photos.push(`${analysePhotos.floues} photo(s) floue(s) ou très lisse(s) : l’état réel peut être masqué.`); }
    if (analysePhotos.sombres) sections.Photos.push(`${analysePhotos.sombres} photo(s) sombre(s) : défauts difficiles à voir.`);
    if (analysePhotos.petites) sections.Photos.push(`${analysePhotos.petites} photo(s) en basse résolution : agrandissement impossible sur les détails.`);
    if (analysePhotos.doublons) { score -= 1; sections.Photos.push('Photos en double dans l’annonce.'); }
    if (!analysePhotos.lisibles) nonVerifie.push('photos (site qui bloque leur lecture) : à vérifier visuellement');
    else nonVerifie.push('défauts fins sur les photos (rayures, usure) : mesurés uniquement en netteté et lumière, à confirmer visuellement en agrandissant les photos');
  }
  // Cohérence titre / description / état
  const motsTitre = tokensTitre(a.titre).filter(w => w.length >= 3 || /\d/.test(w));
  if (description) {
    const equivalents = { playstation: ['playstation','ps5','ps4','ps3'], ps5: ['ps5','playstation 5'], ps4: ['ps4','playstation 4'] };
    const presents = motsTitre.filter(w => descSans.includes(w)
      || (equivalents[w] || []).some(e => descSans.includes(e)));
    if (motsTitre.length && presents.length / motsTitre.length < 0.35) {
      score -= 2; alerte = true;
      sections.Description.push('La description ne concerne presque pas le produit du titre : copie ou annonce trompeuse possible.');
    }
    if (description.length < 60) { score -= 1;
      sections.Description.push(`Description très courte (${description.length} caractères) : état, défauts et accessoires non précisés : posez vos questions avant de vous déplacer.`);
    } else if (description.length > 300) { score += 1;
      sections.Description.push('Description détaillée : le vendeur prend le temps d’expliquer, ce qui est un élément positif.');
    }
    const defautBrut = descSans.match(DEFAUTS_MENTIONNES);
    const defaut = defautBrut && !/(aucun|pas de|sans aucun|zero) [^.,;]{0,20}$/.test(descSans.slice(0, defautBrut.index))
      ? defautBrut : null;
    if (defaut) {
      const etatAnnonce = sansAccents(a.etat || page.etat || '');
      if (/(comme neuf|parfait|excellent|tres bon)/.test(etatAnnonce + ' ' + descSans.slice(0, 120))) {
        score -= 2;
        sections.Description.push(`État annoncé excellent, mais la description mentionne « ${defaut[0]} » : contradiction à éclaircir avec le vendeur.`);
      } else sections.Description.push(`Défaut signalé dans la description : « ${defaut[0]} ». Vérifiez que le prix en tient compte.`);
    }
    for (const [re, libelle] of SIGNAUX_ARNAQUE) {
      if (re.test(descSans)) { alerte = true; score -= 4;
        sections.Description.push(`Signal de fraude possible : ${libelle}. Utilisez uniquement le paiement sécurisé de la plateforme.`);
      }
    }
    if (/facture|garantie|boite d origine|accessoires (complets|inclus)/.test(descSans)) {
      score += 1; sections.Description.push('Facture, garantie ou accessoires complets mentionnés : demandez à les voir.');
    }
  } else nonVerifie.push('description (non lisible sur la page)');
  // Vendeur
  const infosVendeur = [];
  if (vendeur.nom) infosVendeur.push(`« ${vendeur.nom} »`);
  if (vendeur.type) infosVendeur.push(vendeur.type);
  if (vendeur.membreDepuis) infosVendeur.push(`membre depuis ${vendeur.membreDepuis}`);
  if (vendeur.note != null) infosVendeur.push(`note ${String(vendeur.note).replace('.', ',')}/5${vendeur.nbAvis != null ? ` (${vendeur.nbAvis} avis)` : ''}`);
  if (vendeur.nbAnnonces != null) infosVendeur.push(`${vendeur.nbAnnonces} annonce(s)`);
  if (infosVendeur.length) {
    sections.Vendeur.push('Profil lu sur la page : ' + infosVendeur.join(', ') + '.');
    if (vendeur.note != null && vendeur.nbAvis >= 5 && vendeur.note >= 4.5) { score += 2;
      sections.Vendeur.push('Vendeur bien noté avec plusieurs avis : élément rassurant.'); }
    if (vendeur.note != null && vendeur.note < 3.5 && vendeur.nbAvis >= 3) { score -= 2; alerte = true;
      sections.Vendeur.push('Note du vendeur basse : lisez les avis négatifs avant de conclure.'); }
    const recent = String(vendeur.membreDepuis || '').match(/^(\d+)\s*(jours?|mois)$/);
    if (recent && (recent[2].startsWith('jour') && Number(recent[1]) <= 30
        || recent[2] === 'mois' && Number(recent[1]) <= 1)) { score -= 1;
      sections.Vendeur.push('Compte vendeur très récent : prudence, vérifiez l’objet en personne et utilisez le paiement sécurisé.'); }
    if (vendeur.nbAnnonces != null && vendeur.nbAnnonces > 100 && vendeur.type !== 'professionnel')
      sections.Vendeur.push('Nombreuses annonces pour un particulier : probablement un revendeur ; négociez comme avec un professionnel.');
  } else nonVerifie.push('profil du vendeur (ancienneté et avis non lisibles sur la page)');
  // Annonce : date, lieu, livraison, statut, doublons
  const statut = a.statutAchat || page.statutAchat;
  if (statut) { alerte = statut !== 'vendu' ? alerte : true; score -= 3;
    sections.Annonce.push(`Statut sur la plateforme : ${LIBELLES_STATUT_ACHAT[statut] || statut}. ${statut === 'vendu' ? 'Article déjà vendu.' : 'Un autre acheteur est en cours d’achat : décidez rapidement, sans payer hors plateforme.'}`);
  }
  const publie = a.publieLe || page.publieLe;
  if (publie) sections.Annonce.push(`Publiée : ${String(publie).slice(0, 40)}.`);
  else nonVerifie.push('date de publication');
  const lieu = a.lieu || page.lieu;
  if (lieu) sections.Annonce.push(`Lieu : ${lieu}${a.distanceKm != null ? ` (environ ${a.distanceKm} km)` : ''}.`);
  else nonVerifie.push('lieu / distance');
  const livraison = a.livraison ?? page.livraison;
  if (livraison === true) { score += 1; sections.Annonce.push('Livraison possible : utilisez le paiement sécurisé de la plateforme.'); }
  else if (livraison === false) sections.Annonce.push('Remise en main propre seulement : vérifiez l’objet sur place et payez après l’avoir vu.');
  else nonVerifie.push('livraison');
  const autres = (contexte.annonces || []).filter(x => x.url !== a.url);
  const memePhoto = a.photo ? autres.filter(x => x.photo && x.photo === a.photo) : [];
  const memePrixTitre = autres.filter(x => x.prix === a.prix && a.prix != null
    && sansAccents(x.titre).slice(0, 40) === sansAccents(a.titre).slice(0, 40));
  if (memePhoto.length || memePrixTitre.length) {
    score -= 2; alerte = true;
    sections.Annonce.push(`Doublon suspect : ${memePhoto.length ? 'même photo' : 'même titre et même prix'} retrouvée sur ${Math.max(memePhoto.length, memePrixTitre.length)} autre(s) annonce(s) (${[...memePhoto, ...memePrixTitre].map(x => x.plateforme).filter((v, i, t) => t.indexOf(v) === i).join(', ')}) : copie d’annonce possible : prudence.`);
  }
  if (lecture.statut !== 'ok' && !page.description)
    nonVerifie.push(`page de l’annonce (${lecture.note || 'lecture bloquée'}) : analyse fondée uniquement sur les informations de la recherche`);
  /* 2.3.4 vraie analyse structurée, uniquement depuis les données lues :
     produit à la base / photos et état visible / prix et revente /
     vendeur et risques. Inconnu = dit, jamais inventé. */
  const produit = [];
  const descProd = descriptionProduit(contexte.recherche || a.titre || '',
    contexte.annonces || [], 'occasion');
  if (descProd?.texte) produit.push(descProd.texte);
  const specsTitre = [];
  const titreDesc = sansAccents([a.titre, description].filter(Boolean).join(' '));
  const hzM = titreDesc.match(/\b(60|75|100|120|144|160|165|170|180|200|240|360)\s*hz\b/);
  if (hzM) specsTitre.push(hzM[1] + ' Hz');
  if (/\b(4k|uhd|2160p)\b/.test(titreDesc)) specsTitre.push('4K');
  else if (/\b(qhd|wqhd|1440p|2k)\b/.test(titreDesc)) specsTitre.push('QHD 1440p');
  else if (/\b(full ?hd|fhd|1080p)\b/.test(titreDesc)) specsTitre.push('Full HD 1080p');
  if (/\boled\b/.test(titreDesc)) specsTitre.push('dalle OLED');
  else if (/\bips\b/.test(titreDesc)) specsTitre.push('dalle IPS');
  else if (/\bva\b/.test(titreDesc)) specsTitre.push('dalle VA');
  const stockM = titreDesc.match(/\b(128|256|512|825)\s*(go|gb)\b/) || titreDesc.match(/\b(1|2|4)\s*(to|tb)\b/);
  if (stockM) specsTitre.push(stockM[1] + ' ' + (/to|tb/.test(stockM[2]) ? 'To' : 'Go'));
  if (specsTitre.length) produit.push('Caractéristiques indiquées dans l’annonce : ' + specsTitre.join(', ') + '.');
  if (!descProd?.texte && !specsTitre.length) {
    produit.push('Modèle et performances de base non confirmés par les informations lisibles : il n’est pas possible de déterminer s’il s’agit d’un bon modèle sans le nom exact. Demandez la référence précise au vendeur.');
    nonVerifie.push('qualité et performances du modèle (référence exacte absente des informations lisibles)');
  }
  if (descProd?.ageNiveau === 'tres-vieux') produit.push('Pour qui : collection / rétro ou usage très limité, pas comme produit principal.');
  else if (descProd?.ageNiveau === 'commence-dater') produit.push('Pour qui : choix intéressant si le prix est bas et l’usage peu exigeant ; si vous souhaitez le modèle le plus récent, privilégiez la génération suivante.');
  else if (descProd?.ageNiveau === 'encore-bien') produit.push('Pour qui : usage actuel sans être dépassé, c’est le type de modèle qui se revend aussi le plus facilement.');
  const etatLu = a.etat || page.etat || null;
  const defautLu = description ? descSans.match(DEFAUTS_MENTIONNES) : null;
  if (defautLu) sections.Photos.unshift(`État visible ou annoncé : un défaut est mentionné (« ${defautLu[0]} »), donc pas « comme neuf », malgré le titre éventuel. Le prix doit être évalué en tenant compte de ce défaut.`);
  else if (etatLu) sections.Photos.unshift(`État annoncé : ${etatLu}. Sur les photos examinées localement (${analysePhotos.lisibles}/${photos.length} lisibles, netteté et lumière mesurées), aucun défaut fin ne peut être confirmé ni exclu : les rayures et l’usure restent à vérifier en agrandissant les photos ; l’analyse locale ne permet pas d’identifier le modèle exact sur photo.`);
  else sections.Photos.unshift('État non précisé dans les informations lisibles, et les défauts fins (rayures, usure) ne sont pas détectables par l’analyse locale : agrandissez les photos et demandez l’écran ou l’objet allumé en gros plan.');
  const prixNeufBrut = contexte.prixNeuf ?? a.prixNeuf ?? page.prixNeuf ?? null;
  const controleNeuf = referencePrixFiable(prixNeufBrut, prix, contexte.annonces || []);
  const prixNeuf = controleNeuf.fiable ? controleNeuf.valeur : null;
  if (prixNeufBrut && !controleNeuf.fiable)
    sections.Prix.push('Prix neuf ' + controleNeuf.raison + '. Aucun pourcentage n’est calculé sur cette base.');
  let ecartPct = null, prixCible = null;
  if (prix != null && habituel) {
    ecartPct = Math.round((habituel - prix) / habituel * 100);
    const margeBrute = Math.round(habituel - prix);
    if (margeBrute > 0) sections.Prix.push(`Revente possible : autour du prix habituel (${fmt(habituel)}) si l’état est confirmé, soit environ ${fmt(margeBrute)} de marge brute avant frais, envoi et temps. Pas une garantie de vente à ce prix.`);
    else sections.Prix.push(`Revente : difficile à rentabiliser, vous paieriez déjà le prix habituel (${fmt(habituel)}) ou plus.`);
    const arrondir5 = (n) => Math.max(5, Math.round(n / 5) * 5);
    prixCible = ecartPct >= 20 ? arrondir5(prix * 0.95)
      : arrondir5(Math.min(prix * 0.92, habituel * 0.85));
  }
  if (prix != null && prixNeuf) {
    const ecartNeuf = Math.round((prixNeuf - prix) / prixNeuf * 100);
    sections.Prix.push(`Prix neuf de référence lu : ${fmt(prixNeuf)}, cette annonce est ${ecartNeuf >= 0 ? ecartNeuf + ' % en dessous' : (-ecartNeuf) + ' % au-dessus'}.`);
  } else if (prix != null) nonVerifie.push('prix neuf exact (non fourni par les résultats affichés) : comparaison faite sur le prix habituel occasion');
  const modele = nomModeleExact(a, contexte.recherche || '');
  let liensAvis = [];
  const avisSection = [];
  if (!modele.exact && photos.length && typeof contexte.deduireModelePhoto === 'function') {
    try {
      contexte.onEtape?.('Modèle absent du titre : analyse de la photo pour déduire le modèle probable…');
      const deduit = await contexte.deduireModelePhoto(photos[0]);
      if (deduit?.nom) produit.push(`Modèle probable d’après la photo : ${deduit.nom} (confiance ${deduit.confiance || 'faible'}${deduit.alternatives?.length ? ', autres possibilités : ' + deduit.alternatives.join(', ') : ''}). Sans certitude : demandez la référence exacte au vendeur.`);
      else produit.push('Modèle absent du titre et photo insuffisamment explicite pour le déduire de façon fiable : demandez la référence exacte au vendeur.');
    } catch {
      produit.push('Modèle absent du titre ; déduction depuis la photo impossible ici (lecture de la photo bloquée ou modèle de reconnaissance non chargé). Demandez la référence exacte au vendeur.');
    }
  } else if (!modele.exact && modele.nom) {
    produit.push(`Référence exacte absente du titre : seule la mention suivante est connue : « ${modele.nom} » (gamme/marque). Les avis ci-dessous portent sur cette gamme, pas forcément ce modèle précis.`);
  }
  try {
    contexte.onEtape?.('Recherche des avis et tests du modèle sur internet…');
    const resAvis = await chercherAvisModele(modele);
    liensAvis = resAvis.avis;
    if (liensAvis.length) {
      const synthese = synthesePreuves(liensAvis, modele.nom || a.titre);
      liensAvis = synthese.sources; // 3 sources max, synthèse seulement
      avisSection.push(synthese.texte);
      for (const av of synthese.sources.slice(0, 3))
        avisSection.push(`Preuve retenue — ${av.source}${av.note ? ' (note relevée : ' + av.note + ')' : ''} : ${av.extrait.slice(0, 180)}`);
    } else if (resAvis.statut === 'bloque') {
      avisSection.push('Avis et tests non lus : la recherche web est bloquée depuis cette version (le navigateur interdit souvent la lecture des autres sites). Aucune note ni aucun avis n’est donc inventé ; ouvrez les liens de recherche depuis l’extension pour vérifier.');
      nonVerifie.push('avis/tests internet du modèle (lecture web bloquée)');
    } else {
      avisSection.push('Aucun avis ni test fiable trouvé sur internet pour ce modèle exact : aucune note ni aucun avis n’est inventé.');
      nonVerifie.push('avis/tests internet du modèle (aucun résultat fiable)');
    }
  } catch {
    avisSection.push('Recherche d’avis impossible pour le moment : aucun avis n’est inventé.');
    nonVerifie.push('avis/tests internet du modèle');
  }
  for (const cle of Object.keys(sections))
    sections[cle] = [...new Set(sections[cle].map(x => String(x).trim()).filter(Boolean))];
  const sectionsOrdre = {
    'Le produit à la base': produit,
    'Avis et tests sur internet': avisSection,
    'Photos et état visible': sections.Photos,
    'Prix et revente': sections.Prix,
    'Vendeur et risques': [...sections.Vendeur, ...sections.Description, ...sections.Annonce],
  };
  let verdict = alerte || score <= -3 ? 'À éviter'
    : (score >= 2 && (ecartPct == null || ecartPct >= 5)) ? 'À acheter' : 'À négocier';
  let resumeIA = null;
  if (!contexte.sansIA && (contexte.appelIA || iaDisponible('analyse'))) {
    const statsComp = statistiquesPrix(contexte.annonces || []);
    const rIA = await appelIA('analyse', {
      recherche: contexte.recherche || a.titre || '',
      annonce: { id: idAnnonceIA(a), titre: a.titre || '', prix,
        plateforme: a.plateforme || '', description: description.slice(0, 800),
        image: photos[0] || null, etat: etatLu, lieu,
        vendeur: vendeur.nom ? { nom: vendeur.nom, note: vendeur.note ?? null,
          nbAvis: vendeur.nbAvis ?? null } : null },
      contexte: { prixHabituel: habituel, prixLeMoinsCher: moinsCher,
        prixNeufFiable: prixNeuf, mediane: statsComp?.mediane ?? null,
        q1: statsComp?.q1 ?? null, q3: statsComp?.q3 ?? null,
        nbComparables: comparables.length },
      analyseLocale: { verdict, score, ecartPct },
    }, contexte);
    const propreIA = (x) => String(x || '')
      .replace(/[^.]*\b\d{3,}\s*%[^.]*\./g, '') // aucun % délirant affiché
      .replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (rIA && (rIA.texte || rIA.resume || rIA.verdict)) {
      const lignesIA = [];
      if (rIA.resume || rIA.texte) resumeIA = propreIA(rIA.resume || rIA.texte);
      for (const cle of ['raisons', 'risques', 'questions'])
        if (Array.isArray(rIA[cle]))
          lignesIA.push(...rIA[cle].slice(0, 4).map(x => propreIA(x)).filter(Boolean));
      if (['À acheter', 'À négocier', 'À éviter'].includes(rIA.verdict)
          && !(alerte && rIA.verdict === 'À acheter')) verdict = rIA.verdict;
      const vetoAnalyse = vetoSanite(a, contexte.recherche || a.titre || '',
        { annonces: contexte.annonces || [], prixHabituel: habituel, prixNeuf: prixNeufBrut });
      if (vetoAnalyse.recommandation && (verdict === 'À acheter' || rIA.verdict === 'À acheter')) {
        // 4.9.25 : HS/défaut grave = « À éviter » quel que soit le
        // contexte de prix, pas seulement quand une alerte prix existe.
        verdict = (alerte || vetoAnalyse.classement || a.hs || estHS(a).hs || defautGrave(a))
          ? 'À éviter' : 'À négocier';
        lignesIA.push('Veto de bon sens (contrôle de cohérence) : ' + vetoAnalyse.raisons.join(' ; ')
          + '. Le verdict « à acheter » est écarté malgré l’analyse IA.');
        resumeIA = null;
      }
      const cibleIA = Number(rIA.prixCible);
      if (prix && cibleIA >= prix * 0.5 && cibleIA <= prix * 1.05)
        prixCible = Math.round(cibleIA);
      if (lignesIA.length) sectionsOrdre['Analyse Searchee-2'] = lignesIA;
      if (resumeIA) sectionsOrdre['Analyse Searchee-2'] =
        [resumeIA, ...(sectionsOrdre['Analyse Searchee-2'] || [])];
    }
  }
  const resume = resumeIA || (verdict === 'À acheter'
    ? `À acheter${prixCible ? `, idéalement autour de ${fmt(prixCible)} si le vendeur accepte une légère baisse` : ''} : le produit, le prix et les signaux relevés sont cohérents. Vérifiez néanmoins l’état en personne avant de payer.`
    : verdict === 'À éviter'
      ? 'À éviter en l’état : au moins un signal sérieux est relevé ci-dessous. Ne payez jamais hors plateforme, et n’achetez que si le vendeur lève le doute avec des preuves.'
      : `À négocier${prixCible ? ` : visez environ ${fmt(prixCible)}` : ''}. Aucun élément rédhibitoire dans les informations lues, mais au prix affiché, l’achat n’est pas évident.`);
  return { verdict, resume, score, sections: sectionsOrdre, prixCible, ecartPct,
    modele, liensAvis,
    nonVerifie: [...new Set(nonVerifie)],
    lecture: lecture.statut, nbPhotos: photos.length };
}

/* =====================================================================
   NOYAU 4.8.0 — architecture de classement refaite A-Z.
   Pipeline : normalisation de la requête (intention) -> scoring
   multi-signaux par annonce (titre, description, image URL/alt/
   dimensions, prix vs médiane/quartiles, plateforme, état, vendeur)
   -> classification probabiliste avec confiance -> seuls les douteux
   partent vers l'IA serveur (POST /api/ia, tâche « classement »),
   en arrière-plan pendant l'affichage, verdicts en cache local,
   repli local complet si serveur absent ou quota épuisé.
   Les règles de nature/compatibilité existantes restent UN signal
   fort du scoring, plus le seul juge : une preuve contraire nette
   (batterie en tête, écran de marque gaming rangé accessoire, budget
   explicite) les corrige, et la confiance dit quand demander l'IA.
   ===================================================================== */
function normaliserRequete(q, contexte = {}) {
  const brut = String(q || '').trim();
  const qSans = sansAccents(brut).replace(/['’]/g, ' ');
  // Budget explicite seulement : « sous 100 € », « max 100 », « entre 50 et 100 € ».
  let budgetMax = null, budgetMin = null;
  const entre = qSans.match(/entre\s*(\d{1,6})\s*(?:€|euros?)?\s*et\s*(\d{1,6})/);
  if (entre) { budgetMin = +entre[1]; budgetMax = +entre[2]; }
  const maxM = qSans.match(/(?:sous|moins de|max(?:imum)?|budget(?: de)?|jusqu a|pas plus de)\s*(\d{1,6})\s*(?:€|euros?)?/);
  if (!budgetMax && maxM) budgetMax = +maxM[1];
  // Exclusions explicites seulement (-mot, « exclure X », « sauf X »).
  // « sans manette » est une contrainte de contenu, pas une exclusion
  // d'annonces citant la manette : on la note sans l'appliquer en tri.
  const exclusions = [...qSans.matchAll(/(?:^|\s)-([a-z0-9]{3,})/g)].map(m => m[1]);
  for (const m of qSans.matchAll(/\b(?:exclure|sauf|pas de|aucun[e]?)\s+([a-z0-9]{3,})/g))
    if (!exclusions.includes(m[1])) exclusions.push(m[1]);
  const contraintes = [...qSans.matchAll(/\bsans\s+([a-z0-9]{3,})/g)].map(m => 'sans ' + m[1]);
  // Le budget et les exclusions ne sont pas le produit : « écran gaming
  // sous 150 € -support » cherche un écran gaming, pas un accessoire 150.
  const requeteNettoyee = brut
    .replace(/\bentre\s*\d{1,6}\s*(?:€|euros?)?\s*et\s*\d{1,6}\s*(?:€|euros?)?/gi, ' ')
    .replace(/\b(?:sous|moins de|max(?:imum)?|budget(?: de)?|jusqu['’]a|pas plus de)\s*\d{1,6}\s*(?:€|euros?)?/gi, ' ')
    .replace(/(?:^|\s)-[a-z0-9]{3,}/gi, ' ')
    .replace(/\b(?:exclure|sauf|pas de|aucun[e]?)\s+[a-z0-9]{3,}/gi, ' ')
    .replace(/\s+/g, ' ').trim() || brut;
  const idn = identiteRecherche(requeteNettoyee);
  const plan = planClassement(requeteNettoyee,
    analyserRequeteSansIntention(requeteNettoyee));
  const cherche = typeCherche(sansAccents(requeteNettoyee));
  const tokens = tokensTitre(requeteNettoyee);
  const variantes = tokens.filter(w => MOTS_VARIANTE.has(w)
    || /^\d+(hz|go|to|gb|tb|pouces?)$/.test(w)
    || ['oled','qled','ips','va','tn','azerty','qwerty','slim','digital','lecteur'].includes(w));
  const typeProduit = plan.type === 'libre'
    ? (analyserRequeteSansIntention(requeteNettoyee).pepites
      || MOTS_ART_MOBILIER.test(sansAccents(requeteNettoyee)) ? 'art' : 'generique')
    : (idn.precise ? 'exact' : 'generique');
  return { requete: brut, requeteNettoyee, qSans: sansAccents(requeteNettoyee), cherche, plan: plan.type, raisonPlan: plan.raison,
    typeProduit, precise: idn.precise, generique: idn.generique,
    categories: idn.categories, marques: idn.marques, codes: idn.codes,
    modeles: idn.modeles, tokens: idn.tokens, variantes,
    budgetMax, budgetMin, exclusions, contraintes,
    confiance: idn.precise ? 0.95 : idn.categories.length ? 0.85 : 0.6 };
}
// Évite la récursion analyserRequete -> normaliserRequete -> analyserRequete.
function analyserRequeteSansIntention(q) {
  const qSans = sansAccents(q);
  const designer = DESIGNERS_PEPITES.find(d => d.cles.some(c => qSans.includes(sansAccents(c))));
  const vintage = MOTS_VINTAGE.some(m => qSans.includes(sansAccents(m)));
  const tech = MARQUES_TECH.some(m => new RegExp(`(^|[^a-z0-9])${m.replace(/ /g, '\\s+')}([^a-z0-9]|$)`).test(qSans));
  let pepites = null;
  if (designer) pepites = { nom: designer.nom };
  else if (!tech && vintage) pepites = { nom: String(q || '').trim() };
  return { tech, vintage, pepites };
}
function cleVendeur(a) {
  const brut = a?.vendeur?.nom || a?.vendeurNom || (typeof a?.vendeur === 'string' ? a.vendeur : '')
    || a?.seller || '';
  const propre = sansAccents(nettoyerNomVendeur(brut)).replace(/[^a-z0-9]+/g, ' ').trim();
  return propre.length >= 3 ? propre : null;
}
const MARQUES_ECRAN = ['iiyama','aoc','benq','viewsonic','lg','samsung','msi','asus','acer','hp','dell','philips','gigabyte','alienware','odyssey','predator','ultragear'];
const GAMMES_GAMING_ECRAN = /(gaming|gamer|g-master|g master|red eagle|black hawk|odyssey|predator|ultragear|\brog\b|tuf gaming|nitro|omen|legion|alienware|optix|\bmag\d|aoc g\d|samsung g\d|lg g[pnr]\d|zowie|benq xl|viewsonic xg)/;
/* --- Veto de bon sens (sanity veto) ---
   Dernière couche, au-dessus des règles, du scoring ET de l'IA
   serveur : une annonce absurde pour la recherche n'est jamais
   classée principal, jamais recommandée, jamais « à acheter »,
   même si l'IA le dit. Deux niveaux :
   - vetoClassement : nature/catégorie incohérente (batterie pour un
     écran, dalle de remplacement, accessoire en tête, exclusion,
     budget explicite dépassé) -> volet forcé hors principal.
   - vetoRecommandation : prix aberrant vs marché, prix trop beau
     pour être le produit complet, HS/défaut grave, statut/stock,
     devise « kr » non convertie, image contradictoire -> l'annonce
     peut rester visible dans son volet, mais jamais sélection,
     top 3, reco du chat ni verdict « à acheter ». */
function vetoSanite(a, q, contexte = {}) {
  const raisons = [];
  let voletForce = null, recommandation = false;
  if (!a) return { veto: true, classement: true, recommandation: true,
    voletForce: 'exclu', raisons: ['annonce absente'] };
  const intention = contexte.intention || normaliserRequete(q || '');
  const t = sansAccents(a.titre || '').replace(/['’]/g, ' ');
  const tete = t.trim();
  const qSans = intention.qSans;
  const chercheEcran = /\b(ecran|moniteur|monitor|display)\b/.test(qSans);
  const chercheBatterie = /\b(batterie|bateria|batteria|akku|batterij)\b/.test(qSans);
  if (intention.cherche === 'principal') {
    if (!chercheBatterie && (/^(batterie|bateria|batteria|battery|akku|batterij)\b/.test(tete)
        || /\b(batterie|bateria|batteria|akku) (de remplacement|pour|compatible)\b/.test(t)
          && !/^(ecran|moniteur|console|telephone|smartphone|pc|ordinateur)\b/.test(tete))) {
      voletForce = 'accessoires';
      raisons.push('motif d’exclusion : batterie/pièce, pas le produit cherché');
    }
    if (chercheEcran && /^(support|pied|bras|alimentation|bloc alimentation|cable|adaptateur|fixation|dalle)\b/.test(tete)) {
      voletForce = /^(dalle)\b/.test(tete) ? 'pieces' : 'accessoires';
      raisons.push('motif d’exclusion : accessoire/pièce d’écran, pas un écran complet');
    }
    if (chercheEcran && /\b(dalle|ecran|pantalla|display)\b[^,]{0,30}\b(de remplacement|replacement|repuesto|ricambio|ersatz)\b/.test(t)) {
      voletForce = 'pieces';
      raisons.push('motif d’exclusion : dalle de remplacement, pas un écran complet');
    }
    // 4.9.25 : pièce détachée en tête de titre (« Hublot machine à
    // laver », « Selle de vélo », « Tiroir de commode »…) = jamais le
    // produit complet, sauf si c'est cette pièce qu'on cherche.
    const pieceTete = tete.match(/^(hublot|tambour|carte mere|carte graphique|moteur|porte|tiroir|pied|selle|guidon|grille|roue|pneu|jante|phare|retroviseur|amortisseur|fourche|derailleur|pedalier|abat[ -]jour|joint|pompe|resistance|thermostat|compresseur|condensateur|charniere|poignee|serrure)\b/);
    if (pieceTete && !new RegExp('\\b' + pieceTete[1].replace(/[ -]/g, '[ -]') + '\\b').test(qSans)
        && !/^(porte|pied|grille|roue|moteur)\s+(fenetre|bebe|auto|velo|moto|bateau|hors bord)\b/.test(tete)) {
      voletForce = voletForce || 'pieces';
      raisons.push('motif d’exclusion : pièce détachée en tête de titre (« ' + pieceTete[1] + ' »), pas le produit complet');
    }
    if (intention.budgetMax && a.prix > intention.budgetMax) {
      voletForce = voletForce || 'voisins';
      raisons.push('motif d’exclusion : au-dessus du budget explicite de ' + intention.budgetMax + ' €');
    }
    for (const ex of intention.exclusions)
      if (new RegExp('\\b' + ex + '\\b').test(t)) {
        voletForce = 'exclu';
        raisons.push('motif d’exclusion : exclusion demandée « ' + ex + ' » présente');
      }
  }
  const texteImage = sansAccents([a.photo, a.image, a.photoAlt, a.alt]
    .filter(Boolean).join(' '));
  if (!chercheBatterie && /(bateria|batteria|battery|batterie|akku|batterij)[-_/ ]/.test(texteImage)
      && intention.cherche === 'principal') {
    voletForce = voletForce || 'accessoires';
    raisons.push('motif d’exclusion : la photo nomme une batterie');
  }
  if (a.imageStatut === 'contradiction') {
    recommandation = true;
    raisons.push('motif d’exclusion de la recommandation : photo contradictoire avec le produit');
  }
  if (a.hs || estHS(a).hs || defautGrave(a)) {
    recommandation = true;
    raisons.push('motif d’exclusion de la recommandation : hors service ou défaut grave');
  }
  if (a.statutAchat || a.stock === 'Rupture de stock') {
    recommandation = true;
    raisons.push('motif d’exclusion de la recommandation : indisponible (statut/stock)');
  }
  if (a.devise === 'KR' || a.deviseSymbole === 'kr' || !(a.prix > 0)) {
    recommandation = true;
    raisons.push('motif d’exclusion de la recommandation : prix absent ou devise non convertie');
  }
  const stats = contexte.stats
    || (contexte.annonces ? statistiquesPrix(contexte.annonces) : null);
  const reference = contexte.prixHabituel || stats?.mediane || null;
  if (a.prix > 0 && stats && prixAberrantHaut(a, stats)) {
    recommandation = true;
    raisons.push(`motif d’exclusion de la recommandation : prix aberrant ${Math.round(a.prix)} € par rapport à la médiane de ${Math.round(stats.mediane)} € (plafond ${Math.round(stats.plafond)} €)`);
  } else if (a.prix > 0 && reference && a.prix > reference * 2.2 && stats?.n >= 3) {
    recommandation = true;
    raisons.push(`motif d’exclusion de la recommandation : prix incohérent avec la référence (${Math.round(reference)} €)`);
  }
  if (a.prix > 0 && reference && stats?.n >= 4 && a.prix < reference * 0.18) {
    recommandation = true;
    raisons.push(`motif d’exclusion de la recommandation : prix trop bas pour le produit complet (médiane ${Math.round(reference)} €)`);
  }
  if (contexte.prixNeuf != null && a.prix > 0) {
    const controle = referencePrixFiable(contexte.prixNeuf, a.prix, contexte.annonces || []);
    if (!controle.fiable)
      raisons.push('référence neuve incohérente écartée : aucun pourcentage n’est calculé sur cette base');
  }
  return { veto: !!(voletForce || recommandation),
    classement: !!voletForce, recommandation: recommandation || !!voletForce,
    voletForce, raisons };
}
function scorerAnnonce(a, q, analyse, contexte = {}) {
  analyse = analyse || analyserRequete(q);
  const intention = contexte.intention || analyse.intention || normaliserRequete(q);
  const mode = contexte.mode || 'occasion';
  const voletRegles = contexte.voletRegles || categoriser(a, q, analyse, mode);
  const t = sansAccents(a?.titre || '').replace(/['’]/g, ' ');
  const tete = t.trim();
  const desc = sansAccents(a?.description || '').replace(/['’]/g, ' ');
  const texteImage = sansAccents([a?.photo, a?.image, a?.photoAlt, a?.alt]
    .filter(Boolean).join(' '));
  const qSans = intention.qSans;
  const chercheEcran = /\b(ecran|moniteur|monitor|display)\b/.test(qSans);
  const chercheBatterie = /\b(batterie|bateria|batteria|akku|batterij)\b/.test(qSans);
  const raisons = [];
  const signaux = { titre: 0, description: 0, image: 0, prix: 0,
    plateforme: 0, etat: 0, vendeur: 0 };
  const preuves = { principal: 0, accessoires: 0, pieces: 0, jeux: 0,
    voisins: 0, hs: 0, services: 0, consommables: 0, lots: 0,
    echanges: 0, textiles: 0, exclu: 0 };
  preuves[voletRegles] = (preuves[voletRegles] || 0) + 3; // signal règles
  let correctionForte = null;

  /* --- Titre : nature en tête, catégorie, marque, code, gaming --- */
  const batterieTete = /^(batterie|bateria|batteria|battery|akku|batterij)\b/.test(tete)
    || /\b(batterie|bateria|batteria|akku) (de remplacement|pour|compatible|interne|externe)\b/.test(t)
      && !/^(ecran|moniteur|console|telephone|smartphone|pc|ordinateur)\b/.test(tete);
  if (batterieTete && !chercheBatterie) {
    // « Bateria Xiaomi Mi Note 10 » pour « écran gaming » : jamais le
    // produit, jamais recommandé, quel que soit le prix ou la photo.
    preuves.accessoires += 6; preuves.principal -= 6;
    signaux.titre -= 1; correctionForte = 'accessoires';
    raisons.push('titre : batterie/pièce en tête, pas le produit cherché');
  }
  const accessoireEcranTete = /^(support|pied|bras|alimentation|bloc alimentation|cable|adaptateur|fixation|visserie)\b/.test(tete);
  if (chercheEcran && accessoireEcranTete) {
    preuves.accessoires += 5; preuves.principal -= 5;
    signaux.titre -= 1; correctionForte = correctionForte || 'accessoires';
    raisons.push('titre : accessoire d’écran en tête (support/pied/alimentation)');
  }
  const pieceEcran = /^(dalle|ecran de remplacement|dalle de remplacement|pantalla de repuesto)\b/.test(tete)
    || /\b(dalle|ecran|pantalla|display)\b[^,]{0,30}\b(de remplacement|replacement|repuesto|ricambio|ersatz)\b/.test(t);
  if (pieceEcran && intention.cherche === 'principal') {
    preuves.pieces += 6; preuves.principal -= 6; signaux.titre -= 1;
    correctionForte = correctionForte || 'pieces';
    raisons.push('titre : dalle/pièce de remplacement, pas un écran complet');
  }
  if (chercheEcran && !batterieTete && !accessoireEcranTete && !pieceEcran) {
    const marqueEcran = MARQUES_ECRAN.some(m => new RegExp('\\b' + m + '\\b').test(t));
    const hz = Math.max(0, ...[...t.matchAll(/(\d{2,3})\s*hz/g)].map(m => +m[1]));
    const specs = hz > 0 || /\b(2[1247]|3[24])\s*(pouces|"|inch)/.test(t)
      || /\b(qhd|wqhd|1440p|4k|uhd|fhd|1080p|oled|ips|va|dalle)\b/.test(t)
      || /\b[a-z]{1,4}\d{3,4}[a-z0-9]*\b/.test(t);
    const motEcran = /\b(ecran|moniteur|monitor|display|pantalla|schermo|scherm)\b/.test(t);
    const gamingOk = !/(gaming|gamer)/.test(qSans) || hz >= 120 || GAMMES_GAMING_ECRAN.test(t);
    if ((motEcran || marqueEcran) && specs && gamingOk) {
      // « iiyama G-Master GB2770QSU 165Hz » EST un écran gaming, même
      // si un mot du titre a fait croire à un accessoire.
      preuves.principal += 5; preuves.accessoires -= 4; signaux.titre += 1;
      if (voletRegles !== 'principal') correctionForte = 'principal';
      raisons.push('titre : écran de marque avec caractéristiques'
        + (hz ? ' (' + hz + ' Hz)' : '') + ', produit complet');
    } else if (motEcran && !gamingOk) {
      preuves.voisins += 3; preuves.principal -= 3; signaux.titre -= 0.5;
      raisons.push('titre : écran sans signe gaming réel (Hz/gamme)');
    }
  }
  const qTokens = intention.tokens.filter(w => w.length >= 3);
  const tTokens = tokensTitre(t);
  const touches = qTokens.filter(w => tTokens.includes(w)).length;
  if (qTokens.length && touches === qTokens.length) { signaux.titre += 0.6; preuves.principal += 1; }
  else if (qTokens.length && touches === 0 && voletRegles === 'principal') {
    signaux.titre -= 0.6; preuves.voisins += 1.5;
    raisons.push('titre : aucun mot de la recherche');
  }
  if (intention.codes.length && intention.codes.every(c => t.replace(/[^a-z0-9]/g, '').includes(c))) {
    signaux.titre += 0.8; preuves.principal += 1.5;
    raisons.push('titre : code modèle exact présent');
  }

  /* --- Description --- */
  if (desc) {
    if (/\b(ecran seul|dalle seule|pour pieces|sans (ecran|console|produit)|piece detachee|a reparer)\b/.test(desc)
        && intention.cherche === 'principal') {
      preuves.pieces += 3; preuves.principal -= 3; signaux.description -= 0.8;
      raisons.push('description : pièce seule / à réparer');
    } else if (/\b(facture|garantie|boite d origine|accessoires inclus|fonctionne parfaitement|teste)\b/.test(desc)) {
      signaux.description += 0.4; preuves.principal += 0.5;
    }
    if (desc.length >= 120) signaux.description += 0.2;
  }

  /* --- Image : URL/alt + dimensions quand connues --- */
  if (texteImage) {
    if (/(bateria|batteria|battery|batterie|akku|batterij)[-_/ ]/.test(texteImage) && !chercheBatterie) {
      preuves.accessoires += 3; preuves.principal -= 3; signaux.image -= 1;
      raisons.push('image : la photo nomme une batterie');
      if (voletRegles === 'principal') correctionForte = correctionForte || 'accessoires';
    } else if (chercheEcran && /(smartphone|telephone|iphone|galaxy|pixel)[-_/ ]/.test(texteImage)) {
      preuves.voisins += 2.5; preuves.principal -= 2.5; signaux.image -= 0.8;
      raisons.push('image : photo de téléphone pour un écran cherché');
    } else if (chercheEcran && /(ecran|monitor|moniteur|display|gaming)[-_/ ]/.test(texteImage)) {
      signaux.image += 0.6; preuves.principal += 0.8;
    }
  }
  const larg = a?.imageLargeur || a?.dimensionsImage?.largeur || a?.photoLargeur;
  const haut = a?.imageHauteur || a?.dimensionsImage?.hauteur || a?.photoHauteur;
  if (larg > 0 && haut > 0) {
    const ratio = larg / haut;
    if (chercheEcran && ratio < 0.9) {
      signaux.image -= 0.7; preuves.voisins += 1.5;
      raisons.push('image : format portrait, incohérent avec un écran');
    } else if (chercheEcran && ratio > 1.25) { signaux.image += 0.5; preuves.principal += 0.5; }
  }
  if (a?.imageStatut === 'contradiction') { signaux.image -= 1; preuves.voisins += 2; }
  else if (a?.imageStatut === 'coherent') { signaux.image += 0.5; preuves.principal += 0.5; }
  if (!(a?.photo || a?.image)) signaux.image -= 0.3;

  /* --- Prix vs marché (médiane/quartiles du principal candidat) --- */
  const stats = contexte.stats || null;
  let prixRatio = null;
  if (stats?.mediane > 0 && a?.prix > 0) {
    prixRatio = a.prix / stats.mediane;
    if (prixAberrantHaut(a, stats)) {
      signaux.prix -= 1;
      raisons.push(`prix : ${Math.round(a.prix)} € aberrant vs médiane ${Math.round(stats.mediane)} € (plafond ${Math.round(stats.plafond)} €)`);
    } else if (prixRatio < 0.25) {
      signaux.prix -= 0.8; preuves.voisins += 1;
      raisons.push(`prix : ${Math.round(a.prix)} € très sous la médiane ${Math.round(stats.mediane)} €, produit complet douteux`);
    } else if (prixRatio >= 0.45 && prixRatio <= 1.6) {
      signaux.prix += 0.5;
      if (voletRegles === 'principal') preuves.principal += 0.5;
    }
  }
  if (intention.budgetMax && a?.prix > intention.budgetMax
      && voletRegles === 'principal') {
    preuves.voisins += 5; preuves.principal -= 5; signaux.prix -= 1;
    correctionForte = 'voisins'; a.horsBudget = true;
    raisons.push(`prix : au-dessus du budget explicite de ${intention.budgetMax} €`);
  }
  for (const ex of intention.exclusions) {
    if (new RegExp('\\b' + ex + '\\b').test(t) && voletRegles === 'principal') {
      preuves.exclu += 6; preuves.principal -= 6; correctionForte = 'exclu';
      raisons.push('titre : contient l’exclusion demandée « ' + ex + ' »');
    }
  }

  /* --- Plateforme, état, vendeur --- */
  if (a?.type === 'specialise' || a?.type === 'reconditionne') signaux.plateforme += 0.3;
  if (a?.devise === 'KR' || a?.deviseSymbole === 'kr') {
    signaux.plateforme -= 0.5;
    raisons.push('prix en « kr » sans pays connu : devise non convertie');
  }
  if (a?.hs || estHS(a || {}).hs) { preuves.hs += 4; signaux.etat -= 1; }
  else if (/comme neuf|tres bon|excellent/i.test(a?.etat || '')) signaux.etat += 0.4;
  else if (defautGrave(a || {})) { signaux.etat -= 0.8; preuves.principal -= 1; }
  const vend = a?.vendeur && typeof a.vendeur === 'object' ? a.vendeur : null;
  if (vend?.note != null && vend?.nbAvis >= 5 && vend.note >= 4.5) signaux.vendeur += 0.5;
  if (vend?.note != null && vend.note < 3.5 && vend?.nbAvis >= 3) signaux.vendeur -= 0.6;
  if (a?.vendeurConfiance) signaux.vendeur += 0.5;

  /* --- Probabilités + confiance --- */
  const entrees = Object.entries(preuves).sort((x, y) => y[1] - x[1]);
  const maxPreuve = entrees[0][1];
  const exps = entrees.map(([id, v]) => [id, Math.exp(Math.max(-8, v - maxPreuve))]);
  const somme = exps.reduce((n, [, v]) => n + v, 0) || 1;
  const probabilites = {};
  for (const [id, v] of exps) probabilites[id] = Math.round((v / somme) * 1000) / 1000;
  // Le volet règles garde la main sauf correction forte prouvée :
  // la probabilité sert à mesurer le doute, pas à réinventer le tri.
  const volet = correctionForte || voletRegles;
  let confiance = probabilites[volet] ?? 0.5;
  if (!correctionForte && voletRegles === entrees[0][0])
    confiance = Math.max(confiance, 0.72);
  if (correctionForte) confiance = Math.max(confiance, 0.88);
  const marge = (entrees[0][1] - (entrees[1]?.[1] ?? -8));
  // Code modèle inconnu sans mot de catégorie : on ne sait pas ce que
  // c'est (« ZQX-9000 »), même rangé voisins avec assurance par les
  // règles. C'est exactement le cas à envoyer à l'IA serveur.
  const codeInconnu = tTokens.some(w => /[a-z]/.test(w) && /\d/.test(w)
    && w.length >= 4 && !intention.tokens.includes(w)
    && !/^(ps[1-5]|xbox|iphone|ipad|galaxy|pixel|switch)/.test(w));
  const categorieDansTitre = intention.categories.some(c =>
    (SYNONYMES_CATEGORIE[c] || [c]).some(syn => tTokens.includes(syn)))
    || (chercheEcran && MARQUES_ECRAN.some(m => tTokens.includes(m)));
  const douteux = !correctionForte && (confiance < 0.72 || marge < 1
    || (codeInconnu && !categorieDansTitre && intention.plan === 'produit')
    || (volet === 'principal' && prixRatio != null && prixRatio < 0.3)
    || a?.imageStatut === 'contradiction'
    || (tTokens.length <= 2 && volet === 'principal'));
  const veto = vetoSanite(a, q, { stats, intention });
  a.vetoSanite = veto;
  if (veto.raisons.length) raisons.push(...veto.raisons);
  let voletFinal = volet, confianceFinale = confiance, douteuxFinal = douteux;
  if (veto.classement && voletFinal === 'principal') {
    voletFinal = veto.voletForce; confianceFinale = Math.max(confianceFinale, 0.9);
    douteuxFinal = false;
  }
  if (!raisons.length)
    raisons.push(voletFinal === 'principal'
      ? 'titre, prix et signaux cohérents avec la recherche'
      : 'nature/compatibilité : volet ' + voletFinal);
  return { volet: voletFinal, voletRegles, confiance: Math.min(0.98, Math.round(confianceFinale * 100) / 100),
    douteux: douteuxFinal, raisons, signaux, probabilites, prixRatio, veto,
    source: veto.classement ? 'veto-sanite' : correctionForte ? 'scoring-correction' : 'scoring' };
}

/* --- IA serveur : un seul point d'appel, contrat /api/ia --- */
const racineMoteur = () => (typeof window !== 'undefined' ? window : globalThis);
function iaDisponible(tache = 'classement') {
  const r = racineMoteur();
  const serveur = r.SearcheeServeur;
  if (!serveur?.base?.()) return false;
  if (serveur.fonctionCoupee?.('ia')) return false;
  // Chat Searchee-2 = Plus. Classement/analyse : serveur configuré
  // suffit, le serveur applique son quota et rend null si dépassé.
  if (tache === 'question' && !r.SearcheePlus?.estPlus?.()) return false;
  return true;
}
/* Contrat serveur : {ok,resultat:{...}} -> forme client unique.
   Le veto de bon sens reste au-dessus : ceci ne fait que traduire. */
function normaliserReponseIA(tache, brut) {
  if (!brut || brut.ok === false || brut.ia_indisponible) return null;
  const r = brut.resultat && typeof brut.resultat === 'object' ? brut.resultat : brut;
  if (tache === 'classement') {
    const liste = r.resultats || r.classements || [];
    return { resultats: liste.map(x => ({ id: x.id,
      volet: x.volet || x.destination || x.categorie,
      confiance: x.confiance, raison: x.raison })) };
  }
  if (tache === 'question')
    return { texte: r.texte || r.reponse || r.resume || '',
      verdict: r.verdict, raisons: r.raisons || [], risques: r.risques || r.limites || [],
      questions: r.questions || [], sources: r.sources || [],
      recoId: r.recoId, recoTitre: r.recoTitre, confiance: r.confiance };
  if (tache === 'analyse')
    return { verdict: r.verdict, resume: r.resume || r.texte || '',
      raisons: r.raisons || r.points_forts || [],
      risques: r.risques || r.points_vigilance || [],
      questions: r.questions || r.questions_vendeur || [],
      prixCible: r.prixCible ?? r.prix_cible ?? null, score: r.score,
      confiance: r.confiance };
  return r;
}
async function appelIA(tache, charge = {}, options = {}) {
  if (typeof options.appelIA === 'function') {
    try { return await options.appelIA(tache, charge); } catch { return null; }
  }
  if (!iaDisponible(tache)) return null;
  const r = racineMoteur();
  const cle = r.SearcheePlus?.cleExtensionActuelle?.() || undefined;
  try {
    const brut = await r.SearcheeServeur.appel('/api/ia',
      { tache, ...charge, ...(cle ? { cle } : {}) }, options.delai || 12000);
    return normaliserReponseIA(tache, brut);
  } catch { return null; } // quota/hors-ligne : repli local, jamais bloquant
}
const CACHE_IA_CLE = 'searchee-ia-verdicts-v1';
function cacheIALire() {
  try { return JSON.parse(localStorage.getItem(CACHE_IA_CLE) || '{}'); } catch { return {}; }
}
function cacheIAEcrire(cache) {
  try {
    const entrees = Object.entries(cache)
      .sort((x, y) => (y[1].t || 0) - (x[1].t || 0)).slice(0, 300);
    localStorage.setItem(CACHE_IA_CLE, JSON.stringify(Object.fromEntries(entrees)));
  } catch {}
}
const idAnnonceIA = (a) => String(a?.url || (a?.titre + '|' + a?.prix + '|' + a?.plateforme));
const cleVerdictIA = (q, a) => sansAccents(q) + '|' + sansAccents(a?.titre || '')
  + '|' + (a?.prix ?? '') + '|' + sansAccents(a?.plateforme || '');
const VOLETS_IA = new Set(CATEGORIES.map(([id]) => id));
function recalculerApresReclassement(data, q, mode) {
  const prixDe = a => a.prixTotal ?? a.prix ?? 1e9;
  const serieux = a => !a.hs && !a.statutAchat && a.stock !== 'Rupture de stock'
    && !a.prixSuspectVerifie && a.prix != null
    && (data.mefianceSous == null || mode === 'neuf' || a.prix >= data.mefianceSous);
  data.annonces = (data.annonces || []).sort((x, y) =>
    (!serieux(x) - !serieux(y)) || prixDe(x) - prixDe(y));
  data.nbAnnonces = data.annonces.length;
  data.categories = (data.categories || []).filter(c => c.annonces?.length);
  const ordre = CATEGORIES.map(([id]) => id);
  data.categories.sort((x, y) => ordre.indexOf(x.id) - ordre.indexOf(y.id));
  data.categories.forEach(c => { c.nb = c.annonces.length;
    c.annonces.sort((x, y) => prixDe(x) - prixDe(y)); });
  const dispo = data.annonces.filter(serieux);
  data.prixLeMoinsCher = prixReferenceMarche(dispo, mode).moinsCher;
  if (data.selection && typeof data.selection === 'object')
    data.selection = choisirSelection([...dispo].sort((x, y) => prixDe(x) - prixDe(y)),
      [a => a.type !== 'particuliers' && a.livraison,
       a => a.stock === 'En stock', a => a.livraison]);
  if (data.groupes?.length) data.groupes = grouperParModele(data.annonces, q);
  return data;
}
/* Reclassement progressif : appelé en arrière-plan (verifierCategories-
   Profond, déjà différé par l'app) après le premier affichage. Seules
   les annonces douteuses partent, par lots de 12, cache d'abord. */
async function classerAvecIA(data, q, mode = 'occasion', options = {}) {
  const stats = { envoyes: 0, deplaces: 0, depuisCache: 0,
    indisponible: false, examines: 0, vetoes: 0 };
  if (!data || planClassement(q, analyserRequete(q)).type === 'libre') return stats;
  const listes = [{ id: 'principal', annonces: data.annonces || [] },
    ...(data.categories || []).map(c => ({ id: c.id, annonces: c.annonces || [] })),
    { id: 'voisins', annonces: data.autresModeles || [] }];
  const douteuses = [];
  for (const { id, annonces } of listes)
    for (const a of annonces) {
      if (['hs', 'echanges', 'textiles'].includes(id) || a.hs) continue;
      const doute = a.douteux !== undefined ? a.douteux
        : (annonceDouteuse(a, q, id)
          || (id === 'principal' && annonceDouteusePrincipal(a, q)));
      if (doute) douteuses.push({ a, de: id });
    }
  const aExaminer = douteuses.slice(0, options.limite || 24);
  if (!aExaminer.length) return stats;
  const cache = cacheIALire();
  const TTL = 30 * 24 * 3600 * 1000;
  const verdicts = new Map();
  const aEnvoyer = [];
  for (const item of aExaminer) {
    const enCache = cache[cleVerdictIA(q, item.a)];
    if (enCache && Date.now() - (enCache.t || 0) < TTL && VOLETS_IA.has(enCache.volet)) {
      verdicts.set(item.a, enCache); stats.depuisCache++;
    } else aEnvoyer.push(item);
  }
  if (aEnvoyer.length) {
    if (!options.appelIA && !iaDisponible('classement')) {
      stats.indisponible = true;
    } else {
      for (let i = 0; i < aEnvoyer.length; i += 12) {
        const lot = aEnvoyer.slice(i, i + 12);
        const reponse = await appelIA('classement', {
          recherche: q,
          annonces: lot.map(({ a }) => ({ id: idAnnonceIA(a),
            titre: a.titre || '', prix: a.prix ?? null,
            plateforme: a.plateforme || '', description: (a.description || '').slice(0, 400),
            image: a.photo || a.image || null })),
        }, options);
        if (!reponse?.resultats?.length) { stats.indisponible = true; break; }
        stats.envoyes += lot.length;
        const parId = new Map(lot.map(({ a }) => [idAnnonceIA(a), a]));
        for (const r of reponse.resultats) {
          const a = parId.get(String(r.id));
          const volet = r.volet || r.categorie;
          if (!a || !VOLETS_IA.has(volet)) continue;
          const verdict = { volet, confiance: Number(r.confiance) || 0,
            raison: String(r.raison || '').slice(0, 200), t: Date.now() };
          verdicts.set(a, verdict);
          cache[cleVerdictIA(q, a)] = verdict;
        }
        options.surProgres?.(Math.min(i + 12, aEnvoyer.length), aEnvoyer.length, stats);
      }
      cacheIAEcrire(cache);
    }
  }
  // Application : confiance IA >= 0,55 pour déplacer, sinon on ne bouge pas.
  const labels = Object.fromEntries(CATEGORIES);
  labels.accessoires = 'Accessoires';
  for (const { a, de } of aExaminer) {
    const verdict = verdicts.get(a);
    if (!verdict) continue;
    stats.examines++;
    a.classementIA = { volet: verdict.volet, confiance: verdict.confiance,
      raison: verdict.raison || '' };
    // Contrôle de cohérence : l'IA ne peut pas promouvoir un absurde.
    const vetoIA = vetoSanite(a, q, { annonces: data.annonces });
    a.vetoSanite = vetoIA;
    if (verdict.volet === 'principal' && vetoIA.classement) {
      a.vetoIA = vetoIA.raisons; stats.vetoes++;
      if (de === 'principal') { /* déjà là : le veto le sortira au prochain tri */ }
      continue;
    }
    if (verdict.volet === de || verdict.confiance < 0.55) {
      if (verdict.volet === de) { a.douteux = false;
        a.confianceClassement = Math.max(a.confianceClassement || 0, verdict.confiance); }
      continue;
    }
    if (de === 'principal') data.annonces = data.annonces.filter(x => x !== a);
    else if (de === 'voisins') data.autresModeles = (data.autresModeles || []).filter(x => x !== a);
    else { const src = (data.categories || []).find(c => c.id === de);
      if (src) src.annonces = src.annonces.filter(x => x !== a); }
    a.categorie = verdict.volet; a.douteux = false;
    a.confianceClassement = verdict.confiance;
    if (verdict.volet === 'principal') data.annonces.push(a);
    else if (verdict.volet === 'voisins') data.autresModeles = [...(data.autresModeles || []), a];
    else if (verdict.volet !== 'exclu') {
      data.categories = data.categories || [];
      let cible = data.categories.find(c => c.id === verdict.volet);
      if (!cible) { cible = { id: verdict.volet,
        label: labels[verdict.volet] || verdict.volet, annonces: [] };
        data.categories.push(cible); }
      if (!cible.annonces.includes(a)) cible.annonces.push(a);
    }
    stats.deplaces++;
  }
  if (stats.deplaces) recalculerApresReclassement(data, q, mode);
  data.classementIA = stats;
  return stats;
}

window.SearcheeMoteur = { rechercher, rechercherNeuf, MARCHANDS_NEUF, filtrerNeuf, parseGeneriqueNeuf, parseRechercheWeb, marchandsPour, SOURCES, statutDepuisTexte, statutDepuisObjet, LIBELLES_STATUT_ACHAT, analyserRequete, analyserVariantes, appliquerVariante, descriptionProduit, etatElectronique, extraireAttributs, filtresIntelligents, categorieTaille, POINTURES_STANDARD, TAILLES_STANDARD, filtrerPertinence, correspondExact, compatiblePour, identiteRecherche, grouperParModele, categoriser, trierEnCategories, planClassement, scoreRessemblance, analyserRessemblance, profilDesigner, referencesDesigner, requetesPoussee, analyserPhotoPepite, analyserAnnonce, chercherAvisModele, nomModeleExact, parseAvisWeb, lireAnnonce, extraireAnnonceHtml, analyserPhotosAnnonce, verifierImagesPrincipal, verifierCategoriesProfond, rechercheWebIA, resultatsDepuisHtml, pageWebBloquee, verifierDisponibilite, disponibiliteDepuisHtml, stockDepuis, stockDepuisAvailability, annonceDouteuse, annonceDouteusePrincipal, interpreterPreuveWeb, noyauProduit, classerFormeImage, typeAttenduImage, modeleConnu, estHS, estEchangeRecherche, estJeuVideo, reglesApprises, correctionMatch, correctionClassement, expliquerClassement, adminRegleAuto, prixForceAdmin, plateformeDesactiveeAdmin, reseauAdmin, flagAdmin, alerteAdmin, nettoyerPhoto, normaliserPhotos, pastillesEtat, choisirSelection, estEtrangere, rangAffichage, statistiquesPrix, prixAberrantHaut, scoreValeur, topRapportQualitePrix, nettoyerNomVendeur, referencePrixFiable, raisonnerPrix, prixReferenceMarche, synthesePreuves, prixFr, prixEtDeviseDepuisHtml, TAUX_APPROX, offreNeuve, defautGrave, nettoyerTitreAnnonce, pieceSeule, annoterTropCher, normaliserRequete, scorerAnnonce, vetoSanite, cleVendeur, iaDisponible, appelIA, classerAvecIA, recalculerApresReclassement };
