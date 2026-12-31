/* Searchee 4.1.1 — 50 outils dev supplémentaires, panneau admin
   uniquement (clé requise). Tout est réversible : « Tout réparer »
   retire chaque effet, et rien ne s'applique à un utilisateur normal
   (les effets persistés ne se réappliquent qu'admin débloqué). */
(() => {
  'use strict';
  const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const adminDebloque = () => window.SearcheePlus?.adminActif?.() === true && sessionStorage.getItem('searchee-admin-debloque') === '1'; // 4.8.9 strict

  /* Logique pure testable sans DOM. */
  function faussesAnnonces(n) {
    const objets = ['PS5 Slim', 'iPhone 13', 'Vélo électrique', 'Canapé cuir',
      'Table chêne massif', 'Casque audio', 'Montre vintage', 'Lampadaire laiton'];
    const plats = ['Leboncoin', 'Vinted', 'eBay', 'Back Market'];
    return Array.from({ length: n }, (_, i) => ({
      titre: objets[i % objets.length] + ' — annonce test n°' + (i + 1),
      prix: [0, 1, 9, 49, 99, 249, 999, 999999][i % 8],
      plateforme: plats[i % plats.length],
      url: 'https://exemple.invalid/test-' + (i + 1), photo: '' }));
  }
  function taillesDonnees(entrees) {
    return entrees.map(([k, v]) => ({ cle: k, octets: new Blob([String(v)]).size }))
      .sort((a, b) => b.octets - a.octets);
  }
  function moyenne(nombres) {
    return nombres.length
      ? Math.round(nombres.reduce((s, n) => s + n, 0) / nombres.length) : null;
  }
  const api = { faussesAnnonces, taillesDonnees, moyenne };
  if (typeof window !== 'undefined') window.SearcheeDev50 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;

  const etat50 = () => lire('searchee-dev50-etat', {});
  const poserEtat = (patch) => ecrire('searchee-dev50-etat', { ...etat50(), ...patch });
  const CLASSES = ['dev50-nb', 'dev50-flou', 'dev50-inverse', 'dev50-arc',
    'dev50-texte-geant', 'dev50-texte-petit', 'dev50-boutons-geants',
    'dev50-boutons-minuscules', 'dev50-anim-lente', 'dev50-anim-rapide',
    'dev50-anim-zero', 'dev50-zones', 'dev50-grille'];
  function appliquerEffets() {
    if (!adminDebloque()) return;
    const e = etat50();
    for (const c of CLASSES) document.body.classList.toggle(c, !!e[c]);
    badgeCompteurs();
  }
  function toutReparer() {
    for (const c of CLASSES) document.body.classList.remove(c);
    document.querySelectorAll('.dev50-overlay,.dev50-badge,.dev50-secret')
      .forEach((el) => el.remove());
    ecrire('searchee-dev50-etat', {});
  }
  function overlay(titre, html) {
    document.querySelector('.dev50-overlay')?.remove();
    const o = document.createElement('div');
    o.className = 'dev50-overlay';
    o.innerHTML = `<div class="dev50-boite" role="dialog" aria-label="${esc(titre)}">
      <button type="button" class="dev50-fermer" aria-label="Fermer">✕</button>
      <h3>${esc(titre)}</h3><div class="dev50-contenu">${html}</div></div>`;
    o.querySelector('.dev50-fermer').addEventListener('click', () => o.remove());
    o.addEventListener('click', (e) => { if (e.target === o) o.remove(); });
    document.body.appendChild(o);
    return o;
  }
  const carteTest = (a, classe = '') => `<article class="dev50-carte ${classe}">
    ${a.photo ? `<img src="${esc(a.photo)}" alt="">` : '<div class="dev50-sans-photo">S</div>'}
    <strong>${a.prix != null ? esc(a.prix) + ' €' : 'Prix ?'}</strong>
    <p>${esc(a.titre)}</p><small>${esc(a.plateforme || '')} · annonce de test, pas une vraie annonce</small></article>`;

  /* Compteurs (15, 16, 17) et erreurs (20, 21) : capture locale. */
  let clics = 0;
  document.addEventListener('click', () => {
    if (!adminDebloque()) return;
    clics++; badgeCompteurs();
  }, true);
  let debutRecherche = 0;
  document.addEventListener('submit', (e) => {
    if (!adminDebloque() || e.target.id !== 'form-recherche') return;
    debutRecherche = performance.now();
    const stats = lire('searchee-dev50-recherches', { nombre: 0, temps: [] });
    stats.nombre++; ecrire('searchee-dev50-recherches', stats);
    const cible = document.querySelector('#resultats,main,body');
    const obs = new MutationObserver(() => {
      if (performance.now() - debutRecherche < 400) return;
      const s = lire('searchee-dev50-recherches', { nombre: 0, temps: [] });
      s.temps = [...s.temps, Math.round(performance.now() - debutRecherche)].slice(-30);
      ecrire('searchee-dev50-recherches', s); obs.disconnect(); badgeCompteurs();
    });
    if (cible) obs.observe(cible, { childList: true, subtree: true });
    setTimeout(() => obs.disconnect(), 60000);
  }, true);
  window.addEventListener('error', (e) => {
    const erreurs = lire('searchee-dev50-erreurs', []);
    erreurs.push({ date: new Date().toISOString(),
      message: String(e.message || 'Erreur inconnue').slice(0, 300) });
    ecrire('searchee-dev50-erreurs', erreurs.slice(-50));
  });
  function badgeCompteurs() {
    const e = etat50();
    let b = document.querySelector('.dev50-badge');
    if (!adminDebloque() || (!e.compteurClics && !e.coordonnees)) { b?.remove(); return; }
    if (!b) { b = document.createElement('div'); b.className = 'dev50-badge'; document.body.appendChild(b); }
    const rech = lire('searchee-dev50-recherches', { nombre: 0, temps: [] });
    b.textContent = [e.compteurClics ? `Clics : ${clics} · Recherches : ${rech.nombre}` : '',
      e.coordonnees && e.dernieresCoord ? `Doigt : ${e.dernieresCoord}` : '']
      .filter(Boolean).join(' · ');
  }
  document.addEventListener('pointermove', (e) => {
    if (!adminDebloque() || !etat50().coordonnees) return;
    poserEtat({ dernieresCoord: Math.round(e.clientX) + '×' + Math.round(e.clientY) });
    badgeCompteurs();
  }, { passive: true });

  function confettis() {
    const zone = document.createElement('div');
    zone.className = 'dev50-confettis'; zone.setAttribute('aria-hidden', 'true');
    const couleurs = ['#e85d2a', '#8b5cf6', '#2f9e6e', '#d4a017', '#3b82f6'];
    for (let i = 0; i < 90; i++) {
      const p = document.createElement('i');
      p.className = 'dev50-confetti';
      p.style.left = Math.random() * 100 + 'vw';
      p.style.background = couleurs[i % couleurs.length];
      p.style.animationDelay = (Math.random() * 0.5) + 's';
      p.style.transform = `rotate(${Math.random() * 360}deg)`;
      zone.appendChild(p);
    }
    document.body.appendChild(zone);
    setTimeout(() => zone.remove(), 3200);
  }
  function sonCaisse() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [880, 1318].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = f; o.type = 'sine';
        g.gain.setValueAtTime(0.18, ctx.currentTime + i * 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.35);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + i * 0.14); o.stop(ctx.currentTime + i * 0.14 + 0.4);
      });
    } catch { /* audio indisponible */ }
  }
  function telecharger(nom, texte, type = 'application/json') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texte], { type }));
    a.download = nom; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const extras = () => lire('searchee-extras', {});
  const poserExtras = (patch) => ecrire('searchee-extras', { ...extras(), ...patch });

  const OUTILS = [
    ['Annonces de test', [
      ['Annonce test géante', () => overlay('Annonce test géante',
        carteTest({ titre: 'PS5 Slim édition test géante', prix: 349, plateforme: 'Test' }, 'dev50-carte-geante'))],
      ['100 fausses annonces', () => overlay('100 fausses annonces',
        '<div class="dev50-grille-cartes">' + faussesAnnonces(100).map((a) => carteTest(a)).join('') + '</div>')],
      ['Prix 0 / 1 / 999999 €', () => overlay('Prix extrêmes',
        [0, 1, 999999].map((prix) => carteTest({ titre: 'Annonce test prix ' + prix, prix, plateforme: 'Test' })).join(''))],
      ['Titre ultra long', () => overlay('Titre ultra long',
        carteTest({ titre: 'Titre de test '.repeat(40), prix: 99, plateforme: 'Test' }))],
      ['Titre mots inconnus', () => {
        const a = { titre: 'Zqxwv kjhgfd plmokn bvcxz', prix: 42, plateforme: 'Test', url: 'https://x/z' };
        const cat = window.SearcheeMoteur?.categoriser?.(a, 'PS5') || 'moteur indisponible';
        overlay('Titre mots inconnus', carteTest(a) + `<p>Classement moteur : <strong>${esc(cat)}</strong></p>`); }],
      ['Photo cassée volontaire', () => overlay('Photo cassée volontaire',
        '<img class="dev50-photo-test" src="https://exemple.invalid/photo-absente.jpg" alt="Photo de test volontairement cassée"><p>Si un repli propre s’affiche au lieu d’une icône cassée, le résultat est correct.</p>')],
      ['Photo énorme', () => overlay('Photo énorme',
        '<img class="dev50-photo-enorme" src="icons/icon-512.png" alt="Logo Searchee en très grand"><p>Image affichée en très grand, faites défiler pour vérifier.</p>')],
    ]],
    ['Photos et couleurs', [
      ['Photos noir et blanc (oui/non)', () => bascule('dev50-nb')],
      ['Flouter les photos (oui/non)', () => bascule('dev50-flou')],
      ['Inverser les couleurs (oui/non)', () => bascule('dev50-inverse')],
      ['Mode arc-en-ciel (oui/non)', () => bascule('dev50-arc')],
      ['Confettis bonne affaire', () => { confettis(); sonCaisse(); }],
      ['Son de caisse', () => sonCaisse()],
      ['Vibration résultat', () => { navigator.vibrate?.([80, 40, 160]); }],
    ]],
    ['Compteurs et mesures', [
      ['Compteur de clics (oui/non)', () => { poserEtat({ compteurClics: !etat50().compteurClics }); badgeCompteurs(); }],
      ['Compteur de recherches', () => {
        const s = lire('searchee-dev50-recherches', { nombre: 0, temps: [] });
        overlay('Recherches', `<p>Recherches lancées (admin débloqué) : <strong>${s.nombre}</strong></p>`); }],
      ['Temps moyen de recherche', () => {
        const s = lire('searchee-dev50-recherches', { nombre: 0, temps: [] });
        const m = moyenne(s.temps);
        overlay('Temps de recherche', `<p>${m == null ? 'Pas encore de mesure : lancez une recherche, administration débloquée.'
          : `Moyenne approximative (envoi → premiers résultats affichés) : <strong>${(m / 1000).toFixed(1)} s</strong> sur ${s.temps.length} recherche(s).`}</p>`); }],
      ['Plateforme rapide / lente', () => {
        const sante = lire('searchee-admin-sante', {});
        const lignes = Object.entries(sante).filter(([, v]) => v.latenceMs != null)
          .sort((a, b) => a[1].latenceMs - b[1].latenceMs)
          .map(([p, v]) => `<li>${esc(p)} : ${v.latenceMs} ms · ${esc(v.etat || '')}</li>`).join('');
        overlay('Plateformes rapide / lente', lignes ? `<ol>${lignes}</ol>`
          : '<p>Pas encore de mesure : lancez d’abord une recherche.</p>'); }],
      ['Graphique des prix affichés', () => {
        const annonces = window.SearcheeAnnoncesVisibles?.() || faussesAnnonces(12);
        const prix = annonces.map((a) => Number(a.prix)).filter((p) => p > 0 && p < 100000).slice(0, 24);
        const max = Math.max(...prix, 1);
        overlay('Graphique des prix', prix.length
          ? '<div class="dev50-graphique">' + prix.map((p) =>
            `<i title="${p} €"><b>${p}€</b></i>`).join('') + '</div>'
            + '<p>Barres proportionnelles au prix le plus haut affiché.</p>'
          : '<p>Aucun prix affiché : lancez d’abord une recherche.</p>');
        document.querySelectorAll('.dev50-graphique i').forEach((el, i) => {
          el.style.height = Math.max(4, Math.round(prix[i] / max * 160)) + 'px'; }); }],
      ['Historique des erreurs', () => {
        const e = lire('searchee-dev50-erreurs', []);
        overlay('Historique des erreurs', e.length
          ? '<ul>' + e.slice().reverse().map((x) =>
            `<li>${esc(x.date.slice(0, 19).replace('T', ' '))} — ${esc(x.message)}</li>`).join('') + '</ul>'
          : '<p>Aucune erreur capturée depuis l’activation (capture locale, à partir de maintenant).</p>'); }],
      ['Dernière erreur en grand', () => {
        const e = lire('searchee-dev50-erreurs', []);
        overlay('Dernière erreur', `<p class="dev50-erreur-geante">${esc(e[e.length - 1]?.message || 'Aucune erreur capturée.')}</p>`); }],
      ['FPS / fluidité', () => {
        let images = 0; const debut = performance.now();
        const boucle = () => { images++;
          if (performance.now() - debut < 2000) requestAnimationFrame(boucle);
          else overlay('Fluidité', `<p><strong>${Math.round(images / 2)} images/seconde</strong> mesurées sur 2 s sur cette page.</p>`); };
        requestAnimationFrame(boucle); }],
      ['Mémoire utilisée', () => {
        const mem = performance.memory;
        const local = taillesDonnees(Object.entries(localStorage))
          .reduce((s, x) => s + x.octets, 0);
        overlay('Mémoire', `<p>${mem
          ? `Mémoire JS : <strong>${Math.round(mem.usedJSHeapSize / 1048576)} Mo</strong> utilisés / ${Math.round(mem.jsHeapSizeLimit / 1048576)} Mo max.`
          : 'Mémoire JS non exposée par ce navigateur (aucun chiffre inventé).'}</p>
          <p>Données locales Searchee : <strong>${Math.round(local / 1024)} Ko</strong>.</p>`); }],
      ['Taille de chaque donnée', () => {
        const lignes = taillesDonnees(Object.entries(localStorage))
          .map((x) => `<li>${esc(x.cle)} : ${x.octets} octets</li>`).join('');
        overlay('Taille de chaque donnée', `<ul>${lignes || '<li>Rien.</li>'}</ul>`); }],
    ]],
    ['Tout casser / réparer / réinitialisations', [
      ['Tout casser (test erreurs)', () => {
        poserEtat({ 'dev50-inverse': true, 'dev50-flou': true, 'dev50-arc': true,
          'dev50-texte-geant': true, 'dev50-zones': true });
        appliquerEffets(); confettis(); }],
      ['Tout réparer', () => toutReparer()],
      ['Réinitialiser l’accueil uniquement', () => {
        for (const k of Object.keys(localStorage))
          if (/recentes|recent|accueil|centres-interet/.test(k)) localStorage.removeItem(k);
        overlay('Réinitialisation de l’accueil', '<p>Recherches récentes et centres d’intérêt effacés. Le reste est intact. Rechargez la page.</p>'); }],
      ['Réinitialiser les thèmes uniquement', () => { const x = extras(); delete x.fond; delete x.theme;
        delete x.accent; delete x.fondPerso; ecrire('searchee-extras', x);
        overlay('Réinitialisation des thèmes', '<p>Thème et couleurs remis d’origine. Rechargez la page.</p>'); }],
      ['Réinitialiser les logos uniquement', () => { const x = extras(); delete x.logoRemix;
        delete x.logoCouleur; delete x.logoStyle; ecrire('searchee-extras', x);
        overlay('Réinitialisation des logos', '<p>Logo remis d’origine (S orange). Rechargez la page.</p>'); }],
    ]],
    ['Logos, thèmes, langues', [
      ['100 logos en grille géante', () => {
        const chemin = window.SearcheeExtras?.cheminLogo;
        overlay('100 logos', '<div class="dev50-grille-logos">' + Array.from({ length: 100 },
          (_, i) => `<figure><img src="${esc(chemin ? chemin(i + 1) : '')}" alt="Logo ${i + 1}">
            <figcaption>${i + 1}</figcaption></figure>`).join('') + '</div>'); }],
      ['Logo aléatoire à l’ouverture (oui/non)', () => {
        const actif = !etat50().logoAleatoire;
        poserEtat({ logoAleatoire: actif });
        overlay('Logo aléatoire', `<p>${actif
          ? 'Activé : à chaque ouverture, admin débloqué, un logo de l’application au hasard sera appliqué.'
          : 'Désactivé.'}</p>`); }],
      ['Thème aléatoire', () => {
        const themes = Object.keys(window.SearcheeExtras?.THEMES || {});
        if (!themes.length) return;
        const choix = themes[Math.floor(Math.random() * themes.length)];
        poserExtras({ fond: choix });
        overlay('Thème aléatoire', `<p>Thème « ${esc(window.SearcheeExtras.THEMES[choix].nom)} » appliqué. Rechargez la page pour le voir partout.</p>`); }],
      ['Langue aléatoire', () => {
        const langues = Object.keys(window.SearcheeI18n?.DICTIONNAIRES || { fr: 1, en: 1 });
        const choix = langues[Math.floor(Math.random() * langues.length)];
        const r = lire('searchee-reglages', {}); r.langue = choix;
        ecrire('searchee-reglages', r);
        overlay('Langue aléatoire', `<p>Langue « ${esc(choix)} » choisie. Rechargez la page.</p>`); }],
      ['Traduire l’interface (test EN)', () => {
        const r = lire('searchee-reglages', {});
        r.langue = r.langue === 'en' ? 'fr' : 'en';
        ecrire('searchee-reglages', r);
        overlay('Test traduction', `<p>Interface en « ${esc(r.langue)} » après rechargement. Cliquez à nouveau pour revenir en français.</p>`); }],
    ]],
    ['Texte, boutons, animations, repères', [
      ['Texte très gros (oui/non)', () => bascule('dev50-texte-geant')],
      ['Texte très petit (oui/non)', () => bascule('dev50-texte-petit')],
      ['Boutons géants (oui/non)', () => bascule('dev50-boutons-geants')],
      ['Boutons minuscules (oui/non)', () => bascule('dev50-boutons-minuscules')],
      ['Animations ralenti extrême (oui/non)', () => bascule('dev50-anim-lente')],
      ['Animations ultra rapides (oui/non)', () => bascule('dev50-anim-rapide')],
      ['Zéro animation (oui/non)', () => bascule('dev50-anim-zero')],
      ['Zones tactiles en couleur (oui/non)', () => bascule('dev50-zones')],
      ['Grille pixels (oui/non)', () => bascule('dev50-grille')],
      ['Coordonnées du doigt (oui/non)', () => {
        poserEtat({ coordonnees: !etat50().coordonnees }); badgeCompteurs(); }],
    ]],
    ['Export, QR, clés de test, raccourcis', [
      ['Exporter tout en un fichier', () => {
        const donnees = {};
        for (const [k, v] of Object.entries(localStorage))
          if (k.startsWith('searchee') && k !== 'searchee-admin-cles'
              && k !== 'searchee-admin-sauvegardes') donnees[k] = v;
        telecharger('searchee-tout.json', JSON.stringify(
          { exporte: new Date().toISOString(), donnees }, null, 2));
        overlay('Exportation complète', '<p>Fichier téléchargé (historique des clés et sauvegardes exclus, par sécurité).</p>'); }],
      ['Importer un QR (photo)', () => {
        const o = overlay('Importer un QR',
          `<p>Choisissez une photo de QR code. Décodage par le navigateur quand il le permet, sinon collez le texte du QR.</p>
           <input type="file" accept="image/*" data-dev50-qr-fichier>
           <textarea rows="3" data-dev50-qr-texte placeholder="…ou collez ici le texte du QR"></textarea>
           <button type="button" class="btn-secondaire" data-dev50-qr-lire>Lire le texte collé</button>
           <p data-dev50-qr-retour role="status"></p>`);
        const retour = o.querySelector('[data-dev50-qr-retour]');
        o.querySelector('[data-dev50-qr-lire]').addEventListener('click', () => {
          retour.textContent = 'Texte lu : '
            + o.querySelector('[data-dev50-qr-texte]').value.slice(0, 200); });
        o.querySelector('[data-dev50-qr-fichier]').addEventListener('change', async (e) => {
          const fichier = e.target.files[0]; if (!fichier) return;
          if (!('BarcodeDetector' in window)) {
            retour.textContent = 'Ce navigateur ne décode pas les QR en photo : collez le texte du QR ci-dessus.';
            return; }
          try {
            const bitmap = await createImageBitmap(fichier);
            const codes = await new BarcodeDetector({ formats: ['qr_code'] }).detect(bitmap);
            retour.textContent = codes.length ? 'QR lu : ' + codes[0].rawValue.slice(0, 200)
              : 'Aucun QR trouvé dans cette photo.';
          } catch { retour.textContent = 'Lecture impossible sur cette photo.'; }
        }); }],
      ['QR diagnostic', () => {
        const diag = 'Searchee ' + (window.SearcheePlus?.VERSION || '') + ' · ' + location.pathname + ' · '
          + (window.SearcheePlus?.etat?.().statut || '?') + ' · '
          + new Date().toISOString().slice(0, 16);
        overlay('QR diagnostic',
          `<p>Ce QR contient un résumé sans secret. Il est généré par un service en ligne, comme les autres QR de Searchee.</p>
           <p class="aide">QR retiré : une clé ne doit jamais passer par un site tiers. Copiez la clé ou envoyez-la directement.</p>
           <p>${esc(diag)}</p>`); }],
      ['Clé test qui expire dans 10 s', () => {
        const cle = window.SearcheePlus?.genererClePersonnalisable?.(
          { statut: 'plus', finPrecise: Date.now() + 10000, appareils: 1,
            prenom: 'Test', adminGeneree: true, cooldownH: 0 });
        overlay('Clé test 10 secondes', cle
          ? `<p>Elle expire dans 10 secondes, pour tester le refus « abonnement terminé ».</p>
             <textarea rows="3" readonly>${esc(cle)}</textarea>`
          : '<p>Générateur indisponible ici.</p>'); }],
      ['Clé test déjà bannie', () => {
        const cle = window.SearcheePlus?.genererClePersonnalisable?.(
          { statut: 'plus', dureeJours: 30, appareils: 1, prenom: 'Test banni',
            adminGeneree: true, cooldownH: 0 });
        if (cle) window.SearcheePlus.bannirCle(cle, 'Clé de test bannie volontairement (dev).');
        overlay('Clé test déjà bannie', cle
          ? `<p>Cette clé est bannie dès maintenant : l’entrer doit afficher le refus et bloquer. Débanissez-la dans le registre des clés après le test.</p>
             <textarea rows="3" readonly>${esc(cle)}</textarea>`
          : '<p>Générateur indisponible ici.</p>'); }],
      ['Bouton secret mode ItZzz (raccourcis)', () => {
        document.querySelector('.dev50-secret')?.remove();
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'dev50-secret'; b.textContent = 'S · ItZzz';
        b.addEventListener('click', () => {
          const panneau = overlay('Raccourcis mode ItZzz',
            `<ul><li><strong>Ctrl+Maj+A</strong> : panneau admin</li>
             <li>Modifier visuel : panneau admin, section classement</li>
             <li>Confettis + son de caisse : bouton ci-dessous</li></ul>
             <button type="button" class="btn-secondaire" data-dev50-secret-confettis>Confettis</button>
             <button type="button" class="btn-secondaire" data-dev50-secret-reparer>Tout réparer</button>`);
          panneau.querySelector('[data-dev50-secret-confettis]')
            ?.addEventListener('click', () => { confettis(); sonCaisse(); });
          panneau.querySelector('[data-dev50-secret-reparer]')
            ?.addEventListener('click', () => {
              document.querySelector('.dev50-secret')?.remove();
              poserEtat({}); appliquerEffets();
              overlay('Tout réparer', '<p>Effets dev retirés, bouton secret enlevé.</p>');
            });
        });
        document.body.appendChild(b);
        overlay('Bouton secret', '<p>Bouton « S · ItZzz » posé en bas à droite, admin débloqué seulement. « Tout réparer » le retire.</p>'); }],
    ]],
  ];
  function bascule(classe) {
    poserEtat({ [classe]: !etat50()[classe] });
    appliquerEffets();
  }

  function htmlSection() {
    return `<div class="admin25" data-dev50>
      <p class="aide"><strong>Outils dev supplémentaires (50)</strong> — tests et effets, admin seulement, tout est réversible avec « Tout réparer ».</p>
      ${OUTILS.map(([titre, outils]) => `<details class="admin-section"><summary>${esc(titre)}</summary>
        <div class="duo-reglages">${outils.map(([nom], i) =>
          `<button type="button" class="btn-secondaire" data-dev50-outil="${esc(titre)}|${i}">${esc(nom)}</button>`).join('')}
        </div></details>`).join('')}
    </div>`;
  }
  function brancher(zone) {
    zone.querySelectorAll('[data-dev50-outil]').forEach((b) => {
      b.addEventListener('click', () => {
        const [titre, i] = b.dataset.dev50Outil.split('|');
        const groupe = OUTILS.find(([t]) => t === titre);
        try { groupe?.[1][Number(i)]?.[1](); }
        catch (err) { overlay('Outil dev', '<p>Erreur : ' + esc(err.message) + '</p>'); }
      });
    });
  }
  function injecter() {
    document.querySelectorAll('[data-dev-outils]').forEach((zone) => {
      if (zone.hidden || zone.querySelector('[data-dev50]')) return;
      const div = document.createElement('div');
      div.innerHTML = htmlSection();
      zone.appendChild(div.firstElementChild);
      brancher(zone);
    });
    appliquerEffets();
    // Logo aléatoire à l'ouverture (28) : admin débloqué seulement.
    if (adminDebloque() && etat50().logoAleatoire
        && !sessionStorage.getItem('searchee-dev50-logo-fait')) {
      sessionStorage.setItem('searchee-dev50-logo-fait', '1');
      poserExtras({ logoRemix: 1 + Math.floor(Math.random() * 100) });
    }
  }
  new MutationObserver(() => { if (!injecter._enCours) { injecter._enCours = true; requestAnimationFrame(() => { injecter._enCours = false; injecter(); }); } }).observe(document.documentElement,
    { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', injecter);
  else injecter();
})();
