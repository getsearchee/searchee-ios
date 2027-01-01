/* Searchee 4.8.7 — retrait/changement de clé pour tout le monde
   (Plus, Plus Famille, admin) sans désinstaller. Galaxy Store gratuit, application payante
   0,99 € une fois à la première ouverture (paywall ci-dessous,
   déblocage par Stripe vérifié serveur ou clé admin secrète
   uniquement). Searchee Plus 0,99 €/mois
   après 7 jours d'essai gratuit (0 €, débit auto si non annulé).
   L'application elle-même (0,99 € une fois) n'a pas d'essai gratuit.
   Achat uniquement dans l'app mobile : magasin du téléphone si
   l'app vient d'un magasin (Galaxy Store / Play), sinon paiement
   Stripe ouvert depuis l'app (téléchargement direct). Jamais sur
   le site. L'extension affiche « acheter sur mobile » + la clé.
   Aucun abonnement n'est créé localement par un achat : l'état Plus
   vient du reçu du magasin (source 'magasin'), du serveur
   (source 'serveur'), d'une clé valide ou de l'admin. Les boutons
   S'abonner / Passer à Plus Famille / Revenir à Plus appellent
   acheterAbonnement (magasin ou Stripe selon l'installation).
   ItZzz (créateur) a l'accès complet gratuit par sa clé admin. */
(() => {
  'use strict';
  const VERSION = '4.9.23';
  const CLE = 'searchee-plus';
  const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const PRIX_ADMIN = lire('searchee-prix-admin', {});
  const PRIX = PRIX_ADMIN.plus || '0,99 €';
  const PRIX_FAMILLE = PRIX_ADMIN.famille || '4,99 €';
  // Règle de passage fixée par ItZzz (4.1.1) :
  // Plus -> Plus Famille : 3,99 € le mois du passage, puis 4,99 €/mois.
  // Plus Famille -> Plus : 0,01 € le premier mois, puis 0,99 €/mois.
  const PRIX_PASSAGE_PLUS_FAMILLE = PRIX_ADMIN.passage || '3,99 €';
  const PRIX_RETOUR_PLUS = PRIX_ADMIN.retour || '0,01 €';
  const ESSAI_JOURS = 7;
  /* Version finale : aucun chemin local ne crée un abonnement payant.
     Migration au chargement : un état Plus / Plus Famille / essai dont
     la source n'est pas réelle (reçu magasin, serveur, ou l'essai
     Plus Famille 3 jours activé par l'admin en promotion) est retiré
     et repasse en gratuit — un ancien état simulé ne survit pas à la
     mise à jour. Clé valide (statut 'cle'), admin, ban et gratuit
     sont inchangés ; l'admin libre reste libre. Les compteurs promo
     sont réduits aux vues/clics réels et l'historique promo aux codes
     appliqués. */
  const SOURCES_ABONNEMENT_REELLES = ['magasin', 'serveur', 'essai-plus-famille-3j'];
  function nettoyerAnciensEtats() {
    try {
      for (const k of Object.keys(localStorage))
        if (k.startsWith('searchee-build-')) localStorage.removeItem(k);
    } catch {}
    const e = lire(CLE, null);
    if (e && ['plus', 'famille', 'essai'].includes(e.statut) && !e.admin
        && !SOURCES_ABONNEMENT_REELLES.includes(e.source))
      ecrire(CLE, { statut: 'gratuit' });
    const stats = lire('searchee-promo-stats', null);
    if (stats && typeof stats === 'object')
      ecrire('searchee-promo-stats',
        { vues: Number(stats.vues) || 0, clics: Number(stats.clics) || 0 });
    const histo = lire('searchee-promo-historique', null);
    if (Array.isArray(histo))
      ecrire('searchee-promo-historique',
        histo.filter((x) => x && x.etape === 'code-applique'));
  }
  nettoyerAnciensEtats();
  const PRODUITS_MAGASIN = { plus: 'searchee_plus_mensuel', famille: 'searchee_plus_famille_mensuel' };
  function acheterMagasin(cible) {
    const produit = PRODUITS_MAGASIN[cible] || PRODUITS_MAGASIN.plus;
    if (window.SearcheeAndroid?.acheterAbonnement) {
      window.SearcheeAndroid.acheterAbonnement(produit); return true;
    }
    toast('Abonnez-vous dans l’application mobile Searchee. Aucun paiement dans l’extension ni sur le site.');
    return false;
  }
  /* Installation depuis un magasin ? Google Play garde son
     paiement ; le Galaxy Store (application gratuite au
     téléchargement, payante à la première ouverture) et le
     téléchargement direct passent par Stripe, ouvert depuis
     l'app (jamais vendu sur le site). */
  function vientDuMagasin() {
    try {
      const src = String(window.SearcheeAndroid?.sourceInstallation?.() || '');
      return /samsungapps|android\.vending/.test(src);
    } catch { return false; }
  }
  async function acheterStripe(cible) {
    const base = window.SearcheeServeur?.base?.();
    if (!base) { toast('Serveur injoignable : réessayez dans un instant.'); return false; }
    /* Changement de formule d'un abonnement Stripe déjà pris ici. */
    const abo = lire('searchee-abo-stripe', null);
    if (abo?.session_id && abo?.jeton_gestion && abo.formule
        && abo.formule !== cible && estPlus()) {
      toast('Changement de formule en cours…');
      try {
        const r = await fetch(base + '/api/vente/abonnement/changer', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ session_id: abo.session_id,
            jeton_gestion: abo.jeton_gestion, cible }) });
        const d = await r.json().catch(() => null);
        if (d?.ok) {
          ecrire('searchee-abo-stripe', { ...abo, formule: cible });
          toast(d.message || 'Formule changée.'); ouvrirPlus(); return true;
        }
        toast(d?.message || 'Changement impossible pour le moment.');
        return false;
      } catch { toast('Serveur injoignable : réessayez dans un instant.'); return false; }
    }
    toast('Ouverture du paiement sécurisé Stripe…');
    try {
      const email = lire('searchee-abonne', {}).email || '';
      const r = await fetch(base + '/api/vente/abonnement/checkout', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ formule: cible, source: 'app', email }) });
      const d = await r.json().catch(() => null);
      if (!d?.ok || !d.url) {
        toast('Le paiement n’a pas pu démarrer. Réessayez dans un instant ; rien n’a été débité.');
        return false;
      }
      if (d.session_id) ecrire('searchee-abo-stripe-attente',
        { session_id: d.session_id, formule: cible, date: Date.now() });
      if (window.SearcheeAndroid?.ouvrirNavigateur)
        window.SearcheeAndroid.ouvrirNavigateur(d.url);
      else if (window.SearcheeIOS?.ouvrirNavigateur)
        window.SearcheeIOS.ouvrirNavigateur(d.url);
      else window.open(d.url, '_blank');
      toast('Payez sur la page Stripe, puis revenez dans Searchee : votre abonnement s’activera automatiquement.');
      return true;
    } catch { toast('Serveur injoignable : réessayez dans un instant.'); return false; }
  }
  /* Au retour du navigateur : relire la session Stripe et appliquer
     la clé automatiquement, sans copier-coller. */
  async function verifierAbonnementStripe() {
    let attente = lire('searchee-abo-stripe-attente', null);
    if (!attente?.session_id) {
      /* Renouvellement : relire l'abonnement déjà actif pour recevoir
         la clé prolongée après chaque facture payée. */
      const abo = lire('searchee-abo-stripe', null);
      if (!abo?.session_id) return false;
      if (Date.now() - (abo.derniereVerification || 0) < 6 * 3600000) return false;
      ecrire('searchee-abo-stripe', { ...abo, derniereVerification: Date.now() });
      attente = { session_id: abo.session_id, formule: abo.formule, renouvellement: true };
    } else if (Date.now() - (attente.date || 0) > 2 * 3600000) {
      ecrire('searchee-abo-stripe-attente', null); return false;
    }
    const base = window.SearcheeServeur?.base?.();
    if (!base) return false;
    try {
      const r = await fetch(base + '/api/vente/abonnement/statut?session_id='
        + encodeURIComponent(attente.session_id));
      const d = await r.json().catch(() => null);
      if (!d?.ok || !d.pret || !d.cle) return false;
      const perso = appliquerClePersonnelle(d.cle);
      if (!perso.ok) return false;
      ecrire('searchee-abo-stripe', { session_id: attente.session_id,
        jeton_gestion: d.jeton_gestion || '', formule: d.formule || attente.formule });
      ecrire('searchee-abo-stripe-attente', null);
      synchroniserEtatExtension(); majBouton();
      if (!attente.renouvellement) {
        toast('Searchee Plus est actif : essai gratuit de 7 jours, puis paiement automatique si vous n’annulez pas avant.');
        ouvrirPlus();
      }
      return true;
    } catch { return false; }
  }
  function acheterAbonnement(cible) {
    if (!surMobile()) return acheterMagasin(cible);
    const src = (() => { try {
      return String(window.SearcheeAndroid?.sourceInstallation?.() || '');
    } catch { return ''; } })();
    return /android\.vending/.test(src) ? acheterMagasin(cible) : acheterStripe(cible);
  }

  /* ---------- 4.8.6 : Galaxy Store gratuit, application payante ----------
     Sur le Galaxy Store, le téléchargement est gratuit (vendeur
     particulier : pas de vente Android payante possible), mais
     l'application coûte 0,99 € UNE FOIS, à la première ouverture :
     sans paiement, elle reste verrouillée. Déblocage uniquement par
     (1) le paiement Stripe de 0,99 € ouvert depuis l'application,
     vérifié côté serveur, ou (2) la clé admin secrète de ItZzz,
     dans le petit champ en bas. Aucun autre code ne débloque :
     ni clé Plus / Plus Famille, ni sous-clé d'invitation, ni code
     promo, ni clé admin générée. Le téléchargement direct (site)
     et les installations hors Galaxy ne repassent pas par ce
     paywall : l'application y est déjà payée avant téléchargement.
     Restauration : référence d'achat (session Stripe ou lien
     personnel de téléchargement), vérifiée côté serveur — l'email
     seul ne suffit jamais, sinon n'importe qui pourrait utiliser
     l'email d'un acheteur. */
  const PRIX_APP = '0,99 €';
  const ACCES_APP = 'searchee-acces-application';
  function vientDuGalaxy() {
    try {
      const src = String(window.SearcheeAndroid?.sourceInstallation?.() || '');
      return /samsungapps/.test(src);
    } catch { return false; }
  }
  function accesApplication() { return lire(ACCES_APP, null); }
  function applicationPayee() {
    const a = accesApplication();
    return !!(a && ((a.statut === 'paye'
      && /^cs_[A-Za-z0-9_]+$/.test(String(a.session_id || ''))
      && /^[0-9a-f]{64}$/.test(String(a.preuve || '')))
      || (a.statut === 'code'
      && /^[0-9a-f]{64}$/.test(String(a.jeton || '')))));
  }
  function applicationDebloquee() {
    return adminActif() || applicationPayee();
  }
  /* Le paywall ne concerne que l'installation Galaxy Store, sur
     mobile, tant que l'application n'est ni payée ni en admin. */
  function paywallRequis() {
    return surMobile() && (vientDuGalaxy() || surIPhone())
      && !applicationDebloquee() && etat().statut !== 'banni';
  }
  function appliquerAccesPaye(sessionId, preuve) {
    if (!/^cs_[A-Za-z0-9_]+$/.test(String(sessionId || ''))
        || !/^[0-9a-f]{64}$/.test(String(preuve || ''))) return false;
    ecrire(ACCES_APP, { statut: 'paye', session_id: sessionId,
      preuve, date: Date.now(), derniereVerification: Date.now() });
    ecrire('searchee-acces-application-attente', null);
    return true;
  }
  /* Vérification serveur de l'accès déjà payé (remboursement =
     reverrouillage). Hors connexion ou serveur muet : on garde
     l'accès et on réessaiera — un acheteur ne doit pas être puni
     pour un tunnel. Seul un refus explicite du serveur reverrouille. */
  async function verifierAccesApplication() {
    if (!surMobile() || adminActif() || !applicationPayee()) return false;
    const a = accesApplication();
    if (Date.now() - (a.derniereVerification || 0) < 6 * 3600000) return true;
    const base = window.SearcheeServeur?.base?.();
    if (!base) return true;
    try {
      if (a.statut === 'code') {
        const rc = await fetch(base + '/api/vente/iphone/verifier', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ jeton: a.jeton }) });
        const dc = await rc.json().catch(() => null);
        if (dc?.ok && dc.valide) {
          ecrire(ACCES_APP, { ...a, derniereVerification: Date.now() });
          return true;
        }
        if (dc?.ok && dc.valide === false) {
          ecrire(ACCES_APP, null);
          if (surIPhone()) ouvrirPaywallApplication(
            'Votre accès iPhone a été remboursé ou annulé : Searchee est de nouveau verrouillée.');
          return false;
        }
        return true;
      }
      const r = await fetch(base + '/api/vente/app/verifier', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ session_id: a.session_id, preuve: a.preuve }) });
      const d = await r.json().catch(() => null);
      if (d?.ok && d.valide) {
        ecrire(ACCES_APP, { ...a, derniereVerification: Date.now() });
        return true;
      }
      if (d?.ok && d.valide === false) {
        ecrire(ACCES_APP, null);
        journalSecurite('acces-application-revoque', d.raison || '');
        if (vientDuGalaxy() || surIPhone()) ouvrirPaywallApplication(
          'Votre paiement de l’application a été remboursé ou annulé : '
          + 'Searchee est de nouveau verrouillée. Vous pouvez la racheter '
          + 'pour ' + PRIX_APP + ', une seule fois.');
        return false;
      }
      return true; // réponse illisible : on ne reverrouille pas à l'aveugle
    } catch { return true; }
  }
  async function payerApplication() {
    const base = window.SearcheeServeur?.base?.();
    if (!base) { toast('Serveur injoignable : réessayez dans un instant. Rien n’a été débité.'); return false; }
    toast('Ouverture du paiement sécurisé Stripe…');
    try {
      const email = lire('searchee-abonne', {}).email || '';
      const r = await fetch(base + '/api/vente/app/checkout', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ consentement: true, source: 'app', email,
          plateforme: surIPhone() ? 'iphone' : 'android' }) });
      const d = await r.json().catch(() => null);
      if (!d?.ok || !d.url || !d.session_id) {
        toast('Le paiement n’a pas pu démarrer. Réessayez dans un instant ; rien n’a été débité.');
        return false;
      }
      ecrire('searchee-acces-application-attente',
        { session_id: d.session_id, date: Date.now() });
      if (window.SearcheeAndroid?.ouvrirNavigateur)
        window.SearcheeAndroid.ouvrirNavigateur(d.url);
      else if (window.SearcheeIOS?.ouvrirNavigateur)
        window.SearcheeIOS.ouvrirNavigateur(d.url);
      else window.open(d.url, '_blank');
      toast('Payez ' + PRIX_APP + ' sur la page Stripe, puis revenez dans Searchee : elle se débloquera automatiquement.');
      return true;
    } catch { toast('Serveur injoignable : réessayez dans un instant. Rien n’a été débité.'); return false; }
  }
  /* Au retour du navigateur : relire la session côté serveur et
     débloquer automatiquement, sans copier-coller. */
  async function verifierPaiementApplication() {
    const attente = lire('searchee-acces-application-attente', null);
    if (!attente?.session_id) return false;
    if (Date.now() - (attente.date || 0) > 2 * 3600000) {
      ecrire('searchee-acces-application-attente', null); return false;
    }
    const base = window.SearcheeServeur?.base?.();
    if (!base) return false;
    try {
      const r = await fetch(base + '/api/vente/app/statut?session_id='
        + encodeURIComponent(attente.session_id));
      const d = await r.json().catch(() => null);
      if (!d?.ok || !d.pret || !appliquerAccesPaye(d.session_id, d.preuve))
        return false;
      fermerPaywallApplication();
      toast('Merci ! Searchee est débloquée. Conservez votre référence d’achat '
        + '(Menu → Mon abonnement) pour restaurer après une réinstallation.');
      if (!ouvrirReglement() && !ouvrirPanneauBanni()) ouvrirPanneauCleExtension();
      return true;
    } catch { return false; }
  }
  async function restaurerApplication(reference) {
    const ref = String(reference || '').trim();
    if (!ref) return { ok: false, message: 'Saisissez votre référence d’achat.' };
    const base = window.SearcheeServeur?.base?.();
    if (!base) return { ok: false, message: 'Serveur injoignable : réessayez dans un instant.' };
    try {
      const r = await fetch(base + '/api/vente/app/restaurer', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reference: ref }) });
      const d = await r.json().catch(() => null);
      if (d?.ok && appliquerAccesPaye(d.session_id, d.preuve)) return { ok: true };
      return { ok: false, message: d?.message
        || 'Achat introuvable avec cette référence. Vérifiez-la et réessayez.' };
    } catch { return { ok: false, message: 'Serveur injoignable : réessayez dans un instant.' }; }
  }
  function fermerPaywallApplication() {
    document.querySelector('.plus-panneau-paywall')?.remove();
    if (!document.querySelector('.plus-panneau'))
      document.documentElement.classList.remove('plus-extension-bloquee');
  }
  /* Écran obligatoire de première ouverture (Galaxy Store) : pas de
     croix, pas de « Plus tard », Échap ne ferme rien. Le prix et le
     verrouillage sont écrits en toutes lettres avant tout paiement. */
  function ouvrirPaywallApplication(messageInitial) {
    if (!paywallRequis() && !messageInitial) return false;
    if (document.querySelector('.plus-panneau-paywall')) return true;
    const p = document.createElement('div');
    p.className = 'plus-panneau plus-panneau-cle-obligatoire plus-panneau-paywall';
    p.innerHTML = `<div class="plus-boite plus-boite-cle" role="dialog" aria-modal="true" aria-labelledby="plus-paywall-titre">
      <div class="plus-cle-logo" aria-hidden="true">S</div>
      <h2 id="plus-paywall-titre">Searchee coûte ${PRIX_APP}, <em>une seule fois</em></h2>
      <p>${surIPhone()
        ? `<strong>Sur iPhone, l’application coûte ${PRIX_APP}, une seule fois, comme sur Android :</strong> sans paiement — ou sans code personnel SEARCHEE-100 / code d’accès obtenu sur getsearchee.pages.dev — elle reste verrouillée et inutilisable.`
        : `<strong>Le téléchargement sur le Galaxy Store est gratuit, mais l’application est payante :</strong> à la première ouverture, elle coûte <strong>${PRIX_APP}, une seule fois</strong>. Sans ce paiement, elle reste verrouillée et inutilisable.`}</p>
      <p>Après le paiement : <strong>recherches illimitées</strong>, sans publicité, sans abonnement obligatoire. Il n’y a <strong>pas d’essai gratuit pour l’application</strong>. Searchee Plus (${PRIX}/mois après 7 jours gratuits) reste un abonnement <em>optionnel</em>, proposé ensuite dans l’application.</p>
      <p class="plus-cle-message" data-plus-paywall-message aria-live="polite">${messageInitial || ''}</p>
      <div class="plus-cle-ligne">
        <button type="button" class="plus-principal" data-plus-paywall-payer>Payer ${PRIX_APP} et débloquer Searchee</button>
        <button type="button" data-plus-paywall-verifier>J’ai payé, vérifier mon paiement</button>
      </div>
      <details class="plus-cle-aide">
        <summary>J’ai déjà payé — restaurer mon achat</summary>
        <p>Saisissez votre <strong>référence d’achat</strong> : elle est affichée dans l’application après le paiement (Menu → Mon abonnement) et dans le lien de confirmation reçu par e-mail. Votre adresse e-mail seule ne suffit pas, pour que personne ne puisse utiliser l’achat d’un autre.</p>
        <div class="plus-cle-ligne">
          <label class="plus-cle-label" for="plus-paywall-reference">Référence d’achat</label>
          <input id="plus-paywall-reference" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="cs_… ou lien personnel" data-plus-paywall-reference>
          <button type="button" data-plus-paywall-restaurer>Restaurer mon achat</button>
        </div>
      </details>
      <details class="plus-cle-aide plus-paywall-code">
        <summary>J’ai un code d’accès</summary>
        <div class="plus-cle-ligne">
          <label class="plus-cle-label" for="plus-paywall-code">Code d’accès</label>
          <input id="plus-paywall-code" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Votre code d’accès" data-plus-paywall-code>
          <button type="button" data-plus-paywall-code-valider>Valider le code</button>
        </div>
      </details>
      <p class="plus-note">Paiement par carte via Stripe, ouvert depuis l’application : aucune donnée de carte ne passe par Searchee. En payant, vous demandez la livraison immédiate de l’application et vous renoncez à votre droit de rétractation de 14 jours pour ce contenu numérique (voir le règlement, consultable ensuite dans les Paramètres).</p>
    </div>`;
    document.body.appendChild(p);
    document.documentElement.classList.add('plus-extension-bloquee');
    const message = p.querySelector('[data-plus-paywall-message]');
    const dire = (texte, erreur) => {
      if (!message) return;
      message.textContent = texte;
      message.classList.toggle('plus-cle-erreur', !!erreur);
      message.classList.toggle('plus-cle-succes', !erreur);
    };
    if (messageInitial) dire(messageInitial, true);
    const apresDeblocage = (texte) => {
      fermerPaywallApplication();
      majBouton();
      toast(texte);
      if (!ouvrirReglement() && !ouvrirPanneauBanni()) ouvrirPanneauCleExtension();
    };
    p.querySelector('[data-plus-paywall-payer]')?.addEventListener('click', async (e) => {
      e.target.disabled = true;
      const ok = await payerApplication();
      e.target.disabled = false;
      if (ok) dire('Payez sur la page Stripe, puis revenez ici : Searchee se débloquera automatiquement. Si rien ne se passe, sélectionnez « J’ai payé, vérifier mon paiement ».');
    });
    p.querySelector('[data-plus-paywall-verifier]')?.addEventListener('click', async () => {
      dire('Vérification du paiement auprès du serveur…');
      if (!(await verifierPaiementApplication()))
        dire('Paiement pas encore confirmé. Si vous venez de payer, attendez une minute puis réessayez ; rien ne sera débité deux fois.', true);
    });
    p.querySelector('[data-plus-paywall-restaurer]')?.addEventListener('click', async () => {
      const ref = p.querySelector('[data-plus-paywall-reference]')?.value;
      dire('Vérification de votre achat auprès du serveur…');
      const r = await restaurerApplication(ref);
      if (r.ok) apresDeblocage('Achat restauré : Searchee est débloquée.');
      else dire(r.message, true);
    });
    /* Petit code en bas : SEULE la clé admin secrète débloque
       gratuitement. Une clé Plus, une sous-clé Plus Famille, un code
       promo ou une clé admin générée sont refusés ici, même valides
       pour l'abonnement. */
    const validerCode = async () => {
      const champ = p.querySelector('[data-plus-paywall-code]');
      const valeur = (champ?.value || '').trim();
      const jetonPerso = (valeur.match(/[0-9a-f]{64}/i) || [])[0]?.toLowerCase();
      if (/^SEARCHEE[-_ ]?100$/i.test(valeur)) {
        dire('SEARCHEE-100 se saisit sur getsearchee.pages.dev, dans la carte iPhone : vous y recevrez votre code personnel à coller ici. Il ne sera consommé qu’une seule fois.', true);
        return;
      }
      if (jetonPerso && !verifierCodeAdmin(valeur)) {
        dire('Vérification de votre code personnel auprès du serveur…');
        const base = window.SearcheeServeur?.base?.();
        try {
          const r = await fetch(base + '/api/vente/iphone/verifier', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ jeton: jetonPerso }) });
          const d = await r.json().catch(() => null);
          if (d?.ok && d.valide) {
            ecrire(ACCES_APP, { statut: 'code', jeton: jetonPerso,
              date: Date.now(), derniereVerification: Date.now() });
            apresDeblocage('Code accepté : Searchee est débloquée.');
            return;
          }
        } catch {}
        dire('Ce code personnel est invalide ou expiré. Reprenez le lien reçu après votre paiement ou avec SEARCHEE-100 sur le site.', true);
        return;
      }
      if (verifierCodeAdmin(valeur)) {
        marquerAdminLibre(valeur);
        ecrire(CLE, { statut: 'cle', debut: Date.now(), source: 'cle-acces' });
        apresDeblocage('Code accepté : Searchee est débloquée.');
      } else {
        journalSecurite('code-paywall-refuse', 'galaxy');
        if (champ) { champ.value = ''; champ.focus();
          champ.classList.add('plus-cle-secoue');
          setTimeout(() => champ.classList.remove('plus-cle-secoue'), 450); }
        dire('Ce code ne débloque pas l’application. Seul le paiement de '
          + PRIX_APP + ', votre code personnel du site, SEARCHEE-100 sur le site — ou le code du créateur — ouvre Searchee.', true);
      }
    };
    p.querySelector('[data-plus-paywall-code-valider]')?.addEventListener('click', validerCode);
    p.querySelector('[data-plus-paywall-code]')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); validerCode(); }
    });
    p.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); return; }
      if (e.key !== 'Tab') return;
      const focusables = [...p.querySelectorAll('input, button, summary')]
        .filter((el) => !el.disabled);
      if (!focusables.length) return;
      const premier = focusables[0], dernier = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === premier) { e.preventDefault(); dernier.focus(); }
      else if (!e.shiftKey && document.activeElement === dernier) { e.preventDefault(); premier.focus(); }
    });
    return true;
  }

  /* Clé d'accès entourage : seule son empreinte SHA-256 est intégrée,
     jamais la clé en clair. */
  const EMPREINTE_CLE = 'c33dd8b8c6b2cd7a86f90a8fd5b06d7798422037b562c697b426ca1d0713349f';
  function sha256Hex(texte) {
    const octets = new TextEncoder().encode(String(texte));
    const primes = []; for (let n = 2; primes.length < 64; n++) { if (primes.every((q) => n % q)) primes.push(n); }
    const K = primes.map((q) => Math.floor((Math.cbrt(q) % 1) * 4294967296));
    let h = primes.slice(0, 8).map((q) => Math.floor((Math.sqrt(q) % 1) * 4294967296));
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    const msg = [...octets, 0x80];
    while (msg.length % 64 !== 56) msg.push(0);
    const bits = octets.length * 8;
    for (let i = 7; i >= 0; i--) msg.push(Math.floor(bits / 2 ** (8 * i)) & 255);
    for (let bloc = 0; bloc < msg.length; bloc += 64) {
      const w = new Array(64);
      for (let i = 0; i < 16; i++) w[i] = (msg[bloc + 4*i] << 24) | (msg[bloc + 4*i+1] << 16) | (msg[bloc + 4*i+2] << 8) | msg[bloc + 4*i+3];
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i-15], 7) ^ rotr(w[i-15], 18) ^ (w[i-15] >>> 3);
        const s1 = rotr(w[i-2], 17) ^ rotr(w[i-2], 19) ^ (w[i-2] >>> 10);
        w[i] = (w[i-16] + s0 + w[i-7] + s1) | 0;
      }
      let [a,b,c,d,e,f,g,hh] = h;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + K[i] + w[i]) | 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) | 0;
        hh=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
      }
      h = h.map((v, i) => (v + [a,b,c,d,e,f,g,hh][i]) | 0);
    }
    return h.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
  }
  /* Achat Plus : app mobile uniquement (pont natif présent).
     Extension/web : aucun bouton d'achat, seulement la clé. */
  function surMobile() { return typeof window !== 'undefined' && !!(window.SearcheeAndroid || window.SearcheeIOS); }
  function surIPhone() { return typeof window !== 'undefined' && !!window.SearcheeIOS; }
  /* Clé personnelle générée dans l'app mobile après l'achat, à entrer
     dans l'extension. Contrôle local par somme de contrôle, plus
     vérification par le magasin/serveur quand ils sont reliés. */
  function sommeCle(corps) { return sha256Hex(corps + EMPREINTE_CLE).slice(0, 4).toUpperCase(); }
  /* 3.9.3 : clé personnelle = abonnement + prénom/profil + TOUS les
     paramètres du téléphone (réglages, personnalisation logo/thème,
     clair/sombre, centres d'intérêt), encodés et signés. L'extension
     la décode et récupère tout. Régénérée à chaque affichage, donc
     toujours à jour après un changement de paramètres. Lisible par
     qui la possède : ne pas la partager. À la publication, le serveur
     du magasin vérifiera l'abonnement en plus de la signature. */
  const b64url = (texte) => {
    const octets = new TextEncoder().encode(texte); let bin = '';
    for (let i = 0; i < octets.length; i += 0x8000)
      bin += String.fromCharCode(...octets.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const deB64url = (s) => {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    const octets = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(octets);
  };
  const signatureCle = (corps) => sha256Hex(corps + '.' + EMPREINTE_CLE).slice(0, 16);
  function identifiantUnique(prefixe) {
    try { return prefixe + '-' + crypto.randomUUID(); } catch {
      return prefixe + '-' + Math.random().toString(36).slice(2, 12)
        + Date.now().toString(36); }
  }
  /* Identité stable et unique par abonnement (pas seulement le prénom :
     deux personnes du même prénom ne partagent ni ban ni synchro). */
  function identiteAbonnement() {
    let id = null;
    try { id = localStorage.getItem('searchee-identite-abonnement'); } catch {}
    if (!id) { id = identifiantUnique('abo');
      try { localStorage.setItem('searchee-identite-abonnement', id); } catch {} }
    return id;
  }
  function genererCleExtension(abo, options = {}) {
    /* 4.8.9 : générer une clé Admin exige d'être admin actif. */
    if ((options.statut === 'admin' || abo?.statut === 'admin')
        && !adminActif()) return '';
    const e = abo || etat();
    const statut = ['plus', 'famille', 'essai', 'admin'].includes(options.statut)
      ? options.statut : (e.statut || 'plus');
    const fin = options.finPrecise ? Number(options.finPrecise)
      : options.dureeJours != null
      ? (Number(options.dureeJours) > 0 ? Date.now() + Number(options.dureeJours) * 86400000 : null)
      : (e.fin || null);
    // 4.0.0 : clés illimitées — 0 appareil = appareils illimités,
    // aucun plafond sur le nombre d'appareils ni de clés générées.
    // Clé Admin : appareils illimités, toujours (0), quoi que dise
    // le formulaire. Seul l'abus (rafale de nouvelles connexions)
    // est limité côté serveur, avec alerte à chaque nouvel appareil.
    const appareils = statut === 'admin' ? 0
      : options.appareils != null && options.appareils !== ''
      ? Math.max(0, Number(options.appareils) || 0)
      : (e.appareils ?? (statut === 'famille' ? 4 : 1));
    const reglages = { ...lire('searchee-reglages', {}) };
    if (options.prenom) reglages.nom = String(options.prenom).slice(0, 40);
    const avecParametres = options.inclureParametres !== false;
    const charge = {
      v: 2, emis: Date.now(),
      abo: { statut, fin, appareils,
        // 4.1.1 règlement anti-spam : une clé ne s'active qu'une fois
        // toutes les 48 h (réglable par l'admin à la génération).
        cooldownH: statut === 'admin' ? 0
          : options.cooldownH != null ? Math.max(0, Number(options.cooldownH) || 0) : 48,
        maxUtilisations: statut === 'admin' ? null
          : options.maxUtilisations ? Math.max(1, Number(options.maxUtilisations)) : null },
      // Clé générée par l'admin : identifiant unique (chaque clé du lot
      // est distincte). Clé personnelle régénérée : identité = titulaire.
      ...(options.sousCleFamille ? { sousCleFamille: true } : {}),
      ...(options.adminGeneree ? { id: identifiantUnique('adm'), admin: true }
        : options.sousCleFamille ? { id: identifiantUnique('fam') }
        : { id: identiteAbonnement() }),
      profil: avecParametres ? {
        reglages,
        extras: lire('searchee-extras', {}),
        theme: (() => { try { return localStorage.getItem('searchee-theme') || ''; } catch { return ''; } })(),
        interets: lire('searchee-interets', []),
        messagerie: options.inclureMessagerie === false ? {} : lire('searchee-messagerie', {}),
        // 4.1.1 : vraiment tout ce qui est enregistré pour la personne.
        mode: (() => { try { return localStorage.getItem('searchee-mode') || ''; } catch { return ''; } })(),
        favoris: lire('searchee-favoris', []),
        panier: lire('searchee-panier', []),
        listeAchat: lire('searchee-liste-achat', lire('searchee-vide-grenier', [])),
        alertes: lire('searchee-alertes', []),
        recentes: lire('searchee-recentes', []),
      } : { reglages: options.prenom ? { nom: reglages.nom } : {} },
    };
    const corps = b64url(JSON.stringify(charge));
    return 'SEAR2.' + corps + '.' + signatureCle(corps);
  }
  /* Texte libre devant la clé (ex. CLE-DE-MAMAN.SEAR2.…), choisi par
     l'admin : il change l'apparence, jamais les droits ni l'identité. */
  function texteClePropre(texte) {
    return String(texte || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  }
  function modifierTexteCle(cle, texte) {
    const base = String(cle || '').trim().replace(/^[A-Za-z0-9][A-Za-z0-9-]{0,39}\.(?=SEAR2\.)/, '');
    if (!decoderCle(base)) return '';
    const prefixe = texteClePropre(texte);
    return prefixe ? prefixe + '.' + base : base;
  }
  function decoderCle(cle) {
    const m = String(cle || '').trim()
      .match(/^(?:[A-Za-z0-9][A-Za-z0-9-]{0,39}\.)?SEAR2\.([A-Za-z0-9_-]+)\.([0-9a-f]{16})$/);
    if (!m || signatureCle(m[1]) !== m[2]) return null;
    try {
      const charge = JSON.parse(deB64url(m[1]));
      return charge && charge.v === 2 && charge.abo ? charge : null;
    } catch { return null; }
  }
  function verifierCle(cle) {
    const c = String(cle || '').trim().toUpperCase();
    if (sha256Hex(c) === EMPREINTE_CLE || sha256Hex(String(cle || '').trim()) === EMPREINTE_CLE) return true;
    if (decoderCle(cle)) return true;
    const m = c.match(/^SEAR-([A-Z2-9]{4})-([A-Z2-9]{4})-([0-9A-F]{4})$/);
    return !!m && sommeCle(m[1] + m[2]) === m[3];
  }
  /* Extension : applique abonnement + tous les paramètres de la clé. */
  function appliquerClePersonnelle(cle) {
    const charge = decoderCle(cle);
    if (!charge) return { ok: false, raison: 'invalide' };
    if (charge.abo.fin && Date.now() > charge.abo.fin)
      return { ok: false, raison: 'expiree', charge };
    const controle = controlerEtEnregistrerUsage(cle, charge);
    try { window.SearcheeServeur?.signalerUsage?.(cle, charge); } catch {}
    if (!controle.ok) return { ok: false, raison: controle.raison,
      message: controle.message, charge };
    const profil = charge.profil || {};
    if (profil.reglages && typeof profil.reglages === 'object')
      ecrire('searchee-reglages', profil.reglages);
    if (profil.extras && typeof profil.extras === 'object')
      ecrire('searchee-extras', profil.extras);
    if (Array.isArray(profil.interets)) ecrire('searchee-interets', profil.interets);
    if (profil.messagerie && typeof profil.messagerie === 'object')
      ecrire('searchee-messagerie', profil.messagerie);
    try {
      if (profil.theme) window.SearcheeTheme?.poser(profil.theme, true);
      if (profil.mode) localStorage.setItem('searchee-mode', profil.mode);
    } catch {}
    if (Array.isArray(profil.favoris)) ecrire('searchee-favoris', profil.favoris);
    if (Array.isArray(profil.panier)) ecrire('searchee-panier', profil.panier);
    if (Array.isArray(profil.listeAchat)) ecrire('searchee-liste-achat', profil.listeAchat);
    if (Array.isArray(profil.alertes)) ecrire('searchee-alertes', profil.alertes);
    if (Array.isArray(profil.recentes)) ecrire('searchee-recentes', profil.recentes);
    if (charge.abo.statut !== 'admin') {
      try {
        localStorage.removeItem('searchee-admin-libre');
        localStorage.removeItem('searchee-admin-jeton-appareil');
      } catch {}
    }
    ecrire(CLE, { statut: 'cle', source: 'cle-personnelle',
      aboStatut: charge.abo.statut, admin: charge.abo.statut === 'admin',
      fin: charge.abo.fin || null,
      appareils: charge.abo.statut === 'admin' ? 0 : (charge.abo.appareils ?? 1), debut: Date.now(),
      empreinteCle: empreinteCle(cle), identiteCle: identiteCle(charge) });
    // 4.9.11 « Voir mon code » : texte de la clé personnelle saisie,
    // conservé localement pour pouvoir la réafficher/copier. Le code
    // admin secret ne passe jamais ici (il n'est pas une clé SEAR2)
    // et n'est donc jamais conservé ni affiché.
    try { localStorage.setItem('searchee-cle-active-texte', String(cle).trim()); } catch {}
    try { appliquerVisibiliteAdmin(); } catch {}
    return { ok: true, charge };
  }

  /* ---------- 4.1.1 registre des clés, bans, restrictions ----------
     Honnête : tout est LOCAL à cet appareil. Sans serveur, Searchee ne
     peut pas voir en direct qu'une clé est entrée sur un autre
     téléphone, ni révoquer une clé partout à distance. Ce qui marche
     ici : registre d'usages de cet appareil (activations, ouvertures,
     appareils vus), ban/restrictions appliqués dès que la clé est
     connue de ce registre, liste de bans exportable/importable par
     l'admin pour la propager, et blocage de l'appli si le partage
     sans Plus Famille est constaté dans le registre. La détection
     inter-appareils en direct et la révocation partout demanderont le
     serveur du magasin à la publication. La clé d'accès secrète
     n'est jamais enregistrée, même en empreinte. */
  const REGISTRE = 'searchee-admin-registre-cles';
  const BANS = 'searchee-admin-cles-bannies';
  const normCle = (s) => String(s || '').normalize('NFD')
    .replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  function appareilId() {
    let id = null;
    try { id = localStorage.getItem('searchee-appareil-id'); } catch {}
    if (!id) {
      id = identifiantUnique('app');
      try { localStorage.setItem('searchee-appareil-id', id); } catch {}
    }
    return id;
  }
  function surfaceActuelle() {
    return surMobile() ? 'mobile' : (estExtension() ? 'extension' : 'web');
  }
  const empreinteCle = (cle) => sha256Hex(String(cle || '').trim()).slice(0, 24);
  function identiteCle(charge) {
    if (!charge) return '';
    if (charge.id) return 'id:' + charge.id;
    const prenom = normCle(charge.profil?.reglages?.nom || '');
    return 'titulaire:' + prenom + '|' + (charge.abo?.statut || '')
      + '|' + (charge.abo?.fin || 'sans-fin');
  }
  const registreLire = () => lire(REGISTRE, {});
  const bansLire = () => lire(BANS, []);
  function estBannie(empreinte, identite) {
    const reg = registreLire();
    if (reg[identite]?.bannie || reg[empreinte]?.bannie) return true;
    return bansLire().some((b) => b.empreinte === empreinte || b.identite === identite);
  }
  function bannirCle(cible, raison) {
    // cible = {empreinte, identite} ou une clé collée par l'admin.
    const empreinte = cible?.empreinte || (typeof cible === 'string' ? empreinteCle(cible) : '');
    const charge = typeof cible === 'string' ? decoderCle(cible) : null;
    const identite = cible?.identite || (charge ? identiteCle(charge) : '');
    const bans = bansLire();
    if (!bans.some((b) => b.empreinte === empreinte && b.identite === identite))
      bans.push({ empreinte, identite, raison: raison || 'Bannie par l’admin', date: Date.now() });
    ecrire(BANS, bans);
    const reg = registreLire();
    for (const k of [identite, empreinte]) if (k && reg[k]) {
      reg[k].bannie = true; reg[k].raisonBan = raison || 'Bannie par l’admin';
    }
    ecrire(REGISTRE, reg);
    const e = etat();
    if (e.empreinteCle === empreinte || e.identiteCle === identite)
      ecrire(CLE, { statut: 'banni', raison: raison || 'Clé bannie', debut: Date.now() });
    return { empreinte, identite };
  }
  function debannirCle(cible) {
    if (!adminActif()) return false; // 4.8.9 garde-fou admin
    const empreinte = cible?.empreinte || '';
    const identite = cible?.identite || '';
    ecrire(BANS, bansLire().filter((b) => b.empreinte !== empreinte && b.identite !== identite));
    const reg = registreLire();
    for (const k of [identite, empreinte]) if (k && reg[k]) {
      reg[k].bannie = false; delete reg[k].raisonBan;
    }
    ecrire(REGISTRE, reg);
    if (etat().statut === 'banni') ecrire(CLE, { statut: 'gratuit' });
  }
  function restreindreCle(identite, restrictions) {
    if (!adminActif()) return false; // 4.8.9 garde-fou admin
    const reg = registreLire();
    reg[identite] = { ...(reg[identite] || {}), identite,
      restrictions: { ...(reg[identite]?.restrictions || {}), ...restrictions } };
    ecrire(REGISTRE, reg);
    return reg[identite];
  }
  function controlerEtEnregistrerUsage(cle, charge) {
    const empreinte = empreinteCle(cle), identite = identiteCle(charge);
    const reg = registreLire();
    const entree = reg[identite] || { identite, empreinte,
      statut: charge.abo.statut, prenom: charge.profil?.reglages?.nom || '',
      fin: charge.abo.fin || null, appareilsAutorises: charge.abo.appareils ?? 1,
      utilisations: [], ouvertures: 0, creee: Date.now() };
    entree.empreinte = empreinte;
    const restrictions = entree.restrictions || {};
    const refuser = (raison, message) => { journalSecurite('cle-refusee-' + raison, identite); reg[identite] = entree; ecrire(REGISTRE, reg);
      return { ok: false, raison, message }; };
    if (entree.bannie || estBannie(empreinte, identite)) {
      entree.bannie = true;
      ecrire(CLE, { statut: 'banni', raison: entree.raisonBan || 'Clé bannie', debut: Date.now() });
      return refuser('bannie', 'Cette clé est bannie : l’abonnement est perdu et l’application est bloquée, comme indiqué dans le règlement.');
    }
    if (restrictions.finForcee && Date.now() > restrictions.finForcee)
      return refuser('expiree', 'Cette clé a été désactivée par l’administrateur.');
    const estAdminCle = charge.abo.statut === 'admin';
    const appareilActuel = appareilId();
    const dejaUtiliseeIci = entree.utilisations
      .some((u) => u.appareil === appareilActuel);
    const maxUtil = estAdminCle ? null
      : restrictions.maxUtilisations ?? charge.abo.maxUtilisations ?? null;
    if (!dejaUtiliseeIci && maxUtil && entree.utilisations.length >= maxUtil)
      return refuser('limite', `Cette clé a atteint sa limite d’utilisation (${maxUtil} activation(s)).`);
    // Anti-spam : une activation toutes les 48 h (réglable). Ré-entrer
    // la clé déjà active sur ce même appareil n'est pas une activation.
    const cooldownH = estAdminCle ? 0
      : restrictions.cooldownH ?? charge.abo.cooldownH ?? 48;
    const derniere = entree.utilisations[entree.utilisations.length - 1];
    const dejaActiveIci = etat().empreinteCle === empreinte
      || etat().identiteCle === identite || dejaUtiliseeIci;
    if (cooldownH > 0 && derniere && !dejaActiveIci
        && Date.now() - derniere.date < cooldownH * 3600000) {
      const resteH = Math.ceil((cooldownH * 3600000 - (Date.now() - derniere.date)) / 3600000);
      return refuser('cooldown',
        `Cette clé ne peut être utilisée qu’une fois toutes les ${cooldownH} h (anti-spam, voir règlement). Réessayez dans environ ${resteH} h.`);
    }
    // Appareils : seuls les téléphones comptent (l'extension de
    // l'ordinateur fait partie de l'offre). Sans Plus Famille : 1 téléphone.
    const surface = surfaceActuelle(), appareil = appareilActuel;
    const telephones = new Set(entree.utilisations
      .filter((u) => u.surface === 'mobile').map((u) => u.appareil));
    if (surface === 'mobile') telephones.add(appareil);
    const maxAppareils = estAdminCle ? Infinity
      : restrictions.appareilsMax
      ?? (charge.abo.appareils === 0 ? Infinity : (charge.abo.appareils ?? 1));
    if (!dejaUtiliseeIci)
      entree.utilisations.push({ date: Date.now(), appareil, surface });
    entree.derniereUtilisation = Date.now();
    entree.telephonesVus = [...telephones];
    if (telephones.size > maxAppareils) {
      entree.bannie = true;
      entree.raisonBan = charge.abo.statut === 'famille'
        ? 'Plus de téléphones que l’abonnement Plus Famille ne le permet.'
        : 'Clé utilisée sur plusieurs téléphones sans abonnement Plus Famille.';
      reg[identite] = entree; ecrire(REGISTRE, reg);
      bannirCle({ empreinte, identite }, entree.raisonBan);
      ecrire(CLE, { statut: 'banni', raison: entree.raisonBan, debut: Date.now() });
      return { ok: false, raison: 'appareils',
        message: 'Cette clé a été utilisée sur plusieurs téléphones sans abonnement Plus Famille : clé bannie, abonnement perdu, application bloquée (voir règlement).' };
    }
    reg[identite] = entree; ecrire(REGISTRE, reg);
    return { ok: true, entree };
  }
  function enregistrerOuverture() {
    const e = etat();
    if (!e.identiteCle && !e.empreinteCle) return;
    const reg = registreLire();
    const entree = reg[e.identiteCle];
    if (!entree) return;
    if (entree.bannie || estBannie(e.empreinteCle, e.identiteCle)) {
      ecrire(CLE, { statut: 'banni', raison: entree.raisonBan || 'Clé bannie', debut: Date.now() });
      return;
    }
    entree.ouvertures = (entree.ouvertures || 0) + 1;
    entree.derniereOuverture = Date.now();
    reg[e.identiteCle] = entree; ecrire(REGISTRE, reg);
  }
  // Vue admin : toutes les clés connues (registre + générées jamais
  // utilisées), avec usages. Jamais la clé d'accès secrète.
  function registreCles() {
    if (!adminActif()) return {}; // 4.8.9 garde-fou admin
    const reg = registreLire();
    const parIdentite = new Map(Object.values(reg).map((e) => [e.identite, { ...e }]));
    for (const h of lire('searchee-admin-cles', [])) {
      const charge = decoderCle(h.cle);
      if (!charge) continue;
      const identite = identiteCle(charge), empreinte = empreinteCle(h.cle);
      if (!parIdentite.has(identite)) parIdentite.set(identite, {
        identite, empreinte, statut: charge.abo.statut,
        prenom: h.prenom || charge.profil?.reglages?.nom || '',
        fin: charge.abo.fin || null, appareilsAutorises: charge.abo.appareils ?? 1,
        utilisations: [], ouvertures: 0, generee: h.date, jamaisUtilisee: true,
        bannie: estBannie(empreinte, identite) });
    }
    return [...parIdentite.values()].map((e) => ({
      ...e, nbUtilisations: (e.utilisations || []).length,
      nbTelephones: new Set((e.utilisations || [])
        .filter((u) => u.surface === 'mobile').map((u) => u.appareil)).size,
      bannie: !!e.bannie || estBannie(e.empreinte, e.identite) }));
  }

  /* ---------- 4.1.1 règlement, accepté à la première ouverture ---------- */
  const REGLEMENT_VERSION = 1;
  const TEXTE_REGLEMENT = (Array.isArray(lire('searchee-textes-admin', {}).reglement)
    && lire('searchee-textes-admin', {}).reglement.length)
    ? lire('searchee-textes-admin', {}).reglement : [
    'Sur le Galaxy Store, le téléchargement de Searchee est gratuit mais l’application est payante : 0,99 € une seule fois à la première ouverture, sans essai gratuit pour l’application. Sans ce paiement, elle reste verrouillée. Après paiement, les recherches sont illimitées et l’abonnement Plus reste optionnel. En téléchargement direct Android et sur iPhone (installation via AltStore Classic), l’application est payée 0,99 € une seule fois sur le site avant l’installation. L’extension ordinateur est incluse avec Searchee Plus.',
    'Votre abonnement et votre clé sont personnels : ne partagez pas votre clé et ne la revendez pas.',
    'L’extension ordinateur est réservée aux abonnés Searchee Plus : elle fonctionne avec votre clé personnelle. Sans abonnement Plus Famille, votre clé vaut pour 1 téléphone (plus l’extension sur votre ordinateur). Plus Famille vaut pour 4 appareils.',
    'Une clé ne peut être activée qu’une fois toutes les 48 heures, pour éviter les abus. La clé admin de ItZzz est illimitée en appareils : chaque nouvel appareil connecté en admin lui envoie une alerte de confirmation.',
    'Si une clé est utilisée sur plusieurs téléphones sans abonnement Plus Famille, la clé est bannie, l’abonnement est perdu et l’application est bloquée.',
    'Prix : l’application coûte 0,99 € une seule fois. Searchee Plus coûte 0,99 €/mois et Searchee Plus Famille 4,99 €/mois, sans engagement, avec 7 jours d’essai gratuit (0 €) : au bout des 7 jours, le paiement démarre automatiquement si vous n’avez pas annulé avant. L’application elle-même n’a pas d’essai gratuit.',
    'Si vous êtes déjà abonné Plus et que vous passez à Plus Famille, vous payez 3,99 € le mois du passage, puis 4,99 €/mois ensuite.',
    'Si vous êtes abonné Plus Famille et que vous revenez à Plus, vous payez 0,01 € le premier mois, puis 0,99 €/mois ensuite.',
    'Des codes promo peuvent exister : pourcentage, euros offerts ou mois offert, pour Plus ou Plus Famille, avec une durée et un nombre d’utilisations limités. Un seul code à la fois, le prix recalculé est affiché avant de valider.',
    'Avec Plus Famille, la personne qui paie reçoit la clé principale et peut inviter jusqu’à 4 appareils au total avec des sous-clés d’invitation ; chaque membre garde son prénom et ses propres paramètres.',
    'Toute la famille n’a pas le même téléphone, et ce n’est pas un problème : sur Samsung, l’application se prend sur le Galaxy Store ; sur un autre Android, elle se télécharge directement sur getsearchee.pages.dev ; sur iPhone, elle s’installe depuis le même site via AltStore Classic (0,99 € une seule fois, comme sur Android). Le membre invité entre ensuite sa sous-clé dans l’application, Menu → Mon abonnement → Clé d’accès. L’abonnement ne se prend jamais sur le site, seulement dans l’application.',
    'Retirer un membre Plus Famille bannit sa sous-clé ; sans serveur, le retrait prend effet sur les appareils où la liste des bans est à jour.',
    'Une promotion peut être désactivée ou se terminer à sa date de fin ; un code déjà utilisé ne se réutilise pas au-delà de sa limite.',
    'Une clé bannie ou restreinte par l’administrateur ne peut plus être utilisée.',
    'Searchee prépare les messages et les annonces, mais n’envoie et ne publie jamais à votre place : vous relisez et vous validez vous-même.',
    'Les prix et disponibilités viennent des plateformes et peuvent changer : vérifiez toujours l’annonce avant d’acheter.',
    'Respectez les règles des plateformes (Leboncoin, Vinted, eBay…) : Searchee ne contourne pas leurs protections.',
    'Vos réglages, favoris et clés restent sur votre appareil, sauf ce que vous choisissez de partager.',
  ];
  const reglementAccepte = () => {
    const r = lire('searchee-reglement', null);
    const requis = Math.max(REGLEMENT_VERSION,
      Number(lire('searchee-reglement-requis', 0)) || 0);
    return !!r && r.version >= requis;
  };
  function ouvrirReglement() {
    if (adminActif()) return false; // admin : règlement passable, jamais bloquant
    if (reglementAccepte() || document.querySelector('.plus-panneau-reglement')) return false;
    const p = document.createElement('div');
    p.className = 'plus-panneau plus-panneau-reglement';
    p.innerHTML = `<div class="plus-boite" role="dialog" aria-modal="true" aria-labelledby="plus-reglement-titre">
      <div class="plus-cle-logo" aria-hidden="true">S</div>
      <h2 id="plus-reglement-titre">Règlement Searchee</h2>
      <p>Avant de commencer, veuillez lire et accepter le règlement. Il restera consultable dans les Paramètres, tout en bas.</p>
      <ol class="plus-reglement-liste">${TEXTE_REGLEMENT.map((r) => `<li>${r}</li>`).join('')}</ol>
      <label class="plus-reglement-case"><input type="checkbox" data-plus-reglement-case>
        J’ai lu et j’accepte le règlement Searchee.</label>
      <div class="plus-cle-ligne">
        <button type="button" class="plus-principal" data-plus-reglement-accepter disabled>Accepter et continuer</button>
      </div></div>`;
    document.body.appendChild(p);
    brancherBlocSite(p);
    document.documentElement.classList.add('plus-extension-bloquee');
    const caseAccept = p.querySelector('[data-plus-reglement-case]');
    const bouton = p.querySelector('[data-plus-reglement-accepter]');
    caseAccept?.addEventListener('change', () => { bouton.disabled = !caseAccept.checked; });
    bouton?.addEventListener('click', () => {
      if (!caseAccept?.checked) return;
      ecrire('searchee-reglement', { version: Math.max(REGLEMENT_VERSION, Number(lire('searchee-reglement-requis', 0)) || 0), date: new Date().toISOString() });
      p.remove();
      document.documentElement.classList.remove('plus-extension-bloquee');
      if (!ouvrirPanneauBanni()) ouvrirPanneauCleExtension();
    });
    p.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.preventDefault(); });
    return true;
  }
  function ouvrirPanneauBanni() {
    if (adminActif()) return false; // admin : aucun blocage
    if (etat().statut !== 'banni' || document.querySelector('.plus-panneau-banni')) return false;
    const p = document.createElement('div');
    p.className = 'plus-panneau plus-panneau-banni';
    p.innerHTML = `<div class="plus-boite plus-boite-cle" role="dialog" aria-modal="true" aria-label="Application bloquée">
      <div class="plus-cle-logo" aria-hidden="true">S</div>
      <h2>Application bloquée</h2>
      <p>${etat().raison || 'Cette clé est bannie.'}</p>
      <p>${antiAbus().messageBlocage || 'Comme indiqué dans le règlement, la clé est bannie et l’abonnement est perdu. Si vous pensez qu’il s’agit d’une erreur, contactez l’administrateur.'}</p>
      ${antiAbus().lienContact ? `<p><a href="${antiAbus().lienContact}" target="_blank" rel="noopener">Contacter l’administrateur</a></p>` : ''}
      <details class="plus-cle-aide"><summary>Administrateur</summary>
        <div class="plus-cle-ligne">
          <input type="password" autocomplete="off" placeholder="Clé d’accès administrateur" data-plus-banni-cle>
          <button type="button" class="plus-principal" data-plus-banni-valider>Débloquer (admin)</button>
          <p class="plus-cle-message" data-plus-banni-message aria-live="polite"></p>
        </div></details></div>`;
    document.body.appendChild(p);
    document.documentElement.classList.add('plus-extension-bloquee');
    p.querySelector('[data-plus-banni-valider]').addEventListener('click', () => {
      const valeur = p.querySelector('[data-plus-banni-cle]').value;
      if (sha256Hex(String(valeur).trim()) === EMPREINTE_CLE
          || sha256Hex(String(valeur).trim().toUpperCase()) === EMPREINTE_CLE) {
        noterConnexionAdmin(valeur);
        ecrire(CLE, { statut: 'gratuit' });
        p.remove();
        document.documentElement.classList.remove('plus-extension-bloquee');
        location.reload();
      } else p.querySelector('[data-plus-banni-message]').textContent = 'Clé administrateur incorrecte.';
    });
    return true;
  }

  function cleExtensionActuelle() {
    return estPlus() && !estCreateur() ? genererCleExtension() : '';
  }
  function cleActive() { return etat().statut === 'cle'; }
  /* 4.9.11 « Voir mon code » (Menu → Mon abonnement, application et
     extension) : code/clé de l'utilisateur quand Plus, Plus Famille,
     une clé ou l'admin est actif, masqué par défaut, œil Voir/Masquer
     et bouton Copier. Clé personnelle saisie : son texte exact,
     conservé localement depuis la saisie. Abonnement payé ou clé
     active d'avant cette version : code personnel équivalent
     régénéré (mêmes droits, même fin). Code admin SECRET : jamais
     conservé, jamais affiché, jamais copiable ici — on l'indique
     sans l'exposer. */
  function monCode() {
    if (etat().statut === 'banni') return null;
    if (!estPlus() && !cleActive() && !adminActif()) return null;
    try {
      const stocke = localStorage.getItem('searchee-cle-active-texte') || '';
      if (stocke && decoderCle(stocke)) return { code: stocke, secret: false };
    } catch {}
    const e = etat();
    const statut = e.admin ? 'admin'
      : ['plus', 'famille', 'essai', 'admin'].includes(e.aboStatut) ? e.aboStatut
      : ['plus', 'famille', 'essai'].includes(e.statut) ? e.statut : null;
    if (statut) {
      const code = genererCleExtension(null, { statut,
        finPrecise: e.fin || null,
        appareils: statut === 'admin' ? 0
          : (e.appareils ?? (statut === 'famille' ? 4 : 1)) });
      if (code) return { code, secret: false };
    }
    if (adminActif()) return { code: '', secret: true };
    return null;
  }
  const echapperAttribut = (s) => String(s ?? '')
    .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function blocMonCode() {
    const mc = monCode();
    if (!mc) return '';
    if (mc.secret) return `<section class="plus-cle" aria-label="Voir mon code">
        <h3>Voir mon code</h3>
        <p>Vous êtes connecté avec le <strong>code admin secret</strong>. Par sécurité, il n’est jamais conservé ni affiché dans Searchee : il ne peut donc pas être réaffiché ni copié ici.</p>
        <div class="plus-cle-ligne"><input type="password" readonly value="••••••••••••" data-plus-mon-code aria-label="Code admin secret, non affiché"></div>
      </section>`;
    return `<section class="plus-cle" aria-label="Voir mon code">
        <h3>Voir mon code</h3>
        <p>Votre code personnel est masqué par défaut. Touchez l’œil pour l’afficher, ou copiez-le pour l’utiliser sur un autre appareil. Ne le partagez pas : il est personnel.</p>
        <div class="plus-cle-ligne"><input type="password" readonly autocomplete="off" autocapitalize="off" spellcheck="false" value="${echapperAttribut(mc.code)}" data-plus-mon-code aria-label="Votre code personnel, masqué">
        <button type="button" data-plus-mon-code-voir aria-pressed="false" aria-label="Voir le code" title="Voir le code">Voir</button>
        <button type="button" class="plus-principal" data-plus-mon-code-copier>Copier mon code</button></div>
      </section>`;
  }
  /* Mise à jour : la clé déjà conservée (y compris clé d'accès)
     peut partir en invisible, mais elle n'est jamais exigée :
     installée = mise à jour directe. */
  function cleMaj() {
    try {
      const stocke = localStorage.getItem('searchee-cle-active-texte') || '';
      if (stocke && decoderCle(stocke)) return stocke;
    } catch {}
    if (!estPlus()) return '';
    const e = etat();
    const statut = e.admin ? 'admin'
      : (e.aboStatut || (['plus','famille','essai'].includes(e.statut) ? e.statut : 'plus'));
    return genererCleExtension(null, { statut, finPrecise: e.fin || null,
      appareils: e.appareils ?? (statut === 'famille' ? 4 : 1),
      inclureParametres: false, inclureMessagerie: false });
  }
  /* 4.0.1 : l'extension ordinateur exige une clé. À l'ouverture,
     panneau « Avez-vous une clé ? » ; sans clé valide (personnelle,
     Plus Famille, essai ou clé d'accès), l'extension reste bloquée :
     petit panneau et onglet complet. L'app mobile n'est pas bloquée,
     c'est elle qui donne la clé. Le prénom du créateur ne suffit pas :
     seule une clé entrée sur cet appareil débloque l'extension. */
  function estExtension() {
    return !surMobile() && typeof location !== 'undefined'
      && /^(chrome|moz)-extension:$/.test(location.protocol)
      && typeof chrome !== 'undefined' && !!chrome.runtime?.id;
  }
  function extensionDebloquee() {
    if (adminActif()) return true;
    const e = etat();
    return e.statut === 'cle' && (!e.fin || Date.now() < e.fin);
  }
  let dernierEtatSynchronise = '';
  function synchroniserEtatExtension() {
    if (!estExtension()) return;
    const valeur = extensionDebloquee() ? { fin: etat().fin || null } : null;
    const signature = JSON.stringify(valeur);
    if (signature === dernierEtatSynchronise) return;
    dernierEtatSynchronise = signature;
    try { chrome.storage?.local?.set({ 'searchee-extension-cle': valeur }); } catch {}
  }

  function etat() { return lire(CLE, { statut: 'gratuit' }); }
  function estCreateur() {
    // 4.6.0 sécurité : aucun accès par prénom. Le créateur passe par
    // sa clé admin, comme tout le monde.
    return adminActif();
  }
  function evenementGratuitActif() {
    try {
      const maintenant = Date.now();
      if (lire('searchee-admin-flags', {}).evenements === false) return false;
      return (lire('searchee-evenements', []) || []).some((e) => e.actif
        && (e.type === 'gratuit-plus' || e.type === 'gratuit-famille')
        && maintenant >= e.debut && maintenant <= e.fin);
    } catch { return false; }
  }
  function estPlus() {
    if (adminActif()) return true; // admin : tout débloqué
    if (etat().statut === 'banni') return false;
    if (evenementGratuitActif()) return true;
    if (estCreateur()) return true;
    const e = etat();
    if (e.statut === 'cle') return !e.fin || Date.now() < e.fin;
    if (e.statut === 'plus' || e.statut === 'famille') return !e.fin || Date.now() < e.fin;
    if (e.statut === 'essai') return !!e.fin && Date.now() < e.fin;
    return false;
  }
  function libelleEtat() {
    if (estCreateur()) return 'Accès créateur : tout Searchee Plus est offert, gratuitement, pour toujours.';
    const e = etat();
    if (e.statut === 'banni') return 'Application bloquée : clé bannie, abonnement perdu (voir règlement).';
    const date = (t) => new Date(t).toLocaleDateString('fr-FR');
    if (e.statut === 'cle' && e.admin) return 'Clé Admin active : panneau admin et abonnement débloqués.';
    if (e.statut === 'cle') return 'Searchee Plus débloqué avec votre clé d’accès.';
    if (e.statut === 'essai' && estPlus()) return `Essai gratuit en cours, jusqu'au ${date(e.fin)}.`;
    const prixTexte = e.prixActuel
      ? ` Ce mois-ci : ${e.prixActuel}${e.prixSuivant ? `, ensuite ${e.prixSuivant}/mois` : ''}.` : '';
    if (e.statut === 'famille' && estPlus()) return `Searchee Plus Famille actif (jusqu’à 4 appareils)${e.fin ? `, renouvellement le ${date(e.fin)}` : ''}.${prixTexte}`;
    if (e.statut === 'plus' && estPlus()) return `Searchee Plus actif${e.fin ? `, renouvellement le ${date(e.fin)}` : ''}.${prixTexte}`;
    if ((e.statut === 'essai' || e.statut === 'plus' || e.statut === 'famille') && !estPlus()) return 'Votre essai ou abonnement est terminé. Vous pouvez le relancer quand vous le souhaitez.';
    return 'Vous utilisez la base professionnelle de Searchee, recherches illimitées incluses.';
  }


  /* ---------- 4.1.1 sécurité : journal, anti-abus, code admin ----------
     Le ton code admin n'est jamais conservé ni affiché : seule
     son empreinte déjà intégrée sert à vérifier la re-saisie, exigée
     uniquement pour générer une clé Admin. */
  function journalSecurite(type, detail) {
    const j = lire('searchee-journal-securite', []);
    j.push({ date: new Date().toISOString(), type, detail: String(detail || '').slice(0, 200) });
    ecrire('searchee-journal-securite', j.slice(-100));
  }
  const antiAbus = () => ({ cooldownH: 48, seuilTentatives: 5,
    messageBlocage: '', lienContact: '',
    ...lire('searchee-admin-antiabus', {}) });
  function verifierCodeAdmin(code) {
    const c = String(code || '').trim();
    return !!c && (sha256Hex(c) === EMPREINTE_CLE
      || sha256Hex(c.toUpperCase()) === EMPREINTE_CLE);
  }
  const adminActif = () => etat().source === 'cle-acces' || etat().admin === true
    || lire('searchee-admin-libre', 0) === 1;
  // Admin totalement libre : aucun blocage, tout passer/modifier.
  const marquerAdminLibre = (code) => { ecrire('searchee-admin-libre', 1);
    if (code) noterConnexionAdmin(code);
    try { appliquerVisibiliteAdmin(); } catch {} };
  /* Nouvelle connexion avec la clé admin secrète : signalée au
     serveur (appareil + surface seulement, code en en-tête, jamais
     conservé) pour alerter ItZzz sur ses autres appareils et lui
     demander « C'était toi ? ». Appareils illimités : aucun blocage,
     seul l'abus en rafale est limité côté serveur. */
  function noterConnexionAdmin(code) {
    if (!verifierCodeAdmin(code)) return;
    try { window.SearcheeServeur?.connexionAdmin?.(String(code).trim()); } catch {}
  }
  function estCleAdmin(cle) {
    const charge = decoderCle(cle);
    return !!charge && charge.abo.statut === 'admin'
      && (!charge.abo.fin || Date.now() < charge.abo.fin);
  }
  /* 4.8.7 : retirer sa clé / se déconnecter de l'admin sur CET
     appareil, sans désinstaller. Vaut pour tout le monde : clé
     Plus, Plus Famille, essai, clé Admin générée et clé admin
     secrète. On efface l'état de clé et les marqueurs admin locaux
     (admin libre + jeton d'appareil serveur). Un abonnement payé
     séparément (magasin/serveur) n'est pas annulé ni retiré : seul
     le surcroît admin disparaît. Un état banni n'est pas effacé. */
  function retirerCleLocale() {
    const e = etat();
    const etaitAdmin = adminActif();
    const etaitCle = e.statut === 'cle';
    try {
      localStorage.removeItem('searchee-admin-libre');
      localStorage.removeItem('searchee-admin-jeton-appareil');
      localStorage.removeItem('searchee-cle-active-texte');
    } catch {}
    if (e.statut !== 'banni' && (etaitCle || e.admin || e.source === 'cle-acces')) {
      if (['plus', 'famille', 'essai'].includes(e.statut)) {
        const reste = { ...e }; delete reste.admin;
        if (reste.source === 'cle-acces') delete reste.source;
        ecrire(CLE, reste);
      } else ecrire(CLE, { statut: 'gratuit' });
    }
    journalSecurite(etaitAdmin ? 'admin-deconnecte' : 'cle-retiree', 'local');
    synchroniserEtatExtension(); majBouton(); appliquerVisibiliteAdmin();
    try { window.dispatchEvent(new CustomEvent('searchee-admin-change',
      { detail: { adminActif: adminActif() } })); } catch {}
    return { etaitAdmin, etaitCle, adminActif: adminActif(), etat: etat() };
  }
  const deconnecterAdmin = retirerCleLocale;

  /* ---------- 4.1.1 promotions / codes promo ----------
     L'admin crée une promotion : pourcentage, euros ou mois offert,
     pour Plus, Plus Famille ou les deux, durée en mois, nombre
     d'utilisations, date de fin, note (à qui elle est destinée).
     Le code donné aux gens est signé : il transporte ses conditions,
     donc il marche sur un autre téléphone. Honnête : sans serveur, le
     nombre d'utilisations global et la désactivation à distance ne
     peuvent pas être imposés partout ; le compteur est local à chaque
     appareil, et à la publication les codes passeront par le magasin
     ou le serveur. Prix recalculé avant validation. Le code promo ne crée aucun abonnement : il recalcule seulement le prix affiché, l'achat passe par le magasin. */
  const PROMOS = 'searchee-admin-promos';
  const promosLire = () => lire(PROMOS, []);
  const centimes = (texte) => Math.round(
    parseFloat(String(texte).replace(',', '.').replace(/[^0-9.]/g, '')) * 100) || 0;
  const eurosTexte = (c) => (c / 100).toFixed(2).replace('.', ',') + ' €';
  function prixAvecPromo(montantTexte, promo) {
    const base = centimes(montantTexte);
    if (!promo) return montantTexte;
    if (promo.type === 'mois-offert') return eurosTexte(0);
    if (promo.type === 'pourcentage')
      return eurosTexte(Math.max(0, Math.round(base * (100 - Number(promo.valeur || 0)) / 100)));
    if (promo.type === 'euros')
      return eurosTexte(Math.max(0, base - Math.round(Number(promo.valeur || 0) * 100)));
    return montantTexte;
  }
  function codePromoSigne(promo) {
    const corps = b64url(JSON.stringify({ v: 1, nom: promo.nom, type: promo.type,
      valeur: promo.valeur, cible: promo.cible, dureeMois: promo.dureeMois,
      maxUtilisations: promo.maxUtilisations, fin: promo.fin }));
    return 'PROMO-' + corps + '.' + signatureCle(corps);
  }
  function decoderPromo(code) {
    const m = String(code || '').trim().match(/^PROMO-([A-Za-z0-9_-]+)\.([0-9a-f]{16})$/i);
    if (!m || signatureCle(m[1]) !== m[2].toLowerCase()) return null;
    try { const p = JSON.parse(deB64url(m[1])); return p && p.v === 1 ? p : null; }
    catch { return null; }
  }
  function promoCreer(donnees) {
    if (!adminActif()) return null; // 4.8.9 garde-fou admin
    const promo = { id: 'promo-' + Math.random().toString(36).slice(2, 9),
      nom: String(donnees.nom || 'PROMO').trim().toUpperCase().replace(/\s+/g, '-'),
      type: donnees.type || 'pourcentage', valeur: Number(donnees.valeur) || 0,
      cible: donnees.cible || 'les-deux', dureeMois: Math.max(1, Number(donnees.dureeMois) || 1),
      maxUtilisations: donnees.maxUtilisations ? Number(donnees.maxUtilisations) : null,
      utilisations: 0, fin: donnees.fin || null, note: donnees.note || '',
      actif: true, creee: new Date().toISOString() };
    promo.code = codePromoSigne(promo);
    const liste = promosLire(); liste.push(promo); ecrire(PROMOS, liste);
    return promo;
  }
  function promoModifier(id, patch) {
    if (!adminActif()) return null; // 4.8.9 garde-fou admin
    const liste = promosLire().map((p) => {
      if (p.id !== id) return p;
      const maj = { ...p, ...patch };
      maj.code = codePromoSigne(maj);
      return maj;
    });
    ecrire(PROMOS, liste);
    return liste.find((p) => p.id === id);
  }
  const promoSupprimer = (id) => { if (!adminActif()) return false; ecrire(PROMOS, promosLire().filter((p) => p.id !== id)); return true; };
  function promoVerifier(code, cible) {
    const saisie = String(code || '').trim();
    if (lire('searchee-admin-flags', {}).promos === false) return { ok: false, message: 'Les codes promo sont désactivés en ce moment.' };
    if (!saisie) return { ok: false, message: 'Saisissez un code promo.' };
    let promo = decoderPromo(saisie);
    if (!promo) {
      const locale = promosLire().find((p) =>
        p.nom.toUpperCase() === saisie.toUpperCase() || p.code === saisie);
      if (locale) promo = { ...locale };
    }
    if (!promo) { journalSecurite('promo-invalide', saisie.slice(0, 40));
      if (/^SEARCHEE[-_ ]?100$/i.test(String(code||'').trim())) return { ok:false, message:'SEARCHEE-100 se saisit sur la page de paiement Stripe ouverte depuis l’application (champ code promo), pour −60 % sur le premier mois payant de Plus après l’essai. Il ne s’applique pas ici ni à Plus Famille.' };
      return { ok: false, message: 'Code promo incorrect.' }; }
    const locale = promosLire().find((p) => p.nom === promo.nom);
    if (locale && locale.actif === false)
      return { ok: false, message: 'Cette promotion est désactivée.' };
    if (promo.fin && Date.now() > promo.fin)
      return { ok: false, message: 'Cette promotion est terminée.' };
    if (cible && promo.cible !== 'les-deux' && promo.cible !== cible)
      return { ok: false, message: 'Ce code vaut pour '
        + (promo.cible === 'famille' ? 'Plus Famille' : 'Plus') + ' seulement.' };
    const utilisees = lire('searchee-promo-utilisations', {})[promo.nom] || 0;
    if (promo.maxUtilisations && utilisees >= promo.maxUtilisations)
      return { ok: false, message: 'Ce code a atteint son nombre d’utilisations sur cet appareil.' };
    return { ok: true, promo };
  }
  function promoActive() { return lire('searchee-promo-active', null); }
  function appliquerCodePromo(code) {
    const v = promoVerifier(code, null);
    if (!v.ok) return v;
    ecrire('searchee-promo-active', { ...v.promo, codeSaisi: String(code).trim() });
    const histo = lire('searchee-promo-historique', []);
    histo.push({ nom: v.promo.nom, date: new Date().toISOString(), etape: 'code-applique' });
    ecrire('searchee-promo-historique', histo.slice(-50));
    return { ok: true, promo: v.promo,
      message: 'Code promo accepté : les prix ci-dessus sont recalculés.' };
  }
  const promoCodePour = (donnees) => codePromoSigne({ nom: donnees.nom || 'PROMO',
    type: donnees.type || 'pourcentage', valeur: donnees.valeur || 0,
    cible: donnees.cible || 'les-deux', dureeMois: donnees.dureeMois || 1,
    maxUtilisations: donnees.maxUtilisations || null, fin: donnees.fin || null });
  function essaiFamille3() {
    ecrire(CLE, { statut: 'famille', debut: Date.now(),
      fin: Date.now() + 3 * 864e5, source: 'essai-plus-famille-3j',
      appareils: 4, prixActuel: '0,00 €', prixSuivant: PRIX_FAMILLE });
    majBouton();
  }
  function prixAffiche(cible) {
    const passage = prixPassage(cible);
    const base = passage ? passage.montant
      : (cible === 'famille' ? PRIX_FAMILLE : PRIX);
    const promo = promoActive();
    if (promo && (promo.cible === 'les-deux' || promo.cible === cible))
      return prixAvecPromo(base, promo);
    return base;
  }

  /* Prix de passage Plus <-> Plus Famille, affichés avant l'achat.
     Le changement lui-même se fait uniquement dans le magasin du
     téléphone (acheterMagasin) : ses offres/prorations décident du
     montant réellement facturé, aucun état n'est écrit ici. */
  function prixPassage(cible) {
    const e = etat();
    if (cible === 'famille' && e.statut === 'plus' && estPlus())
      return { montant: PRIX_PASSAGE_PLUS_FAMILLE, suivant: PRIX_FAMILLE,
        libelle: `Passage de Plus à Plus Famille : ${PRIX_PASSAGE_PLUS_FAMILLE} ce mois-ci, puis ${PRIX_FAMILLE}/mois.` };
    if (cible === 'plus' && e.statut === 'famille' && estPlus())
      return { montant: PRIX_RETOUR_PLUS, suivant: PRIX,
        libelle: `Retour de Plus Famille à Plus : ${PRIX_RETOUR_PLUS} le premier mois, puis ${PRIX}/mois.` };
    return null;
  }

  const AVANTAGES = [
    'Extension ordinateur incluse, réservée aux abonnés Plus : Searchee sur votre PC aussi, paramètres et messagerie transférés par votre clé',
    'Alertes prioritaires : nouveautés et baisses de prix signalées en premier',
    'Recherche poussée : pièces design recherchées et ressemblances',
    'Searchee-2, le modèle Plus avancé : raisonnement pratique (plan, coût complet, revente, message vendeur, diagnostic), base de connaissances élargie, top 3 rapport qualité-prix avec prix aberrants écartés, risques, vérification internet adaptée à la question, alternatives et négociation (Searchee-0.1 gratuit reste basique, sans internet)',
    'Historique des prix illimité : « jamais vu aussi bas » sur tout',
    'Widgets du téléphone : affaire du jour, alertes, favoris, économies',
    'Messagerie Searchee : vos plateformes réunies, réponses préparées',
    'Personnalisation : thèmes clair et sombre, profil, sons',
    'Logo spécial S+ orange sur l’écran d’accueil de votre téléphone',
    '100 logos de l’application : classiques et matières 3D (doux, cuir, bois, métal…)',
  ];
  const TABLE = [
    ['Recherches occasion et neuf illimitées', 'Oui', 'Oui'],
    ['Annonces du jour, favoris, panier', 'Oui', 'Oui'],
    ['Alertes prioritaires', '—', 'Oui'],
    ['Recherche poussée', '—', 'Oui'],
    ['Modèle Searchee AI', 'Searchee-0.1 (basique, sans internet)', 'Searchee-2 (analyse complète)'],
    ['Historique des prix', 'Oui', 'Illimité + alertes'],
    ['Widgets et messagerie', '—', 'Oui'],
    ['Personnalisation', '—', 'Oui'],
    ['Extension ordinateur (Chrome)', '—', 'Oui, incluse avec Plus'],
  ];

  function fermer() { document.querySelector('.plus-panneau')?.remove(); }
  /* Plus Famille : tout le monde n'est pas sur Samsung. Les proches
     sur Samsung prennent l'app sur le Galaxy Store ; les autres
     Android la téléchargent directement sur le site (paiement de
     l'app là-bas, abonnement ensuite dans l'app, jamais sur le
     site), puis entrent leur sous-clé d'invitation. Affiché partout
     où Plus Famille se présente : invitation, section Plus
     Famille, Mes appareils, acheter sur mobile, extension bloquée. */
  const SITE_TELECHARGEMENT = 'https://getsearchee.pages.dev';
  const TEXTE_FAMILLE_NON_SAMSUNG = 'Pas sur Samsung ? Aucun problème : '
    + 'vos proches sur Samsung obtiennent Searchee sur le Galaxy Store, '
    + 'ceux qui sont sur un autre Android (Pixel, Xiaomi, Honor, '
    + 'Oppo…) téléchargent l’application directement sur '
    + 'getsearchee.pages.dev, et ceux qui sont sur iPhone l’installent depuis le même site via AltStore Classic (0,99 € une seule fois). Ensuite, '
    + 'dans l’application, Menu → Mon abonnement → Clé d’accès : ils '
    + 'entrent la sous-clé d’invitation que vous leur envoyez, et '
    + 'Plus Famille est actif chez eux. L’abonnement ne se prend '
    + 'jamais sur le site : seulement dans l’application.';
  /* Boutons seulement là où on envoie vraiment le lien aux proches
     (section Inviter) ; ailleurs une phrase courte + le lien, sans
     boutons, pour ne pas charger l'écran. */
  function blocFamilleNonSamsung(boutons) {
    if (!boutons) return `<p class="plus-famille-site-court">Un proche n’est pas sur Samsung ? `
      + `Sur un autre Android, il télécharge Searchee en direct sur `
      + `<a href="${SITE_TELECHARGEMENT}" target="_blank" rel="noopener">getsearchee.pages.dev</a>, `
      + `puis entre sa sous-clé d’invitation dans l’application `
      + `(Menu → Mon abonnement → Clé d’accès).</p>`;
    return `<div class="plus-famille-site">
        <p><strong>Un proche n’est pas sur Samsung ?</strong> ${TEXTE_FAMILLE_NON_SAMSUNG}</p>
        <p class="plus-famille-site-lien"><a href="${SITE_TELECHARGEMENT}" target="_blank" rel="noopener">getsearchee.pages.dev — télécharger Searchee en direct</a></p>
        <div class="plus-cle-ligne">
          <button type="button" data-plus-site-copier>Copier le lien du site</button>
          <button type="button" data-plus-site-partager>Partager le lien du site</button>
        </div>
      </div>`;
  }
  function brancherBlocSite(racine) {
    racine.querySelectorAll('[data-plus-site-copier]').forEach((b) =>
      b.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(SITE_TELECHARGEMENT);
          toast('Lien du site copié : ' + SITE_TELECHARGEMENT); }
        catch { toast('Lien du site : ' + SITE_TELECHARGEMENT); }
      }));
    racine.querySelectorAll('[data-plus-site-partager]').forEach((b) =>
      b.addEventListener('click', async () => {
        const texte = 'Téléchargez Searchee ici si votre téléphone n’est pas un Samsung : '
          + SITE_TELECHARGEMENT + ' — ensuite, dans l’application, '
          + 'Menu → Mon abonnement → Clé d’accès, saisissez la sous-clé '
          + 'd’invitation Plus Famille que je vous envoie.';
        try {
          if (window.SearcheeAndroid?.partager) window.SearcheeAndroid.partager(texte);
          else if (navigator.share) await navigator.share({ title: 'Searchee', text: texte });
          else { await navigator.clipboard.writeText(texte); toast('Texte et lien copiés.'); }
        } catch {}
      }));
  }

  /* Après l'achat (ou la clé) : panneau de configuration Plus,
     thème et logo, ouvert directement. */
  function ouvrirConfigPlus() {
    fermer();
    if (window.SearcheeExtras?.ouvrirExtras) window.SearcheeExtras.ouvrirExtras();
    else ouvrirPlus();
  }
  function toast(t) {
    document.querySelector('.extras-toast')?.remove();
    const d = document.createElement('div'); d.className = 'extras-toast'; d.textContent = t;
    document.body.appendChild(d); setTimeout(() => d.remove(), 8000);
  }

  /* Panneau obligatoire d'ouverture de l'extension : pas de croix,
     pas de « Plus tard », le fond ne ferme rien. Seule une clé valide
     débloque ; « Je n'ai pas de clé » explique où la trouver. */
  function ouvrirPanneauCleExtension() {
    if (!estExtension() || extensionDebloquee()) return false;
    if (document.querySelector('.plus-panneau-cle-obligatoire')) return true;
    const p = document.createElement('div');
    p.className = 'plus-panneau plus-panneau-cle-obligatoire';
    p.innerHTML = `<div class="plus-boite plus-boite-cle" role="dialog" aria-modal="true" aria-labelledby="plus-cle-titre">
      <div class="plus-cle-logo" aria-hidden="true">S</div>
      <h2 id="plus-cle-titre">Avez-vous une clé ?</h2>
      <p>L’extension ordinateur est <strong>réservée aux abonnés Searchee Plus</strong> : elle fonctionne avec votre <strong>clé personnelle</strong>, affichée dans l’application mobile après votre abonnement. Sans clé valide, elle reste bloquée.</p>
      <div class="plus-cle-ligne">
        <label class="plus-cle-label" for="plus-cle-extension-champ">Votre clé</label>
        <input id="plus-cle-extension-champ" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Collez votre clé ici" data-plus-cle-extension-champ>
        <button type="button" class="plus-principal" data-plus-cle-extension-valider>Débloquer l’extension</button>
      </div>
      <p class="plus-cle-message" data-plus-cle-extension-message aria-live="polite"></p>
      <details class="plus-cle-aide">
        <summary>Je n’ai pas de clé</summary>
        <ol>
          <li>Ouvrez l’application Searchee sur votre téléphone.</li>
          <li>Ouvrez <strong>Searchee Plus</strong> : votre clé personnelle y est affichée après votre abonnement.</li>
          <li>Revenez ici et collez la clé ci-dessus.</li>
        </ol>
        <p>Elle débloque l’extension et y transfère votre abonnement, votre prénom et vos paramètres du téléphone.</p>
        <p>Vous n’avez pas encore l’application sur votre téléphone ? Sur Samsung, elle se télécharge gratuitement sur le Galaxy Store, puis coûte 0,99 € une seule fois à la première ouverture (sans paiement, elle reste verrouillée). Sur un autre Android, téléchargez-la directement sur <a href="https://getsearchee.pages.dev" target="_blank" rel="noopener">getsearchee.pages.dev</a> ; sur iPhone, installez-la depuis le même site via AltStore Classic (0,99 € une seule fois). L’abonnement se prend ensuite dans l’application, jamais sur le site. En Plus Famille, saisissez la sous-clé d’invitation reçue dans Menu → Mon abonnement → Clé d’accès.</p>
      </details>
    </div>`;
    document.body.appendChild(p);
    document.documentElement.classList.add('plus-extension-bloquee');
    const champ = p.querySelector('[data-plus-cle-extension-champ]');
    const bouton = p.querySelector('[data-plus-cle-extension-valider]');
    const message = p.querySelector('[data-plus-cle-extension-message]');
    const erreur = (texte) => {
      if (message) { message.textContent = texte; message.classList.add('plus-cle-erreur'); }
      if (champ) { champ.value = ''; champ.focus(); champ.classList.add('plus-cle-secoue');
        setTimeout(() => champ.classList.remove('plus-cle-secoue'), 450); }
    };
    const succes = (texte) => {
      synchroniserEtatExtension(); majBouton();
      if (message) { message.textContent = texte; message.classList.remove('plus-cle-erreur');
        message.classList.add('plus-cle-succes'); }
      if (champ) champ.disabled = true;
      if (bouton) bouton.disabled = true;
      setTimeout(() => location.reload(), 700);
    };
    const valider = () => {
      const valeur = champ?.value || '';
      if (!String(valeur).trim()) { erreur('Saisissez votre clé pour débloquer l’extension.'); return; }
      const perso = appliquerClePersonnelle(valeur);
      if (perso.ok) {
        const prenom = String(perso.charge.profil?.reglages?.nom || '').trim().split(/\s+/)[0];
        succes('Clé acceptée' + (prenom ? ', bonjour ' + prenom : '')
          + ' : extension débloquée, abonnement et paramètres récupérés.');
      } else if (perso.message) {
        erreur(perso.message);
      } else if (perso.raison === 'expiree') {
        erreur('Cette clé correspond à un abonnement terminé. Renouvelez-le dans l’application mobile, puis saisissez la nouvelle clé.');
      } else if (verifierCle(valeur)) {
        noterConnexionAdmin(valeur);
        ecrire(CLE, { statut: 'cle', debut: Date.now(), source: 'cle-acces' });
        succes('Clé acceptée : extension débloquée.');
      } else { journalSecurite('cle-invalide', 'extension'); erreur('Clé incorrecte. Vérifiez-la et réessayez.'); }
    };
    bouton?.addEventListener('click', valider);
    champ?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); valider(); }
    });
    // Bloquée pour de vrai : Échap ne ferme rien, Tab reste dans le panneau.
    p.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); return; }
      if (e.key !== 'Tab') return;
      const focusables = [...p.querySelectorAll('input, button, summary')]
        .filter((el) => !el.disabled);
      if (!focusables.length) return;
      const premier = focusables[0], dernier = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === premier) { e.preventDefault(); dernier.focus(); }
      else if (!e.shiftKey && document.activeElement === dernier) { e.preventDefault(); premier.focus(); }
    });
    setTimeout(() => champ?.focus(), 60);
    return true;
  }

  function ouvrirPlus() {
    if (estExtension() && !extensionDebloquee()) { ouvrirPanneauCleExtension(); return; }
    fermer();
    const actif = estPlus();
    const mobile = surMobile();
    // Serveur facultatif : sans adresse réglée, aucune section en plus.
    const serveurActif = !!window.SearcheeServeur?.base?.();
    const familleActif = actif
      && (etat().statut === 'famille' || etat().aboStatut === 'famille');
    const cleExtension = mobile && actif && !estCreateur() ? genererCleExtension() : '';
    const p = document.createElement('div');
    p.className = 'plus-panneau';
    p.innerHTML = `<div class="plus-boite" role="dialog" aria-modal="true" aria-label="Searchee Plus">
      <button type="button" class="plus-fermer" data-plus-fermer aria-label="Fermer">✕</button>
      <h2>Searchee <em>Plus</em></h2>
      <p class="plus-prix">7 jours gratuits, puis ${PRIX} <small>/ mois, sans engagement</small></p>
      ${!actif ? `<section class="plus-achat" aria-label="Acheter Searchee Plus">
        ${mobile ? `<button type="button" class="plus-principal plus-achat-btn" data-plus-abonner>Acheter Plus — ${PRIX}/mois</button>
        <button type="button" class="plus-principal plus-achat-btn" data-plus-famille>Acheter Plus Famille — ${PRIX_FAMILLE}/mois</button>
        <p class="plus-achat-note">Essai de 7 jours à 0 €, carte demandée : paiement automatique au bout des 7 jours si vous n’annulez pas avant. Sans engagement, résiliable à tout moment. Paiement sécurisé ouvert depuis l’application : Stripe (Galaxy Store et téléchargement direct), magasin du téléphone sur Google Play.</p>`
        : `<p><strong>Acheter Searchee Plus</strong> — 7 jours gratuits, puis ${PRIX}/mois — ou <strong>Searchee Plus Famille</strong> — 7 jours gratuits, puis ${PRIX_FAMILLE}/mois pour 4 appareils : l’achat se fait dans l’application mobile (paiement sécurisé Stripe), puis votre clé personnelle débloque aussi cette extension.</p>`}
      </section>` : ''}
      ${actif ? blocMonCode() : ''}
      <video class="plus-animation" src="./plus-animation.mp4" autoplay muted loop playsinline preload="metadata" aria-label="Présentation de Searchee Plus et Searchee Plus Famille : logos, messagerie, thèmes, Searchee-2, personnalisation et 4 appareils"></video>
      <p>Searchee est une application payante, conçue comme un outil professionnel : la base est déjà complète, avec des <strong>recherches illimitées</strong>. L’abonnement, après 7 jours d’essai gratuit à 0 € (paiement automatique au bout des 7 jours si vous n’annulez pas avant), à 0,99 €/mois, ajoute seulement les outils avancés, pour ceux qui souhaitent aller plus loin — dont l’<strong>extension ordinateur, réservée aux abonnés Plus</strong> : votre téléphone et votre PC, au même endroit. Sans pression, sans engagement.</p>
      <div class="plus-etat">${libelleEtat()}</div>
      ${mobile ? `<section class="plus-cle" aria-label="Accès à l’application">
        <h3>Accès à l’application — ${PRIX_APP}, une seule fois</h3>
        ${applicationPayee()
          ? `<p class="plus-cle-succes" role="status">Application payée et débloquée sur cet appareil.</p>
        <p>Conservez votre <strong>référence d’achat</strong> : elle vous servira à restaurer l’accès après une réinstallation ou un changement de téléphone, sans repayer.</p>
        <div class="plus-cle-ligne"><input type="text" readonly value="${accesApplication().session_id}" data-plus-acces-reference aria-label="Référence d’achat de l’application">
        <button type="button" data-plus-acces-copier>Copier ma référence d’achat</button></div>`
          : adminActif()
            ? '<p>Accès créateur : application débloquée gratuitement.</p>'
            : (vientDuGalaxy() || surIPhone())
              ? `<p>${surIPhone() ? 'Sur iPhone, l’application coûte' : 'Sur le Galaxy Store, le téléchargement est gratuit mais l’application coûte'} <strong>${PRIX_APP}, une seule fois</strong>, à la première ouverture. Sans paiement, elle reste verrouillée. Pas d’essai gratuit pour l’application ; Plus reste optionnel.</p>
        <div class="plus-cle-ligne"><button type="button" class="plus-principal" data-plus-acces-payer>Payer ${PRIX_APP} et débloquer Searchee</button></div>`
              : '<p>Application déjà payée avant le téléchargement : rien à repayer ici.</p>'}
      </section>` : ''}
      <ul class="plus-avantages">${AVANTAGES.map((a) => `<li>${a}</li>`).join('')}</ul>
      <table class="plus-table"><thead><tr><th></th><th>Gratuit</th><th>Plus</th></tr></thead>
      <tbody>${TABLE.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>
      ${mobile ? (cleExtension ? `<section class="plus-cle" aria-label="Votre clé pour l’extension">
        <h3>Votre clé pour l’extension ordinateur</h3>
        <p>L’extension ordinateur est <strong>incluse avec votre abonnement Plus</strong>. Saisissez cette clé dans Searchee Plus sur votre ordinateur : elle débloque l’extension et y transfère votre abonnement, votre prénom, tous vos paramètres du téléphone, vos comptes de messagerie et vos réponses préparées. Ne la partagez pas, elle est personnelle.</p>
        <div class="plus-cle-ligne"><input type="password" readonly value="${cleExtension}" data-plus-cle-extension aria-label="Clé pour l’extension">
        <button type="button" class="plus-principal" data-plus-cle-copier>Copier la clé</button></div>
        <p class="lien-extension-pc"><button type="button" class="btn-extension-pc" data-plus-extension-pc>Télécharger l’extension pour ordinateur</button></p>
      </section>` : (!actif ? `<section class="plus-cle" aria-label="Extension pour ordinateur incluse avec Plus">
        <h3>Extension pour ordinateur — incluse avec Plus</h3>
        <p>L’extension Chrome est <strong>réservée aux abonnés Searchee Plus</strong> : Searchee sur votre téléphone <em>et</em> sur votre PC, avec vos paramètres, vos favoris et votre messagerie qui suivent grâce à votre clé personnelle.</p>
        <p class="lien-extension-pc"><button type="button" class="btn-extension-pc" data-plus-extension-pc>Télécharger l’extension pour ordinateur</button></p>
      </section>` : ''))
      : `<section class="plus-cle" aria-label="Acheter sur mobile">
        <h3>Acheter sur mobile</h3>
        <p>L’achat de Searchee Plus se fait <strong>uniquement dans l’application mobile</strong> Searchee, sur votre téléphone. Une fois abonné, l’application vous donne votre clé personnelle : saisissez-la ci-dessous pour débloquer aussi cette extension.</p>
        ${blocFamilleNonSamsung()}
      </section>`}
      <section class="plus-cle" aria-label="Clé d’accès">
        <h3>Clé d’accès</h3>
        ${(cleActive() || adminActif()) ? `<p class="plus-cle-succes" role="status">${adminActif()
          ? 'Admin connecté sur cet appareil.'
          : 'Clé acceptée : Searchee Plus est débloqué sur cet appareil.'}</p>
        <p>Vous pouvez retirer cette clé ou la remplacer par une autre (Plus, Plus Famille…) sans désinstaller Searchee.</p>
        <div class="plus-cle-ligne">
          <button type="button" data-plus-cle-retirer>${adminActif() ? 'Se déconnecter de l’admin' : 'Retirer ma clé'}</button>
          <button type="button" data-plus-cle-changer>Changer de clé</button>
        </div>`
        : '<p>On vous a donné une clé ? Saisissez-la pour débloquer Searchee Plus.</p>'}
        <div class="plus-cle-ligne">
          <label class="plus-cle-label" for="plus-cle-champ">${(cleActive() || adminActif()) ? 'Nouvelle clé' : 'Clé d’accès'}</label>
          <input id="plus-cle-champ" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${(cleActive() || adminActif()) ? 'Collez la nouvelle clé ici' : 'Votre clé d’accès'}" data-plus-cle-champ>
          <button type="button" class="plus-principal" data-plus-cle-valider>${(cleActive() || adminActif()) ? 'Changer de clé' : 'Valider la clé'}</button>
        </div>
        <p class="plus-cle-message" data-plus-cle-message aria-live="polite"></p>
      </section>
      ${(etat().statut === 'famille' || etat().aboStatut === 'famille') ? `
      <section class="plus-cle" aria-label="Inviter avec Plus Famille">
        <h3>Inviter avec Plus Famille</h3>
        <p>Votre clé principale vaut pour <strong>${etat().appareils === 0 ? 'des appareils illimités' : (etat().appareils || 4) + ' appareils au total'}</strong>,
        vous compris : emplacements 1 à ${etat().appareils || 4}. Chaque invitation est à usage unique,
        chacun conserve son prénom et ses propres paramètres. À noter : le comptage exact entre téléphones
        et le blocage d’un 5e appareil partout demanderont le serveur à la publication.</p>
        <div class="plus-cle-ligne">
          <label class="plus-cle-label" for="plus-famille-prenom">Prénom du membre</label>
          <input id="plus-famille-prenom" type="text" autocomplete="off" placeholder="Prénom" data-plus-famille-prenom>
          <button type="button" class="plus-principal" data-plus-famille-inviter>Générer sa sous-clé d’invitation</button>
        </div>
        <div data-plus-famille-zone></div>
        <div data-plus-famille-membres></div>
        ${blocFamilleNonSamsung(true)}
      </section>` : ''}
      ${serveurActif && familleActif ? `
      <section class="plus-cle" aria-label="Mes appareils">
        <h3>Mes appareils</h3>
        <p>Les emplacements de votre Plus Famille, avec un nom pour chacun.
        Renommez un appareil, ou libérez son emplacement pour en connecter un autre.</p>
        <div data-plus-appareils><p class="plus-cle-message" role="status">Lecture de vos appareils…</p></div>
        ${blocFamilleNonSamsung()}
      </section>` : ''}
      ${serveurActif ? `
      <section class="plus-cle" aria-label="Support Searchee">
        <h3>Support</h3>
        <p>Un problème, une question ? Décrivez-le ici : votre message est envoyé
        avec la version de l’application, rien d’autre.</p>
        <div class="plus-cle-ligne">
          <label class="plus-cle-label" for="plus-support-texte">Votre message</label>
          <textarea id="plus-support-texte" rows="4" maxlength="2000"
            placeholder="Décrivez le problème…" data-plus-support-texte></textarea>
          <button type="button" class="plus-principal" data-plus-support-envoyer>Envoyer au support</button>
        </div>
        <p class="plus-cle-message" data-plus-support-message aria-live="polite"></p>
      </section>` : ''}
      <section class="plus-cle" aria-label="E-mail et promotions">
        <h3>Votre e-mail</h3>
        <p>Votre adresse e-mail, demandée dès la configuration, sert à retrouver votre compte et votre clé. Les relances manuelles ne sont envoyées que si vous les acceptez ci-dessous. Aucun e-mail automatique pour le moment. Désinscription possible à tout moment ici.</p>
        <div class="plus-cle-ligne">
          <label class="plus-cle-label" for="plus-email-champ">E-mail</label>
          <input id="plus-email-champ" type="email" autocomplete="email" placeholder="votre@email.fr" data-plus-email-champ
            value="${(lire('searchee-abonne', {}).email || '').replace(/"/g, '&quot;')}">
          <label class="plus-reglement-case"><input type="checkbox" data-plus-email-consent
            ${lire('searchee-abonne', {}).consentement ? 'checked' : ''}>
            J’accepte de recevoir les relances et promotions Searchee par e-mail.</label>
          <button type="button" data-plus-email-sauver>Enregistrer mon e-mail</button>
          <button type="button" data-plus-email-desinscrire>Me désinscrire des e-mails promotionnels</button>
        </div>
        <p class="plus-cle-message" data-plus-email-message aria-live="polite"></p>
      </section>
      <section class="plus-cle" aria-label="Code promo">
        <h3>Code promo</h3>
        ${promoActive() ? `<p class="plus-cle-succes" role="status">Code ${promoActive().nom} actif : les prix ci-dessus sont recalculés.</p>`
          : '<p>Vous avez un code promo ? Saisissez-le, le prix sera recalculé avant validation.</p>'}
        <div class="plus-cle-ligne">
          <label class="plus-cle-label" for="plus-promo-champ">Code promo</label>
          <input id="plus-promo-champ" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Votre code promo" data-plus-promo-champ>
          <button type="button" data-plus-promo-valider>Appliquer le code promo</button>
        </div>
        <p class="plus-cle-message" data-plus-promo-message aria-live="polite"></p>
      </section>
      <section class="plus-famille" aria-label="Searchee Plus Famille">
        <h3>Searchee Plus Famille — 7 jours gratuits, puis ${PRIX_FAMILLE} <small>/ mois</small></h3>
        <p>Tous les outils avancés de Searchee Plus, pour <strong>jusqu’à 4 appareils</strong> de vos proches. Essai gratuit de 7 jours à 0 € : au bout des 7 jours, le paiement démarre automatiquement si vous n’avez pas annulé avant. Sans engagement, résiliable à tout moment.</p>
        <p>Déjà abonné Plus ? Le passage à Plus Famille coûte <strong>${PRIX_PASSAGE_PLUS_FAMILLE} le mois du passage</strong>, puis ${PRIX_FAMILLE}/mois.
        Et si vous revenez de Plus Famille à Plus, le prix est de <strong>${PRIX_RETOUR_PLUS} le premier mois</strong>, puis ${PRIX}/mois.</p>
        ${blocFamilleNonSamsung()}
        ${!mobile ? '' : etat().statut === 'plus' && actif
          ? `<button type="button" class="plus-principal" data-plus-famille>Passer à Plus Famille — ${prixAffiche('famille')} ce mois-ci, puis ${PRIX_FAMILLE}/mois</button>`
          : etat().statut === 'famille' && actif
          ? '<p class="plus-cle-succes" role="status">Vous utilisez Searchee Plus Famille.</p>'
          : ''}
      </section>
      <div class="plus-actions">
        ${actif ? '<button type="button" class="plus-principal" data-plus-configurer>Configurer mon abonnement</button>' : ''}
        ${mobile && etat().statut === 'famille' && actif && !estCreateur()
          ? `<button type="button" data-plus-retour>Revenir à Plus — ${prixAffiche('plus')} le premier mois, puis ${PRIX}/mois</button>` : ''}
        ${mobile ? '<button type="button" data-plus-restaurer>Restaurer mon achat</button>' : ''}
        ${mobile && actif && !estCreateur() && !cleActive() ? '<button type="button" data-plus-gerer>Gérer mon abonnement</button>' : ''}
        <button type="button" class="plus-discret" data-plus-fermer>Plus tard</button>
      </div>
      <p class="plus-note">${mobile
        ? 'Essai gratuit de 7 jours à 0 € pour Plus et Plus Famille : au bout des 7 jours, le paiement démarre automatiquement si vous n’avez pas annulé avant (l’application elle-même n’a pas d’essai gratuit). Paiement dans l’application uniquement : Stripe ouvert depuis l’application (Galaxy Store et téléchargement direct), magasin du téléphone sur Google Play — jamais sur le site. Sur le Galaxy Store, l’application elle-même coûte 0,99 € une seule fois à la première ouverture. Passage Plus vers Plus Famille : 3,99 € le mois du passage, puis 4,99 €/mois. Retour Plus Famille vers Plus : 0,01 € le premier mois, puis 0,99 €/mois, via les offres du magasin quand il le permet. Résiliable à tout moment, sans engagement.'
        : 'Aucun achat dans l’extension : abonnez-vous dans l’application mobile, puis saisissez ici la clé personnelle affichée dans l’application.'}</p>
    </div>`;
    document.body.appendChild(p);
    brancherBlocSite(p);
    p.addEventListener('click', (e) => { if (e.target === p || e.target.closest('[data-plus-fermer]')) fermer(); });
    p.querySelector('[data-plus-extension-pc]')?.addEventListener('click', () => {
      if (window.SearcheeExtensionPC?.ouvrir) window.SearcheeExtensionPC.ouvrir();
      else document.querySelector('[data-plus-extension-pc]')?.click();
    });
    const validerCle = () => {
      const champ = p.querySelector('[data-plus-cle-champ]');
      const message = p.querySelector('[data-plus-cle-message]');
      const perso = appliquerClePersonnelle(champ?.value);
      if (perso.ok) {
        synchroniserEtatExtension(); majBouton();
        const prenom = String(perso.charge.profil?.reglages?.nom || '').trim().split(/\s+/)[0];
        toast('Clé acceptée' + (prenom ? ', bonjour ' + prenom : '') + ' : abonnement et paramètres du téléphone récupérés. Rechargement…');
        setTimeout(() => location.reload(), 900);
      } else if (perso.message) {
        if (message) { message.textContent = perso.message; message.classList.add('plus-cle-erreur'); }
        if (perso.raison === 'bannie' || perso.raison === 'appareils') ouvrirPanneauBanni();
      } else if (perso.raison === 'expiree') {
        if (message) { message.textContent = 'Cette clé correspond à un abonnement terminé. Renouvelez-le dans l’application mobile, puis saisissez la nouvelle clé.'; message.classList.add('plus-cle-erreur'); }
      } else if (verifierCle(champ?.value)) {
        noterConnexionAdmin(champ?.value);
        ecrire(CLE, { statut: 'cle', debut: Date.now(), source: 'cle-acces' });
        synchroniserEtatExtension(); majBouton(); toast('Clé acceptée : Searchee Plus est débloqué. Configurez votre abonnement.'); ouvrirConfigPlus();
      } else {
        journalSecurite('cle-invalide', 'plus'); if (message) { message.textContent = 'Clé incorrecte. Vérifiez-la et réessayez.'; message.classList.add('plus-cle-erreur'); }
        if (champ) { champ.value = ''; champ.focus(); champ.classList.add('plus-cle-secoue'); setTimeout(() => champ.classList.remove('plus-cle-secoue'), 450); }
      }
    };
    const rendreMembresFamille = () => {
      const zone = p.querySelector('[data-plus-famille-membres]');
      if (!zone) return;
      const membres = lire('searchee-famille-membres', []);
      const maxSlots = etat().appareils === 0 ? membres.length + 1 : (etat().appareils || 4);
      zone.innerHTML = '<p><strong>Emplacements Plus Famille :</strong></p><ol>'
        + '<li>Vous (clé principale)</li>'
        + membres.map((m) => '<li>' + m.prenom.replace(/</g, '&lt;') + '</li>').join('')
        + Array.from({ length: Math.max(0, maxSlots - 1 - membres.length) },
            () => '<li>Libre</li>').join('') + '</ol>'
        + (membres.length ? '<ul>' + membres.map((m, i) =>
          `<li>${m.prenom.replace(/</g, '&lt;')} · invité le ${new Date(m.creee).toLocaleDateString('fr-FR')}
           <button type="button" data-plus-famille-retirer="${i}">Retirer cet appareil</button></li>`).join('') + '</ul>' : '');
      zone.querySelectorAll('[data-plus-famille-retirer]').forEach((b) =>
        b.addEventListener('click', () => {
          const liste = lire('searchee-famille-membres', []);
          const membre = liste[Number(b.dataset.plusFamilleRetirer)];
          if (membre) bannirCle({ empreinte: membre.empreinte, identite: membre.identite },
            'Membre Plus Famille retiré par la clé principale.');
          liste.splice(Number(b.dataset.plusFamilleRetirer), 1);
          ecrire('searchee-famille-membres', liste);
          toast('Membre retiré : sa sous-clé est bannie sur cet appareil.');
          rendreMembresFamille();
        }));
    };
    rendreMembresFamille();
    /* Mes appareils (serveur + Plus Famille seulement) : emplacements
       nommés, renommer et libérer. Hors-ligne : message honnête, rien
       n'est inventé et le reste de l'écran marche comme avant. */
    const rendreAppareils = async () => {
      const zone = p.querySelector('[data-plus-appareils]');
      if (!zone || !window.SearcheeServeur) return;
      const escA = (s) => String(s ?? '').replace(/[&<>"]/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      await window.SearcheeServeur.enregistrerAppareil?.().catch(() => null);
      const r = await window.SearcheeServeur.listeAppareils?.().catch(() => null);
      const liste = r?.appareils || r?.liste || r?.membres
        || (Array.isArray(r) ? r : null);
      if (!Array.isArray(liste)) {
        zone.innerHTML = '<p class="plus-cle-message" role="status">'
          + 'Appareils illisibles pour le moment (hors connexion ?). '
          + 'Réessayez dans un instant : votre abonnement n’est pas affecté.</p>';
        return;
      }
      const maxSlots = etat().appareils === 0 ? 0 : (etat().appareils || 4);
      const libres = maxSlots ? Math.max(0, maxSlots - liste.length) : 0;
      zone.innerHTML = (liste.length
        ? '<ul class="plus-appareils-liste">' + liste.map((a, i) => {
            const id = String(a.appareil || a.id || '');
            const nom = String(a.nom || a.name || 'Appareil sans nom');
            const ici = id && id === appareilId();
            return `<li class="plus-appareil">
              <label class="plus-cle-label" for="plus-appareil-nom-${i}">Emplacement ${i + 1}${ici ? ' — cet appareil' : ''}</label>
              <div class="plus-appareil-ligne">
                <input id="plus-appareil-nom-${i}" type="text" maxlength="60"
                  value="${escA(nom)}" data-plus-appareil-nom="${i}" aria-label="Nom de l’appareil">
                <button type="button" data-plus-appareil-renommer="${i}">Renommer</button>
                <button type="button" data-plus-appareil-liberer="${i}">Libérer</button>
              </div></li>`;
          }).join('') + '</ul>'
        : '<p class="plus-cle-message" role="status">Aucun appareil enregistré pour le moment.</p>')
        + (maxSlots ? `<p class="plus-cle-message">${liste.length} emplacement${liste.length > 1 ? 's' : ''} occupé${liste.length > 1 ? 's' : ''} sur ${maxSlots}`
          + (libres ? `, ${libres} libre${libres > 1 ? 's' : ''}.` : '.') + '</p>' : '')
        + '<p class="plus-cle-message" data-plus-appareils-message aria-live="polite"></p>';
      const messageA = (texte, erreur) => {
        const m = zone.querySelector('[data-plus-appareils-message]');
        if (m) { m.textContent = texte; m.classList.toggle('plus-cle-erreur', !!erreur); }
      };
      zone.querySelectorAll('[data-plus-appareil-renommer]').forEach((b) =>
        b.addEventListener('click', async () => {
          const i = Number(b.dataset.plusAppareilRenommer);
          const a = liste[i];
          const id = String(a?.appareil || a?.id || '');
          const nom = zone.querySelector(`[data-plus-appareil-nom="${i}"]`)?.value.trim();
          if (!id || !nom) { messageA('Donnez un nom à cet appareil.', true); return; }
          b.disabled = true;
          const rep = await window.SearcheeServeur
            .enregistrerAppareil(nom, id).catch(() => null);
          b.disabled = false;
          if (rep?.ok === false || !rep)
            messageA(rep?.message || 'Renommage impossible pour le moment (hors connexion ?).', true);
          else { toast('Appareil renommé : ' + nom); rendreAppareils(); }
        }));
      zone.querySelectorAll('[data-plus-appareil-liberer]').forEach((b) =>
        b.addEventListener('click', async () => {
          const i = Number(b.dataset.plusAppareilLiberer);
          const a = liste[i];
          const id = String(a?.appareil || a?.id || '');
          const nom = String(a?.nom || a?.name || 'cet appareil');
          if (!id) return;
          if (!confirm('Libérer l’emplacement de « ' + nom + ' » ? '
            + 'Il pourra se reconnecter plus tard si un emplacement est libre.')) return;
          b.disabled = true;
          const rep = await window.SearcheeServeur
            .libererAppareil(id).catch(() => null);
          if (rep?.ok === false || !rep) {
            b.disabled = false;
            messageA(rep?.message || 'Libération impossible pour le moment (hors connexion ?).', true);
          } else { toast('Emplacement libéré : ' + nom); rendreAppareils(); }
        }));
    };
    rendreAppareils();
    p.querySelector('[data-plus-support-envoyer]')?.addEventListener('click', async () => {
      const champ = p.querySelector('[data-plus-support-texte]');
      const message = p.querySelector('[data-plus-support-message]');
      const texte = champ?.value.trim() || '';
      if (!texte) {
        if (message) { message.textContent = 'Écrivez votre message avant de l’envoyer.';
          message.classList.add('plus-cle-erreur'); }
        champ?.focus(); return;
      }
      const bouton = p.querySelector('[data-plus-support-envoyer]');
      if (bouton) bouton.disabled = true;
      const r = await window.SearcheeServeur?.envoyerSupport?.(texte)
        .catch(() => null);
      if (bouton) bouton.disabled = false;
      if (!message) return;
      if (r && r.ok !== false) {
        champ.value = '';
        message.textContent = 'Message envoyé au support. Merci, la réponse vous parviendra dans l’application.';
        message.classList.remove('plus-cle-erreur');
      } else {
        message.textContent = r?.message
          || 'Envoi impossible pour le moment (hors connexion ?). Votre texte est conservé ici, réessayez dans un instant.';
        message.classList.add('plus-cle-erreur');
      }
    });
    p.querySelector('[data-plus-famille-inviter]')?.addEventListener('click', () => {
      const prenom = p.querySelector('[data-plus-famille-prenom]').value.trim();
      const zone = p.querySelector('[data-plus-famille-zone]');
      const membres = lire('searchee-famille-membres', []);
      const max = etat().appareils === 0 ? Infinity : (etat().appareils || 4);
      if (membres.length + 1 >= max) {
        zone.innerHTML = '<p class="plus-cle-erreur">Limite atteinte : '
          + max + ' appareils au total, vous compris. Retirez un membre pour en inviter un autre.</p>';
        return;
      }
      const sousCle = genererCleExtension(
        { statut: 'famille', fin: etat().fin || null, appareils: 1 },
        { statut: 'famille', dureeJours: etat().fin
            ? Math.max(1, Math.ceil((etat().fin - Date.now()) / 86400000)) : 0,
          appareils: 1, prenom: prenom || 'Membre Plus Famille',
          inclureParametres: false, inclureMessagerie: false,
          adminGeneree: true, sousCleFamille: true, cooldownH: 48, maxUtilisations: 1 });
      const charge = decoderCle(sousCle);
      membres.push({ prenom: prenom || 'Membre Plus Famille',
        empreinte: empreinteCle(sousCle), identite: identiteCle(charge),
        creee: Date.now() });
      ecrire('searchee-famille-membres', membres);
      zone.innerHTML = `<p>Sous-clé d’invitation pour ${prenom ? prenom.replace(/</g, '&lt;') : 'votre membre'}
        (ses paramètres restent les siens) :</p>
        <div class="plus-cle-ligne"><input type="text" readonly data-plus-famille-cle aria-label="Sous-clé d’invitation">
        <button type="button" class="plus-principal" data-plus-famille-copier>Copier</button>
        <button type="button" data-plus-famille-partager>Partager</button>
        <button type="button" data-plus-famille-qr>QR code</button></div>
        <div data-plus-famille-qr-zone></div>`;
      zone.querySelector('[data-plus-famille-cle]').value = sousCle;
      zone.querySelector('[data-plus-famille-copier]').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(sousCle); toast('Sous-clé copiée.'); } catch {}
      });
      zone.querySelector('[data-plus-famille-partager]').addEventListener('click', async () => {
        const texte = 'Votre invitation Searchee Plus Famille : ' + sousCle
          + '\n\nPas sur Samsung ? Téléchargez d’abord Searchee directement sur '
          + SITE_TELECHARGEMENT + ' (sur Samsung, elle est sur le Galaxy Store).'
          + '\nEnsuite, dans l’application : Menu → Mon abonnement → Clé d’accès,'
          + ' et saisissez cette sous-clé. L’abonnement ne se prend jamais sur le site.';
        try {
          if (window.SearcheeAndroid?.partager) window.SearcheeAndroid.partager(texte);
          else if (navigator.share) await navigator.share({ title: 'Searchee Plus Famille', text: texte });
          else { await navigator.clipboard.writeText(texte); toast('Invitation copiée.'); }
        } catch {}
      });
      zone.querySelector('[data-plus-famille-qr]').addEventListener('click', () => {
        zone.querySelector('[data-plus-famille-qr-zone]').innerHTML =
          '<p>QR généré par un service en ligne : la sous-clé y transite, préfère Copier/Partager.</p>'
          + '<p class="aide">QR retiré : une clé ne doit jamais passer par un site tiers. Copiez la clé ou envoyez-la directement.</p>';
      });
      rendreMembresFamille();
    });
    p.querySelector('[data-plus-email-sauver]')?.addEventListener('click', () => {
      const email = p.querySelector('[data-plus-email-champ]').value.trim();
      const consentement = p.querySelector('[data-plus-email-consent]').checked;
      const message = p.querySelector('[data-plus-email-message]');
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        message.textContent = 'Adresse e-mail invalide.'; message.classList.add('plus-cle-erreur'); return;
      }
      const e = etat();
      ecrire('searchee-abonne', { email, consentement: !!consentement,
        dateConsentement: consentement ? new Date().toISOString() : null,
        prenom: lire('searchee-reglages', {}).nom || '',
        statut: e.aboStatut || e.statut || 'gratuit', fin: e.fin || null,
        derniereVue: Date.now() });
      message.textContent = consentement
        ? 'E-mail enregistré avec votre accord pour les promotions.'
        : 'E-mail enregistré sans accord promotionnel : aucun e-mail promotionnel.';
      message.classList.remove('plus-cle-erreur');
    });
    p.querySelector('[data-plus-email-desinscrire]')?.addEventListener('click', () => {
      const a = lire('searchee-abonne', {});
      a.consentement = false; a.desinscrit = new Date().toISOString();
      ecrire('searchee-abonne', a);
      p.querySelector('[data-plus-email-consent]').checked = false;
      p.querySelector('[data-plus-email-message]').textContent =
        'Désinscription enregistrée : plus d’e-mails promotionnels.';
    });
    p.querySelector('[data-plus-promo-valider]')?.addEventListener('click', async () => {
      const champ = p.querySelector('[data-plus-promo-champ]');
      const message = p.querySelector('[data-plus-promo-message]');
      const code = champ?.value || '';
      const r = appliquerCodePromo(code);
      if (r.ok) {
        // Compteur d'utilisations réel côté serveur, sans bloquer l'écran.
        window.SearcheeServeur?.utiliserPromoServeur?.(code).catch(() => {});
        toast(r.message); ouvrirPlus(); return;
      }
      // Code inconnu localement : peut-être un code émis par le serveur.
      if (window.SearcheeServeur?.base?.() && code.trim()) {
        if (message) { message.textContent = 'Vérification du code…';
          message.classList.remove('plus-cle-erreur'); }
        const srv = await window.SearcheeServeur
          .utiliserPromoServeur(code.trim()).catch(() => null);
        if (srv?.ok && srv.promo?.nom && srv.promo?.type) {
          ecrire('searchee-promo-active', { ...srv.promo, codeSaisi: code.trim() });
          toast(srv.message || 'Code promo accepté : les prix ci-dessus sont recalculés.');
          ouvrirPlus(); return;
        }
        if (srv?.ok) {
          if (message) { message.textContent = srv.message
            || 'Code accepté par le serveur.'; message.classList.remove('plus-cle-erreur'); }
          return;
        }
        if (srv?.message && message) {
          message.textContent = srv.message;
          message.classList.add('plus-cle-erreur'); return;
        }
      }
      if (message) { message.textContent = r.message; message.classList.add('plus-cle-erreur'); }
    });
    p.querySelector('[data-plus-configurer]')?.addEventListener('click', ouvrirConfigPlus);
    p.querySelector('[data-plus-cle-copier]')?.addEventListener('click', async () => {
      const champ = p.querySelector('[data-plus-cle-extension]');
      try { await navigator.clipboard.writeText(champ.value); toast('Clé copiée. Saisissez-la dans l’extension sur votre ordinateur.'); }
      catch { champ.select(); toast('Sélectionnez la clé et copiez-la pour l’extension.'); }
    });
    p.querySelector('[data-plus-mon-code-voir]')?.addEventListener('click', (e) => {
      const champ = p.querySelector('[data-plus-mon-code]');
      if (!champ) return;
      const visible = champ.type === 'password';
      champ.type = visible ? 'text' : 'password';
      e.currentTarget.textContent = visible ? 'Masquer' : 'Voir';
      e.currentTarget.setAttribute('aria-pressed', visible ? 'true' : 'false');
      e.currentTarget.setAttribute('aria-label', visible ? 'Masquer le code' : 'Voir le code');
      e.currentTarget.title = visible ? 'Masquer le code' : 'Voir le code';
      champ.setAttribute('aria-label', visible
        ? 'Votre code personnel, affiché' : 'Votre code personnel, masqué');
    });
    p.querySelector('[data-plus-mon-code-copier]')?.addEventListener('click', async () => {
      const champ = p.querySelector('[data-plus-mon-code]');
      if (!champ?.value) return;
      try { await navigator.clipboard.writeText(champ.value); toast('Code copié. Ne le partagez pas : il est personnel.'); }
      catch { champ.type = 'text'; champ.select(); toast('Sélectionnez le code et copiez-le.'); }
    });
    p.querySelector('[data-plus-cle-valider]')?.addEventListener('click', validerCle);
    p.querySelector('[data-plus-cle-champ]')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); validerCle(); } });
    p.querySelector('[data-plus-cle-changer]')?.addEventListener('click', () => {
      const champ = p.querySelector('[data-plus-cle-champ]');
      champ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setTimeout(() => champ?.focus(), 250);
    });
    p.querySelector('[data-plus-cle-retirer]')?.addEventListener('click', () => {
      const etaitAdmin = adminActif();
      if (!confirm(etaitAdmin
        ? 'Se déconnecter de l’administration sur cet appareil ? Vous pourrez ensuite saisir une autre clé, sans désinstaller Searchee.'
        : 'Retirer votre clé de cet appareil ? Vous pourrez en saisir une autre ensuite, sans désinstaller Searchee.')) return;
      retirerCleLocale();
      if (estExtension()) { fermer(); ouvrirPanneauCleExtension(); }
      else {
        ouvrirPlus();
        toast(etaitAdmin
          ? 'Administration déconnectée. Saisissez maintenant la clé de la personne (Plus, Plus Famille…) ci-dessous.'
          : 'Clé retirée. Vous pouvez en saisir une autre ci-dessous.');
        setTimeout(() => document.querySelector('[data-plus-cle-champ]')?.focus(), 250);
      }
    });
    p.querySelector('[data-plus-abonner]')?.addEventListener('click', () => acheterAbonnement('plus'));
    p.querySelector('[data-plus-famille]')?.addEventListener('click', () => acheterAbonnement('famille'));
    p.querySelector('[data-plus-retour]')?.addEventListener('click', () => acheterAbonnement('plus'));
    p.querySelector('[data-plus-acces-payer]')?.addEventListener('click', () => {
      fermer(); ouvrirPaywallApplication();
    });
    p.querySelector('[data-plus-acces-copier]')?.addEventListener('click', async () => {
      const champ = p.querySelector('[data-plus-acces-reference]');
      try { await navigator.clipboard.writeText(champ.value); toast('Référence d’achat copiée. Conservez-la pour restaurer après une réinstallation.'); }
      catch { champ.select(); toast('Sélectionnez la référence et copiez-la pour la conserver.'); }
    });
    p.querySelector('[data-plus-restaurer]')?.addEventListener('click', async () => {
      /* Restauration application (Galaxy) : référence vérifiée serveur. */
      if ((vientDuGalaxy() || surIPhone()) && !applicationDebloquee()) { fermer(); ouvrirPaywallApplication(); return; }
      if (await verifierPaiementApplication()) return;
      if (applicationPayee()) { toast('Achat de l’application retrouvé : Searchee est débloquée.'); return; }
      if (window.SearcheeAndroid?.restaurerAchat) { window.SearcheeAndroid.restaurerAchat(); return; }
      if (estPlus()) toast('Achat retrouvé sur cet appareil : Searchee Plus est actif.');
      else toast('Aucun achat trouvé pour ce compte magasin sur cet appareil.');
    });
    p.querySelector('[data-plus-gerer]')?.addEventListener('click', () => {
      if (!vientDuGalaxy() && vientDuMagasin()) acheterMagasin(etat().statut === 'famille' ? 'famille' : 'plus');
      else toast('Abonnement Stripe : annulation et factures via le lien reçu par e-mail après l’achat, ou écrivez au support dans Mon abonnement.');
    });
  }

  /* Verrou doux des fonctions Plus : renvoie true si accès, sinon ouvre l'écran Plus. */
  function exiger(nom) {
    if (estPlus()) return true;
    const avantages = lire('searchee-promo-avantages', {});
    if (/poussée/i.test(nom) && avantages.pousseeOfferte
        && !avantages.pousseeUtilisee) {
      avantages.pousseeUtilisee = true;
      ecrire('searchee-promo-avantages', avantages);
      toast('Recherche poussée offerte par la promotion (1 fois).');
      return true;
    }
    ouvrirPlus();
    toast(surMobile() ? `${nom} fait partie de Searchee Plus (${PRIX}/mois).`
      : `${nom} fait partie de Searchee Plus : achetez-le dans l’application mobile, puis saisissez votre clé ici.`);
    return false;
  }

  /* Logo S+ orange : icône lanceur Android (alias) et icône de
     l’extension Chrome, seulement quand Plus/clé/Plus Famille est actif.
     Retour à l’icône normale dès que Plus ne l’est plus. */
  function majIcone() {
    const plus = estPlus();
    const remix = plus ? (Number(lire('searchee-extras', {}).logoRemix) || 0) : 0;
    if (remix >= 1 && remix <= 100) { // logo remix choisi (Plus) : il gagne
      try { window.SearcheeAndroid?.majIconeLogo?.(remix); } catch {}
      try {
        if (typeof chrome !== 'undefined' && chrome.action?.setIcon) {
          const chemin = (taille) => `icons/logos/logo-${String(remix).padStart(2, '0')}-${taille}.png`;
          chrome.action.setIcon({ path: { 16: chemin(16), 32: chemin(32),
            48: chemin(48), 128: chemin(128) } }).catch(() => {});
        }
      } catch {}
      return;
    }
    try { window.SearcheeAndroid?.majIconePlus?.(plus); } catch {}
    try {
      if (typeof chrome !== 'undefined' && chrome.action?.setIcon) {
        const prefixe = plus ? 'icons/icon-plus' : 'icons/icon';
        chrome.action.setIcon({ path: {
          16: `${prefixe}16.png`, 32: `${prefixe}32.png`,
          48: `${prefixe}48.png`, 128: `${prefixe}128.png`,
        } }).catch(() => {});
      }
    } catch {}
  }

  /* 4.2.8 : sans Plus, fonctions Plus INVISIBLES partout — barre du
     bas Messagerie, Menu, popup, Personnaliser, Recherche poussée,
     réglages Plus. Après achat/clé/essai/événement gratuit, elles
     apparaissent sans recharger (majBouton rappelle ceci).
     Admin exempté : estPlus() vrai pour l'admin. Mon abonnement
     reste visible : c'est là qu'on s'abonne. */
  const SELECTEURS_PLUS = [
    '.menu-android a[href*="messagerie"]',
    '[data-menu-action="messagerie"]', '[data-menu-action="personnaliser"]',
    '#btn-messagerie', '[data-extras-ouvrir]', '#btn-recherche-poussee',
    '[data-plus-theme-logo]', '.section-plus',
    '[data-messagerie-searchee]',
  ];
  /* 4.8.9 BUG Thomas : admin invisible ET inaccessible aux non-admin,
     partout (panneau plein écran, sections réglages admin/dev, entrée
     menu, bouton flottant, bouton popup). Réaffichage seulement si
     admin actif. Appelé à chaque mutation DOM (observer), au retrait/
     changement de clé et à l'activation admin : effet immédiat, sans
     recharger. Le panneau ouvert est retiré du DOM dès la perte admin. */
  const SELECTEURS_ADMIN = [
    '.section-admin-rapide', '.section-dev', '[data-menu-action="admin"]',
    '.admin-rapide-flottant', '#btn-admin', '[data-admin-rapide]',
    '[data-dev-ouvrir]', '[data-admin-deconnexion]',
  ];
  function appliquerVisibiliteAdmin() {
    const actif = adminActif();
    try {
      document.body?.classList.toggle('admin-actif', actif);
      document.body?.classList.toggle('sans-admin', !actif);
      for (const sel of SELECTEURS_ADMIN)
        document.querySelectorAll(sel).forEach((el) => {
          el.classList.toggle('admin-masque', !actif);
          if (!actif) el.setAttribute?.('aria-hidden', 'true');
          else el.removeAttribute?.('aria-hidden');
        });
      if (!actif) {
        document.querySelectorAll('.admin-panneau-plein')
          .forEach((el) => el.remove());
        document.body?.classList.remove('admin-panneau-ouvert');
        try { localStorage.removeItem('searchee-dev-admin-rapide'); } catch {}
        /* Le drapeau session des outils dev/admin ne survit jamais à
           la perte d'admin (cause du panneau resté affiché). */
        try { sessionStorage.setItem('searchee-admin-debloque', '0');
          sessionStorage.removeItem('searchee-admin-visuel'); } catch {}
        document.querySelectorAll('[data-dev-outils]')
          .forEach((el) => { el.hidden = true; });
        document.querySelectorAll('.dev50-badge, .admin25-overlay, .dev50-overlay')
          .forEach((el) => el.remove());
      }
    } catch {}
    return actif;
  }
  /* Garde-fou à l'ouverture de chaque écran/action admin : pas
     seulement un masquage, l'action est refusée aux non-admin. */
  function exigerAdmin() {
    if (adminActif()) return true;
    appliquerVisibiliteAdmin();
    return false;
  }
  function appliquerVisibilitePlus() {
    appliquerVisibiliteAdmin();
    const actif = estPlus();
    document.body?.classList.toggle('sans-plus', !actif);
    document.querySelector('.menu-android')?.classList.toggle('sans-plus', !actif);
    for (const sel of SELECTEURS_PLUS)
      document.querySelectorAll(sel).forEach((el) =>
        el.classList.toggle('plus-masque', !actif));
    // Sur la page messagerie sans Plus : retour accueil, pas d'écran vide.
    if (!actif && /messagerie\.html/.test(location.pathname)
        && window.SearcheeAndroid)
      location.replace('./index.html');
    return actif;
  }
  function majBouton() {
    appliquerVisibilitePlus();
    const b = document.querySelector('[data-plus-ouvrir]');
    if (b) b.textContent = estPlus() ? 'Plus ✓' : 'Searchee Plus';
    majIcone();
  }
  function boutonPlus() {
    if (document.querySelector('[data-plus-ouvrir]')) { majBouton(); return; }
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'plus-btn'; b.dataset.plusOuvrir = '';
    b.title = `Searchee Plus — ${PRIX}/mois`;
    b.addEventListener('click', ouvrirPlus);
    const nav=document.querySelector('nav.options');
    // 4.4.6 : pas de bouton Plus flottant / « Plus ✓ » en bas des
    // pages (messagerie, analyser, remplir…) : seulement le petit
    // panneau. Ailleurs, Mon abonnement est dans le Menu.
    if(!nav) return;
    b.classList.add('secondaire');b.classList.remove('plus-btn');nav.appendChild(b);
    majBouton();
  }

  function init() {
    synchroniserEtatExtension();
    boutonPlus();
    appliquerVisibilitePlus();
    let minuteurVisibilite = 0;
    new MutationObserver(() => { clearTimeout(minuteurVisibilite);
      minuteurVisibilite = setTimeout(appliquerVisibilitePlus, 60); })
      .observe(document.body, { childList: true, subtree: true });
    enregistrerOuverture();
    verifierAbonnementStripe();
    verifierPaiementApplication();
    verifierAccesApplication();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { verifierAbonnementStripe(); verifierPaiementApplication(); }
    });
    window.addEventListener('focus', () => {
      verifierAbonnementStripe(); verifierPaiementApplication();
    });
    const abonne = lire('searchee-abonne', null);
    if (abonne) { abonne.derniereVue = Date.now();
      abonne.statut = etat().aboStatut || etat().statut || abonne.statut;
      abonne.fin = etat().fin || abonne.fin || null;
      ecrire('searchee-abonne', abonne); }
    // 4.4.6 : page invisible du service arrière-plan : aucun panneau.
    if (!window.__searcheeArrierePlan && !ouvrirPaywallApplication()
        && !ouvrirReglement() && !ouvrirPanneauBanni()) ouvrirPanneauCleExtension();
    if (estExtension()) setInterval(() => {
      if (document.hidden) return;
      synchroniserEtatExtension();
      const panneau = document.querySelector('.plus-panneau-cle-obligatoire');
      if (!extensionDebloquee() && !panneau && reglementAccepte()
          && etat().statut !== 'banni') ouvrirPanneauCleExtension();
      else if (extensionDebloquee() && panneau
        && !panneau.querySelector('[data-plus-cle-extension-valider]')?.disabled)
        location.reload(); // clé entrée dans un autre onglet : appliquer
    }, 5000);
    // Recherche poussée = fonction Plus.
    document.addEventListener('click', (e) => {
      if (e.target.closest('#btn-recherche-poussee') && !estPlus()) {
        e.preventDefault(); e.stopPropagation(); exiger('La recherche poussée');
      }
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* 4.9.4 : bouton œil Voir/Masquer sur tous les champs de code/clé,
     présents ou ajoutés plus tard (paywall, clé, changer de clé,
     extension, admin, promo…). Évite les erreurs de saisie. */
  const OEIL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
  function ajouterOeil(champ) {
    if (!champ || champ.dataset.oeilAjoute || champ.readOnly) return;
    champ.dataset.oeilAjoute = '1';
    const wrap = document.createElement('span');
    wrap.className = 'oeil-wrap';
    champ.parentNode.insertBefore(wrap, champ);
    wrap.appendChild(champ);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'oeil-btn';
    const maj = () => {
      const visible = champ.type === 'text';
      btn.innerHTML = OEIL_SVG + '<span>' + (visible ? 'Masquer' : 'Voir') + '</span>';
      btn.setAttribute('aria-pressed', visible ? 'true' : 'false');
      btn.setAttribute('aria-label', visible ? 'Masquer le code' : 'Voir le code');
      btn.title = visible ? 'Masquer le code' : 'Voir le code';
    };
    btn.addEventListener('click', () => {
      champ.type = champ.type === 'password' ? 'text' : 'password';
      maj();
      champ.focus({ preventScroll: true });
    });
    wrap.appendChild(btn);
    maj();
  }
  function balayerOeils(racine) {
    (racine || document).querySelectorAll(
      'input[type="password"],input[data-plus-promo-champ],input[data-a25-promo-nom],input[data-a25-srv-promo-code]'
    ).forEach(ajouterOeil);
  }
  if (typeof document !== 'undefined' && document.body) {
    balayerOeils(document);
    new MutationObserver((mutations) => {
      for (const m of mutations) for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches && n.matches('input[type="password"]')) ajouterOeil(n);
        else if (n.querySelector) balayerOeils(n);
      }
    }).observe(document.body, { childList: true, subtree: true });
  }

  window.SearcheePlus = { VERSION, appliquerVisibilitePlus, appliquerVisibiliteAdmin, exigerAdmin, ouvrirPlus, ouvrirPanneauCleExtension, estExtension, extensionDebloquee, estPlus, exiger, etat, verifierCle, decoderCle, appliquerClePersonnelle, cleExtensionActuelle, cleActive, monCode, cleMaj, accesApplication, majIcone, surMobile, genererCleExtension, registreCles, bannirCle: (cible, raison) => adminActif() ? bannirCle(cible, raison) : false, appliquerBanServeur: bannirCle, debannirCle, restreindreCle, bansLire, empreinteCle, identiteCle, appareilId, TEXTE_REGLEMENT, REGLEMENT_VERSION, reglementAccepte, ouvrirReglement, ouvrirPanneauBanni, genererClePersonnalisable: (options) => adminActif() ? genererCleExtension(null, options || {}) : '', modifierTexteCle: (cle, texte) => adminActif() ? modifierTexteCle(cle, texte) : '', texteClePropre, PRIX, PRIX_FAMILLE, PRIX_PASSAGE_PLUS_FAMILLE, PRIX_RETOUR_PLUS, prixPassage, promosLire, promoCreer, promoModifier, promoSupprimer, promoVerifier, appliquerCodePromo, promoActive, prixAvecPromo, prixAffiche, promoCodePour, essaiFamille3, evenementGratuitActif, journalSecurite, antiAbus, verifierCodeAdmin, adminActif, retirerCleLocale, deconnecterAdmin, marquerAdminLibre, noterConnexionAdmin, estCleAdmin, ESSAI_JOURS, nettoyerAnciensEtats, acheterMagasin, acheterAbonnement, acheterStripe, verifierAbonnementStripe, vientDuMagasin, vientDuGalaxy, surIPhone, paywallRequis, applicationDebloquee, applicationPayee, ouvrirPaywallApplication, payerApplication, verifierPaiementApplication, verifierAccesApplication, restaurerApplication, PRIX_APP, PRODUITS_MAGASIN };
})();
