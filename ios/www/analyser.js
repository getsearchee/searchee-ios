'use strict';
/* Analyser : bonne affaire ou pas, par rapport au prix habituel en
   occasion. Reçoit aussi le partage depuis n'importe quelle appli/site
   (Vinted, Leboncoin, eBay, Marketplace, navigateur, marchands) :
   extraction titre/prix robuste, analyse automatique, repli saisie prix. */
(function () {
  const $ = (s) => document.querySelector(s);
  let modeNeuf = document.documentElement.dataset.mode === 'neuf';
  const btnMode = $('#btn-mode-neuf');
  const appliquerMode = () => {
    document.documentElement.dataset.mode = modeNeuf ? 'neuf' : 'occasion';
    try { localStorage.setItem('searchee-mode', modeNeuf ? 'neuf' : 'occasion'); } catch {}
    if (btnMode) { btnMode.textContent = modeNeuf ? 'Recherche occasion' : 'Recherche neuf';
      btnMode.setAttribute('aria-pressed', String(modeNeuf)); }
  };
  btnMode?.addEventListener('click', () => { modeNeuf = !modeNeuf; appliquerMode(); });
  appliquerMode();
  const form = $('#form-analyser');
  if (!form) return;
  const SITES_CONNUS = /^(vinted|leboncoin|ebay|facebook marketplace|marketplace|amazon|fnac|darty|cultura|back market|refurbed|selency|vestiaire collective|rakuten|cdiscount|boulanger|leroy merlin|decathlon|ikea|action|aliexpress|temu|shein|zalando|asos|zara|h&m)\b/i;
  function prixDepuisTexte(texte) {
    if (!texte) return null;
    const t = String(texte).replace(/ /g, ' ');
    const motifs = [
      /(?:prix|price|total|à vendre|vendu?|now|maintenant)\s*:?\s*(\d{1,3}(?:[ .]\d{3})*(?:[,.]\d{1,2})?|\d+(?:[,.]\d{1,2})?)\s*(?:€|eur\b)/i,
      /(\d{1,3}(?:[ .]\d{3})*(?:[,.]\d{1,2})?|\d+(?:[,.]\d{1,2})?)\s*(?:€|eur\b)/i,
      /(?:€|eur)\s*(\d{1,3}(?:[ .]\d{3})*(?:[,.]\d{1,2})?|\d+(?:[,.]\d{1,2})?)/i,
    ];
    for (const re of motifs) {
      const m = t.match(re);
      if (m) {
        const n = parseFloat(m[1].replace(/[ .](?=\d{3}\b)/g, '').replace(/\s/g, '').replace(',', '.'));
        if (n > 0 && n < 1000000) return Math.round(n * 100) / 100;
      }
    }
    return null;
  }
  function depuisLien(lien) {
    try {
      const u = new URL(lien);
      const parties = u.pathname.split('/').filter(Boolean)
        .map(s => decodeURIComponent(s).replace(/[-_]+/g, ' ')
          .replace(/\b\d{5,}\b/g, '').replace(/\.(html?|php)$/i, '').trim())
        .filter(s => s.length >= 3 && !/^(items|item|ad|annonce|annonces|p|dp|product|produit|marketplace|commerce|listing|fr|en)$/i.test(s));
      parties.sort((a, b) => b.length - a.length);
      return (parties[0] || '').slice(0, 80);
    } catch { return ''; }
  }
  function nettoyerTitre(brut, lien) {
    let t = String(brut || '')
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/\d+(?:[,.]\d{1,2})?\s*(?:€|eur\b)/gi, ' ')
      .replace(/\s*[|·—–-]\s*(vinted|leboncoin|ebay|facebook marketplace|amazon|fnac|darty|back market|refurbed|selency|rakuten|cdiscount).*$/i, '')
      .replace(/^(regarde|voir|découvre|decouvre|check|je vends|à vendre|a vendre)\s+(cette annonce|cet article|ce produit|ça|ca)\s*:?\s*/i, '')
      .replace(/\s+/g, ' ').replace(/[\s\-–—|:·]+$/, '').trim();
    if (SITES_CONNUS.test(t) && t.split(' ').length <= 3) t = '';
    if (t.length < 3 && lien) t = depuisLien(lien);
    return t.slice(0, 80);
  }
  function extrairePartage(texte, sujet, lienParam) {
    const tout = [sujet, texte].filter(Boolean).join('\n');
    const lien = lienParam || (tout.match(/https?:\/\/[^\s<>"']+/) || [])[0]?.replace(/[).,]+$/, '') || '';
    const prix = prixDepuisTexte(tout);
    const lignes = tout.split(/\n| {2,}/).map(s => s.trim()).filter(Boolean)
      .filter(s => !/^https?:\/\//i.test(s));
    let titre = sujet && sujet.trim() ? nettoyerTitre(sujet, '') : '';
    if (!titre || titre.length < 4) {
      const candidates = lignes.map(l => nettoyerTitre(l, ''))
        .filter(l => l.length >= 4 && !SITES_CONNUS.test(l));
      candidates.sort((a, b) => b.length - a.length);
      titre = candidates[0] || nettoyerTitre('', lien);
    }
    return { lien, titre, prix };
  }
  async function depuisPage(lien) {
    if (!lien || !window.SearcheeFetchPartage) return {};
    try {
      const html = await Promise.race([
        window.SearcheeFetchPartage(lien),
        new Promise((_, rej) => setTimeout(rej, 7000)),
      ]);
      const meta = (prop) => {
        const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i'))
          || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i'));
        return m ? m[1] : '';
      };
      const titre = nettoyerTitre(meta('og:title') || meta('twitter:title')
        || (html.match(/<title[^>]*>([^<]+)<\/title>/i) || [])[1] || '', lien);
      let prix = prixDepuisTexte(meta('product:price:amount') + ' €')
        || prixDepuisTexte(meta('og:price:amount') + ' €');
      if (!prix) {
        const ld = html.match(/"price"\s*:\s*"?([\d]+(?:[.,]\d{1,2})?)"?/);
        if (ld) prix = parseFloat(ld[1].replace(',', '.')) || null;
      }
      if (!prix) prix = prixDepuisTexte(html.slice(0, 200000).replace(/<[^>]+>/g, ' '));
      return { titre, prix };
    } catch { return {}; }
  }
  async function analyser(lien, quoi, prix) {
    const msg = $('#analyser-etat'), btn = $('#btn-analyser');
    btn.disabled = true;
    msg.textContent = 'Comparaison avec les annonces actuelles en cours…';
    let r = null;
    try { r = modeNeuf ? await window.SearcheeMoteur.rechercherNeuf(quoi, {}) : await window.SearcheeMoteur.rechercher(quoi, { patient: true }); } catch {}
    btn.disabled = false; msg.textContent = '';
    const habituel = r?.prixHabituel || null;
    const verdict = $('#analyser-verdict'), detail = $('#analyser-detail');
    const fmt = (n) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: n % 1 ? 2 : 0 }) + ' €';
    if (!habituel) {
      verdict.textContent = modeNeuf ? 'Offres neuves insuffisantes pour évaluer.' : 'Annonces insuffisantes pour évaluer.';
      verdict.className = 'verdict';
      detail.textContent = `${quoi} à ${fmt(prix)}. Réessayez avec le nom exact du produit.`;
    } else {
      const ecart = Math.round(((habituel - prix) / habituel) * 100);
      if (r.mefianceSous && prix < r.mefianceSous) {
        verdict.textContent = 'Prix très bas : méfiance.';
        verdict.className = 'verdict verdict-mefiance';
      } else if (ecart >= 15) {
        verdict.textContent = 'Bonne affaire.'; verdict.className = 'verdict verdict-bonne';
      } else if (ecart >= -10) {
        verdict.textContent = 'Prix normal.'; verdict.className = 'verdict';
      } else {
        verdict.textContent = 'Pas une bonne affaire.'; verdict.className = 'verdict verdict-mauvaise';
      }
      detail.textContent = `${quoi} à ${fmt(prix)}, prix habituel ${modeNeuf ? 'en neuf' : 'en occasion'} : ${fmt(habituel)}` +
        (ecart > 0 ? ` (${ecart} % en dessous).` : ecart < 0 ? ` (${-ecart} % au-dessus).` : '.') +
        (r.mefianceSous ? ` Méfiance sous ${fmt(r.mefianceSous)}.` : '') +
        (lien ? `\nAnnonce : ${lien}` : '');
    }
    $('#analyser-resultat').hidden = false;
    $('#analyser-resultat').scrollIntoView({ behavior: 'smooth' });
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const lien = $('#analyser-lien').value.trim();
    let quoi = $('#analyser-quoi').value.trim();
    if (!quoi && lien) quoi = depuisLien(lien);
    const prix = Number($('#analyser-prix').value) || null;
    const msg = $('#analyser-etat');
    if (!quoi) { msg.textContent = 'Saisissez le produit, ou collez un lien lisible.'; $('#analyser-quoi').focus(); return; }
    if (!prix) { msg.textContent = 'Indiquez le prix de l’annonce : l’analyse démarrera immédiatement.'; $('#analyser-prix').focus(); return; }
    $('#analyser-quoi').value = quoi;
    await analyser(lien, quoi, prix);
  });
  (async () => {
    const params = new URLSearchParams(location.search);
    const texte = params.get('partage') || '', sujet = params.get('sujet') || '', lienParam = params.get('lien') || '';
    if (!texte && !sujet && !lienParam) return;
    let { lien, titre, prix } = extrairePartage(texte, sujet, lienParam);
    $('#analyser-lien').value = lien;
    $('#analyser-quoi').value = titre;
    if (prix) $('#analyser-prix').value = prix;
    if ((!titre || !prix) && lien) {
      $('#analyser-etat').textContent = 'Lecture de l’annonce partagée en cours…';
      const page = await depuisPage(lien);
      if (!titre && page.titre) { titre = page.titre; $('#analyser-quoi').value = titre; }
      if (!prix && page.prix) { prix = page.prix; $('#analyser-prix').value = prix; }
      $('#analyser-etat').textContent = '';
    }
    if (titre && prix) await analyser(lien, titre, prix);
    else if (!prix) {
      $('#analyser-etat').textContent = 'Le prix n’a pas été trouvé dans le contenu partagé : saisissez-le, l’analyse démarrera immédiatement.';
      $('#analyser-prix').focus();
    } else {
      $('#analyser-etat').textContent = 'Saisissez le nom du produit : l’analyse démarrera immédiatement.';
      $('#analyser-quoi').focus();
    }
  })();
  window.SearcheeAnalyser = { extrairePartage, prixDepuisTexte, nettoyerTitre, depuisLien };
})();
