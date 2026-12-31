'use strict';
/* Searchee iOS — pont entre la maquette (mêmes fichiers que
   l'extension) et l'application :
   - fetch des plateformes via le natif (pas de CORS, cookies de session),
   - Leboncoin en visite réelle dans une WebView séparée,
   - messages préparés : copie + ouverture de l'annonce, jamais d'envoi,
   - notifications iOS pour les annonces du jour.
   Photo : envoi direct via le natif (pas de page externe, aucun nom
   de service affiché), prix affichés dans Searchee. */
(function () {
  /* Pont iOS : mêmes méthodes que le pont Android, transportées par
     WKScriptMessageHandler (window.webkit.messageHandlers.searchee).
     Les méthodes synchrones d'Android deviennent « envoyer et supposer
     réussi » ; les méthodes à réponse passent par __searcheeReponse. */
  const canal = window.webkit?.messageHandlers?.searchee;
  if (!canal) return;
  const envoyer = (methode, champs) => {
    try { canal.postMessage(Object.assign({ methode }, champs || {})); }
    catch { /* natif absent : l'interface web reste utilisable */ }
  };
  const pont = {
    fetchPlateforme: (id, url, entetes) => envoyer('fetchPlateforme', { id, url, entetes }),
    leboncoin: (id, q, delaiMs) => envoyer('leboncoin', { id, q, delaiMs }),
    visiteNeuf: (id, url, nom, delaiMs) => envoyer('visiteNeuf', { id, url, nom, delaiMs }),
    visiteAnnonce: (id, url, delaiMs) => envoyer('visiteAnnonce', { id, url, delaiMs }),
    rechercheWeb: (id, url, delaiMs) => envoyer('rechercheWeb', { id, url, delaiMs }),
    messagerie: (id, url, action, texte) => envoyer('messagerie', { id, url, action, texte }),
    identifierPhoto: (id, base64, mime) => envoyer('identifierPhoto', { id, base64, mime }),
    reconnaissanceVocale: (id, langue) => envoyer('reconnaissanceVocale', { id, langue }),
    dicteeMessage: (id, langue) => envoyer('dicteeMessage', { id, langue }),
    copier: (texte) => { envoyer('copier', { texte: String(texte || '') }); return true; },
    partagerTexte: (titre, texte) => { envoyer('partagerTexte', { titre, texte }); return true; },
    envoyerEmail: (sujet, corps) => { envoyer('envoyerEmail', { sujet, corps }); return true; },
    ouvrirNavigateur: (url) => envoyer('ouvrirNavigateur', { url }),
    ouvrirAnnonce: (url, message) => envoyer('ouvrirAnnonce', { url, message }),
    connecterMessagerie: (url, nom) => envoyer('connecterMessagerie', { url, nom }),
    notifier: (titre, texte) => envoyer('notifier', { titre, texte }),
    notifierAnnonce: (titre, texte, url) => envoyer('notifierAnnonce', { titre, texte, url }),
    lireTexte: (texte, langue) => { envoyer('lireTexte', { texte, langue }); return true; },
    arreterLecture: () => envoyer('arreterLecture'),
    /* iOS ne laisse pas une app tourner en arrière-plan comme Android :
       la surveillance passe par les notifications push (préparées). */
    etatArrierePlan: () => '{"actif":false,"ios":true}',
    configurerArrierePlan: () => {},
    demanderArrierePlan: () => false,
    configurerSurveillance: (json) => envoyer('configurerSurveillance', { json }),
    majIconePlus: (plus) => envoyer('majIconePlus', { plus: !!plus }),
    majIconeLogo: (remix) => envoyer('majIconeLogo', { remix: Number(remix) || 0 }),
    acheterAbonnement: (produit) => envoyer('acheterAbonnement', { produit }),
    restaurerAchat: () => envoyer('restaurerAchat'),
    keychainLire: (id, nom) => envoyer('keychainLire', { id, arg0: nom }),
    keychainEcrire: (id, nom, valeur) => envoyer('keychainEcrire', { id, arg0: nom, arg1: valeur }),
    keychainEffacer: (id, nom) => envoyer('keychainEffacer', { id, arg0: nom }),
    photoChoisir: (id, source) => envoyer('photoChoisir', { id, source }),
    pushDemander: (id) => envoyer('pushDemander', { id }),
    sourceInstallation: () => 'ios',
  };
  window.SearcheeIOS = pont;
  window.__searcheePlateforme = 'ios';

  const enAttente = new Map();
  let compteur = 0;
  window.__searcheeReponse = (id, json) => {
    const p = enAttente.get(id);
    if (!p) return;
    enAttente.delete(id);
    try { p.resolve(JSON.parse(json)); } catch (e) { p.reject(e); }
  };
  const appeler = (methode, ...args) => new Promise((resolve, reject) => {
    const id = 'a' + (++compteur);
    enAttente.set(id, { resolve, reject });
    try { pont[methode](id, ...args); }
    catch (e) { enAttente.delete(id); reject(e); }
  });

  /* --- 4.4.5 : bouton retour du téléphone = revenir en arrière DANS
     l'appli, jamais quitter. ItZzz (et beaucoup de gens) appuie par
     habitude sur la flèche retour : avant, hors historique WebView
     (panneaux, fils, résultats…), ça fermait Searchee. Le natif
     appelle __searcheeRetour() à chaque retour (bouton et geste) ;
     on ferme la couche du dessus, dans l'ordre, et à l'accueil on
     reste dans l'appli (on la quitte par le bouton accueil/récents).
     Renvoie toujours true : le natif ne quitte jamais sur retour. */
  const visibleRetour = (el) => {
    if (!el || el.hidden) return false;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden'
        || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const profondeurZ = (el) => {
    let z = 0, n = el;
    while (n && n !== document.body) {
      const v = parseInt(getComputedStyle(n).zIndex, 10);
      if (!Number.isNaN(v)) z = Math.max(z, v);
      n = n.parentElement;
    }
    return z;
  };
  /* Bouton de fermeture propre à un panneau (pas celui d'un panneau
     imbriqué dedans, qui sera traité avant lui). La croix d'abord. */
  const boutonFermer = (panneau) => {
    const candidats = [...panneau.querySelectorAll('button, a')].filter((b) => {
      if (!visibleRetour(b)) return false;
      const proche = b.closest('[role="dialog"], [role="alertdialog"]');
      if (proche && proche !== panneau) return false;
      const label = (b.getAttribute('aria-label') || '').toLowerCase();
      const attrs = [...b.attributes].map((a) => a.name).join(' ');
      return /fermer|passer le tutoriel|close/.test(label)
        || /(^|\s)data-[a-z-]*fermer(\s|$)/.test(attrs)
        || b.hasAttribute('data-fermer')
        || b.hasAttribute('data-conf-rester')
        || b.hasAttribute('data-tutoriel-passer')
        || /(^|\s)[a-z-]*fermer(\s|$)/.test(b.className || '');
    });
    return candidats.find((b) => (b.textContent || '').trim() === '✕')
      || candidats[0] || null;
  };
  window.__searcheeRetour = () => {
    try {
      /* 1. Clavier ouvert : le retour le ferme d'abord, comme partout. */
      const actif = document.activeElement;
      if (actif && (actif.matches?.('input, textarea, select')
          || actif.isContentEditable)) { actif.blur(); return true; }

      /* 2. Panneau du dessus (réglages, Plus, admin, personnaliser,
         visionneuse, comparaison, message, analyse, carte, photo,
         modes, achats, tutoriel, feuille Connecter…). La messagerie
         elle-même (.msg-boite, pleine page) est exclue : traitée en 4.
         Panneau obligatoire sans croix (règlement, configuration,
         app bloquée) : on reste, le retour ne contourne rien. */
      const panneaux = [...document.querySelectorAll(
        '[role="dialog"], [role="alertdialog"]')]
        .filter((el) => visibleRetour(el)
          && !el.classList.contains('msg-boite'));
      if (panneaux.length) {
        const ordre = new Map([...document.querySelectorAll('*')]
          .map((el, i) => [el, i]));
        panneaux.sort((a, b) => (profondeurZ(a) - profondeurZ(b))
          || ((ordre.get(a) || 0) - (ordre.get(b) || 0)));
        const dessus = panneaux[panneaux.length - 1];
        boutonFermer(dessus)?.click();
        return true;
      }

      /* 3. Menu latéral ouvert : on le referme. */
      const menu = document.querySelector('.menu-hamburger');
      if (visibleRetour(menu)) {
        menu.querySelector('[data-menu-fermer]')?.click();
        return true;
      }

      /* 4. Messagerie : Searchee AI seule -> fermer sa fenêtre ;
         fil ouvert -> retour à la liste des conversations. */
      const fermerIA = document.querySelector(
        '.msg-panneau-ia [data-msg-fermer]');
      if (visibleRetour(fermerIA)) { fermerIA.click(); return true; }
      const fil = document.querySelector('[data-msg-fil]');
      if (visibleRetour(fil)) {
        fil.querySelector('[data-msg-retour]')?.click();
        return true;
      }

      /* 5. Choix de la 2e annonce à comparer : annuler le choix. */
      const annulerComparaison = document.querySelector(
        '[data-annuler-comparaison]');
      if (visibleRetour(annulerComparaison)) {
        annulerComparaison.click(); return true;
      }

      /* 6. Petits panneaux en ligne (variantes, signaler). */
      const variantes = document.querySelector('#panneau-variantes');
      if (visibleRetour(variantes)) { variantes.hidden = true; return true; }
      const signaler = document.querySelector('#panneau-signaler');
      if (visibleRetour(signaler)) {
        document.querySelector('#btn-signaler-fermer')?.click();
        signaler.hidden = true;
        return true;
      }

      /* 7. Résultats -> accueil de recherche (sans rouvrir le clavier). */
      const resultats = document.querySelector('#vue-resultats');
      if (visibleRetour(resultats)) {
        resultats.querySelector('[data-accueil]')?.click();
        document.activeElement?.blur?.();
        return true;
      }

      /* 8. Autre page (messagerie, annonces du jour, analyser,
         remplir) -> page précédente, ou accueil si on est arrivé
         directement dessus (partage, notification…). */
      if (!/(index\.html|\/)$/.test(location.pathname)) {
        if (history.length > 1) history.back();
        else location.href = './index.html';
        return true;
      }

      /* 9. Accueil en Recherche neuf -> retour occasion. */
      if (document.documentElement.dataset.mode === 'neuf') {
        document.querySelector('#btn-mode-neuf')?.click();
        document.activeElement?.blur?.();
        return true;
      }

      /* 10. Accueil défilé -> remonter en haut. Sinon : on reste
         dans l'appli, le retour ne la quitte jamais. */
      if (window.scrollY > 300) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return true;
    } catch { return true; }
  };

  /* --- 4.4.6 : autoriser l'arrière-plan pour une meilleure
     expérience. Sans autorisation, Android (surtout Samsung) ferme
     Searchee en arrière-plan : recherches et messagerie arrêtent de
     se mettre à jour et tout recharge à l'ouverture. On demande une
     fois, poliment, jamais en boucle : refus = on redemande au plus
     tôt 14 jours après, et l'entrée reste dans le Menu. Le service
     arrière-plan met à jour recherches (centres d'intérêt) et
     messagerie, prêts dès l'ouverture. */
  const etatArrierePlan = () => {
    try { return JSON.parse(pont.etatArrierePlan() || '{}'); }
    catch { return {}; }
  };
  const ouvrirPanneauArrierePlan = () => {
    document.querySelector('.modale-arriere-plan')?.remove();
    const etat = etatArrierePlan();
    const fond = document.createElement('div');
    fond.className = 'modale-arriere-plan';
    const autorise = !!etat.exempteBatterie;
    fond.innerHTML = '<div class="carte-arriere-plan" role="dialog" aria-modal="true"'
      + ' aria-label="Arrière-plan Searchee">'
      + '<button type="button" class="fermer-arriere-plan" aria-label="Fermer">✕</button>'
      + '<h2>Rester à jour</h2>'
      + (autorise
        ? '<p><strong>C’est autorisé.</strong> Vos recherches et votre messagerie '
          + 'continuent de se mettre à jour en arrière-plan et sont prêtes '
          + 'dès l’ouverture de Searchee.</p>'
          + '<div class="actions-arriere-plan">'
          + '<button type="button" class="principal-arriere-plan" data-ap-fermer>Fermer</button>'
          + '<button type="button" data-ap-desactiver>Désactiver l’arrière-plan</button></div>'
        : '<p>Sur iPhone, Searchee ne tourne pas en arrière-plan. Si vous autorisez les notifications, vos <strong>recherches</strong> '
          + 'et votre <strong>messagerie</strong> continuent de se mettre à jour '
          + 'automatiquement : tout est <strong>prêt dès l’ouverture</strong>, '
          + 'et vous êtes informé dès qu’une nouveauté arrive.</p>'
          + '<p class="aide-arriere-plan">Vous faites votre choix dans la fenêtre iPhone '
          + 'qui va s’ouvrir. '
          + 'Vous pourrez modifier ce choix dans le Menu → Arrière-plan.</p>'
          + '<div class="actions-arriere-plan">'
          + '<button type="button" class="principal-arriere-plan" data-ap-autoriser>Autoriser</button>'
          + '<button type="button" data-ap-plus-tard>Plus tard</button></div>')
      + '</div>';
    document.body.appendChild(fond);
    const fermer = () => fond.remove();
    fond.querySelector('.fermer-arriere-plan').addEventListener('click', fermer);
    fond.addEventListener('click', (e) => { if (e.target === fond) fermer(); });
    fond.querySelector('[data-ap-fermer]')?.addEventListener('click', fermer);
    fond.querySelector('[data-ap-plus-tard]')?.addEventListener('click', () => {
      try { localStorage.setItem('searchee-arriere-plan-demande',
        String(Date.now())); } catch {}
      fermer();
    });
    fond.querySelector('[data-ap-desactiver]')?.addEventListener('click', () => {
      try {
        pont.configurerArrierePlan(false);
        localStorage.setItem('searchee-arriere-plan-actif', '0');
        localStorage.setItem('searchee-arriere-plan-demande',
          String(Date.now()));
      } catch {}
      fermer();
    });
    fond.querySelector('[data-ap-autoriser]')?.addEventListener('click', () => {
      try {
        localStorage.setItem('searchee-arriere-plan-demande',
          String(Date.now()));
        localStorage.setItem('searchee-arriere-plan-actif', '1');
        window.SearcheePush?.demander().catch(() => {});
      } catch {}
      fermer();
    });
  };
  window.SearcheeArrierePlan = { ouvrir: ouvrirPanneauArrierePlan, etat: etatArrierePlan };
  if (!window.__searcheeArrierePlan) {
    document.addEventListener('DOMContentLoaded', () => {
      /* Entrée permanente dans le Menu (quand il existe sur la page). */
      const poserEntreeMenu = () => {
        const menu = document.querySelector('.menu-hamburger');
        if (!menu || menu.querySelector('[data-menu-arriere-plan]')) return;
        const sections = menu.querySelectorAll('.menu-hamburger-section');
        const cible = sections[sections.length - 1] || menu;
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('data-menu-arriere-plan', '');
        b.textContent = etatArrierePlan().exempteBatterie
          ? 'Notifications : autorisées' : 'Autoriser les notifications';
        b.addEventListener('click', () => {
          menu.hidden = true;
          const fondMenu = document.querySelector('.menu-hamburger-fond');
          if (fondMenu) fondMenu.hidden = true;
          ouvrirPanneauArrierePlan();
        });
        cible.appendChild(b);
      };
      poserEntreeMenu();
      new MutationObserver(poserEntreeMenu)
        .observe(document.body, { childList: true, subtree: false });

      /* Déjà autorisé (ou activé avant) : service relancé, rien à demander. */
      const etat = etatArrierePlan();
      let actif = false, demande = 0;
      try {
        actif = localStorage.getItem('searchee-arriere-plan-actif') === '1';
        demande = Number(localStorage.getItem(
          'searchee-arriere-plan-demande') || 0);
      } catch {}
      if (etat.exempteBatterie || actif) {
        try { pont.configurerArrierePlan(true); } catch {}
        return;
      }
      /* Demande unique, après configuration/tutoriel/règlement :
         si un panneau est ouvert, on réessaie plus tard, sans forcer. */
      if (Date.now() - demande < 14 * 864e5) return;
      let essais = 0;
      const proposer = () => {
        const panneauOuvert = [...document.querySelectorAll(
          '[role="dialog"], [role="alertdialog"]')]
          .some((el) => !el.classList.contains('msg-boite')
            && visibleRetour(el));
        if (panneauOuvert) {
          if (++essais < 12) setTimeout(proposer, 5000);
          return;
        }
        ouvrirPanneauArrierePlan();
      };
      setTimeout(proposer, 2500);
    });
  }

  /* Photo : identification directe par le natif, résultat relu par app.js */
  window.SearcheeMessagerieNative = (url, action, texte) =>
    appeler('messagerie', String(url), String(action), String(texte || ''));
  window.SearcheeVocalNative = (langue) =>
    appeler('reconnaissanceVocale', String(langue || 'fr-FR'));
  /* 4.4.6 message vocal -> texte + lecture vocale des messages */
  window.SearcheeDicteeNative = (langue) =>
    appeler('dicteeMessage', String(langue || 'fr-FR'));
  window.SearcheeLectureNative = {
    lire: (texte, langue) => {
      try { return !!pont.lireTexte(String(texte || ''),
        String(langue || 'fr-FR')); } catch { return false; }
    },
    arreter: () => { try { pont.arreterLecture(); } catch {} },
  };
  window.SearcheePhotoNative = (base64, mime) =>
    appeler('identifierPhoto', base64, mime || 'image/jpeg');

  /* --- fetch plateformes via le natif (mêmes hôtes que l'extension) --- */
  const HOTES_PLATEFORMES = new Set([
    'www.vinted.fr', 'www.ebay.fr', 'www.2ememain.be', 'www.topannonces.fr',
    'www.marktplaats.nl', 'www.kleinanzeigen.de', 'www.subito.it',
    'www.selency.fr', 'www.pamono.fr', 'fr.audiofanzine.com', 'reverb.com',
    'www.autoscout24.fr', 'www.refurbed.fr', 'bons-plans.easycash.fr',
    'www.apple.com', 'www.2dehands.be', 'www.olx.pt', 'www.custojusto.pt',
    'www.willhaben.at', 'www.tori.fi', 'www.donedeal.ie', 'smaaart.fr',
    'www.facebook.com', 'fr.vestiairecollective.com', 'www.paruvendu.fr',
    'www.backmarket.fr', 'www.lacentrale.fr', 'www.etsy.com',
    'vide-greniers.org', 'brocabrac.fr', 'sabradou.com', 'www.sabradou.com', 'www.mon-comptoir.com', 'www.alentoor.fr', 'vide.maison', 'www.vide.maison', // agendas brocantes (Carte)
    // Mode Neuf : marchands français
    'www.amazon.fr', 'www.cdiscount.com', 'www.fnac.com', 'www.darty.com',
    'www.boulanger.com', 'www.e.leclerc', 'www.auchan.fr',
    'www.leroymerlin.fr', 'www.castorama.fr', 'www.electrodepot.fr',
    'www.ldlc.com', 'www.materiel.net', 'www.rueducommerce.fr',
    'fr.shopping.rakuten.com',
    // Mode Neuf 1.4.0 : tout internet
    'www.idealo.fr', 'www.ledenicheur.fr', 'www.kelkoo.fr', 'www.twenga.fr',
    'www.bing.com', 'www.manomano.fr', 'www.topachat.com', 'www.alternate.fr',
    'www.son-video.com', 'www.cobra.fr', 'www.cultura.com', 'www.decathlon.fr',
    'html.duckduckgo.com', 'www.qwant.com', 'www.google.com', 'fr.soundcore.com', 'fr.anker.com',
    'www.samsung.com', 'www.sony.fr', 'www.logitech.com', 'fr.jbl.com',
    'www.bose.fr', 'www.dyson.fr', 'www.philips.fr', 'www.mi.com',
    'www.hihonor.com', 'www.rowenta.fr', 'www.tefal.fr', 'www.moulinex.fr',
    'www.garmin.com',
    // 2.4.0 : marchands étrangers du neuf (re-vérification du stock)
    'www.amazon.de', 'www.amazon.es', 'www.amazon.it', 'www.amazon.nl', 'www.amazon.com.be', 'www.amazon.co.uk', 'www.amazon.pl', 'www.amazon.se', 'www.idealo.de', 'www.idealo.es', 'www.mediamarkt.de', 'www.saturn.de', 'www.alternate.de', 'www.bol.com', 'www.coolblue.nl', 'www.pccomponentes.com', 'www.mediaworld.it', 'www.currys.co.uk', 'www.argos.co.uk',
  ]);
  const vraiFetch = typeof window.fetch === 'function'
    ? window.fetch.bind(window)
    : () => Promise.reject(new TypeError('fetch indisponible'));
  window.fetch = async (url, options = {}) => {
    let hote = '';
    try { hote = new URL(String(url), location.href).hostname; } catch { /* relatif */ }
    if (!HOTES_PLATEFORMES.has(hote)) return vraiFetch(url, options);
    const entetes = {};
    const h = options.headers || {};
    if (h instanceof Headers) h.forEach((v, k) => { entetes[k] = v; });
    else Object.assign(entetes, h);
    const travail = appeler('fetchPlateforme', String(url), JSON.stringify(entetes));
    const signal = options.signal;
    const r = signal
      ? await Promise.race([travail, new Promise((_, rej) => {
          if (signal.aborted) rej(new DOMException('AbortError', 'AbortError'));
          else signal.addEventListener('abort',
            () => rej(new DOMException('AbortError', 'AbortError')), { once: true });
        })])
      : await travail;
    if (r.erreur) throw new TypeError(r.erreur);
    const texte = r.texte || '';
    const octets = new TextEncoder().encode(texte);
    let lu = false;
    return {
      status: r.status, ok: r.status >= 200 && r.status < 300,
      headers: new Headers(),
      text: async () => texte,
      json: async () => JSON.parse(texte),
      body: {
        getReader: () => ({
          read: async () => lu ? { done: true, value: undefined }
            : (lu = true, { done: false, value: octets }),
          cancel: async () => { lu = true; },
        }),
        cancel: async () => { lu = true; },
      },
    };
  };

  /* --- shim chrome.* attendu par moteur.js / jour.js --- */
  window.chrome = {
    runtime: {
      sendMessage: (msg) => {
        if (msg && msg.type === 'searchee-leboncoin')
          return appeler('leboncoin', String(msg.q || ''),
            Number(msg.delaiMs) || 8000);
        if (msg && msg.type === 'searchee-visite-annonce')
          return appeler('visiteAnnonce', String(msg.url || ''),
            Number(msg.delaiMs) || 12000);
        if (msg && msg.type === 'searchee-recherche-web')
          return appeler('rechercheWeb', String(msg.url || ''),
            Number(msg.delaiMs) || 12000);
        if (msg && msg.type === 'searchee-messagerie')
          return appeler('messagerie', String(msg.url || ''),
            String(msg.action || 'liste'), String(msg.texte || ''));
        if (msg && msg.type === 'searchee-visite-neuf')
          return appeler('visiteNeuf', String(msg.url || ''),
            String(msg.nom || 'Marchand'), Number(msg.delaiMs) || 9000);
        return Promise.resolve(null);
      },
      getURL: (p) => p,
    },
    notifications: {
      create: (_id, opts) => {
        try { pont.notifier(String(opts?.title || 'Searchee'),
          String(opts?.message || '')); } catch { /* ignoré */ }
      },
    },
  };

  /* Page partagée depuis n'importe quel site : lecture native pour
     retrouver titre et prix quand le texte partagé ne les donne pas. */
  window.SearcheeFetchPartage = async (url) => {
    const r = await appeler('fetchPlateforme', String(url), '{}');
    if (r.erreur) throw new TypeError(r.erreur);
    return r.texte || '';
  };

  /* --- menu téléphone en bas : Accueil | Photo (centre) | Messagerie.
     Annonces du jour, Remplir et Analyser vivent dans le Menu latéral. --- */
  const ICONES = {
    accueil: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    jour: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/><circle cx="12" cy="12" r="3.2"/>',
    photo: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    remplir: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    analyser: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    messagerie: '<path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5z"/>',
  };
  const icone = (nom) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[nom]}</svg>`;

  document.addEventListener('DOMContentLoaded', () => {
    const page = location.pathname;
    const entree = (href, nom, label, actif) =>
      `<a href="${href}" class="menu-entree${actif ? ' actif' : ''}" aria-label="${label}"${actif ? ' aria-current="page"' : ''}>${icone(nom)}<span>${label}</span></a>`;
    const nav = document.createElement('nav');
    nav.className = 'menu-android';
    nav.setAttribute('aria-label', 'Navigation principale');
    nav.innerHTML =
      entree('./index.html', 'accueil', 'Accueil', /index\.html$|\/$/.test(page)) +
      `<button type="button" class="menu-photo" id="menu-photo" aria-label="Rechercher avec une photo">${icone('photo')}</button>` +
      entree('./messagerie.html', 'messagerie', 'Messagerie', /messagerie/.test(page));
    document.body.appendChild(nav);
    document.body.classList.add('avec-menu-android');
    /* 4.4.5 : retoucher l'onglet déjà ouvert ne recharge pas la page
       et n'empile pas d'historique (sinon le retour bouclait dessus). */
    nav.querySelectorAll('a.menu-entree').forEach((a) => {
      a.addEventListener('click', (e) => {
        try {
          if (new URL(a.href).pathname === location.pathname) {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        } catch { /* lien normal */ }
      });
    });

    const ouvrirPhoto = () => {
      const btn = document.querySelector('#btn-photo');
      if (btn) { btn.click(); document.querySelector('#panneau-photo')?.scrollIntoView({ behavior: 'smooth' }); }
      else location.href = './index.html#photo';
    };
    nav.querySelector('#menu-photo').addEventListener('click', ouvrirPhoto);

    /* 3.6.0 : extension pour ordinateur depuis le mobile.
       Bouton visible sur l'accueil ; le contenu (QR, lien, envoi)
       se débloque après abonnement Plus ou clé d'accès. */
    const url = 'https://searchee-extension.pages.dev';
    const plusActif = () => {
        try { if (window.SearcheePlus?.estPlus()) return true; } catch {}
        try {
          const e = JSON.parse(localStorage.getItem('searchee-plus') || '{}');
          const rgl = JSON.parse(localStorage.getItem('searchee-reglages') || '{}');
          return e.statut === 'cle'
            || ((e.statut === 'plus' || e.statut === 'famille') && (!e.fin || Date.now() < e.fin))
            || (e.statut === 'essai' && !!e.fin && Date.now() < e.fin);
        } catch { return false; }
    };
    /* 4.1.7 : même bouton répété sous « Votre clé pour l’extension
       ordinateur » dans Searchee Plus : une seule ouverture partagée.
       L'extension est réservée aux abonnés Plus. */
    const ouvrirExtensionPC = () => {
        document.querySelector('.modale-extension-pc')?.remove();
        const fond = document.createElement('div');
        fond.className = 'modale-extension-pc';
        if (!plusActif()) {
          fond.innerHTML = '<div class="carte-extension-pc" role="dialog" aria-modal="true">'
            + '<button type="button" class="fermer-extension-pc" aria-label="Fermer">✕</button>'
            + '<h2>Extension pour ordinateur</h2>'
            + '<p>L’extension ordinateur est <strong>réservée aux abonnés Searchee Plus</strong> : Searchee sur votre téléphone <em>et</em> sur votre ordinateur, avec vos paramètres, vos favoris et votre messagerie synchronisés. Abonnez-vous ou saisissez votre clé d’accès, puis revenez ici : le QR code et le lien à envoyer sur votre ordinateur apparaîtront.</p>'
            + '<button type="button" class="principal-extension-pc" id="btn-plus-extension">Voir Searchee Plus</button></div>';
          document.body.appendChild(fond);
          fond.querySelector('#btn-plus-extension').addEventListener('click', () => {
            fond.remove(); window.SearcheePlus?.ouvrirPlus();
          });
        } else {
          /* 3.9.3 : page pratique. Depuis le téléphone, le plus simple
             est de s'envoyer le lien (email/partage/copie natifs :
             mailto et navigator.share sont morts en WebView). Le QR
             reste, en second, pour un autre appareil. La clé personnelle
             n'est incluse que dans l'email/copie pour soi, jamais dans
             le partage générique. */
          let cle = '';
          try { cle = window.SearcheePlus?.cleExtensionActuelle?.() || ''; } catch {}
          const etapes = '1. Ouvrez le lien sur votre ordinateur et téléchargez l’extension.\n'
            + '2. Décompressez le fichier téléchargé.\n'
            + '3. Dans Chrome, ouvrez chrome://extensions, activez le mode développeur, puis sélectionnez « Charger l’extension non empaquetée » et choisissez le dossier décompressé.\n'
            + '4. Épinglez Searchee dans la barre d’outils.'
            + (cle ? '\n5. Dans Searchee Plus de l’extension, saisissez votre clé : ' + cle : '');
          const pourSoi = 'Installez l’extension Searchee sur votre ordinateur : ' + url + '\n\n' + etapes;
          const generique = 'Installez l’extension Searchee sur votre ordinateur : ' + url;
          const qr = 'https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data='
            + encodeURIComponent(url);
          fond.innerHTML = '<div class="carte-extension-pc" role="dialog" aria-modal="true" aria-label="Extension pour ordinateur">'
            + '<button type="button" class="fermer-extension-pc" aria-label="Fermer">✕</button>'
            + '<h2>Extension pour ordinateur</h2>'
            + '<p>Le plus simple : envoyez-vous le lien, puis ouvrez-le sur votre ordinateur.</p>'
            + '<div class="actions-extension-pc actions-principales">'
            + '<button type="button" class="principal-extension-pc" id="btn-email-extension">M’envoyer par email</button>'
            + '<button type="button" id="btn-partager-extension">Partager</button>'
            + '<button type="button" id="btn-copier-extension">Copier le lien' + (cle ? ' + ma clé' : '') + '</button></div>'
            + '<p class="retour-extension-pc" aria-live="polite"></p>'
            + '<p class="aide-qr">Ou scannez ce QR code avec l’appareil photo d’un autre appareil :</p>'
            + '<img class="qr-extension-pc" alt="QR code vers la page de téléchargement Searchee" src="' + qr + '">'
            + '<p class="url-extension-pc">' + url + '</p>'
            + '<ol class="etapes-extension-pc">'
            + '<li>Sur l’ordinateur, ouvrez le lien et téléchargez l’extension.</li>'
            + '<li>Décompressez le fichier téléchargé.</li>'
            + '<li>Dans Chrome, ouvrez chrome://extensions, activez le mode développeur, puis sélectionnez « Charger l’extension non empaquetée » et choisissez le dossier décompressé.</li>'
            + '<li>Épinglez Searchee dans la barre d’outils : l’installation est terminée.</li>'
            + (cle ? '<li>Dans Searchee Plus de l’extension, saisissez votre clé personnelle (elle figure dans l’email que vous vous envoyez).</li>' : '')
            + '</ol></div>';
          document.body.appendChild(fond);
          const retour = fond.querySelector('.retour-extension-pc');
          const copier = async (texte, message) => {
            try { if (pont.copier && pont.copier(texte)) { retour.textContent = message; return; } } catch {}
            try { await navigator.clipboard.writeText(texte); retour.textContent = message; }
            catch { retour.textContent = texte; }
          };
          fond.querySelector('.qr-extension-pc').addEventListener('error', (e) => {
            e.target.remove();
            retour.textContent = 'QR code indisponible hors connexion : utilisez l’email, le partage ou la copie.';
          });
          fond.querySelector('#btn-email-extension').addEventListener('click', () => {
            try {
              if (pont.envoyerEmail && pont.envoyerEmail('Extension Searchee pour ordinateur', pourSoi)) return;
            } catch {}
            location.href = 'mailto:?subject=' + encodeURIComponent('Extension Searchee pour ordinateur')
              + '&body=' + encodeURIComponent(pourSoi);
          });
          fond.querySelector('#btn-partager-extension').addEventListener('click', async () => {
            try {
              if (pont.partagerTexte && pont.partagerTexte('Searchee pour Chrome', generique)) return;
            } catch {}
            try {
              if (navigator.share) await navigator.share({ title: 'Searchee pour Chrome', text: generique, url });
              else await copier(url, 'Lien copié.');
            } catch { /* partage annulé */ }
          });
          fond.querySelector('#btn-copier-extension').addEventListener('click', () =>
            copier(pourSoi, cle ? 'Lien et clé copiés. Collez-les sur votre ordinateur.' : 'Lien copié.'));
        }
        fond.querySelector('.fermer-extension-pc').addEventListener('click', () => fond.remove());
        fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });
        fond.addEventListener('keydown', (e) => { if (e.key === 'Escape') fond.remove(); });
        fond.querySelector('.fermer-extension-pc')?.focus();
    };
    window.SearcheeExtensionPC = { ouvrir: ouvrirExtensionPC };
    const listes = document.querySelector('.listes-discretes');
    if (listes && /index\.html$|\/$/.test(page)) {
      const bloc = document.createElement('p');
      bloc.className = 'lien-extension-pc';
      bloc.innerHTML = '<button type="button" id="btn-extension-pc" class="btn-extension-pc">'
        + 'Télécharger l’extension pour ordinateur</button>';
      listes.after(bloc);
      bloc.querySelector('#btn-extension-pc')
        .addEventListener('click', ouvrirExtensionPC);
    }
    if (location.hash === '#photo') setTimeout(ouvrirPhoto, 150);
  });

  /* --- Keychain : la clé d'abonnement survit à la désinstallation et
     n'est pas lisible par les autres apps. Miroir automatique de la clé
     active ; API explicite pour le reste. --- */
  window.SearcheeKeychain = {
    lire: (nom) => appeler('keychainLire', String(nom || 'cle-active')),
    ecrire: (nom, valeur) => appeler('keychainEcrire', String(nom || 'cle-active'), String(valeur || '')),
    effacer: (nom) => appeler('keychainEffacer', String(nom || 'cle-active')),
  };
  try {
    const CLE = 'searchee-cle-active-texte';
    const poser = localStorage.setItem.bind(localStorage);
    const retirer = localStorage.removeItem.bind(localStorage);
    localStorage.setItem = (k, v) => {
      poser(k, v);
      if (k === CLE && v) window.SearcheeKeychain.ecrire('cle-active', v).catch(() => {});
    };
    localStorage.removeItem = (k) => {
      retirer(k);
      if (k === CLE) window.SearcheeKeychain.effacer('cle-active').catch(() => {});
    };
    if (!localStorage.getItem(CLE)) {
      window.SearcheeKeychain.lire('cle-active').then((r) => {
        if (r && r.valeur) {
          poser(CLE, r.valeur);
          window.dispatchEvent(new CustomEvent('searchee-cle-restauree'));
        }
      }).catch(() => {});
    }
  } catch { /* stockage indisponible */ }

  /* --- Photo native (photothèque / appareil) et push, préparés --- */
  window.SearcheePhotoChoisir = (source) =>
    appeler('photoChoisir', source === 'appareil' ? 'appareil' : 'phototheque');
  window.SearcheePush = {
    demander: () => appeler('pushDemander'),
    /* Le jeton APNs arrive aussi par l'événement searchee-push-jeton. */
  };
  window.__searcheePushJeton = (jeton) => {
    window.SearcheePush.jeton = jeton;
    window.dispatchEvent(new CustomEvent('searchee-push-jeton', { detail: jeton }));
  };
  /* Partage entrant (extension de partage / lien searchee://) */
  window.__searcheePartage = (donnees) => {
    window.dispatchEvent(new CustomEvent('searchee-partage', { detail: donnees }));
  };
})();
