// Prix par état + avis sur le prix demandé sur place.
// Calculé depuis les annonces du moteur (/api/recherche), aucune IA.
//
// Règles simples, assumées :
// 1. On garde les annonces avec un prix, on écarte les prix aberrants
//    (moins de 35 % ou plus de 300 % du prix médian, comme le moteur).
// 2. Prix habituel = médiane des prix restants.
// 3. Par état : si au moins 5 annonces disent leur état, prix = médiane
//    de ces annonces-là (source "annonces"). Sinon estimation depuis le
//    prix habituel avec les coefficients ci-dessous (source "estimation").
// 4. La grille est forcée décroissante : neuf ≥ comme neuf ≥ très bon
//    état ≥ bon état ≥ mauvais état (un état meilleur ne peut pas être
//    affiché moins cher qu'un état moins bon à cause d'un petit échantillon).

export const ETATS = [
  { id: 'neuf', nom: 'Neuf', coef: 1.35 },
  { id: 'comme-neuf', nom: 'Comme neuf', coef: 1.15 },
  { id: 'tres-bon', nom: 'Très bon état', coef: 1.0 },
  { id: 'bon', nom: 'Bon état', coef: 0.8 },
  { id: 'mauvais', nom: 'Mauvais état', coef: 0.5 },
];

const sansAccents = (s = '') =>
  String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// Traduit l'état écrit par chaque site (Vinted, eBay, Reverb…) en un de nos 5 états.
export function normaliserEtat(etatBrut) {
  const e = sansAccents(etatBrut);
  if (!e) return null;
  // Français, anglais, italien, espagnol, allemand, néerlandais :
  // les sources du moteur écrivent l'état dans leur langue.
  if (/neuf avec etiquette|neuf sans etiquette|^neuf$|new with|brand new|^new$|sealed|mint|nuovo con|nuevo con|neu mit|nieuw met/.test(e)) return 'neuf';
  if (/comme neuf|like new|open box|excellent|parfait etat|come nuovo|como nuevo|wie neu|zo goed als nieuw|reconditionne|ricondizionato|refurbished/.test(e)) return 'comme-neuf';
  if (/tres bon|very good|ottimo|muy buen|sehr gut|zeer goed/.test(e)) return 'tres-bon';
  if (/satisfaisant|mauvais|fair|poor|pour pieces|a reparer|defaut|discreto|acceptable|akzeptabel/.test(e)) return 'mauvais';
  if (/bon etat|^bon$|good|used|occasion|pre-owned|preowned|buono|buen estado|^gut$|goede staat|etat correct|testee/.test(e)) return 'bon';
  return null;
}

const mediane = (nums) => {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const arrondi = (n) => (n == null ? null : Math.max(1, Math.round(n)));

// prixHabituelRef : celui du moteur, quand on l'a, pour que la grille
// reste cohérente avec le prix habituel affiché dans les résultats.
export function grillePrix(annonces = [], { prixHabituelRef = null } = {}) {
  const avecPrix = annonces.filter((a) => a && typeof a.prix === 'number' && a.prix > 0);
  if (!avecPrix.length)
    return { prixHabituel: null, mefianceSous: null, nbAnnonces: 0, grille: ETATS.map((e) => ({ ...e, prix: null, nb: 0, source: null })) };

  const med0 = mediane(avecPrix.map((a) => a.prix));
  const serieuses = avecPrix.filter((a) => a.prix >= med0 * 0.35 && a.prix <= med0 * 3);
  const prixHabituel = prixHabituelRef > 0 ? arrondi(prixHabituelRef) : arrondi(mediane(serieuses.map((a) => a.prix)));

  const grille = ETATS.map((etat) => {
    const prixEtat = serieuses
      .filter((a) => normaliserEtat(a.etat) === etat.id)
      .map((a) => a.prix);
    if (prixEtat.length >= 5)
      return { ...etat, prix: arrondi(mediane(prixEtat)), nb: prixEtat.length, source: 'annonces' };
    return { ...etat, prix: arrondi(prixHabituel * etat.coef), nb: prixEtat.length, source: 'estimation' };
  });
  // Décroissance forcée, du meilleur état vers le moins bon.
  for (let i = 1; i < grille.length; i++)
    if (grille[i].prix > grille[i - 1].prix) grille[i].prix = grille[i - 1].prix;

  return {
    prixHabituel,
    mefianceSous: arrondi(prixHabituel * 0.35),
    nbAnnonces: serieuses.length,
    grille,
  };
}

// Avis simple sur le prix demandé sur place, par rapport à l'état choisi
// (ou au prix habituel si l'état n'est pas précisé).
export function avisPrixDemande(prixDemande, grilleResultat, etatId = null) {
  const ref =
    grilleResultat?.grille?.find((g) => g.id === etatId)?.prix ??
    grilleResultat?.prixHabituel ??
    null;
  if (!prixDemande || prixDemande <= 0 || !ref)
    return { verdict: null, texte: null, reference: ref, ecartPourcent: null };
  const ratio = prixDemande / ref;
  const ecartPourcent = Math.round((ratio - 1) * 100);
  let verdict, texte;
  if (ratio < 0.35) {
    verdict = 'mefiance';
    texte = 'Très en dessous du prix habituel : vérifie bien l’objet et le vendeur avant de payer.';
  } else if (ratio <= 0.8) {
    verdict = 'bonne-affaire';
    texte = 'Bonne affaire : nettement sous le prix habituel en occasion.';
  } else if (ratio <= 1.05) {
    verdict = 'prix-normal';
    texte = 'Prix normal pour de l’occasion.';
  } else if (ratio <= 1.3) {
    verdict = 'un-peu-cher';
    texte = 'Un peu cher par rapport aux annonces : ça se négocie.';
  } else {
    verdict = 'cher';
    texte = 'Cher : on trouve nettement moins cher en ligne.';
  }
  return { verdict, texte, reference: ref, ecartPourcent };
}
