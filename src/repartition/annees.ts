export type Tranche = {
  jusqua: number;
  taux: number;
};

export type ParametresAnnee = {
  tranches: Tranche[];
  decote: {
    taux: number;
    seule: number;
    commune: number;
  };
  plafondDemiPart: number;
  /** Réduction complémentaire d'une demi-part d'invalidité ou d'ancien combattant, quand le plafond joue. */
  reductionDemiPart: number;
  /** Plafond des dons aux personnes en difficulté réduits à 75 % (case 7UD). */
  plafondDonsDifficulte: number;
  /** Plafond relevé en cours d'année, avec la date à partir de laquelle il s'applique. */
  donsDifficulteReleves?: { plafond: number; depuis: string };
};

const tauxDecote = 0.4525;

/** Sous ce montant, avant crédits d'impôt, l'impôt n'est pas réclamé (article 1657, 1 bis, du CGI). */
export const SEUIL_RECOUVREMENT = 61;

/**
 * Vrai si les prélèvements sociaux sont trop faibles pour être réclamés. Un solde lu (`null` s'il est absent)
 * qui en réclame une partie l'emporte sur la règle.
 */
export function sociauxSousLeSeuil(sociaux: number, acomptes: number, solde: number | null): boolean {
  return sociaux < SEUIL_RECOUVREMENT && (solde === null || solde + acomptes === 0);
}

/**
 * Sous ce montant, ce qui reste à payer une fois tout déduit n'est pas réclamé (article 1657, 2, du CGI ;
 * BOI-IR-LIQ-20-20-40, § 60). Le BOFiP écrit « excède 12 € », mais le simulateur de l'administration réclame
 * 12 € et abandonne 11 €, pour les revenus 2020 à 2025 (relevé le 29 décembre 2026). L'outil suit le simulateur.
 */
export const SEUIL_SOLDE = 12;

function annee(
  seuils: [number, number, number, number],
  decoteSeule: number,
  decoteCommune: number,
  plafondDemiPart: number,
  reductionDemiPart: number,
  plafondDonsDifficulte: number,
): ParametresAnnee {
  const taux = [0, 0.11, 0.3, 0.41, 0.45];
  const limites = [...seuils, Number.POSITIVE_INFINITY];
  return {
    tranches: limites.map((jusqua, index) => ({ jusqua, taux: taux[index] })),
    decote: { taux: tauxDecote, seule: decoteSeule, commune: decoteCommune },
    plafondDemiPart,
    reductionDemiPart,
    plafondDonsDifficulte,
  };
}

// Plafond de la réduction à 75 % (article 200, 1 ter, du CGI), pour les versements de l'année.
// 1 000 € de 2020 à 2024 : BOFiP ACTU-2024-00099 (loi n° 2020-473 art. 14, loi n° 2020-1721 art. 187,
// loi n° 2021-1900 art. 76, années 2020 à 2023) puis loi n° 2023-1322 art. 15 jusqu'au 31 décembre 2026.
// Revenus 2025 : la loi n° 2026-103 art. 28 porte le plafond à 2 000 € pour les dons faits à compter
// du 14 octobre 2025, avec un sous-plafond de 1 000 € pour les dons faits jusqu'au 13 octobre
// (BOFiP ACTU-2026-00019). L'outil demande la part versée à partir de cette date (case 7UQ).
//
// Barème et plafond d'une demi-part : BOI-IR-LIQ-20-10 et BOI-IR-LIQ-20-20-20, § 40, dans la version en
// vigueur pour chaque année (https://bofip.impots.gouv.fr/bofip/2494-PGP.html).
// Réduction complémentaire d'une demi-part : BOI-IR-LIQ-20-20-20, § 140 à 170, mêmes versions.
// Décote : BOI-IR-LIQ-20-20-30 (https://bofip.impots.gouv.fr/bofip/2495-PGP.html).
export const ANNEES: Record<number, ParametresAnnee> = {
  2020: annee([10_084, 25_710, 73_516, 158_122], 779, 1_289, 1_570, 1_565, 1_000),
  2021: annee([10_225, 26_070, 74_545, 160_336], 790, 1_307, 1_592, 1_587, 1_000),
  2022: annee([10_777, 27_478, 78_570, 168_994], 833, 1_378, 1_678, 1_673, 1_000),
  2023: annee([11_294, 28_797, 82_341, 177_106], 873, 1_444, 1_759, 1_753, 1_000),
  2024: annee([11_497, 29_315, 83_823, 180_294], 889, 1_470, 1_791, 1_785, 1_000),
  2025: {
    ...annee([11_600, 29_579, 84_577, 181_917], 897, 1_483, 1_807, 1_801, 1_000),
    donsDifficulteReleves: { plafond: 2_000, depuis: "14 octobre 2025" },
  },
};

export function parametresDe(anneeRevenus: number): ParametresAnnee | undefined {
  return ANNEES[anneeRevenus];
}

export function tauxMarginal(anneeRevenus: number, revenuParPart: number): number | undefined {
  const parametres = parametresDe(anneeRevenus);
  if (!parametres) {
    return undefined;
  }
  for (const tranche of parametres.tranches) {
    if (revenuParPart <= tranche.jusqua) {
      return tranche.taux;
    }
  }
  return parametres.tranches.at(-1)?.taux;
}
