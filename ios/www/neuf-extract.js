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
