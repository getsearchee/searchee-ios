'use strict';
/* Searchee — messages préparés. Jamais d'envoi automatique :
   Searchee rédige, copie et remplit le champ si possible,
   ItZzz relit et clique lui-même sur « Envoyer ». */
(function () {
  const escM = (s) => String(s ?? '').replace(/[&<>\"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const prixM = (p) => p == null || p === '' ? null
    : Number(p).toLocaleString('fr-FR', { maximumFractionDigits: Number(p) % 1 ? 2 : 0 }) + ' €';

  function messageVendeur(a, { negociable = false, prixPropose = null } = {}) {
    const prix = prixM(a.prix);
    if (a.statutAchat === 'vendu')
      return `Cet article est marqué vendu sur ${a.plateforme || 'la plateforme'} : il n’est pas utile d’envoyer un message.`;
    const intro = a.statutAchat === 'achat_en_cours'
      ? `Bonjour,\n\nJe vois qu'un achat est en cours pour votre annonce « ${a.titre} »${prix ? ` à ${prix}` : ''}. `
        + `Si cette vente n’aboutit pas, je reste intéressé : pourriez-vous m’en informer ?\n`
      : a.statutAchat === 'reserve'
        ? `Bonjour,\n\nJe vois que votre annonce « ${a.titre} »${prix ? ` à ${prix}` : ''} est réservée. `
          + `Si la réservation est annulée, je reste intéressé : pourriez-vous m’en informer ?\n`
        : `Bonjour,\n\nJe suis intéressé par votre annonce « ${a.titre} »${prix ? ` à ${prix}` : ''}. `
          + `Est-il toujours disponible ?\n`;
    let texte = intro
      + `Dans quel état se trouve-t-il exactement ? Présente-t-il des défauts ou des points particuliers à signaler ?\n`;
    if (negociable) {
      texte += prixPropose
        ? `Accepteriez-vous un prix de ${prixM(prixPropose)} ? Je peux vous donner une réponse rapidement.\n`
        : `Le prix est-il négociable ?\n`;
    }
    texte += `\nMerci d'avance pour votre réponse.\nBonne journée !`;
    return texte;
  }

  /* Réponses préparées pour les questions fréquentes sur ses propres annonces. */
  function reponsesPreparees(a = {}) {
    const prix = prixM(a.prix);
    const quoi = a.titre ? `« ${a.titre} »` : "l'article";
    return [
      ['Oui, c’est disponible',
        `Bonjour,\n\nOui, ${quoi} est toujours disponible.\nSouhaitez-vous venir le voir ?\n\nBonne journée !`],
      ['État',
        `Bonjour,\n\n${a.titre ? `« ${a.titre} »` : "L'article"} est en bon état, comme sur les photos. `
        + `Tout défaut éventuel est indiqué dans l’annonce.\n\nBonne journée !`],
      ['Prix',
        `Bonjour,\n\nLe prix est de ${prix || 'celui indiqué dans l’annonce'}. `
        + `Une légère baisse est possible en cas de retrait rapide, mais je ne peux pas aller beaucoup plus bas.\n\nBonne journée !`],
      ['Rendez-vous',
        `Bonjour,\n\nOui, l’article est toujours disponible. Quand pourriez-vous passer ? `
        + `Je peux m’adapter à vos disponibilités : indiquez-moi le jour et l’heure qui vous conviennent.\n\nBonne journée !`],
      ['Envoi',
        `Bonjour,\n\nOui, un envoi est possible, avec un emballage soigné. `
        + `Vous pouvez utiliser le paiement sécurisé de la plateforme, plus sûr pour chacun de nous.\n\nBonne journée !`],
    ];
  }

  /* Fonction injectée dans la page de l'annonce, seulement après le clic
     de ItZzz : remplit le champ message si on le trouve.
     Ne clique JAMAIS sur Envoyer, ne soumet aucun formulaire. */
  function remplirChampMessagePage(texte) {
    const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const mots = ['message', 'ecrire', 'ecrivez', 'contacter', 'repondre', 'reply', 'votre question', 'posez'];
    const candidats = [...document.querySelectorAll(
      'textarea, input[type="text"], input:not([type]), [contenteditable="true"]')];
    let meilleur = null, meilleurScore = 0;
    for (const el of candidats) {
      if (el.disabled || el.readOnly || el.offsetParent === null) continue;
      const etiquette = norm([
        el.getAttribute('placeholder'), el.getAttribute('aria-label'), el.name, el.id,
        el.getAttribute('data-testid'),
        el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent : '',
        el.closest('label')?.textContent,
      ].join(' '));
      let score = mots.reduce((n, m) => n + (etiquette.includes(m) ? 2 : 0), 0);
      if (el.tagName === 'TEXTAREA') score += 1;
      if (/(recherche|search|titre|prix|price|email|mot de passe|password)/.test(etiquette)) score -= 5;
      if (score > meilleurScore) { meilleurScore = score; meilleur = el; }
    }
    if (!meilleur || meilleurScore < 2) return { rempli: false };
    meilleur.focus();
    if (meilleur.isContentEditable) {
      meilleur.textContent = texte;
    } else {
      const proto = meilleur.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) setter.call(meilleur, texte); else meilleur.value = texte;
    }
    for (const type of ['input', 'change', 'keyup']) {
      meilleur.dispatchEvent(new Event(type, { bubbles: true }));
    }
    meilleur.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return { rempli: true };
  }

  async function copier(texte) {
    try {
      if (window.SearcheeIOS?.copier) return !!window.SearcheeIOS.copier(texte);
    } catch { /* repli presse-papiers web */ }
    try { await navigator.clipboard.writeText(texte); return true; }
    catch { return false; }
  }

  /* Ouvre l'annonce originale puis essaie de remplir le champ message.
     Le message est aussi copié : si le champ n'apparaît qu'après un clic
     sur « Contacter », ItZzz n'a plus qu'à coller. Aucun envoi. */
  async function ouvrirEtRemplir(a, texte, retour) {
    const copie = await copier(texte);
    if (window.SearcheeIOS?.ouvrirAnnonce) {
      window.SearcheeIOS.ouvrirAnnonce(a.url, texte);
      retour('Annonce ouverte dans l’application officielle si elle est installée, sinon dans Safari. Message copié : cliquez sur « Contacter », collez-le, relisez-le, puis envoyez-le vous-même.');
      return;
    }
    if (typeof chrome === 'undefined' || !chrome.tabs?.create) {
      window.open(a.url, '_blank', 'noopener');
      retour(copie ? 'Message copié. Collez-le dans l’annonce, relisez-le, puis envoyez-le vous-même.'
        : 'Copiez le message ci-dessus, puis collez-le dans l’annonce.');
      return;
    }
    const onglet = await chrome.tabs.create({ url: a.url });
    retour('Annonce ouverte : recherche du champ message en cours…');
    const essayer = async () => {
      try {
        const [{ result }] = await chrome.scripting.executeScript({
          target: { tabId: onglet.id }, func: remplirChampMessagePage, args: [texte],
        });
        return !!result?.rempli;
      } catch { return false; }
    };
    const attendreChargement = () => new Promise((resolve) => {
      const delai = setTimeout(() => { chrome.tabs.onUpdated.removeListener(ecoute); resolve(); }, 8000);
      const ecoute = (id, info) => {
        if (id === onglet.id && info.status === 'complete') {
          clearTimeout(delai); chrome.tabs.onUpdated.removeListener(ecoute); resolve();
        }
      };
      chrome.tabs.onUpdated.addListener(ecoute);
    });
    await attendreChargement();
    for (const attente of [0, 1200, 2500]) {
      if (attente) await new Promise((r) => setTimeout(r, attente));
      if (await essayer()) {
        retour('Message rempli dans l’annonce. Relisez-le, puis cliquez vous-même sur Envoyer lorsque vous êtes prêt.');
        return;
      }
    }
    retour(copie
      ? 'Message copié. Sur l’annonce, cliquez sur « Contacter », collez le message, relisez-le, puis envoyez-le vous-même.'
      : 'Copiez le message ci-dessus, puis collez-le dans l’annonce après avoir cliqué sur « Contacter ».');
  }

  function retourAccueilModal(fermerFn) {
    fermerFn();
    const btn = document.querySelector('#vue-resultats [data-accueil]');
    if (btn && document.querySelector('#vue-recherche')) btn.click();
    else location.href = './index.html';
  }
  /* ---------- petite fenêtre message, sur les cartes d'annonces ---------- */
  let fenetre = null;
  function fermer() { fenetre?.remove(); fenetre = null; }
  function ouvrir(a) {
    fermer();
    fenetre = document.createElement('div');
    fenetre.className = 'message-fond';
    fenetre.innerHTML = `<div class="message-boite" role="dialog" aria-label="Envoyer un message">
      <button type="button" class="message-fermer" aria-label="Fermer">✕</button>
      <h2>Envoyer un <em>message</em></h2>
      <p class="aide">${escM(a.titre)}${a.prix ? ' · ' + escM(prixM(a.prix)) : ''} · ${escM(a.plateforme || '')}</p>
      ${a.statutAchat ? `<p class="aide statut-achat">${escM({ achat_en_cours: 'Achat en cours', reserve: 'Réservé', vendu: 'Vendu' }[a.statutAchat] || '')} sur ${escM(a.plateforme || 'la plateforme')} : le message ci-dessous a été adapté.</p>` : ''}
      <label class="message-case"><input type="checkbox" id="msg-negociable"> Demander si le prix est négociable</label>
      <label class="message-prix-propose" hidden>Prix proposé (optionnel)
        <input type="number" id="msg-prix-propose" min="1" step="1" inputmode="numeric" placeholder="Ex. 80"></label>
      <textarea id="msg-texte" rows="9"></textarea>
      <div class="message-reponses">
        <p class="aide">Réponses préparées pour vos propres annonces :</p>
        <div class="message-chips">${reponsesPreparees(a).map(([nom], i) =>
          `<button type="button" class="chip" data-reponse="${i}">${escM(nom)}</button>`).join('')}</div>
      </div>
      <div class="message-actions">
        <button type="button" class="secondaire" id="msg-copier">Copier le message</button>
        <button type="button" class="principal" id="msg-ouvrir">Ouvrir l’annonce et remplir</button>
      </div>
      <button type="button" class="lien-accueil retour-section" data-retour-accueil>← Retour à l’accueil</button>
      <p class="aide" id="msg-retour" role="status">Searchee n’envoie jamais de message automatiquement : vous relisez, puis vous cliquez vous-même sur Envoyer.</p>
    </div>`;
    document.body.appendChild(fenetre);
    const zone = fenetre.querySelector('#msg-texte');
    const retour = (t) => { fenetre.querySelector('#msg-retour').textContent = t; };
    const regenerer = () => {
      const negociable = fenetre.querySelector('#msg-negociable').checked;
      fenetre.querySelector('.message-prix-propose').hidden = !negociable;
      const propose = Number(fenetre.querySelector('#msg-prix-propose').value) || null;
      zone.value = messageVendeur(a, { negociable, prixPropose: propose });
    };
    regenerer();
    fenetre.querySelector('#msg-negociable').addEventListener('change', regenerer);
    fenetre.querySelector('#msg-prix-propose').addEventListener('input', regenerer);
    fenetre.querySelector('.message-fermer').addEventListener('click', fermer);
    fenetre.querySelector('[data-retour-accueil]').addEventListener('click', () => retourAccueilModal(fermer));
    fenetre.addEventListener('click', (e) => { if (e.target === fenetre) fermer(); });
    fenetre.querySelectorAll('[data-reponse]').forEach((b) => b.addEventListener('click', () => {
      zone.value = reponsesPreparees(a)[Number(b.dataset.reponse)][1];
      retour('Réponse préparée ci-dessus. Copiez-la, ou ouvrez l’annonce pour la remplir. Rien n’est envoyé sans votre clic.');
    }));
    fenetre.querySelector('#msg-copier').addEventListener('click', async () => {
      retour(await copier(zone.value)
        ? 'Message copié. Collez-le à l’endroit souhaité, relisez-le, puis envoyez-le vous-même.'
        : 'La copie automatique a échoué : sélectionnez le texte et copiez-le.');
    });
    fenetre.querySelector('#msg-ouvrir').addEventListener('click', () => ouvrirEtRemplir(a, zone.value, retour));
    zone.focus();
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-message]');
    if (!btn) return;
    ouvrir({
      titre: btn.dataset.titre || '', prix: btn.dataset.prix ? Number(btn.dataset.prix) : null,
      plateforme: btn.dataset.plateforme || '', url: btn.dataset.message,
      statutAchat: btn.dataset.statut || null,
    });
  });


  /* « Analyser l'annonce » (1.7.0, occasion) : panneau verdict motivé.
     L'analyse profonde est dans moteur.js (analyserAnnonce), lecture de
     la page sur clic seulement, visite réelle si le site bloque. */
  async function analyserAnnonceUI(a, contexte = {}, cible = null) {
    const htmlResultat = (r) => {
      const classe = r.verdict === 'À acheter' || r.verdict === 'Bien' ? 'verdict-bonne'
        : r.verdict === 'À éviter' || r.verdict === 'Méfiance' ? 'verdict-mefiance' : 'verdict-pas-bien';
      return `<p class="verdict ${classe}">${escM(r.verdict)}</p>`
        + `<p class="texte-resultat">${escM(r.resume)}</p>`
        + Object.entries(r.sections || {}).filter(([, raisons]) => raisons.length)
          .map(([titre, raisons]) =>
            `<h3 class="analyse-section">${escM(titre)}</h3><ul class="analyse-raisons">`
            + [...new Set(raisons.map(x => String(x).trim()))].map(x => `<li>${escM(x)}</li>`).join('') + '</ul>').join('')
        + ((r.liensAvis || []).length
          ? `<h3 class="analyse-section">Sources (cliquez pour consulter)</h3><ul class="analyse-raisons analyse-sources">`
            + r.liensAvis.map(av => `<li><a href="${escM(av.url)}" target="_blank" rel="noopener noreferrer">${escM(av.source)} — ${escM(av.titre)}</a>${av.note ? ' · note relevée : ' + escM(av.note) : ''}</li>`).join('') + '</ul>' : '')
        + ((r.nonVerifie || []).length
          ? `<h3 class="analyse-section">Non vérifié</h3><ul class="analyse-raisons">`
            + r.nonVerifie.map(x => `<li>${escM(x)}</li>`).join('') + '</ul>' : '')
        + `<p class="aide">Analyse automatique des informations lisibles sur l’annonce : elle ne remplace pas votre propre vérification. Examinez l’objet en personne ou en vidéo avant de payer, et utilisez le paiement sécurisé de la plateforme.</p>`;
    };
    if (cible) { // 2.3.4 : dans la visionneuse, panneau droit visible aussitôt
      const vis = cible.closest('.visionneuse');
      vis?.classList.add('analyse-ouverte');
      cible.hidden = false;
      cible.innerHTML = '<p class="analyse-etat" role="status">Lecture de l’annonce, des photos et du profil du vendeur en cours…</p>';
      cible.scrollTop = 0;
      requestAnimationFrame(() => cible.scrollIntoView({ block: 'nearest' }));
      try {
        const r = await window.SearcheeMoteur.analyserAnnonce(a, contexte);
        cible.innerHTML = htmlResultat(r);
      } catch (e) {
        cible.innerHTML = '<p class="analyse-etat">Analyse impossible pour le moment : '
          + escM(String(e?.message || e).slice(0, 120))
          + '. Les informations affichées sur la carte restent valables ; vérifiez le reste sur l’annonce.</p>';
      }
      cible.scrollTop = 0; // verdict en haut du panneau, scroll interne ensuite
      requestAnimationFrame(() => cible.scrollIntoView({ block: 'nearest' }));
      return;
    }
    document.querySelector('.analyse-fenetre')?.remove();
    const fenetre = document.createElement('div');
    fenetre.className = 'message-fond analyse-fenetre'; // 2.3.3 bug : message-fenetre n'avait aucun CSS, panneau invisible
    fenetre.setAttribute('role', 'dialog');
    fenetre.setAttribute('aria-label', 'Analyse de l’annonce');
    fenetre.innerHTML = `<div class="message-boite analyse-boite">
      <button type="button" class="message-fermer" aria-label="Fermer">✕</button>
      <h2 class="message-titre">Analyser l’annonce</h2>
      <p class="aide">${escM(a.titre || '')}${a.prix != null ? ' · ' + escM(prixM(a.prix)) : ''} · ${escM(a.plateforme || '')}</p>
      <button type="button" class="lien-accueil retour-section" data-retour-accueil>← Retour à l’accueil</button>
      <p class="analyse-etat" role="status">Lecture de l’annonce, des photos et du profil du vendeur en cours…</p>
      <div class="analyse-resultat"></div>
    </div>`;
    document.body.appendChild(fenetre);
    const fermer = () => fenetre.remove();
    fenetre.querySelector('.message-fermer').addEventListener('click', fermer);
    fenetre.querySelector('[data-retour-accueil]').addEventListener('click', () => retourAccueilModal(fermer));
    fenetre.addEventListener('click', (e) => { if (e.target === fenetre) fermer(); });
    try {
      const r = await window.SearcheeMoteur.analyserAnnonce(a, contexte);
      fenetre.querySelector('.analyse-resultat').innerHTML = htmlResultat(r);
    } catch (e) {
      fenetre.querySelector('.analyse-etat').textContent =
        'Analyse impossible pour le moment : ' + String(e?.message || e).slice(0, 120);
    }
  }

  window.SearcheeMessage = { ouvrir, messageVendeur, reponsesPreparees, remplirChampMessagePage, copier, analyserAnnonceUI };
})();
