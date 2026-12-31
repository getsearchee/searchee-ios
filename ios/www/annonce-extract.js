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
