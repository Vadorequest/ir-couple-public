import { SEUIL_RECOUVREMENT, SEUIL_SOLDE, parametresDe, type ParametresAnnee } from "./annees";
import { formaterEuros } from "./euros";

export type RepartitionRetenue =
  | "prorataDesRevenus"
  | "prorataDeLImpotIndividuel"
  | "bonusPartage";

/** Que faire du surcoût de la déclaration commune avant que la méthode répartisse le reste. */
export type ChoixSurcout = "methode" | "quiALesRevenusExoneres" | "lAutre" | "moitie";

/** Que faire quand la moitié de l'économie dépasse l'impôt hors couple de l'un des deux. */
export type ChoixPartageBonus = "partAZero" | "toutPartager";

export type Conjoint = {
  revenu: number;
  prelevementALaSource: number;
  acomptes?: number;
  epargneRetraite?: number;
  /** CSG déductible rattachée à ce déclarant : déduite de son revenu. */
  csgDeductible?: number;
  /** Revenus exonérés retenus pour le taux effectif. */
  exoneres?: number;
  /** Dons ouvrant droit à 66 % (montant retenu). */
  don?: number;
  /** Dons aux personnes en difficulté, 75 % jusqu'au plafond (case 7UD). */
  donDifficulte?: number;
  /** Part de ces dons versée après le relèvement du plafond en cours d'année (case 7UQ). */
  donDifficulteReleve?: number;
  prelevementsSociaux?: number;
  /** Acomptes de prélèvements sociaux déjà payés par ce déclarant. */
  acomptesSociaux?: number;
  /** Réduction d'impôt déjà chiffrée par l'avis (outre-mer), rattachée à ce déclarant. */
  reductionLue?: number;
  /** Revenus de capitaux mobiliers imposés au taux forfaitaire, rattachés à ce déclarant. */
  revenusForfaitaires?: number;
};

export type Situation = {
  anneeRevenus: number;
  parts: number;
  compteDuSolde: "commun" | 0 | 1;
  repartitionRetenue?: RepartitionRetenue;
  attributionEnfants?: "moitie" | 0 | 1 | [number, number];
  /** Demi-parts d'invalidité ou d'ancien combattant de chacun, déjà comptées dans ses parts. */
  demiPartsPropres?: [number, number];
  prelevementsSociauxCommuns?: number;
  impotDuFoyerLu?: number;
  /**
   * Impôt au taux forfaitaire et prélèvement déjà fait par la banque, tels que l'avis ou le couple les
   * indique. `declarant` dit à qui revient ce prélèvement quand aucun revenu au taux forfaitaire ne le dit.
   */
  forfaitaireLu?: { impot?: number; credit?: number; declarant?: "moitie" | 0 | 1 };
  /** Avance sur réductions et crédits d'impôt, et compte qui l'a reçue. Elle est reprise dans le solde. */
  avance?: { montant: number; compte: "commun" | 0 | 1 };
  /** Que faire du surcoût avant la méthode. Défaut : la méthode répartit tout. */
  choixSurcout?: ChoixSurcout;
  choixPartageBonus?: ChoixPartageBonus;
  /**
   * Prélèvements sociaux déjà pris par la banque sur un autre compte que celui du titulaire.
   * `dus` s'ajoute à ce que le titulaire doit, `payes` à ce que l'autre a déjà réglé.
   * Les deux sommes sont égales : le solde du foyer ne change pas.
   */
  prelevementsDejaPris?: { dus: [number, number]; payes: [number, number] };
  lignesNonGerees?: string[];
  /** Ce que chacun a déjà versé à l'autre pour l'impôt de l'année, hors de l'administration. */
  reequilibragesAnterieurs?: [number, number];
  conjoints: [Conjoint, Conjoint];
};

export type LigneJustification = {
  libelle: string;
  montantEuros: number;
};

export type Justification = {
  libelle: string;
  lignes: LigneJustification[];
  montantEuros: number;
};

export type PartageBonus = {
  choix: ChoixPartageBonus;
  economie: number;
  /** Qui n'a pas assez d'impôt hors couple pour recevoir sa moitié de l'économie, et recevrait donc le complément. */
  beneficiaire: 0 | 1;
  /** Ce que l'autre lui donnerait pour que l'économie soit coupée en deux. */
  complement: number;
  /** Parts quand aucune ne prend le signe contraire du total. */
  partsLimitees: [number, number];
  /** Parts quand toute l'économie est coupée en deux. */
  partsPartagees: [number, number];
};

/** Ce qu'un conjoint devrait verser à l'autre. */
export type Versement = { montantEuros: number; de: 0 | 1; vers: 0 | 1 };

export type Resultat = {
  impotDuFoyer: number;
  impotMoteur: number;
  impotsIndividuels: [number, number];
  /** Impôt hors couple calculé sous le seuil de recouvrement, donc ramené à 0 ; 0 si le seuil ne joue pas. */
  impotsNonReclames: [number, number];
  /** Impôt recalculé du foyer avant ce seuil, pour le comparer à l'avis. */
  impotMoteurAvantSeuil: number;
  impotsUnePart: [number, number];
  /** Impôt hors couple de chacun avant la réduction pour dons, et cette réduction. */
  impotsAvantDons: [number, number];
  reductionsDons: [number, number];
  /** Réduction pour dons avant sa limite à l'impôt dû. */
  reductionsDonsTheoriques: [number, number];
  /** Décote dont chacun aurait profité en déclarant séparément, et celle du foyer. */
  decotes: { individuelles: [number, number]; foyer: number };
  /** Partie de l'impôt du foyer qui vient du barème (sans l'impôt au taux forfaitaire). */
  impotBareme: number;
  revenusImposables: [number, number];
  /** Impôt au taux forfaitaire de chacun, et ce que la banque a déjà prélevé pour lui. */
  forfaitaire: { impot: [number, number]; credit: [number, number] };
  /** Surcoût de la déclaration commune dû aux revenus exonérés. */
  surcout: {
    montant: number;
    /** Part de qui a les revenus exonérés, que le choix soit appliqué ou non. */
    parDeclarant: [number, number];
    choix: ChoixSurcout;
    /** Montant ajouté à chaque part. Zéro quand la méthode répartit tout. */
    applique: [number, number];
  };
  /** Le bonus partagé donnerait des parts de signes opposés ; null quand ce n'est pas le cas. */
  partageBonus: PartageBonus | null;
  prelevementsSociaux: [number, number];
  /** Part de ces prélèvements déjà payée sur le compte de l'autre ou sur le compte joint. */
  prelevementsDejaPayes: [number, number];
  partsJustes: Record<RepartitionRetenue, [number, number]>;
  repartitionRetenue: RepartitionRetenue;
  solde: number;
  /** Reste à payer sous 12 €, que l'administration ne réclame pas ; 0 sinon. */
  soldeNonReclame: number;
  /** Ce reste, réparti selon la méthode retenue. */
  partsNonReclamees: [number, number];
  /** Ce que chacun a supporté du solde, ou reçu s'il est négatif. */
  partsDuSolde: [number, number];
  /** Avance sur réductions et crédits d'impôt rendue par chacun, moins celle reçue. Zéro quand un seul compte a servi. */
  avanceRendue: [number, number];
  /** Ce que l'un aurait dû verser à l'autre, avant de compter les rééquilibrages antérieurs. */
  reequilibrageTotal: Versement;
  /** Ce que chacun a déjà versé à l'autre. */
  reequilibragesAnterieurs: [number, number];
  /** Ce qu'il reste à verser, rééquilibrages antérieurs compris. */
  reequilibrage: Versement;
  simulationIncomplete: boolean;
  lignesNonGerees: string[];
  justifications: {
    impotDuFoyer: Justification;
    reequilibrage: Justification;
  };
};

function euros(montant: number): number {
  return Math.round(montant);
}

function impotUnePart(revenuParPart: number, parametres: ParametresAnnee): number {
  let impot = 0;
  let plancher = 0;
  for (const tranche of parametres.tranches) {
    const sommet = Math.min(revenuParPart, tranche.jusqua);
    if (sommet > plancher) {
      impot += (sommet - plancher) * tranche.taux;
    }
    if (revenuParPart <= tranche.jusqua) {
      break;
    }
    plancher = tranche.jusqua;
  }
  return impot;
}

function appliquerDecote(
  impotBrut: number,
  foyer: "seule" | "commune",
  parametres: ParametresAnnee,
): number {
  return euros(impotBrut) - decoteDe(impotBrut, foyer, parametres);
}

/** Décote réellement retranchée : elle ne dépasse jamais l'impôt. */
function decoteDe(impotBrut: number, foyer: "seule" | "commune", parametres: ParametresAnnee): number {
  // Chaque étape est arrondie à l'euro, comme le fait le simulateur de l'administration.
  const droits = euros(impotBrut);
  const theorique = euros(Math.max(0, parametres.decote[foyer] - droits * parametres.decote.taux));
  return Math.min(droits, theorique);
}

export function impotSurLeRevenu(
  revenu: number,
  parts: number,
  foyer: "seule" | "commune",
  parametres: ParametresAnnee,
): number {
  const parPart = impotUnePart(revenu / parts, parametres);
  return euros(appliquerDecote(parPart * parts, foyer, parametres));
}

function partsEntieres(
  montants: [number, number],
  total: number,
): [number, number] {
  const somme = montants[0] + montants[1];
  // Si aucun des deux n'a de base (ni revenu, ni impôt hors couple), l'impôt est partagé par moitié.
  const brut: [number, number] =
    somme > 0
      ? [(montants[0] / somme) * total, (montants[1] / somme) * total]
      : [total / 2, total / 2];
  const arrondi: [number, number] = [euros(brut[0]), euros(brut[1])];
  const ecart = total - (arrondi[0] + arrondi[1]);
  const index = Math.abs(brut[0] - arrondi[0]) >= Math.abs(brut[1] - arrondi[1]) ? 0 : 1;
  arrondi[index] += ecart;
  return arrondi;
}

/**
 * Ce que l'administration renonce à réclamer quand l'impôt est sous le seuil. Le prélèvement de la banque
 * s'impute d'abord sur l'impôt : seul le reste est abandonné, et seul l'excédent du prélèvement est rendu.
 */
function nonReclameSousLeSeuil(impot: number, credit: number): number {
  return impot < SEUIL_RECOUVREMENT ? Math.max(0, impot - credit) : 0;
}

/** Montant du surcoût ajouté à chaque déclarant. [0, 0] quand la méthode répartit tout. */
export function appliquerChoixSurcout(
  choix: ChoixSurcout,
  exoneres: [number, number],
  montant: number,
): [number, number] {
  if (montant <= 0 || choix === "methode") {
    return [0, 0];
  }
  if (choix === "moitie") {
    return partsEntieres([1, 1], montant);
  }
  if (choix === "lAutre") {
    const seulementPremier = exoneres[0] > 0 && exoneres[1] <= 0;
    const seulementSecond = exoneres[1] > 0 && exoneres[0] <= 0;
    if (seulementPremier) return [0, montant];
    if (seulementSecond) return [montant, 0];
    return [0, 0];
  }
  return partsEntieres(exoneres, montant);
}

export function repartir(situation: Situation): Resultat {
  const parametres = parametresDe(situation.anneeRevenus);
  if (!parametres) {
    return resultatIncomplet(situation.anneeRevenus);
  }
  const [a, b] = situation.conjoints;
  const revenus: [number, number] = [revenuImposable(a), revenuImposable(b)];
  const exoneres: [number, number] = [a.exoneres ?? 0, b.exoneres ?? 0];
  const revenuFoyer = revenus[0] + revenus[1];
  const exoneresFoyer = exoneres[0] + exoneres[1];
  const attribution = situation.attributionEnfants ?? "moitie";
  const partsFoyer = situation.parts;
  const demiParts = situation.demiPartsPropres ?? [0, 0];
  const avantDecoteFoyer = impotAuTauxEffectif(
    revenuFoyer,
    exoneresFoyer,
    partsFoyer,
    2,
    demiParts[0] + demiParts[1],
    parametres,
  );
  const brutFoyer = euros(appliquerDecote(avantDecoteFoyer, "commune", parametres));
  const unePart: [number, number] = [0, 1].map((index) =>
    euros(
      appliquerDecote(
        impotAuTauxEffectif(revenus[index], exoneres[index], 1, 1, 0, parametres),
        "seule",
        parametres,
      ),
    ),
  ) as [number, number];
  const partsIndividuelles = partsDesConjoints(partsFoyer, attribution);
  const avantDecoteIndividuels = [0, 1].map((index) =>
    impotAuTauxEffectif(revenus[index], exoneres[index], partsIndividuelles[index], 1, demiParts[index], parametres),
  ) as [number, number];
  const brutsIndividuels = avantDecoteIndividuels.map((montant) =>
    euros(appliquerDecote(montant, "seule", parametres)),
  ) as [number, number];
  const donsTheoriques: [number, number] = [
    reductionTheorique(a, revenus[0], parametres),
    reductionTheorique(b, revenus[1], parametres),
  ];
  const reductionsDon: [number, number] = [
    Math.min(brutsIndividuels[0], donsTheoriques[0]),
    Math.min(brutsIndividuels[1], donsTheoriques[1]),
  ];
  const reductionDonFoyer = Math.min(
    brutFoyer,
    reductionTheorique(
      {
        don: (a.don ?? 0) + (b.don ?? 0),
        donDifficulte: (a.donDifficulte ?? 0) + (b.donDifficulte ?? 0),
        donDifficulteReleve: (a.donDifficulteReleve ?? 0) + (b.donDifficulteReleve ?? 0),
      },
      revenuFoyer,
      parametres,
    ),
  );
  let impotBaremeMoteur = euros(brutFoyer - reductionDonFoyer);
  const impotsUnePart: [number, number] = [
    Math.max(0, unePart[0] - donsTheoriques[0]),
    Math.max(0, unePart[1] - donsTheoriques[1]),
  ];
  const reductionLue: [number, number] = [a.reductionLue ?? 0, b.reductionLue ?? 0];
  const avantSeuil: [number, number] = [
    Math.max(0, brutsIndividuels[0] - reductionsDon[0] - reductionLue[0]),
    Math.max(0, brutsIndividuels[1] - reductionsDon[1] - reductionLue[1]),
  ];
  impotBaremeMoteur -= Math.min(impotBaremeMoteur, reductionLue[0] + reductionLue[1]);

  // Revenus de capitaux mobiliers : l'impôt à 12,8 % et le prélèvement déjà fait par la banque
  // suivent le propriétaire ; ils n'entrent pas dans les proportions des méthodes.
  const forfaitaires: [number, number] = [a.revenusForfaitaires ?? 0, b.revenusForfaitaires ?? 0];
  const totalForfaitaires = forfaitaires[0] + forfaitaires[1];
  const impotForfaitaire = situation.forfaitaireLu?.impot ?? euros(totalForfaitaires * 0.128);
  const creditForfaitaire = situation.forfaitaireLu?.credit ?? impotForfaitaire;
  const partForfaitaire = (montant: number): [number, number] => {
    if (montant === 0) return [0, 0];
    if (totalForfaitaires === 0) {
      const declarant = situation.forfaitaireLu?.declarant;
      return partsEntieres([declarant === 1 ? 0 : 1, declarant === 0 ? 0 : 1], montant);
    }
    return partsEntieres(forfaitaires, montant);
  };
  const forfaitaire = {
    impot: partForfaitaire(impotForfaitaire),
    credit: partForfaitaire(creditForfaitaire),
  };

  const montantsNonReclames = ([0, 1] as const).map((index) =>
    nonReclameSousLeSeuil(avantSeuil[index] + forfaitaire.impot[index], forfaitaire.credit[index]),
  );
  const impotsNonReclames: [number, number] = [
    Math.min(avantSeuil[0], montantsNonReclames[0]),
    Math.min(avantSeuil[1], montantsNonReclames[1]),
  ];
  const impotsIndividuels: [number, number] = [
    avantSeuil[0] - impotsNonReclames[0],
    avantSeuil[1] - impotsNonReclames[1],
  ];

  const impotMoteurAvantSeuil = impotBaremeMoteur + impotForfaitaire - creditForfaitaire;
  const foyerNonReclame = impotBaremeMoteur + impotForfaitaire < SEUIL_RECOUVREMENT;
  const nonReclameFoyer = nonReclameSousLeSeuil(impotBaremeMoteur + impotForfaitaire, creditForfaitaire);
  const nonReclameBareme = Math.min(impotBaremeMoteur, nonReclameFoyer);
  impotBaremeMoteur -= nonReclameBareme;
  forfaitaire.impot = partForfaitaire(impotForfaitaire - (nonReclameFoyer - nonReclameBareme));
  const forfaitaireNet = forfaitaire.impot[0] + forfaitaire.impot[1] - creditForfaitaire;
  const impotMoteur = impotBaremeMoteur + forfaitaireNet;
  // L'avis imprime parfois un impôt sous le seuil, qu'il ne réclame pas ensuite.
  const luNonReclame =
    foyerNonReclame &&
    situation.impotDuFoyerLu !== undefined &&
    situation.impotDuFoyerLu + creditForfaitaire >= 0 &&
    situation.impotDuFoyerLu + creditForfaitaire < SEUIL_RECOUVREMENT;
  const impotDuFoyer = luNonReclame ? impotMoteur : (situation.impotDuFoyerLu ?? impotMoteur);
  const impotBareme = impotDuFoyer - forfaitaireNet;
  const lignesSaisie = situation.lignesNonGerees ?? [];

  // Surcoût de la déclaration commune dû aux revenus exonérés.
  const sommeSeuls = impotsIndividuels[0] + impotsIndividuels[1];
  const montantSurcout = exoneresFoyer > 0 ? Math.max(0, impotBareme - sommeSeuls) : 0;
  const surcoutParDeclarant: [number, number] =
    montantSurcout > 0 ? partsEntieres(exoneres, montantSurcout) : [0, 0];
  const choixSurcout = situation.choixSurcout ?? "methode";
  const applique = appliquerChoixSurcout(choixSurcout, exoneres, montantSurcout);
  const isole = applique[0] + applique[1] > 0;
  const base = isole ? impotBareme - montantSurcout : impotBareme;
  const avecSurcout = (parts: [number, number]): [number, number] =>
    isole ? [parts[0] + applique[0], parts[1] + applique[1]] : parts;

  const prorataDesRevenus = avecSurcout(partsEntieres(revenus, base));
  const prorataDeLImpotIndividuel = avecSurcout(partsEntieres(impotsIndividuels, base));
  const bonus = sommeSeuls - base;
  const partageBonus = partageBonusDe(impotsIndividuels, bonus, base, situation.choixPartageBonus ?? "partAZero");
  const bonusPartage = avecSurcout(
    partageBonus?.choix === "toutPartager"
      ? partageBonus.partsPartagees
      : ajusterAuTotal(moitiesRetirees(impotsIndividuels, bonus), base),
  );

  const partsJustes = {
    prorataDesRevenus,
    prorataDeLImpotIndividuel,
    bonusPartage,
  };
  const repartitionRetenue: RepartitionRetenue =
    situation.repartitionRetenue ?? "prorataDeLImpotIndividuel";
  const partJuste = partsJustes[repartitionRetenue];
  const sociauxCommuns = situation.prelevementsSociauxCommuns ?? 0;
  const dejaPris = situation.prelevementsDejaPris ?? { dus: [0, 0], payes: [0, 0] };
  const prelevementsSociaux: [number, number] = [
    (a.prelevementsSociaux ?? 0) + sociauxCommuns / 2 + dejaPris.dus[0],
    (b.prelevementsSociaux ?? 0) + sociauxCommuns / 2 + dejaPris.dus[1],
  ];
  const dejaPaye: [number, number] = [
    a.prelevementALaSource + (a.acomptes ?? 0) + (a.acomptesSociaux ?? 0) + dejaPris.payes[0],
    b.prelevementALaSource + (b.acomptes ?? 0) + (b.acomptesSociaux ?? 0) + dejaPris.payes[1],
  ];
  const solde =
    impotDuFoyer + prelevementsSociaux[0] + prelevementsSociaux[1] - dejaPaye[0] - dejaPaye[1];
  // Un reste trop petit n'est prélevé sur aucun compte. Il est réparti comme la méthode répartit l'impôt.
  const resteAPayer = euros(solde + (situation.avance?.montant ?? 0));
  const soldeNonReclame = resteAPayer > 0 && resteAPayer < SEUIL_SOLDE ? resteAPayer : 0;
  const partsNonReclamees: [number, number] =
    repartitionRetenue === "bonusPartage"
      ? [partDuSoldeDe(soldeNonReclame, "commun", 0), partDuSoldeDe(soldeNonReclame, "commun", 1)]
      : partsEntieres(repartitionRetenue === "prorataDesRevenus" ? revenus : impotsIndividuels, soldeNonReclame);
  const partDuSolde = (index: 0 | 1) =>
    soldeNonReclame > 0
      ? partsNonReclamees[index] - partDuSoldeDe(situation.avance?.montant ?? 0, situation.compteDuSolde, index)
      : partDuSoldeDe(solde, situation.compteDuSolde, index);
  // L'avance sur réductions et crédits d'impôt est reprise dans le solde : elle s'annule si un seul compte l'a reçue et rendue.
  const avance = situation.avance;
  const avanceRendue = [0, 1].map((index) =>
    avance
      ? partDuSoldeDe(avance.montant, situation.compteDuSolde, index as 0 | 1) -
        partDuSoldeDe(avance.montant, avance.compte, index as 0 | 1)
      : 0,
  ) as [number, number];
  const ecarts: [number, number] = [0, 1].map(
    (index) =>
      partJuste[index] +
      forfaitaire.impot[index] +
      prelevementsSociaux[index] -
      dejaPaye[index] -
      forfaitaire.credit[index] -
      partDuSolde(index as 0 | 1) -
      avanceRendue[index],
  ) as [number, number];
  const totalSansAnterieurs = ecarts[0] >= ecarts[1] ? euros(Math.max(0, ecarts[0])) : -euros(Math.max(0, ecarts[1]));
  const anterieurs = situation.reequilibragesAnterieurs ?? [0, 0];
  const reequilibrage = versementDe(totalSansAnterieurs - anterieurs[0] + anterieurs[1]);
  const { de: payeur, vers: receveur, montantEuros: montant } = reequilibrage;

  return {
    impotDuFoyer,
    impotMoteur,
    impotsIndividuels,
    impotsNonReclames,
    impotMoteurAvantSeuil,
    impotsUnePart,
    impotsAvantDons: brutsIndividuels,
    reductionsDons: reductionsDon,
    reductionsDonsTheoriques: donsTheoriques,
    decotes: {
      individuelles: [
        decoteDe(avantDecoteIndividuels[0], "seule", parametres),
        decoteDe(avantDecoteIndividuels[1], "seule", parametres),
      ],
      foyer: decoteDe(avantDecoteFoyer, "commune", parametres),
    },
    impotBareme,
    revenusImposables: revenus,
    forfaitaire,
    surcout: { montant: montantSurcout, parDeclarant: surcoutParDeclarant, choix: choixSurcout, applique },
    partageBonus,
    prelevementsSociaux: prelevementsSociaux.map((valeur) => euros(valeur)) as [number, number],
    prelevementsDejaPayes: [euros(dejaPris.payes[0]), euros(dejaPris.payes[1])],
    partsJustes,
    repartitionRetenue,
    solde: euros(solde),
    soldeNonReclame,
    partsNonReclamees,
    partsDuSolde: [partDuSolde(0), partDuSolde(1)],
    avanceRendue,
    reequilibrageTotal: versementDe(totalSansAnterieurs),
    reequilibragesAnterieurs: anterieurs,
    reequilibrage,
    simulationIncomplete: lignesSaisie.length > 0,
    lignesNonGerees: lignesSaisie,
    justifications: {
      impotDuFoyer: {
        libelle: "Impôt du foyer",
        montantEuros: impotDuFoyer,
        lignes: [
          { libelle: "Revenu du foyer", montantEuros: revenuFoyer },
          { libelle: "Nombre de parts", montantEuros: situation.parts },
          { libelle: "Impôt individuel à une part, conjoint 1", montantEuros: impotsUnePart[0] },
          { libelle: "Impôt recalculé", montantEuros: impotMoteur },
          { libelle: "Écart avec le document", montantEuros: impotDuFoyer - impotMoteur },
        ],
      },
      reequilibrage: {
        libelle: "Rééquilibrage",
        montantEuros: montant,
        lignes: [
          { libelle: "Part juste", montantEuros: partJuste[payeur] },
          ...(prelevementsSociaux[payeur] > 0
            ? [{ libelle: "Prélèvements sociaux", montantEuros: euros(prelevementsSociaux[payeur]) }]
            : []),
          ...(dejaPris.payes[payeur] > 0
            ? [
                {
                  libelle: "Prélèvements sociaux déjà payés sur un autre compte",
                  montantEuros: euros(dejaPris.payes[payeur]),
                },
              ]
            : []),
          {
            libelle: "Prélèvement à la source",
            montantEuros: situation.conjoints[payeur].prelevementALaSource,
          },
          ...((situation.conjoints[payeur].acomptes ?? 0) > 0
            ? [{ libelle: "Acomptes", montantEuros: situation.conjoints[payeur].acomptes ?? 0 }]
            : []),
          ...((situation.conjoints[payeur].acomptesSociaux ?? 0) > 0
            ? [
                {
                  libelle: "Acomptes de prélèvements sociaux",
                  montantEuros: situation.conjoints[payeur].acomptesSociaux ?? 0,
                },
              ]
            : []),
          { libelle: "Part du solde", montantEuros: euros(partDuSolde(payeur)) },
          ...(avanceRendue[payeur] !== 0
            ? [{ libelle: "Avance sur réductions et crédits d'impôt rendue, moins celle reçue", montantEuros: avanceRendue[payeur] }]
            : []),
          ...(anterieurs[payeur] > 0
            ? [{ libelle: "Rééquilibrages antérieurs versés", montantEuros: anterieurs[payeur] }]
            : []),
          ...(anterieurs[receveur] > 0
            ? [{ libelle: "Rééquilibrages antérieurs reçus", montantEuros: anterieurs[receveur] }]
            : []),
        ],
      },
    },
  };
}

/** Montant signé : positif quand le déclarant 1 verse au déclarant 2. */
export function versementSigne(versement: Versement): number {
  return versement.de === 0 ? versement.montantEuros : -versement.montantEuros;
}

/** L'inverse de `versementSigne`. */
function versementDe(signe: number): Versement {
  return signe >= 0 ? { montantEuros: signe, de: 0, vers: 1 } : { montantEuros: -signe, de: 1, vers: 0 };
}

/** 17,2 % d'une base, arrondis à l'euro. C'est le prélèvement social déjà fait par la banque. */
export function eurosPrelevementDejaPris(montant: number): number {
  return Math.round(montant * 0.172);
}

export type DebitBanque = "autre" | "joint" | 0 | 1;

/**
 * Prélèvements déjà pris qui entrent dans le versement.
 * Sans débit particulier, ou sans titulaire unique, rien n'entre.
 */
export function prelevementsDejaPrisDe(
  lignes: { montant: number; pour: 0 | 1 | "moitie" | null; debit?: DebitBanque }[],
): { dus: [number, number]; payes: [number, number] } {
  const dus: [number, number] = [0, 0];
  const payes: [number, number] = [0, 0];
  for (const ligne of lignes) {
    if (ligne.debit === undefined || ligne.pour === null) {
      continue;
    }
    const pris = eurosPrelevementDejaPris(ligne.montant);
    if (pris === 0) {
      continue;
    }
    if (ligne.pour === "moitie") {
      const part0 = partDuSoldeDe(pris, "commun", 0);
      const part1 = partDuSoldeDe(pris, "commun", 1);
      if (ligne.debit === 0 || ligne.debit === 1) {
        dus[0] += part0;
        dus[1] += part1;
        payes[ligne.debit] += pris;
      } else if (ligne.debit === "joint") {
        dus[0] += part0;
        dus[1] += part1;
        payes[0] += part0;
        payes[1] += part1;
      }
      continue;
    }
    const titulaire = ligne.pour;
    const autre = titulaire === 0 ? 1 : 0;
    const surLautre = ligne.debit === "autre" || ligne.debit === autre;
    if (!surLautre && ligne.debit !== "joint") {
      continue;
    }
    dus[titulaire] += pris;
    if (surLautre) {
      payes[autre] += pris;
    } else {
      payes[0] += partDuSoldeDe(pris, "commun", 0);
      payes[1] += partDuSoldeDe(pris, "commun", 1);
    }
  }
  return { dus, payes };
}

/** Phrase de l'étape, à partir de la case 2BH. */
export function phrasePrelevementDejaPris(base: number, total = 0, organisme: string | null = null): string {
  const pris = formaterEuros(eurosPrelevementDejaPris(base));
  const distinct = total > 0 ? `Ces ${pris} ne font pas partie des ${formaterEuros(total)} ci-dessus. ` : "";
  const origine = organisme ? `, versés par ${organisme}` : "";
  return `${distinct}${distinct ? "Ils" : `Ces ${pris}`} portent sur vos revenus de capitaux mobiliers : ${formaterEuros(base)}${origine} (case 2BH). La banque en a gardé 17,2 % au moment de vous les verser, soit ${pris}. Vous n'avez rien à payer de plus.`;
}

/** Part du solde supportée par chacun, en euros entiers : le compte joint le coupe en deux moitiés entières. */
export function partDuSoldeDe(solde: number, compte: "commun" | 0 | 1, index: 0 | 1): number {
  const entier = euros(solde);
  if (compte === "commun") {
    const premiere = Math.ceil(entier / 2);
    return index === 0 ? premiere : entier - premiere;
  }
  return compte === index ? entier : 0;
}

/**
 * Taux effectif : le barème est calculé sur le revenu imposable plus les revenus exonérés,
 * puis seule la part du revenu imposable est retenue. Le quotient familial est plafonné
 * par rapport à `partsReference` parts.
 */
function impotAuTauxEffectif(
  revenu: number,
  exoneres: number,
  parts: number,
  partsReference: number,
  demiPartsPropres: number,
  parametres: ParametresAnnee,
): number {
  const total = revenu + exoneres;
  if (total <= 0 || revenu <= 0) {
    return 0;
  }
  const plafonne = plafonnerQuotient(
    impotBrut(total, parts, parametres),
    impotBrut(total, partsReference, parametres),
    Math.max(0, parts - partsReference) * 2,
    demiPartsPropres,
    parametres,
  );
  // L'administration arrondit l'impôt sur le total avant d'en retenir la part imposable.
  return exoneres > 0 ? euros(plafonne) * (revenu / total) : plafonne;
}

function impotBrut(revenu: number, parts: number, parametres: ParametresAnnee): number {
  return impotUnePart(revenu / parts, parametres) * parts;
}

function plafonnerQuotient(
  avecParts: number,
  reference: number,
  demiParts: number,
  demiPartsPropres: number,
  parametres: ParametresAnnee,
): number {
  if (demiParts <= 0) {
    return avecParts;
  }
  const avantage = reference - avecParts;
  const plafond = euros(parametres.plafondDemiPart * demiParts);
  if (avantage <= plafond) {
    return avecParts;
  }
  // La réduction complémentaire ne dépasse jamais la hausse due au plafonnement.
  return reference - Math.min(avantage, plafond + parametres.reductionDemiPart * demiPartsPropres);
}

export type EnfantsACharge = {
  /** Enfants dont cette personne aurait eu seule la charge. */
  exclusifs: number;
  /** Enfants en résidence alternée avec un autre parent. */
  alternes: number;
};

/**
 * Parts des enfants d'un foyer (article 194 du CGI, BOI-IR-LIQ-10-20-20-10) : une demi-part pour chacun
 * des deux premiers, une part à partir du troisième, la moitié en résidence alternée. Les enfants à charge
 * exclusive sont comptés en premier.
 */
export function partsDesEnfants({ exclusifs, alternes }: EnfantsACharge): number {
  const pleins = Math.min(exclusifs, 2) * 0.5 + Math.max(0, exclusifs - 2);
  const alternesReduits = Math.min(alternes, Math.max(0, 2 - exclusifs));
  return pleins + alternesReduits * 0.25 + (alternes - alternesReduits) * 0.5;
}

/** Parts au-delà des deux du couple. Une charge partagée compte par quart de part. */
export function surplusDeParts(partsFoyer: number): number {
  return Math.max(0, Math.round((partsFoyer - 2) * 4) / 4);
}

export function moitiePossible(partsFoyer: number): boolean {
  const extra = surplusDeParts(partsFoyer);
  return extra >= 1 && Math.round(extra * 2) % 2 === 0;
}

function partsDesConjoints(
  partsFoyer: number,
  attribution: "moitie" | 0 | 1 | [number, number] | undefined,
): [number, number] {
  const extra = surplusDeParts(partsFoyer);
  if (Array.isArray(attribution)) {
    return [1 + attribution[0], 1 + attribution[1]];
  }
  if (attribution === 0) {
    return [1 + extra, 1];
  }
  if (attribution === 1) {
    return [1, 1 + extra];
  }
  if (attribution === "moitie" && moitiePossible(partsFoyer)) {
    const tas = extra / 2;
    return [1 + tas, 1 + tas];
  }
  return [1, 1];
}

function moitiesRetirees(impots: [number, number], bonus: number): [number, number] {
  return [euros(impots[0] - bonus / 2), euros(impots[1] - bonus / 2)];
}

/** Les deux façons de partager l'économie, seulement quand elles donnent un résultat différent. */
function partageBonusDe(
  impots: [number, number],
  bonus: number,
  total: number,
  choix: ChoixPartageBonus,
): PartageBonus | null {
  const parts = moitiesRetirees(impots, bonus);
  const beneficiaire = parts[0] < parts[1] ? 0 : 1;
  const autre = beneficiaire === 0 ? 1 : 0;
  if (parts[beneficiaire] >= 0 || parts[autre] <= 0) {
    return null;
  }
  // Arrondi comme la moitié affichée, pour que le texte tombe juste ; l'euro d'arrondi va à l'autre.
  parts[beneficiaire] = -euros(bonus / 2 - impots[beneficiaire]);
  parts[autre] = total - parts[beneficiaire];
  const partsLimitees = ajusterAuTotal(parts, total);
  return {
    choix,
    economie: bonus,
    beneficiaire,
    complement: parts[autre] - partsLimitees[autre],
    partsLimitees,
    partsPartagees: parts,
  };
}

/** Ajuste au total sans qu'une part prenne le signe contraire de ce total. */
function ajusterAuTotal(parts: [number, number], total: number): [number, number] {
  if (total < 0) {
    const [un, deux] = ajusterAuTotal([-parts[0], -parts[1]], -total);
    return [0 - un, 0 - deux];
  }
  let [gauche, droite] = parts;
  if (gauche < 0) {
    droite += gauche;
    gauche = 0;
  }
  if (droite < 0) {
    gauche += droite;
    droite = 0;
  }
  const ecart = total - (gauche + droite);
  if (gauche >= droite) {
    gauche += ecart;
  } else {
    droite += ecart;
  }
  return [gauche, droite];
}

function revenuImposable(conjoint: Conjoint): number {
  return Math.max(0, conjoint.revenu - (conjoint.epargneRetraite ?? 0) - (conjoint.csgDeductible ?? 0));
}

/** Montant des dons aux personnes en difficulté réduits à 75 %. */
export function donsA75(donDifficulte: number, releve: number, parametres: ParametresAnnee): number {
  const plafond = parametres.plafondDonsDifficulte;
  const apres = parametres.donsDifficulteReleves ? Math.min(releve, donDifficulte) : 0;
  const avantRetenu = Math.min(donDifficulte - apres, plafond);
  if (!parametres.donsDifficulteReleves) {
    return avantRetenu;
  }
  // Les dons d'avant la date restent limités au plafond initial, à l'intérieur du plafond relevé.
  return avantRetenu + Math.min(apres, parametres.donsDifficulteReleves.plafond - avantRetenu);
}

/**
 * Réduction pour dons avant sa limite à l'impôt dû : 75 % jusqu'au plafond, 66 % pour le reste, dans la
 * limite de 20 % du revenu imposable au barème (BOI-IR-RICI-250-30).
 */
function reductionTheorique(
  dons: Pick<Conjoint, "don" | "donDifficulte" | "donDifficulteReleve">,
  revenuImposable: number,
  parametres: ParametresAnnee,
): number {
  const difficulte = dons.donDifficulte ?? 0;
  const a75 = donsA75(difficulte, dons.donDifficulteReleve ?? 0, parametres);
  const a66 = Math.min((dons.don ?? 0) + difficulte - a75, euros(revenuImposable * 0.2));
  return euros(a75 * 0.75 + a66 * 0.66);
}

function resultatIncomplet(anneeRevenus: number): Resultat {
  const ligne = `Année fiscale ${anneeRevenus}`;
  return {
    impotDuFoyer: 0,
    impotMoteur: 0,
    impotsIndividuels: [0, 0],
    impotsNonReclames: [0, 0],
    impotMoteurAvantSeuil: 0,
    impotsUnePart: [0, 0],
    impotsAvantDons: [0, 0],
    reductionsDons: [0, 0],
    reductionsDonsTheoriques: [0, 0],
    decotes: { individuelles: [0, 0], foyer: 0 },
    impotBareme: 0,
    revenusImposables: [0, 0],
    forfaitaire: { impot: [0, 0], credit: [0, 0] },
    surcout: { montant: 0, parDeclarant: [0, 0], choix: "methode", applique: [0, 0] },
    partageBonus: null,
    prelevementsSociaux: [0, 0],
    prelevementsDejaPayes: [0, 0],
    partsJustes: {
      prorataDesRevenus: [0, 0],
      prorataDeLImpotIndividuel: [0, 0],
      bonusPartage: [0, 0],
    },
    repartitionRetenue: "prorataDeLImpotIndividuel",
    solde: 0,
    soldeNonReclame: 0,
    partsNonReclamees: [0, 0],
    partsDuSolde: [0, 0],
    avanceRendue: [0, 0],
    reequilibrageTotal: { montantEuros: 0, de: 0, vers: 1 },
    reequilibragesAnterieurs: [0, 0],
    reequilibrage: { montantEuros: 0, de: 0, vers: 1 },
    simulationIncomplete: true,
    lignesNonGerees: [ligne],
    justifications: {
      impotDuFoyer: { libelle: "Impôt du foyer", montantEuros: 0, lignes: [] },
      reequilibrage: {
        libelle: "Rééquilibrage",
        montantEuros: 0,
        lignes: [{ libelle: ligne, montantEuros: 0 }],
      },
    },
  };
}
