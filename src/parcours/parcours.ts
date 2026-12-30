import { controler, type Anomalie } from "@/repartition/anomalies";
import { SEUIL_SOLDE, parametresDe } from "@/repartition/annees";
import { tauxAvancement } from "@/repartition/avancement";
import { formaterEuros, formaterParts } from "@/repartition/euros";
import {
  moitiePossible,
  partDuSoldeDe,
  partsDesEnfants,
  prelevementsDejaPrisDe,
  repartir,
  surplusDeParts,
  versementSigne,
  type Conjoint,
  type RepartitionRetenue,
  type Resultat,
  type Situation,
} from "@/repartition/repartir";
import {
  ETAPES,
  MONTANTS,
  ORDRE,
  TITRES,
  etapeParId,
  lireMontant,
  provenanceMontant,
  sociauxNonDemandes,
  type DefinitionMontant,
  type Etape,
} from "./catalogue";
import { lireEuros, type Index, type Paire, type PosteSocial, type Saisie } from "./saisie";

export { ORDRE, TITRES, type Etape };

/** Les étapes que ce foyer parcourt. Les deux parcours ont les mêmes étapes, sauf Documents. */
export function etapesDe(saisie: Saisie): Etape[] {
  return ETAPES.filter((etape) => etape.visible?.(saisie) ?? true).map((etape) => etape.id);
}

export function nomAffiche(saisie: Saisie, index: Index): string {
  return saisie.prenoms[index].trim() || `Déclarant ${index + 1}`;
}

export function prenomsAffiches(saisie: Saisie): Paire<string> {
  return [nomAffiche(saisie, 0), nomAffiche(saisie, 1)];
}

export type Controle = { valeurs: Paire<number>; reste: number; valide: boolean };

/** Deux champs qui doivent faire un total. Vides, ils valent 0. */
export function controlerRepartition(parts: Paire<string>, total: number): Controle {
  const gauche = lireEuros(parts[0]);
  const droite = lireEuros(parts[1]);
  if (gauche === null || droite === null) {
    return { valeurs: [gauche ?? 0, droite ?? 0], reste: Number.NaN, valide: false };
  }
  return {
    valeurs: [gauche, droite],
    reste: total - gauche - droite,
    valide: gauche + droite === total,
  };
}

/**
 * Au-delà d'une part de plus, les parts de chacun dépendent du nombre d'enfants à sa charge :
 * il faut le demander. En dessous, le partage suffit si toutes ces parts viennent d'enfants à charge.
 */
export function doitCompterLesEnfants(saisie: Saisie): boolean {
  const surplus = surplusDeParts(saisie.parts);
  return surplus > 1 || !Number.isInteger(surplus * 2) || (surplus > 0 && saisie.charges !== null);
}

/** Parts de plus que donnent au foyer les enfants et les demi-parts indiqués. */
export function surplusIndique(saisie: Saisie): number {
  const [un, deux] = saisie.charges ?? [SANS_ENFANT, SANS_ENFANT];
  return (
    partsDesEnfants({ exclusifs: un.exclusifs + deux.exclusifs, alternes: un.alternes + deux.alternes }) +
    (saisie.demiParts[0] + saisie.demiParts[1]) / 2
  );
}

export const SANS_ENFANT = { exclusifs: 0, alternes: 0 };

/** Parts au-delà d'une que chacun aurait eues en déclarant séparément. */
export function partsEnfants(saisie: Saisie): Paire<number> {
  const surplus = surplusDeParts(saisie.parts);
  if (doitCompterLesEnfants(saisie)) {
    const charges = saisie.charges;
    return charges
      ? [
          partsDesEnfants(charges[0]) + saisie.demiParts[0] / 2,
          partsDesEnfants(charges[1]) + saisie.demiParts[1] / 2,
        ]
      : [0, 0];
  }
  if (Array.isArray(saisie.enfants)) {
    return saisie.enfants;
  }
  if (saisie.enfants === 0) {
    return [surplus, 0];
  }
  if (saisie.enfants === 1) {
    return [0, surplus];
  }
  return moitiePossible(saisie.parts) ? [surplus / 2, surplus / 2] : [0, 0];
}

export function capitauxMobiliersDe(saisie: Saisie) {
  return postesDe(saisie.capitauxMobiliersPostes, saisie.capitauxMobiliers);
}

/** Au-delà de cet écart sur le versement, l'attribution des revenus de capitaux mobiliers compte. */
const ECART_SANS_EFFET = 2;

/**
 * Quand l'impôt sur ces revenus et le prélèvement de la banque s'annulent, le partage par moitié revient au même
 * que n'importe quelle attribution. Le versement est recalculé pour chaque cas et chaque méthode, pas supposé.
 * `null` si l'attribution compte, si le prélèvement n'est pas connu, ou si un débit a été fait sur un autre compte.
 */
export function moitieSansEffet(saisie: Saisie): { impot: number; credit: number; ecart: number } | null {
  const { forfaitaireLu } = situationDe(saisie);
  const total = saisie.capitauxMobiliers;
  if (total <= 0 || !forfaitaireLu || saisie.capitauxMobiliersPostes.some((poste) => poste.debitBanque !== undefined)) {
    return null;
  }
  const versements = (["prorataDeLImpotIndividuel", "bonusPartage", "prorataDesRevenus"] as const).map((methode) =>
    ([0, 1, "moitie"] as const).map((pour) => {
      const poste = { id: "essai", libelle: "", montant: String(total), pour };
      return versementSigne(repartir(situationDe({ ...saisie, capitauxMobiliersPostes: [poste] }, methode)).reequilibrage);
    }),
  );
  const ecart = Math.max(...versements.map((cas) => Math.max(...cas) - Math.min(...cas)));
  const impot = forfaitaireLu.impot ?? Math.round(total * 0.128);
  const credit = forfaitaireLu.credit ?? impot;
  return ecart <= ECART_SANS_EFFET && Math.abs(impot - credit) <= ECART_SANS_EFFET ? { impot, credit, ecart } : null;
}

/** Part de chaque déclarant pour un montant attribuable. */
export function valeursMontant(saisie: Saisie, montant: DefinitionMontant): Paire<number> {
  if (montant.horsVersement?.(saisie)) {
    return [0, 0];
  }
  const lecture = lireMontant(saisie, montant);
  if (lecture.lignes) {
    return postesDe(lecture.lignes, lecture.total).parDeclarant;
  }
  return controlerRepartition(lecture.parts ?? ["", ""], lecture.total).valeurs;
}

export type LignePromptMontant = {
  libelle: string;
  valeurs: Paire<number>;
  provenance: Paire<string>;
};

/** Lignes du texte de vérification qui viennent d'un montant attribuable, dans l'ordre du groupe. */
export function lignesPromptMontants(saisie: Saisie, groupe: DefinitionMontant["groupePrompt"]): LignePromptMontant[] {
  return MONTANTS.filter((montant) => montant.groupePrompt === groupe).map((montant) => ({
    libelle: montant.libellePrompt,
    valeurs: valeursMontant(saisie, montant),
    provenance: provenanceMontant(saisie, montant),
  }));
}

export type LigneFoyerMontant = { libelle: string; valeur: number; champ: DefinitionMontant["cleTotal"] };

/** Part des dons versée après le relèvement du plafond, pour le texte de vérification. */
export function lignePromptDons(saisie: Saisie): LignePromptMontant[] {
  return dateDesDonsUtile(saisie)
    ? [
        {
          libelle: `dont dons aux personnes en difficulté faits à partir du ${dateReleveDons(saisie)}`,
          valeurs: donsReleves(saisie),
          provenance: ["attribué par l'utilisateur", "attribué par l'utilisateur"],
        },
      ]
    : [];
}

/** Totaux de foyer cités dans le texte de vérification (prélèvement, acomptes, prélèvements sociaux). */
export function lignesFoyerMontants(saisie: Saisie): LigneFoyerMontant[] {
  return MONTANTS.filter((montant) => montant.ligneFoyer !== undefined)
    .sort((a, b) => (a.ordreFoyer ?? 0) - (b.ordreFoyer ?? 0))
    .map((montant) => ({
      libelle: montant.ligneFoyer ?? "",
      valeur: montant.horsVersement?.(saisie) ? 0 : lireMontant(saisie, montant).total,
      champ: montant.cleTotal,
    }));
}

export type BlocRecap = { titre: string; lignes: [string, string][] };

/** Blocs de « Vos réponses », dans l'ordre du récapitulatif (pas celui des étapes). */
export function recapsDe(saisie: Saisie, prenoms: Paire<string>, vues: ReadonlySet<Etape>): BlocRecap[] {
  const parDeclarant = (valeurs: Paire<number>): [string, string][] => [
    [prenoms[0], formaterEuros(valeurs[0])],
    [prenoms[1], formaterEuros(valeurs[1])],
  ];
  const blocs: { rang: number; titre: string; lignes: [string, string][] }[] = [];
  const ajouter = (rang: number, titre: string, lignes: [string, string][]) => blocs.push({ rang, titre, lignes });

  for (const etape of ETAPES) {
    if (etape.recap === null || etape.recapRang === undefined || !vues.has(etape.id)) {
      continue;
    }
    const titre = etape.titreRecap ?? etape.titre;
    const rang = etape.recapRang;
    if (etape.recap === "documents" && saisie.avis) {
      ajouter(rang, titre, [
        ["Avis", "✓"],
        ["Déclaration", saisie.declaration ? "✓" : "—"],
      ]);
    }
    if (etape.recap === "declarants" && saisie.prenoms[0] && saisie.prenoms[1]) {
      ajouter(rang, titre, [
        ["Déclarant 1", prenoms[0]],
        ["Déclarant 2", prenoms[1]],
      ]);
    }
    if (etape.recap === "foyer") {
      ajouter(rang, titre, [
        ["Revenus", String(saisie.annee)],
        ["Parts", saisie.parts >= 2 ? saisie.parts.toLocaleString("fr-FR") : "à indiquer"],
        ["Impôt", saisie.impotFoyer === null ? "à calculer" : formaterEuros(saisie.impotFoyer)],
      ]);
    }
    if (etape.recap === "enfants" && saisie.parts > 2 && (saisie.enfantsSeuls || saisie.charges !== null)) {
      const parts = partsEnfants(saisie);
      ajouter(rang, titre, [
        [prenoms[0], parts[0].toLocaleString("fr-FR")],
        [prenoms[1], parts[1].toLocaleString("fr-FR")],
      ]);
    }
    if (etape.recap === "revenus") {
      ajouter(rang, titre, parDeclarant([saisie.salaires[0] + saisie.bnc[0], saisie.salaires[1] + saisie.bnc[1]]));
      if (saisie.exoneres[0] + saisie.exoneres[1] > 0) {
        // Entre l'épargne (60) et la CSG (80), comme avant la table.
        ajouter(70, "Revenus exonérés", parDeclarant(saisie.exoneres));
      }
    }
    if (etape.recap === "epargne") {
      ajouter(rang, titre, parDeclarant(saisie.per));
    }
    if (etape.recap === "montant" && etape.montant) {
      const montant = lireMontant(saisie, etape.montant);
      if (etape.montant.horsVersement?.(saisie) && montant.total > 0) {
        ajouter(rang, titre, [
          ["L'administration les calcule et ne les demande pas", formaterEuros(montant.total)],
        ]);
      } else if (montant.total > 0) {
        ajouter(rang, titre, lignesRecapMontant(montant, parDeclarant));
      }
    }
    if (etape.recap === "compte" && saisie.compte !== null) {
      ajouter(rang, titre, [
        ["", nomCompte(saisie.compte, prenoms)],
        ...(saisie.avance > 0 && saisie.compteAvance !== null
          ? [["Avance sur réductions et crédits d'impôt", nomCompte(saisie.compteAvance, prenoms)] as [string, string]]
          : []),
      ]);
    }
    if (etape.recap === "anterieurs" && saisie.reequilibragesAnterieurs.some((montant) => montant > 0)) {
      ajouter(rang, titre, parDeclarant(saisie.reequilibragesAnterieurs));
    }
  }
  return blocs.sort((a, b) => a.rang - b.rang).map(({ titre, lignes }) => ({ titre, lignes }));
}

function nomCompte(compte: "commun" | Index, prenoms: Paire<string>): string {
  return compte === "commun" ? "Compte joint" : `${prenoms[compte]}, compte personnel`;
}

function lignesRecapMontant(
  montant: ReturnType<typeof lireMontant>,
  parDeclarant: (valeurs: Paire<number>) => [string, string][],
): [string, string][] {
  if (montant.lignes) {
    const postes = postesDe(montant.lignes, montant.total);
    return postes.valide ? parDeclarant(postes.parDeclarant) : [["À répartir", formaterEuros(montant.total)]];
  }
  const controle = controlerRepartition(montant.parts ?? ["", ""], montant.total);
  return controle.valide ? parDeclarant(controle.valeurs) : [["À répartir", formaterEuros(montant.total)]];
}

/** Des lignes rattachées chacune à un déclarant ou aux deux, qui doivent faire `total`. */
export function postesDe(
  postes: PosteSocial[],
  total: number,
): { parDeclarant: Paire<number>; somme: number; valide: boolean } {
  const parDeclarant: Paire<number> = [0, 0];
  // Un total ramené à 0 ne laisse rien à répartir : les lignes, masquées, ne doivent ni bloquer ni compter.
  if (total === 0) {
    return { parDeclarant, somme: 0, valide: true };
  }
  let somme = 0;
  let valide = true;
  for (const poste of postes) {
    const montant = lireEuros(poste.montant);
    if (montant === null) {
      valide = false;
      continue;
    }
    somme += montant;
    if (montant > 0 && poste.pour === null) {
      valide = false;
    } else if (poste.pour === "moitie") {
      parDeclarant[0] += montant / 2;
      parDeclarant[1] += montant / 2;
    } else if (poste.pour !== null) {
      parDeclarant[poste.pour] += montant;
    }
  }
  return { parDeclarant, somme, valide: valide && somme === total };
}

/** Ce qui empêche de quitter l'étape, en une phrase ; null si rien. */
export function blocageDe(saisie: Saisie, id: Etape): string | null {
  const etape = etapeParId(id);
  switch (etape.blocage) {
    case "introduction":
      return saisie.mode === null ? "Choisissez comment commencer." : null;
    case "documents":
      return saisie.avis === null
        ? "Ajoutez l'avis de situation déclarative ou l'avis d'impôt pour continuer."
        : null;
    case "declarants":
      if (saisie.personnes.length === 2 && saisie.declarant1 === null) {
        return "Indiquez qui est le déclarant 1.";
      }
      return saisie.prenoms[0].trim() && saisie.prenoms[1].trim()
        ? null
        : "Indiquez le prénom des deux déclarants.";
    case "foyer":
      return saisie.parts >= 2 ? null : "Indiquez le nombre de parts du foyer. Un couple en a au moins 2.";
    case "enfants": {
      if (doitCompterLesEnfants(saisie)) {
        if (saisie.charges === null) {
          return "Indiquez combien d'enfants chacun de vous aurait eus à charge.";
        }
        const indique = surplusIndique(saisie);
        const attendu = surplusDeParts(saisie.parts);
        return Math.abs(indique - attendu) < 0.001
          ? null
          : `Vos réponses donnent ${formaterParts(indique)} de plus que les 2 parts du couple, alors que votre foyer en a ${formaterParts(attendu)}.`;
      }
      if (surplusDeParts(saisie.parts) > 0 && !saisie.enfantsSeuls) {
        return "Indiquez d'où viennent ces parts.";
      }
      const [gauche, droite] = partsEnfants(saisie);
      const reste = surplusDeParts(saisie.parts) - gauche - droite;
      return Math.abs(reste) < 0.001 ? null : `Il reste ${formaterParts(reste)} à attribuer.`;
    }
    case "revenus":
      return revenusAbsents(saisie)
        ? "Indiquez les revenus d'au moins un déclarant."
        : blocageVersementLiberatoire(saisie);
    case "montant":
      return etape.montant ? blocageMontant(saisie, etape.montant) : null;
    case "compte":
      if (saisie.compte === null) {
        return "Indiquez le compte bancaire prélevé.";
      }
      if (saisie.avance > 0 && saisie.compteAvance === null) {
        return "Indiquez le compte qui a reçu l'avance sur réductions et crédits d'impôt.";
      }
      return creditSansDeclarant(saisie) > 0 && saisie.declarantCredit === null
        ? "Indiquez à qui revient le prélèvement déjà fait par la banque."
        : null;
    default:
      return null;
  }
}

/** Prélèvement de la banque lu sur l'avis sans aucun revenu au taux forfaitaire pour dire à qui il revient. */
export function creditSansDeclarant(saisie: Saisie): number {
  const credit = saisie.lues.find((valeur) => valeur.libelle === "Crédit prélèvement forfaitaire")?.valeur ?? 0;
  return saisie.capitauxMobiliers === 0 ? credit : 0;
}

/** Aucun revenu : rien ne permet de répartir l'impôt, même s'il est connu. */
export function revenusAbsents(saisie: Saisie): boolean {
  const revenus = [...saisie.salaires, ...saisie.bnc, ...saisie.exoneres].reduce((somme, montant) => somme + montant, 0);
  return revenus === 0 && saisie.capitauxMobiliers === 0;
}

/** L'avis ne dit rien du versement libératoire : un 0 laissé par défaut doit être confirmé. */
function blocageVersementLiberatoire(saisie: Saisie): string | null {
  const index = ([0, 1] as const).find(
    (candidat) =>
      saisie.exoneres[candidat] > 0 &&
      saisie.versementLiberatoire[candidat] === 0 &&
      !saisie.sansVersementLiberatoire[candidat],
  );
  return index === undefined
    ? null
    : `Indiquez le versement libératoire payé par ${nomAffiche(saisie, index)}, ou confirmez qu'il n'y en a pas eu.`;
}

/** Vrai si la date des dons change la réduction : le plafond de l'année a été relevé et il est dépassé. */
export function dateDesDonsUtile(saisie: Saisie): boolean {
  const parametres = parametresDe(saisie.annee);
  return parametres?.donsDifficulteReleves !== undefined && saisie.donDifficulte > parametres.plafondDonsDifficulte;
}

/** Date à partir de laquelle le plafond des dons de l'année est relevé. */
export function dateReleveDons(saisie: Saisie): string {
  return parametresDe(saisie.annee)?.donsDifficulteReleves?.depuis ?? "";
}

/** Part de chacun versée après le relèvement du plafond. */
function donsReleves(saisie: Saisie): Paire<number> {
  const parts = saisie.donDifficulteReleveParts;
  return dateDesDonsUtile(saisie) && parts ? [lireEuros(parts[0]) ?? 0, lireEuros(parts[1]) ?? 0] : [0, 0];
}

function blocageDateDesDons(saisie: Saisie): string | null {
  if (!dateDesDonsUtile(saisie)) {
    return null;
  }
  const parts = saisie.donDifficulteReleveParts;
  if (parts === null) {
    return `Indiquez la part de ces dons faite à partir du ${dateReleveDons(saisie)}, ou 0 s'il n'y en a pas.`;
  }
  if (parts.some((part) => lireEuros(part) === null)) {
    return "Indiquez des montants en euros entiers.";
  }
  const dons = controlerRepartition(saisie.donDifficulteParts, saisie.donDifficulte).valeurs;
  const releves = donsReleves(saisie);
  const index = releves[0] > dons[0] ? 0 : releves[1] > dons[1] ? 1 : null;
  return index === null
    ? null
    : `Les dons faits à partir du ${dateReleveDons(saisie)} dépassent le total des dons indiqué pour ${nomAffiche(saisie, index)}.`;
}

function blocageMontant(saisie: Saisie, montant: DefinitionMontant): string | null {
  if (montant.horsVersement?.(saisie)) {
    return null;
  }
  const lecture = lireMontant(saisie, montant);
  if (lecture.lignes) {
    return postesABloquer(postesDe(lecture.lignes, lecture.total), lecture.total);
  }
  return (
    resteABloquer(controlerRepartition(lecture.parts ?? ["", ""], lecture.total)) ??
    (montant.cleTotal === "donDifficulte" ? blocageDateDesDons(saisie) : null)
  );
}

function postesABloquer(postes: ReturnType<typeof postesDe>, total: number): string | null {
  if (postes.somme !== total) {
    return `Reste à répartir : ${formaterEuros(total - postes.somme)}.`;
  }
  return postes.valide ? null : "Indiquez à qui revient chaque ligne.";
}

function resteABloquer(controle: Controle): string | null {
  if (Number.isNaN(controle.reste)) {
    return "Indiquez des montants en euros entiers.";
  }
  if (controle.reste > 0) {
    return `Reste à répartir : ${formaterEuros(controle.reste)}.`;
  }
  if (controle.reste < 0) {
    return `C'est ${formaterEuros(-controle.reste)} de trop.`;
  }
  return null;
}

/** Rang de la dernière étape accessible : celle qui suit la plus avancée des étapes validées. */
export function plusLoinDe(saisie: Saisie, validees: ReadonlySet<Etape>): number {
  return Math.max(0, ...etapesDe(saisie).map((etape, rang) => (validees.has(etape) ? rang + 1 : 0)));
}

/**
 * L'étape à ouvrir pour comparer une autre simulation à celle affichée : la même, si elle y est accessible.
 * Une étape que ce foyer ne parcourt pas laisse place à la précédente, puis à la dernière étape accessible.
 */
export function etapePourComparer({ saisie, validees }: { saisie: Saisie; validees: readonly Etape[] }, voulue: Etape): Etape {
  const etapes = etapesDe(saisie);
  // L'introduction ne se compare pas : elle ne remplace jamais une autre étape.
  const avant = etapes.filter((etape) => etape !== "introduction" && ORDRE.indexOf(etape) <= ORDRE.indexOf(voulue)).at(-1);
  const proche = voulue === "introduction" ? voulue : (avant ?? "declarants");
  return etapes[Math.min(etapes.indexOf(proche), plusLoinDe(saisie, new Set(validees)))];
}

/** La première étape, avant `etape`, qui n'est pas réglée. */
export function premiereEtapeOuverte(saisie: Saisie, jusqua: Etape): Etape | null {
  for (const etape of etapesDe(saisie)) {
    if (etape === jusqua) {
      return null;
    }
    if (blocageDe(saisie, etape) !== null) {
      return etape;
    }
  }
  return null;
}

export function situationDe(saisie: Saisie, methode: RepartitionRetenue = saisie.methode): Situation {
  const lu = (libelle: string) => saisie.lues.find((valeur) => valeur.libelle === libelle)?.valeur;
  const impotForfaitaire = lu("Impôt proportionnel");
  const creditForfaitaire = lu("Crédit prélèvement forfaitaire");
  return {
    anneeRevenus: saisie.annee,
    // Le résultat reste masqué tant que les parts manquent (étape Foyer) ; le calcul reste défini.
    parts: Math.max(2, saisie.parts),
    compteDuSolde: saisie.compte ?? "commun",
    repartitionRetenue: methode,
    attributionEnfants: partsEnfants(saisie),
    demiPartsPropres: doitCompterLesEnfants(saisie) ? saisie.demiParts : [0, 0],
    impotDuFoyerLu: saisie.impotFoyer ?? undefined,
    forfaitaireLu:
      impotForfaitaire !== undefined || creditForfaitaire !== undefined
        ? {
            impot: impotForfaitaire ?? 0,
            credit: creditForfaitaire ?? 0,
            declarant: saisie.declarantCredit ?? undefined,
          }
        : saisie.creditBanque !== null && saisie.capitauxMobiliers > 0
          ? { credit: saisie.creditBanque }
          : undefined,
    avance:
      saisie.avance > 0 && saisie.compteAvance !== null
        ? { montant: saisie.avance, compte: saisie.compteAvance }
        : undefined,
    choixSurcout: saisie.choixSurcout,
    choixPartageBonus: saisie.choixPartageBonus,
    reequilibragesAnterieurs: saisie.reequilibragesAnterieurs,
    prelevementsDejaPris: prelevementsDejaPrisDe(
      saisie.capitauxMobiliersPostes.map((poste) => ({
        montant: lireEuros(poste.montant) ?? 0,
        pour: poste.pour,
        debit: poste.debitBanque,
      })),
    ),
    conjoints: ([0, 1] as const).map((index) => conjointDe(saisie, index)) as Situation["conjoints"],
  };
}

function conjointDe(saisie: Saisie, index: Index): Conjoint {
  const attribue = Object.fromEntries(
    MONTANTS.map((montant) => [montant.champConjoint, valeursMontant(saisie, montant)[index]]),
  ) as Pick<Conjoint, DefinitionMontant["champConjoint"]>;
  return {
    revenu: saisie.salaires[index] + saisie.bnc[index],
    epargneRetraite: saisie.per[index],
    exoneres: saisie.exoneres[index],
    donDifficulteReleve: donsReleves(saisie)[index],
    ...attribue,
  };
}

export function anomaliesDe(saisie: Saisie, resultat: Resultat = repartir(situationDe(saisie))): Anomalie[] {
  return controler({
    prenoms: prenomsAffiches(saisie),
    lues: saisie.lues,
    salaires: saisie.salaires,
    bnc: saisie.bnc,
    per: saisie.per,
    impotDuFoyer: saisie.impotFoyer,
    // Si l'avis imprime un impôt sous 61 € sans le réclamer, c'est ce montant-là qu'il faut retrouver.
    impotRecalcule:
      saisie.impotFoyer !== null && saisie.impotFoyer !== resultat.impotDuFoyer
        ? resultat.impotMoteurAvantSeuil
        : resultat.impotMoteur,
    pas: saisie.pas,
    acomptes: saisie.acomptes,
    sociaux: saisie.sociaux,
    acomptesSociaux: saisie.acomptesSociaux,
    avance: saisie.avance,
    capitauxMobiliersAttribues: capitauxMobiliersDe(saisie).somme,
    creditAttribue: saisie.declarantCredit !== null,
    impotRetenu: resultat.impotDuFoyer,
  });
}

/** Ce que le foyer doit encore payer (ou se faire rembourser), tel que l'avis l'indique ou recalculé. */
export function soldeDe(saisie: Saisie): number {
  const lu = saisie.lues.find((valeur) => valeur.libelle === "Solde");
  if (lu) {
    return lu.valeur;
  }
  return repartir(situationDe(saisie)).impotDuFoyer - saisie.pas - saisie.acomptes + saisie.avance;
}

/** Dit ce que le compte choisi change à la répartition ; null tant qu'aucun compte n'est choisi. */
export function phraseEffetCompte(saisie: Saisie, prenoms: Paire<string>): string | null {
  if (saisie.compte === null) {
    return null;
  }
  // Le solde du moteur comprend les prélèvements sociaux, mais pas la reprise de l'avance.
  const mouvement = repartir(situationDe(saisie)).solde + saisie.avance;
  if (mouvement >= 0 && mouvement < SEUIL_SOLDE) {
    return "Rien n'est prélevé ni remboursé sur ce compte : votre choix ne change pas la répartition.";
  }
  const avecSociaux = !sociauxNonDemandes(saisie) && saisie.sociaux !== saisie.acomptesSociaux;
  const montant = `${formaterEuros(Math.abs(mouvement))}${avecSociaux ? ", prélèvements sociaux compris" : ""}`;
  if (saisie.compte === "commun") {
    const parts = ([0, 1] as const).map((index) => formaterEuros(Math.abs(partDuSoldeDe(mouvement, "commun", index))));
    return mouvement > 0
      ? `Le compte joint sera prélevé de ${montant}. L'outil considère que chacun en paie la moitié : ${parts[0]} pour ${prenoms[0]} et ${parts[1]} pour ${prenoms[1]}. Si cette moitié ne correspond pas à la part de chacun, le versement proposé à la fin corrige l'écart.`
      : `Le compte joint recevra ${montant}. L'outil considère que chacun en reçoit la moitié : ${parts[0]} pour ${prenoms[0]} et ${parts[1]} pour ${prenoms[1]}. Si cette moitié ne correspond pas à la part de chacun, le versement proposé à la fin corrige l'écart.`;
  }
  const titulaire = prenoms[saisie.compte];
  const autre = prenoms[saisie.compte === 0 ? 1 : 0];
  return mouvement > 0
    ? `Ce compte sera prélevé de ${montant}. ${titulaire} avance donc toute la somme. Si une partie revient à ${autre}, le versement proposé à la fin en tient compte.`
    : `Ce compte recevra ${montant}. ${titulaire} reçoit donc toute la somme. Si une partie revient à ${autre}, le versement proposé à la fin en tient compte.`;
}

/** Une étape est pré-remplie quand un document a réglé sa question sans intervention. */
function prerempli(saisie: Saisie, id: Etape): boolean {
  if (saisie.avis === null) {
    return false;
  }
  switch (etapeParId(id).prerempli) {
    case "documents":
      return true;
    case "declarants":
      return saisie.declarant1 !== null && blocageDe(saisie, id) === null;
    case "foyer":
      return saisie.lus.annee !== undefined && saisie.lus.parts !== undefined;
    case "revenus":
      return true;
    case "montant":
      return blocageDe(saisie, id) === null;
    default:
      return false;
  }
}

/** Avancement à dénominateur fixe : saisie et validation comptent chacune pour moitié. */
export function avancementDe(saisie: Saisie, validees: ReadonlySet<Etape>) {
  const parcourues = etapesDe(saisie);
  // Tant que le nombre de parts n'est ni lu ni confirmé, on ne sait pas si l'étape Enfants
  // s'applique : elle compte comme une question ouverte, pas comme une question réglée.
  const partsConnues = saisie.lus.parts !== undefined || validees.has("foyer");
  // Les étapes rares ne dépendent que du document : tant qu'il n'est pas lu, on ne sait pas.
  const documentAttendu = saisie.mode !== "manuel" && saisie.avis === null;
  return tauxAvancement(
    ORDRE.filter((etape) => !etapeParId(etape).horsAvancement).map((id) => {
      const etape = etapeParId(id);
      if ((etape.inconnu === "parts" && !partsConnues) || (etape.inconnu === "document" && documentAttendu)) {
        return { applicable: true, saisi: false, valide: false };
      }
      const applicable = parcourues.includes(id) && !(id === "enfants" && saisie.parts <= 2);
      const regle = blocageDe(saisie, id) === null;
      const valide = validees.has(id);
      return {
        applicable,
        saisi: regle && (valide || prerempli(saisie, id)),
        valide,
      };
    }),
  );
}
