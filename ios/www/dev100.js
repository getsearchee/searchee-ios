/* Searchee 4.1.1 — promotions avancées (25), événements spéciaux et
   100 outils dev utiles. Réglages dans le panneau admin seulement ;
   les promos/événements activés s'appliquent ensuite à l'utilisateur
   de cet appareil. Honnête : sans serveur, une promo ou un événement
   réglé ici ne part pas tout seul chez tous les utilisateurs, et le
   parrainage entre deux téléphones ne peut pas être validé en direct ;
   à la publication, serveur/magasin pour pousser et valider. */
(() => {
  'use strict';
  const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const adminDebloque = () => window.SearcheePlus?.adminActif?.() === true && sessionStorage.getItem('searchee-admin-debloque') === '1'; // 4.8.9 strict
  const JOUR = 86400000;

  /* Dates des événements connus (calculées, modifiables en admin). */
  function paques(annee) {
    const a = annee % 19, b = Math.floor(annee / 100), c = annee % 100;
    const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mois = Math.floor((h + l - 7 * m + 114) / 31);
    const jour = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(annee, mois - 1, jour).getTime();
  }
  function blackFriday(annee) {
    const d = new Date(annee, 10, 30);
    while (d.getDay() !== 5) d.setDate(d.getDate() - 1);
    return d.getTime();
  }
  function evenementsConnus(annee = new Date().getFullYear()) {
    return [
      { nom: 'Pâques', debut: paques(annee) - JOUR, fin: paques(annee) + JOUR },
      { nom: 'Noël', debut: new Date(annee, 11, 24).getTime(), fin: new Date(annee, 11, 26, 23, 59).getTime() },
      { nom: 'Nouvel An', debut: new Date(annee, 11, 31).getTime(), fin: new Date(annee + 1, 0, 1, 23, 59).getTime() },
      { nom: 'Rentrée', debut: new Date(annee, 8, 1).getTime(), fin: new Date(annee, 8, 7, 23, 59).getTime() },
      { nom: 'Black Friday', debut: blackFriday(annee), fin: blackFriday(annee) + 3 * JOUR },
      { nom: 'Anniversaire Searchee', debut: new Date(annee, 11, 28).getTime(), fin: new Date(annee, 11, 28, 23, 59).getTime() },
    ];
  }
  function evenementActif(maintenant = Date.now()) {
    return (lire('searchee-evenements', []) || [])
      .find((e) => e.actif && maintenant >= e.debut && maintenant <= e.fin) || null;
  }
  const configPromo = () => lire('searchee-promo-config', {});
  function statsPromo(patch) {
    const s = { vues: 0, clics: 0, ...lire('searchee-promo-stats', {}) };
    for (const k of Object.keys(patch)) s[k] = (s[k] || 0) + patch[k];
    ecrire('searchee-promo-stats', s);
    return s;
  }
  const api = { paques, blackFriday, evenementsConnus, evenementActif };
  if (typeof window !== 'undefined') window.SearcheeDev100 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;

  /* ---------- Côté utilisateur : promos et événements activés ---------- */
  function publicCible(publicVoulu) {
    if (!publicVoulu || publicVoulu === 'tous') return true;
    const e = window.SearcheePlus?.etat?.() || {};
    const statut = e.statut === 'famille' || e.aboStatut === 'famille' ? 'famille'
      : window.SearcheePlus?.estPlus?.() ? 'plus' : 'gratuit';
    return publicVoulu === statut;
  }
  function banniere(id, texte, boutonTexte, action) {
    if (sessionStorage.getItem('searchee-banniere-fermee-' + id)) return;
    if (document.querySelector('.promo-banniere')) return;
    const b = document.createElement('div');
    b.className = 'promo-banniere'; b.setAttribute('role', 'status');
    b.innerHTML = `<span>${esc(texte)}</span>
      ${boutonTexte ? `<button type="button" data-promo-banniere-action>${esc(boutonTexte)}</button>` : ''}
      <button type="button" data-promo-banniere-fermer aria-label="Fermer">✕</button>`;
    b.querySelector('[data-promo-banniere-fermer]').addEventListener('click', () => {
      sessionStorage.setItem('searchee-banniere-fermee-' + id, '1'); b.remove(); });
    b.querySelector('[data-promo-banniere-action]')?.addEventListener('click', () => {
      statsPromo({ clics: 1 }); action?.(); b.remove(); });
    document.body.appendChild(b);
    statsPromo({ vues: 1 });
  }
  function offrirPromo(nom, pourcentage, texte) {
    const code = window.SearcheePlus?.promoCodePour?.(
      { nom, type: 'pourcentage', valeur: pourcentage, cible: 'les-deux', dureeMois: 1 });
    banniere(nom, texte, 'J’en profite', () => {
      if (code) window.SearcheePlus.appliquerCodePromo(code);
      window.SearcheePlus?.ouvrirPlus?.();
    });
  }
  function moteurPromos() {
    const cfg = configPromo();
    const maintenant = Date.now();
    const premiere = lire('searchee-premiere-ouverture', null);
    const derniere = lire('searchee-derniere-ouverture', null);
    if (derniere) ecrire('searchee-derniere-ouverture-avant', derniere);
    if (!premiere) ecrire('searchee-premiere-ouverture', maintenant);
    ecrire('searchee-derniere-ouverture', maintenant);
    // Événement spécial en cours (gratuit ou réduction).
    const ev = evenementActif(maintenant);
    if (ev) {
      if (ev.type === 'reduction') {
        offrirPromo('EVENEMENT', Number(ev.valeur) || 50,
          ev.texte || `${ev.nom} : -${ev.valeur} % sur Plus et Plus Famille !`);
        return;
      }
      banniere('evenement-' + ev.id,
        ev.texte || `${ev.nom} : ${ev.type === 'gratuit-famille' ? 'Plus Famille' : 'Plus'} offert pendant l’événement !`,
        'Voir', () => window.SearcheePlus?.ouvrirPlus?.());
      return;
    }
    // Bannière / annonce admin ciblée, avec dates.
    const ban = cfg.banniere;
    if (ban?.actif && ban.texte && publicCible(ban.public)
        && (!ban.debut || maintenant >= ban.debut) && (!ban.fin || maintenant <= ban.fin)) {
      banniere('admin', ban.texte, 'Voir', () => window.SearcheePlus?.ouvrirPlus?.());
      return;
    }
    if (cfg.annonce?.actif && cfg.annonce.texte && publicCible(cfg.annonce.public)) {
      banniere('annonce', cfg.annonce.texte, '', null); return;
    }
    // Retour après 30 jours sans ouvrir.
    if (cfg.retour30?.actif && derniere && maintenant - derniere > 30 * JOUR) {
      offrirPromo('RETOUR', cfg.retour30.pourcentage || 50,
        'Nous sommes heureux de vous revoir ! Promotion de retour : -' + (cfg.retour30.pourcentage || 50) + ' % sur Plus.');
      return;
    }
    // Première ouverture.
    if (cfg.premiere?.actif && !premiere) {
      offrirPromo('BIENVENUE', cfg.premiere.pourcentage || 50,
        'Bienvenue sur Searchee ! Promotion de première ouverture : -'
        + (cfg.premiere.pourcentage || 50) + ' % sur Plus.');
      return;
    }
    // Week-end.
    if (cfg.weekend?.actif && [0, 6].includes(new Date().getDay())) {
      offrirPromo('WEEKEND', cfg.weekend.pourcentage || 30,
        'Promotion week-end : -' + (cfg.weekend.pourcentage || 30) + ' % sur Plus et Plus Famille.');
      return;
    }
    // Prix spécial pays / langue.
    const langueNav = (navigator.language || '').toLowerCase();
    if (cfg.pays?.actif && cfg.pays.code
        && langueNav.endsWith('-' + String(cfg.pays.code).toLowerCase())) {
      offrirPromo('PAYS', cfg.pays.pourcentage || 20,
        'Prix spécial pour votre pays : -' + (cfg.pays.pourcentage || 20) + ' %.');
      return;
    }
    if (cfg.langue?.actif && cfg.langue.code
        && langueNav.startsWith(String(cfg.langue.code).toLowerCase())) {
      offrirPromo('LANGUE', cfg.langue.pourcentage || 20,
        'Prix spécial : -' + (cfg.langue.pourcentage || 20) + ' %.');
      return;
    }
    // Essai Plus Famille 3 jours proposé.
    if (cfg.essaiFamille3?.actif && !window.SearcheePlus?.estPlus?.()
        && !lire('searchee-essai-famille3-fait', false)) {
      banniere('essai-famille3', 'Essayez Plus Famille gratuitement pendant 3 jours.',
        'Essayer', () => {
          ecrire('searchee-essai-famille3-fait', true);
          window.SearcheePlus?.essaiFamille3?.();
          window.SearcheePlus?.ouvrirPlus?.();
        });
      return;
    }
    // Rappel : promo active qui expire bientôt.
    const promo = window.SearcheePlus?.promoActive?.();
    if (promo?.fin && promo.fin - maintenant < 3 * JOUR && promo.fin > maintenant) {
      banniere('promo-expire', `Votre code promo ${promo.nom} expire bientôt : utilisez-le avant le `
        + new Date(promo.fin).toLocaleDateString('fr-FR') + '.',
        'Voir', () => window.SearcheePlus?.ouvrirPlus?.());
      return;
    }
    // Badge membre fondateur.
    if (cfg.fondateur?.actif && premiere
        && (!cfg.fondateur.avant || premiere <= cfg.fondateur.avant)
        && !lire('searchee-badge-fondateur', false)) {
      ecrire('searchee-badge-fondateur', true);
      banniere('fondateur', 'Membre fondateur Searchee : merci de votre fidélité depuis le début !', '', null);
    }
    // Avantages promo actifs (thème/logo exclusifs, alertes, photo, poussée).
    const avantages = lire('searchee-promo-avantages', {});
    let change = false;
    const poser = (k, v) => { if (avantages[k] !== v) { avantages[k] = v; change = true; } };
    poser('alertePrioritaire', !!cfg.alertePrioritaire?.actif);
    poser('pousseeOfferte', !!cfg.pousseeOfferte?.actif);
    poser('photoWeekend', !!cfg.photoWeekend?.actif);
    if (change) ecrire('searchee-promo-avantages', avantages);
    if (cfg.themeExclusif?.actif && cfg.themeExclusif.theme) {
      const x = lire('searchee-extras', {});
      if (!x.fond) { x.fond = cfg.themeExclusif.theme; ecrire('searchee-extras', x); }
    }
    if (cfg.logoExclusif?.actif && cfg.logoExclusif.logo) {
      const x = lire('searchee-extras', {});
      if (!x.logoRemix) { x.logoRemix = Number(cfg.logoExclusif.logo); ecrire('searchee-extras', x); }
    }
    // Lien d'invitation parrainage reçu (?parrain=CODE).
    const parrain = new URLSearchParams(location.search).get('parrain');
    if (parrain && cfg.parrainage?.actif !== false
        && !sessionStorage.getItem('searchee-parrain-vu')) {
      sessionStorage.setItem('searchee-parrain-vu', '1');
      banniere('parrainage', 'Invitation reçue : 1 mois offert pour vous, et 1 mois pour la personne qui vous invite.',
        'Activer mon mois offert', () => {
          window.SearcheePlus?.appliquerCodePromo?.(parrain);
          window.SearcheePlus?.ouvrirPlus?.();
        });
    }
  }

  function badgeEvenementAccueil(ev) {
    if (document.querySelector('.evenement-accueil')) return;
    const detail = ev.type === 'reduction' ? `-${ev.valeur} % sur Plus et Plus Famille`
      : ev.type === 'gratuit-famille' ? 'Plus Famille offert' : 'Plus offert';
    const badge = document.createElement('div');
    badge.className = 'evenement-accueil';
    badge.textContent = `${ev.nom} · ${detail} · jusqu’au `
      + new Date(ev.fin).toLocaleDateString('fr-FR');
    const cible = document.querySelector('h1, .titre-accueil, main, body');
    if (cible && cible !== document.body) cible.insertAdjacentElement('afterend', badge);
    else document.body.prepend(badge);
  }

  /* ---------- Panneau admin : promos 25, événements, 100 outils ---------- */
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
  const telecharger = (nom, texte) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
    a.download = nom; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const interrupteur = (id, nom) => `<label class="ligne-interrupteur"><span>${esc(nom)}</span>
    <input type="checkbox" data-promo-cfg="${id}"></label>`;

  function htmlAdmin() {
    return `<div class="admin25" data-dev100>
    <p class="aide"><strong>Promotions avancées (25), événements, 100 outils utiles</strong> — chaque promo, parrainage et événement s’active ou se désactive ici. Réglé sur cet appareil ; la diffusion à tous les utilisateurs demandera le serveur ou le magasin à la publication.</p>

    <details class="admin-section"><summary>Promotions automatiques et avantages</summary>
      ${interrupteur('weekend', 'Promotion automatique week-end')}
      <label class="champ-reglage"><span>Week-end : réduction (%)</span><input type="number" min="1" max="100" value="30" data-promo-weekend-pct></label>
      ${interrupteur('premiere', 'Promotion première ouverture')}
      <label class="champ-reglage"><span>Première ouverture : réduction (%)</span><input type="number" min="1" max="100" value="50" data-promo-premiere-pct></label>
      ${interrupteur('retour30', 'Promotion retour après 30 jours sans ouvrir')}
      <label class="champ-reglage"><span>Retour 30 jours : réduction (%)</span><input type="number" min="1" max="100" value="50" data-promo-retour-pct></label>
      ${interrupteur('pays', 'Prix spécial par pays')}
      <div class="duo-reglages">
        <label class="champ-reglage"><span>Pays (ex. BE)</span><input type="text" data-promo-pays-code></label>
        <label class="champ-reglage"><span>Réduction pays (%)</span><input type="number" min="1" max="100" value="20" data-promo-pays-pct></label>
        <label class="champ-reglage"><span>Langue (ex. es)</span><input type="text" data-promo-langue-code></label>
        <label class="champ-reglage"><span>Réduction langue (%)</span><input type="number" min="1" max="100" value="20" data-promo-langue-pct></label>
      </div>
      ${interrupteur('langue', 'Prix spécial par langue')}
      ${interrupteur('essaiFamille3', 'Essai Plus Famille 3 jours proposé')}
      ${interrupteur('fondateur', 'Badge membre fondateur')}
      ${interrupteur('themeExclusif', 'Thème exclusif promotion')}
      <label class="champ-reglage"><span>Thème exclusif (identifiant)</span><input type="text" placeholder="ex. or" data-promo-theme></label>
      ${interrupteur('logoExclusif', 'Logo exclusif promotion')}
      <label class="champ-reglage"><span>Logo exclusif (1 à 100)</span><input type="number" min="1" max="100" data-promo-logo></label>
      ${interrupteur('alertePrioritaire', 'Alerte prix prioritaire promotion')}
      ${interrupteur('pousseeOfferte', 'Recherche poussée offerte 1 fois')}
      ${interrupteur('photoWeekend', 'Photo offerte illimitée le week-end')}
      <div class="duo-reglages">
        <button type="button" class="btn-secondaire" data-promo-cfg-sauver>Enregistrer les promotions automatiques</button>
        <button type="button" class="btn-secondaire" data-promo-historique>Historique des promotions utilisées</button>
        <button type="button" class="btn-secondaire" data-promo-stats>Statistiques promo (vues, clics)</button>
      </div>
    </details>

    <details class="admin-section"><summary>Carte cadeau Plus / Plus Famille</summary>
      <div class="duo-reglages">
        <label class="champ-reglage"><span>Pour</span><select data-cadeau-cible>
          <option value="plus">Plus</option><option value="famille">Plus Famille</option></select></label>
        <label class="champ-reglage"><span>Mois offerts</span><input type="number" min="1" value="1" data-cadeau-mois></label>
        <label class="champ-reglage"><span>Note : pour qui</span><input type="text" data-cadeau-note></label>
      </div>
      <button type="button" class="btn-secondaire" data-cadeau-creer>Créer la carte cadeau</button>
      <div data-cadeau-zone></div>
    </details>

    <details class="admin-section"><summary>Parrainage : 1 mois offert aux deux</summary>
      ${interrupteur('parrainage', 'Parrainage activé')}
      <p class="aide">Le filleul active 1 mois offert avec votre lien ou QR. À noter : sans serveur, Searchee ne peut pas vérifier en direct qu’un filleul s’est abonné sur un autre téléphone ; confirmez les filleuls ici, la récompense est attribuée après 5. À la publication, validation par serveur/magasin.</p>
      <div class="duo-reglages">
        <button type="button" class="btn-secondaire" data-parrain-lien>Lien d’invitation avec code intégré</button>
        <button type="button" class="btn-secondaire" data-parrain-qr>QR d’invitation</button>
        <button type="button" class="btn-secondaire" data-parrain-etat>Invitations envoyées / filleuls confirmés</button>
        <button type="button" class="btn-secondaire" data-parrain-confirmer>Confirmer un filleul (+1)</button>
      </div>
      <div data-parrain-zone></div>
    </details>

    <details class="admin-section"><summary>Bannière et annonce dans l’application</summary>
      ${interrupteur('banniere', 'Bannière promo activée')}
      <label class="champ-reglage"><span>Texte de la bannière</span><input type="text" data-banniere-texte></label>
      <div class="duo-reglages">
        <label class="champ-reglage"><span>Début</span><input type="datetime-local" data-banniere-debut></label>
        <label class="champ-reglage"><span>Fin</span><input type="datetime-local" data-banniere-fin></label>
        <label class="champ-reglage"><span>Public ciblé</span><select data-banniere-public>
          <option value="tous">Tout le monde</option><option value="gratuit">Gratuit</option>
          <option value="plus">Plus</option><option value="famille">Plus Famille</option></select></label>
      </div>
      ${interrupteur('annonce', 'Message d’annonce activé')}
      <label class="champ-reglage"><span>Message d’annonce</span><input type="text" data-annonce-texte></label>
      <label class="champ-reglage"><span>Public de l’annonce</span><select data-annonce-public>
        <option value="tous">Tout le monde</option><option value="gratuit">Gratuit</option>
        <option value="plus">Plus</option><option value="famille">Plus Famille</option></select></label>
      <button type="button" class="btn-secondaire" data-banniere-sauver>Enregistrer bannière et annonce</button>
    </details>

    <details class="admin-section"><summary>Événements spéciaux : période, nom, gratuité ou réduction</summary>
      <p class="aide">Choisissez la période, le nom affiché sur l’écran d’accueil, la gratuité ou la réduction, puis activez ou désactivez. Tout gratuit un week-end, Pâques, Noël, Nouvel An, rentrée, Black Friday, anniversaire Searchee…</p>
      <div class="duo-reglages">
        ${evenementsConnus().map((e, i) =>
          `<button type="button" class="btn-secondaire" data-evenement-connu="${i}">${esc(e.nom)}</button>`).join('')}
      </div>
      <div class="duo-reglages">
        <label class="champ-reglage"><span>Nom de l’événement (affiché à l’accueil)</span><input type="text" data-evenement-nom></label>
        <label class="champ-reglage"><span>Début</span><input type="datetime-local" data-evenement-debut></label>
        <label class="champ-reglage"><span>Fin</span><input type="datetime-local" data-evenement-fin></label>
        <label class="champ-reglage"><span>Offre</span><select data-evenement-type>
          <option value="gratuit-plus">Plus gratuit pendant l’événement</option>
          <option value="gratuit-famille">Plus Famille gratuit pendant l’événement</option>
          <option value="reduction">Réduction (%)</option></select></label>
        <label class="champ-reglage"><span>Réduction (%) si réduction</span><input type="number" min="1" max="100" value="50" data-evenement-valeur></label>
        <label class="champ-reglage"><span>Texte bannière (vide = automatique)</span><input type="text" data-evenement-texte></label>
      </div>
      ${interrupteur('evenementActif', 'Événement activé')}
      <div class="duo-reglages">
        <button type="button" class="btn-secondaire" data-evenement-creer>Créer / enregistrer l’événement</button>
        <button type="button" class="btn-secondaire" data-evenement-liste>Voir les événements</button>
      </div>
      <div data-evenement-zone></div>
    </details>

    <details class="admin-section"><summary>100 outils utiles : clés, abonnement, anti-abus</summary>
      <div class="duo-reglages">
        <button type="button" class="btn-secondaire" data-u100="abo">Abonnement actuel, fin, prix prochain mois</button>
        <button type="button" class="btn-secondaire" data-u100="annuler-changement">Annuler un changement prévu</button>
        <button type="button" class="btn-secondaire" data-u100="essai-restant">Essai en cours : jours restants</button>
        <button type="button" class="btn-secondaire" data-u100="expirer-essai">Faire expirer l’essai</button>
        <button type="button" class="btn-secondaire" data-u100="reglement-etat">Règlement accepté ? Date</button>
        <button type="button" class="btn-secondaire" data-u100="journal">Journal de sécurité</button>
        <button type="button" class="btn-secondaire" data-u100="journal-export">Exporter le journal</button>
        <button type="button" class="btn-secondaire" data-u100="journal-effacer">Effacer le journal</button>
        <button type="button" class="btn-secondaire" data-u100="tentatives">Tentatives de clé invalide / spam bloqué</button>
        <button type="button" class="btn-secondaire" data-u100="blocages">Historique des blocages</button>
        <button type="button" class="btn-secondaire" data-u100="debloquer-appareil">Débloquer cet appareil</button>
        <button type="button" class="btn-secondaire" data-u100="verifier-cle">Vérifier une clé sans l’activer</button>
        <button type="button" class="btn-secondaire" data-u100="tester-reglement">Tester le règlement première ouverture</button>
        <button type="button" class="btn-secondaire" data-u100="relire-reglement">Relire le règlement</button>
        <button type="button" class="btn-secondaire" data-u100="forcer-reglement">Forcer la réacceptation du règlement</button>
      </div>
      <label class="champ-reglage"><span>Clé à vérifier (sans l’activer)</span>
        <input type="password" autocomplete="off" data-u100-cle-verif></label>
      <div class="duo-reglages">
        <label class="champ-reglage"><span>Anti-abus : heures entre activations</span><input type="number" min="0" value="48" data-antiabus-cooldown></label>
        <label class="champ-reglage"><span>Seuil d’alerte tentatives</span><input type="number" min="1" value="5" data-antiabus-seuil></label>
        <label class="champ-reglage"><span>Message affiché en cas de blocage</span><input type="text" data-antiabus-message></label>
        <label class="champ-reglage"><span>Lien de contact en cas de blocage</span><input type="url" data-antiabus-contact></label>
      </div>
      <button type="button" class="btn-secondaire" data-antiabus-sauver>Enregistrer les règles anti-abus</button>
      <p class="aide">Clés : voir toutes, détail, usages, dernière utilisation, appareils, bannir/débannir, restreindre, limite 48 h, alerte 2 téléphones, blocage automatique, lot et QR sont dans « Registre des clés » et « Clés en lot » ci-dessus. Expirer/prolonger/changer Plus ↔ Plus Famille/note/recherche d’une clé : boutons ci-dessous, sur la clé choisie dans le registre.</p>
      <div class="duo-reglages">
        <button type="button" class="btn-secondaire" data-u100="cle-expirer">Expirer la clé choisie maintenant</button>
        <button type="button" class="btn-secondaire" data-u100="cle-prolonger">Prolonger la clé choisie de 30 jours</button>
        <button type="button" class="btn-secondaire" data-u100="cle-changer">Changer Plus ↔ Plus Famille (clé choisie)</button>
        <button type="button" class="btn-secondaire" data-u100="cle-note">Note sur la clé choisie (à qui donnée)</button>
        <button type="button" class="btn-secondaire" data-u100="cle-rechercher">Rechercher une clé (prénom)</button>
        <button type="button" class="btn-secondaire" data-u100="alerte-2tel">Alerte 2 téléphones sans Plus Famille</button>
      </div>
      <label class="champ-reglage"><span>Note / prénom recherché</span><input type="text" data-u100-note></label>
    </details>

    <details class="admin-section"><summary>100 outils utiles : classement, photo, messagerie, données</summary>
      <div class="duo-reglages">
        <button type="button" class="btn-secondaire" data-u100="doublons">Doublons détectés (annonces affichées)</button>
        <button type="button" class="btn-secondaire" data-u100="sans-photo">Annonces sans photo</button>
        <button type="button" class="btn-secondaire" data-u100="prix-suspect">Annonces prix suspect</button>
        <button type="button" class="btn-secondaire" data-u100="corrections-export">Exporter les corrections</button>
        <button type="button" class="btn-secondaire" data-u100="corrections-import">Importer les corrections</button>
        <button type="button" class="btn-secondaire" data-u100="photo-tester">Tester une photo</button>
        <button type="button" class="btn-secondaire" data-u100="photo-resultat">Résultat photo, confiance, alternatives, échec</button>
        <button type="button" class="btn-secondaire" data-u100="alerte-prix">Tester une alerte prix</button>
        <button type="button" class="btn-secondaire" data-u100="notif-jour">Tester la notification du jour</button>
        <button type="button" class="btn-secondaire" data-u100="heures-calmes">Heures calmes de test (maintenant)</button>
        <button type="button" class="btn-secondaire" data-u100="reponses">Réponses préparées : voir tout</button>
        <button type="button" class="btn-secondaire" data-u100="comptes">Comptes plateformes utilisés / dernier</button>
        <button type="button" class="btn-secondaire" data-u100="messagerie-effacer">Effacer la messagerie préparée</button>
        <button type="button" class="btn-secondaire" data-u100="reponses-export">Exporter les réponses préparées</button>
        <button type="button" class="btn-secondaire" data-u100="reponses-import">Importer les réponses préparées</button>
        <button type="button" class="btn-secondaire" data-u100="importer-tout">Importer tout (fichier exporté)</button>
        <button type="button" class="btn-secondaire" data-u100="nettoyage">Nettoyage proposé</button>
        <button type="button" class="btn-secondaire" data-u100="versions">Version app et extension comparées</button>
        <button type="button" class="btn-secondaire" data-u100="publication">Liste avant publication</button>
        <button type="button" class="btn-secondaire" data-u100="mode-itzzz">Mode ItZzz : tous les raccourcis</button>
      </div>
      <label class="champ-reglage"><span>Importer (coller le JSON)</span>
        <textarea rows="3" data-u100-import></textarea></label>
      <input type="file" accept="image/*" data-u100-photo-fichier hidden>
    </details>
    </div>`;
  }

  function brancherAdmin(zone) {
    const q = (s) => zone.querySelector(s);
    const cfg = configPromo();
    zone.querySelectorAll('[data-promo-cfg]').forEach((c) => {
      const id = c.dataset.promoCfg;
      c.checked = !!(cfg[id]?.actif);
    });
    const sauverCfg = (patch) => ecrire('searchee-promo-config',
      { ...configPromo(), ...patch });
    const actif = (id) => !!q(`[data-promo-cfg="${id}"]`)?.checked;
    q('[data-promo-cfg-sauver]')?.addEventListener('click', () => {
      sauverCfg({
        weekend: { actif: actif('weekend'), pourcentage: Number(q('[data-promo-weekend-pct]').value) || 30 },
        premiere: { actif: actif('premiere'), pourcentage: Number(q('[data-promo-premiere-pct]').value) || 50 },
        retour30: { actif: actif('retour30'), pourcentage: Number(q('[data-promo-retour-pct]').value) || 50 },
        pays: { actif: actif('pays'), code: q('[data-promo-pays-code]').value.trim(), pourcentage: Number(q('[data-promo-pays-pct]').value) || 20 },
        langue: { actif: actif('langue'), code: q('[data-promo-langue-code]').value.trim(), pourcentage: Number(q('[data-promo-langue-pct]').value) || 20 },
        essaiFamille3: { actif: actif('essaiFamille3') },
        fondateur: { actif: actif('fondateur') },
        themeExclusif: { actif: actif('themeExclusif'), theme: q('[data-promo-theme]').value.trim() },
        logoExclusif: { actif: actif('logoExclusif'), logo: Number(q('[data-promo-logo]').value) || null },
        alertePrioritaire: { actif: actif('alertePrioritaire') },
        pousseeOfferte: { actif: actif('pousseeOfferte') },
        photoWeekend: { actif: actif('photoWeekend') },
        parrainage: { actif: actif('parrainage') },
      });
      overlay('Promotions automatiques', '<p>Enregistrées. Elles s’appliqueront aux ouvertures suivantes sur cet appareil.</p>');
    });
    q('[data-promo-historique]')?.addEventListener('click', () => {
      const h = lire('searchee-promo-historique', []);
      overlay('Historique des promotions', h.length
        ? '<ul>' + h.slice().reverse().map((x) =>
          `<li>${esc(x.date.slice(0, 10))} · ${esc(x.nom)} · ${esc(x.etape)}${x.montant ? ' · ' + esc(x.montant) : ''}</li>`).join('') + '</ul>'
        : '<p>Aucune promotion utilisée pour l’instant.</p>');
    });
    q('[data-promo-stats]')?.addEventListener('click', () => {
      const s = lire('searchee-promo-stats', { vues: 0, clics: 0 });
      overlay('Statistiques promo', `<p>Vues : <strong>${s.vues || 0}</strong> · clics : <strong>${s.clics || 0}</strong> (sur cet appareil). Les achats se comptent dans le magasin et, une fois relié, sur le serveur.</p>`);
    });
    q('[data-cadeau-creer]')?.addEventListener('click', () => {
      const cible = q('[data-cadeau-cible]').value;
      const mois = Math.max(1, Number(q('[data-cadeau-mois]').value) || 1);
      const promo = window.SearcheePlus?.promoCreer?.({
        nom: 'CADEAU', type: 'mois-offert', valeur: 0, cible, dureeMois: mois,
        maxUtilisations: 1, note: 'Carte cadeau ' + (q('[data-cadeau-note]').value.trim() || '') });
      q('[data-cadeau-zone]').innerHTML = promo
        ? `<div class="carte-cadeau"><strong>Carte cadeau Searchee ${cible === 'famille' ? 'Plus Famille' : 'Plus'}</strong>
           <p>${mois} mois offert(s). Saisissez ce code dans Searchee Plus, rubrique Code promo :</p>
           <textarea rows="3" readonly>${esc(promo.code)}</textarea></div>` : '<p>Indisponible ici.</p>';
    });
    /* Parrainage */
    const parrainage = () => lire('searchee-parrainage', { envoyees: 0, confirmes: 0, recompense: false });
    const codeParrain = () => window.SearcheePlus?.promoCodePour?.(
      { nom: 'PARRAINAGE', type: 'mois-offert', valeur: 0, cible: 'les-deux',
        dureeMois: 1, maxUtilisations: 1 });
    const lienParrain = () => location.origin + location.pathname
      + '?parrain=' + encodeURIComponent(codeParrain() || '');
    q('[data-parrain-lien]')?.addEventListener('click', async () => {
      const p = parrainage(); p.envoyees++; ecrire('searchee-parrainage', p);
      const lien = lienParrain();
      try { await navigator.clipboard.writeText(lien); } catch {}
      q('[data-parrain-zone]').innerHTML =
        `<p>Lien d’invitation copié (1 mois offert au filleul, 1 mois pour vous après confirmation) :</p>
         <textarea rows="3" readonly>${esc(lien)}</textarea>`;
    });
    q('[data-parrain-qr]')?.addEventListener('click', () => {
      const p = parrainage(); p.envoyees++; ecrire('searchee-parrainage', p);
      q('[data-parrain-zone]').innerHTML =
        `<p>QR d’invitation (généré par un service en ligne, comme les autres QR) :</p>
         <img class="dev50-qr" alt="QR d’invitation" src="https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(lienParrain())}">`;
    });
    q('[data-parrain-etat]')?.addEventListener('click', () => {
      const p = parrainage();
      overlay('Parrainage', `<p>Invitations envoyées : <strong>${p.envoyees}</strong><br>
        Filleuls confirmés : <strong>${p.confirmes}</strong> / 5 pour la récompense<br>
        Récompense après 5 : ${p.recompense ? 'déjà donnée' : 'pas encore'}.</p>`);
    });
    q('[data-parrain-confirmer]')?.addEventListener('click', () => {
      const p = parrainage(); p.confirmes++;
      let texte = `Filleul confirmé : ${p.confirmes}/5.`;
      if (p.confirmes >= 5 && !p.recompense) {
        p.recompense = true;
        const promo = window.SearcheePlus?.promoCreer?.({ nom: 'PARRAIN-5',
          type: 'mois-offert', valeur: 0, cible: 'les-deux', dureeMois: 1,
          maxUtilisations: 1, note: 'Récompense parrainage 5 filleuls' });
        texte += ' Récompense débloquée : 1 mois offert, code dans la liste des promotions'
          + (promo ? ' (' + promo.nom + ').' : '.');
      }
      ecrire('searchee-parrainage', p);
      overlay('Parrainage', '<p>' + esc(texte) + '</p>');
    });
    /* Bannière / annonce */
    q('[data-banniere-sauver]')?.addEventListener('click', () => {
      const debut = q('[data-banniere-debut]').value;
      const fin = q('[data-banniere-fin]').value;
      sauverCfg({
        banniere: { actif: actif('banniere'), texte: q('[data-banniere-texte]').value.trim(),
          debut: debut ? new Date(debut).getTime() : null,
          fin: fin ? new Date(fin).getTime() : null,
          public: q('[data-banniere-public]').value },
        annonce: { actif: actif('annonce'), texte: q('[data-annonce-texte]').value.trim(),
          public: q('[data-annonce-public]').value },
      });
      overlay('Bannière et annonce', '<p>Enregistrées, avec dates et public ciblé.</p>');
    });
    /* Événements */
    const versChampDate = (t) => new Date(t - new Date().getTimezoneOffset() * 60000)
      .toISOString().slice(0, 16);
    zone.querySelectorAll('[data-evenement-connu]').forEach((b) =>
      b.addEventListener('click', () => {
        const e = evenementsConnus()[Number(b.dataset.evenementConnu)];
        q('[data-evenement-nom]').value = e.nom;
        q('[data-evenement-debut]').value = versChampDate(e.debut);
        q('[data-evenement-fin]').value = versChampDate(e.fin);
      }));
    const rendreEvenements = () => {
      const liste = lire('searchee-evenements', []);
      q('[data-evenement-zone]').innerHTML = liste.length
        ? '<ul class="admin25-liste">' + liste.map((e, i) => `<li>
          <strong>${esc(e.nom)}</strong> · ${new Date(e.debut).toLocaleDateString('fr-FR')}
          → ${new Date(e.fin).toLocaleDateString('fr-FR')}
          · ${e.type === 'reduction' ? '-' + e.valeur + ' %'
            : e.type === 'gratuit-famille' ? 'Plus Famille gratuit' : 'Plus gratuit'}
          · ${e.actif ? 'activé' : 'désactivé'}
          <br><button type="button" class="btn-secondaire" data-evenement-bascule="${i}">${e.actif ? 'Désactiver' : 'Activer'}</button>
          <button type="button" class="btn-secondaire" data-evenement-suppr="${i}">Supprimer</button></li>`).join('') + '</ul>'
        : '<p class="aide">Aucun événement pour l’instant.</p>';
      q('[data-evenement-zone]').querySelectorAll('[data-evenement-bascule]').forEach((b) =>
        b.addEventListener('click', () => {
          const l = lire('searchee-evenements', []);
          l[Number(b.dataset.evenementBascule)].actif = !l[Number(b.dataset.evenementBascule)].actif;
          ecrire('searchee-evenements', l); rendreEvenements(); }));
      q('[data-evenement-zone]').querySelectorAll('[data-evenement-suppr]').forEach((b) =>
        b.addEventListener('click', () => {
          const l = lire('searchee-evenements', []);
          l.splice(Number(b.dataset.evenementSuppr), 1);
          ecrire('searchee-evenements', l); rendreEvenements(); }));
    };
    q('[data-evenement-creer]')?.addEventListener('click', () => {
      const debut = q('[data-evenement-debut]').value;
      const fin = q('[data-evenement-fin]').value;
      if (!q('[data-evenement-nom]').value.trim() || !debut || !fin) {
        overlay('Événement', '<p>Nom, début et fin sont obligatoires.</p>'); return;
      }
      const liste = lire('searchee-evenements', []);
      liste.push({ id: 'ev-' + Math.random().toString(36).slice(2, 9),
        nom: q('[data-evenement-nom]').value.trim(),
        debut: new Date(debut).getTime(), fin: new Date(fin).getTime(),
        type: q('[data-evenement-type]').value,
        valeur: Number(q('[data-evenement-valeur]').value) || 50,
        texte: q('[data-evenement-texte]').value.trim(),
        actif: actif('evenementActif') });
      ecrire('searchee-evenements', liste);
      rendreEvenements();
      overlay('Événement', '<p>Événement enregistré. Pendant sa période, son nom et l’offre s’affichent sur l’écran d’accueil.</p>');
    });
    q('[data-evenement-liste]')?.addEventListener('click', rendreEvenements);
    /* Anti-abus */
    q('[data-antiabus-sauver]')?.addEventListener('click', () => {
      ecrire('searchee-admin-antiabus', {
        cooldownH: Number(q('[data-antiabus-cooldown]').value ?? 48),
        seuilTentatives: Number(q('[data-antiabus-seuil]').value) || 5,
        messageBlocage: q('[data-antiabus-message]').value.trim(),
        lienContact: q('[data-antiabus-contact]').value.trim() });
      overlay('Règles anti-abus', '<p>Enregistrées : limite entre activations, seuil d’alerte, message et lien de contact en cas de blocage.</p>');
    });
    /* 100 outils : actions */
    const cleChoisieRegistre = () => {
      const cles = window.SearcheePlus?.registreCles?.() || [];
      const note = q('[data-u100-note]').value.trim().toLowerCase();
      return cles.find((c) => note && String(c.prenom || '').toLowerCase().includes(note))
        || cles[cles.length - 1] || null;
    };
    const actions = {
      'abo': () => { const e = window.SearcheePlus?.etat?.() || {};
        overlay('Abonnement actuel', `<p>Statut : <strong>${esc(e.statut || 'gratuit')}</strong>
          ${e.fin ? '<br>Date de fin / renouvellement : ' + new Date(e.fin).toLocaleDateString('fr-FR') : ''}
          ${e.prixActuel ? '<br>Prix ce mois-ci : ' + esc(e.prixActuel) : ''}
          ${e.prixSuivant ? '<br>Prix du prochain mois : ' + esc(e.prixSuivant) + '/mois' : ''}</p>`); },
      'annuler-changement': () => { const e = window.SearcheePlus?.etat?.() || {};
        e.passage = null;
        e.prixSuivant = e.statut === 'famille' ? window.SearcheePlus.PRIX_FAMILLE : window.SearcheePlus.PRIX;
        ecrire('searchee-plus', e);
        overlay('Changement annulé', '<p>Le changement prévu est annulé : prochain mois au prix normal.</p>'); },
      'essai-restant': () => { const e = window.SearcheePlus?.etat?.() || {};
        overlay('Essai gratuit', '<p>' + (e.statut === 'essai' && e.fin
          ? 'Il reste ' + Math.max(0, Math.ceil((e.fin - Date.now()) / JOUR)) + ' jour(s) d’essai.'
          : 'Aucun essai en cours.') + '</p>'); },
      'expirer-essai': () => { const e = window.SearcheePlus?.etat?.() || {};
        if (e.statut === 'essai') { e.fin = Date.now() - 1000; ecrire('searchee-plus', e); }
        overlay('Essai', '<p>Essai expiré (si un essai était en cours).</p>'); },
      'reglement-etat': () => { const r = lire('searchee-reglement', null);
        overlay('Règlement', '<p>' + (r
          ? 'Accepté le ' + new Date(r.date).toLocaleString('fr-FR') + ' (version ' + r.version + ').'
          : 'Pas encore accepté : il sera demandé à la première ouverture.') + '</p>'); },
      'journal': () => { const j = lire('searchee-journal-securite', []);
        overlay('Journal de sécurité', j.length
          ? '<ul>' + j.slice().reverse().map((x) =>
            `<li>${esc(x.date.slice(0, 19).replace('T', ' '))} · ${esc(x.type)} · ${esc(x.detail)}</li>`).join('') + '</ul>'
          : '<p>Journal vide.</p>'); },
      'journal-export': () => telecharger('searchee-journal-securite.json',
        JSON.stringify(lire('searchee-journal-securite', []), null, 2)),
      'journal-effacer': () => { localStorage.removeItem('searchee-journal-securite');
        overlay('Journal', '<p>Journal de sécurité effacé.</p>'); },
      'tentatives': () => { const j = lire('searchee-journal-securite', []);
        const invalides = j.filter((x) => x.type === 'cle-invalide').length;
        const spam = j.filter((x) => x.type.includes('cooldown')).length;
        const seuil = window.SearcheePlus?.antiAbus?.().seuilTentatives || 5;
        overlay('Tentatives', `<p>Clés invalides : <strong>${invalides}</strong> (seuil d’alerte : ${seuil})<br>
          Spam bloqué par la limite 48 h : <strong>${spam}</strong></p>`); },
      'blocages': () => { const bans = window.SearcheePlus?.bansLire?.() || [];
        overlay('Historique des blocages', bans.length
          ? '<ul>' + bans.map((b) => `<li>${new Date(b.date).toLocaleString('fr-FR')} · ${esc(b.raison || 'Bannie')}</li>`).join('') + '</ul>'
          : '<p>Aucun blocage enregistré.</p>'); },
      'debloquer-appareil': () => { const e = window.SearcheePlus?.etat?.() || {};
        if (e.statut === 'banni') ecrire('searchee-plus', { statut: 'gratuit' });
        overlay('Appareil', '<p>Cet appareil est débloqué (la clé bannie le reste dans le registre).</p>'); },
      'verifier-cle': () => { const cle = q('[data-u100-cle-verif]').value;
        const charge = window.SearcheePlus?.decoderCle?.(cle);
        q('[data-u100-cle-verif]').value = '';
        overlay('Vérification sans activation', '<p>' + (charge
          ? `Clé valide : ${esc(charge.abo.statut)}${charge.abo.fin
            ? ', fin ' + new Date(charge.abo.fin).toLocaleDateString('fr-FR') : ', sans fin'}. Non activée.`
          : 'Clé invalide ou illisible. Non activée.') + '</p>'); },
      'tester-reglement': () => { localStorage.removeItem('searchee-reglement');
        overlay('Test règlement', '<p>Acceptation effacée : rechargez la page, le règlement s’affichera comme à la première ouverture.</p>'); },
      'relire-reglement': () => overlay('Règlement Searchee',
        '<ol>' + (window.SearcheePlus?.TEXTE_REGLEMENT || []).map((r) =>
          `<li>${esc(r)}</li>`).join('') + '</ol>'),
      'forcer-reglement': () => { const requis = Math.max(
          window.SearcheePlus?.REGLEMENT_VERSION || 1,
          Number(lire('searchee-reglement-requis', 0)) || 0) + 1;
        ecrire('searchee-reglement-requis', requis);
        overlay('Règlement', '<p>Réacceptation forcée à la prochaine ouverture (version ' + requis + ').</p>'); },
      'cle-expirer': () => { const c = cleChoisieRegistre();
        if (c) window.SearcheePlus.restreindreCle(c.identite, { finForcee: Date.now() - 1000 });
        overlay('Clé expirée', '<p>' + (c ? 'Clé expirée maintenant sur cet appareil.' : 'Aucune clé connue.') + '</p>'); },
      'cle-prolonger': () => { const c = cleChoisieRegistre();
        if (c) window.SearcheePlus.restreindreCle(c.identite,
          { finForcee: Math.max(Date.now(), c.fin || 0) + 30 * JOUR });
        overlay('Clé prolongée', '<p>' + (c ? 'Clé prolongée de 30 jours sur cet appareil.' : 'Aucune clé connue.') + '</p>'); },
      'cle-changer': () => { const c = cleChoisieRegistre();
        if (c) window.SearcheePlus.restreindreCle(c.identite,
          { statutForce: c.statut === 'famille' ? 'plus' : 'famille' });
        overlay('Clé changée', '<p>' + (c
          ? 'Statut forcé : ' + (c.statut === 'famille' ? 'Plus' : 'Plus Famille') + ' à la prochaine activation ici.'
          : 'Aucune clé connue.') + '</p>'); },
      'cle-note': () => { const c = cleChoisieRegistre();
        if (c) window.SearcheePlus.restreindreCle(c.identite,
          { note: q('[data-u100-note]').value.trim() });
        overlay('Note de clé', '<p>' + (c ? 'Note enregistrée sur la clé.' : 'Aucune clé connue.') + '</p>'); },
      'cle-rechercher': () => { const c = cleChoisieRegistre();
        overlay('Recherche de clé', '<p>' + (c
          ? `${esc(c.statut)} · ${esc(c.prenom || 'sans prénom')} · activations ${c.nbUtilisations} · téléphones ${c.nbTelephones}${c.bannie ? ' · BANNIE' : ''}`
          : 'Aucune clé trouvée.') + '</p>'); },
      'alerte-2tel': () => { const cles = window.SearcheePlus?.registreCles?.() || [];
        const suspectes = cles.filter((c) => c.nbTelephones > 1 && c.statut !== 'famille');
        overlay('Alerte 2 téléphones', suspectes.length
          ? '<ul>' + suspectes.map((c) => `<li>${esc(c.prenom || c.statut)} : ${c.nbTelephones} téléphones sans Plus Famille</li>`).join('') + '</ul>'
          : '<p>Aucune clé utilisée sur plusieurs téléphones sans Plus Famille dans ce registre local.</p>'); },
      'doublons': () => { const a = window.SearcheeAnnoncesVisibles?.() || [];
        const vus = {}, doublons = [];
        for (const x of a) { const k = String(x.titre || '').toLowerCase();
          if (vus[k]) doublons.push(x.titre); vus[k] = 1; }
        overlay('Doublons détectés', doublons.length
          ? '<ul>' + doublons.map((d) => `<li>${esc(d)}</li>`).join('') + '</ul>'
          : '<p>Aucun doublon parmi les annonces affichées.</p>'); },
      'sans-photo': () => { const a = (window.SearcheeAnnoncesVisibles?.() || [])
          .filter((x) => !x.photo);
        overlay('Sans photo', '<p>' + a.length + ' annonce(s) affichée(s) sans photo.</p>'); },
      'prix-suspect': () => { const a = window.SearcheeAnnoncesVisibles?.() || [];
        const prix = a.map((x) => Number(x.prix)).filter((p) => p > 0).sort((x, y) => x - y);
        const median = prix[Math.floor(prix.length / 2)] || 0;
        const suspects = a.filter((x) => median && Number(x.prix) < median * 0.35);
        overlay('Prix suspect', suspects.length
          ? '<ul>' + suspects.map((x) => `<li>${esc(x.prix)} € · ${esc(x.titre)}</li>`).join('') + '</ul>'
          : '<p>Aucun prix suspect parmi les annonces affichées.</p>'); },
      'corrections-export': () => telecharger('searchee-corrections.json',
        JSON.stringify(lire('searchee-corrections', []), null, 2)),
      'corrections-import': () => { try {
          const v = JSON.parse(q('[data-u100-import]').value);
          if (!Array.isArray(v)) throw new Error('format');
          ecrire('searchee-corrections', v);
          overlay('Corrections', '<p>' + v.length + ' correction(s) importée(s).</p>');
        } catch { overlay('Corrections', '<p>JSON illisible.</p>'); } },
      'photo-tester': () => q('[data-u100-photo-fichier]').click(),
      'photo-resultat': () => { const r = lire('searchee-photo-resultat', null);
        overlay('Résultat photo', '<p>' + (r ? esc(JSON.stringify(r).slice(0, 600))
          : 'Aucun résultat photo enregistré : lancez une recherche par photo, puis revenez ici. Confiance, alternatives et raison d’échec y seront lisibles.') + '</p>'); },
      'alerte-prix': () => { try { new Notification('Searchee — alerte prix de test',
          { body: 'Ceci est un test d’alerte prix.' }); } catch {}
        overlay('Alerte prix', '<p>Notification de test envoyée si le navigateur l’autorise.</p>'); },
      'notif-jour': () => { try { new Notification('Searchee — annonces du jour',
          { body: 'Notification de test des annonces du jour.' }); } catch {}
        overlay('Notification du jour', '<p>Notification de test envoyée si le navigateur l’autorise.</p>'); },
      'heures-calmes': () => { const r = lire('searchee-reglages', {});
        const h = new Date().getHours();
        r.heuresCalmesDebut = h; r.heuresCalmesFin = (h + 1) % 24;
        ecrire('searchee-reglages', r);
        overlay('Heures calmes de test', '<p>Heures calmes réglées sur l’heure en cours, pour tester.</p>'); },
      'reponses': () => { const m = lire('searchee-messagerie', {});
        overlay('Réponses préparées', (m.reponses || []).length
          ? '<ol>' + m.reponses.map((r) => `<li>${esc(r)}</li>`).join('') + '</ol>'
            + '<p>La plus utilisée : suivi local non compté, première réponse affichée en premier.</p>'
          : '<p>Aucune réponse préparée enregistrée.</p>'); },
      'comptes': () => { const m = lire('searchee-messagerie', {});
        overlay('Comptes plateformes', `<p>Comptes utilisés : ${esc(JSON.stringify(m.comptes || m.accounts || 'aucun enregistré'))}<br>
          Dernier compte : ${esc(m.dernierCompte || m.lastAccount || 'inconnu')}</p>`); },
      'messagerie-effacer': () => { localStorage.removeItem('searchee-messagerie');
        overlay('Messagerie', '<p>Messagerie préparée effacée sur cet appareil.</p>'); },
      'reponses-export': () => telecharger('searchee-reponses.json',
        JSON.stringify(lire('searchee-messagerie', {}), null, 2)),
      'reponses-import': () => { try {
          ecrire('searchee-messagerie', JSON.parse(q('[data-u100-import]').value));
          overlay('Réponses', '<p>Réponses préparées importées.</p>');
        } catch { overlay('Réponses', '<p>JSON illisible.</p>'); } },
      'importer-tout': () => { try {
          const v = JSON.parse(q('[data-u100-import]').value);
          const donnees = v.donnees || v;
          let n = 0;
          for (const [k, val] of Object.entries(donnees))
            if (k.startsWith('searchee')) { localStorage.setItem(k, String(val)); n++; }
          overlay('Importer tout', '<p>' + n + ' donnée(s) importée(s). Rechargez la page.</p>');
        } catch { overlay('Importer tout', '<p>JSON illisible.</p>'); } },
      'nettoyage': () => { const tailles = Object.entries(localStorage)
          .map(([k, v]) => [k, new Blob([String(v)]).size])
          .sort((a, b) => b[1] - a[1]).slice(0, 8);
        overlay('Nettoyage proposé',
          '<p>Données locales les plus volumineuses. Rien n’est effacé sans votre action dans les outils de nettoyage :</p><ul>'
          + tailles.map(([k, s]) => `<li>${esc(k)} : ${Math.round(s / 1024)} Ko</li>`).join('') + '</ul>'); },
      'versions': () => { const ext = (typeof chrome !== 'undefined'
          && chrome.runtime?.getManifest?.().version) || 'extension non détectée ici';
        overlay('Versions', `<p>Extension : <strong>${esc(ext)}</strong><br>
          Application / page : <strong>${esc(window.SearcheePlus?.VERSION || '')}</strong><br>
          Même version partout : ${ext === window.SearcheePlus?.VERSION ? 'oui' : 'à vérifier après installation'}.</p>`); },
      'publication': () => overlay('Liste avant publication',
        `<ul><li>Tester sur votre Samsung S25 et votre navigateur Chrome</li>
         <li>Paiement du magasin branché (Plus, Plus Famille, passages, promos)</li>
         <li>Serveur pour clés, bans, parrainage et événements poussés à tous</li>
         <li>Règlement relu et accepté</li>
         <li>Icônes, captures et description du magasin</li>
         <li>Version identique app et extension</li></ul>`),
      'mode-itzzz': () => overlay('Mode ItZzz — raccourcis',
        `<ul><li><strong>Ctrl+Maj+A</strong> : panneau admin</li>
         <li>Modifier visuel, registre des clés, promotions, événements : panneau admin</li>
         <li>Bouton secret « S · ItZzz » : outils dev supplémentaires</li>
         <li>Tout réparer : retire tous les effets de test</li></ul>`),
    };
    zone.querySelectorAll('[data-u100]').forEach((b) =>
      b.addEventListener('click', () => {
        try { actions[b.dataset.u100]?.(); }
        catch (err) { overlay('Outil', '<p>Erreur : ' + esc(err.message) + '</p>'); }
      }));
    q('[data-u100-photo-fichier]')?.addEventListener('change', (e) => {
      const f = e.target.files[0]; if (!f) return;
      const img = new Image();
      img.onload = () => overlay('Photo de test',
        `<p>Photo lisible : ${img.naturalWidth}×${img.naturalHeight} px, ${Math.round(f.size / 1024)} Ko. Lancez la recherche par photo pour l’identification complète.</p>`);
      img.onerror = () => overlay('Photo de test', '<p>Photo illisible : raison d’échec, format non reconnu.</p>');
      img.src = URL.createObjectURL(f);
    });
  }

  /* ---------- Tout gérer : textes, prix, défauts, limites, fonctions ---------- */
  function htmlToutGerer() {
    return `<details class="admin-section" data-tout-gerer><summary>Tout gérer : textes, prix, défauts, limites, fonctions</summary>
      <p class="aide">Tout ce qui peut se modifier depuis l’admin, au même endroit. Appliqué sur cet appareil ; pousser ces réglages à tous les utilisateurs demandera le serveur/magasin à la publication.</p>
      <div class="duo-reglages">
        <label class="champ-reglage"><span>Adresse du serveur gratuit (Cloudflare, vide = adresse par défaut)</span><input type="url" data-tg-serveur placeholder="Adresse https du serveur, vide = adresse par défaut"></label>
        <label class="champ-reglage"><span>Titre de l’accueil</span><input type="text" data-tg-titre placeholder="Qu’est-ce qu’on cherche aujourd’hui ?"></label>
        <label class="champ-reglage"><span>Prix Plus (€/mois)</span><input type="text" data-tg-prix-plus placeholder="0,99 €"></label>
        <label class="champ-reglage"><span>Prix Plus Famille (€/mois)</span><input type="text" data-tg-prix-famille placeholder="4,99 €"></label>
        <label class="champ-reglage"><span>Passage Plus → Plus Famille (€)</span><input type="text" data-tg-prix-passage placeholder="3,99 €"></label>
        <label class="champ-reglage"><span>Retour Plus Famille → Plus (€)</span><input type="text" data-tg-prix-retour placeholder="0,01 €"></label>
        <label class="champ-reglage"><span>Thème par défaut (identifiant)</span><input type="text" data-tg-theme placeholder="ex. terracotta"></label>
        <label class="champ-reglage"><span>Logo par défaut (1 à 100, vide = S orange)</span><input type="number" min="1" max="100" data-tg-logo></label>
        <label class="champ-reglage"><span>Langue par défaut (ex. fr)</span><input type="text" data-tg-langue></label>
        <label class="champ-reglage"><span>Re-vérification du stock (secondes)</span><input type="number" min="10" value="30" data-tg-stock></label>
        <label class="champ-reglage"><span>Surveillance annonces du jour (minutes)</span><input type="number" min="1" value="3" data-tg-surveillance></label>
      </div>
      <label class="champ-reglage"><span>Règlement (une règle par ligne, vide = règlement d’origine)</span>
        <textarea rows="6" data-tg-reglement></textarea></label>
      <p class="aide"><strong>Fonctions activées / désactivées</strong></p>
      ${[['recherchePoussee', 'Recherche poussée'], ['verifProfonde', 'Vérification profonde'],
        ['verifStock', 'Re-vérification du stock'], ['photo', 'Recherche par photo'],
        ['annoncesDuJour', 'Annonces du jour'], ['messagerie', 'Messagerie'],
        ['analyser', 'Analyser'], ['remplir', 'Remplir mon annonce'],
        ['comparaison', 'Comparaison'], ['parrainage', 'Parrainage'],
        ['promos', 'Codes promo'], ['evenements', 'Événements spéciaux']]
        .map(([id, nom]) => `<label class="ligne-interrupteur"><span>${nom}</span>
          <input type="checkbox" data-tg-flag="${id}" checked></label>`).join('')}
      <div class="duo-reglages">
        <button type="button" class="btn-secondaire" data-tg-sauver>Enregistrer tout</button>
        <button type="button" class="btn-secondaire" data-tg-reset>Remettre les réglages d’origine</button>
      </div>
    </details>`;
  }
  function brancherToutGerer(zone) {
    const q = (s) => zone.querySelector(s);
    const flags = lire('searchee-admin-flags', {});
    zone.querySelectorAll('[data-tg-flag]').forEach((c) => {
      c.checked = flags[c.dataset.tgFlag] !== false;
    });
    const champServeur = q('[data-tg-serveur]');
    if (champServeur && !champServeur.value)
      champServeur.value = window.SearcheeServeur?.base?.()
        || lire('searchee-serveur-url', '') || '';
    q('[data-tg-sauver]')?.addEventListener('click', () => {
      const adresseBrute = q('[data-tg-serveur]').value.trim();
      const adresseServeur = window.SearcheeServeur?.validerAdresseServeur
        ? window.SearcheeServeur.validerAdresseServeur(adresseBrute)
        : adresseBrute;
      if (adresseBrute && !adresseServeur) {
        overlay('Adresse du serveur', '<p>Adresse invalide : saisissez une adresse https complète du serveur déployé (workers.dev ou domaine), sans chemin ni paramètres — ou laissez le champ vide pour revenir à l’adresse par défaut. Rien n’a été enregistré.</p>');
        return;
      }
      const textes = lire('searchee-textes-admin', {});
      if (q('[data-tg-titre]').value.trim()) textes.titreAccueil = q('[data-tg-titre]').value.trim();
      const regl = q('[data-tg-reglement]').value.split('\n').map((s) => s.trim()).filter(Boolean);
      if (regl.length) textes.reglement = regl;
      ecrire('searchee-textes-admin', textes);
      const prix = {};
      if (q('[data-tg-prix-plus]').value.trim()) prix.plus = q('[data-tg-prix-plus]').value.trim();
      if (q('[data-tg-prix-famille]').value.trim()) prix.famille = q('[data-tg-prix-famille]').value.trim();
      if (q('[data-tg-prix-passage]').value.trim()) prix.passage = q('[data-tg-prix-passage]').value.trim();
      if (q('[data-tg-prix-retour]').value.trim()) prix.retour = q('[data-tg-prix-retour]').value.trim();
      ecrire('searchee-prix-admin', prix);
      const x = lire('searchee-extras', {});
      if (q('[data-tg-theme]').value.trim()) x.fond = q('[data-tg-theme]').value.trim();
      if (q('[data-tg-logo]').value) x.logoRemix = Number(q('[data-tg-logo]').value);
      ecrire('searchee-extras', x);
      if (q('[data-tg-langue]').value.trim()) {
        const r = lire('searchee-reglages', {});
        r.langue = q('[data-tg-langue]').value.trim();
        ecrire('searchee-reglages', r);
      }
      ecrire('searchee-serveur-url', adresseServeur);
      ecrire('searchee-limites-admin', {
        stockSecondes: Number(q('[data-tg-stock]').value) || 30,
        surveillanceMinutes: Number(q('[data-tg-surveillance]').value) || 3 });
      const nouveauxFlags = { ...flags };
      zone.querySelectorAll('[data-tg-flag]').forEach((c) => {
        nouveauxFlags[c.dataset.tgFlag] = c.checked;
      });
      ecrire('searchee-admin-flags', nouveauxFlags);
      overlay('Tout gérer', '<p>Enregistré. Rechargez la page pour voir textes, prix, thème, logo et fonctions partout.</p>');
    });
    q('[data-tg-reset]')?.addEventListener('click', () => {
      for (const k of ['searchee-textes-admin', 'searchee-prix-admin',
        'searchee-limites-admin', 'searchee-admin-flags', 'searchee-serveur-url'])
        localStorage.removeItem(k);
      overlay('Tout gérer', '<p>Réglages d’origine restaurés. Rechargez la page.</p>');
    });
  }
  function appliquerTextesEtFonctions() {
    const textes = lire('searchee-textes-admin', {});
    if (textes.titreAccueil) {
      const h1 = document.querySelector('h1');
      if (h1 && !h1.dataset.titreAdmin) {
        h1.dataset.titreAdmin = '1';
        h1.textContent = textes.titreAccueil;
      }
    }
    const flags = lire('searchee-admin-flags', {});
    const cacher = (selecteurs, actif) => {
      if (actif !== false) return;
      document.querySelectorAll(selecteurs).forEach((el) => { el.hidden = true; });
    };
    cacher('[data-onglet="jour"],a[href*="annonces-du-jour"]', flags.annoncesDuJour);
    cacher('[data-onglet="messagerie"],a[href*="messagerie"]', flags.messagerie);
    cacher('[data-onglet="analyser"],a[href*="analyser"]', flags.analyser);
    cacher('[data-onglet="remplir"],a[href*="remplir"]', flags.remplir);
    cacher('[data-comparer],[data-x-comparer],.btn-comparer', flags.comparaison);
    cacher('[data-parrainage],.section-parrainage', flags.parrainage);
  }


  /* ---------- Abonnés, emails promo, 10 outils super utiles ---------- */
  function modeleEmailPromo(abonne, code) {
    const prenom = abonne?.prenom ? ' ' + String(abonne.prenom).split(/\s+/)[0] : '';
    return {
      sujet: 'Searchee vous manque ? Un mois offert pour revenir',
      texte: `Bonjour${prenom},\n\nCela fait un moment que nous ne vous avons pas vu sur Searchee. `
        + `Pour vous faire revenir, voici un code promo : ${code}\n`
        + `Saisissez-le dans Searchee Plus, rubrique Code promo : le prix est recalculé avant validation.\n\n`
        + `À très vite,\nSearchee\n\n`
        + `Vous recevez cet e-mail parce que vous avez accepté les promotions Searchee. `
        + `Désinscription : ouvrez Searchee Plus, rubrique Votre e-mail, puis « Me désinscrire des e-mails promotionnels ».`,
      html: `<div style="font-family:Georgia,serif;background:#100c09;color:#f5efe8;padding:32px;border-radius:18px;max-width:560px;margin:auto">
        <div style="font-size:44px;color:#e85d2a;font-weight:800">S</div>
        <h1 style="font-size:26px">Searchee vous manque${esc(prenom)} ?</h1>
        <p style="font-family:Arial,sans-serif;line-height:1.6">Cela fait un moment que nous ne vous avons pas vu.
        Pour vous faire revenir, voici votre code promo :</p>
        <p style="font-family:monospace;background:#1d1712;border:1px solid #e85d2a;border-radius:12px;padding:14px;word-break:break-all">${esc(code)}</p>
        <p style="font-family:Arial,sans-serif;line-height:1.6">Saisissez-le dans Searchee Plus, rubrique Code promo :
        le prix est recalculé avant de valider.</p>
        <p style="font-family:Arial,sans-serif;font-size:12px;opacity:.75">Vous recevez cet e-mail parce que vous avez accepté
        les promotions Searchee. Désinscription : Searchee Plus, rubrique Votre e-mail,
        « Me désinscrire des e-mails promotionnels ».</p></div>`,
    };
  }
  function abonnesListe() {
    const liste = [];
    const local = lire('searchee-abonne', null);
    if (local?.email) liste.push({ ...local, source: 'cet appareil' });
    for (const c of window.SearcheePlus?.registreCles?.() || []) {
      if (!liste.some((a) => a.prenom && a.prenom === c.prenom))
        liste.push({ prenom: c.prenom || '', email: c.email || '',
          consentement: !!c.consentementEmail,
          statut: c.statut, fin: c.fin,
          derniereVue: c.derniereUtilisation || null, source: 'registre des clés' });
    }
    return liste;
  }
  function htmlAbonnes() {
    return `<details class="admin-section" data-abonnes><summary>Abonnés, e-mails promotionnels, tableau de bord</summary>
      <p class="aide">E-mail demandé dès la configuration (confirmation obligatoire), relances uniquement avec accord explicite. Relance manuelle par vous, abonné par abonné, uniquement. Pas d’e-mail automatique pour le moment, aucun spam. Sans serveur ni service d’e-mail, « Ouvrir ma messagerie » envoie depuis votre propre messagerie ; avec le serveur, la relance est placée en file d’envoi.</p>
      <label class="champ-reglage"><span>Après combien de jours sans ouvrir</span>
        <input type="number" min="1" value="30" data-email-auto-jours></label>
      <label class="champ-reglage"><span>Filtrer les abonnés</span><select data-abonnes-filtre>
        <option value="tous">Tous les abonnés (actifs et inactifs)</option>
        <option value="actifs">Actifs seulement</option>
        <option value="inactifs">Inactifs seulement</option>
        <option value="plus">Plus</option>
        <option value="famille">Plus Famille</option>
        <option value="expire-bientot">Expire bientôt (7 jours)</option>
        <option value="accord-email">Avec accord email promo</option>
        <option value="sans-email">Sans email</option></select></label>
      <div class="duo-reglages">
        <button type="button" class="btn-secondaire" data-abonnes-liste>Voir les abonnés</button>
        <button type="button" class="btn-secondaire" data-abonnes-inactifs>Qui recevra la relance ? Promotion de retour en une action</button>
        <button type="button" class="btn-secondaire" data-argent>Tableau de bord argent</button>
        <button type="button" class="btn-secondaire" data-plateforme-cassee>Alerte plateforme cassée : pause propre</button>
        <button type="button" class="btn-secondaire" data-cle-perdue>Clé perdue / volée : retrouver, bannir, régénérer</button>
        <button type="button" class="btn-secondaire" data-admin-sauvegarde>Sauvegarde complète de votre administration (export)</button>
        <button type="button" class="btn-secondaire" data-admin-restaurer>Importer la sauvegarde admin</button>
      </div>
      <label class="champ-reglage"><span>Importer la sauvegarde admin (coller le JSON)</span>
        <textarea rows="3" data-admin-import></textarea></label>
      <div data-abonnes-zone></div>
    </details>`;
  }
  function brancherAbonnes(zone) {
    const q = (s) => zone.querySelector(s);
    const cfg = configPromo();
    const c = q('[data-promo-cfg="emailAuto"]');
    if (c) c.checked = cfg.emailAuto?.actif === true; // pas d'automatique pour l'instant
    if (cfg.emailAuto?.jours) q('[data-email-auto-jours]').value = cfg.emailAuto.jours;
    c?.addEventListener('change', () => ecrire('searchee-promo-config',
      { ...configPromo(), emailAuto: { actif: c.checked,
        jours: Number(q('[data-email-auto-jours]').value) || 30 } }));
    q('[data-email-auto-jours]')?.addEventListener('change', () => ecrire(
      'searchee-promo-config', { ...configPromo(),
        emailAuto: { actif: c?.checked !== false,
          jours: Number(q('[data-email-auto-jours]').value) || 30 } }));
    const preparerEmail = (abonne) => {
      const code = window.SearcheePlus?.promoCodePour?.({ nom: 'RETOUR-EMAIL',
        type: 'mois-offert', valeur: 0, cible: 'les-deux', dureeMois: 1,
        maxUtilisations: 1 }) || '';
      const modele = modeleEmailPromo(abonne, code);
      const o = overlay('Relance manuelle — envoyer un e-mail',
        `<p><strong>À :</strong> ${esc(abonne.email || 'email inconnu')}</p>
         <label class="champ-reglage"><span>Sujet</span>
           <input type="text" data-email-sujet value="${esc(modele.sujet)}"></label>
         <label class="champ-reglage"><span>Message (modifiable avant envoi)</span>
           <textarea rows="9" data-email-corps>${esc(modele.texte)}</textarea></label>
         <div class="email-apercu">${modele.html}</div>
         <p class="aide" data-email-statut role="status">Relance manuelle :
         « Envoyer maintenant » la place en file sur votre serveur (code admin
         demandé, jamais conservé) ; « Ouvrir ma messagerie » l’envoie depuis votre
         propre messagerie. Pas d’envoi automatique pour l’instant.</p>
         <label class="champ-reglage"><span>Code admin (re-saisie, jamais conservé)</span>
         <input type="password" autocomplete="off" data-email-code placeholder="Code admin"></label>
         <button type="button" class="btn-principal" data-email-serveur>Envoyer maintenant (serveur)</button>
         <button type="button" class="btn-secondaire" data-email-mailto>Ouvrir ma messagerie et envoyer</button>
         <button type="button" class="btn-secondaire" data-email-copier>Copier le texte de l’e-mail</button>`);
      const sujetCorps = () => ({
        sujet: o.querySelector('[data-email-sujet]').value.trim(),
        corps: o.querySelector('[data-email-corps]').value.trim() });
      o.querySelector('[data-email-serveur]').addEventListener('click', async () => {
        const statut = o.querySelector('[data-email-statut]');
        const { sujet, corps } = sujetCorps();
        if (!sujet || !corps) { statut.textContent = 'Sujet et message requis.'; return; }
        if (!window.SearcheeServeur?.base?.()) {
          statut.textContent = 'Aucun serveur configuré : utilisez « Ouvrir ma messagerie et envoyer », l’envoi partira de votre messagerie.';
          return;
        }
        const code = o.querySelector('[data-email-code]')?.value || '';
        if (!code) { statut.textContent = 'Saisissez à nouveau votre code admin (champ masqué ci-dessus).'; return; }
        statut.textContent = 'Envoi de la relance manuelle…';
        const r = await window.SearcheeServeur.envoyerEmailManuel(
          abonne.email, sujet, corps, code);
        statut.textContent = r?.ok
          ? 'Relance manuelle envoyée en file pour ' + abonne.email + '. ' + (r.note || '')
          : (r?.message || 'Envoi serveur impossible : utilisez « Ouvrir ma messagerie et envoyer ».');
      });
      o.querySelector('[data-email-mailto]').addEventListener('click', () => {
        const { sujet, corps } = sujetCorps();
        const url = 'mailto:' + encodeURIComponent(abonne.email || '')
          + '?subject=' + encodeURIComponent(sujet)
          + '&body=' + encodeURIComponent(corps);
        if (window.SearcheeAndroid?.ouvrirNavigateur)
          window.SearcheeAndroid.ouvrirNavigateur(url);
        else location.href = url;
      });
      o.querySelector('[data-email-copier]').addEventListener('click', async () => {
        const sc = sujetCorps(); try { await navigator.clipboard.writeText(sc.sujet + '\n\n' + sc.corps); } catch {}
      });
    };
    const rendreAbonnes = (filtre) => {
      const liste = abonnesListe().filter(filtre || (() => true));
      q('[data-abonnes-zone]').innerHTML = liste.length
        ? '<ul class="admin25-liste">' + liste.map((a, i) => `<li>
          <strong>${esc(a.prenom || 'Sans prénom')}</strong> · ${esc(a.email || 'pas d’email')}
          · ${a.statut === 'famille' ? 'Plus Famille' : a.statut === 'plus' ? 'Plus' : esc(a.statut || 'gratuit')}
          ${a.fin ? '· fin ' + new Date(a.fin).toLocaleDateString('fr-FR') : ''}
          <br>État : <strong>${a.fin && a.fin < Date.now() ? 'expiré'
            : a.derniereVue && Date.now() - a.derniereVue > 30 * JOUR ? 'inactif' : 'actif'}</strong>
          · Dernière vue : ${a.derniereVue ? new Date(a.derniereVue).toLocaleDateString('fr-FR') : 'inconnue'}
          · accord promo : ${a.consentement ? 'oui' : 'non'} · ${esc(a.source)}
          ${a.email && a.consentement
            ? `<br><button type="button" class="btn-secondaire" data-abonne-mail="${i}">Envoyer un e-mail (relance manuelle)</button>` : ''}
          </li>`).join('') + '</ul>'
        : '<p class="aide">Aucun abonné avec adresse e-mail sur cet appareil pour le moment.</p>';
      q('[data-abonnes-zone]').querySelectorAll('[data-abonne-mail]').forEach((b) =>
        b.addEventListener('click', () => preparerEmail(liste[Number(b.dataset.abonneMail)])));
    };
    const statutAbonne = (a) => {
      const jours = Number(q('[data-email-auto-jours]')?.value) || 30;
      const inactif = a.derniereVue && Date.now() - a.derniereVue > jours * JOUR;
      const expire = a.fin && a.fin < Date.now();
      return { inactif, expire, actif: !inactif && !expire };
    };
    q('[data-abonnes-liste]')?.addEventListener('click', () => {
      const filtre = q('[data-abonnes-filtre]').value;
      rendreAbonnes((a) => {
        const s = statutAbonne(a);
        return filtre === 'tous' ? true
          : filtre === 'actifs' ? s.actif
          : filtre === 'inactifs' ? !s.actif
          : filtre === 'plus' ? a.statut === 'plus'
          : filtre === 'famille' ? a.statut === 'famille'
          : filtre === 'expire-bientot' ? !!(a.fin && a.fin - Date.now() < 7 * JOUR && a.fin > Date.now())
          : filtre === 'accord-email' ? !!(a.email && a.consentement)
          : filtre === 'sans-email' ? !a.email : true;
      });
    });
    q('[data-abonnes-inactifs]')?.addEventListener('click', () => {
      const jours = Number(q('[data-email-auto-jours]').value) || 30;
      rendreAbonnes((a) => (a.derniereVue && Date.now() - a.derniereVue > jours * JOUR)
        || (a.fin && a.fin - Date.now() < 7 * JOUR));
      overlay('Qui recevra la relance ?', '<p>Abonnés inactifs ou qui expirent bientôt, listés ci-dessous. « Envoyer un e-mail » prépare la promotion de retour en une action, uniquement pour les personnes qui ont accepté les e-mails promotionnels.</p>');
    });
    q('[data-argent]')?.addEventListener('click', () => {
      const cles = window.SearcheePlus?.registreCles?.() || [];
      const plus = cles.filter((x) => x.statut === 'plus' && !x.bannie).length;
      const famille = cles.filter((x) => x.statut === 'famille' && !x.bannie).length;
      const promos = lire('searchee-promo-historique', [])
        .filter((x) => x.etape === 'code-applique').length;
      const revenu = (plus * 0.99 + famille * 4.99).toFixed(2).replace('.', ',');
      const expireBientot = cles.filter((x) => x.fin && x.fin - Date.now() < 7 * JOUR && x.fin > Date.now());
      overlay('Tableau de bord argent',
        `<p>Abonnés Plus (clés connues ici) : <strong>${plus}</strong><br>
         Abonnés Plus Famille : <strong>${famille}</strong><br>
         Promotions utilisées : <strong>${promos}</strong><br>
         Revenu estimé du mois : <strong>${revenu} €</strong> (estimation locale, avant commission du magasin)<br>
         Expire bientôt : <strong>${expireBientot.length}</strong></p>`);
    });
    q('[data-plateforme-cassee]')?.addEventListener('click', () => {
      const sante = lire('searchee-admin-sante', {});
      const cassees = Object.entries(sante)
        .filter(([, v]) => /bloqu|erreur|échec/i.test(String(v.etat || '')) || (v.echecs || 0) >= 3);
      const off = lire('searchee-admin-plateformes-off', {});
      for (const [nom] of cassees) off[String(nom).toLowerCase()] = Date.now() + 3600000;
      ecrire('searchee-admin-plateformes-off', off);
      overlay('Plateformes cassées', cassees.length
        ? '<p>Mises en pause pour 1 h : ' + cassees.map(([n]) => esc(n)).join(', ') + '.</p>'
        : '<p>Aucune plateforme cassée détectée dans la santé locale.</p>');
    });
    q('[data-cle-perdue]')?.addEventListener('click', () => {
      const cles = window.SearcheePlus?.registreCles?.() || [];
      const c = cles[cles.length - 1];
      if (!c) { overlay('Clé perdue', '<p>Aucune clé connue ici.</p>'); return; }
      window.SearcheePlus.bannirCle({ empreinte: c.empreinte, identite: c.identite },
        'Clé perdue/volée bannie par l’admin.');
      const nouvelle = window.SearcheePlus.genererClePersonnalisable({
        statut: c.statut === 'admin' ? 'plus' : c.statut, dureeJours: 30,
        appareils: c.appareilsAutorises ?? 1, prenom: c.prenom || '',
        adminGeneree: true, cooldownH: 48 });
      overlay('Clé perdue / volée',
        `<p>Ancienne clé de ${esc(c.prenom || 'la personne')} bannie. Nouvelle clé propre à lui donner :</p>
         <textarea rows="3" readonly>${esc(nouvelle)}</textarea>`);
    });
    q('[data-admin-sauvegarde]')?.addEventListener('click', () => {
      const donnees = {};
      for (const [k, v] of Object.entries(localStorage))
        if (k.startsWith('searchee')) donnees[k] = v;
      telecharger('searchee-admin-sauvegarde.json', JSON.stringify(
        { exporte: new Date().toISOString(), donnees }, null, 2));
      overlay('Sauvegarde admin complète',
        '<p>Fichier téléchargé : clés, promotions, règles, corrections, événements. Conservez-le en lieu sûr, il contient l’historique des clés.</p>');
    });
    q('[data-admin-restaurer]')?.addEventListener('click', () => {
      try {
        const v = JSON.parse(q('[data-admin-import]').value);
        let n = 0;
        for (const [k, val] of Object.entries(v.donnees || v))
          if (k.startsWith('searchee')) { localStorage.setItem(k, String(val)); n++; }
        overlay('Sauvegarde admin', '<p>' + n + ' donnée(s) restaurée(s). Rechargez la page.</p>');
      } catch { overlay('Sauvegarde admin', '<p>JSON illisible.</p>'); }
    });
  }
  function injecter() {
    document.querySelectorAll('[data-dev-outils]').forEach((zone) => {
      if (zone.hidden || zone.querySelector('[data-dev100]')) return;
      const div = document.createElement('div');
      div.innerHTML = htmlAdmin();
      const section = div.firstElementChild;
      const tg = document.createElement('div');
      tg.innerHTML = htmlToutGerer();
      section.appendChild(tg.firstElementChild);
      zone.appendChild(section);
      brancherAdmin(section);
      brancherToutGerer(section);
      const ab = document.createElement('div');
      ab.innerHTML = htmlAbonnes();
      section.appendChild(ab.firstElementChild);
      brancherAbonnes(section);
    });
  }
  new MutationObserver(() => { if (!injecter._enCours) { injecter._enCours = true; requestAnimationFrame(() => { injecter._enCours = false; injecter(); }); } }).observe(document.documentElement,
    { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  const demarrer = () => {
    injecter();
    appliquerTextesEtFonctions();
    const ev = evenementActif();
    if (ev) badgeEvenementAccueil(ev);
    // Promos utilisateur seulement après acceptation du règlement.
    if (window.SearcheePlus?.reglementAccepte?.()) { moteurPromos(); /* aucun email automatique : relances manuelles seulement */ }
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();
})();
