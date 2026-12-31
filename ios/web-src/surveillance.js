'use strict';
/* 2.4.1 — surveillance des centres d'intérêt en arrière-plan (Android).
   4.4.6 — avec l'autorisation arrière-plan de l'utilisateur, les
   recherches continuent de se mettre à jour (prêtes à l'ouverture)
   même sans notifications, et la messagerie est relue toutes les
   5 minutes par le service. Notification seulement si demandée.
   Tourne dans une WebView invisible du service : contrôle,
   déduplication par URL, première charge = amorçage sans flood. */
(function () {
  const pont = window.SearcheeIOS;
  if (!pont || !window.SearcheeMoteur) return;
  let enCours = false;
  window.__verifierSurveillance = async function () {
    if (enCours) return;
    enCours = true;
    try {
      const config = JSON.parse(pont.lireSurveillance() || '{}');
      const arrierePlan = (() => {
        try { return !!pont.arrierePlanAutorise?.(); } catch { return false; }
      })();
      if ((!config.notif && !arrierePlan)
          || !(config.interets || []).length) return;
      const vues = new Set(config.vues || []);
      const nouvelles = [];
      for (const it of config.interets.slice(0, 8)) {
        let data;
        try {
          data = await window.SearcheeMoteur.rechercher(it.q,
            { sites: config.sites || [], sansCache: true, patient: true });
        } catch { continue; }
        for (const a of data.annonces || []) {
          if (!a.url || vues.has(a.url)) continue;
          vues.add(a.url);
          if (it.prixMax && (a.prix == null || a.prix > it.prixMax)) continue;
          if (a.hs || a.prixSuspectVerifie || a.statutAchat) continue;
          if (data.mefianceSous != null && a.prix != null
              && a.prix < data.mefianceSous) continue;
          nouvelles.push({ ...a, interet: it.q });
        }
      }
      const amorcage = !config.initialise;
      config.vues = [...vues].slice(-600);
      config.initialise = true;
      config.dernierControle = Date.now();
      pont.ecrireSurveillance(JSON.stringify(config));
      if (amorcage || !nouvelles.length || !config.notif) return;
      const a = nouvelles[0];
      const titre = nouvelles.length > 1
        ? nouvelles.length + ' nouvelles annonces Searchee'
        : 'Nouvelle annonce : ' + a.interet;
      const texte = a.titre + ' — '
        + (a.prix != null ? Math.round(a.prix) + ' €' : 'prix non précisé')
        + ' sur ' + a.plateforme;
      pont.notifierAnnonce(titre, texte, nouvelles.length > 1 ? '' : a.url);
    } catch { /* silencieux : prochain contrôle dans 3 minutes */ }
    finally { enCours = false; }
  };

  /* 4.4.6 : messagerie mise à jour en arrière-plan (service, toutes
     les 5 minutes) : conversations relues dans les sessions
     officielles, cache partagé prêt dès l'ouverture. Plus seulement,
     plateformes connectées seulement, jamais d'envoi ici. */
  window.__verifierMessagerieArrierePlan = async function () {
    try { await window.SearcheeMessagerie?.precharger?.(true); }
    catch { /* silencieux : prochain contrôle dans 5 minutes */ }
  };
})();
