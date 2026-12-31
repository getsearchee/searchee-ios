/* Searchee 3.9.0 — extras ItZzz. Tout est local à l'appareil,
   aucun compte, aucun envoi automatique. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const prix = (n) => n == null || isNaN(n) ? '—' : Number(n).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

  const DEFAUT = { profil: 'principal', accent: '', fond: '', logoCouleur: '#e07b39',
    logoStyle: 'S', logoRemix: 0, sombreAuto: false, sombreDebut: '20:00', sombreFin: '07:00',
    son: 'doux' };
  let X = { ...DEFAUT, ...lire('searchee-extras', {}) };
  X.logoStyle = 'S'; // 3.9.8 : initiale du prénom retirée, retour au S
  X.logoCouleur = '#e07b39'; // 4.1.7 : choix de couleur du S retiré, S orange d'origine
  X.accent = ''; // 4.1.7 : choix d'accent retiré, les thèmes couvrent
  function estPlusLocal() {
    if (window.SearcheePlus?.estPlus) return window.SearcheePlus.estPlus();
    const e = lire('searchee-plus', { statut: 'gratuit' });
    if (e.statut === 'cle') return true;
    if (e.statut === 'plus' || e.statut === 'famille') return !e.fin || Date.now() < e.fin;
    if (e.statut === 'essai') return !!e.fin && Date.now() < e.fin;
    return false;
  }
  const cleProfil = (base) => X.profil === 'principal' ? base : `${base}-${X.profil}`;
  /* 3.9.0 : 100 logos remix du S de base, Plus seulement.
     1-50 classiques (generer-logos-remix.py), 51-100 matières 3D
     (generer-logos-3d.py : doux, cuir, bois, métal, marbre, verre…). */
  const LOGOS_MATIERES = ['Terracotta','Néon violet','Émeraude','Bleu nuit','Rose poudré',
    'Or métallique','Lagon','Rubis','Papier crème','Noir mat'];
  const LOGOS_STYLES = ['classique','anneau','pastille','carré','plus'];
  const LOGOS_3D_MATIERES = ['Laine tricotée','Or miroir','Argent liquide','Bois sculpté',
    'Cuir cousu main','Marbre noir et or','Verre soufflé','Pierre volcanique','Peluche bouclée','Cristal facetté'];
  const LOGOS_3D_STYLES = ['relief','médaillon','écusson','gravé','flottant'];
  const LOGOS_REMIX = [
    ...LOGOS_STYLES.flatMap((style) => LOGOS_MATIERES.map((m) => `${m} ${style}`)),
    ...LOGOS_3D_STYLES.flatMap((style) => LOGOS_3D_MATIERES.map((m) => `${m} 3D ${style}`)),
  ];
  const THEMES = {"bleu": {"nom": "Bleu nuit", "vars": ["#0b1220", "#121c2e", "#1a2942", "#f2f5fa", "#a9b6c9", "#2a3c5c", "#3b82f6"]}, "vert": {"nom": "Vert profond", "vars": ["#0c1712", "#14231b", "#1d3226", "#f0f6f1", "#a9bfae", "#2a4636", "#2f9e6e"]}, "prune": {"nom": "Prune", "vars": ["#180f1d", "#241631", "#322040", "#f7f0fa", "#c2a9cc", "#46305c", "#a855f7"]}, "creme": {"nom": "Crème", "vars": ["#f6efe4", "#fffaf0", "#f1e4cf", "#241c14", "#71624f", "#e0cdb0", "#d64e1c"]}, "terracotta": {"nom": "Terracotta", "vars": ["#1a100a", "#2a1a10", "#3a2415", "#fbeee2", "#cda98d", "#54341d", "#e07b39"]}, "neon": {"nom": "Néon violet", "vars": ["#12081f", "#1d1033", "#2a1847", "#f3efff", "#b7a6dd", "#3d2566", "#8b5cf6"]}, "emeraude": {"nom": "Émeraude", "vars": ["#06150f", "#0c241a", "#123526", "#e9fff4", "#9fd3ba", "#1d4d36", "#10b981"]}, "rose": {"nom": "Rose poudré", "vars": ["#1d0d14", "#2d1620", "#3d1f2c", "#fff0f5", "#d8a7bb", "#5c2f42", "#e04f7a"]}, "or": {"nom": "Or noir", "vars": ["#171204", "#261c07", "#382a0b", "#fff6da", "#d8c08a", "#57431a", "#d4a017"]}, "lagon": {"nom": "Lagon", "vars": ["#04161a", "#08262c", "#0d3740", "#e6feff", "#97cbd1", "#17525c", "#14b8a6"]}, "rubis": {"nom": "Rubis", "vars": ["#1a0707", "#2b0e0e", "#3d1515", "#ffecec", "#d8a3a3", "#5c2222", "#dc3c32"]}, "noir": {"nom": "Noir mat", "vars": ["#0a0a0a", "#161616", "#222222", "#f5f5f5", "#a3a3a3", "#333333", "#e07b39"]}, "blanc": {"nom": "Blanc pur", "vars": ["#ffffff", "#f7f7f7", "#eeeeee", "#171717", "#666666", "#dddddd", "#e85d2a"]}, "sable": {"nom": "Sable", "vars": ["#f3e9d2", "#fbf4e2", "#ecdcba", "#33270f", "#7d6a45", "#d9c491", "#b7791f"]}, "ardoise": {"nom": "Ardoise", "vars": ["#11151c", "#1a2029", "#252e3b", "#eef2f7", "#a5b1c2", "#354253", "#64748b"]}, "foret": {"nom": "Forêt", "vars": ["#0d1408", "#18230f", "#223316", "#f1f8e8", "#aec49a", "#38501f", "#65a30d"]}, "ocean": {"nom": "Océan", "vars": ["#04121f", "#082238", "#0d3150", "#e8f6ff", "#96bcd8", "#174a73", "#0284c7"]}, "coucher": {"nom": "Coucher de soleil", "vars": ["#1f0f08", "#331a0d", "#472413", "#fff1e6", "#dcb096", "#6b3719", "#f97316"]}, "lavande": {"nom": "Lavande", "vars": ["#efeafd", "#faf7ff", "#e2d5fa", "#2a1b4d", "#6f5da3", "#c9b3f2", "#7c3aed"]}, "menthe": {"nom": "Menthe", "vars": ["#e6f7ef", "#f4fff9", "#cdeedd", "#0f2e20", "#4d7a64", "#a9dcc2", "#059669"]}, "chocolat": {"nom": "Chocolat", "vars": ["#170d08", "#28170e", "#382114", "#fbeee4", "#c9a68d", "#553521", "#b45309"]}, "perle": {"nom": "Gris perle", "vars": ["#eceff1", "#ffffff", "#dde3e7", "#1c262b", "#5f6f78", "#c3ced4", "#455a64"]}, "bordeaux": {"nom": "Bordeaux", "vars": ["#1c060d", "#2f0b16", "#421221", "#ffedf2", "#d29cae", "#5f1d31", "#be123c"]}, "olive": {"nom": "Olive", "vars": ["#141607", "#22250d", "#303514", "#f7f9e8", "#bcc29a", "#4a521f", "#84cc16"]}};
  const cheminLogo = (n, taille = 128) =>
    `icons/logos/logo-${String(n).padStart(2, '0')}-${taille}.png`;

  function toast(t) {
    document.querySelector('.extras-toast')?.remove();
    const d = document.createElement('div'); d.className = 'extras-toast'; d.textContent = t;
    document.body.appendChild(d); setTimeout(() => d.remove(), 6000);
  }

  /* ---------- thèmes couleurs, fond, logo personnalisable ---------- */

  /* 4.1.7 : variante claire/sombre d'un thème. La variante d'origine
     est gardée telle quelle ; l'autre est dérivée dans la même teinte
     (fond, surfaces, texte, bordures), accent ajusté pour rester
     lisible. Rose sombre -> rose clair, crème -> crème sombre, etc. */
  function varianteTheme(vars, veutClair) {
    const rgb = (hex) => { const n = parseInt(String(hex).slice(1), 16);
      return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
    const hex = (c) => '#' + c.map((v) =>
      Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const melange = (a, b, partB) => { const A = rgb(a), B = rgb(b);
      return hex(A.map((v, i) => v + (B[i] - v) * partB)); };
    const luminance = (h) => { const [r, g, b] = rgb(h).map((v) => {
        v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const [bg, surface, surface2, texte, dim, bordure, accent] = vars;
    const themeClair = luminance(bg) > 0.35;
    if (themeClair === veutClair) return vars.slice();
    if (veutClair) { // thème sombre -> sa version claire, même teinte
      let acc = accent;
      if (luminance(acc) > 0.22) acc = melange(acc, '#000000', 0.32);
      return [melange(bg, '#ffffff', 0.93), melange(surface, '#ffffff', 0.96),
        melange(surface2, '#ffffff', 0.87),
        melange(melange(bg, accent, 0.25), '#000000', 0.25),
        melange(dim, '#3d332a', 0.48), melange(bordure, '#ffffff', 0.52), acc];
    }
    // thème clair -> sa version sombre, même teinte
    let acc = accent;
    if (luminance(acc) < 0.08) acc = melange(acc, '#ffffff', 0.38);
    return [melange(bg, '#000000', 0.88), melange(surface, '#000000', 0.82),
      melange(surface2, '#000000', 0.74), melange(bg, '#ffffff', 0.55),
      melange(dim, '#ffffff', 0.38), melange(bordure, '#000000', 0.42), acc];
  }
  window.SearcheeVarianteTheme = varianteTheme;
  function appliquerApparence() {
    const racine = document.documentElement;
    const remix = Number(X.logoRemix) || 0;
    document.body.classList.toggle('theme-personnalise', !!(estPlusLocal() && THEMES[X.fond]));
    if (!estPlusLocal()) { // personnalisation = Searchee Plus, sinon origine
      racine.style.removeProperty('--accent'); racine.style.removeProperty('--accent-clair');
      [...document.body.classList].filter(c=>c.startsWith('extras-fond-')).forEach(c=>document.body.classList.remove(c));
      for (const v of ['--bg','--surface','--surface2','--text','--dim','--border','--accent','--accent-clair','--accent-rgb','--on-accent']) { racine.style.removeProperty(v); document.body.style.removeProperty(v); }
      racine.style.colorScheme = '';
      document.querySelectorAll('.sans-photo-s, .logo-s, [data-logo-searchee]').forEach((el) => {
        el.textContent = 'S'; el.style.backgroundImage = ''; el.style.color = '';
      });
      return;
    }
    [...document.body.classList].filter(c=>c.startsWith('extras-fond-')).forEach(c=>document.body.classList.remove(c));
    // 3.9.9 audit thèmes : repartir propre (retrait d'un thème = retour
    // aux couleurs d'origine, sans variables fantômes), et poser aussi
    // --accent-rgb (ombres/halos) et --on-accent (texte lisible sur
    // l'accent, noir ou blanc selon sa luminance).
    for (const v of ['--bg','--surface','--surface2','--text','--dim','--border','--accent','--accent-clair','--accent-rgb','--on-accent']) {
      racine.style.removeProperty(v); document.body.style.removeProperty(v);
    }
    racine.style.colorScheme = '';
    const poserAccent = (hex) => {
      const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
      if (!m) return;
      const n = parseInt(m[1], 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
      const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
      const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      const surAccent = (lum + 0.05) / 0.055 > 1.05 / (lum + 0.05) ? '#171310' : '#ffffff';
      for (const cible of [racine, document.body]) {
        cible.style.setProperty('--accent', '#' + m[1]);
        cible.style.setProperty('--accent-clair', '#' + m[1]);
        cible.style.setProperty('--accent-rgb', `${r} ${g} ${b}`);
        cible.style.setProperty('--on-accent', surAccent);
      }
    };
    const theme = THEMES[X.fond];
    if (theme) { // 4.1.7 : chaque thème existe en clair ET en sombre,
      // comme Chrome : rose clair / rose sombre, etc. Le bouton
      // Clair/Sombre choisit la variante, le thème garde sa couleur.
      document.body.classList.add('extras-fond-' + X.fond);
      const vars = varianteTheme(theme.vars,
        racine.dataset.theme === 'clair');
      const noms = ['--bg','--surface','--surface2','--text','--dim','--border'];
      vars.slice(0, 6).forEach((val, i) => {
        racine.style.setProperty(noms[i], val);
        document.body.style.setProperty(noms[i], val);
      });
      poserAccent(vars[6]);
      racine.style.colorScheme =
        racine.dataset.theme === 'clair' ? 'light' : 'dark';
    }
    /* 4.4.2 : en Recherche neuf sans thème personnalisé, l'ambiance
       violette par défaut gagne toujours, même sur un ancien accent. */
    if (X.accent && (theme || racine.dataset.mode !== 'neuf')) poserAccent(X.accent);
    const lettre = 'S';
    document.querySelectorAll('.sans-photo-s, .logo-s, [data-logo-searchee]').forEach((el) => {
      if (remix >= 1 && remix <= 100) {
        el.textContent = '';
        el.style.backgroundImage = `url("${cheminLogo(remix)}")`;
        el.style.backgroundSize = 'contain'; el.style.backgroundRepeat = 'no-repeat';
        el.style.backgroundPosition = 'center'; el.style.display = 'inline-block';
        el.style.width = '1.4em'; el.style.height = '1.4em'; el.style.verticalAlign = 'middle';
      } else {
        el.textContent = lettre; el.style.color = X.logoCouleur; el.style.backgroundImage = '';
      }
    });
    try { // favicon : logo remix choisi, sinon lettre à la couleur choisie
      let lien = document.querySelector('link[rel~="icon"]');
      if (!lien) { lien = document.createElement('link'); lien.rel = 'icon'; document.head.appendChild(lien); }
      if (remix >= 1 && remix <= 100) lien.href = cheminLogo(remix);
      else {
        const c = document.createElement('canvas'); c.width = c.height = 64;
        const g = c.getContext('2d'); g.fillStyle = '#12100e'; g.fillRect(0, 0, 64, 64);
        g.fillStyle = X.logoCouleur; g.font = '44px Georgia, serif'; g.textAlign = 'center';
        g.fillText(lettre, 32, 47);
        lien.href = c.toDataURL('image/png');
      }
    } catch {}
    // Icône extension Chrome : le logo choisi, à toutes les tailles.
    try {
      if (remix >= 1 && remix <= 100 && typeof chrome !== 'undefined' && chrome.action?.setIcon)
        chrome.action.setIcon({ path: { 16: cheminLogo(remix, 16), 32: cheminLogo(remix, 32),
          48: cheminLogo(remix, 48), 128: cheminLogo(remix, 128) } }).catch(() => {});
    } catch {}
    // Lanceur Android : variantes limitées (voir honnête dans le panneau).
    try { if (remix) window.SearcheeAndroid?.majIconeLogo?.(remix); } catch {}
  }


  /* 4.1.7 : Clair/Sombre reste toujours là, même avec un thème :
     il bascule entre la variante claire et la variante sombre. */
  function brancherClairSombre() {
    const btn = document.querySelector('#btn-theme');
    if (!btn || btn.dataset.searcheeVariante) return;
    btn.dataset.searcheeVariante = '1';
    const majLibelle = () => {
      const clair = document.documentElement.dataset.theme === 'clair';
      btn.textContent = clair ? 'Sombre' : 'Clair';
      btn.setAttribute('aria-label',
        clair ? 'Passer en mode sombre' : 'Passer en mode clair');
    };
    btn.addEventListener('click', () => {
      const avant = btn.dataset.themeAvant;
      // Si app.js/jour.js ont déjà basculé, data-theme a changé.
      if (document.documentElement.dataset.theme === avant) {
        const clair = avant === 'clair';
        window.SearcheeTheme?.poser(clair ? 'sombre' : 'clair', true);
      }
      /* 4.4.4 : choix manuel Clair/Sombre = sombre auto coupé aussi
         en mémoire. Avant, app.js basculait d'abord, X.sombreAuto
         restait vrai ici, puis changer de thème le réécrivait et
         sombreAuto() remettait clair en journée. */
      X.sombreAuto = false;
      majLibelle();
      appliquerApparence();
    });
    btn.addEventListener('pointerdown', () => {
      btn.dataset.themeAvant = document.documentElement.dataset.theme || 'sombre';
    }, true);
    btn.addEventListener('keydown', () => {
      btn.dataset.themeAvant = document.documentElement.dataset.theme || 'sombre';
    }, true);
    majLibelle();
  }
  /* ---------- sombre auto selon l'heure ---------- */
  function sombreAuto() {
    if (!X.sombreAuto) return;
    const maintenant = new Date();
    const minutes = maintenant.getHours() * 60 + maintenant.getMinutes();
    const versMin = (h) => { const [a, b] = String(h).split(':').map(Number); return (a || 0) * 60 + (b || 0); };
    const debut = versMin(X.sombreDebut), fin = versMin(X.sombreFin);
    const nuit = debut <= fin ? (minutes >= debut && minutes < fin) : (minutes >= debut || minutes < fin);
    const theme = nuit ? 'sombre' : 'clair';
    window.SearcheeTheme?.poser(theme, false);
    appliquerApparence();
  }

  /* ---------- sons de notification (WebAudio, aucun fichier) ---------- */
  function jouerSon(nom = X.son) {
    if (nom === 'aucun') return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const notes = { doux: [660, 880], cloche: [1046, 784], discret: [520], vif: [880, 1174, 1568] }[nom] || [660];
      notes.forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = f; o.type = 'sine';
        g.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.16);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.35);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + i * 0.16); o.stop(ctx.currentTime + i * 0.16 + 0.4);
      });
    } catch {}
  }
  window.SearcheeSon = jouerSon;

  /* ---------- affaire du jour / meilleures trouvailles ---------- */
  function annoncesConnues() {
    const fav = lire('searchee-favoris', []), panier = lire('searchee-panier', []);
    const cache = lire('searchee-cache-recherches', {});
    const depuisCache = Object.values(cache).flatMap((c) => c?.data?.annonces || []);
    const vues = new Map();
    for (const a of [...depuisCache, ...fav, ...panier])
      if (a?.url && a.prix != null && !vues.has(a.url)) vues.set(a.url, a);
    return [...vues.values()].filter((a) => !a.hs && a.stock !== 'Rupture de stock');
  }
  function affaireDuJour() {
    const liste = annoncesConnues();
    if (!liste.length) return null;
    const jour = new Date().toISOString().slice(0, 10);
    const triees = liste.slice().sort((a, b) => (a.prix ?? 1e9) - (b.prix ?? 1e9));
    // Stable dans la journée : même affaire tant que les données ne changent pas.
    let graine = 0; for (const ch of jour) graine += ch.charCodeAt(0);
    return triees[graine % Math.min(5, triees.length)];
  }
  function carteAccueil() {
    if (!/index\.html|popup\.html|\/$/.test(location.pathname) && location.pathname !== '/') return;
    if ($('#extras-affaire')) return;
    const affaire = affaireDuJour();
    const trouvailles = annoncesConnues().sort((a, b) => (a.prix ?? 1e9) - (b.prix ?? 1e9)).slice(0, 3);
    const zone = document.createElement('section');
    zone.id = 'extras-affaire'; zone.className = 'extras-carte';
    zone.innerHTML = affaire
      ? `<h2>Affaire du jour</h2><p><strong>${esc(affaire.titre)}</strong> — ${esc(prix(affaire.prix))} · ${esc(affaire.plateforme || '')}</p>
         <div class="extras-ligne"><a class="extras-btn" href="${esc(affaire.url)}" target="_blank" rel="noopener noreferrer">Voir l’annonce</a>
         <button type="button" class="extras-btn" data-extras-qr="${esc(affaire.url)}">QR code</button></div>
         ${trouvailles.length > 1 ? `<p class="x-mt10"><strong>Meilleures trouvailles</strong></p>` +
           trouvailles.map((a) => `<p>· <a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${esc(a.titre)}</a> — ${esc(prix(a.prix))}</p>`).join('') : ''}`
      : `<h2>Affaire du jour</h2><p>Faites une première recherche : la meilleure trouvaille du jour apparaîtra ici, et sur le widget du téléphone.</p>`;
    const ancre = $('#form-recherche') || document.querySelector('main') || document.body;
    ancre.after ? ancre.after(zone) : document.body.appendChild(zone);
    // Widget Android : prix du jour poussé au lanceur via le pont natif.
    try {
      if (affaire && window.SearcheeAndroid?.majWidget)
        window.SearcheeAndroid.majWidget('Affaire du jour', `${affaire.titre} — ${prix(affaire.prix)}`);
    } catch {}
  }

  /* ---------- QR code de partage ---------- */
  function ouvrirQR(url) {
    fermerPanneau();
    const p = panneau(`<h2>Partager par QR code</h2>
      <img class="extras-qr" alt="QR code de l’annonce"
        src="https://api.qrserver.com/v1/create-qr-code/?size=360x360&data=${encodeURIComponent(url)}">
      <p class="x-break">${esc(url)}</p>
      <div class="extras-ligne"><button type="button" class="extras-btn" data-extras-copier="${esc(url)}">Copier le lien</button>
      <button type="button" class="extras-btn" data-extras-fermer>Fermer</button></div>
      <p class="aide">Le QR code est généré en ligne ; hors connexion, copiez le lien.</p>`);
    document.body.appendChild(p);
  }

  /* ---------- panneau générique ---------- */
  function panneau(html) {
    const p = document.createElement('div'); p.className = 'extras-panneau';
    p.innerHTML = `<div class="extras-boite" role="dialog" aria-modal="true">
      <button type="button" class="reglages-fermer extras-croix" data-extras-croix aria-label="Fermer">✕</button>${html}</div>`;
    p.addEventListener('click', (e) => { if (e.target === p && !p.dataset.fermetureGardee) p.remove(); });
    p.querySelector('[data-extras-croix]').addEventListener('click', () => {
      if (!p.dataset.fermetureGardee) p.remove();
      // Personnaliser : la croix passe par la confirmation logo.
      else p.querySelector('#x-fermer-perso')?.click();
    });
    return p;
  }
  function fermerPanneau() { document.querySelector('.extras-panneau')?.remove(); }

  /* ---------- export favoris CSV / PDF (impression) ---------- */
  function telecharger(nom, contenu, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([contenu], { type })); a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function exporterFavoris(format) {
    const fav = lire('searchee-favoris', []);
    if (!fav.length) { toast('Aucun favori à exporter pour le moment.'); return; }
    if (format === 'csv') {
      const lignes = [['Titre', 'Prix', 'Plateforme', 'Lieu', 'Lien'],
        ...fav.map((a) => [a.titre || '', a.prix ?? '', a.plateforme || '', a.lieu || '', a.url || ''])];
      telecharger('searchee-favoris.csv',
        '\ufeff' + lignes.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n'),
        'text/csv;charset=utf-8');
    } else { // PDF via impression du navigateur / téléphone
      const w = window.open('', '_blank');
      if (!w) { toast('Autorisez les fenêtres pour exporter en PDF.'); return; }
      w.document.write(`<title>Favoris Searchee</title><h1 class="x-georgia">Mes favoris Searchee</h1>` +
        fav.map((a) => `<p><strong>${esc(a.titre)}</strong> — ${esc(prix(a.prix))} · ${esc(a.plateforme || '')}<br><small>${esc(a.url)}</small></p>`).join(''));
      w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
    }
  }

  /* ---------- sauvegarde / export des réglages ---------- */
  function exporterReglages() {
    const data = {};
    for (const k of Object.keys(localStorage)) if (k.startsWith('searchee')) data[k] = localStorage.getItem(k);
    telecharger('searchee-sauvegarde.json', JSON.stringify({ version: '3.9.0', data }, null, 2), 'application/json');
    toast('Sauvegarde téléchargée.');
  }
  function importerReglages(fichier) {
    fichier.text().then((t) => {
      const { data } = JSON.parse(t);
      for (const [k, v] of Object.entries(data || {}))
        if (k.startsWith('searchee')) localStorage.setItem(k, v);
      toast('Réglages restaurés, rechargement…'); setTimeout(() => location.reload(), 800);
    }).catch(() => toast('Fichier de sauvegarde illisible.'));
  }

  /* ---------- 3.4.0 : outils achat / revente / week-end ---------- */
  const sansAcc = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function predictionBaisse() {
    const hist = lire('searchee-historique-prix', {});
    const out = [];
    for (const [cle, e] of Object.entries(hist)) {
      const obs = (e.observations || []).filter(o => o.prix > 0);
      if (obs.length < 4) continue;
      const n = obs.length, mx = (n - 1) / 2, my = obs.reduce((s, o) => s + o.prix, 0) / n;
      let num = 0, den = 0;
      obs.forEach((o, i) => { num += (i - mx) * (o.prix - my); den += (i - mx) ** 2; });
      const pente = den ? num / den : 0, dernier = obs[n - 1].prix;
      const pctParObs = dernier ? (pente / dernier) * 100 : 0;
      out.push({ produit: cle.split('|').slice(1).join('|'), dernier,
        tendance: pctParObs <= -1.5 ? 'va probablement baisser' : pctParObs >= 1.5 ? 'en hausse, n’attendez pas' : 'stable',
        pct: Math.round(pctParObs * 10) / 10, obs: n });
    }
    return out.sort((a, b) => a.pct - b.pct).slice(0, 6);
  }
  function carteChaleurVilles() {
    const par = new Map();
    for (const a of annoncesConnues()) {
      const ville = String(a.lieu || '').split(/[,(]/)[0].trim();
      if (!ville) continue;
      const e = par.get(ville) || { ville, n: 0, min: Infinity };
      e.n++; if (a.prix != null) e.min = Math.min(e.min, a.prix); par.set(ville, e);
    }
    return [...par.values()].sort((a, b) => b.n - a.n).slice(0, 8);
  }
  function comparerNeufOccasion() {
    const liste = annoncesConnues();
    const reco = /back market|refurbed|easycash|smaaart|apple recondition/i;
    const groupe = (filtre) => liste.filter(filtre).sort((a, b) => a.prix - b.prix)[0] || null;
    return [
      ['Neuf', groupe(a => a.neuf && !reco.test(a.plateforme || ''))],
      ['Reconditionné', groupe(a => reco.test(a.plateforme || '') || /recondition/i.test(a.titre || ''))],
      ['Occasion', groupe(a => !a.neuf && !reco.test(a.plateforme || ''))],
    ];
  }
  function economies() {
    const fav = lire('searchee-favoris', []), panier = lire('searchee-panier', []);
    const hist = lire('searchee-historique-prix', {});
    const plusBas = Object.values(hist).map(e => e.plusBas).filter(Boolean);
    const totalPanier = panier.reduce((s, a) => s + (a.prix || 0), 0);
    return { favoris: fav.length, panier: panier.length, totalPanier,
      meilleurObserve: plusBas.length ? Math.min(...plusBas) : null,
      baisses: predictionBaisse().filter(x => x.pct <= -1.5).length };
  }
  function doublons() {
    const vus = new Map(), out = [];
    for (const a of annoncesConnues()) {
      const cle = sansAcc(a.titre).replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 60)
        + '|' + Math.round(a.prix || 0);
      if (vus.has(cle) && vus.get(cle).url !== a.url) out.push([vus.get(cle), a]);
      else vus.set(cle, a);
    }
    return out.slice(0, 8);
  }
  function prixKiloLitre(a) {
    const t = sansAcc(a.titre + ' ' + (a.description || ''));
    const m = t.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|litres?|l|ml|cl)\b/);
    if (!m || !a.prix) return null;
    let q = parseFloat(m[1].replace(',', '.')), unite = m[2];
    if (unite === 'g') { q /= 1000; unite = 'kg'; }
    if (unite === 'ml') { q /= 1000; unite = 'l'; }
    if (unite === 'cl') { q /= 100; unite = 'l'; }
    if (unite.startsWith('litre')) unite = 'l';
    return q > 0 ? `${prix(a.prix / q)} / ${unite}` : null;
  }
  const MOTS_ETRANGERS = { zu:'à', verkaufen:'vendre', gebraucht:'occasion', versand:'envoi', abholung:'retrait',
    zustand:'état', preis:'prix', neu:'neuf', wie:'comme', und:'et', mit:'avec', ohne:'sans',
    te:'à', koop:'vendre', gebruikt:'occasion', verzenden:'envoi', ophalen:'retrait',
    se:'se', vende:'vend', usado:'occasion', envio:'envoi', recogida:'retrait',
    vendesi:'à vendre', usato:'occasion', spedizione:'envoi', ritiro:'retrait',
    for:'pour', sale:'vente', used:'occasion', shipping:'envoi', pickup:'retrait', condition:'état' };
  function traduireTitre(titre) {
    return String(titre || '').split(/(\s+)/).map(mot => {
      const cle = sansAcc(mot).replace(/[^a-z]/g, '');
      return MOTS_ETRANGERS[cle] && cle.length > 1 ? MOTS_ETRANGERS[cle] : mot;
    }).join('');
  }
  function estimationTransportMeuble(km, volume) {
    // Estimation indicative seulement, pas un devis.
    const base = 25 + km * 0.9 + volume * 18;
    return { bas: Math.round(base * 0.7), haut: Math.round(base * 1.4) };
  }
  function pousserWidgets() {
    try {
      const affaire = affaireDuJour(), eco = economies(), baisse = predictionBaisse()[0];
      const fav = lire('searchee-favoris', []);
      const maj = (type, titre, texte) => window.SearcheeAndroid?.majWidgetType?.(type, titre, texte);
      if (affaire) maj('prix', 'Searchee — affaire du jour', `${affaire.titre} — ${prix(affaire.prix)}`);
      maj('alertes', 'Searchee — alertes prix', baisse
        ? `${baisse.produit} : ${baisse.tendance} (${prix(baisse.dernier)})`
        : 'Aucune tendance nette pour le moment.');
      maj('favoris', 'Searchee — favoris', fav.length
        ? `${fav.length} favori(s) · ${fav[0].titre} — ${prix(fav[0].prix)}` : 'Aucun favori pour le moment.');
      maj('economies', 'Searchee — économies', `Panier ${prix(eco.totalPanier)} · ${eco.baisses} baisse(s) probable(s)`);
      maj('jour', 'Searchee — annonces du jour', 'Ouvrez Searchee pour les nouveautés de vos centres d’intérêt.');
      /* 4.9.1 widgets raccourcis : données fraîches à chaque ouverture. */
      const panier = lire('searchee-panier', []);
      maj('panier', 'Mon panier', panier.length
        ? `${panier.length} article(s) · ${prix(panier.reduce((s, x) => s + (Number(x.prix) || 0), 0))}`
        : 'Votre panier est vide.');
      const vg = (lire(cleProfil('searchee-vide-greniers'), []) || [])
        .filter((v) => v.date >= new Date().toISOString().slice(0, 10))
        .sort((x, y) => x.date.localeCompare(y.date))[0];
      maj('videgreniers', 'Vide-greniers', vg
        ? `${new Date(vg.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · ${vg.lieu || ''}`
        : 'Ce week-end, près de chez vous.');
      maj('recherche', 'Chercher', 'Que recherchez-vous aujourd’hui ?');
      maj('photo', 'Photo, prix', 'Une photo, je vous indique le prix.');
      maj('ia', 'Searchee AI', 'Posez votre question.');
    } catch {}
  }
  function outilsPlusHtml() {
    const baisse = predictionBaisse(), villes = carteChaleurVilles(),
      comp = comparerNeufOccasion(), eco = economies(), dbl = doublons();
    const maxVille = Math.max(1, ...villes.map(v => v.n));
    const ideesCadeaux = ['casque audio', 'montre connectée', 'enceinte bluetooth', 'console rétro', 'appareil photo argentique', 'vélo électrique'];
    return `<h2 class="x-mt20">Prix, villes et économies</h2>
      <label>Le prix va baisser ? (tendance locale, pas une certitude)</label>
      ${baisse.length ? baisse.map(b => `<p>· ${esc(b.produit)} — ${esc(prix(b.dernier))} : <strong>${esc(b.tendance)}</strong> (${b.obs} observations)</p>`).join('')
        : '<p class="aide">Refaites quelques recherches : la tendance apparaîtra ici.</p>'}
      <div class="extras-ligne"><button type="button" class="extras-btn" id="x-alerte-baisse">Alerte baisse sur mes favoris</button>
      <button type="button" class="extras-btn" id="x-weekend">Surveiller ce week-end</button></div>
      <label>Carte de chaleur des villes (annonces connues)</label>
      ${villes.length ? villes.map(v => `<p>${esc(v.ville)} <progress class="x-barre-ville" max="120" value="${Math.round(v.n / maxVille * 120)}" aria-hidden="true"></progress> ${v.n} · dès ${esc(prix(v.min === Infinity ? null : v.min))}</p>`).join('')
        : '<p class="aide">Aucun lieu connu pour le moment.</p>'}
      <label>Comparer neuf / reconditionné / occasion (connus sur cet appareil)</label>
      ${comp.map(([nom, a]) => `<p>· ${nom} : ${a ? `<a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${esc(a.titre)}</a> — ${esc(prix(a.prix))}` : 'rien de connu, lancez une recherche'}</p>`).join('')}
      <label>Mes économies</label>
      <p>${eco.favoris} favori(s) · panier ${esc(prix(eco.totalPanier))} · ${eco.baisses} baisse(s) probable(s)${eco.meilleurObserve ? ' · plus bas observé ' + esc(prix(eco.meilleurObserve)) : ''}</p>
      <label>Idées cadeaux (lancez la recherche)</label>
      <div class="extras-ligne">${ideesCadeaux.map(i => `<button type="button" class="extras-btn" data-x-cadeau="${esc(i)}">${esc(i)}</button>`).join('')}</div>
      <label>Doublons possibles</label>
      ${dbl.length ? dbl.map(([a, b]) => `<p>· ${esc(a.titre)} — ${esc(prix(a.prix))} sur ${esc(a.plateforme || '')} et ${esc(b.plateforme || '')}</p>`).join('')
        : '<p class="aide">Aucun doublon évident dans les annonces connues.</p>'}
      <h2 class="x-mt20">Transport meuble</h2>
      <div class="extras-ligne"><span>Distance (km)</span><input type="number" id="x-transport-km" min="0" value="50" class="x-w80">
      <span>Volume (m³)</span><input type="number" id="x-transport-vol" min="0" step="0.1" value="1" class="x-w80">
      <button type="button" class="extras-btn" id="x-transport">Estimer</button></div>
      <p class="aide" id="x-transport-resultat">Estimation indicative, pas un devis. Comparez ensuite :
      <a href="https://www.cocolis.fr/" target="_blank" rel="noopener noreferrer">Cocolis</a> ·
      <a href="https://www.fretbay.com/" target="_blank" rel="noopener noreferrer">FretBay</a> ·
      <a href="https://www.shiply.fr/" target="_blank" rel="noopener noreferrer">Shiply</a></p>
      <h2 class="x-mt20">Mode pro</h2>
      <div class="extras-ligne"><span>Prix d’achat (€)</span><input type="number" id="x-pro-achat" min="0" class="x-w90">
      <span>Revente (€)</span><input type="number" id="x-pro-revente" min="0" class="x-w90">
      <span>Frais (€)</span><input type="number" id="x-pro-frais" min="0" value="0" class="x-w80">
      <button type="button" class="extras-btn" id="x-pro">Marge nette</button></div>
      <p class="aide" id="x-pro-resultat">Marge nette = revente − achat − frais − transport estimé.</p>
      <h2 class="x-mt20">Calendrier vide-greniers</h2>
      <div class="extras-ligne"><input type="date" id="x-vg-date" class="x-w-auto">
      <input type="text" id="x-vg-lieu" placeholder="Lieu du vide-grenier" class="x-w-auto">
      <button type="button" class="extras-btn" id="x-vg-ajout">Ajouter</button></div>
      <div id="x-vg-liste"></div>`;
  }
  function verifierSurveillances() {
    try {
      const baisse = lire(cleProfil('searchee-alerte-baisse'), null);
      if (baisse?.actif) {
        const fav = lire(cleProfil('searchee-favoris'), []);
        const snap = lire(cleProfil('searchee-alerte-baisse-snap'), {});
        const nouveau = {};
        const baisses = [];
        (Array.isArray(fav) ? fav : []).forEach((a) => {
          if (a?.url && a.prix != null) {
            nouveau[a.url] = a.prix;
            if (snap[a.url] != null && a.prix < snap[a.url]) baisses.push(a);
          }
        });
        ecrire(cleProfil('searchee-alerte-baisse-snap'), nouveau);
        if (baisses.length) setTimeout(() => toast('Baisse sur un favori : ' + baisses[0].titre + ' — ' + prix(baisses[0].prix)), 1200);
      }
      const we = lire(cleProfil('searchee-surveillance-weekend'), null);
      const jour = new Date().getDay();
      if (we?.actif && (jour === 0 || jour === 6)) {
        const cleJour = new Date().toISOString().slice(0, 10);
        if (we.dernierRappel !== cleJour) {
          ecrire(cleProfil('searchee-surveillance-weekend'), { ...we, dernierRappel: cleJour });
          setTimeout(() => toast('Surveillance week-end : pensez à regarder les annonces du jour et la Carte des brocantes.'), 1600);
        }
      }
    } catch {}
  }
  function brancherOutilsPlus(p) {
    const vgListe = () => {
      const liste = lire(cleProfil('searchee-vide-greniers'), [])
        .sort((a, b) => a.date.localeCompare(b.date));
      const zone = p.querySelector('#x-vg-liste'); if (!zone) return;
      zone.innerHTML = liste.length ? liste.map((v, i) =>
        `<p>· ${esc(new Date(v.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))} — ${esc(v.lieu)}
        <button type="button" class="extras-btn" data-x-vg-suppr="${i}">Retirer</button></p>`).join('')
        : '<p class="aide">Aucun vide-grenier noté.</p>';
      zone.querySelectorAll('[data-x-vg-suppr]').forEach(b => b.addEventListener('click', () => {
        const l = lire(cleProfil('searchee-vide-greniers'), []); l.splice(Number(b.dataset.xVgSuppr), 1);
        ecrire(cleProfil('searchee-vide-greniers'), l); vgListe();
      }));
    };
    vgListe();
    const REPONSES_X = [
      'Bonjour, votre annonce est-elle toujours disponible ? Merci !',
      'Bonjour, serait-il possible de venir voir l’article ? Je peux me déplacer.',
      'Bonjour, votre prix est-il négociable si je viens rapidement ?',
      'Bonjour, pouvez-vous m’envoyer des photos supplémentaires et la facture si vous l’avez ? Merci !'];
    const etatMsgX = lire('searchee-messagerie', {});
    if (Array.isArray(etatMsgX.reponses))
      etatMsgX.reponses.slice(0, 4).forEach((r, i) => { if (r) REPONSES_X[i] = String(r); });
    const sauverMsgX = () => ecrire('searchee-messagerie', etatMsgX);
    p.querySelectorAll('[data-x-compte]').forEach(a => a.addEventListener('click', () => {
      etatMsgX.comptes = [...new Set([...(etatMsgX.comptes || []), a.dataset.xCompte])];
      etatMsgX.dernierCompte = a.dataset.xCompte; sauverMsgX();
    }));
    p.querySelector('#x-message-prepare')?.addEventListener('input', (e) => {
      etatMsgX.texte = e.target.value; sauverMsgX();
    });
    p.querySelectorAll('[data-x-reponse]').forEach(b => b.addEventListener('click', () => {
      const ta = p.querySelector('#x-message-prepare');
      if (ta) { ta.value = REPONSES_X[Number(b.dataset.xReponse)] || '';
        etatMsgX.texte = ta.value; etatMsgX.reponseChoisie = Number(b.dataset.xReponse); sauverMsgX(); }
    }));
    p.querySelector('#x-messagerie-unifiee')?.addEventListener('click', () => {
      if (window.SearcheeServeur?.fonctionCoupee?.('messagerie')) {
        toast('Messagerie momentanément indisponible, réessayez plus tard.'); return;
      }
      window.SearcheeMessagerie?.ouvrirMessagerie?.();
    });
    p.querySelector('#x-copier-message')?.addEventListener('click', async () => {
      const ta = p.querySelector('#x-message-prepare');
      try { await navigator.clipboard.writeText(ta?.value || '');
        toast('Message copié. Collez-le dans la conversation et cliquez vous-même sur Envoyer.'); }
      catch { toast('Copie impossible ici, sélectionnez le texte manuellement.'); }
    });
    p.querySelector('#x-vg-ajout')?.addEventListener('click', () => {
      const date = p.querySelector('#x-vg-date').value, lieu = p.querySelector('#x-vg-lieu').value.trim();
      if (!date || !lieu) { toast('Veuillez indiquer la date et le lieu du vide-grenier.'); return; }
      const l = lire(cleProfil('searchee-vide-greniers'), []); l.push({ date, lieu });
      ecrire(cleProfil('searchee-vide-greniers'), l); vgListe(); toast('Vide-grenier ajouté au calendrier.');
    });
    p.querySelector('#x-transport')?.addEventListener('click', () => {
      const km = Number(p.querySelector('#x-transport-km').value) || 0;
      const vol = Number(p.querySelector('#x-transport-vol').value) || 0;
      const e = estimationTransportMeuble(km, vol);
      p.querySelector('#x-transport-resultat').innerHTML =
        `Estimation indicative : <strong>${esc(prix(e.bas))} à ${esc(prix(e.haut))}</strong> pour ${km} km / ${vol} m³. Comparez : ` +
        '<a href="https://www.cocolis.fr/" target="_blank" rel="noopener noreferrer">Cocolis</a> · ' +
        '<a href="https://www.fretbay.com/" target="_blank" rel="noopener noreferrer">FretBay</a> · ' +
        '<a href="https://www.shiply.fr/" target="_blank" rel="noopener noreferrer">Shiply</a>';
    });
    p.querySelector('#x-pro')?.addEventListener('click', () => {
      const achat = Number(p.querySelector('#x-pro-achat').value) || 0;
      const revente = Number(p.querySelector('#x-pro-revente').value) || 0;
      const frais = Number(p.querySelector('#x-pro-frais').value) || 0;
      const marge = revente - achat - frais;
      const pct = achat ? Math.round(marge / achat * 100) : 0;
      p.querySelector('#x-pro-resultat').textContent =
        `Marge nette estimée : ${prix(marge)} (${pct} % sur l’achat), avant impôts et imprévus.`;
    });
    p.querySelectorAll('[data-x-cadeau]').forEach(b => b.addEventListener('click', () => {
      fermerPanneau(); const champ = $('#q');
      if (champ) { champ.value = b.dataset.xCadeau; $('#form-recherche')?.requestSubmit(); }
      else toast('Idée cadeau : ' + b.dataset.xCadeau);
    }));
    p.querySelector('#x-alerte-baisse')?.addEventListener('click', () => {
      ecrire(cleProfil('searchee-alerte-baisse'), { actif: true, le: Date.now() });
      toast('Alerte de baisse activée sur vos favoris (vérifiée à l’ouverture et en surveillance).');
      pousserWidgets();
  verifierSurveillances();
    });
    p.querySelector('#x-weekend')?.addEventListener('click', () => {
      const d = new Date(); const samedi = new Date(d);
      samedi.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
      ecrire(cleProfil('searchee-surveillance-weekend'),
        { actif: true, debut: samedi.toISOString().slice(0, 10), le: Date.now() });
      toast('Surveillance week-end activée dès le samedi ' + samedi.toLocaleDateString('fr-FR') + '.');
    });
  }


  function comptesHtml() {
    const sites = [
      ['Leboncoin', 'https://www.leboncoin.fr/'],
      ['Vinted', 'https://www.vinted.fr/'],
      ['eBay', 'https://www.ebay.fr/'],
      ['Facebook Marketplace', 'https://www.facebook.com/marketplace/'],
      ['Selency', 'https://www.selency.fr/'],
      ['Pamono', 'https://www.pamono.fr/'],
    ];
    return `<details class="x-mt20"><summary class="x-summary">Mes comptes (Leboncoin, Vinted…)</summary>
      <p class="aide">Searchee ne demande <strong>jamais votre mot de passe</strong> et ne le conserve pas.
      Vous vous connectez sur le <strong>site officiel</strong> : sur ordinateur dans votre
      navigateur, sur téléphone dans l’application officielle si elle est installée, sinon
      dans votre navigateur par défaut. Aucun navigateur interne n’est utilisé dans Searchee.
      Les messages aux vendeurs sont <strong>seulement préparés et préremplis</strong> :
      vous relisez et vous cliquez vous-même sur Envoyer, jamais d’envoi automatique.
      Limite à connaître : si vous n’êtes pas connecté sur le site, ou si le site bloque la lecture,
      certaines annonces peuvent manquer ; Searchee ne contourne ni les mots de passe ni les contrôles de sécurité.</p>
      <div class="extras-ligne">${sites.map(([nom, url]) =>
        `<a class="extras-btn" href="${url}" target="_blank" rel="noopener noreferrer">Ouvrir ${nom} (officiel)</a>`).join('')}</div>
      </details>`;
  }


  function messagerieHtml() {
    // Coupe-circuit serveur : section messagerie absente tant qu'elle est coupée.
    if (window.SearcheeServeur?.fonctionCoupee?.('messagerie')) return '';
    const boites = [
      ['Leboncoin — messages', 'https://www.leboncoin.fr/messages'],
      ['Vinted — messages', 'https://www.vinted.fr/inbox'],
      ['eBay — messages', 'https://www.ebay.fr/mye/myebay/messages'],
      ['Facebook Marketplace — messages', 'https://www.facebook.com/messages'],
    ];
    const reponses = [
      'Bonjour, votre annonce est-elle toujours disponible ? Merci !',
      'Bonjour, serait-il possible de venir voir l’article ? Je peux me déplacer.',
      'Bonjour, votre prix est-il négociable si je viens rapidement ?',
      'Bonjour, pouvez-vous m’envoyer des photos supplémentaires et la facture si vous l’avez ? Merci !',
    ];
    const etatMsg = lire('searchee-messagerie', {});
    if (Array.isArray(etatMsg.reponses))
      etatMsg.reponses.slice(0, 4).forEach((r, i) => { if (r) reponses[i] = String(r); });
    return `<details class="x-mt20"><summary class="x-summary">Messagerie Searchee</summary>
      <p class="aide">Vos conversations restent sur la plateforme : Searchee ouvre la
      messagerie officielle, dans l’application de la plateforme si elle est installée sur votre
      téléphone, sinon dans votre navigateur par défaut.
      <strong>Aucun mot de passe n’est demandé ni conservé.</strong> Searchee ne lit pas vos
      conversations privées à votre place et n’envoie <strong>jamais</strong> de lui-même :
      réponse préparée ci-dessous, vous copiez ou vous ouvrez la conversation, vous relisez,
      et <strong>vous cliquez vous-même sur Envoyer</strong> sur le site.
      Avertissement : les envois en masse ou le copier-coller répété peuvent entraîner le blocage de
      votre compte par la plateforme ; envoyez vos messages un par un, de manière naturelle.</p>
      <div class="extras-ligne">${boites.map(([nom, url]) =>
        `<a class="extras-btn" data-x-compte="${esc(nom)}" href="${url}" target="_blank" rel="noopener noreferrer">${nom}${(etatMsg.comptes || []).includes(nom) ? ' ✓' : ''}</a>`).join('')}</div>
      <label>Réponse préparée (modifiable, jamais envoyée automatiquement)</label>
      <div class="extras-ligne">${reponses.map((r, i) =>
        `<button type="button" class="extras-btn" data-x-reponse="${i}">Réponse ${i + 1}</button>`).join('')}</div>
      <textarea id="x-message-prepare" rows="3">${esc(etatMsg.texte || reponses[0])}</textarea>
      <div class="extras-ligne"><button type="button" class="extras-btn" id="x-messagerie-unifiee">Ouvrir ma messagerie dans Searchee</button><button type="button" class="extras-btn" id="x-copier-message">Copier le message</button></div>
      </details>`;
  }

  /* ---------- panneau Extras (personnalisation + outils) ---------- */
  function ouvrirExtras() {
    if (!estPlusLocal()) { // Personnaliser est réservé à Searchee Plus
      if (window.SearcheePlus?.exiger) window.SearcheePlus.exiger('La personnalisation');
      else toast('La personnalisation fait partie de Searchee Plus.');
      return;
    }
    fermerPanneau();
    const rappels = lire(cleProfil('searchee-rappels'), []);
    const vendeurs = lire(cleProfil('searchee-vendeurs'), []);
    const p = panneau(`<h2>Personnaliser Searchee</h2>
      <h3 class="sous-titre-perso">Profil local</h3>
      <select id="x-profil">
        <option value="principal" ${X.profil === 'principal' ? 'selected' : ''}>Principal</option>
        <option value="famille" ${X.profil === 'famille' ? 'selected' : ''}>Maison</option>
        <option value="invite" ${X.profil === 'invite' ? 'selected' : ''}>Invité</option>
      </select>
      <h3 class="sous-titre-perso">Logo de l’application</h3>
      <div class="extras-logo-apercu" id="x-logo-apercu">
        ${X.logoRemix ? `<img src="${cheminLogo(X.logoRemix)}" alt="Logo choisi" width="72" height="72">
          <span><strong>${esc(LOGOS_REMIX[X.logoRemix - 1])}</strong><br>Appliqué dans l’application et sur l’icône de l’écran d’accueil / de l’extension.</span>`
          : '<span>Touchez un logo pour l’appliquer partout.</span>'}
      </div>
      <div class="extras-ligne" role="group" aria-label="Filtrer les logos">
        <button type="button" class="extras-btn" data-x-logo-filtre="tous">Tous (100)</button>
        <button type="button" class="extras-btn" data-x-logo-filtre="classique">Classiques</button>
        <button type="button" class="extras-btn" data-x-logo-filtre="3d">Matières 3D</button>
      </div>
      <div class="extras-logos" role="listbox" aria-label="Choisir le logo de l’application">
        ${LOGOS_REMIX.map((nom, i) => `<button type="button" class="extras-logo-choix" data-x-logo-remix="${i + 1}" data-x-logo-groupe="${i < 50 ? 'classique' : '3d'}"
          aria-pressed="${X.logoRemix === i + 1}" aria-label="Logo ${esc(nom)}" title="${esc(nom)}">
          <img src="${cheminLogo(i + 1, 48)}" alt="" width="48" height="48" loading="lazy"></button>`).join('')}
      </div>
      <p class="aide">Sur l’écran d’accueil du téléphone, c’est le logo exact choisi qui
      s’applique (les 100 logos sont disponibles). Pour ne pas vous faire quitter l’application,
      l’icône change lorsque vous quittez Searchee, pas pendant son utilisation.</p>
      <h3 class="sous-titre-perso">Thème complet</h3><p class="aide">Chaque thème existe en version claire et en version sombre : choisissez la variante ci-dessous.</p>
      <select id="x-fond"><option value="">Par défaut</option>
        ${Object.entries(THEMES).map(([v, th]) =>
          `<option value="${v}" ${X.fond === v ? 'selected' : ''}>${esc(th.nom)}</option>`).join('')}</select>
      <label><input type="checkbox" id="x-sombre-auto" ${X.sombreAuto ? 'checked' : ''} class="x-w-auto"> Sombre automatique selon l’heure</label>
      <div class="extras-ligne"><span>De</span><input type="time" id="x-sombre-debut" value="${esc(X.sombreDebut)}" class="x-w-auto">
        <span>à</span><input type="time" id="x-sombre-fin" value="${esc(X.sombreFin)}" class="x-w-auto"></div>
      <h3 class="sous-titre-perso">Son des notifications</h3>
      <div class="extras-ligne"><select id="x-son" class="x-w-auto">
        ${[['doux', 'Doux'], ['cloche', 'Cloche'], ['discret', 'Discret'], ['vif', 'Vif'], ['aucun', 'Aucun']].map(([v, l]) =>
          `<option value="${v}" ${X.son === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <button type="button" class="extras-btn" id="x-son-test">Écouter</button></div>
      ${rappels.length ? `<label>Rappels vendeurs</label>` + rappels.map((r) =>
        `<p>· ${esc(r.titre)} — ${esc(new Date(r.quand).toLocaleString('fr-FR'))}</p>`).join('') : ''}
      ${vendeurs.length ? `<label>Vendeurs contactés</label>` + vendeurs.slice(0, 10).map((v) =>
        `<p>· ${esc(v.nom || v.plateforme || 'Vendeur')} — ${esc(v.titre || '')} (${esc(new Date(v.t).toLocaleDateString('fr-FR'))})</p>`).join('') : ''}
      ${comptesHtml()}
      <div class="extras-barre-enregistrer">
        <button type="button" class="extras-btn" id="x-fermer-perso">Fermer</button>
      </div>
      <button type="button" class="extras-enregistrer-flottant" id="x-enregistrer-perso" hidden>Enregistrer les modifications</button>`);
    document.body.appendChild(p);
    /* 4.4.4 : un enregistrement ordinaire (thème, logo, profil, son)
       ne relance JAMAIS le sombre auto : il garde le clair/sombre
       actuel. Seuls les réglages du sombre auto l'appliquent. */
    const sauver = () => {
      if (lire('searchee-extras', {}).sombreAuto === false) X.sombreAuto = false;
      ecrire('searchee-extras', X); appliquerApparence();
    };
    const sauverAuto = () => { ecrire('searchee-extras', X); appliquerApparence(); sombreAuto(); };
    p.querySelector('#x-profil').addEventListener('change', (e) => { X.profil = e.target.value; sauver(); toast('Profil ' + e.target.selectedOptions[0].textContent + ' actif (notes, rappels et vendeurs séparés).'); });
    p.querySelectorAll('[data-x-logo-filtre]').forEach((b) => b.addEventListener('click', () => {
      const f = b.dataset.xLogoFiltre;
      p.querySelectorAll('[data-x-logo-remix]').forEach((c) => {
        c.style.display = (f === 'tous' || c.dataset.xLogoGroupe === f) ? '' : 'none';
      });
    }));
    /* 3.9.5 : le logo choisi n'est appliqué qu'après Enregistrer
       (évite tout changement d'icône pendant l'usage). */
    let logoEnAttente = null; // null = rien, 0 = origine, 1..100 = remix
    const apercu = p.querySelector('#x-logo-apercu');
    const btnEnregistrer = p.querySelector('#x-enregistrer-perso');
    const majAttente = () => {
      // 4.1.7 : le bouton flottant suit seulement quand le logo change.
      btnEnregistrer.hidden = logoEnAttente === null;
      btnEnregistrer.textContent = 'Enregistrer les modifications';
      p.querySelectorAll('[data-x-logo-remix]').forEach((c) =>
        c.setAttribute('aria-pressed', String((logoEnAttente ?? X.logoRemix) === Number(c.dataset.xLogoRemix))));
      if (logoEnAttente !== null && apercu) {
        apercu.innerHTML = logoEnAttente
          ? `<img src="${cheminLogo(logoEnAttente)}" alt="Logo choisi" width="72" height="72">
             <span><strong>${esc(LOGOS_REMIX[logoEnAttente - 1])}</strong><br>Choisi, pas encore appliqué : touchez « Enregistrer les modifications ».</span>`
          : '<span>Logo d’origine choisi, pas encore appliqué : touchez « Enregistrer le logo » en bas.</span>';
      }
    };
    const appliquerLogoEnAttente = () => {
      if (logoEnAttente === null) return false;
      X.logoRemix = logoEnAttente; logoEnAttente = null; sauver();
      if (!X.logoRemix) { try { window.SearcheePlus?.majIcone?.(); } catch {} }
      /* 4.1.9 : pas de toast logo (il s'affichait en énorme cercle
         par-dessus l'accueil). L'aperçu ci-dessous confirme déjà
         l'enregistrement, avec le bouton Voir sur l'écran d'accueil. */
      if (apercu) {
        let etat = '';
        try {
          const e = JSON.parse(window.SearcheeAndroid?.etatLanceur?.() || '{}');
          etat = e.enAttente ? '<br>Icône d’accueil : en attente d’application.'
            : '<br>Icône d’accueil : à jour.';
        } catch {}
        apercu.innerHTML = (X.logoRemix
          ? `<img src="${cheminLogo(X.logoRemix)}" alt="Logo choisi" width="72" height="72">
             <span><strong>${esc(LOGOS_REMIX[X.logoRemix - 1])}</strong><br>Enregistré et appliqué dans l’application.${etat}</span>`
          : `<span>Logo d’origine enregistré.${etat}</span>`)
          + (window.SearcheeAndroid?.voirAccueilLogo
            ? '<button type="button" class="extras-btn" id="x-voir-accueil">Voir sur l’écran d’accueil</button>' : '');
        apercu.querySelector('#x-voir-accueil')?.addEventListener('click',
          () => window.SearcheeAndroid.voirAccueilLogo());
      }
      return true;
    };
    p.querySelectorAll('[data-x-logo-remix]').forEach((b) => b.addEventListener('click', () => {
      /* Pas de toast non plus au choix : l'aperçu + le bouton
         Enregistrer flottant disent déjà quoi faire. */
      logoEnAttente = Number(b.dataset.xLogoRemix); majAttente();
    }));
    btnEnregistrer.addEventListener('click', () => {
      if (!appliquerLogoEnAttente()) toast('Rien de nouveau à enregistrer.');
      majAttente();
    });
    const quitterPerso = () => {
      if (logoEnAttente === null) { fermerPanneau(); return; }
      p.querySelector('.confirmation-reglages')?.remove();
      const c = document.createElement('div');
      c.className = 'confirmation-reglages';
      c.innerHTML = `<div class="confirmation-boite" role="alertdialog" aria-modal="true" aria-label="Logo non enregistré">
        <button type="button" class="reglages-fermer confirmation-croix" data-conf-rester aria-label="Fermer">✕</button>
        <h3>Logo non enregistré</h3>
        <p>Vous avez choisi un logo sans l’enregistrer. Souhaitez-vous l’appliquer avant de quitter ?</p>
        <button type="button" class="btn-principal" data-conf-enregistrer>Enregistrer</button>
        <button type="button" class="btn-secondaire" data-conf-jeter>Ne pas enregistrer</button>
        <button type="button" class="btn-passer-config" data-conf-rester>Rester</button>
      </div>`;
      p.appendChild(c);
      c.querySelectorAll('[data-conf-rester]').forEach((b) => b.addEventListener('click', () => c.remove()));
      c.querySelector('[data-conf-jeter]').addEventListener('click', () => { logoEnAttente = null; fermerPanneau(); });
      c.querySelector('[data-conf-enregistrer]').addEventListener('click', () => { appliquerLogoEnAttente(); fermerPanneau(); });
    };
    p.querySelector('#x-fermer-perso').addEventListener('click', quitterPerso);
    p.dataset.fermetureGardee = '1';
    p.addEventListener('click', (e) => { if (e.target === p) quitterPerso(); });
    p.querySelector('#x-fond').addEventListener('change', (e) => {
      /* 4.4.4 : changer de thème garde le clair/sombre d'avant,
         sombre reste sombre, clair reste clair. */
      const avantTheme = window.SearcheeTheme?.lire()
        || document.documentElement.dataset.theme || 'sombre';
      X.fond = e.target.value; sauver();
      if (document.documentElement.dataset.theme !== avantTheme)
        window.SearcheeTheme?.poser(avantTheme, false);
      appliquerApparence();
    });
    p.querySelector('#x-sombre-auto').addEventListener('change', (e) => { X.sombreAuto = e.target.checked; sauverAuto(); });
    p.querySelector('#x-sombre-debut').addEventListener('change', (e) => { X.sombreDebut = e.target.value; sauverAuto(); });
    p.querySelector('#x-sombre-fin').addEventListener('change', (e) => { X.sombreFin = e.target.value; sauverAuto(); });
    p.querySelector('#x-son').addEventListener('change', (e) => { X.son = e.target.value; sauver(); jouerSon(); });
    p.querySelector('#x-son-test').addEventListener('click', () => jouerSon());
  }

  /* ---------- visionneuse : note, rappel, QR ---------- */
  function enrichirVisionneuse() {
    const v = $('.visionneuse'); if (!v || v.hidden) return;
    const lienActuel = $('.visionneuse-voir', v)?.href || '';
    const ancien = $('.extras-vision', v);
    if (ancien && ancien.dataset.lien === lienActuel) return;
    ancien?.remove();
    const lien = $('.visionneuse-voir', v)?.href || '';
    if (!lien) return;
    const titre = $('.visionneuse-titre', v)?.textContent || '';
    const prixTexte = $('.visionneuse-prix', v)?.textContent || '';
    const montant = window.SearcheeMoteur?.prixFr(prixTexte) ?? NaN;
    const notes = lire(cleProfil('searchee-notes'), {});
    const bloc = document.createElement('div'); bloc.className = 'extras-vision'; bloc.dataset.lien = lien;
    bloc.innerHTML = `
      <label>Ma note sur cette annonce</label>
      <textarea rows="2" placeholder="Exemple : demander la facture, négocier à 80 €…">${esc(notes[lien] || '')}</textarea>
      <div class="extras-ligne">
        <button type="button" class="extras-btn" data-x-qr>QR code</button>
        <button type="button" class="extras-btn" data-x-rappel>Me rappeler de relancer</button>
        <select data-x-rappel-delai class="x-w-auto"><option value="1">demain</option><option value="2">dans 2 jours</option><option value="7">dans 1 semaine</option></select>
      </div>
      <div class="extras-ligne" data-x-infos></div>
      <div class="extras-ligne">
        <button type="button" class="extras-btn" data-x-checklist-achat>Liste de vérification d’achat</button>
        <button type="button" class="extras-btn" data-x-traduire>Traduire le titre</button>
        <button type="button" class="extras-btn" data-x-vocal>Message vocal du vendeur en texte</button>
        <label class="extras-btn x-m0">Scanner une étiquette<input type="file" accept="image/*" capture="environment" data-x-etiquette hidden></label>
      </div>
      <p class="aide" data-x-resultat></p>`;
    $('.visionneuse-infos', v)?.appendChild(bloc);
    bloc.querySelector('textarea').addEventListener('change', (e) => {
      const n = lire(cleProfil('searchee-notes'), {});
      if (e.target.value.trim()) n[lien] = e.target.value.trim(); else delete n[lien];
      ecrire(cleProfil('searchee-notes'), n); toast('Note enregistrée sur cet appareil.');
    });
    bloc.querySelector('[data-x-qr]').addEventListener('click', () => ouvrirQR(lien));
    bloc.querySelector('[data-x-rappel]').addEventListener('click', () => {
      const jours = Number(bloc.querySelector('[data-x-rappel-delai]').value);
      const rappels = lire(cleProfil('searchee-rappels'), []);
      rappels.push({ titre, url: lien, quand: Date.now() + jours * 86400000, fait: false });
      ecrire(cleProfil('searchee-rappels'), rappels);
      toast('Rappel enregistré : relancer le vendeur ' + (jours === 1 ? 'demain' : `dans ${jours} jours`) + '.');
    });
    // 3.4.0 infos annonce : déplacement, CO2, garantie, prix kilo, vendeur
    (() => {
      const zone = bloc.querySelector('[data-x-infos]'); if (!zone) return;
      const infos = [];
      const kmMatch = (document.querySelector('.visionneuse')?.textContent || '').match(/(\d+(?:[.,]\d+)?)\s*km/);
      if (kmMatch && !isNaN(montant)) {
        const km = parseFloat(kmMatch[1].replace(',', '.'));
        const cout = km * 2 * 0.25, co2 = km * 2 * 0.12;
        infos.push(km <= 15 ? 'Vaut le déplacement (proche)'
          : cout < montant * 0.2 ? 'Vaut le déplacement si l’annonce est sûre'
          : 'Déplacement cher par rapport au prix');
        infos.push(`trajet ≈ ${prix(cout)} · CO₂ ≈ ${co2.toFixed(1)} kg`);
      } else infos.push('Distance inconnue : indiquez votre position pour « vaut le déplacement » et le CO₂');
      const texteV = document.querySelector('.visionneuse')?.textContent || '';
      infos.push(/garantie/i.test(texteV) ? 'Garantie mentionnée : demandez la preuve'
        : 'Garantie non mentionnée');
      const pk = prixKiloLitre({ titre, prix: isNaN(montant) ? null : montant });
      if (pk) infos.push('Prix au kilo/litre : ' + pk);
      infos.push(/répond (vite|rapidement)|repond vite|très réactif/i.test(texteV)
        ? 'Vendeur qui répond vite (signal lu dans l’annonce)'
        : 'Vitesse de réponse du vendeur non prouvée');
      zone.innerHTML = infos.map(i => `<span class="extras-btn x-cursor-default">${esc(i)}</span>`).join('');
    })();
    const resultatX = (txt) => { const z = bloc.querySelector('[data-x-resultat]'); if (z) z.textContent = txt; };
    bloc.querySelector('[data-x-checklist-achat]')?.addEventListener('click', async () => {
      const texte = 'Liste de vérification d’achat\n- État réel et défauts en photo\n- Facture / garantie\n- Accessoires inclus\n- Prix et trajet\n- Rendez-vous en lieu sûr, paiement sur place\n- Tester avant de payer';
      try { await navigator.clipboard.writeText(texte); toast('Liste de vérification d’achat copiée.'); } catch { resultatX(texte); }
    });
    bloc.querySelector('[data-x-traduire]')?.addEventListener('click', () =>
      resultatX('Titre traduit (mots courants) : ' + traduireTitre(titre)));
    bloc.querySelector('[data-x-vocal]')?.addEventListener('click', () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { resultatX('Dictée vocale non disponible sur cet appareil/navigateur.'); return; }
      const rec = new SR(); rec.lang = 'fr-FR'; rec.interimResults = false;
      resultatX('Écoute en cours… parlez, le texte ira dans votre note.');
      rec.onresult = (e) => {
        const txt = e.results[0][0].transcript;
        const ta = bloc.querySelector('textarea');
        if (ta) { ta.value = (ta.value ? ta.value + ' ' : '') + txt; ta.dispatchEvent(new Event('change')); }
        resultatX('Texte ajouté à votre note : ' + txt);
      };
      rec.onerror = () => resultatX('Dictée interrompue, réessayez.');
      rec.start();
    });
    bloc.querySelector('[data-x-etiquette]')?.addEventListener('change', async (e) => {
      const fichier = e.target.files[0]; if (!fichier) return;
      if ('BarcodeDetector' in window) {
        try {
          const bmp = await createImageBitmap(fichier);
          const codes = await new BarcodeDetector().detect(bmp);
          if (codes.length) { resultatX('Étiquette lue : ' + codes.map(c => c.rawValue).join(', ')); return; }
        } catch {}
      }
      resultatX('Code non lu sur cette photo : rapprochez-vous, avec une lumière nette, ou utilisez la recherche par photo.');
    });
    // Historique vendeurs : noté quand un message préparé est demandé.
    $('.visionneuse-message', v)?.addEventListener('click', () => {
      const vendeurs = lire(cleProfil('searchee-vendeurs'), []);
      if (!vendeurs.some((x) => x.url === lien && Date.now() - x.t < 86400000)) {
        vendeurs.unshift({ titre, url: lien, plateforme: new URL(lien).hostname.replace('www.', ''), t: Date.now() });
        ecrire(cleProfil('searchee-vendeurs'), vendeurs.slice(0, 100));
      }
    }, { once: true });
  }

  /* ---------- rappels échus ---------- */
  function verifierRappels() {
    const rappels = lire(cleProfil('searchee-rappels'), []);
    let change = false;
    for (const r of rappels) {
      if (!r.fait && r.quand <= Date.now()) {
        r.fait = true; change = true; jouerSon();
        toast('Relancer le vendeur : ' + r.titre);
        try { window.SearcheeAndroid?.notifier?.('Relancer le vendeur', r.titre); } catch {}
        if (window.Notification?.permission === 'granted')
          new Notification('Searchee — relancer le vendeur', { body: r.titre });
      }
    }
    if (change) ecrire(cleProfil('searchee-rappels'), rappels);
  }

  /* ---------- raccourcis clavier ---------- */
  document.addEventListener('keydown', (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
    const k = e.key.toLowerCase();
    if (k === '/') { e.preventDefault(); $('#q')?.focus(); }
    else if (k === 'f') $('[data-voir-favoris]')?.click();
    else if (k === 'p') $('[data-voir-panier]')?.click();
    else if (k === 'j') location.href = 'annonces-du-jour.html';
    else if (k === 'n') document.querySelector('[data-mode-neuf], .btn-neuf')?.click();
    else if (k === '?') ouvrirExtras();
    else if (k === 'escape') fermerPanneau();
  });

  /* ---------- clics globaux extras ---------- */
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-extras-ouvrir]')) ouvrirExtras();
    if (e.target.closest('[data-extras-fermer]')) fermerPanneau();
    const qr = e.target.closest('[data-extras-qr]');
    if (qr) ouvrirQR(qr.dataset.extrasQr);
    const copier = e.target.closest('[data-extras-copier]');
    if (copier) navigator.clipboard?.writeText(copier.dataset.extrasCopier).then(() => toast('Lien copié.'));
  });

  function boutonExtras() {
    if (/analyser|remplir|messagerie|surveillance/.test(location.pathname)) return;
    if ($('[data-extras-ouvrir]')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'extras-btn'; b.dataset.extrasOuvrir = '';
    b.textContent = estPlusLocal() ? 'Personnaliser' : 'Personnaliser · Plus';
    b.title = 'Thèmes, logo, profil';
    const ancre = $('[data-parametres]')?.parentElement || document.querySelector('header') || document.body;
    ancre.appendChild(b);
  }

  function init() {
    appliquerApparence(); sombreAuto(); boutonExtras();
    new MutationObserver(() => appliquerApparence())
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme','data-mode'] }); carteAccueil(); verifierRappels(); pousserWidgets();
    setInterval(() => { if (!document.hidden) { sombreAuto(); verifierRappels(); enrichirVisionneuse(); } }, 60000);
    new MutationObserver(() => enrichirVisionneuse())
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.SearcheeExtras = { THEMES, LOGOS_REMIX, cheminLogo, ouvrirExtras, ouvrirQR, exporterFavoris, affaireDuJour, jouerSon, predictionBaisse, carteChaleurVilles, comparerNeufOccasion, economies, doublons, prixKiloLitre, traduireTitre, estimationTransportMeuble, pousserWidgets };
})();
