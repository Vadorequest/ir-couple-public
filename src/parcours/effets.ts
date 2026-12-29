import { SEUIL_SOLDE } from "@/repartition/annees";
import { formaterEuros } from "@/repartition/euros";
import { METHODES } from "@/repartition/expliquer";
import { phraseReequilibrage, phrasesAnterieurs } from "@/repartition/phrase";
import { repartir, type Conjoint, type Situation } from "@/repartition/repartir";
import { MONTANTS, TITRES, sociauxNonDemandes, type CleMontant, type Etape } from "./catalogue";
import { anomaliesDe, blocageDe, partsEnfants, premiereEtapeOuverte, revenusAbsents, situationDe, valeursMontant } from "./parcours";
import type { Index, Paire, Saisie } from "./saisie";

/** Les étapes qui changent l'impôt hors couple, dans l'ordre du parcours, et ce qu'il faut retirer pour s'en passer. */
const REDUCTIONS: { id: Etape; cause: string; sansConjoint?: Partial<Conjoint>; sansSituation?: Partial<Situation> }[] = [
  { id: "enfants", cause: "ces parts", sansSituation: { attributionEnfants: [0, 0], demiPartsPropres: [0, 0] } },
  { id: "epargne", cause: "ce versement", sansConjoint: { epargneRetraite: 0 } },
  { id: "csg", cause: "cette déduction", sansConjoint: { csgDeductible: 0 } },
  { id: "dons", cause: "ces dons", sansConjoint: { don: 0 } },
  { id: "difficulte", cause: "ces dons", sansConjoint: { donDifficulte: 0, donDifficulteReleve: 0 } },
  { id: "outreMer", cause: "cette réduction", sansConjoint: { reductionLue: 0 } },
];

/** Impôt hors couple de chacun quand seules les `nombre` premières réductions sont comptées. */
function impotsAvec(saisie: Saisie, nombre: number): Paire<number> {
  const situation = REDUCTIONS.slice(nombre).reduce<Situation>(
    (reste, { sansConjoint, sansSituation }) => ({
      ...reste,
      ...sansSituation,
      conjoints: [
        { ...reste.conjoints[0], ...sansConjoint },
        { ...reste.conjoints[1], ...sansConjoint },
      ],
    }),
    situationDe(saisie),
  );
  return repartir(situation).impotsIndividuels;
}

/** Ce que chacun a indiqué à cette étape : des parts pour les enfants, des euros sinon. */
function valeursEtape(saisie: Saisie, id: Etape): Paire<number> {
  if (id === "enfants") {
    return partsEnfants(saisie);
  }
  return id === "epargne" ? saisie.per : valeursDe(saisie, id as CleMontantEtape);
}

type CleMontantEtape = keyof typeof CLES;
const CLES = {
  csg: "csg",
  dons: "don",
  difficulte: "donDifficulte",
  outreMer: "outreMer",
  pas: "pas",
  acomptes: "acomptes",
  capitauxMobiliers: "capitauxMobiliers",
  sociaux: "sociaux",
  acomptesSociaux: "acomptesSociaux",
} as const satisfies Partial<Record<Etape, CleMontant>>;

function valeursDe(saisie: Saisie, id: CleMontantEtape): Paire<number> {
  const montant = MONTANTS.find((candidat) => candidat.cleTotal === CLES[id]);
  return montant ? valeursMontant(saisie, montant) : [0, 0];
}

export type EffetEtape = {
  /** Les phrases de chaque déclarant ; vide si l'étape ne le concerne pas. */
  phrases: Paire<string[]>;
  /** Ce que les montants ne comptent pas encore ; null si rien ne manque. */
  reserve: string | null;
};

const SANS_EFFET: EffetEtape = { phrases: [[], []], reserve: null };

/**
 * Dit, en euros, ce que la réponse donnée à une étape change pour chacun. L'impôt cité est l'impôt hors couple.
 * Il compte les étapes précédentes, jamais les suivantes : l'impôt « après » d'une étape est celui « avant »
 * de la suivante, même quand le couple revient en arrière.
 */
export function effetDe(saisie: Saisie, id: Etape, prenoms: Paire<string>): EffetEtape {
  if (blocageDe(saisie, id) !== null || revenusAbsents(saisie)) {
    return SANS_EFFET;
  }
  const rang = REDUCTIONS.findIndex((reduction) => reduction.id === id);
  if (rang >= 0) {
    return effetReduction(saisie, rang, prenoms);
  }
  const phrases = (dire: (index: Index) => string[]): EffetEtape => ({
    phrases: [dire(0), dire(1)],
    reserve: null,
  });
  switch (id) {
    case "pas":
    case "acomptes":
      return phrases((index) => phrasesDejaPaye(saisie, id, index, prenoms[index]));
    case "capitauxMobiliers":
      return phrases((index) => phrasesForfaitaire(saisie, index, prenoms[index]));
    case "sociaux":
    case "acomptesSociaux":
      return sociauxNonDemandes(saisie) ? SANS_EFFET : phrases((index) => phrasesSociaux(saisie, id, index, prenoms[index]));
    default:
      return SANS_EFFET;
  }
}

function effetReduction(saisie: Saisie, rang: number, prenoms: Paire<string>): EffetEtape {
  const { id, cause } = REDUCTIONS[rang];
  const valeurs = valeursEtape(saisie, id);
  if (valeurs[0] <= 0 && valeurs[1] <= 0) {
    return SANS_EFFET;
  }
  const avant = impotsAvec(saisie, rang);
  const apres = impotsAvec(saisie, rang + 1);
  const dire = (index: Index) =>
    valeurs[index] > 0 ? phrasesReduction(prenoms[index], cause, avant[index], apres[index]) : [];
  const suivantes = REDUCTIONS.slice(rang + 1)
    .filter((reduction) => {
      const total = reduction.id === "epargne" ? saisie.per[0] + saisie.per[1] : saisie[CLES[reduction.id as "csg"]];
      return total > 0;
    })
    .map((reduction) => TITRES[reduction.id]);
  return {
    phrases: [dire(0), dire(1)],
    reserve:
      suivantes.length > 0
        ? `Ces montants ne tiennent pas encore compte ${suivantes.length > 1 ? "des étapes suivantes" : "de l'étape suivante"} : ${suivantes.join(", ")}.`
        : null,
  };
}

function phrasesReduction(prenom: string, cause: string, avant: number, apres: number): string[] {
  if (avant === apres) {
    return [
      apres === 0
        ? `En déclarant séparément, ${prenom} n'aurait pas eu d'impôt à payer, même sans ${cause}.`
        : `En déclarant séparément, ${prenom} aurait dû payer ${formaterEuros(apres)} d'impôt, avec ou sans ${cause}.`,
    ];
  }
  const economie = `soit ${formaterEuros(avant - apres)} d'économie`;
  return [
    `Sans ${cause}, en déclarant séparément, ${prenom} aurait dû payer ${formaterEuros(avant)} d'impôt.`,
    apres === 0
      ? `Grâce à ${cause}, ${prenom} n'aurait plus d'impôt à payer, ${economie}.`
      : `Grâce à ${cause}, ${prenom} ne devrait payer que ${formaterEuros(apres)} d'impôt, ${economie}.`,
  ];
}

function resteHorsCouple(reste: number): string {
  if (reste === 0) {
    return "il ne serait rien resté à payer";
  }
  return reste > 0
    ? `il serait resté ${formaterEuros(reste)} à payer`
    : `l'administration aurait remboursé ${formaterEuros(-reste)}`;
}

function phrasesDejaPaye(saisie: Saisie, id: "pas" | "acomptes", index: Index, prenom: string): string[] {
  const montant = valeursDe(saisie, id)[index];
  if (montant <= 0) {
    return [];
  }
  const impot = impotsAvec(saisie, REDUCTIONS.length)[index];
  if (impot === 0) {
    const total = id === "pas" ? montant : montant + valeursDe(saisie, "pas")[index];
    return [
      `${prenom} a déjà payé ces ${formaterEuros(montant)}.`,
      `En déclarant séparément, ${prenom} n'aurait pas eu d'impôt à payer : l'administration aurait remboursé ${formaterEuros(total)}${total > montant ? " en tout, prélèvement à la source compris" : ""}.`,
    ];
  }
  const deduction = `${prenom} a déjà payé ces ${formaterEuros(montant)} : ils viennent donc en déduction de son impôt.`;
  const du = `En déclarant séparément, ${prenom} aurait dû payer ${formaterEuros(impot)} d'impôt.`;
  if (id === "pas") {
    return [deduction, `${du} Une fois ce prélèvement déduit, ${resteHorsCouple(impot - montant)}.`];
  }
  const retenu = valeursDe(saisie, "pas")[index];
  const avant = impot - retenu;
  return [
    deduction,
    retenu > 0
      ? `En déclarant séparément, ${resteHorsCouple(avant)} après le prélèvement à la source. Une fois ces acomptes déduits, ${resteHorsCouple(avant - montant)}.`
      : `${du} Une fois ces acomptes déduits, ${resteHorsCouple(avant - montant)}.`,
  ];
}

function phrasesForfaitaire(saisie: Saisie, index: Index, prenom: string): string[] {
  if (valeursDe(saisie, "capitauxMobiliers")[index] <= 0) {
    return [];
  }
  const situation = situationDe(saisie);
  const { impot, credit } = repartir(situation).forfaitaire;
  const ajout = `Ces revenus ajoutent ${formaterEuros(impot[index])} d'impôt pour ${prenom}.`;
  if (situation.forfaitaireLu === undefined) {
    // Rien ne dit ce que la banque a pris : le calcul suppose qu'elle a prélevé tout l'impôt.
    return [`${ajout} Sans autre indication, l'outil considère que la banque a déjà prélevé la même somme.`];
  }
  const reste = impot[index] - credit[index];
  const suite =
    reste === 0
      ? " : il ne reste rien à payer sur ces revenus"
      : reste > 0
        ? ` : il reste ${formaterEuros(reste)} à payer sur ces revenus`
        : `, soit ${formaterEuros(-reste)} de plus. Cette différence est déduite de l'impôt`;
  return [`${ajout} La banque a déjà prélevé ${formaterEuros(credit[index])}${suite}.`];
}

function phrasesSociaux(saisie: Saisie, id: "sociaux" | "acomptesSociaux", index: Index, prenom: string): string[] {
  const du = valeursDe(saisie, "sociaux")[index];
  if (id === "sociaux") {
    return du > 0
      ? [`${prenom} doit ${formaterEuros(du)} de prélèvements sociaux, en plus de sa part de l'impôt sur le revenu.`]
      : [];
  }
  const paye = valeursDe(saisie, "acomptesSociaux")[index];
  if (paye <= 0) {
    return [];
  }
  const reste = du - paye;
  const suite =
    reste === 0
      ? "il ne reste rien à payer"
      : reste > 0
        ? `il reste ${formaterEuros(reste)} à payer`
        : `${prenom} a payé ${formaterEuros(-reste)} de trop, et la répartition en tient compte`;
  return [
    `${prenom} a déjà payé ces ${formaterEuros(paye)}. Ses prélèvements sociaux sont de ${formaterEuros(du)} : ${suite}.`,
  ];
}

/** Dit si l'avance reçue change la répartition ; null tant que les deux comptes ne sont pas choisis. */
export function phraseEffetAvance(saisie: Saisie, prenoms: Paire<string>): string | null {
  const { avance, compteAvance, compte } = saisie;
  if (avance <= 0 || compteAvance === null || compte === null) {
    return null;
  }
  const montant = formaterEuros(avance);
  const recue =
    compteAvance === "commun"
      ? `L'avance de ${montant} a été reçue sur le compte joint`
      : `${prenoms[compteAvance]} a reçu l'avance de ${montant}`;
  const mouvement = repartir(situationDe(saisie)).solde + avance;
  if (mouvement >= 0 && mouvement < SEUIL_SOLDE) {
    // Rien n'est prélevé : aucun compte ne rend l'avance, qui reste donc à la personne qui l'a reçue.
    return compteAvance === "commun"
      ? `${recue} : l'outil considère que chacun en a reçu la moitié.`
      : `${recue}, et rien ne sera prélevé pour la reprendre. La répartition sera donc rééquilibrée pour en tenir compte.`;
  }
  if (compteAvance === compte) {
    return `L'avance de ${montant} a été reçue puis reprise sur le même compte : elle ne change pas la répartition.`;
  }
  const lieu =
    compte === "commun"
      ? "le compte joint"
      : compteAvance === "commun"
        ? "le compte personnel choisi plus haut"
        : "le compte de l'autre";
  return mouvement > 0
    ? `${recue}, mais l'impôt est prélevé sur ${lieu}. La répartition sera donc rééquilibrée pour en tenir compte.`
    : `${recue}, mais elle est déduite du remboursement versé sur ${lieu}. La répartition sera donc rééquilibrée pour en tenir compte.`;
}

/** Ce que les rééquilibrages antérieurs changent au versement ; null sans montant, ou s'il manque une réponse. */
export function effetAnterieurs(saisie: Saisie, prenoms: Paire<string>): { phrases: string[]; reserve: string } | null {
  if (premiereEtapeOuverte(saisie, "anterieurs") !== null) {
    return null;
  }
  const resultat = repartir(situationDe(saisie));
  const rappel = phrasesAnterieurs(prenoms, resultat);
  if (rappel.length === 0) {
    return null;
  }
  const aVerifier = anomaliesDe(saisie, resultat).length > 0;
  return {
    phrases: [...rappel, phraseReequilibrage(prenoms, resultat)],
    reserve: `Le versement proposé est calculé selon ${METHODES[saisie.methode].nom}. Vous pourrez choisir une autre méthode de répartition de l'impôt à l'étape suivante.${
      aVerifier ? " Votre simulation a aussi au moins un point à vérifier, qui peut changer ce versement : l'étape suivante l'explique." : ""
    }`,
  };
}
