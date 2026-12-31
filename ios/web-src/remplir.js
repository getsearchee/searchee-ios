'use strict';
/* Remplir mon annonce : titre, description et prix conseillé, prêts à
   coller. Searchee ne publie jamais à votre place. */
(function () {
  const $ = (s) => document.querySelector(s);
  const form = $('#form-remplir');
  if (!form) return;

  document.querySelectorAll('[data-copier]').forEach((b) => {
    b.addEventListener('click', async () => {
      const texte = document.getElementById(b.dataset.copier).textContent;
      let ok = false;
      try { ok = !!window.SearcheeIOS?.copier(texte); } catch { /* repli web */ }
      if (!ok) { try { await navigator.clipboard.writeText(texte); ok = true; } catch { /* rien */ } }
      b.textContent = ok ? 'Copié' : 'Copie impossible ici';
      setTimeout(() => { b.textContent = b.dataset.copier === 'remplir-titre' ? 'Copier le titre' : 'Copier la description'; }, 1600);
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const quoi = $('#remplir-quoi').value.trim();
    if (!quoi) return;
    const etat = $('#remplir-etat').value;
    const prixVoulu = Number($('#remplir-prix').value) || null;
    const msg = $('#remplir-etat-msg');
    const btn = $('#btn-remplir');
    btn.disabled = true;
    msg.textContent = 'Recherche du prix habituel en cours…';
    let habituel = null;
    try {
      const r = await window.SearcheeMoteur.rechercher(quoi, { patient: true });
      habituel = r?.prixHabituel || null;
    } catch { /* prix conseillé indisponible, on prépare quand même */ }
    btn.disabled = false;
    msg.textContent = '';

    const titre = `${quoi} — ${etat.toLowerCase()}`;
    const description =
      `${quoi} en ${etat.toLowerCase()}. Fonctionne parfaitement, ` +
      `vendu car il n’est plus utilisé.\n` +
      `Remise en main propre possible ; à défaut, envoi soigné.\n` +
      `N'hésitez pas à me poser vos questions.`;
    const prix = prixVoulu || habituel;
    $('#remplir-titre').textContent = titre;
    $('#remplir-description').textContent = description;
    $('#remplir-prix-conseil').textContent = prix
      ? `${prix} €${prixVoulu ? '' : ' (prix habituel en occasion)'}`
      : 'Prix habituel introuvable : indiquez le prix souhaité.';
    // Texte complet transféré vers la plateforme (partage / deep link).
    const texteComplet = titre + '\n\n' + description
      + (prix ? '\n\nPrix : ' + Math.round(prix) + ' €' : '');
    const msgEnvoi = $('#remplir-envoi-msg');
    const copierTexte = async () => {
      try { if (window.SearcheeIOS?.copier?.(texteComplet)) return true; } catch { /* repli */ }
      try { await navigator.clipboard.writeText(texteComplet); return true; }
      catch { return false; }
    };
    const btnPartager = $('#btn-partager-annonce');
    if (btnPartager) btnPartager.onclick = async () => {
      try {
        if (window.SearcheeIOS?.partagerTexte?.(titre, texteComplet)) {
          msgEnvoi.textContent = 'Choisissez Leboncoin, Vinted ou une autre application : le texte de votre annonce y sera transféré.';
          return;
        }
      } catch { /* repli ci-dessous */ }
      try {
        if (navigator.share) { await navigator.share({ title: titre, text: texteComplet }); return; }
      } catch { /* partage annulé */ }
      msgEnvoi.textContent = await copierTexte()
        ? 'Texte complet copié : collez-le dans l’application de votre choix.'
        : 'Copie impossible ici : utilisez les boutons Copier ci-dessus.';
    };
    document.querySelectorAll('[data-plateforme]').forEach((b) => {
      b.onclick = async () => {
        const copie = await copierTexte();
        msgEnvoi.textContent = copie
          ? 'Texte copié, ouverture de la plateforme : collez-le dans le formulaire, ajoutez vos photos, relisez-le et publiez vous-même.'
          : 'Ouverture de la plateforme : revenez copier le titre et la description si nécessaire.';
        try {
          if (window.SearcheeIOS?.ouvrirNavigateur) {
            window.SearcheeIOS.ouvrirNavigateur(b.dataset.plateforme);
            return;
          }
        } catch { /* repli */ }
        location.href = b.dataset.plateforme;
      };
    });
    $('#remplir-resultat').hidden = false;
    $('#remplir-resultat').scrollIntoView({ behavior: 'smooth' });
  });
})();
