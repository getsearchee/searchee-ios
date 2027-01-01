/* Searchee — Messagerie recréée, toutes plateformes possibles.
   Conversations relues en arrière-plan dans la session officielle
   déjà connectée, navigation/connexion filtrées, personnes,
   annonces et messages analysés puis recréés dans une vraie
   interface Searchee. Rafraîchissement toutes les minutes.
   Envoi uniquement sur clic explicite « Envoyer » ; si la plateforme
   met du temps ou échoue, le message reste « en attente » et est
   réessayé automatiquement (délai d'environ une minute accepté).
   Honnête : pas d'API autorisée Leboncoin/Vinted/eBay/Facebook ;
   si blocage, captcha ou reconnexion, Searchee n'insiste pas, ne
   demande aucun mot de passe, ne contourne rien, propose l'officiel
   avec le message copié. */
(() => {
  'use strict';
  /* Aide e-mail par plateforme (demande ItZzz 2026-12-30) :
     presque personne ne se souvient de l'adresse utilisée pour
     créer son compte. Chaque plateforme a son petit tuto, dans
     la feuille Connecter, bouton « Aide e-mail » de sa ligne.
     Les libellés des applis changent parfois : on donne le
     chemin habituel + le repli (chercher dans sa boîte mail). */
  const PLATEFORMES = [
    { id: 'leboncoin', nom: 'Leboncoin', url: 'https://www.leboncoin.fr/messages',
      aideEmail: [
        'Ouvrez l’application Leboncoin (ou le site) où vous êtes déjà connecté.',
        'Allez dans votre compte / votre profil, puis Paramètres.',
        'Ouvrez « Informations personnelles » : votre adresse e-mail y est affichée. (Dans « Connexion et sécurité », il n’y a que le mot de passe, la double étape et la biométrie : ce n’est pas là.)',
        'Revenez ici, touchez Connecter et utilisez cette adresse sur la page officielle.'] },
    { id: 'vinted', nom: 'Vinted', url: 'https://www.vinted.fr/inbox',
      aideEmail: [
        'Ouvrez l’application Vinted (ou le site) où vous êtes déjà connecté.',
        'Allez dans votre profil, puis Paramètres (la roue dentée).',
        'Ouvrez « Paramètres du compte » : votre adresse e-mail y est affichée.',
        'Revenez ici, touchez Connecter et utilisez cette adresse sur la page officielle.'] },
    { id: 'ebay', nom: 'eBay', url: 'https://www.ebay.fr/mye/myebay/messages',
      aideEmail: [
        'Ouvrez l’application eBay (ou le site) où vous êtes déjà connecté.',
        'Allez dans « Mon eBay », puis Compte.',
        'Ouvrez « Informations personnelles » (ou Coordonnées) : votre adresse e-mail y est affichée.',
        'Revenez ici, touchez Connecter et utilisez cette adresse sur la page officielle.'] },
    { id: 'facebook', nom: 'Facebook Marketplace', url: 'https://www.facebook.com/messages',
      aideEmail: [
        'Ouvrez l’application Facebook où vous êtes déjà connecté.',
        'Allez dans le Menu, puis Paramètres.',
        'Ouvrez « Espace comptes », puis « Informations personnelles », puis Coordonnées : votre adresse e-mail y est affichée.',
        'Revenez ici, touchez Connecter et utilisez cette adresse sur la page officielle.'] },
    { id: 'etsy', nom: 'Etsy', url: 'https://www.etsy.com/your/conversations',
      aideEmail: [
        'Ouvrez l’application Etsy (ou le site) où vous êtes déjà connecté.',
        'Allez dans votre profil (votre prénom ou votre photo), puis Paramètres du compte.',
        'Votre adresse e-mail y est affichée, dans la partie compte / connexion.',
        'Revenez ici, touchez Connecter et utilisez cette adresse sur la page officielle.'] },
  ];
  const AIDE_EMAIL_REPLI = 'Vous ne la retrouvez toujours pas ? Cherchez dans vos boîtes e-mail le nom de la plateforme (e-mail de bienvenue, de commande ou de message reçu) : l’adresse qui reçoit ces e-mails est celle du compte. Consultez aussi votre gestionnaire de mots de passe. Et si vous vous étiez inscrit avec Google ou Apple, c’est cette adresse.';
  const REPONSES = [
    'Bonjour, votre annonce est-elle toujours disponible ? Merci.',
    'Bonjour, je suis intéressé par votre annonce. Quand pourrions-nous nous rencontrer ?',
    'Bonjour, proposez-vous une livraison ? Merci.',
    'Merci pour votre réponse. Je réfléchis et je reviendrai vers vous.',
    'Bonjour, je vous ai fait une offre. Dites-moi si elle vous convient. Merci.',
    'Bonjour, quel serait votre meilleur prix ? Merci.',
  ];
  /* 4.9.27 offres : suivi local, envoi uniquement sur clic
     explicite « Envoyer l'offre ». État lu dans le fil officiel
     (acceptée/refusée/expirée/en attente), jamais deviné, aucun
     achat automatique, aucun mot de passe stocké. */
  const STATUTS_OFFRE = { en_attente: 'En attente', acceptee: 'Acceptée',
    refusee: 'Refusée', expiree: 'Expirée', a_envoyer: 'À envoyer' };
  const prixNombre = (v) => {
    if (typeof v === 'number') return v;
    const m = String(v || '').replace(/\s/g, '').match(/(\d+(?:[.,]\d{1,2})?)/);
    return m ? Number(m[1].replace(',', '.')) : null;
  };
  const sansAccentMsg = (s) => String(s || '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function statutOffreDepuisTexte(texte) {
    const t = sansAccentMsg(texte);
    if (!/offre|offer|proposition de prix|prix propose|vous avez propose|you offered/.test(t)) return '';
    if (/offre acceptee|offer accepted|accepte votre offre|accepted your offer|offre validee/.test(t)) return 'acceptee';
    if (/offre refusee|offer declined|offer rejected|refuse votre offre|declined your offer/.test(t)) return 'refusee';
    if (/offre expiree|offer expired|offre annulee|offer cancelled|offer canceled/.test(t)) return 'expiree';
    if (/offre envoyee|offer sent|vous avez propose|you offered|offre en attente|offer pending|en attente de reponse/.test(t)) return 'en_attente';
    return '';
  }
  function offresDepuisMessages(messages) {
    const out = [];
    for (const m of (messages || [])) {
      const texte = typeof m === 'string' ? m : (m?.texte || '');
      const statut = statutOffreDepuisTexte(texte);
      if (statut) out.push({ statut, prix: prixNombre(texte), texte });
    }
    return out;
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  // 4.3.9 rapidité : pendant le chargement parallèle, on n'écrit
  // pas tout l'état (conversations de 5 plateformes) à chaque
  // plateforme qui répond — écriture regroupée, affichage d'abord.
  let minuteurEcriture = 0, ecritureEnAttente = null;
  const ecrireDiffere = (k, v) => {
    ecritureEnAttente = [k, v];
    clearTimeout(minuteurEcriture);
    minuteurEcriture = setTimeout(() => {
      if (ecritureEnAttente) ecrire(ecritureEnAttente[0], ecritureEnAttente[1]);
      ecritureEnAttente = null;
    }, 700);
  };
  const initiales = (nom) => String(nom || '?').trim().split(/\s+/)
    .slice(0, 2).map((m) => m[0] || '').join('').toUpperCase() || '?';

  const MORT = /\b(vendu|vendue|sold|abandonn|archiv|termin|annul|clôtur|indisponible|supprim)/i;
  /* 4.4.0 tri par DERNIER MESSAGE (demande ItZzz) : la liste est
     strictement chronologique, plus récent en haut, toutes
     plateformes mélangées — un non-lu ancien ne passe plus devant
     un message récent lu (avant : non-lus d'abord). Causes de
     désordre corrigées : « 16:05 » valait « maintenant » pour
     toutes les conversations du jour (ordre perdu), « hier 14:32 »,
     « lundi 9:12 », « 28 déc. », « 5 min » n'étaient pas lus.
     On lit l'heure affichée par la plateforme (champ heure),
     jamais l'extrait (un message peut contenir une date). */
  function dateConversation(c, maintenant = Date.now()) {
    const iso = c?.dateISO && !Number.isNaN(Date.parse(c.dateISO))
      ? Date.parse(c.dateISO) : 0;
    const s = String(c?.heure || '').trim().toLowerCase()
      .replace(/\u00a0/g, ' ');
    if (!s) return iso;
    const jour = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return +x; };
    const horloge = s.match(/(\d{1,2})[:h](\d{2})(?:\s*(am|pm))?/);
    const avecHeure = (base) => {
      if (!horloge) return base;
      let h = +horloge[1]; const m = +horloge[2];
      if (horloge[3] === 'pm' && h < 12) h += 12;
      if (horloge[3] === 'am' && h === 12) h = 0;
      if (h > 23 || m > 59) return base;
      const d = new Date(base); d.setHours(h, m, 0, 0); return +d;
    };
    // Relatif : « il y a 5 min », « 2 h », « 3 j », « 5m ago »…
    const rel = s.match(/(?:il y a\s*)?(\d+)\s*(s|sec|secondes?|min|minutes?|h|heures?|j|jours?|semaines?|mois)\b/)
      || s.match(/(\d+)\s*(m|h|d|w)\s*ago\b/);
    if (rel && (/il y a|ago/.test(s) || /^\d+\s*(s|sec|min|h|j|semaines?|mois)\.?$/.test(s))) {
      const n = +rel[1], u = rel[2];
      const ms = /^(s|sec)/.test(u) ? n * 1e3
        : /^(min|m$)/.test(u) ? n * 6e4
        : /^h/.test(u) ? n * 36e5
        : /^(j|d$)/.test(u) ? n * 864e5
        : /^(sem|w$)/.test(u) ? n * 7 * 864e5 : n * 30 * 864e5;
      return maintenant - ms;
    }
    if (/à l'instant|a l'instant|just now|maintenant/.test(s)) return maintenant;
    // Date chiffrée : 28/12, 28/12/2026, avec heure éventuelle.
    const dm = s.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
    if (dm) {
      const now = new Date(maintenant);
      let an = dm[3] ? +dm[3] : now.getFullYear(); if (an < 100) an += 2000;
      let d = new Date(an, +dm[2] - 1, +dm[1]);
      if (!dm[3] && +d > jour(maintenant)) d = new Date(an - 1, +dm[2] - 1, +dm[1]);
      return avecHeure(+d) || iso;
    }
    // Mois en lettres : « 28 déc. », « 28 décembre 2025 », « dec 28 ».
    const MOIS = { jan:0, janv:0, janvier:0, 'févr':1, fevr:1, 'février':1, fevrier:1, feb:1,
      mars:2, mar:2, avr:3, avril:3, apr:3, mai:4, may:4, juin:5, jun:5,
      juil:6, juillet:6, jul:6, 'août':7, aout:7, aug:7, sept:8, septembre:8, sep:8,
      oct:9, octobre:9, nov:10, novembre:10, 'déc':11, dec:11, 'décembre':11, decembre:11 };
    const mm = s.match(/\b(\d{1,2})(?:er)?\s+([a-zéû]+)\.?(?:\s+(\d{4}))?/)
      || (() => { const r = s.match(/\b([a-z]+)\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?/);
        return r ? [r[0], r[2], r[1], r[3]] : null; })();
    if (mm && MOIS[mm[2]] != null) {
      const now = new Date(maintenant);
      const an = mm[3] ? +mm[3] : now.getFullYear();
      let d = new Date(an, MOIS[mm[2]], +mm[1]);
      if (!mm[3] && +d > jour(maintenant)) d = new Date(an - 1, MOIS[mm[2]], +mm[1]);
      return avecHeure(+d) || iso;
    }
    if (/\bhier\b|yesterday/.test(s)) {
      const base = jour(maintenant) - 864e5;
      // dateISO précise du même jour (time[datetime]) : elle gagne.
      if (!horloge && iso && jour(iso) === base) return iso;
      return avecHeure(base + 12 * 36e5);
    }
    const JOURS = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi',
      'sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
    const j = JOURS.findIndex((x) => new RegExp('\\b' + x + '\\b').test(s));
    if (j >= 0) {
      let ecart = (new Date(maintenant).getDay() - (j % 7) + 7) % 7;
      if (ecart === 0) ecart = 7; // jour de semaine affiché = semaine passée
      const base = jour(maintenant) - ecart * 864e5;
      if (!horloge && iso && jour(iso) === base) return iso;
      return avecHeure(base + 12 * 36e5);
    }
    if (/aujourd'hui|today/.test(s) || horloge) {
      // Heure seule = aujourd'hui à cette heure (pas « maintenant »).
      const d = avecHeure(jour(maintenant));
      // Heure dans le futur (> 5 min) : c'était hier soir / fuseau.
      return horloge && d > maintenant + 5 * 6e4 ? d - 864e5 : d;
    }
    return iso; // inconnu : 0, trié après les datées
  }
  /* Tri chronologique strict, dernier message en haut. À date
     égale ou inconnue, on garde l'ordre reçu de la plateforme
     (déjà du plus récent au plus ancien chez elle). */
  const trierConversations = (liste, maintenant = Date.now()) =>
    (liste || []).map((c, i) => [c, i])
      .sort((a, b) => dateConversation(b[0], maintenant)
        - dateConversation(a[0], maintenant) || a[1] - b[1])
      .map(([c]) => c);
  const estActuelle = (c, maintenant=Date.now()) =>
    c?.statut !== 'termine' && !MORT.test([c?.annonce,c?.extrait,c?.statut].join(' '))
    && (!dateConversation(c, maintenant)
      || maintenant - dateConversation(c, maintenant) <= 7*864e5);
  const sensConversation = (c) => c?.sens
    || (/vous avez vendu|votre annonce|acheteur|à expédier/i.test([c?.annonce,c?.extrait].join(' ')) ? 'vente'
      : /vous avez acheté|vendeur|commande|colis en route/i.test([c?.annonce,c?.extrait].join(' ')) ? 'achat' : '');
  const FAUSSE = /^(aller au|aller a|aller à|skip to|jump to)\b|pied de page|haut de page|footer|s'inscrire|se connecter|log in|sign in|sign up/i;
  const ONGLET = /^(tout|tous|non lus|non lu|achats|ventes|all|unread|buying|selling|purchases|sales|archivé|archivés|archived|en cours|terminé|terminés)$/i;
  const estVraie = (c) => {
    if (!c || FAUSSE.test(String(c.titre || '')) || FAUSSE.test(String(c.personne || ''))
        || FAUSSE.test(String(c.annonce || ''))) return false;
    // 4.5.1 : les onglets Leboncoin lus comme conversations
    // (capture ItZzz : Tout/Non lus/Achats/Ventes, avatar C)
    // sont purgés, y compris depuis le cache déjà enregistré.
    if (ONGLET.test(String(c.titre || '').trim())
        || ONGLET.test(String(c.personne || '').trim())
        || ONGLET.test(String(c.annonce || '').trim())) return false;
    if (String(c.personne || '').trim() === 'Conversation'
        && !c.heure && !c.prix && !c.photo
        && (!c.extrait || c.extrait === 'Conversation')) return false;
    if (c.sansLienDirect && (c.annonce || c.personne)) return true;
    const u = String(c.url || '');
    return /\/(messages|inbox|conversation|thread|chat)\/[^/?#]{2,}/i.test(u)
      || /[?&](conversation|thread|msg|message|id)=[^&]+/i.test(u);
  };
  const filtrerSemaine = (liste, maintenant=Date.now()) =>
    trierConversations((liste||[]).filter(c=>estVraie(c)&&estActuelle(c,maintenant)), maintenant);

  /* ---- Searchee AI dans la même messagerie (4.2.0) ----
     Modèle actif affiché sous son nom : Searchee-0.1 gratuit basique
     ou Searchee-2 Plus (analyse complète).
     Une vraie conversation « Searchee AI », badge IA, dans la même
     liste que Leboncoin/Vinted/… Elle envoie de temps en temps des
     messages personnalisés, comme des notifications mais en
     conversation : favori depuis longtemps, favori vendu/réservé,
     baisse de prix, nouvelle annonce d'une alerte, bonne affaire
     ou annonce près de chez toi dans tes centres d'intérêt,
     panier oublié, vide-greniers du week-end. Anti-spam : jamais
     deux fois le même, au plus 1 message normal par ~20 h (les
     urgents vendu/baisse/alerte passent, max 2 par jour). Tout est
     calculé sur l'appareil depuis les données locales de Searchee. */
  const IA = { id: 'ia', nom: 'Searchee AI', court: 'IA', url: 'searchee://ia' };
  const prixTxt = (v) => v == null || v === '' ? ''
    : (typeof v === 'number' ? Math.round(v).toLocaleString('fr-FR') + ' €' : String(v));
  function etatIA(etat) {
    etat.ia = etat.ia && typeof etat.ia === 'object' ? etat.ia : {};
    etat.ia.messages = Array.isArray(etat.ia.messages) ? etat.ia.messages : [];
    etat.ia.envoyes = etat.ia.envoyes || {};
    etat.ia.suivi = etat.ia.suivi || {};
    return etat.ia;
  }
  function donneesIA() {
    return { favoris: lire('searchee-favoris', []), panier: lire('searchee-panier', []),
      alertes: lire('searchee-alertes', []), interets: lire('searchee-interets', []),
      flux: lire('searchee-truc-du-jour', []), reglages: lire('searchee-reglages', {}) };
  }
  function candidatsIA(etat, d, maintenant = Date.now()) {
    const ia = etatIA(etat), out = [];
    const prenom = String(d.reglages?.prenom || '').trim().split(/\s+/)[0];
    const salut = prenom ? prenom + ', ' : '';
    const ajout = (cle, urgent, texte, a) => {
      if (!ia.envoyes[cle]) out.push({ cle, urgent: !!urgent, texte,
        lien: a?.url || '', titre: a?.titre || '', photo: a?.photo || a?.image || '',
        prix: prixTxt(a?.prix) });
    };
    if (!ia.messages.length)
      ajout('bienvenue', true, 'Bonjour' + (prenom ? ' ' + prenom : '')
        + ' ! Je suis Searchee AI. Je vous préviendrai ici, de temps en temps et sans vous envoyer trop de messages : favori vendu ou en baisse, bonne affaire dans vos centres d’intérêt, annonce près de chez vous, rappel si un favori reste enregistré depuis longtemps… Posez-moi aussi vos questions ici : fonctionnement de l’application, vos favoris, conseil d’achat. Je vérifie sur internet lorsque c’est nécessaire, avec les sources.');
    for (const f of (d.favoris || [])) {
      if (!f?.url) continue;
      const suivi = ia.suivi[f.url] || (ia.suivi[f.url] =
        { depuis: f.favoriDepuis || maintenant, prixInitial: f.prixInitial ?? f.prix ?? null });
      const titre = f.titre || 'Votre favori';
      if (f.statutAchat === 'vendu' || f.stock === 'Rupture de stock')
        ajout('vendu:' + f.url, true, salut + 'votre favori « ' + titre + ' » a été vendu. Vous pouvez le retirer de vos favoris, ou relancer la recherche pour en trouver un autre.', f);
      else if (f.statutAchat === 'reserve' || f.statutAchat === 'achat_en_cours')
        ajout('reserve:' + f.url, true, salut + 'attention, votre favori « ' + titre + ' » est réservé / en cours d’achat. Si vous le souhaitez vraiment, c’est le moment de contacter le vendeur.', f);
      else if (typeof f.prix === 'number' && typeof suivi.prixInitial === 'number'
          && suivi.prixInitial > 0 && f.prix < suivi.prixInitial * 0.98)
        ajout('baisse:' + f.url + ':' + Math.round(f.prix), true,
          'Bonne nouvelle' + (prenom ? ' ' + prenom : '') + ' : votre favori « ' + titre
          + ' » est passé de ' + prixTxt(suivi.prixInitial) + ' à ' + prixTxt(f.prix) + '.', f);
      else {
        const age = Math.floor((maintenant - suivi.depuis) / 864e5);
        if (age >= 7) ajout('favori-long:' + f.url + ':' + Math.floor(age / 7), false,
          salut + 'cela fait ' + age + ' jours que « ' + titre + ' » est dans vos favoris'
          + (f.prix != null ? ' à ' + prixTxt(f.prix) : '')
          + '. Le souhaitez-vous toujours, ou cherchons-nous mieux / moins cher ?', f);
      }
    }
    for (const al of (d.alertes || []))
      for (const a of (al.nouvelles || []).slice(0, 1))
        if (a?.url) ajout('alerte:' + a.url, true,
          salut + 'nouvelle annonce pour votre alerte « ' + (al.q || a.interet || 'recherche')
          + ' » : « ' + (a.titre || 'annonce') + ' »'
          + (a.prix != null ? ' à ' + prixTxt(a.prix) : '')
          + (a.plateforme ? ' sur ' + a.plateforme : '') + '.', a);
    const ville = String(d.reglages?.ville || '').trim().toLowerCase();
    const flux = (d.flux || []).filter((a) => a?.url && !a.statutAchat
      && a.stock !== 'Rupture de stock');
    if (ville) {
      const pres = flux.find((a) => String(a.lieu || a.ville || a.localisation || '')
        .toLowerCase().includes(ville));
      if (pres) ajout('pres:' + pres.url, false,
        salut + 'près de chez vous' + (d.reglages.ville ? ' à ' + d.reglages.ville : '')
        + ' : « ' + (pres.titre || 'une annonce') + ' »'
        + (pres.prix != null ? ' à ' + prixTxt(pres.prix) : '')
        + (pres.interet ? ' (votre centre d’intérêt « ' + pres.interet + ' »)' : '') + '.', pres);
    }
    const affaire = flux.find((a) => typeof a.prix === 'number'
      && typeof (a.prixHabituel ?? a.prixReference) === 'number'
      && a.prix < (a.prixHabituel ?? a.prixReference) * 0.8)
      || flux.find((a) => a.interet && a.prix != null);
    if (affaire) ajout('affaire:' + affaire.url, false,
      salut + 'dans vos centres d’intérêt'
      + (affaire.interet ? ' (« ' + affaire.interet + ' »)' : '')
      + ', j’ai repéré « ' + (affaire.titre || 'une annonce') + ' »'
      + (affaire.prix != null ? ' à ' + prixTxt(affaire.prix) : '')
      + (affaire.plateforme ? ' sur ' + affaire.plateforme : '')
      + '. Cela mérite un coup d’œil.', affaire);
    for (const a of (d.panier || [])) {
      if (!a?.url) continue;
      const suivi = ia.suivi['panier:' + a.url]
        || (ia.suivi['panier:' + a.url] = { depuis: maintenant });
      const age = Math.floor((maintenant - suivi.depuis) / 864e5);
      if (age >= 3) ajout('panier:' + a.url + ':' + Math.floor(age / 3), false,
        salut + '« ' + (a.titre || 'une annonce') + ' » attend dans votre panier depuis '
        + age + ' jours. Les bonnes affaires partent vite…', a);
    }
    const jour = new Date(maintenant).getDay();
    if ((d.interets || []).length && (jour === 5 || jour === 6 || jour === 0)) {
      const sem = Math.floor(maintenant / (7 * 864e5));
      ajout('weekend:' + sem, false,
        salut + 'c’est le week-end : consultez la Carte pour les vide-greniers autour de vous, et les Annonces du jour pour vos centres d’intérêt ('
        + d.interets.slice(0, 3).map((i) => i.q).join(', ') + ').');
    }
    return out.sort((a, b) => (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0));
  }
  function genererMessagesIA(etat, d = donneesIA(), maintenant = Date.now()) {
    const ia = etatIA(etat);
    const cands = candidatsIA(etat, d, maintenant);
    if (!cands.length) return 0;
    const dernier = ia.messages.filter((m) => !m.moi).at(-1);
    const urgentsAuj = ia.messages.filter((m) => !m.moi && m.urgent
      && maintenant - (m.date || 0) < 864e5).length;
    let ajoutes = 0;
    for (const c of cands) {
      if (ajoutes >= 1) break; // un seul à la fois, jamais de rafale
      if (c.urgent && c.cle !== 'bienvenue' && urgentsAuj >= 2) continue;
      if (!c.urgent && dernier && maintenant - (dernier.date || 0) < 20 * 36e5) continue;
      ia.messages.push({ texte: c.texte, date: maintenant, moi: false,
        urgent: c.urgent, lien: c.lien, titre: c.titre, photo: c.photo, prix: c.prix });
      ia.envoyes[c.cle] = maintenant;
      ia.nonLu = true;
      ajoutes++;
    }
    if (ia.messages.length > 200) ia.messages = ia.messages.slice(-200);
    return ajoutes;
  }
  function conversationIA(etat) {
    const ia = etatIA(etat);
    const dernier = ia.messages.at(-1);
    return { plateforme: 'ia', url: IA.url, personne: 'Searchee AI',
      annonce: dernier?.titre || 'Vos rappels et bonnes affaires',
      extrait: dernier?.texte || '', prix: dernier?.prix || '',
      photo: dernier?.photo || '', nonLu: !!ia.nonLu,
      dateISO: dernier ? new Date(dernier.date).toISOString() : '',
      heure: dernier ? new Date(dernier.date).toLocaleDateString('fr-FR',
        { day: 'numeric', month: 'short' }) : '', sens: '' };
  }
  function reponseIA(texte, d = donneesIA()) {
    // Vrai moteur partagé (searchee-ai.js) : fonctionnement, données
    // locales, conseil d'achat. Repli minimal si le module est absent.
    if (window.SearcheeAI?.reponseLocale) {
      const r = window.SearcheeAI.reponseLocale(texte, d,
        window.SearcheeAnnoncesVisibles ? window.SearcheeAnnoncesVisibles() : []);
      if (r.texte) return r.texte;
    }
    return 'Posez-moi une question sur le fonctionnement de Searchee, vos favoris ou un achat : je réponds ici, et je vérifie sur internet lorsque c’est nécessaire.';
  }
  const QUESTIONS_IA = ['Comment je connecte Leboncoin ?', 'Mes favoris ?',
    'Lequel est le meilleur ?', 'Comment marche la Carte ?',
    'Searchee Plus, à quoi cela sert-il ?'];
  // 4.3.7 rapidité : une seule lecture en cours par plateforme,
  // partagée entre préchargement (ouverture de l'app) et ouverture
  // de la messagerie — jamais deux lectures de la même plateforme
  // en même temps (anti-bot), mais les plateformes entre elles
  // se lisent EN PARALLÈLE.
  const lecturesEnCours = new Map();
  function transportListe(p, prioritaire) {
    if (lecturesEnCours.has(p.id)) return lecturesEnCours.get(p.id);
    const promesse = transport(p.url,
      prioritaire ? 'liste-prioritaire' : 'liste', '')
      .catch(() => null)
      .finally(() => lecturesEnCours.delete(p.id));
    lecturesEnCours.set(p.id, promesse);
    return promesse;
  }
  async function transport(url, action, texte) {
    if (window.SearcheeMessagerieNative)
      return window.SearcheeMessagerieNative(url, action, texte || '');
    if (typeof chrome !== 'undefined' && chrome.runtime?.sendMessage
        && /extension:/.test(location.protocol))
      return chrome.runtime.sendMessage(
        { type: 'searchee-messagerie', url, action, texte: texte || '' });
    return { ok: false, raison: 'indisponible',
      message: 'Lecture en arrière-plan indisponible ici : ouvrez la messagerie officielle.' };
  }

  /* 4.8.7 mise à jour douce : signature d'une conversation pour ne
     repeindre que ce qui a vraiment changé, en place, sans saut. */
  const signatureConversation = (c) => [c.plateforme, c.url || '',
    c.personne || '', c.annonce || c.titre || '', c.extrait || '',
    c.heure || '', c.dateISO || c.date || '', c.nonLu ? '1' : '0',
    c.photo || '', c.prix || '', c.offreStatut || '', c.offrePrix || ''].join('|');
  const cleConversation = (c) => c.plateforme + '|' + (c.url
    || ((c.personne || '') + '|' + (c.annonce || c.titre || '')));
  /* 4.8.9 diff par conversation : signature par clé, on ne touche
     que les conversations ajoutées/modifiées/supprimées. Un nouveau
     message ne repeint jamais la liste entière. */
  function diffConversations(anciennes, nouvelles) {
    const avant = new Map((anciennes || []).map((c) =>
      [cleConversation(c), signatureConversation(c)]));
    const apres = new Map((nouvelles || []).map((c) =>
      [cleConversation(c), signatureConversation(c)]));
    const ajoutees = [], modifiees = [], supprimees = [];
    for (const [cle, sig] of apres) {
      if (!avant.has(cle)) ajoutees.push(cle);
      else if (avant.get(cle) !== sig) modifiees.push(cle);
    }
    for (const cle of avant.keys()) if (!apres.has(cle)) supprimees.push(cle);
    const ordreAvant = [...avant.keys()].filter((c) => apres.has(c));
    const ordreApres = [...apres.keys()].filter((c) => avant.has(c));
    const ordreChange = ordreAvant.join('\n') !== ordreApres.join('\n');
    return { ajoutees, modifiees, supprimees, ordreChange,
      change: !!(ajoutees.length || modifiees.length
        || supprimees.length || ordreChange) };
  }
  const signatureMessage = (m) => {
    const o = typeof m === 'string' ? { texte: m, moi: false } : (m || {});
    return [o.moi ? '1' : '0', o.texte || '', o.heure || o.date || '',
      o.vu ? '1' : '0', o.lien || ''].join('|');
  };
  function diffMessages(anciens, nouveaux) {
    const a = (anciens || []).map(signatureMessage);
    const b = (nouveaux || []).map(signatureMessage);
    let prefixe = 0;
    while (prefixe < a.length && prefixe < b.length
        && a[prefixe] === b[prefixe]) prefixe++;
    return { prefixe, ajoutes: Math.max(0, b.length - prefixe),
      change: a.join('\n') !== b.join('\n'),
      ajoutSeulement: prefixe === a.length && b.length > a.length };
  }

  function ouvrirMessagerie(conteneur, options = {}) {
    const iaSeule = !!options.ia;
    let zone = conteneur;
    if (!zone) {
      document.querySelector('.msg-panneau')?.remove();
      zone = document.createElement('div');
      zone.className = 'msg-panneau' + (iaSeule ? ' msg-panneau-ia' : '');
      zone.innerHTML = `<div class="msg-boite" role="dialog" aria-modal="true"
        aria-label="Messagerie Searchee"><div data-msg-corps></div></div>`;
      document.body.appendChild(zone);
      zone = zone.querySelector('[data-msg-corps]');
    }
    const etat = lire('searchee-messagerie', {});
    for (const p of PLATEFORMES) {
      const c = etat['conversations-' + p.id];
      if (Array.isArray(c)) etat['conversations-' + p.id] = c.filter(estVraie);
    }
    let filtre = etat.filtre || 'tout';
    let conversation = null;
    let recherche = '';
    let chargement = !PLATEFORMES.some((p) => (etat['conversations-' + p.id] || []).length); // cache affiché tout de suite
    let vue = etat.vue || 'tout';
      zone.innerHTML = `
      <div class="msg-app">
      <header class="msg-top">
        <h2>Mes messages</h2>
        <button type="button" class="msg-icone-btn" data-msg-fermer-panneau
          aria-label="Fermer la messagerie" title="Fermer">✕</button>
        <button type="button" class="msg-icone-btn" data-msg-rafraichir
          aria-label="Rafraîchir les conversations" title="Rafraîchir">↻</button>
      </header>
      <label class="msg-recherche"><span class="sr-only">Rechercher une conversation</span>
        <input type="search" data-msg-recherche placeholder="Rechercher"></label>
      <div class="msg-plateformes" role="tablist">
        <button type="button" class="bouton-filtre" data-msg-plat="tout">Tout</button>
        <button type="button" class="bouton-filtre" data-msg-plat="ia">Searchee AI</button>
        ${PLATEFORMES.map((p) =>
        `<button type="button" class="bouton-filtre" data-msg-plat="${p.id}">${esc(p.nom)}</button>`).join('')}
      </div>
      <div class="msg-filtres" role="tablist" aria-label="Filtrer les conversations">
        <button type="button" data-msg-vue="tout">Tout</button>
        <button type="button" data-msg-vue="nonlus">Non lus</button>
        <button type="button" data-msg-vue="achats">Achats</button>
        <button type="button" data-msg-vue="ventes">Ventes</button>
        <button type="button" data-msg-vue="offres">Offres</button>
      </div>
      <div class="msg-offre-alerte" data-msg-offre-alerte hidden></div>
      <p class="msg-statut" data-msg-statut role="status" hidden></p>
      <div class="msg-liste" data-msg-liste aria-label="Conversations de la semaine"></div>
      <div class="msg-fil" data-msg-fil hidden>
        <div class="msg-fil-entete">
          <button type="button" class="msg-retour" data-msg-retour aria-label="Retour aux conversations">←</button>
          <div class="msg-fil-personne" data-msg-personne></div>
          <button type="button" class="msg-icone-btn" data-msg-officiel
            aria-label="Ouvrir la messagerie officielle" title="Messagerie officielle"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4L10 14M9 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/></svg></button>
          <button type="button" class="msg-icone-btn" data-msg-fermer
            aria-label="Fermer la messagerie" title="Fermer">✕</button>
        </div>
        <div data-msg-annonce></div>
        <div class="msg-offre-zone" data-msg-offre-zone></div>
        <div class="msg-messages" data-msg-messages></div>
        <div class="msg-reponses" data-msg-reponses></div>
        <p class="msg-toast" data-msg-toast role="status" hidden></p>
        <div class="msg-composer">
          <button type="button" class="msg-micro" data-msg-micro
            aria-label="Dicter un message vocal, transcrit en texte"
            title="Message vocal en texte"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
          <textarea data-msg-texte rows="1" placeholder="Écrivez ou dictez un message…"
            aria-label="Votre message"></textarea>
          <button type="button" class="msg-copier" data-msg-copier
            aria-label="Copier le message" title="Copier le message"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg></button>
          <button type="button" class="msg-envoyer" data-msg-envoyer aria-label="Envoyer" title="Envoyer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3L10.5 13.5M21 3l-6.8 18-3.7-7.5L3 9.8 21 3z"/></svg></button>
        </div>
      </div>
      <button type="button" class="msg-connecter-plus" data-msg-connecter
        aria-label="Connecter une plateforme">
        <span class="msg-connecter-texte"><strong>Connecter une plateforme</strong>
        <small>Leboncoin, Vinted, eBay, Facebook, Etsy</small></span>
        <span class="msg-connecter-plus-rond" aria-hidden="true">+</span></button>
      <div class="msg-sheet" data-msg-sheet hidden>
        <div class="msg-sheet-boite" role="dialog" aria-modal="true" aria-label="Connecter une messagerie">
          <header class="msg-top"><h3>Connecter une messagerie</h3>
          <button type="button" class="msg-icone-btn" data-msg-sheet-fermer aria-label="Fermer">✕</button></header>
          <p class="aide">La page officielle s’ouvre <strong>dans Searchee</strong> :
          c’est nécessaire, sinon Searchee ne voit pas votre connexion
          (l’application Leboncoin/Vinted du téléphone ne partage pas sa session).
          Connectez-vous, la fenêtre se fermera automatiquement dès que la connexion sera
          détectée. Aucun mot de passe n’est demandé ni conservé par Searchee.</p>
          <p class="aide"><strong>Vous ne vous souvenez plus de l’adresse e-mail
          de votre compte ?</strong> C’est fréquent.
          Touchez « Aide e-mail » sur la plateforme : un guide
          pas à pas pour retrouver l’adresse dans son application, où vous êtes déjà
          connecté.</p>
          <div data-msg-connect-liste></div>
        </div>
      </div>
      <p class="aide msg-note">Conversations actuelles de la semaine seulement —
      vendues, abandonnées ou anciennes masquées. Chargées dès
      l’ouverture de l’application, toutes les plateformes en même
      temps, puis mises à jour toutes les minutes. Envoi seulement
      lorsque vous touchez Envoyer. Searchee AI vous écrit ici de temps en temps : favoris, bonnes affaires, annonces près de chez vous.</p>
      </div>`;
    const $ = (s) => zone.querySelector(s);
    // 4.3.5 : la feuille Connecter sort de l'ancêtre animé (main) :
    // sinon position:fixed se cale sur main -> titre coupé en haut,
    // bouton Clair au-dessus de la croix (capture ItZzz).
    const feuille = $('[data-msg-sheet]');
    if (feuille && feuille.parentElement !== document.body)
      document.body.appendChild(feuille);
    const montrerFeuille = (oui) => {
      feuille.hidden = !oui;
      document.body.classList.toggle('msg-sheet-ouverte', !!oui);
    };
    let minuteurToast = 0;
    const statut = (m) => { const el = $('[data-msg-statut]');
      el.textContent = m || ''; el.hidden = !m;
      // Dans un fil le statut est masqué (page propre) : retour visible
      // en petit toast au-dessus du composer, 4 s, jamais bloquant.
      const toast = $('[data-msg-toast]');
      if (toast) { toast.textContent = m || ''; toast.hidden = !m;
        clearTimeout(minuteurToast);
        if (m) minuteurToast = setTimeout(() => { toast.hidden = true; }, 4000); } };
    /* 4.4.6 voix : message vocal transcrit en texte (micro du
       composer, à relire avant Envoyer, jamais d'envoi automatique)
       et lecture vocale des messages (bouton Écouter sur chaque
       bulle, retoucher = arrêter). Natif Android d'abord, navigateur
       en repli, échec dit honnêtement. */
    const langueVoix = () => {
      const langues = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', de: 'de-DE',
        it: 'it-IT', pt: 'pt-PT', nl: 'nl-NL', pl: 'pl-PL' };
      try {
        return langues[window.SearcheeI18n?.langue()] || 'fr-FR';
      } catch { return 'fr-FR'; }
    };
    let boutonLecture = null;
    const arreterLecture = () => {
      try { window.SearcheeLectureNative?.arreter(); } catch {}
      try { window.speechSynthesis?.cancel(); } catch {}
      boutonLecture?.classList.remove('en-lecture');
      boutonLecture = null;
    };
    const lireMessage = (texte, bouton) => {
      const propre = String(texte || '').trim();
      if (!propre) return;
      if (boutonLecture === bouton) { arreterLecture(); return; }
      arreterLecture();
      let lance = false;
      try {
        lance = !!window.SearcheeLectureNative?.lire(propre, langueVoix());
      } catch {}
      if (!lance && window.speechSynthesis) {
        try {
          const voix = new SpeechSynthesisUtterance(propre);
          voix.lang = langueVoix();
          voix.onend = () => {
            bouton?.classList.remove('en-lecture');
            if (boutonLecture === bouton) boutonLecture = null;
          };
          window.speechSynthesis.speak(voix);
          lance = true;
        } catch {}
      }
      if (!lance) {
        statut('Lecture vocale indisponible sur cet appareil.');
        return;
      }
      boutonLecture = bouton;
      bouton?.classList.add('en-lecture');
    };
    const transcrireDansComposer = (brut) => {
      let texte = String(brut || '').trim();
      if (!texte) return false;
      texte = texte.charAt(0).toUpperCase() + texte.slice(1);
      if (!/[.!?…]$/.test(texte)) texte += '.';
      const champ = $('[data-msg-texte]');
      champ.value = (champ.value.trim()
        ? champ.value.trim() + ' ' : '') + texte;
      champ.dispatchEvent(new Event('input', { bubbles: true }));
      champ.focus();
      statut('Message vocal transcrit en texte : relisez-le, puis touchez Envoyer.');
      return true;
    };
    $('[data-msg-micro]')?.addEventListener('click', async (ev) => {
      const bouton = ev.currentTarget;
      if (bouton.classList.contains('ecoute')) return;
      bouton.classList.add('ecoute');
      statut('Je vous écoute… dites votre message, il s’écrira en texte.');
      const fini = () => bouton.classList.remove('ecoute');
      try {
        if (window.SearcheeDicteeNative) {
          const r = await window.SearcheeDicteeNative(langueVoix());
          fini();
          if (!transcrireDansComposer(r?.texte))
            statut(r?.message || 'Je n’ai pas entendu. Réessayez, ou écrivez votre message.');
          return;
        }
        const Reconnaissance = window.SpeechRecognition
          || window.webkitSpeechRecognition;
        if (!Reconnaissance) {
          fini();
          statut('Dictée vocale indisponible sur cet appareil ou ce navigateur. Écrivez votre message.');
          return;
        }
        const reco = new Reconnaissance();
        reco.lang = langueVoix();
        reco.interimResults = false;
        reco.onresult = (e2) => {
          fini();
          if (!transcrireDansComposer(
              e2.results?.[0]?.[0]?.transcript))
            statut('Je n’ai pas entendu. Réessayez, ou écrivez votre message.');
        };
        reco.onerror = () => {
          fini();
          statut('Je n’ai pas entendu. Réessayez, ou écrivez votre message.');
        };
        reco.onend = fini;
        reco.start();
      } catch {
        fini();
        statut('Micro indisponible. Écrivez votre message.');
      }
    });
    zone.addEventListener('error', (ev) => {
      const img = ev.target;
      if (!img || img.tagName !== 'IMG') return;
      const photo = img.closest('.msg-photo');
      if (photo) { const badge = photo.querySelector('.msg-badge-plat');
        img.outerHTML = '<span class="msg-avatar" aria-hidden="true">S</span>';
        if (badge) photo.appendChild(badge); }
      else img.remove();
    }, true);
    $('[data-msg-liste]').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-msg-conv]');
      const convs = $('[data-msg-liste]')._convs || [];
      if (b && convs[Number(b.dataset.msgConv)]) ouvrirFil(convs[Number(b.dataset.msgConv)]);
    });
    const platDe = (c) => c.plateforme === 'ia' ? IA : (PLATEFORMES.find((p) => p.id === c.plateforme) || PLATEFORMES[0]);
    /* 4.9.27 suivi des offres (local, par conversation). */
    etat.offres = Array.isArray(etat.offres) ? etat.offres : [];
    const offreDe = (conv) => etat.offres
      .filter((o) => o.url === conv?.url)
      .sort((a, b) => (b.maj || b.date || 0) - (a.maj || a.date || 0))[0] || null;
    const notifierOffreAcceptee = (offre) => {
      const texte = 'Offre acceptée : ' + prixTxt(offre.prix)
        + (offre.titre ? ' pour « ' + offre.titre + ' »' : '')
        + ' sur ' + (PLATEFORMES.find((x) => x.id === offre.plateforme)?.nom || offre.plateforme) + '.';
      const alerte = $('[data-msg-offre-alerte]');
      if (alerte) { alerte.hidden = false;
        alerte.innerHTML = '<strong>' + esc(texte) + '</strong>'
          + '<button type="button" data-msg-offre-alerte-fermer aria-label="Fermer">✕</button>';
        alerte.querySelector('[data-msg-offre-alerte-fermer]')
          ?.addEventListener('click', () => { alerte.hidden = true; }); }
      statut(texte);
      try {
        if (typeof Notification !== 'undefined'
            && Notification.permission === 'granted')
          new Notification('Searchee — offre acceptée', { body: texte });
      } catch {}
      try { window.SearcheeAndroid?.majWidgetType?.('messagerie',
        'Messagerie', texte); } catch {}
    };
    const majOffre = (conv, patch) => {
      let offre = offreDe(conv);
      const avant = offre?.statut;
      if (!offre) {
        offre = { id: conv.url + '|' + Date.now(), url: conv.url,
          plateforme: conv.plateforme, titre: conv.annonce || conv.titre || '',
          annonceUrl: conv.annonceUrl || '', date: Date.now() };
        etat.offres.push(offre);
      }
      Object.assign(offre, patch, { maj: Date.now() });
      if (etat.offres.length > 200) etat.offres = etat.offres.slice(-200);
      ecrire('searchee-messagerie', etat);
      if (offre.statut === 'acceptee' && avant !== 'acceptee'
          && !offre.notifiee) {
        offre.notifiee = true;
        ecrire('searchee-messagerie', etat);
        notifierOffreAcceptee(offre);
      }
      return offre;
    };
    const integrerOffresLues = (conv, offresLues, messages) => {
      const lues = (offresLues && offresLues.length)
        ? offresLues : offresDepuisMessages(messages);
      for (const lue of lues) {
        const actuelle = offreDe(conv);
        // Un état final lu sur la plateforme fait foi ; un simple
        // « en attente » ne dégrade jamais un état final connu.
        if (actuelle && ['acceptee', 'refusee', 'expiree'].includes(actuelle.statut)
            && lue.statut === 'en_attente') continue;
        majOffre(conv, { statut: lue.statut,
          prix: lue.prix ?? actuelle?.prix ?? null });
      }
    };
    const toutes = () => trierConversations([conversationIA(etat),
      ...filtrerSemaine(PLATEFORMES.flatMap((p) =>
        (etat['conversations-' + p.id] || []).map((c) => ({ ...c, plateforme: p.id }))))]
      .map((c) => { const o = c.plateforme === 'ia' ? null : offreDe(c);
        return o ? { ...c, offreStatut: o.statut, offrePrix: o.prix } : c; }));

    function peindreChips() {
      zone.querySelectorAll('[data-msg-plat]').forEach((b) =>
        b.classList.toggle('actif', b.dataset.msgPlat === filtre));
      zone.querySelectorAll('[data-msg-vue]').forEach((b) =>
        b.classList.toggle('actif', b.dataset.msgVue === vue));
    }
    function peindreListe() {
      let convs = toutes();
      if (filtre !== 'tout') convs = convs.filter((c) => c.plateforme === filtre);
      if (vue === 'nonlus') convs = convs.filter((c) => c.nonLu);
      if (vue === 'achats') convs = convs.filter((c) => sensConversation(c) === 'achat');
      if (vue === 'ventes') convs = convs.filter((c) => sensConversation(c) === 'vente');
      if (vue === 'offres') convs = convs.filter((c) => c.offreStatut);
      if (recherche) {
        const plat = (s) => String(s || '').normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const q = plat(recherche);
        convs = convs.filter((c) => {
          const fil = etat['fil-' + cleConversation(c)];
          const textesFil = (fil?.messages || [])
            .map((m) => typeof m === 'string' ? m : (m?.texte || '')).join(' ');
          const offre = offreDe(c);
          return plat([c.personne, c.titre, c.annonce, c.extrait, textesFil,
            offre ? 'offre ' + (STATUTS_OFFRE[offre.statut] || '') + ' '
              + (offre.prix ?? '') : ''].join(' ')).includes(q);
        });
      }
      const liste = $('[data-msg-liste]');
      const contexte = filtre + '#' + vue + '#' + recherche
        + '#' + (chargement ? '1' : '0');
      const diff = diffConversations(liste._convs || [], convs);
      /* 4.8.9 : aucun changement de conversation et même contexte =
         zéro repeint (ni chips, ni scroll, ni lignes). */
      if (liste._contexte === contexte && !diff.change) {
        liste._convs = convs; return;
      }
      if (liste._contexte !== contexte) peindreChips();
      const lignesAvant = [...liste.querySelectorAll('[data-msg-conv]')];
      if (!convs.length) {
        liste._convs = []; liste._contexte = contexte;
        liste.innerHTML = chargement
          ? '<div class="msg-squelette" aria-hidden="true"></div>'.repeat(4)
          : `<div class="msg-vide"><strong>Aucune conversation cette semaine</strong>
          <p>Connectez une messagerie avec le bouton Connecter une plateforme en bas,
          ou touchez ↻ pour relire. Searchee n’affiche jamais de fausse
          conversation.</p></div>`;
        return;
      }
      const existantes = new Map(lignesAvant.map((el) => [el.dataset.msgCle, el]));
      const htmlLigne = (c, i) => {
        const personne = c.personne || c.titre || 'Conversation';
        const titre = c.annonce || personne;
        const date = c.heure || (dateConversation(c)
          ? new Date(dateConversation(c)).toLocaleDateString('fr-FR',
              { day: 'numeric', month: 'short' }) : '');
        return `<button type="button" class="msg-conv${c.nonLu ? ' non-lu' : ''}"
          data-msg-conv="${i}" data-msg-cle="${esc(cleConversation(c))}">
          <span class="msg-photo">${c.photo
            ? `<img src="${esc(c.photo)}" alt="" loading="lazy" decoding="async">`
            : `<span class="msg-avatar${c.plateforme === 'ia' ? ' msg-avatar-ia' : ''}">${c.plateforme === 'ia' ? 'S' : esc(initiales(personne))}</span>`}
            <span class="msg-badge-plat${c.plateforme === 'ia' ? ' msg-badge-ia' : ''}">${esc(platDe(c).court || platDe(c).nom)}</span></span>
          <span class="msg-conv-texte">
            <span class="msg-conv-titre">${esc(titre)}${c.prix ? ' · ' + esc(c.prix) : ''}</span>
            <span class="msg-conv-extrait">${esc(c.extrait || '')}</span>
            <span class="msg-conv-meta">${c.offreStatut
              ? `<span class="msg-offre-chip msg-offre-${esc(c.offreStatut)}">Offre${c.offrePrix != null ? ' ' + esc(prixTxt(c.offrePrix)) : ''} · ${esc(STATUTS_OFFRE[c.offreStatut] || c.offreStatut)}</span> ` : ''}${esc(personne)}${date ? ' · ' + esc(date) : ''}</span>
          </span>
          ${c.nonLu ? '<span class="msg-point" aria-label="Non lu"></span>' : ''}
        </button>`;
      };
      liste.querySelectorAll('.msg-vide,.msg-squelette').forEach((el) => el.remove());
      /* 4.8.9 : seules les lignes ajoutées/modifiées sont peintes,
         seules les supprimées sont retirées, seules les concernées
         bougent si l'ordre change. Les autres lignes ne sont pas
         touchées du tout (pas de repeint, pas de saut de scroll). */
      const touchees = new Set([...diff.ajoutees, ...diff.modifiees]);
      const contexteChange = liste._contexte !== contexte;
      convs.forEach((c, i) => {
        const cle = cleConversation(c);
        let el = existantes.get(cle);
        if (!el) {
          const gabarit = document.createElement('div');
          gabarit.innerHTML = htmlLigne(c, i);
          el = gabarit.firstElementChild;
          el.classList.add('msg-conv-nouvelle');
          el._signature = signatureConversation(c);
        } else if (touchees.has(cle)) {
          const gabarit = document.createElement('div');
          gabarit.innerHTML = htmlLigne(c, i);
          el.innerHTML = gabarit.firstElementChild.innerHTML;
          el.className = gabarit.firstElementChild.className;
          el._signature = signatureConversation(c);
        }
        if (el.dataset.msgConv !== String(i)) el.dataset.msgConv = String(i);
        existantes.delete(cle);
        if (contexteChange || touchees.has(cle) || diff.ordreChange) {
          const actuel = liste.children[i];
          if (actuel !== el) liste.insertBefore(el, actuel || null);
        }
      });
      existantes.forEach((el) => el.remove());
      liste._convs = convs; // délégation : 1 seul écouteur, pas un par ligne
      liste._contexte = contexte;
    }

    async function chargerPlateforme(p, prioritaire) {
      etat['dernierEssai-' + p.id] = Date.now();
      const r = await transportListe(p, prioritaire);
      if (r?.ok) {
        const anciennes = etat['conversations-' + p.id] || [];
        const fraiches = (r.conversations || []).filter(estVraie);
        // Connecté prouvé + boîte vide : la lecture fraîche fait foi,
        // sinon de vieilles conversations restaient affichées pour toujours.
        etat['conversations-' + p.id] = (fraiches.length || r.connecte)
          ? fraiches : anciennes.filter(estVraie);
        etat['erreur-' + p.id] = '';
        if (r.connecte) etat.connectees = [...new Set([...(etat.connectees || []), p.id])];
        return { p, ok: true, connecte: !!r.connecte, n: (r.conversations || []).length };
      }
      etat['erreur-' + p.id] = r?.message || 'Lecture impossible.';
      if (/pas connecté|connecte-toi|connectez-vous|non confirmée/i.test(etat['erreur-' + p.id]))
        etat.connectees = (etat.connectees || []).filter((x) => x !== p.id);
      return { p, ok: false, message: etat['erreur-' + p.id] };
    }
    let chargementListe = false;
    async function chargerListe(silencieux) {
      // 4.3.9 bug « Tout » : si une lecture tourne déjà, on peint
      // quand même tout de suite depuis le cache (avant : rien ne
      // bougeait, bouton mort). Aucun texte de vérification bloquant.
      if (chargementListe) { if (!conversation) peindreListe(); return; }
      chargementListe = true;
      try { return await chargerListeInterne(silencieux); }
      finally { chargementListe = false; }
    }
    async function chargerListeInterne(silencieux) {
      genererMessagesIA(etat); // Searchee AI écrit si quelque chose vaut le coup
      ecrire('searchee-messagerie', etat);
      peindreListe(); // cache instantané, jamais de fausse conversation
      // Anti-blocage : ne pas relire les 5 plateformes chaque minute
      // quand elles ne sont même pas connectées (Leboncoin demande
      // alors une confirmation). Connectées : chaque minute.
      // Non connectées : seulement si l'utilisateur ouvre leur
      // filtre, touche Rafraîchir (silencieux=false + force), ou
      // toutes les 10 minutes. La connexion passe par Connecter.
      const force = !silencieux && chargerListeInterne.force;
      chargerListeInterne.force = false;
      const cibles = PLATEFORMES.filter((p) => {
        if (filtre !== 'tout' && p.id !== filtre) return false;
        if (force) return true;
        const connectee = (etat.connectees || []).includes(p.id);
        const dernier = etat['dernierEssai-' + p.id] || 0;
        if (connectee) return !silencieux || Date.now() - dernier > 45000;
        if (filtre === p.id) return Date.now() - dernier > 120000;
        return Date.now() - dernier > 600000;
      });
      if (!silencieux) statut('Lecture de vos conversations en arrière-plan…');
      const resultats = [];
      // 4.3.7 : toutes les plateformes EN PARALLÈLE (avant : l'une
      // après l'autre, jusqu'à ~1 min). Affichage dès chaque
      // plateforme lue, cache déjà à l'écran pendant ce temps.
      const ordonnees = cibles;
      await Promise.all(ordonnees.map(async (p) => {
        resultats.push(await chargerPlateforme(p));
        ecrireDiffere('searchee-messagerie', etat);
        if (!conversation) { chargement = false; peindreListe(); }
        if (!silencieux) statut('Conversations affichées · mise à jour… '
          + resultats.length + '/' + ordonnees.length + ' plateforme(s)');
      }));
      etat.filtre = filtre;
      ecrire('searchee-messagerie', etat);
      chargement = false;
      if (!conversation) peindreListe();
      const total = toutes().length;
      const erreurs = resultats.filter((r) => !r.ok);
      if (silencieux && total) { statut(''); await reessayerEnAttente(); return; }
      statut(total
        ? total + ' conversation(s) cette semaine · mis à jour à '
          + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
          + (erreurs.length ? ' · ' + erreurs.map((e) => e.p.nom + ' : ' + e.message).join(' ') : '')
        : (erreurs.length
          ? erreurs.map((e) => e.p.nom + ' : ' + e.message).join(' ')
          : 'Aucune conversation lue. Ouvrez la messagerie officielle une fois, connectez-vous, puis touchez Rafraîchir.'));
      await reessayerEnAttente();
    }

    function peindreMessages(msgs, entete) {
      const enAttente = (etat.enAttente || []).filter(
        (e) => e.url === conversation.url);
      const nettoyerIA = (s) => String(s || '')
        .replace(/\s*[—-]\s*data-id[^>]*>/gi, ' ')
        .replace(/\bdata-id\s+iid=[^\s>]+>?/gi, '')
        .replace(/https?:\/\/www\.\s+/gi, 'https://www.')
        .replace(/[ \t]{2,}/g, ' ').trim();
      const bulles = msgs.map((m, indexMsg) => {
        const brut = typeof m === 'string' ? { texte: m, moi: false } : m;
        const o = conversation.plateforme === 'ia' && !brut.moi
          ? { ...brut, texte: nettoyerIA(brut.texte) } : brut;
        const heure = o.heure || (o.date ? new Date(o.date).toLocaleString('fr-FR',
          { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
        // Coches façon WhatsApp : ✓ envoyé, ✓✓ bleu = vu (seulement
        // si la plateforme le dit ; Searchee AI lit toujours).
        const coches = o.moi
          ? (o.vu || conversation.plateforme === 'ia'
            ? '<span class="msg-coches vu" title="Vu" aria-label="Vu">✓✓</span>'
            : '<span class="msg-coches" title="Envoyé" aria-label="Envoyé">✓</span>')
          : '';
        return `<div class="msg-bulle${o.moi ? ' moi' : ''}">
          <p>${esc(o.texte)}</p>${o.lien ? `<button type="button" class="msg-bulle-lien"
            data-msg-lien="${esc(o.lien)}">Voir l’annonce ↗</button>` : ''}
          <small>${esc(heure)}${coches ? ' ' + coches : ''}
            <button type="button" class="msg-ecouter" data-msg-ecouter="${indexMsg}"
              aria-label="Écouter ce message" title="Écouter"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h3l5 4V6l-5 4H4z"/><path d="M15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10"/></svg></button></small></div>`;
      }).join('');
      const attente = enAttente.map((e) => `<div class="msg-bulle moi attente">
        <p>${esc(e.texte)}</p><small><span class="msg-coches" title="Envoi en cours">◷</span> Envoi en attente… réessai automatique</small></div>`).join('');
      const zoneBulles = $('[data-msg-messages]');
      const signatureBulles = (conversation.url || conversation.plateforme)
        + '#' + bulles + '#' + attente;
      const dejaLa = zoneBulles._signature === signatureBulles;
      if (!dejaLa) {
        const presDuBas = zoneBulles.scrollHeight - zoneBulles.scrollTop
          - zoneBulles.clientHeight < 90;
        const premierAffichage = !zoneBulles._signature
          || zoneBulles._fil !== (conversation.url || conversation.plateforme);
        const anciennes = zoneBulles._bulles || '';
        if (anciennes && bulles.startsWith(anciennes) && !attente) {
          // Nouveau(x) message(s) seulement : on ajoute en bas, rien ne bouge.
          zoneBulles.querySelector('[data-msg-lecture]')?.remove();
          zoneBulles.insertAdjacentHTML('beforeend', bulles.slice(anciennes.length));
        } else {
          const hautAvant = zoneBulles.scrollTop;
          zoneBulles.innerHTML = (bulles + attente)
            || '<p class="aide">Aucun message lu dans cette conversation.</p>';
          zoneBulles.scrollTop = (premierAffichage || presDuBas)
            ? zoneBulles.scrollHeight : hautAvant;
        }
        if ((premierAffichage || presDuBas) && anciennes && bulles.startsWith(anciennes))
          zoneBulles.scrollTop = zoneBulles.scrollHeight;
        zoneBulles._signature = signatureBulles;
        zoneBulles._bulles = bulles;
        zoneBulles._fil = conversation.url || conversation.plateforme;
      }
      if (dejaLa) return; // 4.8.9 rien de nouveau : aucun repeint, en-tête compris
      const personne = entete?.personne || conversation.personne
        || conversation.titre || 'Conversation';
      const estIA = conversation.plateforme === 'ia';
      const sigEntete = [personne, estIA, conversation.photo || '',
        entete?.annonce || conversation.annonce || '',
        entete?.prix || conversation.prix || ''].join('|');
      if (zoneBulles._sigEntete !== sigEntete) {
      zoneBulles._sigEntete = sigEntete;
      $('[data-msg-personne]').innerHTML =
        `<span class="msg-avatar${estIA ? ' msg-avatar-ia' : ''}">${estIA ? 'S'
          : conversation.photo
          ? `<img src="${esc(conversation.photo)}" alt="">` : esc(initiales(personne))}</span>
         <span class="msg-fil-nom"><strong>${esc(personne)}</strong>${estIA
          ? `<br><small>${esc(window.SearcheeAI?.modele?.() || 'Searchee-0.1')}${window.SearcheeAI?.estDeux?.() ? ' · Plus' : ' · gratuit'}</small>`
          : `<br><small>${esc(platDe(conversation).nom)}</small>`}</span>`;
      const annonce = conversation.plateforme === 'ia' ? '' : (entete?.annonce || conversation.annonce);
      const prix = entete?.prix || conversation.prix;
      const photo = entete?.photo || conversation.photo;
      $('[data-msg-annonce]').innerHTML = annonce
        ? `<div class="msg-annonce">${photo ? `<img src="${esc(photo)}" alt="">` : ''}
           <span><strong>${esc(annonce)}</strong>${prix ? '<br>' + esc(prix) : ''}</span></div>`
        : '';
      }
      const zoneMsg = $('[data-msg-messages]');
      /* Écouteurs posés une seule fois par bulle (les anciennes bulles
         gardées en place ne sont jamais re-branchées). */
      zoneMsg.querySelectorAll('[data-msg-lien]').forEach((b) => {
        if (b._lie) return; b._lie = true;
        b.addEventListener('click', () => {
          const url = b.dataset.msgLien;
          if (window.SearcheeAndroid?.ouvrirAnnonce) window.SearcheeAndroid.ouvrirAnnonce(url, '');
          else if (window.SearcheeAndroid?.ouvrirNavigateur) window.SearcheeAndroid.ouvrirNavigateur(url);
          else if (typeof chrome !== 'undefined' && chrome.tabs?.create) chrome.tabs.create({ url });
          else window.open(url, '_blank');
        }); });
      zoneMsg.querySelectorAll('[data-msg-ecouter]').forEach((b) => {
        if (b._lie) return; b._lie = true;
        b.addEventListener('click', () => {
          const m = msgs[Number(b.dataset.msgEcouter)];
          const texte = typeof m === 'string' ? m : (m?.texte || '');
          lireMessage(conversation.plateforme === 'ia'
            ? nettoyerIA(texte) : texte, b);
        }); });
    }
    /* 4.9.27 panneau d'offre dans le fil : prix choisi par
       l'utilisateur, envoi uniquement sur « Envoyer l'offre »,
       état suivi ensuite dans la liste et ici. */
    function peindreOffre(conv, entete) {
      const zoneO = $('[data-msg-offre-zone]');
      if (!zoneO) return;
      if (!conv || conv.plateforme === 'ia') { zoneO.innerHTML = ''; return; }
      const offre = offreDe(conv);
      const prixAnnonce = prixNombre(entete?.prix || conv.prix);
      const suggestions = prixAnnonce
        ? [0.9, 0.8, 0.7].map((f) => Math.max(1, Math.round(prixAnnonce * f)))
        : [];
      const etatHtml = offre
        ? `<div class="msg-offre-etat msg-offre-${esc(offre.statut)}">
             <strong>Offre${offre.prix != null ? ' de ' + esc(prixTxt(offre.prix)) : ''} · ${esc(STATUTS_OFFRE[offre.statut] || offre.statut)}</strong>
             <small>${offre.statut === 'acceptee'
               ? 'Le vendeur a accepté. Finalisez l’achat sur la plateforme officielle, Searchee n’achète jamais à votre place.'
               : offre.statut === 'en_attente'
               ? 'En attente de la réponse du vendeur. Searchee vous préviendra ici si elle est acceptée.'
               : offre.statut === 'a_envoyer'
               ? 'Pas encore envoyée : touchez « Envoyer l’offre » quand vous êtes prêt.'
               : 'Vous pouvez proposer un autre prix ci-dessous.'}</small>
           </div>` : '';
      zoneO.innerHTML = etatHtml + `
        <details class="msg-offre" ${offre?.statut === 'a_envoyer' ? 'open' : ''}>
          <summary>Faire une offre${prixAnnonce ? ' · annonce à ' + esc(prixTxt(prixAnnonce)) : ''}</summary>
          <div class="msg-offre-corps">
            ${suggestions.length ? `<div class="msg-offre-suggestions">${suggestions.map((s) =>
              `<button type="button" class="bouton-filtre" data-msg-offre-suggestion="${s}">${esc(prixTxt(s))}</button>`).join('')}</div>` : ''}
            <label class="msg-offre-prix"><span>Votre prix (€)</span>
              <input type="number" min="1" step="1" inputmode="decimal"
                data-msg-offre-prix placeholder="Ex. 40"
                value="${offre?.prix ?? ''}"></label>
            <button type="button" class="msg-offre-envoyer" data-msg-offre-envoyer>
              Envoyer l’offre</button>
            <p class="aide">L’offre part uniquement lorsque vous touchez
            « Envoyer l’offre », via votre compte ${esc(platDe(conv).nom)} déjà
            connecté sur cet appareil. Aucun achat automatique. Si la
            plateforme ne permet pas l’offre ici, Searchee vous le dira et
            vous renverra vers l’annonce officielle.</p>
          </div>
        </details>`;
      zoneO.querySelectorAll('[data-msg-offre-suggestion]').forEach((b) =>
        b.addEventListener('click', () => {
          zoneO.querySelector('[data-msg-offre-prix]').value =
            b.dataset.msgOffreSuggestion;
        }));
      zoneO.querySelector('[data-msg-offre-envoyer]')
        ?.addEventListener('click', async (ev) => {
          const bouton = ev.currentTarget;
          const prix = prixNombre(zoneO.querySelector('[data-msg-offre-prix]').value);
          if (!prix || prix <= 0) { statut('Indiquez le prix de votre offre.'); return; }
          bouton.disabled = true;
          const cible = entete?.annonceUrl || conv.annonceUrl || conv.url;
          majOffre(conv, { statut: 'a_envoyer', prix,
            annonceUrl: cible, titre: conv.annonce || conv.titre || '' });
          statut('Envoi de votre offre de ' + prixTxt(prix) + ' via '
            + platDe(conv).nom + '…');
          const r = await transport(cible, 'offre', String(prix))
            .catch(() => null);
          bouton.disabled = false;
          if (r?.ok) {
            majOffre(conv, { statut: r.statut || 'en_attente', prix });
            statut('Offre de ' + prixTxt(prix) + ' envoyée sur '
              + platDe(conv).nom + '. Suivi ici et dans la liste.');
            peindreOffre(conv, entete);
            setTimeout(() => { if (conversation === conv) ouvrirFil(conv, true); }, 900);
          } else {
            statut((r?.message || 'Offre impossible ici.')
              + ' Votre offre de ' + prixTxt(prix)
              + ' est gardée en « À envoyer » : ouvrez l’annonce officielle pour la proposer.');
            peindreOffre(conv, entete);
          }
          peindreListe();
        });
    }
    function peindreReponses(ia) {
      const zoneR = $('[data-msg-reponses]');
      zoneR.innerHTML = (ia ? QUESTIONS_IA : REPONSES).map((r) =>
        `<button type="button" class="bouton-filtre" data-msg-reponse="${esc(r)}">${esc(r)}</button>`).join('');
      zoneR.querySelectorAll('[data-msg-reponse]').forEach((b) =>
        b.addEventListener('click', () => {
          $('[data-msg-texte]').value = b.dataset.msgReponse;
          $('[data-msg-texte]').focus();
        }));
    }
    let jetonFil = 0;
    async function ouvrirFil(conv, silencieux) {
      const jeton = ++jetonFil;
      conversation = conv;
      if (conv.plateforme === 'ia') {
        zone.querySelector('.msg-app')?.classList.add('msg-mode-fil');
        $('[data-msg-liste]').hidden = true;
        $('[data-msg-fil]').hidden = false;
        $('[data-msg-officiel]').hidden = true;
        { const a = zone.querySelector('.msg-actions'); if (a) a.hidden = true; }
        genererMessagesIA(etat);
        etatIA(etat).nonLu = false;
        ecrire('searchee-messagerie', etat);
        peindreMessages(etatIA(etat).messages, { personne: 'Searchee AI' });
        peindreOffre(conv, null);
        peindreReponses(true);
        statut('');
        return;
      }
      peindreReponses(false);
      { const a = zone.querySelector('.msg-actions'); if (a) a.hidden = false; }
      $('[data-msg-officiel]').hidden = false;
      zone.querySelector('.msg-app')?.classList.add('msg-mode-fil');
      $('[data-msg-liste]').hidden = true;
      $('[data-msg-fil]').hidden = false;
      if (conv.sansLienDirect) {
        peindreOffre(conv, null);
        peindreMessages(conv.extrait ? [{ texte: conv.extrait, moi: false }] : [], null);
        statut('Conversation lue dans votre boîte ' + platDe(conv).nom
          + ', mais la plateforme ne donne pas son lien direct ici : '
          + '« Ouvrir l’officiel » pour répondre dans ce fil.');
        return;
      }
      if (!silencieux) {
        /* 4.8.9 : fil en cache peint tout de suite (toujours prêt),
           rafraîchissement silencieux derrière, diff en ajout seul. */
        const cacheFil = etat['fil-' + cleConversation(conv)];
        if (cacheFil?.messages?.length) {
          peindreMessages(cacheFil.messages, cacheFil.entete || null);
        } else {
          const zoneLecture = $('[data-msg-messages]');
          zoneLecture._signature = ''; zoneLecture._bulles = '';
          peindreMessages(conv.extrait ? [{ texte: conv.extrait, moi: false }] : [], null);
          zoneLecture.insertAdjacentHTML('afterbegin',
            '<p class="aide" data-msg-lecture>Lecture de la conversation…</p>');
        }
      }
      const r = await transport(conv.url, 'fil', '').catch(() => null);
      if (jeton !== jetonFil || conversation !== conv) return; // fil changé entre-temps
      if (!r?.ok) {
        peindreOffre(conv, null);
        statut((r?.message || 'Conversation illisible en arrière-plan.')
          + ' Écrivez votre message, puis touchez « Ouvrir l’officiel » : il sera copié.');
        peindreMessages(conv.extrait ? [{ texte: conv.extrait, moi: false }] : [], null);
        return;
      }
      if (r.entete?.annonceUrl) conv.annonceUrl = r.entete.annonceUrl;
      integrerOffresLues(conv, r.offres, r.messages);
      if ((r.messages || []).length) {
        etat['fil-' + cleConversation(conv)] = {
          messages: r.messages.slice(-50), entete: r.entete || null,
          date: Date.now() };
        ecrireDiffere('searchee-messagerie', etat);
      }
      peindreOffre(conv, r.entete || null);
      peindreMessages((r.messages || []).length ? r.messages
        : (conv.extrait ? [{ texte: conv.extrait, moi: false }] : []),
        r.entete || null);
      peindreListe();
      statut('Conversation ' + platDe(conv).nom + ' · rafraîchie à '
        + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
    }

    async function envoyerUn(e) {
      const r = await transport(e.url, 'envoyer', e.texte).catch(() => null);
      return !!r?.ok;
    }
    let reessaiEnCours = false;
    async function reessayerEnAttente() {
      if (reessaiEnCours) return; // jamais deux envois du même message
      const file = etat.enAttente || [];
      if (!file.length) return;
      reessaiEnCours = true;
      try { await reessayerEnAttenteInterne(file); }
      finally { reessaiEnCours = false; }
    }
    async function reessayerEnAttenteInterne(file) {
      const restantes = [];
      for (const e of file) {
        if (Date.now() - (e.date || 0) < 20000) { restantes.push(e); continue; }
        if (!(await envoyerUn(e))) restantes.push(e);
        else if (conversation?.url === e.url) { const c = conversation;
          setTimeout(() => { if (conversation === c) ouvrirFil(c, true); }, 600); }
      }
      etat.enAttente = restantes;
      ecrire('searchee-messagerie', etat);
    }

    const ouvrirOfficiel = async () => {
      const texte = $('[data-msg-texte]')?.value || '';
      if (texte) { try { await navigator.clipboard.writeText(texte); } catch {}
        try { window.SearcheeAndroid?.copier?.(texte); } catch {} }
      const cible = conversation || (filtre !== 'tout'
        ? PLATEFORMES.find((p) => p.id === filtre) : PLATEFORMES[0]);
      const url = cible.url;
      if (window.SearcheeAndroid?.ouvrirNavigateur) window.SearcheeAndroid.ouvrirNavigateur(url);
      else if (typeof chrome !== 'undefined' && chrome.tabs?.create) chrome.tabs.create({ url });
      else window.open(url, '_blank');
      statut('Messagerie officielle ouverte'
        + (texte ? ', message copié : collez-le, relisez-le, puis envoyez-le vous-même.' : '.'));
    };

    zone.querySelectorAll('[data-msg-plat]').forEach((b) =>
      b.addEventListener('click', () => {
        filtre = b.dataset.msgPlat;
        conversation = null; jetonFil++;
        zone.querySelector('.msg-app')?.classList.remove('msg-mode-fil');
        $('[data-msg-fil]').hidden = true; $('[data-msg-liste]').hidden = false;
        // 4.3.9 : « Tout » (et chaque plateforme) affiche TOUT tout
        // de suite depuis le cache, mise à jour silencieuse derrière,
        // aucun texte « lecture/vérification » qui bloque l'écran.
        statut(''); peindreListe(); chargerListe(true);
      }));
    zone.querySelectorAll('[data-msg-vue]').forEach((b) =>
      b.addEventListener('click', () => {
        vue = b.dataset.msgVue; etat.vue = vue;
        ecrire('searchee-messagerie', etat); peindreListe();
      }));
    $('[data-msg-recherche]').addEventListener('input', (ev) => {
      recherche = ev.target.value.trim(); peindreListe();
    });
    const fermerMessagerie = () => {
      arreterLecture();
      const panneau = zone.closest('.msg-panneau')
        || document.querySelector('.msg-panneau');
      if (panneau) panneau.remove();
      else document.querySelector('[data-accueil]')?.click();
    };
    $('[data-msg-fermer]').addEventListener('click', fermerMessagerie);
    $('[data-msg-fermer-panneau]').addEventListener('click', fermerMessagerie);
    zone.closest('.msg-panneau')?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') fermerMessagerie();
    });
    $('[data-msg-retour]').addEventListener('click', () => {
      arreterLecture();
      if (iaSeule) { document.querySelector('.msg-panneau')?.remove(); return; }
      conversation = null; jetonFil++;
      zone.querySelector('.msg-app')?.classList.remove('msg-mode-fil');
      $('[data-msg-fil]').hidden = true; $('[data-msg-liste]').hidden = false;
      chargerListe(true);
    });
    $('[data-msg-rafraichir]').addEventListener('click',
      () => { if (conversation) ouvrirFil(conversation);
        else { chargerListeInterne.force = true; chargerListe(); } });
    let verificationEnCours = false, verificationEnAttente = null;
    async function verifierConnexion(p, essais = 1) {
      // Action réelle après Connecter : on relit la session, on ne
      // déclare « Connecté » que si la plateforme le prouve.
      if (verificationEnCours) { verificationEnAttente = [p, essais]; return false; }
      verificationEnCours = true;
      try {
        // Android : le résultat lu sur la page officielle VISIBLE
        // (où ItZzz vient de se connecter) fait foi. Avant, il
        // était jeté et la relecture invisible échouait ensuite.
        const vu = window.__searcheeConnexionResult;
        if (vu && vu.plateforme === p.id && Date.now() - (vu.date || 0) < 120000
            && vu.resultat?.connecte) {
          window.__searcheeConnexionResult = null;
          const fraiches = (vu.resultat.conversations || []).filter(estVraie);
          if (fraiches.length) etat['conversations-' + p.id] = fraiches;
          etat.connectees = [...new Set([...(etat.connectees || []), p.id])];
          etat['erreur-' + p.id] = ''; etat.enAttenteConnexion = null;
          ecrire('searchee-messagerie', etat);
          montrerFeuille(false); peindreListe();
          statut(p.nom + ' connecté ✓ · ' + fraiches.length
            + ' conversation(s) lue(s) sur la page officielle.');
          chargerPlateforme(p, true).then(() => {
            ecrire('searchee-messagerie', etat); peindreListe(); }).catch(() => {});
          return true;
        }
        for (let i = 0; i < essais; i++) {
          statut(''); // jamais de texte de vérification bloquant
          const r = await chargerPlateforme(p, true);
          ecrire('searchee-messagerie', etat);
          if (r.ok && r.connecte) {
            etat.enAttenteConnexion = null;
            ecrire('searchee-messagerie', etat);
            montrerFeuille(false);
            peindreListe();
            statut(p.nom + ' connecté ✓ · ' + r.n
              + ' conversation(s) lue(s), mise à jour à chaque ouverture.');
            return true;
          }
          if (i + 1 < essais) await new Promise((res) => setTimeout(res, 5000));
        }
        peindreConnect(); montrerFeuille(true);
        statut(p.nom + ' pas encore connecté : ' + (etat['erreur-' + p.id]
          || 'connectez-vous sur la page officielle puis touchez à nouveau Connecter.'));
        return false;
      } finally { verificationEnCours = false;
        if (verificationEnAttente) { const [p2, e2] = verificationEnAttente;
          verificationEnAttente = null; verifierConnexion(p2, e2); } }
    }
    function connecterPlateforme(p) {
      filtre = p.id; conversation = null;
      etat.enAttenteConnexion = { id: p.id, date: Date.now() };
      ecrire('searchee-messagerie', etat);
      $('[data-msg-fil]').hidden = true; $('[data-msg-liste]').hidden = false;
      peindreChips();
      if (window.SearcheeAndroid?.connecterMessagerie) {
        // Android : page officielle DANS Searchee (même session que la
        // lecture invisible). Ouvrir l'appli externe ne connectait rien.
        montrerFeuille(false);
        statut('Connexion ' + p.nom + ' : page officielle ouverte dans Searchee…');
        window.SearcheeAndroid.connecterMessagerie(p.url, p.nom);
        return;
      }
      // Extension : onglet Chrome = même session que la lecture.
      montrerFeuille(false);
      if (typeof chrome !== 'undefined' && chrome.tabs?.create)
        chrome.tabs.create({ url: p.url });
      else window.open(p.url, '_blank');
      statut('Connectez-vous sur ' + p.nom + ' dans l’onglet ouvert, puis revenez ici : '
        + 'Searchee vérifie automatiquement.');
      verifierConnexion(p, 8); // vérifications espacées, sans marteler la plateforme
    }
    window.addEventListener('searchee-connexion-messagerie', () => {
      if (!document.body.contains(zone)) return;
      const att = etat.enAttenteConnexion;
      const p = att && PLATEFORMES.find((x) => x.id === att.id);
      if (p) verifierConnexion(p, 2);
    });
    const peindreConnect = () => {
      feuille.querySelector('[data-msg-connect-liste]').innerHTML = `<div class="msg-connect-ligne">
          <span class="msg-avatar msg-avatar-plat msg-avatar-ia">S</span>
          <span class="msg-connect-texte"><strong>Searchee AI</strong>
          <small>Toujours disponible · rappels et bonnes affaires, sans messages excessifs</small></span>
          <span class="msg-badge-plat msg-badge-ia">IA</span></div>`
        + PLATEFORMES.map((p) => {
        const ok = (etat.connectees || []).includes(p.id);
        return `<div class="msg-connect-bloc">
          <div class="msg-connect-ligne">
          <span class="msg-avatar msg-avatar-plat">${esc(p.nom[0])}</span>
          <span class="msg-connect-texte"><strong>${esc(p.nom)}</strong>
          <small>${ok ? 'Connecté · relu à chaque ouverture' : 'Pas encore connecté'}</small></span>
          <button type="button" class="bouton-filtre" data-msg-aide-email="${p.id}"
            aria-expanded="false">Aide e-mail</button>
          <button type="button" class="bouton-filtre${ok ? '' : ' actif'}"
            data-msg-connect="${p.id}">${ok ? 'Ouvrir' : 'Connecter'}</button></div>
          <div class="msg-aide-email" data-msg-aide-panneau="${p.id}" hidden>
            <strong>Retrouver votre e-mail ${esc(p.nom)}</strong>
            <ol>${p.aideEmail.map((e) => `<li>${esc(e)}</li>`).join('')}</ol>
            <p>${esc(AIDE_EMAIL_REPLI)}</p>
          </div></div>`;
      }).join('');
      feuille.querySelectorAll('[data-msg-connect]').forEach((b) =>
        b.addEventListener('click', () => connecterPlateforme(
          PLATEFORMES.find((x) => x.id === b.dataset.msgConnect))));
      feuille.querySelectorAll('[data-msg-aide-email]').forEach((b) =>
        b.addEventListener('click', () => {
          const panneau = feuille.querySelector(
            '[data-msg-aide-panneau="' + b.dataset.msgAideEmail + '"]');
          if (!panneau) return;
          const ouvrir = panneau.hidden;
          feuille.querySelectorAll('[data-msg-aide-panneau]').forEach((x) => { x.hidden = true; });
          feuille.querySelectorAll('[data-msg-aide-email]').forEach((x) =>
            x.setAttribute('aria-expanded', 'false'));
          panneau.hidden = !ouvrir;
          b.setAttribute('aria-expanded', ouvrir ? 'true' : 'false');
          if (ouvrir) panneau.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }));
    };
    $('[data-msg-connecter]').addEventListener('click', () => {
      peindreConnect(); montrerFeuille(true);
    });
    feuille.querySelector('[data-msg-sheet-fermer]')
      .addEventListener('click', () => montrerFeuille(false));
    feuille.addEventListener('click', (ev) => {
      if (ev.target === ev.currentTarget) montrerFeuille(false);
    });
    // Retour dans l'app / réouverture : relecture immédiate.
    const relire = () => { if (iaSeule) return; if (!document.hidden && document.body.contains(zone)) {
      const att = etat.enAttenteConnexion;
      const p = att && Date.now() - (att.date || 0) < 10 * 60000
        && PLATEFORMES.find((x) => x.id === att.id);
      if (p && !conversation) { verifierConnexion(p, 2); return; }
      conversation ? ouvrirFil(conversation) : chargerListe(true); } };
    document.addEventListener('visibilitychange', relire);
    window.addEventListener('pageshow', relire);
    window.addEventListener('focus', relire);
    $('[data-msg-officiel]').addEventListener('click', ouvrirOfficiel);
    $('[data-msg-copier]').addEventListener('click', async () => {
      const t = $('[data-msg-texte]').value;
      let ok = false;
      try { ok = !!window.SearcheeAndroid?.copier?.(t); } catch {}
      if (!ok) { try { await navigator.clipboard.writeText(t); ok = true; } catch {} }
      statut(ok ? 'Message copié.' : 'Copie impossible ici.');
    });
    const champMsg = $('[data-msg-texte]');
    const ajusterChamp = () => { champMsg.style.height = 'auto';
      champMsg.style.height = Math.min(champMsg.scrollHeight, 128) + 'px'; };
    champMsg.addEventListener('input', ajusterChamp);
    champMsg.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
        ev.preventDefault(); $('[data-msg-envoyer]').click(); } });
    let envoiEnCours = false;
    $('[data-msg-envoyer]').addEventListener('click', async () => {
      if (envoiEnCours) return; // double tap = un seul envoi
      const texte = $('[data-msg-texte]').value.trim();
      if (!texte || !conversation) { statut('Écrivez un message d’abord.'); return; }
      $('[data-msg-texte]').value = ''; ajusterChamp();
      envoiEnCours = true; $('[data-msg-envoyer]').disabled = true;
      try { await envoyerMessage(texte); }
      finally { envoiEnCours = false; $('[data-msg-envoyer]').disabled = false; }
    });
    async function envoyerMessage(texte) {
      const conv = conversation; // capturé : l'utilisateur peut changer de fil pendant l'envoi
      if (conv.plateforme === 'ia') {
        const ia = etatIA(etat);
        ia.messages.push({ texte, date: Date.now(), moi: true });
        ia.nonLu = false;
        ecrire('searchee-messagerie', etat);
        const enteteIA = { personne: 'Searchee AI' };
        peindreMessages(ia.messages, enteteIA);
        $('[data-msg-messages]').insertAdjacentHTML('beforeend',
          '<div class="msg-bulle msg-reflexion" data-msg-reflexion>'
          + '<span></span><span></span><span></span></div>');
        $('[data-msg-messages]').scrollTop = $('[data-msg-messages]').scrollHeight;
        statut('');
        $('[data-msg-envoyer]').disabled = true;
        try {
          const r = window.SearcheeAI?.repondre
            ? await window.SearcheeAI.repondre(texte, { donnees: donneesIA(), historique: ia.messages.slice(-12) })
            : { texte: reponseIA(texte) };
          ia.messages.push({ texte: r.texte, date: Date.now(), moi: false,
            lien: r.reco?.url || '', titre: r.reco?.titre || '',
            photo: r.reco?.photo || r.reco?.image || '',
            prix: prixTxt(r.reco?.prix) });
        } catch {
          ia.messages.push({ texte: 'Je n’ai pas pu répondre cette fois. Réessayez, ou posez-moi une question sur le fonctionnement de Searchee.', date: Date.now(), moi: false });
        } finally {
          $('[data-msg-envoyer]').disabled = false;
          if (ia.messages.length > 200) ia.messages = ia.messages.slice(-200);
          ecrire('searchee-messagerie', etat);
          if (conversation?.plateforme === 'ia') {
            peindreMessages(ia.messages, enteteIA);
            statut('');
          }
        }
        return;
      }
      if (conv.sansLienDirect) {
        try { await navigator.clipboard.writeText(texte); } catch {}
        try { window.SearcheeAndroid?.copier?.(texte); } catch {}
        statut('Message copié : cette conversation n’a pas de lien direct, ouvrez la messagerie officielle pour l’envoyer.');
        return;
      }
      const entree = { url: conv.url, texte, date: Date.now(),
        plateforme: conv.plateforme };
      // Dernier message = le nôtre : la conversation passe en haut.
      const listePlat = etat['conversations-' + conv.plateforme] || [];
      const convCache = listePlat.find((c) => c.url === conv.url);
      if (convCache) { convCache.dateISO = new Date().toISOString();
        convCache.heure = new Date().toLocaleTimeString('fr-FR',
          { hour: '2-digit', minute: '2-digit' });
        convCache.extrait = texte; convCache.nonLu = false; }
      etat.enAttente = [...(etat.enAttente || []), entree];
      ecrire('searchee-messagerie', etat);
      statut('Envoi via ' + platDe(conv).nom
        + ' en arrière-plan… (peut prendre environ une minute)');
      if (await envoyerUn(entree)) {
        etat.enAttente = (etat.enAttente || []).filter((e) => e !== entree);
        ecrire('searchee-messagerie', etat);
        if (conversation === conv) statut('Message envoyé sur ' + platDe(conv).nom + '.');
        setTimeout(() => { if (conversation === conv) ouvrirFil(conv, true); }, 800);
      } else {
        statut('Envoi pas encore confirmé : message gardé en attente, '
          + 'nouvel essai automatique dans une minute environ. Vous pouvez aussi toucher '
          + '« Ouvrir l’officiel » (message copié).');
        try { await navigator.clipboard.writeText(texte); } catch {}
        try { window.SearcheeAndroid?.copier?.(texte); } catch {}
        if (conversation === conv) ouvrirFil(conv);
      }
    }
    if (iaSeule) {
      $('[data-msg-fermer]').hidden = false;
      ouvrirFil(conversationIA(etat));
      setTimeout(() => $('[data-msg-texte]')?.focus({ preventScroll: true }), 80);
    } else chargerListe();
    /* 4.8.9 scan arrière-plan : quand le préchargement trouve un
       nouveau message, seule la conversation concernée est touchée
       (sa ligne, et son fil s'il est ouvert). Sinon, interface intacte. */
    const surMajArrierePlan = (e) => {
      if (!document.body.contains(zone)) {
        window.removeEventListener('searchee-messagerie-maj', surMajArrierePlan);
        return;
      }
      const cles = e.detail?.cles || [];
      if (!cles.length) return;
      const frais = lire('searchee-messagerie', {});
      for (const p of PLATEFORMES)
        if (frais['conversations-' + p.id])
          etat['conversations-' + p.id] = frais['conversations-' + p.id];
      if (frais.connectees) etat.connectees = frais.connectees;
      if (conversation) {
        if (cles.includes(cleConversation(conversation))
            && conversation.plateforme !== 'ia')
          ouvrirFil(conversation, true);
        peindreListe(); // ligne concernée seulement (diff), liste cachée prête
      } else peindreListe();
    };
    window.addEventListener('searchee-messagerie-maj', surMajArrierePlan);
    const hote = zone.closest('.msg-panneau') || zone;
    clearInterval(hote._msgTimer);
    let dernierRafraichissement = Date.now();
    hote._msgTimer = setInterval(() => {
      if (!document.body.contains(zone)) { clearInterval(hote._msgTimer); return; }
      if (document.hidden) return;
      if (iaSeule) return;
      /* 4.9.27 : seule la conversation ouverte est relue (20 s,
         pour voir une offre acceptée vite) ; la liste toutes les
         60 s. Jamais les deux en même temps. */
      const delai = conversation ? 20000 : 60000;
      if (Date.now() - dernierRafraichissement < delai) return;
      dernierRafraichissement = Date.now();
      if (conversation) { ouvrirFil(conversation, true); reessayerEnAttente(); }
      else chargerListe(true);
    }, 10000);
    return zone;
  }
  let prechargeEnCours = false, dernierPrechargement = 0;
  async function precharger(force) {
    if (prechargeEnCours) return;
    if (!force && Date.now() - dernierPrechargement < 55000) return;
    dernierPrechargement = Date.now();
    if (window.SearcheePlus && !window.SearcheePlus.estPlus()) return;
    prechargeEnCours = true;
    try {
      const etat = lire('searchee-messagerie', {});
      genererMessagesIA(etat); // Searchee AI, même hors onglet messagerie
      ecrire('searchee-messagerie', etat);
      // TOUTES les plateformes, à chaque ouverture, même hors onglet.
      const attente = etat.enAttenteConnexion;
      const ids = attente && Date.now() - (attente.date || 0) < 10 * 60000
        ? [attente.id] : (etat.connectees || []);
      // 4.3.7 : toutes les plateformes connectées EN PARALLÈLE dès
      // l'ouverture, chacune met le cache à jour dès qu'elle répond.
      const clesChangees = [];
      await Promise.all(ids.map(async (id) => {
        const p = PLATEFORMES.find((x) => x.id === id);
        if (!p) return;
        const r = await transportListe(p);
        if (r?.ok) {
          const fraiches = (r.conversations || []).filter(estVraie);
          const avant = (etat['conversations-' + p.id] || [])
            .map((c) => ({ ...c, plateforme: p.id }));
          const apres = fraiches.map((c) => ({ ...c, plateforme: p.id }));
          const d = diffConversations(avant, apres);
          clesChangees.push(...d.ajoutees, ...d.modifiees, ...d.supprimees);
          if (fraiches.length || r.connecte) etat['conversations-' + p.id] = fraiches;
          else if (Array.isArray(etat['conversations-' + p.id]))
            etat['conversations-' + p.id] =
              etat['conversations-' + p.id].filter(estVraie);
          if (r.connecte) etat.connectees = [...new Set([...(etat.connectees || []), p.id])];
          etat['erreur-' + p.id] = '';
        } else if (/pas connecté|connecte-toi|connectez-vous|non confirmée/i.test(r?.message || '')) {
          etat.connectees = (etat.connectees || []).filter((x) => x !== p.id);
          etat['erreur-' + p.id] = r.message;
        }
        ecrireDiffere('searchee-messagerie', etat);
      }));
      // Fusion : relire l'état frais avant d'écrire, pour ne pas perdre
      // un message envoyé ou une réponse IA pendant le préchargement.
      const frais = lire('searchee-messagerie', {});
      for (const p of PLATEFORMES) {
        if (etat['conversations-' + p.id]) frais['conversations-' + p.id] = etat['conversations-' + p.id];
        if (etat['erreur-' + p.id] != null) frais['erreur-' + p.id] = etat['erreur-' + p.id];
      }
      if (etat.connectees) frais.connectees = etat.connectees;
      if (!frais.ia || !(frais.ia.messages || []).length) frais.ia = etat.ia;
      Object.assign(etat, frais);
      ecrire('searchee-messagerie', etat);
      const nonLus = filtrerSemaine(PLATEFORMES.flatMap((p) =>
        etat['conversations-' + p.id] || [])).filter((c) => c.nonLu).length
        + (etatIA(etat).nonLu ? 1 : 0);
      try { window.SearcheeAndroid?.majWidgetType?.('messagerie', 'Messagerie',
        nonLus ? `${nonLus} message(s) non lu(s)` : 'Aucun message non lu.'); } catch {}
      document.querySelectorAll('a[href*="messagerie"]').forEach((a) => {
        if (a.dataset.msgNonLus === String(nonLus)) return; // pas de repeint
        a.dataset.msgNonLus = String(nonLus);
        a.querySelector('.msg-badge')?.remove();
        if (nonLus) a.insertAdjacentHTML('beforeend',
          `<span class="msg-badge" aria-label="${nonLus} non lu(s)">${nonLus}</span>`);
      });
      /* Sans changement : aucun événement, interface strictement intacte. */
      if (clesChangees.length) try {
        window.dispatchEvent(new CustomEvent('searchee-messagerie-maj',
          { detail: { cles: [...new Set(clesChangees)] } }));
      } catch {}
    } finally { prechargeEnCours = false; }
  }
  window.SearcheeMessagerie = { ouvrirMessagerie, ouvrirIA: () => ouvrirMessagerie(null, { ia: true }), PLATEFORMES, IA, precharger, genererMessagesIA, candidatsIA, conversationIA, reponseIA,
    filtrerSemaine, estActuelle, dateConversation, trierConversations, sensConversation, estVraie, signatureConversation, cleConversation, diffConversations, signatureMessage, diffMessages, statutOffreDepuisTexte, offresDepuisMessages, prixNombre, STATUTS_OFFRE };
  const demarrer = () => {
    document.querySelector('#btn-searchee-ai')?.addEventListener('click',
      () => ouvrirMessagerie(null, { ia: true }));
    const zones = document.querySelectorAll('[data-messagerie-searchee]');
    if (zones.length) zones.forEach((c) => ouvrirMessagerie(c));
    // Chaque ouverture de l'app, quel que soit l'onglet : chargement
    // de TOUTES les conversations en arrière-plan + badge non-lus.
    precharger(true);
    document.addEventListener('visibilitychange',
      () => { if (!document.hidden) precharger(); });
    window.addEventListener('pageshow', precharger);
    window.addEventListener('focus', precharger);
    // 4.3.7 ping d'arrière-plan : tant que l'app vit, les
    // plateformes connectées restent à jour et la session reste
    // chaude — toutes les minutes au premier plan, toutes les
    // 5 minutes en arrière-plan (connectées seulement, une
    // lecture par plateforme à la fois : pas de martelage).
    setInterval(() => { if (!document.hidden) precharger(); }, 120000);
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();
})();
