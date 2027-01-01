function extraireMessagerie() {
  /* 4.1.6 : messagerie normale, semaine en cours seulement.
     Date/statut extraits : vendu/abandonné/archivé et > 7 jours
     sont masqués côté interface. Analyse réelle de la page officielle.
     - navigation / connexion / pied de page JAMAIS pris pour des
       conversations (bug Vinted « Aller au contenu »,
       « S'inscrire | Se connecter ») ;
     - conversation = lien avec identifiant de fil, personne, annonce,
       extrait, heure, non-lu, photo quand lisibles ;
     - messages du fil reconstruits avec sens (moi / l'autre), heure.
     Fonction autonome (sérialisée par Chrome, relue par Android). */
  const propre = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const sansAccent = (s) => propre(s).normalize('NFD')
    .replace(/[̀-ͯ]/g, '').toLowerCase();
  const texte = document.body?.innerText || '';
  const bloque = /captcha|je ne suis pas un robot|vérification de sécurité|security check|are you a robot|datadome|confirmation requise|s'agit-il de vous|activité inhabituelle|confirmez votre identité|vérifiez que vous êtes humain|press and hold|maintenez enfoncé/i
    .test(texte.slice(0, 8000));
  const NAV = /^(tout|tous|non lus|non lu|achats|ventes|all|unread|buying|selling|purchases|sales|archivé|archivés|archived|en cours|terminé|terminés|aller au contenu|skip to content|s'inscrire|se connecter|connexion|inscription|log in|sign in|sign up|accueil|home|menu|rechercher|search|vendre|sell|mes favoris|favoris|favorites|profil|profile|paramètres|settings|aide|help|messagerie|messages|inbox|boîte de réception|notifications|panier|cart|catégories|categories|femmes|hommes|enfants|maison|découvrir|discover|nouveautés|marques|brands|voir tout|see all|retour|back|fermer|close|conditions|confidentialité|privacy|cookies|à propos|about|contact|télécharger l'application|get the app)$/i;
  const estNav = (s) => {
    const x = propre(s);
    if (x.length < 2) return true;
    if (NAV.test(x)) return true;
    if (/s'inscrire\s*\|\s*se connecter|se connecter\s*\|\s*s'inscrire/i.test(x)) return true;
    if (/^(aller au|aller a|aller à|skip to|jump to)\b/i.test(x)) return true;
    if (/(pied de page|haut de page|footer|back to top|retour en haut)/i.test(x)) return true;
    return false;
  };
  // Lien de fil réel : identifiant dans le chemin ou les paramètres.
  const estFil = (url) => {
    let u;
    try { u = new URL(url); } catch { return false; }
    const chemin = u.pathname.replace(/\/+$/, '');
    if (/\/(login|signin|sign-in|signup|sign-up|auth|register|compte|account\/login)/i
        .test(chemin)) return false;
    if (/leboncoin\./i.test(u.hostname))
      return /\/(messages|messaging)\/[^/]+/i.test(chemin)
        || (/\/(messages|messaging)$/i.test(chemin)
          && /[?&](conversation|conversationId|thread|threadId|id)=/i.test(u.search));
    if (/vinted\./i.test(u.hostname))
      return /\/inbox\/[^/]+/i.test(chemin)
        || (/\/inbox$/i.test(chemin) && /[?&](thread|conversation|id)=/i.test(u.search));
    if (/ebay\./i.test(u.hostname))
      return /\/(messages|messaging)\/[^/]+/i.test(chemin)
        || /[?&](msg|message|thread|conversation)[^=]*=[^&]+/i.test(u.search);
    if (/facebook\./i.test(u.hostname))
      return /\/messages\/t\/[^/]+/i.test(chemin)
        || /\/marketplace\/inbox\/[^/]+/i.test(chemin);
    if (/etsy\./i.test(u.hostname))
      return /\/your\/conversations\/[^/]+/i.test(chemin);
    return /\/(messages|inbox|conversation|thread|chat)\/[^/]{2,}/i.test(chemin);
  };
  const prixDe = (s) => {
    const m = propre(s).match(/\d[\d\s.,]*\s*(€|eur\b)/i);
    return m ? propre(m[0]) : '';
  };
  const heureDe = (el, lignes) => {
    const t = el.querySelector?.('time');
    if (t) return propre(t.innerText || t.getAttribute('datetime') || '');
    const ligne = lignes.find((l) =>
      /^(\d{1,2}[:h]\d{2}|(hier|aujourd'hui|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)( \d{1,2}[:h]\d{2})?|\d{1,2}\/\d{1,2}(\/\d{2,4})?( \d{1,2}[:h]\d{2})?|\d{1,2}(er)? (janv?|févr?|mars|avr|mai|juin|juil|août|sept?|oct|nov|déc)\.?( \d{4})?|il y a \d+ (min|h|j|jours?|heures?|semaines?)|\d+ (min|h|j))$/i
        .test(propre(l)));
    return ligne ? propre(ligne) : '';
  };
  const convs = [], vus = new Set();
  document.querySelectorAll('a[href]').forEach((a) => {
    const url = a.href;
    if (!estFil(url) || vus.has(url)) return;
    if (a.closest('footer, header, nav, [role="navigation"], [role="contentinfo"], [role="banner"]')) return;
    try { const u = new URL(url);
      if (u.hash && u.pathname === location.pathname && !u.search) return;
    } catch { return; }
    const carte = a.closest('li, article, [role="listitem"]') || a;
    const brut = propre(carte.innerText || a.innerText || '');
    if (!brut || estNav(brut)) return;
    // Lignes visibles de la carte : personne / annonce / extrait / heure
    const lignes = (carte.innerText || a.innerText || '')
      .split(/\n+/).map(propre).filter((l) => l && !estNav(l));
    const utiles = lignes.filter((l) =>
      !/^(non lu|unread|nouveau|new|\d+)$/i.test(l));
    if (!utiles.length) return;
    const heure = heureDe(carte, lignes);
    const prix = prixDe(brut);
    // « personne - 29/12/2026 » (Leboncoin) : la méta donne la personne,
    // la 1re ligne est le titre de l'annonce, la 2e l'extrait.
    let personneMeta = '', dateMeta = '';
    const sansMeta = [];
    for (const l of utiles) {
      const mm = l.match(/^(.{1,60}?)\s*[-·—]\s*(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|hier|aujourd'hui|\d{1,2}[:h]\d{2}|il y a .+)$/i);
      if (mm && !personneMeta && !estNav(mm[1])) { personneMeta = propre(mm[1]); dateMeta = propre(mm[2]); }
      else if (l !== heure && l !== prix) sansMeta.push(l);
    }
    const img = carte.querySelector?.('img');
    const altImg = propre(img?.alt || '');
    let personne = personneMeta, annonce = '', extrait = '';
    if (personneMeta) {
      annonce = sansMeta[0] || altImg;
      extrait = sansMeta.length > 1 ? sansMeta[1] : '';
    } else if (altImg && !estNav(altImg) && sansMeta.length >= 2) {
      annonce = altImg; personne = sansMeta[0];
      extrait = sansMeta[sansMeta.length - 1] === personne ? '' : sansMeta[sansMeta.length - 1];
    } else if (sansMeta.length >= 3) {
      annonce = sansMeta[0]; extrait = sansMeta[1]; personne = sansMeta[2];
    } else if (sansMeta.length === 2) {
      annonce = sansMeta[0]; extrait = sansMeta[1]; personne = 'Conversation';
    } else { personne = sansMeta[0] || 'Conversation'; }
    if (estNav(personne) || estNav(annonce)) return;
    const heureFinale = heure || dateMeta;
    const nonLu = !!carte.querySelector?.(
      '[class*="unread" i], [data-testid*="unread" i], [aria-label*="non lu" i], [aria-label*="unread" i]')
      || /\bnon lu\b|\bunread\b/i.test(brut);
    const statut = /\b(vendu|vendue|sold|abandonné|abandonnee|archivé|archivee|terminé|terminee|annulé|annulee|clôturé|cloturee|indisponible|supprimé|supprimee)\b/i
      .test(brut) ? 'termine' : 'actuel';
    let dateISO = '';
    const dt = carte.querySelector?.('time[datetime]')?.getAttribute('datetime') || '';
    if (dt && !Number.isNaN(Date.parse(dt))) dateISO = new Date(dt).toISOString();
    if (!dateISO) {
      const rel = brut.match(/il y a\s+(\d+)\s*(min|minutes?|h|heures?|j|jours?|semaines?)/i);
      if (rel) {
        const n = Number(rel[1]), u = rel[2].toLowerCase();
        const ms = u.startsWith('min') ? n*6e4 : u.startsWith('h') ? n*36e5
          : u.startsWith('sem') ? n*7*864e5 : n*864e5;
        dateISO = new Date(Date.now() - ms).toISOString();
      } else if (/\bhier\b/i.test(brut) || /^\d{1,2}[:h]\d{2}$/.test(heureFinale)
          || /aujourd'hui|à l'instant/i.test(brut)) {
        // 4.4.0 : « 16:05 » = aujourd'hui 16:05, « hier » = hier —
        // avant tout valait « maintenant », tri impossible.
        const d = new Date(); d.setSeconds(0, 0);
        const hm = String(heureFinale).match(/(\d{1,2})[:h](\d{2})/);
        if (hm) d.setHours(+hm[1], +hm[2], 0, 0);
        if (/\bhier\b/i.test(heureFinale) || (/\bhier\b/i.test(brut) && !hm)) d.setDate(d.getDate() - 1);
        else if (hm && +d > Date.now() + 5 * 6e4) d.setDate(d.getDate() - 1);
        dateISO = d.toISOString();
      }
      else {
        const dm = brut.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
        if (dm) {
          const now = new Date();
          let an = dm[3] ? Number(dm[3]) : now.getFullYear();
          if (an < 100) an += 2000;
          let d = new Date(an, Number(dm[2])-1, Number(dm[1]));
          if (!dm[3] && d > now) d = new Date(an-1, Number(dm[2])-1, Number(dm[1]));
          if (!Number.isNaN(d)) dateISO = d.toISOString();
        } else {
          const jours = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
          const j = jours.findIndex((x) => new RegExp('\\b'+x+'\\b','i').test(brut));
          if (j >= 0) {
            const now = new Date(); let ecart = (now.getDay() - j + 7) % 7;
            dateISO = new Date(now - ecart*864e5).toISOString();
          }
        }
      }
    }
    const sens = /vous avez vendu|votre annonce|acheteur|vente (en cours|confirmée)|à expédier|colis à envoyer/i.test(brut)
      ? 'vente'
      : /vous avez acheté|vendeur|achat (en cours|confirmé)|commande|colis en route|livraison/i.test(brut)
        ? 'achat' : '';
    vus.add(url);
    convs.push({ sens, titre: personne.slice(0, 80), personne: personne.slice(0, 80),
      annonce: annonce.slice(0, 120), extrait: extrait.slice(0, 220),
      prix, heure: heureFinale, dateISO, statut, nonLu,
      photo: (img?.currentSrc || img?.src || img?.dataset?.src
        || (img?.srcset ? img.srcset.split(',').pop().trim().split(/\s+/)[0] : '') || ''), url });
  });
  // 4.3.3 : beaucoup de messageries modernes affichent des lignes
  // cliquables SANS lien <a> (div/bouton onClick). Sans ce repli,
  // extraction = 0 conversation alors que l'utilisateur est connecté
  // (constaté en test réel). On lit ces lignes et on reconstruit
  // l'URL du fil depuis l'identifiant porté par la ligne quand il
  // existe ; sinon la ligne est affichée mais renvoie à la boîte
  // officielle (jamais de fausse conversation inventée).
  if (convs.length === 0) {
    const baseFil = /leboncoin\./i.test(location.hostname) ? location.origin + '/messages/id/'
      : /vinted\./i.test(location.hostname) ? location.origin + '/inbox/'
      : /ebay\./i.test(location.hostname) ? location.origin + '/mye/myebay/messages/'
      : /facebook\./i.test(location.hostname) ? location.origin + '/messages/t/'
      : /etsy\./i.test(location.hostname) ? location.origin + '/your/conversations/'
      : location.origin + location.pathname.replace(/\/+$/, '') + '/';
    const lignes = [...document.querySelectorAll(
      '[data-testid*="conversation" i], [data-testid*="thread" i],'
      + ' [class*="conversation" i], [class*="thread-item" i],'
      + ' [class*="inbox-item" i], [role="listitem"], main li, main article')]
      .filter((el) => !el.closest('footer, header, nav, [role="navigation"], [role="banner"]'));
    const vusLigne = new Set();
    for (const el of lignes) {
      if (convs.length >= 60) break;
      // Ne garder que les feuilles : pas le conteneur de toute la liste.
      if (lignes.some((autre) => autre !== el && el.contains(autre)
          && propre(autre.innerText).length > 3)) continue;
      const brut = propre(el.innerText || '');
      if (brut.length < 4 || brut.length > 600 || estNav(brut)) continue;
      const ls = (el.innerText || '').split(/\n+/).map(propre)
        .filter((l) => l && !estNav(l)
          && !/^(non lu|unread|nouveau|new|\d+)$/i.test(l));
      if (!ls.length) continue;
      const lien = el.querySelector?.('a[href]');
      let url = lien && estFil(lien.href) ? lien.href : '';
      if (!url) {
        const anc = el.closest?.('[data-conversation-id],[data-thread-id],[data-id]');
        const idBrut = el.getAttribute?.('data-conversation-id')
          || el.getAttribute?.('data-thread-id') || el.getAttribute?.('data-id')
          || el.dataset?.conversationId || el.dataset?.threadId
          || anc?.getAttribute?.('data-conversation-id')
          || anc?.getAttribute?.('data-thread-id') || '';
        const id = String(idBrut).trim();
        if (/^[A-Za-z0-9_-]{2,80}$/.test(id)) url = baseFil + id;
      }
      if (!url) {
        // L'identifiant est souvent dans le HTML de la ligne
        // (href relatif, data-*, JSON inline) sans <a> cliquable.
        const html = String(el.innerHTML || '');
        const m = html.match(/\/(?:messages\/id|inbox|your\/conversations|messages\/t)\/([A-Za-z0-9_-]{2,80})/)
          || html.match(/(?:conversation|thread)[_-]?id["'\s:=]+["']?([A-Za-z0-9_-]{2,80})/i);
        if (m) url = baseFil + m[1];
      }
      const cle = url || brut.slice(0, 120);
      if (vusLigne.has(cle) || (url && vus.has(url))) continue;
      const heure = heureDe(el, ls);
      const prix = prixDe(brut);
      const sansMeta = ls.filter((l) => l !== heure && l !== prix);
      if (!sansMeta.length) continue;
      // 4.5.1 : un onglet/filtre seul (Tout, Non lus…) n'est pas une
      // conversation. Sans lien direct, exiger des preuves réelles :
      // heure/prix/photo ou au moins 2 lignes distinctes.
      const img0 = el.querySelector?.('img');
      if (!url && !heure && !prix && !(img0?.currentSrc || img0?.src) && sansMeta.length < 2) continue;
      if (sansMeta.length === 1 && estNav(sansMeta[0])) continue;
      const img = el.querySelector?.('img');
      const altImg = propre(img?.alt || '');
      let personne = 'Conversation', annonce = '', extrait = '';
      if (sansMeta.length >= 3) { annonce = sansMeta[0]; extrait = sansMeta[1]; personne = sansMeta[2]; }
      else if (sansMeta.length === 2) { annonce = sansMeta[0]; extrait = sansMeta[1]; }
      else { annonce = altImg || sansMeta[0]; extrait = altImg ? sansMeta[0] : ''; }
      if (estNav(personne) || estNav(annonce)) continue;
      vusLigne.add(cle); if (url) vus.add(url);
      convs.push({ sens: '', titre: personne.slice(0, 80),
        personne: personne.slice(0, 80), annonce: annonce.slice(0, 120),
        extrait: extrait.slice(0, 220), prix, heure, dateISO: '',
        statut: 'actuel',
        nonLu: /\bnon lu\b|\bunread\b/i.test(brut),
        photo: img?.currentSrc || img?.src || '',
        url: url || location.href, sansLienDirect: !url });
    }
  }
  // 4.3.6 : les SPA (Leboncoin/Vinted en Next.js) portent souvent
  // les conversations dans le JSON de la page alors que la liste
  // DOM est virtualisée/vide dans une WebView couverte. Lecture
  // générique et prudente : objet avec id de conversation + dernier
  // message/participant/annonce. Aucun appel réseau ajouté.
  let filsJson = 0;
  if (convs.length === 0) {
    try {
      const baseFilJson = /leboncoin\./i.test(location.hostname) ? location.origin + '/messages/id/'
        : /vinted\./i.test(location.hostname) ? location.origin + '/inbox/'
        : /ebay\./i.test(location.hostname) ? location.origin + '/mye/myebay/messages/'
        : /facebook\./i.test(location.hostname) ? location.origin + '/messages/t/'
        : /etsy\./i.test(location.hostname) ? location.origin + '/your/conversations/' : '';
      const txtDe = (v) => typeof v === 'string' ? propre(v)
        : propre(v?.body || v?.text || v?.content || v?.title || v?.name
          || v?.username || v?.login || '');
      const vusObj = new Set(); let budget = 20000;
      const marcher = (o, prof) => {
        if (!o || typeof o !== 'object' || prof > 12 || budget-- <= 0
            || vusObj.has(o) || convs.length >= 60) return;
        vusObj.add(o);
        if (!Array.isArray(o)) {
          const id = o.conversationId || o.conversation_id || o.threadId
            || o.thread_id || ((o.lastMessage || o.last_message
              || o.participant || o.otherUser || o.other_user) ? o.id : '');
          const dernier = o.lastMessage || o.last_message || o.lastMessageText || '';
          const part = o.participant || o.otherUser || o.other_user
            || o.interlocutor || o.sender || o.buyer || o.seller || '';
          const ann = o.ad || o.listing || o.item || o.product || o.subject || '';
          if (baseFilJson && /^[A-Za-z0-9_-]{2,80}$/.test(String(id || ''))
              && (dernier || part || ann)) {
            const url = baseFilJson + id;
            if (!vus.has(url)) {
              vus.add(url); filsJson++;
              const dateBrute = o.updatedAt || o.updated_at || o.lastMessageAt
                || o.last_message_at || o.createdAt || '';
              convs.push({ sens: '', titre: txtDe(part).slice(0, 80) || 'Conversation',
                personne: txtDe(part).slice(0, 80) || 'Conversation',
                annonce: txtDe(ann).slice(0, 120),
                extrait: txtDe(dernier).slice(0, 220),
                prix: prixDe(txtDe(ann) + ' ' + (o.price?.value ?? o.price ?? '')),
                heure: '', dateISO: dateBrute && !Number.isNaN(Date.parse(dateBrute))
                  ? new Date(dateBrute).toISOString() : '',
                statut: 'actuel',
                nonLu: !!(o.unread || o.unreadCount || o.unseenCount || o.isUnread),
                photo: propre(ann?.image?.url || ann?.photo?.url
                  || ann?.images?.[0]?.url || o.image?.url || ''), url });
            }
          }
        }
        for (const v of Object.values(o)) marcher(v, prof + 1);
      };
      document.querySelectorAll(
        'script[type="application/json"], script#__NEXT_DATA__, script[type="application/ld+json"]')
        .forEach((s) => { try { marcher(JSON.parse(s.textContent || ''), 0); } catch {} });
    } catch { /* JSON illisible : le DOM reste la source */ }
  }
  const consentement = convs.length === 0
    && /nous utilisons des cookies|accepter (tous )?les cookies|tout accepter|consentement|cookie consent/i
      .test(texte.slice(0, 6000));
  // Connexion requise : mot de passe, URL de login, ou aucun fil réel
  // avec un appel à se connecter bien visible (cas Vinted déconnecté).
  const appelConnexion = /s'inscrire\s*\|\s*se connecter|connectez-vous pour|se connecter pour (voir|accéder|lire)|log in to (see|view|access)/i
    .test(texte.slice(0, 6000));
  // 4.3.5 : un champ mot de passe CACHÉ dans le DOM (modale de
  // connexion de l'en-tête, fréquente chez Leboncoin) ne prouve pas
  // qu'on est déconnecté. Seul un champ visible compte, et des
  // conversations réelles prouvent la connexion quoi qu'il arrive.
  const mdpVisible = [...document.querySelectorAll('input[type="password"]')]
    .some((el) => { const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0
        && getComputedStyle(el).visibility !== 'hidden'; });
  const compteFort = /se déconnecter|déconnexion|log ?out|sign out|mon compte|mes annonces|mes ventes|mes achats|my account|mes transactions|mon portefeuille/i
    .test(texte.slice(0, 8000));
  const login = convs.length === 0 && (mdpVisible
    || /^auth\./i.test(location.hostname)
    || /\/(login|signin|sign-in|auth|connexion)\b/i.test(location.pathname)
    || (appelConnexion && !compteFort));
  // Fil ouvert : messages, sens et heure, doublons parent/enfant retirés.
  const candidats = [];
  document.querySelectorAll(
    '[data-testid*="message" i], [class*="message" i], [class*="bubble" i], [role="log"] p, main p')
    .forEach((el) => {
      const t = propre(el.innerText || '');
      if (t.length < 1 || t.length > 2000 || estNav(t)) return;
      if (/^(envoyer|send|répondre|reply|écrire un message|write a message)$/i.test(t)) return;
      candidats.push(el);
    });
  const feuilles = candidats.filter((el) =>
    !candidats.some((autre) => autre !== el && el.contains(autre)
      && propre(autre.innerText) === propre(el.innerText)));
  const messages = [];
  for (const el of feuilles) {
    const t = propre(el.innerText || '');
    // « Oui », « Merci » répétés sont de vrais messages : on ne retire
    // que le doublon DOM strictement adjacent (copie responsive).
    const prec = messages[messages.length - 1];
    const marqueurs = sansAccent((el.className || '') + ' '
      + (el.getAttribute?.('data-testid') || '') + ' '
      + (el.getAttribute?.('aria-label') || '') + ' '
      + (el.parentElement?.className || ''));
    let moi = /(^|[-_ ])(mine|me|own|sent|outgoing|sender|moi|envoye)([-_ ]|$)/.test(marqueurs)
      || /vous avez|you sent|message envoyé par vous/.test(marqueurs);
    if (!moi && !/(theirs|received|incoming|recu|other)/.test(marqueurs)) {
      try {
        const r = el.getBoundingClientRect();
        const parent = el.parentElement?.getBoundingClientRect();
        if (parent && parent.width > 0 && r.width < parent.width * 0.92)
          moi = (r.left - parent.left) > parent.width * 0.32;
      } catch { /* sens inconnu : affiché à gauche */ }
    }
    const heureEl = el.querySelector?.('time')
      || el.parentElement?.querySelector?.('time');
    // « Vu » seulement si la plateforme l'écrit (vu/lu/seen/read,
    // aria-label d'icône) — jamais deviné.
    const autour = sansAccent(((el.parentElement?.innerText || '') + ' '
      + (el.parentElement?.getAttribute?.('aria-label') || '') + ' '
      + [...(el.parentElement?.querySelectorAll?.('[aria-label]') || [])]
        .map((x) => x.getAttribute('aria-label')).join(' ')).slice(0, 600));
    const vu = !!moi && /\b(vu|lu|seen|read)\b/.test(autour.replace(
      sansAccent(t).slice(0, 200), ''));
    if (prec && prec.texte === t.slice(0, 2000) && prec.moi === !!moi
        && !heureEl) continue;
    messages.push({ texte: t.slice(0, 2000), moi: !!moi, vu,
      heure: heureEl ? propre(heureEl.innerText
        || heureEl.getAttribute('datetime') || '') : '' });
  }
  // En-tête du fil : personne + annonce liée, quand lisibles.
  let entete = null;
  const titrePage = propre(document.querySelector('h1, h2')?.innerText || '');
  const lienAnnonce = [...document.querySelectorAll('a[href]')].find((a) =>
    /\/(ad|annonce|items?|listing|marketplace\/item)\//i.test(a.href)
    && propre(a.innerText).length > 3);
  if (titrePage && !estNav(titrePage) || lienAnnonce) {
    entete = { personne: estNav(titrePage) ? '' : titrePage.slice(0, 80),
      annonce: lienAnnonce ? propre(lienAnnonce.innerText).slice(0, 120) : '',
      annonceUrl: lienAnnonce?.href || '',
      prix: prixDe(texte.slice(0, 3000)),
      photo: lienAnnonce?.querySelector?.('img')?.src || '' };
  }
  // Connecté prouvé (4.2.6) : fils/messages réels, boîte vide
  // explicite, ou marqueurs de compte. Sinon « inconnu » : on ne
  // marque JAMAIS connecté sur une page vide/illisible.
  const boiteVide = /aucune conversation|pas encore de (message|conversation)|aucun message|no messages|votre boîte de réception est vide|inbox is empty|vous n'avez (pas encore|aucun|pas de) (de )?(message|conversation)|pas de conversation|aucune conversation pour le moment/i
    .test(texte.slice(0, 6000));
  const compte = /se déconnecter|déconnexion|log ?out|sign out|mon compte|mes annonces|mes ventes|mes achats|my account|mes favoris|mes recherches|mes transactions|mon portefeuille|mes réservations|mes messages/i
    .test(texte.slice(0, 8000))
    || [...document.querySelectorAll('a[href]')].some((a) =>
      /\/(account|compte|profile|profil|mes-annonces|logout|deconnexion)(\/|$|\?)/i
        .test(new URL(a.href, location.href).pathname)
      && !/login|connexion|signin/i.test(a.href));
  const connecte = !login && !bloque
    && (convs.length > 0 || messages.length > 0 || boiteVide || compte);
  /* 4.9.27 offres : état lu dans le fil officiel (jamais deviné).
     Acceptée / refusée / expirée / en attente, montant quand la
     plateforme l'écrit. Sert au suivi dans la messagerie Searchee. */
  const offres = [];
  const montantDe = (s) => {
    const m = String(s || '').match(/(\d[\d\s]*(?:[.,]\d{1,2})?)\s*(?:€|eur\b)/i);
    return m ? Number(m[1].replace(/\s/g, '').replace(',', '.')) : null;
  };
  for (const m of messages) {
    const t = sansAccent(m.texte);
    if (!/offre|offer|proposition de prix|prix propose|vous avez propose|you offered/.test(t)) continue;
    let statutOffre = '';
    if (/offre acceptee|offer accepted|accepte votre offre|accepted your offer|offre validee/.test(t)) statutOffre = 'acceptee';
    else if (/offre refusee|offer declined|offer rejected|refuse votre offre|declined your offer/.test(t)) statutOffre = 'refusee';
    else if (/offre expiree|offer expired|offre annulee|offer cancelled|offer canceled/.test(t)) statutOffre = 'expiree';
    else if (/offre envoyee|offer sent|vous avez propose|you offered|offre en attente|offer pending|en attente de reponse/.test(t)) statutOffre = 'en_attente';
    if (statutOffre) offres.push({ statut: statutOffre,
      prix: montantDe(m.texte), texte: m.texte.slice(0, 220), moi: !!m.moi });
  }
  // Bouton d'offre présent sur la page (fil ou annonce) : l'interface
  // sait alors proposer le panneau d'offre, sinon état honnête.
  const offrePossible = [...document.querySelectorAll('button, a, [role="button"]')]
    .some((b) => /faire une offre|proposer un prix|make (an )?offer|best offer|envoyer une offre/i
      .test(propre((b.innerText || '') + ' ' + (b.getAttribute?.('aria-label') || ''))));
  return { bloque, login, connecte, consentement,
    conversations: convs.slice(0, 60),
    messages: messages.slice(-60), entete, offres, offrePossible,
    url: location.href, titre: document.title,
    diagnostic: { hote: location.hostname, chemin: location.pathname,
      titre: String(document.title || '').slice(0, 80),
      liens: document.querySelectorAll('a[href]').length,
      fils: convs.length, texte: texte.length,
      login, compte, compteFort, boiteVide, consentement, mdpVisible, filsJson,
      etat: bloque ? 'bloque' : login ? 'login' : connecte ? 'connecte' : 'inconnu' } };
}
function envoyerMessagerie(texte) {
  const visible = (el) => { if (!el || el.disabled) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0
      && getComputedStyle(el).visibility !== 'hidden'
      && getComputedStyle(el).display !== 'none'; };
  const champs = [...document.querySelectorAll(
    'textarea, [contenteditable="true"], input[type="text"]')].filter(visible);
  const champ = champs.find((el) => /message|répondre|reply|write/i.test(
      (el.placeholder || '') + ' ' + (el.getAttribute('aria-label') || '')))
    || champs.filter((el) => el.tagName === 'TEXTAREA' || el.isContentEditable).at(-1)
    || champs.at(-1);
  if (!champ) return { ok: false, raison: 'champ-introuvable' };
  champ.focus();
  if (champ.isContentEditable) {
    document.execCommand('selectAll', false, null);
    document.execCommand('insertText', false, texte);
  } else {
    const proto = champ.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(champ, texte);
    champ.value = texte;
  }
  champ.dispatchEvent(new InputEvent('input', { bubbles: true, data: texte }));
  champ.dispatchEvent(new Event('change', { bubbles: true }));
  const boutons = [...document.querySelectorAll('button, [role="button"]')];
  const envoyer = boutons.find((b) => {
    const t = ((b.innerText || '') + ' ' + (b.getAttribute('aria-label') || '')
      + ' ' + (b.title || '')).toLowerCase();
    return /(^|\s)(envoyer|send|répondre|reply)(\s|$)/.test(t) && visible(b);
  });
  if (!envoyer) {
    // Beaucoup de messageries envoient à Entrée, bouton icône sans texte.
    for (const type of ['keydown', 'keypress', 'keyup'])
      champ.dispatchEvent(new KeyboardEvent(type,
        { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
    return { ok: true, clique: true, viaEntree: true };
  }
  envoyer.click();
  return { ok: true, clique: true };
}
function proposerOffreMessagerie(prixTexte) {
  if (window.__sxOffreResult) return window.__sxOffreResult;
  if (window.__sxOffreEnCours) return { enCours: true };
  const prix = Number(String(prixTexte || '').replace(',', '.'));
  if (!prix || prix <= 0) return { ok: false, raison: 'prix-invalide',
    message: 'Prix d’offre invalide.' };
  window.__sxOffreEnCours = true;
  const visible = (el) => { if (!el || el.disabled) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0
      && getComputedStyle(el).visibility !== 'hidden'
      && getComputedStyle(el).display !== 'none'; };
  const propre = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const attendre = (ms) => new Promise((res) => setTimeout(res, ms));
  const boutons = () => [...document.querySelectorAll('button, a, [role="button"]')]
    .filter(visible);
  const texteBouton = (b) => propre((b.innerText || '') + ' '
    + (b.getAttribute?.('aria-label') || '') + ' ' + (b.title || ''));
  const finir = (r) => { window.__sxOffreResult = r;
    window.__sxOffreEnCours = false; return r; };
  (async () => {
    try {
      const textePage = document.body?.innerText || '';
      if (/captcha|je ne suis pas un robot|vérification de sécurité|datadome/i
          .test(textePage.slice(0, 8000)))
        return finir({ ok: false, raison: 'bloque',
          message: 'La plateforme demande une vérification : Searchee ne réessaie pas automatiquement.' });
      // 1) Ouvrir le panneau d'offre si un bouton le propose.
      let champ = null;
      const trouverChamp = () => [...document.querySelectorAll(
        'input[type="number"], input[inputmode="decimal"], input[inputmode="numeric"], input[type="text"]')]
        .filter(visible)
        .find((el) => /prix|offre|offer|€|montant|amount/i.test(
          (el.placeholder || '') + ' ' + (el.getAttribute('aria-label') || '')
          + ' ' + (el.name || '') + ' ' + (el.id || '')))
        || [...document.querySelectorAll('input[type="number"]')].filter(visible)[0]
        || null;
      champ = trouverChamp();
      if (!champ) {
        const ouvrir = boutons().find((b) =>
          /faire une offre|proposer un prix|make (an )?offer|best offer|envoyer une offre/i
            .test(texteBouton(b)));
        if (!ouvrir) return finir({ ok: false, raison: 'offre-indisponible',
          message: 'Cette plateforme ne propose pas d’offre sur cette page : ouvrez l’annonce officielle pour proposer votre prix.' });
        ouvrir.click();
        for (let i = 0; i < 12 && !champ; i++) {
          await attendre(350); champ = trouverChamp();
        }
      }
      if (!champ) return finir({ ok: false, raison: 'champ-introuvable',
        message: 'Champ de prix introuvable sur la page officielle : ouvrez l’annonce pour proposer votre prix.' });
      // 2) Écrire le prix choisi par l'utilisateur, rien d'autre.
      champ.focus();
      const proto = champ.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const valeur = String(prix).replace('.', ',');
      Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(champ, valeur);
      champ.value = valeur;
      champ.dispatchEvent(new InputEvent('input', { bubbles: true, data: valeur }));
      champ.dispatchEvent(new Event('change', { bubbles: true }));
      await attendre(450);
      // 3) Confirmer : bouton d'envoi d'offre, jamais annuler/acheter.
      const confirmer = boutons().find((b) => {
        const t = texteBouton(b);
        if (/annuler|cancel|retour|back|acheter|buy now|payer|pay/i.test(t)) return false;
        return /envoyer l['’]offre|envoyer mon offre|proposer|confirmer l['’]offre|send offer|submit offer|make offer|valider/i.test(t);
      });
      if (!confirmer) return finir({ ok: false, raison: 'confirmation-introuvable',
        message: 'Bouton d’envoi de l’offre introuvable : ouvrez l’annonce officielle, le prix est à saisir là-bas.' });
      confirmer.click();
      await attendre(1600);
      const apres = document.body?.innerText || '';
      const acceptee = /offre acceptée|offer accepted/i.test(apres);
      const envoyee = acceptee
        || /offre envoyée|offer sent|en attente de réponse|offre en attente|offer pending/i.test(apres);
      return finir({ ok: true, offreEnvoyee: true, confirmee: envoyee,
        statut: acceptee ? 'acceptee' : 'en_attente', prix });
    } catch (e) {
      return finir({ ok: false, raison: 'erreur',
        message: 'Offre impossible ici : ouvrez l’annonce officielle.' });
    }
  })();
  return { enCours: true };
}
