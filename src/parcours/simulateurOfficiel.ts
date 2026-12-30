import { NON_CALCULE } from "@/repartition/lireDocument";
import { repartir, surplusDeParts, type EnfantsACharge, type Resultat } from "@/repartition/repartir";
import { anomaliesDe, doitCompterLesEnfants, partsEnfants, prenomsAffiches, SANS_ENFANT, situationDe } from "./parcours";
import { RIEN_DECLARE, type Index, type MontantsDeclares, type Paire, type Saisie } from "./saisie";

/**
 * Prépare la comparaison avec le simulateur officiel de l'impôt sur le revenu : les cases à
 * transmettre, ce qui manque, et le montant attendu. Rien n'est envoyé d'ici : le couple ouvre l'adresse.
 */

/** Une case transmise. `parametres` sont les champs de l'adresse, quand ils ne se réduisent pas à la case. */
export type CaseTransmise = { code: string; libelle: string; valeur: number; parametres?: [string, string][] };

export type Comparaison = {
  /** Le foyer, ou l'index du déclarant qui déclarerait séparément. */
  pour: "foyer" | Index;
  cases: CaseTransmise[];
  /** Adresse du résultat officiel ; null tant qu'une information manque. */
  adresse: string | null;
  manques: string[];
  /** Impôt sur le revenu net que l'outil calcule. */
  attendu: number;
  /** Impôt sous le seuil de recouvrement : le site l'affiche, alors que l'outil retient 0 €. */
  nonReclame: number;
  /**
   * Impôt calculé sans la réduction outre-mer, qui n'est pas transmise : c'est lui qui se compare au résultat
   * officiel. Null si cette réduction ne change rien ici.
   */
  sansOutreMer: number | null;
};

/** Montants déclarés à demander, parce que les documents ne les donnent pas avec certitude. */
export type Questions = { salaires: boolean; bnc: boolean; exoneres: boolean };

const ANNEE_SANS_NAISSANCE = 2025;

/** Le simulateur refuse le calcul sans année de naissance pour les revenus d'avant 2025. */
export function naissanceObligatoire(saisie: Saisie): boolean {
  return saisie.annee < ANNEE_SANS_NAISSANCE;
}

type Declare = {
  salaires: number;
  autres: number;
  pensions: number;
  fraisReels: number;
  bnc: number;
  salairesExoneres: number;
  recettesExonerees: number;
};

const proche = (a: number, b: number) => Math.abs(a - b) <= 1;

function lecteur(saisie: Saisie, index: Index) {
  return (libelle: string) =>
    saisie.lues.find((valeur) => valeur.origine === "avis" && valeur.libelle === `${libelle}, conjoint ${index + 1}`)?.valeur;
}

/** Les salaires déclarés, si l'avis les donne et qu'ils expliquent tout le montant net retenu. */
function salairesLus(saisie: Saisie, index: Index): Pick<Declare, "salaires" | "autres" | "fraisReels"> | null {
  const lu = lecteur(saisie, index);
  const salaires = lu("Salaires bruts") ?? 0;
  const autres = lu("Autres revenus imposables") ?? 0;
  const deduction = lu("Déduction des salaires") ?? 0;
  const minimale = lu("Déduction minimale") ?? 0;
  const brut = salaires + autres;
  if (brut === 0 || !proche(brut - deduction - minimale, saisie.salaires[index])) {
    return null;
  }
  // Au-delà de 10 %, la déduction ne peut venir que des frais réels.
  const reels = minimale === 0 && deduction > Math.round(brut * 0.1) + 1;
  return { salaires, autres, fraisReels: reels ? deduction : 0 };
}

/** Les recettes déclarées, si l'avis les donne et que le montant net n'a pas été corrigé. */
function bncLus(saisie: Saisie, index: Index): number | null {
  const lu = lecteur(saisie, index);
  return lu("BNC nets") === saisie.bnc[index] ? (lu("BNC déclarés") ?? null) : null;
}

/** L'abattement appliqué dit la nature des revenus exonérés : 34 % pour des recettes, 10 % pour des salaires. */
function exoneresLus(
  saisie: Saisie,
  index: Index,
): Pick<Declare, "salairesExoneres" | "recettesExonerees"> | null {
  const declares = lecteur(saisie, index)("Revenus exonérés déclarés");
  if (declares === undefined) {
    return null;
  }
  if (proche(declares * 0.66, saisie.exoneres[index])) {
    return { salairesExoneres: 0, recettesExonerees: declares };
  }
  return proche(declares * 0.9, saisie.exoneres[index]) ? { salairesExoneres: declares, recettesExonerees: 0 } : null;
}

export function questionsDe(saisie: Saisie, index: Index): Questions {
  return {
    salaires: saisie.salaires[index] > 0 && salairesLus(saisie, index) === null,
    bnc: saisie.bnc[index] > 0 && bncLus(saisie, index) === null,
    exoneres: saisie.exoneres[index] > 0 && exoneresLus(saisie, index) === null,
  };
}

function declareDe(saisie: Saisie, index: Index, prenom: string): { montants: Declare; manques: string[] } {
  const reponses: MontantsDeclares = saisie.declares[index] ?? RIEN_DECLARE;
  const questions = questionsDe(saisie, index);
  const manques: string[] = [];
  const montants: Declare = {
    salaires: 0,
    autres: 0,
    pensions: 0,
    fraisReels: 0,
    bnc: 0,
    salairesExoneres: 0,
    recettesExonerees: 0,
  };
  const demander = (total: number, net: number, nom: string) => {
    if (total === 0) {
      manques.push(`Indiquez ${nom} pour ${prenom}.`);
    } else if (total < net) {
      manques.push(`Pour ${prenom}, ${nom} ne peuvent pas être inférieurs au montant net indiqué à l'étape Revenus.`);
    }
  };
  if (questions.salaires) {
    montants.salaires = reponses.salaires ?? 0;
    montants.pensions = reponses.pensions ?? 0;
    montants.fraisReels = reponses.fraisReels ?? 0;
    demander(montants.salaires + montants.pensions, saisie.salaires[index], "les salaires ou les pensions déclarés");
  } else if (saisie.salaires[index] > 0) {
    Object.assign(montants, salairesLus(saisie, index));
  }
  if (questions.bnc) {
    montants.bnc = reponses.bnc ?? 0;
    demander(montants.bnc, saisie.bnc[index], "les bénéfices non commerciaux déclarés");
  } else if (saisie.bnc[index] > 0) {
    montants.bnc = bncLus(saisie, index) ?? 0;
  }
  if (questions.exoneres) {
    montants.salairesExoneres = reponses.salairesExoneres ?? 0;
    montants.recettesExonerees = reponses.recettesExonerees ?? 0;
    demander(
      montants.salairesExoneres + montants.recettesExonerees,
      saisie.exoneres[index],
      "les revenus exonérés déclarés",
    );
  } else if (saisie.exoneres[index] > 0) {
    Object.assign(montants, exoneresLus(saisie, index));
  }
  if (reponses.naissance === null) {
    if (naissanceObligatoire(saisie)) {
      manques.push(`Indiquez l'année de naissance pour ${prenom}.`);
    }
  } else if (reponses.naissance < saisie.annee - 120 || reponses.naissance > saisie.annee - 16) {
    manques.push(`Vérifiez l'année de naissance indiquée pour ${prenom}.`);
  }
  return { montants, manques };
}

/** Cases d'une personne : la première colonne pour le déclarant 1, la seconde pour le déclarant 2. */
const CASES: Record<keyof Declare, { codes: Paire<string>; libelle: string }> = {
  salaires: { codes: ["1AJ", "1BJ"], libelle: "Salaires" },
  autres: { codes: ["1AP", "1BP"], libelle: "Autres revenus imposables (chômage, préretraite)" },
  pensions: { codes: ["1AS", "1BS"], libelle: "Pensions et retraites" },
  fraisReels: { codes: ["1AK", "1BK"], libelle: "Frais réels" },
  bnc: { codes: ["5HQ", "5IQ"], libelle: "Bénéfices non commerciaux (micro-BNC)" },
  salairesExoneres: { codes: ["1AC", "1BC"], libelle: "Salaires exonérés, pour le taux effectif" },
  recettesExonerees: { codes: ["5TE", "5UE"], libelle: "Recettes au versement libératoire" },
};

function casesPersonnelles(saisie: Saisie, index: Index, montants: Declare, colonne: Index): CaseTransmise[] {
  const conjoint = situationDe(saisie).conjoints[index];
  const epargne = Math.round(conjoint.epargneRetraite ?? 0);
  const plafond = colonne === 0 ? "PS" : "PT";
  return [
    { code: ["0DA", "0DB"][colonne], libelle: "Année de naissance", valeur: saisie.declares[index]?.naissance ?? 0 },
    ...(Object.keys(CASES) as (keyof Declare)[]).map((cle) => ({
      code: CASES[cle].codes[colonne],
      libelle: CASES[cle].libelle,
      valeur: montants[cle],
    })),
    { code: ["6NS", "6NT"][colonne], libelle: "Épargne retraite retenue", valeur: epargne },
    {
      code: `6${plafond}`,
      libelle: "Plafond d'épargne retraite, égal au montant retenu",
      valeur: epargne,
      parametres: [
        [`A${plafond}`, "0"],
        [`B${plafond}`, String(epargne)],
        [`C${plafond}`, "0"],
        [`D${plafond}`, "0"],
      ],
    },
    {
      code: ["8HV", "8IV"][colonne],
      libelle: "Prélèvement à la source",
      valeur: Math.round(conjoint.prelevementALaSource),
    },
    { code: ["8HW", "8IW"][colonne], libelle: "Acomptes d'impôt", valeur: Math.round(conjoint.acomptes ?? 0) },
    ...(demiPartTransmise(saisie.demiParts[index], saisie)
      ? [{ code: ["0AP", "0AF"][colonne], libelle: "Invalidité du déclarant", valeur: 1 }]
      : []),
  ];
}

/** Seule une demi-part entière correspond à une case du simulateur. */
function demiPartTransmise(demiParts: number, saisie: Saisie): boolean {
  return doitCompterLesEnfants(saisie) && demiParts === 1;
}

function casesEnfants({ exclusifs, alternes }: EnfantsACharge): CaseTransmise[] {
  return [
    { code: "0CF", libelle: "Enfants à charge", valeur: exclusifs },
    { code: "0CH", libelle: "Enfants en résidence alternée", valeur: alternes },
  ];
}

/** Montants que le simulateur ne rattache à personne, pour une personne ou pour les deux. */
function casesCommunes(saisie: Saisie, qui: Index[], credit: number): CaseTransmise[] {
  const { conjoints } = situationDe(saisie);
  const somme = (champ: "csgDeductible" | "revenusForfaitaires" | "don" | "donDifficulte" | "donDifficulteReleve") =>
    Math.round(qui.reduce((total: number, index) => total + (conjoints[index][champ] ?? 0), 0));
  const placements = somme("revenusForfaitaires");
  const releves = somme("donDifficulteReleve");
  return [
    { code: "6DE", libelle: "CSG déductible", valeur: somme("csgDeductible") },
    { code: "2TR", libelle: "Revenus de capitaux mobiliers", valeur: placements },
    { code: "2BH", libelle: "Dont déjà soumis aux prélèvements sociaux", valeur: placements },
    { code: "2CK", libelle: "Impôt déjà prélevé par la banque", valeur: Math.round(credit) },
    { code: "7UD", libelle: "Dons aux personnes en difficulté", valeur: somme("donDifficulte") - releves },
    { code: "7UQ", libelle: "Dons aux personnes en difficulté, plafond relevé", valeur: releves },
    { code: "7UF", libelle: "Autres dons", valeur: somme("don") },
  ];
}

/** Enfants de chacun. Sans comptage, chaque demi-part en plus est un enfant à charge. */
function enfantsDe(saisie: Saisie): Paire<EnfantsACharge> {
  if (doitCompterLesEnfants(saisie)) {
    return saisie.charges ?? [SANS_ENFANT, SANS_ENFANT];
  }
  if (surplusDeParts(saisie.parts) === 0) {
    return [SANS_ENFANT, SANS_ENFANT];
  }
  const [un, deux] = partsEnfants(saisie);
  return [
    { exclusifs: Math.round(un * 2), alternes: 0 },
    { exclusifs: Math.round(deux * 2), alternes: 0 },
  ];
}

export function adresseOfficielle(annee: number, situation: "M" | "C", cases: CaseTransmise[]): string {
  const parametres = new URLSearchParams([
    ["pre_situation_famille", situation],
    ...cases.flatMap((ligne) => ligne.parametres ?? [[ligne.code, String(ligne.valeur)]]),
  ]);
  return `https://simulateur-ir-ifi.impots.gouv.fr/cgi-bin/calc-${annee + 1}.cgi?${parametres}`;
}

function resultatSansOutreMer(saisie: Saisie): Resultat {
  const situation = situationDe(saisie);
  const [un, deux] = situation.conjoints;
  return repartir({ ...situation, conjoints: [{ ...un, reductionLue: 0 }, { ...deux, reductionLue: 0 }] });
}

/** L'impôt que le simulateur affiche, y compris sous le seuil de recouvrement. */
function impotAffiche(resultat: Resultat, pour: Comparaison["pour"]): number {
  if (pour !== "foyer") {
    return resultat.impotsIndividuels[pour] + resultat.impotsNonReclames[pour];
  }
  return resultat.impotMoteur === 0 ? Math.max(0, resultat.impotMoteurAvantSeuil) : resultat.impotMoteur;
}

const siDifferent = (montant: number, reference: number) => (montant === reference ? null : montant);

export function comparaisonsDe(saisie: Saisie): Comparaison[] {
  const prenoms = prenomsAffiches(saisie);
  const resultat = repartir(situationDe(saisie));
  const sansReduction = resultatSansOutreMer(saisie);
  const enfants = enfantsDe(saisie);
  const declares = ([0, 1] as const).map((index) => declareDe(saisie, index, prenoms[index]));
  const { credit } = resultat.forfaitaire;

  const comparer = (
    base: Omit<Comparaison, "cases" | "adresse">,
    situation: "M" | "C",
    toutes: CaseTransmise[],
  ): Comparaison => {
    const cases = toutes.filter((ligne) => ligne.valeur > 0);
    return {
      ...base,
      cases,
      adresse: base.manques.length === 0 ? adresseOfficielle(saisie.annee, situation, cases) : null,
    };
  };

  const foyer = comparer(
    {
      pour: "foyer",
      manques: [...declares[0].manques, ...declares[1].manques],
      attendu: resultat.impotMoteur,
      nonReclame: resultat.impotMoteur === 0 ? Math.max(0, resultat.impotMoteurAvantSeuil) : 0,
      sansOutreMer: siDifferent(impotAffiche(sansReduction, "foyer"), impotAffiche(resultat, "foyer")),
    },
    "M",
    [
      ...casesEnfants({
        exclusifs: enfants[0].exclusifs + enfants[1].exclusifs,
        alternes: enfants[0].alternes + enfants[1].alternes,
      }),
      ...casesPersonnelles(saisie, 0, declares[0].montants, 0),
      ...casesPersonnelles(saisie, 1, declares[1].montants, 1),
      ...casesCommunes(saisie, [0, 1], credit[0] + credit[1]),
      { code: "8EA", libelle: "Avance sur réductions et crédits d'impôt", valeur: saisie.avance },
    ],
  );
  const separes = ([0, 1] as const).map((index) =>
    comparer(
      {
        pour: index,
        manques: declares[index].manques,
        attendu: resultat.impotsIndividuels[index],
        nonReclame: resultat.impotsNonReclames[index],
        sansOutreMer: siDifferent(impotAffiche(sansReduction, index), impotAffiche(resultat, index)),
      },
      "C",
      [
        ...casesEnfants(enfants[index]),
        ...casesPersonnelles(saisie, index, declares[index].montants, 0),
        ...casesCommunes(saisie, [index], credit[index]),
      ],
    ),
  );
  return [foyer, ...separes];
}

export type LigneNonTransmise = { nom: string; effet: string };

/** Ce que cette simulation contient et que l'adresse ne porte pas, avec l'effet sur la comparaison. */
export function lignesNonTransmises(saisie: Saisie): LigneNonTransmise[] {
  const lignes: LigneNonTransmise[] = saisie.lues
    .filter((valeur) => valeur.libelle.startsWith(NON_CALCULE))
    .map((valeur) => ({
      nom: valeur.libelle.slice(NON_CALCULE.length),
      effet: "L'outil ne calcule pas cette ligne. Les deux montants peuvent être identiques, et différer de votre avis.",
    }));
  if (anomaliesDe(saisie).some(({ id }) => id === "reductions-inconnues")) {
    lignes.push({
      nom: "Une réduction d'impôt de votre avis",
      effet: "L'outil ne la reconnaît pas. Les deux montants peuvent être identiques, et différer de votre avis.",
    });
  }
  if (saisie.outreMer > 0) {
    lignes.push({
      nom: "Réduction outre-mer",
      effet: "L'outil en tient compte, mais ne la transmet pas. L'impôt du simulateur officiel peut donc être plus élevé. Quand c'est le cas, le montant à comparer est indiqué pour chaque simulation.",
    });
  }
  if (doitCompterLesEnfants(saisie) && saisie.demiParts.some((demiParts) => demiParts > 0 && demiParts !== 1)) {
    lignes.push({
      nom: "Demi-parts d'invalidité ou d'ancien combattant",
      effet: "L'outil ne sait pas à quelle case du simulateur elles correspondent. L'impôt du simulateur officiel peut être plus élevé.",
    });
  }
  return lignes;
}
