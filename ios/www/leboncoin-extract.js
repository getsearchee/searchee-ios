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
