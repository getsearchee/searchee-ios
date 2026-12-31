"use strict";
/* Searchee 2.3.4 — animations partout + visionneuse image dans Searchee.
   Léger : transform/opacity, un seul observateur. Reduced-motion :
   animations coupées, visionneuse toujours fonctionnelle. */
(() => {
  const mouvementReduit = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Visionneuse : 1er clic sur l'image = grand, DANS Searchee.
     Re-clic sur la grande image ou « Voir l'annonce » = annonce source.
     Acheter reste direct, jamais intercepté. */
  const escD = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let visionneuse = null, retourFocus = null, urlSource = "", annonceVisionneuse = null;
  function fermerVisionneuse() {
    if (!visionneuse) return;
    visionneuse.hidden = true;
    visionneuse.classList.remove("analyse-ouverte");
    document.body.style.overflow = "";
    retourFocus?.focus?.();
  }
  /* Modèle absent du titre : pas de modèle local (supprimé, il plantait
     dans Chrome). L'analyse le dit simplement et conseille de demander
     la référence exacte au vendeur. */
  async function deduireModelePhoto() { return null; }
  function ouvrirVisionneuse(img, carte) {
    if (!visionneuse) {
      visionneuse = document.createElement("div");
      visionneuse.className = "visionneuse";
      visionneuse.setAttribute("role", "dialog");
      visionneuse.setAttribute("aria-modal", "true");
      visionneuse.setAttribute("aria-label", "Image de l'annonce en grand");
      visionneuse.innerHTML =
        '<button type="button" class="visionneuse-fermer" aria-label="Fermer">✕</button>' +
        '<div class="visionneuse-zone"><img alt="">' +
        '<div class="visionneuse-sans-photo" hidden><span class="sans-photo-s" aria-hidden="true">S</span>' +
        '<span>Photo non disponible sur le site source : ouvrez l’annonce pour la voir.</span></div></div>' +
        '<div class="visionneuse-infos"><p class="visionneuse-prix"></p>' +
        '<p class="visionneuse-titre"></p><p class="visionneuse-extra aide"></p><div class="pastilles-etat visionneuse-pastilles"></div>' +
        '<div class="visionneuse-actions">' +
        '<button type="button" class="visionneuse-analyser">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 3l1.7 4.6L18 9l-4.3 1.4L12 15l-1.7-4.6L6 9l4.3-1.4z"/><path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/><circle cx="6" cy="17" r="1.4"/></svg>' +
        'Analyser l’annonce</button>' +
        '<a class="visionneuse-voir" target="_blank" rel="noopener noreferrer">Voir / Acheter l’annonce</a>' +
        '<button type="button" class="visionneuse-panier"><svg class="icone-liste" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/><path d="M3 3h2l2.4 12.2a1.5 1.5 0 0 0 1.5 1.2h7.9a1.5 1.5 0 0 0 1.5-1.2L20 7H6"/></svg><span class="libelle-liste">Ajouter au panier</span></button>' +
        '<button type="button" class="visionneuse-message">Message préparé</button>' +
        '<button type="button" class="visionneuse-enregistrer"><svg class="icone-liste" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4.2L6 21z"/></svg><span class="libelle-liste">Enregistrer</span></button>' +
        '<button type="button" class="visionneuse-favori"><svg class="icone-liste" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5S4 15.5 4 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z"/></svg><span class="libelle-liste">Favori</span></button>' +
        '<button type="button" class="visionneuse-comparer">Comparer</button>' +
        '<button type="button" class="visionneuse-partager">Partager</button>' +
        '<button type="button" class="visionneuse-bascule" hidden></button>' +
        '<button type="button" class="visionneuse-retour">Retour</button></div>' +
        '<div class="visionneuse-analyse" hidden></div>' +
        '<p class="visionneuse-aide">Cliquez à nouveau sur l’image pour ouvrir l’annonce.</p></div>';
      document.body.appendChild(visionneuse);
      visionneuse.querySelector(".visionneuse-fermer").addEventListener("click", fermerVisionneuse);
      visionneuse.querySelector(".visionneuse-retour").addEventListener("click", fermerVisionneuse);
      visionneuse.querySelector(".visionneuse-analyser").addEventListener("click", async (e) => {
        const btn = e.currentTarget, panneau = visionneuse.querySelector(".visionneuse-analyse");
        if (!annonceVisionneuse || btn.disabled) return;
        btn.disabled = true; btn.classList.add("en-cours");
        // 2.3.4 : analyse visible TOUT DE SUITE dans le panneau de droite,
        // jamais en bas de page. On ouvre le panneau avant même la lecture.
        visionneuse.classList.add("analyse-ouverte");
        panneau.hidden = false;
        panneau.innerHTML = '<p class="analyse-etat" role="status">Lecture de l’annonce, des photos et du profil du vendeur…</p>';
        panneau.scrollTop = 0;
        requestAnimationFrame(() => panneau.scrollIntoView({ block: "nearest" }));
        try {
          const ctx = window.SearcheeContexteAnalyse ? window.SearcheeContexteAnalyse() : {};
          await window.SearcheeMessage.analyserAnnonceUI(annonceVisionneuse, {
            prixHabituel: annonceVisionneuse.prixHabituel ?? ctx.prixHabituel ?? null,
            prixLeMoinsCher: ctx.prixLeMoinsCher ?? null,
            prixNeuf: ctx.prixNeuf ?? null,
            mefianceSous: ctx.mefianceSous ?? (annonceVisionneuse.prixHabituel ? Math.round(annonceVisionneuse.prixHabituel * 0.35) : null),
            annonces: window.SearcheeAnnoncesVisibles ? window.SearcheeAnnoncesVisibles() : [],
            recherche: annonceVisionneuse.interet || ctx.recherche || "",
            deduireModelePhoto,
            onEtape: (texte) => {
              const etat = panneau.querySelector(".analyse-etat");
              if (etat) etat.textContent = texte;
            },
          }, panneau);
        } finally { btn.disabled = false; btn.classList.remove("en-cours"); }
      });
      visionneuse.querySelector(".visionneuse-message").addEventListener("click", () => {
        if (annonceVisionneuse) window.SearcheeMessage?.ouvrir(annonceVisionneuse);
      });
      /* Trois listes séparées, même geste : panier unique (neuf +
         occasion + jour), enregistrés, favoris. Compteurs partout. */
      const LISTES = [
        [".visionneuse-panier", "searchee-panier", "[data-compteur-panier]",
         "Ajouter au panier", "Dans le panier — retirer"],
        [".visionneuse-enregistrer", "searchee-enregistres", "[data-compteur-enregistres]",
         "Enregistrer", "Enregistré — retirer"],
        [".visionneuse-favori", "searchee-favoris", "[data-compteur-favoris]",
         "Favori", "Favori — retirer"],
      ];
      const lireListe = (cle) => { try { return JSON.parse(localStorage.getItem(cle)) || []; } catch { return []; } };
      window.SearcheeMajBoutonsListes = () => {
        for (const [sel, cle, compteur, ajouter, retirer] of LISTES) {
          const liste = lireListe(cle);
          const btn = visionneuse.querySelector(sel);
          if (btn) { const dedans = annonceVisionneuse && liste.some((f) => f.url === annonceVisionneuse.url);
            (btn.querySelector(".libelle-liste") || btn).textContent = dedans ? retirer : ajouter;
            btn.classList.toggle("actif-liste", !!dedans); }
          document.querySelectorAll(compteur)
            .forEach((el) => { el.textContent = String(liste.length); });
        }
      };
      for (const [sel, cle] of LISTES) {
        visionneuse.querySelector(sel).addEventListener("click", (e) => {
          if (!annonceVisionneuse) return;
          let liste = lireListe(cle);
          const deja = liste.some((f) => f.url === annonceVisionneuse.url);
          liste = deja ? liste.filter((f) => f.url !== annonceVisionneuse.url)
            : [{ ...annonceVisionneuse }, ...liste];
          try { localStorage.setItem(cle, JSON.stringify(liste)); } catch {}
          e.currentTarget.classList.remove("pop-liste"); void e.currentTarget.offsetWidth;
          e.currentTarget.classList.add("pop-liste");
          window.SearcheeMajBoutonsListes();
          document.dispatchEvent(new CustomEvent("searchee-listes-change"));
        });
      }
      // 3.2.0 : comparaison — retour aux annonces en vue spéciale,
      // choix de la 2e, puis côte à côte avec animation IA et verdict.
      // Marche aussi pour les modèles neufs (mêmes cartes).
      let aComparer = null, bandeauComparaison = null;
      const terminerChoixComparaison = () => {
        aComparer = null;
        document.body.classList.remove("comparaison-choix");
        bandeauComparaison?.remove(); bandeauComparaison = null;
        document.querySelectorAll(".carte.comparaison-source")
          .forEach((c) => c.classList.remove("comparaison-source"));
      };
      const scoreComparaison = (a, ctx) => {
        let s = 0; const raisons = [];
        const habituel = a.prixHabituel ?? ctx.prixHabituel;
        if (a.prix != null && habituel) {
          const ecart = (habituel - a.prix) / habituel;
          s += Math.max(-30, Math.min(35, ecart * 60));
          raisons.push(ecart >= 0
            ? Math.round(ecart * 100) + " % sous le prix habituel"
            : Math.round(-ecart * 100) + " % au-dessus du prix habituel");
        }
        if (a.tropCher) { s -= 40; raisons.push(a.pastillePrix || "trop cher"); }
        if (a.hs) { s -= 50; raisons.push("hors service / pour pièces"); }
        if (a.statutAchat || a.stock === "Rupture de stock") { s -= 50; raisons.push("plus disponible"); }
        if (a.stock === "En stock") { s += 8; raisons.push("en stock"); }
        if (a.livraison) { s += 5; raisons.push("livraison possible"); }
        if (a.photo) s += 4;
        const pastilles = a.pastilles || window.SearcheeMoteur?.pastillesEtat?.(a) || [];
        for (const pastille of pastilles) {
          if (pastille.type === "defaut") { s -= 12; raisons.push(pastille.label); }
          else { s += 5; raisons.push(pastille.label); }
        }
        if (/comme neuf|tres bon etat|neuf/.test(sansAccD(a.etat || ""))) s += 7;
        if (/mauvais|defaut|raye|casse/.test(sansAccD([a.etat, a.description].join(" ")))) s -= 12;
        return { score: s, raisons };
      };
      const colonneComparaison = (a, lecture, ctx, gagnante) => {
        const vendeur = { ...(lecture?.vendeur || a.vendeur || {}) };
        vendeur.nom = window.SearcheeMoteur?.nettoyerNomVendeur
          ? window.SearcheeMoteur.nettoyerNomVendeur(vendeur.nom || '') : vendeur.nom;
        const lignes = [
          ["Prix", a.prix != null ? Math.round(a.prix) + " €" : "Non précisé"],
          ["Plateforme", a.plateforme || "Non précisée"],
          ["État", a.etat || (a.neuf ? "Neuf" : "Non précisé")],
          ["Stock", a.stock || a.libelleStatut || "Non précisé"],
          ["Lieu", lecture?.lieu || a.lieu || "Non précisé"],
          ["Livraison", a.livraison ? "Possible" : "Non précisée"],
          ["Publiée", a.publieLe || "Non précisée"],
          ["Vendeur", vendeur.nom || "Non lu sur l’annonce"],
          ["Type vendeur", vendeur.type || "Non précisé"],
          ["Note vendeur", vendeur.note != null
            ? vendeur.note + "/5" + (vendeur.nbAvis ? " (" + vendeur.nbAvis + " avis)" : "")
            : "Non lue"],
          ["Membre depuis", vendeur.membreDepuis || "Non précisé"],
          ["Photos", String((lecture?.photos?.length || a.photos?.length || (a.photo ? 1 : 0)))],
          ["Description", (lecture?.description || a.description || "Non lue").slice(0, 220)],
        ];
        const pastilles = a.pastilles || window.SearcheeMoteur?.pastillesEtat?.(a) || [];
        return '<div class="comparaison-col' + (gagnante ? " comparaison-gagnante" : "") + '">'
          + (gagnante ? '<p class="comparaison-choix-ia">Choix recommandé</p>' : "")
          + (a.photo ? '<img class="comparaison-photo" src="' + escD(a.photo) + '" alt="">' : "")
          + "<strong>" + escD(a.prix != null ? Math.round(a.prix) + " €" : "Prix non précisé") + "</strong>"
          + "<p>" + escD(a.titre || "") + "</p>"
          + (pastilles.length ? '<div class="pastilles-etat">' + pastilles.map((x) =>
              '<span class="pastille pastille-' + escD(x.type) + '">' + escD(x.label) + "</span>").join("") + "</div>" : "")
          + '<dl class="comparaison-details">'
          + lignes.map(([k, v]) => "<div><dt>" + escD(k) + "</dt><dd>" + escD(v) + "</dd></div>").join("")
          + "</dl>"
          + '<a class="visionneuse-voir" href="' + escD(a.url) + '" target="_blank" rel="noopener noreferrer">Voir l’annonce</a></div>';
      };
      const ouvrirComparaison = async (premiere, seconde) => {
        terminerChoixComparaison();
        let fond = document.querySelector(".comparaison-fond");
        fond?.remove();
        fond = document.createElement("div");
        fond.className = "comparaison-fond";
        fond.setAttribute("role", "dialog");
        fond.setAttribute("aria-modal", "true");
        fond.setAttribute("aria-label", "Comparaison des deux annonces");
        fond.innerHTML = '<div class="comparaison-panneau">'
          + '<button type="button" class="visionneuse-fermer" aria-label="Fermer">✕</button>'
          + "<h2>Comparaison</h2>"
          + '<div class="comparaison-ia" role="status">'
          + '<span class="comparaison-marque" aria-hidden="true">S</span>'
          + "<p>Comparaison des deux annonces…</p>"
          + '<div class="comparaison-ia-barre"><span></span></div>'
          + '<p class="aide" data-comparaison-etape>Prix, état, photos, vendeur, disponibilité…</p></div>'
          + '<div class="comparaison-resultat" hidden></div></div>';
        document.body.appendChild(fond);
        document.body.style.overflow = "hidden";
        const fermer = () => { fond.remove(); document.body.style.overflow = ""; };
        fond.querySelector(".visionneuse-fermer").addEventListener("click", fermer);
        fond.addEventListener("click", (e) => { if (e.target === fond) fermer(); });
        const ctx = window.SearcheeContexteAnalyse ? window.SearcheeContexteAnalyse() : {};
        // Lecture détail vendeur/description des deux annonces, si possible.
        let lectures = [null, null];
        try {
          if (window.SearcheeMoteur?.lireAnnonce) {
            lectures = await Promise.all([premiere, seconde].map((a) =>
              Promise.race([
                window.SearcheeMoteur.lireAnnonce(a).catch(() => null),
                new Promise((r) => setTimeout(() => r(null), 9000)),
              ])));
          }
        } catch { lectures = [null, null]; }
        if (!document.body.contains(fond)) return;
        const s1 = scoreComparaison(premiere, ctx);
        const s2 = scoreComparaison(seconde, ctx);
        const gagnante = s1.score === s2.score
          ? ((premiere.prix ?? 1e9) <= (seconde.prix ?? 1e9) ? premiere : seconde)
          : (s1.score > s2.score ? premiere : seconde);
        const perdante = gagnante === premiere ? seconde : premiere;
        const scoreG = gagnante === premiere ? s1 : s2;
        const ecartPrix = (premiere.prix != null && seconde.prix != null)
          ? Math.abs(Math.round(premiere.prix - seconde.prix)) : null;
        const controleNeuf = window.SearcheeMoteur?.referencePrixFiable
          ? window.SearcheeMoteur.referencePrixFiable(ctx.prixNeuf, gagnante.prix, [premiere, seconde])
          : { fiable: !!ctx.prixNeuf, valeur: ctx.prixNeuf };
        const prixNeuf = controleNeuf.fiable ? controleNeuf.valeur : null;
        const resultat = fond.querySelector(".comparaison-resultat");
        resultat.innerHTML = '<div class="comparaison">'
          + colonneComparaison(premiere, lectures[0], ctx, gagnante === premiere)
          + colonneComparaison(seconde, lectures[1], ctx, gagnante === seconde)
          + "</div>"
          + '<div class="comparaison-verdict"><h3>Verdict Searchee AI</h3>'
          + "<p>Je prendrais <strong>« " + escD(gagnante.titre || "") + " »</strong>"
          + (gagnante.prix != null ? " à " + Math.round(gagnante.prix) + " €" : "")
          + (ecartPrix ? " (écart de prix entre les deux : " + ecartPrix + " €)" : "")
          + ".</p>"
          + (scoreG.raisons.length
            ? "<p>Pourquoi : " + escD(scoreG.raisons.slice(0, 5).join(" · ")) + ".</p>" : "")
          + (prixNeuf ? "<p>Prix neuf de référence lu : " + Math.round(prixNeuf) + " €.</p>" : "")
          + (ctx.prixHabituel ? "<p>Prix habituel des annonces affichées : "
              + Math.round(ctx.prixHabituel) + " €.</p>" : "")
          + '<p class="aide">Détails du vendeur affichés uniquement lorsqu’ils sont lisibles sur l’annonce ; '
          + "« Non lu » signifie non vérifié, pas mauvais. Vérifiez l’état réel avant de payer.</p>"
          + "</div>";
        fond.querySelector(".comparaison-ia").hidden = true;
        resultat.hidden = false;
      };
      visionneuse.querySelector(".visionneuse-comparer").addEventListener("click", () => {
        if (!annonceVisionneuse) return;
        aComparer = { ...annonceVisionneuse };
        fermerVisionneuse();
        document.body.classList.add("comparaison-choix");
        document.querySelectorAll(".carte[data-url-annonce]").forEach((c) => {
          if (c.dataset.urlAnnonce === aComparer.url)
            c.classList.add("comparaison-source");
        });
        bandeauComparaison?.remove();
        bandeauComparaison = document.createElement("div");
        bandeauComparaison.className = "bandeau-comparaison";
        bandeauComparaison.setAttribute("role", "status");
        bandeauComparaison.innerHTML = "<span>Choisissez la deuxième annonce à comparer</span>"
          + '<button type="button" data-annuler-comparaison>Annuler</button>';
        document.body.appendChild(bandeauComparaison);
        bandeauComparaison.querySelector("[data-annuler-comparaison]")
          .addEventListener("click", terminerChoixComparaison);
        document.querySelector(".comparaison-source")
          ?.scrollIntoView?.({ behavior: "smooth", block: "center" });
      });
      // Clic sur la 2e annonce : intercepté avant l'ouverture en grand.
      document.addEventListener("click", (e) => {
        if (!aComparer) return;
        const carte = e.target.closest?.(".carte[data-url-annonce]");
        if (!carte || carte.dataset.urlAnnonce === aComparer.url) return;
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
        const visibles = window.SearcheeAnnoncesVisibles
          ? window.SearcheeAnnoncesVisibles() : [];
        const seconde = visibles.find((a) => a.url === carte.dataset.urlAnnonce) || {
          titre: carte.querySelector(".titre")?.textContent?.trim() || "",
          prix: parseFloat((carte.querySelector(".prix")?.textContent || "")
            .replace(/[^0-9,]/g, "").replace(",", ".")) || null,
          plateforme: carte.querySelector(".badge-plateforme")?.textContent?.trim() || "",
          url: carte.dataset.urlAnnonce,
          photo: carte.querySelector("img")?.src || null,
        };
        const premiere = aComparer;
        ouvrirComparaison(premiere, seconde);
      }, true);
      visionneuse.querySelector(".visionneuse-partager").addEventListener("click", async (e) => {
        if (!annonceVisionneuse) return;
        const donnees = { title: annonceVisionneuse.titre || "Annonce Searchee",
          text: (annonceVisionneuse.titre || "") + " — "
            + (annonceVisionneuse.prix != null
              ? Math.round(annonceVisionneuse.prix) + " €" : ""),
          url: annonceVisionneuse.url };
        try {
          if (navigator.share) await navigator.share(donnees);
          else {
            await navigator.clipboard.writeText(donnees.url);
            e.currentTarget.textContent = "Lien copié";
            setTimeout(() => { e.currentTarget.textContent = "Partager"; }, 2000);
          }
        } catch { /* partage annulé : rien */ }
      });
      visionneuse.querySelector(".visionneuse-bascule").addEventListener("click", () => {
        if (annonceVisionneuse && window.SearcheeBasculeMode) {
          fermerVisionneuse();
          window.SearcheeBasculeMode(annonceVisionneuse.titre.slice(0, 60));
        }
      });
      visionneuse.querySelector(".visionneuse-zone").addEventListener("click", (e) => {
        if (e.target.tagName === "IMG") { if (urlSource) window.open(urlSource, "_blank", "noopener"); }
        else fermerVisionneuse();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && visionneuse && !visionneuse.hidden) fermerVisionneuse();
      });
    }
    urlSource = carte.dataset.urlAnnonce || "";
    const visibles = window.SearcheeAnnoncesVisibles ? window.SearcheeAnnoncesVisibles() : [];
    annonceVisionneuse = visibles.find((a) => a.url === urlSource) || {
      titre: carte.querySelector(".titre")?.textContent?.trim() || img?.alt || "",
      prix: parseFloat((carte.querySelector(".prix")?.textContent || "").replace(/[^0-9,]/g, "").replace(",", ".")) || null,
      plateforme: carte.querySelector(".badge-plateforme")?.textContent?.trim() || "",
      url: urlSource, photo: img ? (img.currentSrc || img.src) : null,
    };
    const panneau = visionneuse.querySelector(".visionneuse-analyse");
    if (panneau) { panneau.hidden = true; panneau.innerHTML = ""; panneau.scrollTop = 0; }
    visionneuse.classList.remove("analyse-ouverte");
    const grande = visionneuse.querySelector("img");
    const photosVis = annonceVisionneuse.photos?.length ? annonceVisionneuse.photos
      : (annonceVisionneuse.photo ? [annonceVisionneuse.photo] : []);
    grande.dataset.photosSecours = photosVis.slice(1).join("|");
    grande.src = photosVis[0] || "";
    grande.alt = annonceVisionneuse.titre || "";
    grande.style.display = photosVis.length ? "" : "none";
    const sansPhotoVis = visionneuse.querySelector(".visionneuse-sans-photo");
    if (sansPhotoVis) sansPhotoVis.hidden = !!photosVis.length;
    const pastillesVis = annonceVisionneuse.pastilles
      || window.SearcheeMoteur?.pastillesEtat?.(annonceVisionneuse) || [];
    const zonePastilles = visionneuse.querySelector(".visionneuse-pastilles");
    if (zonePastilles) zonePastilles.innerHTML = pastillesVis.map((p) =>
      '<span class="pastille pastille-' + escD(p.type) + '">' + escD(p.label) + "</span>").join("");
    if (window.SearcheeMajBoutonsListes) window.SearcheeMajBoutonsListes();
    const bascule = visionneuse.querySelector(".visionneuse-bascule");
    if (window.SearcheeBasculeMode) { bascule.hidden = false;
      bascule.textContent = window.SearcheeModeNeuf && window.SearcheeModeNeuf() ? "Voir en occasion" : "Voir en neuf"; }
    else bascule.hidden = true;
    visionneuse.querySelector(".visionneuse-prix").textContent =
      carte.querySelector(".prix")?.textContent?.trim() || "";
    visionneuse.querySelector(".visionneuse-titre").textContent =
      carte.querySelector(".titre")?.textContent?.trim() || img?.alt || "";
    // 2.4.1 : prix juste, cible de négociation, marge de revente estimée,
    // lieu — seulement si les données existent, rien d'inventé.
    const extra = visionneuse.querySelector(".visionneuse-extra");
    if (extra) {
      const ctx = window.SearcheeContexteAnalyse
        ? window.SearcheeContexteAnalyse() : {};
      const habituel = annonceVisionneuse.prixHabituel ?? ctx.prixHabituel;
      const prix = annonceVisionneuse.prix;
      const morceaux = [];
      if (annonceVisionneuse.lieu) morceaux.push(annonceVisionneuse.lieu);
      if (habituel && prix != null) {
        morceaux.push("Prix habituel : " + Math.round(habituel) + " €");
        if (prix < habituel)
          morceaux.push("Marge de revente estimée : ~"
            + Math.round(habituel - prix) + " € avant frais");
        morceaux.push("Cible de négociation : ~"
          + Math.max(1, Math.round(prix * 0.9)) + " €");
      }
      extra.textContent = morceaux.join(" · ");
      // Distance si ItZzz a gardé sa position dans les paramètres :
      // géocodage du lieu de l'annonce, cache local, rien sinon.
      const reglages = window.SearcheeI18n?.reglages();
      if (reglages?.latitude && annonceVisionneuse.lieu) {
        const cleCache = "searchee-geo-" + annonceVisionneuse.lieu.toLowerCase();
        const afficherDistance = (lat, lon) => {
          const rad = (d) => d * Math.PI / 180;
          const dLat = rad(lat - reglages.latitude);
          const dLon = rad(lon - reglages.longitude);
          const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(reglages.latitude))
            * Math.cos(rad(lat)) * Math.sin(dLon / 2) ** 2;
          const km = Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
          extra.textContent = morceaux.concat(["à ~" + km + " km"]).join(" · ");
        };
        try {
          const cache = JSON.parse(localStorage.getItem(cleCache) || "null");
          if (cache) afficherDistance(cache[0], cache[1]);
          else fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&q="
              + encodeURIComponent(annonceVisionneuse.lieu + ", France"))
            .then((r) => r.json()).then((res) => {
              if (res?.[0]) {
                const coords = [Number(res[0].lat), Number(res[0].lon)];
                try { localStorage.setItem(cleCache, JSON.stringify(coords)); } catch {}
                afficherDistance(coords[0], coords[1]);
              }
            }).catch(() => {});
        } catch {}
      }
    }
    const voir = visionneuse.querySelector(".visionneuse-voir");
    voir.href = urlSource || "#";
    const plateforme = carte.querySelector(".badge-plateforme")?.textContent?.trim();
    voir.textContent = plateforme ? `Voir / Acheter sur ${plateforme}` : "Voir / Acheter l’annonce";
    retourFocus = document.activeElement;
    visionneuse.hidden = false;
    document.body.style.overflow = "hidden";
    visionneuse.querySelector(".visionneuse-fermer").focus();
  }
  /* Photos partout : si une image casse (site source qui bloque,
     lien mort), on essaie les autres photos de l'annonce, puis un
     repli propre — jamais d'icône d'image cassée. */
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!img || img.tagName !== "IMG") return;
    const secours = (img.dataset.photosSecours || "").split("|").filter(Boolean);
    if (secours.length) {
      img.dataset.photosSecours = secours.slice(1).join("|");
      img.src = secours[0];
      return;
    }
    if (img.closest(".visionneuse")) {
      img.style.display = "none";
      const bloc = img.closest(".visionneuse")?.querySelector(".visionneuse-sans-photo");
      if (bloc) bloc.hidden = false;
    } else if (img.closest(".photo-zone")) {
      const span = document.createElement("span");
      span.className = "sans-photo";
      span.innerHTML = '<span class="sans-photo-s" aria-hidden="true">S</span><span>Photo non disponible sur le site source</span>';
      img.replaceWith(span);
    } else if (img.closest(".panier-ligne")) {
      const span = document.createElement("span");
      span.className = "panier-sans-photo"; span.textContent = "S";
      img.replaceWith(span);
    } else if (!img.closest(".msg-photo")) {
      // Partout ailleurs (favoris, carte, listes…) : jamais d'icône cassée.
      img.style.visibility = "hidden";
      img.removeAttribute("src");
    }
  }, true);
  document.addEventListener("click", (e) => {
    if (e.target.closest(".visionneuse")) return;
    const carte = e.target.closest(".carte[data-url-annonce]");
    if (!carte) return;
    e.preventDefault();
    e.stopPropagation();
    ouvrirVisionneuse(carte.querySelector(".photo-zone img"), carte);
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const carte = e.target.closest?.(".carte[data-url-annonce]");
    if (carte) { e.preventDefault(); ouvrirVisionneuse(carte.querySelector(".photo-zone img"), carte); }
  });

  /* 2.3.3 Demander à Searchee AI : réponses locales, à partir des seules
     annonces affichées. Aucune IA externe prétendue, aucune spec inventée. */
  const sansAccD = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function traitsDemande(a) {
    const t = sansAccD([a.titre, a.description, a.etat].filter(Boolean).join(' '));
    const traits = []; let perf = 0;
    const taille = t.match(/\b(1[7-9]|2[0-9]|3[0-9]|4[0-9]|5[0-9])(?:[.,](\d))?\s*(pouces|inch|")/);
    if (taille) { traits.push(taille[1] + ' pouces'); perf += Math.min(16, Math.max(0, (+taille[1] - 21) * 1.3)); }
    const hz = t.match(/\b(60|75|100|120|144|160|165|170|180|200|240|280|360)\s*hz\b/);
    if (hz) { traits.push(hz[1] + ' Hz'); perf += Math.min(30, (+hz[1] - 60) / 6); }
    if (/\b(4k|uhd|2160p)\b/.test(t)) { traits.push('4K'); perf += 26; }
    else if (/\b(qhd|wqhd|1440p|2k)\b/.test(t)) { traits.push('QHD (1440p)'); perf += 20; }
    else if (/\b(full ?hd|fhd|1080p)\b/.test(t)) { traits.push('Full HD (1080p)'); perf += 10; }
    if (/\boled\b/.test(t)) { traits.push('dalle OLED'); perf += 18; }
    else if (/mini[ -]?led/.test(t)) { traits.push('dalle Mini-LED'); perf += 15; }
    else if (/\bips\b/.test(t)) { traits.push('dalle IPS'); perf += 10; }
    else if (/\bva\b/.test(t)) { traits.push('dalle VA'); perf += 7; }
    else if (/\btn\b/.test(t)) { traits.push('dalle TN'); perf += 3; }
    if (/\bhdr\b/.test(t)) { traits.push('HDR'); perf += 4; }
    if (/\b1\s*ms\b/.test(t)) { traits.push('1 ms'); perf += 4; }
    const stock = t.match(/\b(1|2|4)\s*(to|tb)\b/) || t.match(/\b(128|256|512|825|1000)\s*(go|gb)\b/);
    if (stock && !hz) { traits.push(stock[1] + ' ' + (/to|tb/.test(stock[2]) ? 'To' : 'Go')); perf += 6; }
    if (/(neuf|comme neuf)/.test(t)) { traits.push('comme neuf'); perf += 8; }
    else if (/tres bon etat/.test(t)) { traits.push('très bon état'); perf += 6; }
    else if (/bon etat/.test(t)) { traits.push('bon état'); perf += 3; }
    if (/(rayure|raye|defaut|mauvais etat)/.test(t)) perf -= 10;
    if (a.photo) perf += 3;
    if (a.livraison) perf += 2;
    return { traits, perf };
  }
  function repondreDemande(question, annonces) {
    const q = sansAccD(question);
    // 4.7.5 : jamais une annonce rangée à part (accessoire, pièce,
    // jeu, HS…) comme recommandation, même si l'appelant mélange tout.
    const serieuses = (annonces || []).filter((a) => a && a.prix > 0 && !a.statutAchat && !a.hs && !a.prixSuspectVerifie
      && !a.tropCher && a.stock !== 'Rupture de stock'
      && (!a.categorie || a.categorie === 'principal'));
    if (!serieuses.length) return { texte: "Je n’ai pas assez d’annonces affichées pour vous répondre de manière fiable. Lancez une recherche, puis reposez-moi la question.", reco: null };
    const prix = serieuses.map((a) => a.prix).sort((x, y) => x - y);
    const mediane = prix.length % 2 ? prix[(prix.length - 1) / 2]
      : (prix[prix.length / 2 - 1] + prix[prix.length / 2]) / 2;
    const q3 = prix[Math.min(prix.length - 1, Math.floor(0.75 * prix.length))];
    const q1 = prix[Math.floor(0.25 * prix.length)];
    const plafond = Math.max(mediane * 1.6,
      Math.min(mediane * 3, q3 + 1.5 * Math.max(0, q3 - q1) || mediane * 1.6));
    // 4.8.0 : 700 € quand le marché est à 50 € = aberrant haut,
    // jamais meilleur/affaire/top 3, quels que soient ses atouts.
    const propres = serieuses.filter((a) => serieuses.length < 4
      || (a.prix >= mediane * 0.25 && !(a.prix > plafond && a.prix > mediane * 1.6)));
    const notes = propres.map((a) => {
      const s = traitsDemande(a);
      const ref = Math.min(a.prixHabituel ?? a.prixReference ?? mediane, mediane * 1.25);
      const marge = Math.max(0, ref - a.prix);
      const ratio = mediane ? a.prix / mediane : 1;
      const valeur = (ref - a.prix) / Math.max(1, ref) * 100
        - Math.max(0, ratio - 1) * 35 + s.perf * 0.35;
      return { a, ...s, marge, valeur,
        total: s.perf - (ratio > 1 ? Math.min(45, Math.log2(ratio) * 24) : 0)
          + Math.min(12, marge / Math.max(1, mediane) * 12),
        rapport: valeur };
    });
    const top3 = [...notes].sort((x, y) => y.valeur - x.valeur || x.a.prix - y.a.prix)
      .filter((n, i, arr) => arr.findIndex(m => (m.a.url || m.a.titre) === (n.a.url || n.a.titre)) === i)
      .slice(0, 3);
    const texteTop3 = top3.length
      ? '\nTop 3 rapport qualité-prix : ' + top3.map((n, i) =>
          `${i + 1}. ${n.a.titre} — ${n.a.prix} € (${Math.round((1 - n.a.prix / mediane) * 100)} % vs médiane ${Math.round(mediane)} €)`).join(' · ') + '.'
      : '';
    const parPrix = [...notes].sort((x, y) => x.a.prix - y.a.prix);
    const moinsCher = parPrix[0];
    const meilleur = [...notes].sort((x, y) => y.total - x.total || x.a.prix - y.a.prix)[0];
    const affaire = [...notes].filter((n) => n.a !== moinsCher.a)
      .sort((x, y) => y.valeur - x.valeur || y.marge - x.marge)[0] || meilleur;
    const rapport = [...notes].sort((x, y) => y.rapport - x.rapport)[0];
    const decrire = (n) => n.traits.length ? n.traits.join(', ') : 'peu de détails écrits dans l’annonce';
    const budget = q.match(/(?:sous|moins de|max(?:imum)?|budget(?: de)?|jusqu a)?\s*(\d{2,5})\s*(?:€|euros?)/);
    if (budget) {
      const max = +budget[1];
      const dans = notes.filter((n) => n.a.prix <= max).sort((x, y) => y.total - x.total);
      if (!dans.length) return { texte: `Rien de sérieux sous ${max} € dans les annonces affichées. Le moins cher sérieux est à ${moinsCher.a.prix} € : je vous le montre, à vous de voir si vous augmentez un peu le budget.`, reco: moinsCher.a };
      const n = dans[0];
      return { texte: `Sous ${max} €, je prendrais celui-ci : ${decrire(n)}, pour ${n.a.prix} €. C’est le plus complet dans votre budget parmi les annonces affichées.`, reco: n.a };
    }
    if (/(moins cher|petit prix|pas cher|budget serre)/.test(q))
      return { texte: `Le moins cher sérieux affiché est à ${moinsCher.a.prix} € (${decrire(moinsCher)}). En dessous, ce serait suspect ou un accessoire, je ne vous le conseille pas.`, reco: moinsCher.a };
    if (/(top ?3|trois meilleur|3 meilleur|classement.*prix|rapport qualite)/.test(q))
      return { texte: 'Voici les 3 meilleurs rapports qualité-prix des annonces affichées, prix aberrants écartés (médiane '
        + Math.round(mediane) + ' €) :' + texteTop3, reco: top3[0]?.a || meilleur.a, top3: top3.map(n => n.a) };
    if (/(meilleure affaire|bonne affaire|affaire)/.test(q))
      return { texte: affaire.marge > 0
        ? `La meilleure affaire : ${decrire(affaire)}, à ${affaire.a.prix} €, soit environ ${Math.round(affaire.marge)} € sous la référence de marché.` + texteTop3
        : `La plus intéressante niveau prix : ${decrire(affaire)}, à ${affaire.a.prix} €. Je reste sur la médiane des annonces affichées pour chiffrer l'écart.` + texteTop3, reco: affaire.a };
    if (/(rapport qualite|qualite prix|vaut le coup|rentable)/.test(q))
      return { texte: `Meilleur rapport qualité-prix : ${decrire(rapport)}, pour ${rapport.a.prix} €. Pas forcément le plus puissant, mais c’est celui qui en donne le plus pour votre argent ici.` + texteTop3, reco: rapport.a, top3: top3.map(n => n.a) };
    if (/(jouer|gaming|jeu|jeux|fps)/.test(q)) {
      const n = [...notes].sort((x, y) => y.perf - x.perf || x.a.prix - y.a.prix)[0];
      return { texte: n.traits.some((x) => /Hz|QHD|4K|OLED|IPS/.test(x))
        ? `Pour jouer, je prendrais celui-ci : ${decrire(n)}, à ${n.a.prix} €. La fluidité et la dalle comptent le plus, et c'est le mieux équipé des annonces affichées.`
        : `Pour jouer, les annonces affichées ne donnent pas assez de détails (Hz, résolution…) pour trancher honnêtement. Le mieux placé quand même : ${decrire(n)}, à ${n.a.prix} €.`, reco: n.a };
    }
    if (/(travailler|bureau|bureautique|teletravail|bosser)/.test(q)) {
      const n = [...notes].filter((x) => x.a.prix <= mediane * 1.4)
        .sort((x, y) => y.total - x.total)[0] || rapport;
      return { texte: `Pour travailler, pas besoin du plus cher : ${decrire(n)}, à ${n.a.prix} €. Confortable et prix raisonnable parmi les annonces affichées.`, reco: n.a };
    }
    if (/(compare|comparer| ou |versus| vs )/.test(q)) {
      const distincts = [];
      for (const n of [...notes].sort((x, y) => y.total - x.total)) {
        const cle = sansAccD(n.a.titre).split(' ').slice(0, 3).join(' ');
        if (!distincts.some((d) => d.cle === cle)) distincts.push({ cle, n });
        if (distincts.length >= 2) break;
      }
      if (distincts.length < 2) return { texte: "Je n'ai qu'un modèle comparable dans les annonces affichées, pas assez pour une vraie comparaison.", reco: meilleur.a };
      const [x, y] = distincts.map((d) => d.n);
      return { texte: `Entre les deux : « ${x.a.titre} » (${decrire(x)}, ${x.a.prix} €) contre « ${y.a.titre} » (${decrire(y)}, ${y.a.prix} €). Je choisirais le premier, plus complet pour son prix.`, reco: x.a };
    }
    // Classement performance de base des modèles présents dans les annonces.
    const parModele = new Map();
    for (const n of notes) {
      const cle = sansAccD(n.a.titre).replace(/[^a-z0-9 ]/g, ' ').split(' ')
        .filter(w => w.length >= 2 && !['ecran','gaming','console','occasion','etat','bon','tres','avec','pour'].includes(w))
        .slice(0, 4).join(' ') || 'modèle non précisé';
      const cur = parModele.get(cle);
      if (!cur || n.perf > cur.perf) parModele.set(cle, { cle, perf: n.perf, prixMin: Math.min(cur?.prixMin ?? 1e9, n.a.prix), traits: n.traits });
      else cur.prixMin = Math.min(cur.prixMin, n.a.prix);
    }
    const classement = [...parModele.values()].sort((x, y) => y.perf - x.perf || x.prixMin - y.prixMin).slice(0, 5);
    const texteClassement = classement.length > 1
      ? ' Classement performance de base des modèles présents : ' + classement.map((m, i) =>
          `${i + 1}. ${m.cle}${m.traits.length ? ' (' + m.traits.join(', ') + ')' : ''} dès ${m.prixMin} €`).join(' · ') + '.'
      : '';
    // Lequel est le meilleur ? (défaut)
    if (!meilleur.traits.length && notes.length < 3)
      return { texte: "Données insuffisantes dans les annonces affichées pour dire lequel est le meilleur sans inventer. Je vous montre le moins cher sérieux, le choix le plus sûr avec les informations disponibles.", reco: moinsCher.a };
    return { texte: `Le meilleur des annonces affichées : ${decrire(meilleur)}, à ${meilleur.a.prix} €. C'est le plus complet à prix cohérent ; le moins cher sérieux est à ${moinsCher.a.prix} € si vous préférez économiser.` + texteTop3 + texteClassement, reco: meilleur.a, top3: top3.map(n => n.a) };
  }
  function carteReco(a) {
    if (!a) return '';
    return `<div class="demande-reco"><article class="carte" data-url-annonce="${escD(a.url)}" tabindex="0" role="button" aria-label="Voir en grand : ${escD(a.titre)}">
      <div class="photo-zone">${a.photo ? `<img src="${escD(a.photo)}" alt="${escD(a.titre)}" referrerpolicy="no-referrer">` : '<span class="sans-photo">Pas de photo</span>'}
      <span class="badge-plateforme">${escD(a.plateforme || '')}</span></div>
      <div class="corps"><div class="prix-ligne"><span class="prix">${escD(a.prix)} €</span></div>
      <p class="titre">${escD(a.titre)}</p></div></article></div>`;
  }
  /* 3.0.2 : conversation Demander à Searchee AI.
     Conseil d'achat argumenté : réponse locale immédiate depuis les
     annonces affichées, puis enrichissement web multi-sources
     (avis/tests, prix, compatibilité) en arrière-plan. Questions de
     suivi comprises grâce au contexte gardé (dernière reco, budget,
     usage). Aucune clé, aucun compte : tout reste sur l'appareil,
     seules les requêtes web de vérification partent, comme le reste
     de Searchee. Si le web est bloqué, on le dit, on n'invente rien. */
  const contexteDemande = { reco: null, question: '', historique: [] };
  function piegesPour(a, annonces) {
    const pieges = [];
    const titre = sansAccD(a?.titre || '');
    if (/ps5|playstation|xbox|switch|console/.test(titre))
      pieges.push('Console : vérifiez le lecteur de disque ou la version digitale, la manette incluse, le compte non banni, et testez-la allumée.');
    if (/iphone|samsung|galaxy|pixel|telephone|smartphone/.test(titre))
      pieges.push('Téléphone : état batterie, écran d’origine, Face ID/empreinte, et IMEI non bloqué.');
    if (/ecran|moniteur/.test(titre))
      pieges.push('Écran : pixels morts, rétroéclairage homogène, câbles et pied inclus.');
    if (/velo/.test(titre))
      pieges.push('Vélo : numéro de cadre, facture, freins et transmission à tester sur place.');
    const prix = (annonces || []).map(x => x.prix).filter(x => x > 0)
      .sort((x, y) => x - y);
    if (a && prix.length >= 4 && a.prix < prix[Math.floor(prix.length / 2)] * 0.5)
      pieges.push('Prix très bas par rapport aux autres annonces : méfiance, restez sur le paiement sécurisé de la plateforme.');
    pieges.push('Ne payez jamais hors plateforme, et vérifiez l’objet avant de payer en main propre.');
    return pieges;
  }
  function pourQui(a) {
    const s = traitsDemande(a || {});
    if (s.traits.some(x => /Hz|OLED|QHD|4K/.test(x)))
      return 'Pour qui : joueur ou usage exigeant, c’est là que ses caractéristiques servent vraiment.';
    if ((a?.prix || 0) > 0 && a.prix <= 80)
      return 'Pour qui : petit budget ou premier équipement, sans prendre un gros risque.';
    return 'Pour qui : usage courant et durable, si l’état annoncé est réel.';
  }
  async function enrichirWeb(question, reco) {
    const M = window.SearcheeMoteur;
    if (!M?.rechercheWebIA || !reco) return '';
    const modele = M.nomModeleExact ? M.nomModeleExact(reco, '') : null;
    const nom = (modele?.nom || reco.titre || '').trim();
    if (!nom) return '';
    try {
      const [avis, web] = await Promise.all([
        M.chercherAvisModele ? M.chercherAvisModele(modele) : null,
        M.rechercheWebIA('"' + nom + '" prix compatibilité avis',
          { onglet: true }),
      ]);
      const morceaux = [];
      if (avis?.avis?.length) {
        morceaux.push('<p><strong>Ce que disent les tests sur internet</strong> ('
          + avis.sourcesLues + ' source' + (avis.sourcesLues > 1 ? 's' : '')
          + ' de recherche lue' + (avis.sourcesLues > 1 ? 's' : '') + ') :</p><ul>'
          + avis.avis.map(av => '<li><a href="' + escD(av.url)
            + '" target="_blank" rel="noopener">' + escD(av.source) + '</a>'
            + (av.note ? ' — note lue : ' + escD(av.note) : '')
            + ' : ' + escD(av.extrait.slice(0, 200)) + '</li>').join('')
          + '</ul>');
      }
      const prixWeb = [...new Set((web?.resultats || [])
        .flatMap(r => [...String(r.extrait || '').matchAll(/(\d{2,5}(?:[.,]\d{2})?)\s*€/g)]
          .map(m => parseFloat(m[1].replace(',', '.'))))
        .filter(x => x >= 10 && x <= 10000))].sort((x, y) => x - y);
      if (prixWeb.length >= 2)
        morceaux.push('<p>Prix vus sur internet pour ce modèle : de '
          + Math.round(prixWeb[0]) + ' € à '
          + Math.round(prixWeb[prixWeb.length - 1])
          + ' € (extraits de recherche, à confirmer sur les pages).</p>');
      if (!morceaux.length)
        return '<p class="demande-aide">Vérification internet impossible cette fois '
          + '(recherche web bloquée ou rien de fiable) : je reste sur les annonces affichées, sans rien inventer.</p>';
      return morceaux.join('');
    } catch {
      return '<p class="demande-aide">Vérification internet impossible cette fois : je reste sur les annonces affichées.</p>';
    }
  }
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.demande-searchee').forEach((bloc) => {
      const form = bloc.querySelector('.demande-form');
      const champ = bloc.querySelector('.demande-champ');
      const zone = bloc.querySelector('.demande-reponse');
      const poser = async (question) => {
        const annonces = window.SearcheeAnnoncesPrincipales
          ? window.SearcheeAnnoncesPrincipales()
          : (window.SearcheeAnnoncesVisibles ? window.SearcheeAnnoncesVisibles() : []);
        // Suivi de conversation : « et moins cher ? », « les pièges ? »…
        const q = sansAccD(question);
        // 4.7.3 : écart réel des modèles. Hors Plus, Searchee-0.1
        // basique (aucun web, aucun piège/analyse) ; Searchee-2 Plus
        // garde l'analyse argumentée + vérification internet.
        const plus = !!window.SearcheePlus?.estPlus?.();
        let r;
        if (!plus && window.SearcheeAI?.repondre) {
          r = await window.SearcheeAI.repondre(question, { visibles: annonces });
        } else if (contexteDemande.reco && /(piege|risque|attention|arnaque|verifier)/.test(q)) {
          r = { texte: 'Les pièges à éviter pour celui-ci : '
            + piegesPour(contexteDemande.reco, annonces).join(' '),
            reco: contexteDemande.reco };
        } else if (contexteDemande.reco && /(pour qui|pour moi|adapt)/.test(q)) {
          r = { texte: pourQui(contexteDemande.reco), reco: contexteDemande.reco };
        } else {
          r = repondreDemande(question, annonces);
        }
        contexteDemande.reco = r.reco || contexteDemande.reco;
        contexteDemande.question = question;
        contexteDemande.historique.push({ question, reco: r.reco?.titre || '' });
        if (contexteDemande.historique.length > 12)
          contexteDemande.historique.shift();
        const suivi = '<div class="demande-rapides demande-suivi">'
          + (plus ? ['Et moins cher ?', 'Pour qui ?', 'Les pièges à éviter ?',
             'Comparez les modèles présents', 'Meilleure affaire ?']
             : ['Et moins cher ?'])
            .map(s => '<button type="button" data-suivi="' + escD(s) + '">'
              + escD(s) + '</button>').join('') + '</div>';
        const bulle = document.createElement('div');
        bulle.className = 'demande-echange';
        bulle.innerHTML = '<p class="demande-question">' + escD(question) + '</p>'
          + '<p>' + escD(r.texte) + '</p>'
          + (plus && r.reco ? '<p>' + escD(pourQui(r.reco)) + '</p>' : '')
          + carteReco(r.reco)
          + (plus ? '<div class="demande-web"><p class="demande-aide">Searchee-2 vérifie sur internet (avis, prix, compatibilité)…</p></div>'
                  : '<div class="demande-web"><p class="demande-aide">Searchee-0.1 gratuit : réponse basique, sans vérification internet.</p></div>')
          + suivi;
        zone.appendChild(bulle);
        bulle.querySelectorAll('[data-suivi]').forEach((b) =>
          b.addEventListener('click', () => poser(b.dataset.suivi)));
        bulle.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        if (plus) {
          const webHtml = await enrichirWeb(question, r.reco);
          const zoneWeb = bulle.querySelector('.demande-web');
          if (zoneWeb) zoneWeb.innerHTML = webHtml;
        }
      };
      bloc.querySelectorAll('[data-demande]').forEach((b) =>
        b.addEventListener('click', () => poser(b.dataset.demande)));
      form?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (champ.value.trim()) { poser(champ.value.trim()); champ.value = ''; }
      });
    });
  });
  window.SearcheeDemande = { repondreDemande, piegesPour, pourQui, contexteDemande };

  if (mouvementReduit) return;
  /* Vraie ouverture seulement : Bonjour prénom 3,5 s. Navigation
     interne vers Recherche, retour depuis une autre appli/onglet du
     téléphone (reprise, WebView recréée, icône relancée) : petite
     animation courte, sans Bonjour. Sur Android, seule l'ouverture
     froide explicite (?ouverture=1, posée par MainActivity quand
     savedInstanceState est nul) déclenche le Bonjour ; toute reprise
     (?reprise=1 ou aucun drapeau avec le pont Android) ne le rejoue
     jamais, même si sessionStorage a été effacé en arrière-plan. */
  if (!/(^|\/)index\.html$/.test(location.pathname) && location.pathname !== '/') return;
  let dejaOuvert = false;
  try { dejaOuvert = sessionStorage.getItem('searchee-ouverture') === '1'; } catch {}
  const referrerInterne = /(index|messagerie|annonces-du-jour|analyser|remplir|popup)\.html/.test(document.referrer || '');
  const parametres = new URLSearchParams(location.search || '');
  const reprise = parametres.get('reprise') === '1';
  const ouvertureNative = parametres.get('ouverture') === '1';
  const dansAppAndroid = !!window.SearcheeAndroid;
  const ouvertureApp = !dejaOuvert && !referrerInterne && !reprise
    && (ouvertureNative || !dansAppAndroid);
  try { sessionStorage.setItem('searchee-ouverture', '1'); } catch {}
  const splash = document.createElement("div");
  splash.className = "searchee-splash" + (ouvertureApp ? "" : " searchee-splash-court");
  splash.setAttribute("aria-hidden", "true");
  let salutation = '';
  try { salutation = window.SearcheeI18n?.salutation?.() || ''; } catch {}
  if (!salutation) { try {
    const nom = JSON.parse(localStorage.getItem('searchee-reglages') || '{}').nom;
    if (nom?.trim()) salutation = 'Bonjour ' + nom.trim().split(/\s+/)[0];
  } catch {} }
  splash.innerHTML = "<span>S</span>" +
    (ouvertureApp && salutation ? `<p class="splash-bonjour">${salutation.replace(/[&<>"]/g, '')}</p>` : '');
  const afficherSplash = () => {
    document.body.prepend(splash);
    setTimeout(() => splash.remove(), ouvertureApp ? 3600 : 720);
  };
  if (document.readyState === 'loading')
    document.addEventListener("DOMContentLoaded", afficherSplash, { once: true });
  else afficherSplash();

  const vus = new WeakSet();
  const observateur = "IntersectionObserver" in window
    ? new IntersectionObserver((entrees) => {
        for (const e of entrees) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("visible");
          observateur.unobserve(e.target);
        }
      }, { rootMargin: "0px 0px -6% 0px", threshold: 0.04 })
    : null;

  function compterPrix(el) {
    if (vus.has(el)) return;
    vus.add(el);
    const texte = el.textContent || "";
    const m = texte.match(/^([\d\s\u202f]+(?:[.,]\d+)?)\s*€$/);
    if (!m) return;
    const cible = parseFloat(m[1].replace(/[\s\u202f]/g, "").replace(",", "."));
    if (!Number.isFinite(cible) || cible <= 0 || cible > 100000) return;
    const debut = performance.now(), duree = 620;
    const pas = (t) => {
      const k = Math.min(1, (t - debut) / duree);
      const doux = 1 - Math.pow(1 - k, 3);
      const valeur = cible * doux;
      el.textContent = (Number.isInteger(cible)
        ? Math.round(valeur).toLocaleString("fr-FR")
        : valeur.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })) + " €";
      if (k < 1) requestAnimationFrame(pas);
      else el.textContent = texte;
    };
    requestAnimationFrame(pas);
  }

  function preparer(racine) {
    if (!racine || racine.nodeType !== 1) return;
    const blocs = racine.matches?.(".categorie,.groupe-modele,.bloc-pepites,.section-accueil,.jour-section-interet,.description-produit")
      ? [racine]
      : [...racine.querySelectorAll(".categorie,.groupe-modele,.bloc-pepites,.section-accueil,.jour-section-interet,.description-produit")];
    for (const b of blocs) {
      if (vus.has(b)) continue;
      vus.add(b);
      if (observateur && b.getBoundingClientRect().top > innerHeight * 0.92) {
        b.classList.add("reveal");
        observateur.observe(b);
      }
    }
    racine.querySelectorAll?.(".carte img").forEach((img) => {
      if (img.complete && img.naturalWidth) img.classList.add("chargee");
      else { img.addEventListener("load", () => img.classList.add("chargee"), { once: true });
             img.addEventListener("error", () => img.classList.add("chargee"), { once: true }); }
    });
    const prix = racine.matches?.(".prix,.prix-neuf-gros")
      ? [racine] : [...racine.querySelectorAll(".prix,.prix-neuf-gros")].slice(0, 24);
    prix.forEach(compterPrix);
  }

  // Ondulation douce au tap/clic sur les boutons (jamais bloquante).
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("button,.acheter,.bouton-rechercher,.menu-entree,.chip");
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect();
    if (!r.width) return;
    const o = document.createElement("span");
    o.className = "ondulation";
    const d = Math.max(r.width, r.height);
    o.style.width = o.style.height = d + "px";
    o.style.left = (e.clientX - r.left - d / 2) + "px";
    o.style.top = (e.clientY - r.top - d / 2) + "px";
    b.appendChild(o);
    setTimeout(() => o.remove(), 600);
  }, { passive: true });

  document.addEventListener("DOMContentLoaded", () => {
    preparer(document.body);
    new MutationObserver((mutations) => {
      for (const mu of mutations)
        for (const noeud of mu.addedNodes)
          if (noeud.nodeType === 1) preparer(noeud);
    }).observe(document.body, { childList: true, subtree: true });
  }, { once: true });
})();
