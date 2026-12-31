/* Searchee — client du serveur gratuit (Cloudflare Workers + D1).
   Adresse du serveur déployé intégrée par défaut ; un réglage
   admin peut la remplacer sur un appareil. Repli local si le
   serveur ne répond pas.
   Avec serveur : appareils nommés Plus Famille, réglages poussés
   (bannière, coupe-circuit, version minimale), prix collectif,
   corrections modérées, surveillance de baisse de prix entre
   utilisateurs, anti-arnaque modéré, synchro, parrainage/promos,
   gestion Plus Famille, affaires par ville, support dans l'appli,
   santé anonyme, recherches sans résultat agrégées, outils admin.
   Repli hors-ligne : aucune attente bloquante, le local décide si
   le serveur ne répond pas ; chaque appel rend null en cas d'échec.
   Comptes facultatifs (email ou aucun compte) : tout passe par les
   clés. Le serveur ne visite jamais les plateformes, ne lit aucun
   mot de passe, et les relances email restent manuelles. */
(() => {
  'use strict';
  const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  /* ================================================================
     ADRESSE DU SERVEUR DÉPLOYÉ — valeur par défaut de l'application
     et de l'extension. Un réglage admin (Tout gérer → Adresse du
     serveur) remplace cette valeur sur l'appareil où il est posé ;
     le vider ou poser une adresse invalide revient à cette adresse
     par défaut. Aucun secret dans ce fichier.
     ================================================================ */
  const ADRESSE_SERVEUR_DEFAUT = 'https://searchee.searchee-itzzz.workers.dev';

  /* Validation d'une adresse serveur : https obligatoire, hôte réel
     avec un point (workers.dev ou domaine), ni identifiants, ni
     paramètres, ni chemin. Rend l'origine normalisée, ou '' si
     l'adresse est vide ou invalide (alors aucun appel ne part). */
  function validerAdresseServeur(adresse) {
    const brute = String(adresse || '').trim();
    if (!brute) return '';
    let u;
    try { u = new URL(brute); } catch { return ''; }
    if (u.protocol !== 'https:' || u.username || u.password
        || u.search || u.hash) return '';
    if (!u.hostname.includes('.') || u.hostname === 'localhost') return '';
    if (u.pathname !== '/' && u.pathname !== '') return '';
    return u.origin;
  }
  const base = () => {
    const reglee = String(lire('searchee-serveur-url', '') || '').trim();
    return validerAdresseServeur(reglee) || validerAdresseServeur(ADRESSE_SERVEUR_DEFAUT);
  };
  const surface = () => window.SearcheeAndroid ? 'mobile'
    : (typeof location !== 'undefined' && location.protocol.includes('extension'))
      ? 'extension' : 'web';
  const versionActuelle = () => String(window.SearcheePlus?.VERSION || '');
  const cleActuelle = () => window.SearcheePlus?.cleExtensionActuelle?.() || '';
  const appareilActuel = () => window.SearcheePlus?.appareilId?.() || '';

  async function appel(chemin, corps, delai = 4000, entetes) {
    if (!base()) return null;
    try {
      const ctrl = new AbortController();
      const minuteur = setTimeout(() => ctrl.abort(), delai);
      const r = await fetch(base() + chemin, {
        method: corps ? 'POST' : 'GET',
        headers: { 'content-type': 'application/json', ...(entetes || {}) },
        body: corps ? JSON.stringify(corps) : undefined,
        signal: ctrl.signal });
      clearTimeout(minuteur);
      return await r.json().catch(() => null);
    } catch { return null; } // hors-ligne : repli local, rien ne casse
  }
  /* Appels admin : code re-saisi dans l'interface, passé en en-tête,
     jamais conservé ici ni ailleurs. */
  const appelAdmin = (chemin, corps, codeAdmin) =>
    appel(chemin, corps, 8000, { 'x-admin-code': String(codeAdmin || '') });

  async function signalerUsage(cle, charge) {
    if (!base() || !cle) return;
    const abonne = lire('searchee-abonne', {});
    const r = await appel('/api/cles/activer', {
      cle, appareil: appareilActuel(), surface: surface(),
      nomAppareil: nomAppareilLocal(), version: versionActuelle(),
      email: abonne.email || '', consentement: !!abonne.consentement });
    if (r?.jetonAdmin) ecrire('searchee-admin-jeton-appareil', r.jetonAdmin);
    if (r && !r.ok && (r.raison === 'connexion-refusee' || r.raison === 'abus-connexions'))
      bandeauServeur('connexion-admin', r.message
        || 'Nouvelle connexion admin limitée : trop de nouveaux appareils en peu de temps.');
    if (r && !r.ok && (r.raison === 'bannie' || r.raison === 'appareils')) {
      // Le serveur a constaté le partage/ban entre appareils : appliquer ici.
      window.SearcheePlus?.appliquerBanServeur?.(cle, r.message || 'Clé bloquée par le serveur.');
      window.SearcheePlus?.ouvrirPanneauBanni?.();
    }
  }

  /* ---------- réglages poussés : bannière, coupe-circuit, version min ----------
     /api/config rend la config (éventuellement sous .config), dont
     coupeCircuit (tableau de noms de fonctions désactivées),
     versionMin et banniere (objet ou JSON). La dernière config reçue
     est gardée localement : le coupe-circuit vaut aussi hors-ligne. */
  const configServeur = () => lire('searchee-config-serveur', {}) || {};
  const normFonction = (s) => String(s || '').normalize('NFD')
    .replace(/[̀-ͯ]/g, '').toLowerCase().trim()
    .replace(/[\s_]+/g, '-');
  const ALIAS_COUPE = {
    'messagerie': ['messagerie', 'messages'],
    'photo': ['photo', 'recherche-photo', 'photo-recherche'],
    'recherche-poussee': ['recherche-poussee', 'recherchepoussee', 'poussee'],
  };
  function fonctionsCoupees() {
    const brut = configServeur().coupeCircuit ?? configServeur().fonctionsDesactivees;
    let liste = [];
    if (Array.isArray(brut)) liste = brut;
    else if (typeof brut === 'string') {
      try { const p = JSON.parse(brut); if (Array.isArray(p)) liste = p; }
      catch { liste = brut.split(','); }
    }
    return liste.map(normFonction).filter(Boolean);
  }
  function fonctionCoupee(nom) {
    if (!base()) return false; // sans serveur : comportement local inchangé
    const coupees = fonctionsCoupees();
    if (!coupees.length) return false;
    const alias = ALIAS_COUPE[normFonction(nom)] || [normFonction(nom)];
    return alias.some((a) => coupees.includes(a));
  }
  /* Masque les entrées des fonctions coupées (en plus des gardes au
     clic dans app.js/extras.js). Ne révèle jamais une fonction Plus :
     on ne fait qu'ajouter une classe de masquage. */
  const SELECTEURS_COUPE = {
    'messagerie': ['.menu-android a[href*="messagerie"]',
      '[data-menu-action="messagerie"]', '#btn-messagerie',
      '[data-messagerie-searchee]', '#x-messagerie-unifiee'],
    'photo': ['#btn-photo', '[data-menu-action="photo"]'],
    'recherche-poussee': ['#btn-recherche-poussee'],
  };
  function appliquerCoupeCircuit() {
    if (typeof document === 'undefined') return;
    for (const [fonction, selecteurs] of Object.entries(SELECTEURS_COUPE)) {
      const coupee = fonctionCoupee(fonction);
      for (const sel of selecteurs)
        document.querySelectorAll(sel).forEach((el) =>
          el.classList.toggle('serveur-coupe', coupee));
    }
  }
  const comparerVersions = (a, b) => {
    const pa = String(a || '').split('.').map((n) => parseInt(n, 10) || 0);
    const pb = String(b || '').split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
    }
    return 0;
  };
  function bandeauServeur(id, texte, empreinteFermeture, action) {
    if (typeof document === 'undefined' || !document.body) return;
    if (document.querySelector('[data-bandeau-serveur="' + id + '"]')) return;
    if (empreinteFermeture
        && (lire('searchee-bandeau-ferme-' + id, '') === empreinteFermeture
          || (id === 'banniere'
            && lire('searchee-banniere-fermee', '') === empreinteFermeture))) return;
    const el = document.createElement('div');
    el.dataset.bandeauServeur = id;
    el.className = 'banniere-serveur';
    const txt = document.createElement('span'); txt.className = 'banniere-serveur-texte'; txt.textContent = texte;
    const fermer = document.createElement('button'); fermer.type = 'button';
    fermer.className = 'banniere-serveur-croix';
    fermer.textContent = '✕'; fermer.setAttribute('aria-label', 'Fermer ce message');
    fermer.addEventListener('click', () => {
      if (empreinteFermeture)
        ecrire('searchee-bandeau-ferme-' + id, empreinteFermeture);
      el.remove();
    });
    if (action?.libelle && action?.fn) {
      const bouton = document.createElement('button'); bouton.type = 'button';
      bouton.className = 'banniere-serveur-action'; bouton.textContent = action.libelle;
      bouton.addEventListener('click', () => action.fn(bouton));
      const jauge=document.createElement('div');jauge.className='banniere-serveur-jauge';jauge.hidden=true;
      jauge.setAttribute('role','progressbar');jauge.setAttribute('aria-label','Progression de la mise à jour');
      jauge.setAttribute('aria-valuemin','0');jauge.setAttribute('aria-valuemax','100');jauge.setAttribute('aria-valuenow','0');
      const barre=document.createElement('div');barre.className='banniere-serveur-jauge-barre';jauge.appendChild(barre);
      bouton._jauge=jauge;bouton._barre=barre;
      el.append(txt, bouton, fermer, jauge);
    } else el.append(txt, fermer);
    document.body.prepend(el);
  }
  function afficherBanniereServeur() { // promos/événements/message à tous
    const cfg = configServeur();
    let b = cfg.banniere || null;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
    if (!b || b.actif === false || !b.texte) return;
    if (b.fin && Date.now() > b.fin) return;
    bandeauServeur('banniere', (b.titre ? b.titre + ' — ' : '') + b.texte,
      (b.titre || '') + '|' + b.texte);
  }
  function afficherVersionMin() { /* 4.9.13 : plus de bandeau doublon,
       verifierMiseAJour() affiche le seul bandeau court. */ }
  /* ---------- Mise à jour : un clic, rien à saisir ----------
     Bandeau court « Nouvelle version X disponible. » + bouton
     « Mettre à jour ». Si Searchee est installée, la mise à jour
     part directement : aucune preuve d'achat, aucune référence,
     aucun blabla. Android : téléchargement + installation dans
     l'application. Extension : téléchargement direct du zip. */
  function majJauge(bouton,pourcent,libelle){
    if(!bouton)return;const p=Math.max(0,Math.min(100,Math.round(pourcent||0)));
    if(bouton._jauge){bouton._jauge.hidden=false;bouton._jauge.setAttribute('aria-valuenow',String(p));}
    if(bouton._barre)bouton._barre.style.width=p+'%';
    bouton.textContent=(libelle||'Téléchargement')+'… '+p+' %';
  }
  async function telechargerMiseAJour(bouton) {
    if (bouton) { bouton.disabled = true; majJauge(bouton,2,'Préparation'); }
    const acces = lire('searchee-acces-application', null) || {};
    const abo = lire('searchee-abo-stripe', null) || {};
    const r = await appel('/api/vente/mise-a-jour/autoriser',
      { surface: surface() === 'extension' ? 'extension' : 'app',
        installee: true,
        version: versionActuelle(),
        session_id: acces.session_id || abo.session_id || '',
        preuve: acces.preuve || abo.jeton_gestion || '',
        cle: window.SearcheePlus?.cleMaj?.() || '',
        jeton_admin: lire('searchee-admin-jeton-appareil', ''),
        appareil: appareilActuel(),
        preuve_maj: lire('searchee-preuve-maj', '') }, 8000);
    if (!r?.ok || !r.telechargement) {
      if (bouton) { bouton.disabled = false; bouton.textContent = 'Mettre à jour'; if(bouton._jauge)bouton._jauge.hidden=true; }
      bandeauServeur('mise-a-jour-refus',
        r?.message || 'Mise à jour impossible. Réessayez.');
      return r;
    }
    if (r.preuve_maj) ecrire('searchee-preuve-maj', r.preuve_maj);
    if (window.SearcheeAndroid?.installerMiseAJour) {
      majJauge(bouton,5,'Téléchargement');
      const surProgression=(e)=>{const p=Number(e.detail?.pourcent);if(Number.isFinite(p))majJauge(bouton,p,p>=100?'Installation':'Téléchargement');};
      window.addEventListener('searchee-maj-progression',surProgression);
      window.SearcheeAndroid.installerMiseAJour(r.telechargement);
    } else if (window.fetch && window.ReadableStream) {
      try{
        const rep=await fetch(r.telechargement);if(!rep.ok||!rep.body)throw new Error('dl');
        const total=Number(rep.headers.get('content-length'))||0;const lecteur=rep.body.getReader();const morceaux=[];let recu=0;
        for(;;){const {done,value}=await lecteur.read();if(done)break;morceaux.push(value);recu+=value.length;
          majJauge(bouton,total?recu/total*100:Math.min(95,recu/30000),'Téléchargement');}
        const blob=new Blob(morceaux);const a=document.createElement('a');a.href=URL.createObjectURL(blob);
        a.download=surface()==='extension'?'searchee-extension.zip':'Searchee.apk';
        document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
        majJauge(bouton,100,'Téléchargé');
        if(surface()==='extension')bandeauServeur('mise-a-jour-lancee','Téléchargée : décompressez-la dans chrome://extensions.');
      }catch(e){ if(bouton){bouton.disabled=false;bouton.textContent='Mettre à jour';if(bouton._jauge)bouton._jauge.hidden=true;} }
    } else {
      const a = document.createElement('a');
      a.href = r.telechargement;
      a.download = surface() === 'extension'
        ? 'searchee-extension.zip' : 'Searchee.apk';
      document.body.appendChild(a); a.click(); a.remove();
      if (bouton) bouton.textContent = 'Téléchargé';
      if (surface() === 'extension')
        bandeauServeur('mise-a-jour-lancee',
          'Téléchargée : décompressez-la dans chrome://extensions.');
    }
    return r;
  }
  async function verifierMiseAJour() {
    const actuelle = versionActuelle();
    if (!base() || !actuelle) return null;
    const r = await appel('/api/version?surface='
      + encodeURIComponent(surface() === 'extension' ? 'extension' : 'app')
      + '&version=' + encodeURIComponent(actuelle));
    if (!r?.ok || !r.mise_a_jour_disponible) return r;
    /* Pas de fermeture définitive : fermé maintenant, reproposé à
       la prochaine ouverture tant que la version n'est pas installée. */
    bandeauServeur('mise-a-jour',
      'Nouvelle version ' + r.version_actuelle + ' disponible.', null,
      { libelle: 'Mettre à jour', fn: telechargerMiseAJour });
    return r;
  }
  async function synchroniserConfig() {
    const r = await appel('/api/config');
    if (!r) { appliquerCoupeCircuit(); return null; }
    const cfg = { ...((r.config && typeof r.config === 'object') ? r.config : {}),
      ...(r.banniere !== undefined ? { banniere: r.banniere } : {}),
      ...(r.fonctionsDesactivees !== undefined
        ? { coupeCircuit: r.fonctionsDesactivees } : {}),
      ...(r.versionMin !== undefined ? { versionMin: r.versionMin } : {}),
      ...(r.versionActuelle !== undefined ? { versionActuelle: r.versionActuelle } : {}) };
    const evenements = r.evenements || cfg.evenements;
    if (Array.isArray(evenements) && evenements.length)
      ecrire('searchee-evenements', evenements);
    if (cfg && Object.keys(cfg).length)
      ecrire('searchee-config-serveur', cfg);
    appliquerCoupeCircuit();
    afficherBanniereServeur();
    afficherVersionMin();
    return r;
  }
  async function synchroniserAbonne() {
    const a = lire('searchee-abonne', null);
    if (!a?.email) return;
    await appel('/api/abonnes', a);
  }

  /* ---------- appareils nommés (Plus Famille) ----------
     Enregistrer/renommer : POST /api/appareils {cle, appareil, nom}.
     Liste : POST /api/appareils/liste {cle}.
     Libérer un emplacement : POST /api/appareils/liberer {cle, appareil}. */
  const nomAppareilLocal = () => String(lire('searchee-appareil-nom', '') || '')
    || (surface() === 'mobile' ? 'Mon téléphone'
      : surface() === 'extension' ? 'Mon ordinateur' : 'Mon appareil');
  async function enregistrerAppareil(nom, appareil) {
    const cle = cleActuelle();
    if (!base() || !cle) return null;
    const nomFinal = String(nom || nomAppareilLocal()).slice(0, 60);
    if (!appareil || appareil === appareilActuel())
      ecrire('searchee-appareil-nom', nomFinal);
    return appel('/api/appareils',
      { cle, appareil: appareil || appareilActuel(), nom: nomFinal });
  }
  const listeAppareils = () => cleActuelle()
    ? appel('/api/appareils', { cle: cleActuelle() }) : Promise.resolve(null);
  const libererAppareil = (appareil) => cleActuelle() && appareil
    ? appel('/api/appareils/liberer', { cle: cleActuelle(), appareil })
    : Promise.resolve(null);

  /* ---------- synchro téléphone ↔ ordinateur (sobre) ----------
     Favoris, panier, enregistrés, alertes, réglages, intérêts ;
     jamais la messagerie. Envoi seulement si quelque chose a changé. */
  const DONNEES_SYNC = ['searchee-favoris', 'searchee-panier', 'searchee-enregistres',
    'searchee-alertes', 'searchee-reglages', 'searchee-interets'];
  async function synchroniserTout() {
    if (!base() || !cleActuelle()) return null;
    const donnees = {}; const empreintes = lire('searchee-sync-empreintes', {});
    DONNEES_SYNC.forEach((k) => { const v = lire(k, null); if (v === null) return;
      const txt = JSON.stringify(v); let h = 0;
      for (let i = 0; i < txt.length; i++) h = (h * 31 + txt.charCodeAt(i)) | 0;
      if (empreintes[k] !== h) { donnees[k] = v; empreintes[k] = h; } });
    if (!Object.keys(donnees).length && lire('searchee-sync-faite', false)) return null;
    ecrire('searchee-sync-empreintes', empreintes); ecrire('searchee-sync-faite', true);
    const r = await appel('/api/synchro', { cle: cleActuelle(), donnees, maj: Date.now() });
    if (r?.donnees) Object.entries(r.donnees).forEach(([k, v]) => {
      if (DONNEES_SYNC.includes(k)) ecrire(k, v); });
    return r;
  }

  /* ---------- prix collectif, corrections, anti-arnaque ---------- */
  const prixPartage = (produit, prix, etat, ville) =>
    appel('/api/prix', { produit, prix, etat, ville });
  const correctionsPartagees = async () => {
    const r = await appel('/api/corrections');
    if (r?.corrections) ecrire('searchee-corrections-serveur', r.corrections);
    return r;
  };
  const proposerCorrection = (motif, destination) =>
    appel('/api/corrections', { motif, destination, cle: cleActuelle() || undefined });
  const signaler = (type, cible, detail, contexte = {}) =>
    appel('/api/signalements', { type, cible, detail, ...contexte,
      cle: cleActuelle() || undefined });
  /* 4.8.0 : signalement structuré -> analyse serveur en arrière-plan,
     connaissance contextualisée, retour immédiat si elle est active.
     Les connaissances actives sont ensuite relues périodiquement :
     une erreur corrigée chez un utilisateur ne se répète pas chez les
     autres, sans mise à jour de l'application. */
  const signalerApprentissage = async (contexte = {}) => {
    const r = await appel('/api/corrections',
      { ...contexte, cle: cleActuelle() || undefined }, 6000);
    if (r?.corrections) ecrire('searchee-corrections-serveur', r.corrections);
    return r;
  };
  const vendeursSignales = async () => {
    const r = await appel('/api/vendeurs-signales');
    const liste = r?.vendeurs || r?.liste || (Array.isArray(r) ? r : null);
    if (Array.isArray(liste)) ecrire('searchee-vendeurs-signales', liste);
    return r;
  };

  /* ---------- alerte baisse de prix entre utilisateurs ----------
     Le serveur ne visite aucune plateforme : on lui dit « je surveille
     ce favori » et « j'ai vu ce lien à ce prix », il rapproche. */
  const surveillerPrix = (url, prix, titre) => (base() && cleActuelle() && url)
    ? appel('/api/favoris/surveiller', { cle: cleActuelle(), url, prix, titre: titre || '' })
    : Promise.resolve(null);
  const signalerPrixVu = (url, prix) => {
    if (!base() || !url || !(Number(prix) > 0)) return Promise.resolve(null);
    // Dédoublonnage local : même lien + même prix, une fois par jour.
    const cleJour = new Date().toISOString().slice(0, 10);
    const empreinte = cleJour + '|' + url + '|' + prix;
    const deja = lire('searchee-prix-signales', []);
    if (deja.includes(empreinte)) return Promise.resolve(null);
    ecrire('searchee-prix-signales', [...deja.slice(-99), empreinte]);
    return appel('/api/prix-lien', { url, prix });
  };

  /* ---------- parrainage, promos, Plus Famille, ville ---------- */
  const parrainage = (charge) =>
    appel('/api/parrainage', { cle: cleActuelle() || undefined, ...(charge || {}) });
  const utiliserPromoServeur = (code) => code
    ? appel('/api/codes/utiliser', { code, cle: cleActuelle() || undefined })
    : Promise.resolve(null);
  const inviterFamille = () => cleActuelle()
    ? appel('/api/famille/inviter', { cle: cleActuelle() }) : Promise.resolve(null);
  const rejoindreFamille = (code, nom) => code
    ? appel('/api/famille/rejoindre',
        { code, appareil: appareilActuel(), nom: nom || nomAppareilLocal() })
    : Promise.resolve(null);
  const membresFamille = () => cleActuelle()
    ? appel('/api/famille/membres', { cle: cleActuelle() }) : Promise.resolve(null);
  const retirerFamille = (membre) => cleActuelle() && membre
    ? appel('/api/famille/retirer', { cle: cleActuelle(), membre })
    : Promise.resolve(null);
  const transfererFamille = (email) => cleActuelle() && email
    ? appel('/api/famille/transferer', { cle: cleActuelle(), email })
    : Promise.resolve(null);
  /* Affaires près de chez soi : ville en gros grain seulement. */
  const affairesVille = (ville, affaire) =>
    appel('/api/affaires-ville', { ville: ville || '', ...(affaire || {}) });
  const annoncesJour = (annonce) => appel('/api/annonces-jour', annonce || {});
  const trouvailles = (recherche, titre, url) => titre
    ? appel('/api/trouvailles', { recherche, titre, url })
    : appel('/api/trouvailles?q=' + encodeURIComponent(recherche || ''));
  const enregistrerPush = (jeton, plateforme) =>
    appel('/api/push/jeton', { cle: cleActuelle(), jeton, plateforme });
  const notifications = () =>
    appel('/api/notifications?cle=' + encodeURIComponent(cleActuelle()));
  const recupererCle = (email, code) => code
    ? appel('/api/recuperation/valider', { email, code })
    : appel('/api/recuperation/demander', { email });

  /* ---------- support dans l'appli, santé anonyme, recherches vides ---------- */
  const envoyerSupport = (texte) => {
    const propre = String(texte || '').trim().slice(0, 2000);
    if (!base() || !propre) return Promise.resolve(null);
    return appel('/api/support', { cle: cleActuelle() || undefined,
      version: versionActuelle(), surface: surface(), texte: propre });
  };
  async function pingSante() { // une fois par jour, anonyme (ni clé ni appareil)
    if (!base()) return null;
    const jour = new Date().toISOString().slice(0, 10);
    if (lire('searchee-sante-dernier', '') === jour) return null;
    ecrire('searchee-sante-dernier', jour); // marqué avant l'appel : quota préservé
    return appel('/api/sante/evenement', { evenement:'ouverture', version: versionActuelle(), surface: surface() });
  }
  const recherchesVides = (mots) => {
    const propre = String(Array.isArray(mots) ? mots.join(' ') : (mots || ''))
      .trim().toLowerCase().slice(0, 120);
    if (!base() || propre.length < 2) return Promise.resolve(null);
    // Agrégé et anonyme ; dédoublonné ici pour ne pas compter 10 fois
    // le même affichage. Aucun historique personnel n'est envoyé.
    const jour = new Date().toISOString().slice(0, 10);
    const empreinte = jour + '|' + propre;
    const deja = lire('searchee-recherches-vides-envoyees', []);
    if (deja.includes(empreinte)) return Promise.resolve(null);
    ecrire('searchee-recherches-vides-envoyees', [...deja.slice(-49), empreinte]);
    return appel('/api/recherches-zero', { terme: propre });
  };


  /* ---------- connexions admin : appareils illimités + alerte ----------
     Chaque nouvel appareil qui se connecte avec la clé admin (secrète
     ou clé Admin générée) est signalé au serveur. Les autres appareils
     de ItZzz voient « Nouvelle connexion admin — Était-ce vous ? » avec
     Oui / Non. Aucune limite d'appareils ; seul l'abus en rafale
     (trop de nouveaux appareils en peu de temps) est limité. Le jeton
     d'appareil reçu du serveur sert à lire/répondre aux alertes sans
     re-saisir le code ; seule son empreinte est gardée côté serveur. */
  async function connexionAdmin(code) {
    if (!base() || !code) return null;
    const r = await appel('/api/admin/connexion',
      { appareil: appareilActuel(), surface: surface(),
        nomAppareil: nomAppareilLocal(), version: versionActuelle() },
      6000, { 'x-admin-code': String(code) });
    if (r?.jetonAdmin) ecrire('searchee-admin-jeton-appareil', r.jetonAdmin);
    if (r && !r.ok && r.message)
      bandeauServeur('connexion-admin', r.message);
    else if (r?.nouvelAppareil && !r?.premiereConnexion)
      bandeauServeur('connexion-admin',
        'Nouvelle connexion admin signalée : vos autres appareils vous demanderont de confirmer qu’il s’agissait bien de vous.');
    return r;
  }
  const deciderConnexionAdmin = (id, confirmer) =>
    appel('/api/admin/connexions/decider',
      { id, confirmer: !!confirmer, appareil: appareilActuel(),
        jeton: lire('searchee-admin-jeton-appareil', '') });
  function afficherAlertesAdmin(connexions) {
    if (typeof document === 'undefined' || !document.body) return;
    for (const c of connexions || []) {
      if (c.statut !== 'en-attente' || c.appareil === appareilActuel()) continue;
      const idBandeau = 'alerte-admin-' + c.id;
      if (document.querySelector('[data-bandeau-serveur="' + idBandeau + '"]')) continue;
      const el = document.createElement('div');
      el.dataset.bandeauServeur = idBandeau;
      el.className = 'banniere-serveur';
      const txt = document.createElement('span');
      const quand = c.premiere ? new Date(c.premiere).toLocaleString('fr-FR') : '';
      txt.textContent = 'Nouvelle connexion admin : ' + (c.nom || 'appareil')
        + ' (' + (c.surface || 'application') + (quand ? ', ' + quand : '')
        + '). Était-ce vous ?';
      const oui = document.createElement('button'); oui.type = 'button';
      oui.textContent = 'Oui, c’était moi';
      const non = document.createElement('button'); non.type = 'button';
      non.textContent = 'Non';
      oui.addEventListener('click', async () => {
        await deciderConnexionAdmin(c.id, true); el.remove(); });
      non.addEventListener('click', async () => {
        await deciderConnexionAdmin(c.id, false); el.remove();
        bandeauServeur('connexion-admin-refusee',
          'Connexion admin refusée : cet appareil ne pourra plus se connecter en tant qu’admin.'); });
      el.append(txt, oui, non); document.body.prepend(el);
    }
  }
  async function alertesAdmin() {
    const jeton = lire('searchee-admin-jeton-appareil', '');
    if (!base() || !jeton) return null;
    const r = await appel('/api/admin/connexions',
      { appareil: appareilActuel(), jeton });
    if (!r?.ok) return r;
    const mienne = (r.connexions || [])
      .find((c) => c.appareil === appareilActuel());
    if (mienne?.statut === 'refusee'
        && window.SearcheePlus?.adminActif?.()) {
      try { localStorage.removeItem('searchee-admin-libre');
        localStorage.setItem('searchee-plus', JSON.stringify({ statut: 'gratuit' })); } catch {}
      bandeauServeur('connexion-admin-refusee',
        'Cette connexion admin a été refusée : l’accès admin a été retiré sur cet appareil.');
    }
    afficherAlertesAdmin(r.connexions);
    return r;
  }
  // Alertes à l'ouverture puis toutes les 5 minutes tant que l'appli vit.
  if (typeof document !== 'undefined') {
    setTimeout(() => { alertesAdmin().catch(() => {}); }, 1800);
    setInterval(() => { if (!document.hidden) alertesAdmin().catch(() => {}); }, 900000);
  }

  /* ---------- admin (code re-saisi, en-tête x-admin-code) ---------- */
  const adminEmettreCle = (charge, codeAdmin) =>
    appelAdmin('/api/admin/cles/emettre', charge || {}, codeAdmin);
  const adminCles = (codeAdmin) => appelAdmin('/api/admin/cles', null, codeAdmin);
  const adminEnregistrerCle = (cle, codeAdmin) =>
    appelAdmin('/api/admin/cles/enregistrer', { cle }, codeAdmin);
  const adminModifierCle = (cle, nouveauTexte, codeAdmin) =>
    appelAdmin('/api/admin/cles/modifier', { cle, nouveauTexte }, codeAdmin);
  const adminPromoCode = (codeAdmin) =>
    appelAdmin('/api/admin/promo-code', null, codeAdmin);
  const adminModifierPromoCode = (nouveauCode, codeAdmin) =>
    appelAdmin('/api/admin/promo-code', { nouveauCode }, codeAdmin);
  const adminSupport = (codeAdmin) =>
    appelAdmin('/api/admin/support', null, codeAdmin);
  const adminSupportRepondre = (id, reponse, codeAdmin) =>
    appelAdmin('/api/admin/support/repondre', { id, reponse }, codeAdmin);
  const adminExport = (codeAdmin) =>
    appelAdmin('/api/admin/export', null, codeAdmin);
  const adminSante = (codeAdmin) =>
    appelAdmin('/api/admin/sante', null, codeAdmin);
  const adminConnexions = (codeAdmin) =>
    appelAdmin('/api/admin/connexions', {}, codeAdmin);
  const adminDeciderConnexion = (id, confirmer, codeAdmin) =>
    appelAdmin('/api/admin/connexions/decider', { id, confirmer: !!confirmer }, codeAdmin);
  /* Relance MANUELLE depuis l'admin, jamais automatique : mise en file
     côté serveur, seulement pour un abonné ayant accepté les relances. */
  const envoyerEmailManuel = (email, sujet, corps, codeAdmin) =>
    appelAdmin('/api/admin/email-manuel', { email, sujet, corps }, codeAdmin);

  window.SearcheeServeur = { base, ADRESSE_SERVEUR_DEFAUT, validerAdresseServeur, appel, signalerUsage, synchroniserConfig,
    synchroniserAbonne, synchroniserTout, configServeur, fonctionCoupee,
    fonctionsCoupees, appliquerCoupeCircuit, afficherBanniereServeur,
    afficherVersionMin, verifierMiseAJour, telechargerMiseAJour, enregistrerAppareil, listeAppareils, libererAppareil,
    nomAppareilLocal, prixPartage, correctionsPartagees, proposerCorrection,
    signaler, signalerApprentissage, vendeursSignales, surveillerPrix, signalerPrixVu, parrainage,
    utiliserPromoServeur, inviterFamille, rejoindreFamille, membresFamille,
    retirerFamille, transfererFamille, affairesVille, annoncesJour,
    trouvailles, enregistrerPush, notifications, recupererCle,
    envoyerSupport, pingSante, recherchesVides, connexionAdmin,
    alertesAdmin, deciderConnexionAdmin, adminEmettreCle, adminCles,
    adminEnregistrerCle, adminModifierCle, adminPromoCode, adminModifierPromoCode,
    adminSupport, adminSupportRepondre, adminExport, adminSante,
    adminConnexions, adminDeciderConnexion,
    envoyerEmailManuel };
  if (typeof document !== 'undefined' && base()) {
    const demarrer = () => {
      appliquerCoupeCircuit(); // config en cache, avant même la réponse réseau
      synchroniserConfig();
      verifierMiseAJour();
      synchroniserAbonne();
      synchroniserTout();
      correctionsPartagees();
      vendeursSignales();
      pingSante();
      // Plus Famille : cet appareil prend son emplacement nommé.
      const e = window.SearcheePlus?.etat?.() || {};
      if (e.statut === 'famille' || e.aboStatut === 'famille')
        enregistrerAppareil();
      setInterval(() => { if (!document.hidden) synchroniserTout(); }, 600000);
      setInterval(() => { if (!document.hidden) correctionsPartagees(); }, 1800000);
      // Le menu est injecté par d'autres scripts : réappliquer le
      // coupe-circuit quand le DOM bouge (seulement s'il coupe quelque chose).
      let minuteur = 0;
      new MutationObserver(() => {
        if (!fonctionsCoupees().length) return;
        clearTimeout(minuteur);
        minuteur = setTimeout(appliquerCoupeCircuit, 120);
      }).observe(document.body, { childList: true, subtree: true });
    };
    if (document.readyState === 'loading')
      document.addEventListener('DOMContentLoaded', demarrer);
    else demarrer();
  }
})();
