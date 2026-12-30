import { SEUIL_RECOUVREMENT, parametresDe, sociauxSousLeSeuil } from "@/repartition/annees";
import { formaterEuros } from "@/repartition/euros";
import type { Conjoint } from "@/repartition/repartir";
import type { Champ, Paire, PosteSocial, Saisie, ValeurLue } from "./saisie";

/**
 * Table unique des étapes. Elle est la seule source de leur ordre et de leur titre.
 * Un montant que le couple attribue (total, répartition ou lignes, valeur lue) y est décrit
 * une seule fois : lecture du document, visibilité, blocage, récapitulatif et vérification
 * s'en déduisent. Ajouter un tel montant, c'est ajouter une entrée ici, et le champ dans la saisie.
 */

export type Etape =
  | "introduction"
  | "documents"
  | "declarants"
  | "foyer"
  | "enfants"
  | "revenus"
  | "epargne"
  | "csg"
  | "dons"
  | "difficulte"
  | "outreMer"
  | "pas"
  | "acomptes"
  | "sociaux"
  | "acomptesSociaux"
  | "capitauxMobiliers"
  | "compte"
  | "anterieurs"
  | "repartition"
  | "verification"
  | "simulateurOfficiel";

/** Total du foyer, sa répartition (deux cases ou des lignes) et la valeur lue sur le document. */
export type MontantAttribuable = {
  total: number;
  parts: Paire<string> | null;
  lignes: PosteSocial[] | null;
  lu: ValeurLue | undefined;
};

export type CleMontant = Extract<
  Champ,
  "csg" | "don" | "donDifficulte" | "outreMer" | "pas" | "acomptes" | "sociaux" | "acomptesSociaux" | "capitauxMobiliers"
>;

type CleParts =
  | "csgParts"
  | "donParts"
  | "donDifficulteParts"
  | "outreMerParts"
  | "pasParts"
  | "acomptesParts"
  | "acomptesSociauxParts";
type CleLignes = "postes" | "capitauxMobiliersPostes";

export type ChampConjoint = keyof Pick<
  Conjoint,
  | "prelevementALaSource"
  | "acomptes"
  | "csgDeductible"
  | "don"
  | "donDifficulte"
  | "reductionLue"
  | "prelevementsSociaux"
  | "acomptesSociaux"
  | "revenusForfaitaires"
>;

export type NoticeEtape = { ton: "ok" | "attention" | "texte"; texte: string };
/** Une ligne lue sur la déclaration pour chaque déclarant ; absente si elle n'y figure pas. */
export type SourcesParDeclarant = Paire<ValeurLue | undefined>;
export type LecteurValeur = (libelle: string) => { valeur: number } | undefined;
type Textes = readonly string[] | ((saisie: Saisie) => readonly string[]);
type Aides = readonly string[] | ((saisie: Saisie, lue: LecteurValeur) => readonly string[]);

type MontantCommun = {
  cleTotal: CleMontant;
  libelles: readonly string[];
  champConjoint: ChampConjoint;
  /** Titre du bloc « Vos réponses », s'il diffère du titre de l'étape. */
  titreRecap: string;
  libellePrompt: string;
  /** Où la ligne se place dans le texte de vérification, entre les lignes qui ne sont pas des montants. */
  groupePrompt: "apresEpargne" | "apresExoneres";
  ligneFoyer?: string;
  ordreFoyer?: number;
  /** Libellés de la déclaration qui donnent la part de chaque déclarant, et leurs cases. */
  detailDeclaration?: readonly [string, string];
  casesDeclaration?: readonly [string, string];
  textes: Textes;
  /** Précisions utiles que les documents ne donnent pas, affichées en bleu. */
  infos?: Textes;
  label: string;
  caseFiscale?: string;
  aide: Aides;
  /** Autres montants lus sur le document et cités à cette étape, chacun avec sa provenance. */
  precisions?: readonly string[];
  notices?: (saisie: Saisie, lue: LecteurValeur) => NoticeEtape[];
  rappel?: (saisie: Saisie, lue: LecteurValeur) => string | null;
  /** Le total reste affiché, mais il ne se répartit pas et ne change pas le versement. */
  horsVersement?: (saisie: Saisie) => boolean;
};

export type DefinitionMontant = MontantCommun &
  (
    | { forme: "parts"; cleParts: CleParts }
    | { forme: "lignes"; cleLignes: CleLignes; exempleLigne: string }
  );

type Composant =
  | "introduction"
  | "documents"
  | "declarants"
  | "foyer"
  | "enfants"
  | "revenus"
  | "epargne"
  | "montant"
  | "compte"
  | "anterieurs"
  | "repartition"
  | "verification"
  | "simulateurOfficiel";

type Recap = "documents" | "declarants" | "foyer" | "enfants" | "revenus" | "epargne" | "montant" | "compte" | "anterieurs";
type Blocage = "introduction" | "documents" | "declarants" | "foyer" | "enfants" | "revenus" | "compte" | "montant";
type Prerempli = "documents" | "declarants" | "foyer" | "revenus" | "montant";

export type DefinitionEtape = {
  id: Etape;
  titre: string;
  /** Absente : l'étape est toujours dans le parcours. */
  visible?: (saisie: Saisie) => boolean;
  /** Inconnue tant que le document n'est pas lu (ou, pour les parts, tant qu'elles ne sont pas confirmées). */
  inconnu?: "parts" | "document";
  /** Vrai si l'étape ne compte pas dans l'avancement : elle ne pose aucune question nécessaire au résultat. */
  horsAvancement?: boolean;
  composant: Composant;
  recap: Recap | null;
  /** Rang dans « Vos réponses ». L'ordre des étapes à l'écran n'est pas celui du récapitulatif. */
  recapRang?: number;
  titreRecap?: string;
  blocage: Blocage | null;
  prerempli: Prerempli | null;
  montant?: DefinitionMontant;
};

const siPresent =
  (cle: CleMontant) =>
  (saisie: Saisie): boolean =>
    saisie.mode === "manuel" || saisie[cle] > 0;

/**
 * Part déductible de la CSG sur les revenus du patrimoine. Brochure pratique de la DGFiP, « Charges déductibles du
 * revenu », qui dit aussi que la CSG liée à la case 2BH n'est pas comprise dans le montant prérempli de la case 6DE.
 */
const TAUX_CSG_DEDUCTIBLE = 0.068;

const csg: DefinitionMontant = {
  forme: "parts",
  cleTotal: "csg",
  cleParts: "csgParts",
  libelles: ["CSG déductible"],
  champConjoint: "csgDeductible",
  titreRecap: "CSG déductible",
  libellePrompt: "CSG déductible",
  groupePrompt: "apresExoneres",
  textes: (saisie) => {
    const avant = saisie.annee - 1;
    return [
      `Cette CSG vient en général des prélèvements sociaux calculés sur vos revenus ${avant}. L'administration en déduit une partie de votre revenu imposable l'année suivante. Le plus souvent, il s'agit de loyers, de revenus d'une activité indépendante qui n'ont pas supporté de cotisations sociales, ou de plus-values.`,
      `Pour savoir quels revenus l'ont produite, ouvrez votre avis d'impôt sur les revenus ${avant}, à la rubrique « Prélèvements sociaux ». Le tableau « Détail des revenus » donne leur nature et leur montant. En dessous, la ligne « Montant de CSG déductible sur revenus du patrimoine » doit afficher le même montant que cette étape.`,
      ...(saisie.csg > 0
        ? [
            `La partie déductible représente en général 6,8 % des revenus concernés. ${formaterEuros(saisie.csg)} de CSG déductible correspondent donc à environ ${formaterEuros(Math.round(saisie.csg / TAUX_CSG_DEDUCTIBLE))} de revenus : cherchez un montant proche dans ce tableau.`,
          ]
        : []),
      `Votre déclaration des revenus ${avant} indique ensuite, pour une activité indépendante, à quel déclarant appartient ce revenu. Pour un loyer ou une plus-value, elle ne le précise pas toujours : la CSG revient à la personne qui détenait le bien. Elle baisse l'impôt de cette personne.`,
    ];
  },
  infos: [
    "Les revenus de capitaux mobiliers « déjà soumis aux prélèvements sociaux avec CSG déductible » (case 2BH) n'expliquent ce montant que si vous avez choisi de les imposer au barème (case 2OP). L'administration ajoute alors cette déduction elle-même. S'ils sont imposés au taux forfaitaire, ils n'en donnent aucune.",
    "Si un avis de dégrèvement a annulé ces prélèvements sociaux par la suite, il indique aussi la baisse de CSG déductible, et l'année au titre de laquelle vous devez la déclarer.",
  ],
  label: "CSG déductible",
  caseFiscale: "6DE",
  aide: ["Sur votre avis, ligne « CSG déductible », sous le revenu brut global. Laissez 0 si cela ne vous concerne pas."],
};

const dons: DefinitionMontant = {
  forme: "parts",
  cleTotal: "don",
  cleParts: "donParts",
  libelles: ["Don du foyer", "Don déclaré"],
  champConjoint: "don",
  titreRecap: "Dons",
  libellePrompt: "Dons (montant retenu)",
  groupePrompt: "apresEpargne",
  textes: [
    "Un don à une association ou à une fondation donne droit à une réduction d'impôt de 66 % du montant retenu. Votre avis indique le total du foyer, pas qui a donné. Indiquez la part de chacun : la réduction d'impôt profite à la personne qui a fait le don.",
  ],
  label: "Montant retenu des dons",
  caseFiscale: "7UF",
  precisions: ["Don déclaré", "Réduction dons"],
  aide: () => [
    "Sur votre avis, ligne « Dons aux oeuvres », colonne « Montant retenu ». Le montant retenu tient compte des plafonds. Laissez 0 si vous n'avez fait aucun don.",
  ],
};

const difficulte: DefinitionMontant = {
  forme: "parts",
  cleTotal: "donDifficulte",
  cleParts: "donDifficulteParts",
  libelles: ["Don aux personnes en difficulté"],
  champConjoint: "donDifficulte",
  titreRecap: "Dons aux personnes en difficulté",
  libellePrompt: "Dons aux personnes en difficulté",
  groupePrompt: "apresExoneres",
  textes: (saisie) => {
    const parametres = parametresDe(saisie.annee);
    const plafond = parametres?.plafondDonsDifficulte ?? 1_000;
    const releve = parametres?.donsDifficulteReleves;
    const complement = releve
      ? ` Ce plafond passe à ${formaterEuros(releve.plafond)} avec les dons faits à partir du ${releve.depuis}.`
      : "";
    return [
      `Les dons aux organismes qui fournissent gratuitement repas, logement ou soins à des personnes en difficulté (par exemple les Restos du cœur, le Secours populaire, la Croix-Rouge pour ces actions) ouvrent droit à une réduction de 75 %, jusqu'à ${formaterEuros(plafond)} de dons pour les revenus ${saisie.annee}. Au-delà, la réduction redevient de 66 %.${complement}`,
      "Comme pour les autres dons, votre avis donne le total du foyer, pas qui a donné. Indiquez la part de chacun : la réduction d'impôt profite à la personne qui a fait le don.",
    ];
  },
  label: "Montant retenu des dons aux personnes en difficulté",
  caseFiscale: "7UD",
  aide: (saisie) => {
    const releve = parametresDe(saisie.annee)?.donsDifficulteReleves;
    const caseReleve = releve ? `, plus la case 7UQ pour les dons faits à partir du ${releve.depuis}` : "";
    return [
      `Sur votre déclaration, case 7UD${caseReleve}. Sur votre avis, ligne des dons aux organismes d'aide aux personnes en difficulté. Laissez 0 si vous n'en avez pas fait.`,
    ];
  },
};

const outreMer: DefinitionMontant = {
  forme: "parts",
  cleTotal: "outreMer",
  cleParts: "outreMerParts",
  libelles: ["Réduction outre-mer"],
  champConjoint: "reductionLue",
  titreRecap: "Réduction outre-mer",
  libellePrompt: "Réduction outre-mer",
  groupePrompt: "apresExoneres",
  textes: [
    "Un investissement dans une entreprise ou un logement outre-mer donne droit à une réduction d'impôt. Elle baisse l'impôt de la personne qui a investi. Si elle est plus grande que cet impôt, il tombe à 0 €, sans remboursement.",
    "Votre avis ne dit pas qui a investi. Indiquez la part de chacun : tout à l'un, tout à l'autre, moitié chacun, ou un autre partage si vous avez investi des montants différents.",
  ],
  label: "Réduction d'impôt outre-mer",
  aide: [
    "Sur votre avis, rubrique « Réductions d'impôt », ligne de l'investissement outre-mer, colonne « Réduction ». Laissez 0 si cela ne vous concerne pas.",
  ],
};

/** Les lignes de la déclaration qui donnent la part de chacun, ou `null` si elle n'en donne aucune. */
export function sourcesDetail(saisie: Saisie, montant: DefinitionMontant): SourcesParDeclarant | null {
  const lignes = montant.detailDeclaration?.map((libelle) =>
    saisie.lues.find((valeur) => valeur.libelle === libelle && valeur.origine === "declaration"),
  );
  return lignes?.some((ligne) => ligne !== undefined) ? [lignes[0], lignes[1]] : null;
}

/** Le détail que la déclaration donne pour ce montant, ou `null` si elle ne le donne pas. */
function detailDeclare(saisie: Saisie, montant: DefinitionMontant): Paire<number> | null {
  const sources = sourcesDetail(saisie, montant);
  return sources && [sources[0]?.valeur ?? 0, sources[1]?.valeur ?? 0];
}

/** Vrai si les deux cases reprennent encore le détail de la déclaration, sans correction. */
function detailRepris(saisie: Saisie, montant: DefinitionMontant): boolean {
  const detail = detailDeclare(saisie, montant);
  if (!detail || montant.forme !== "parts") {
    return false;
  }
  const parts = saisie[montant.cleParts];
  return Number(parts[0] || 0) === detail[0] && Number(parts[1] || 0) === detail[1];
}

/** Dit d'où vient le détail, ou pourquoi celui de la déclaration n'a pas été repris. */
function noticeDetail(saisie: Saisie, montant: DefinitionMontant): NoticeEtape | null {
  const detail = detailDeclare(saisie, montant);
  if (!detail || !montant.casesDeclaration) {
    return null;
  }
  const cases = `cases ${montant.casesDeclaration[0]} et ${montant.casesDeclaration[1]}`;
  if (detailRepris(saisie, montant)) {
    return {
      ton: "ok",
      texte: `✓ Le détail vient de votre déclaration des revenus (${cases}). Vérifiez-le ci-dessous.`,
    };
  }
  const somme = detail[0] + detail[1];
  const total = saisie[montant.cleTotal];
  return somme === total
    ? null
    : {
        ton: "texte",
        texte: `Votre déclaration des revenus indique ${formaterEuros(somme)} (${cases}), alors que le total retenu ici est de ${formaterEuros(total)}. Vérifiez quel montant est le bon, puis indiquez la part de chacun.`,
      };
}

const pas: DefinitionMontant = {
  forme: "parts",
  cleTotal: "pas",
  cleParts: "pasParts",
  libelles: ["Retenue à la source"],
  champConjoint: "prelevementALaSource",
  titreRecap: "Prélèvement à la source",
  libellePrompt: "Prélèvement à la source déjà payé",
  groupePrompt: "apresEpargne",
  ligneFoyer: "Prélèvement à la source, total",
  ordreFoyer: 1,
  detailDeclaration: ["Retenue à la source, conjoint 1", "Retenue à la source, conjoint 2"],
  casesDeclaration: ["8HV", "8IV"],
  textes: [
    "C'est l'impôt déjà retenu pendant l'année sur les salaires, pensions et allocations, par l'employeur ou la caisse qui les verse. Chacun a payé celui de ses propres revenus : il vient en déduction de ce qu'il doit.",
  ],
  label: "Total du prélèvement à la source",
  aide: [
    "Sur votre avis, ligne « Retenue à la source prélevée par vos verseurs de revenus ». Le détail par déclarant est sur votre déclaration des revenus, cases 8HV et 8IV, ou sur vos bulletins de salaire.",
  ],
  notices: (saisie) => {
    const notice = noticeDetail(saisie, pas);
    if (notice) {
      return [notice];
    }
    if (saisie.pas > 0) {
      return [
        {
          ton: "texte",
          texte: "Votre avis ne donne que le total. Indiquez ce qui a été prélevé sur les revenus de chacun : vous le trouverez sur votre déclaration des revenus (case 8HV pour le déclarant 1, 8IV pour le déclarant 2).",
        },
      ];
    }
    return [];
  },
};

const acomptes: DefinitionMontant = {
  forme: "parts",
  cleTotal: "acomptes",
  cleParts: "acomptesParts",
  libelles: ["Acomptes d'impôt sur le revenu"],
  champConjoint: "acomptes",
  titreRecap: "Acomptes",
  libellePrompt: "Acomptes déjà payés",
  groupePrompt: "apresEpargne",
  ligneFoyer: "Acomptes, total",
  ordreFoyer: 2,
  detailDeclaration: ["Acomptes d'impôt sur le revenu, conjoint 1", "Acomptes d'impôt sur le revenu, conjoint 2"],
  casesDeclaration: ["8HW", "8IW"],
  notices: (saisie) => [noticeDetail(saisie, acomptes)].filter((notice) => notice !== null),
  textes: [
    "Les acomptes sont des versements d'impôt prélevés pendant l'année sur votre compte bancaire, pour les revenus qu'aucun employeur ne prélève : bénéfices non commerciaux, loyers. Comme le prélèvement à la source, ils viennent en déduction de ce que doit celui qui les a payés.",
  ],
  label: "Total des acomptes",
  aide: [
    "Sur votre avis, ligne « Acomptes prélevés sur votre compte bancaire ». Le détail par déclarant est sur votre déclaration des revenus, cases 8HW et 8IW. Laissez 0 si vous n'en avez pas.",
  ],
};

/** Le solde de l'avis est plus petit que les prélèvements sociaux : des acomptes ont pu être payés sans être lus. */
function acomptesSociauxManquants(saisie: Saisie): boolean {
  return (
    saisie.soldeSociaux !== null &&
    saisie.sociaux >= SEUIL_RECOUVREMENT &&
    saisie.sociaux - saisie.soldeSociaux > 1
  );
}

/**
 * Prélèvements sociaux que l'administration ne demande pas : l'avis donne un solde nul sans qu'aucun acompte
 * l'explique, ou leur total est sous le seuil de recouvrement, jugé à part de l'impôt sur le revenu.
 */
export function sociauxNonDemandes(saisie: Saisie): boolean {
  return (saisie.soldeSociaux === 0 && saisie.acomptesSociaux === 0) || sousLeSeuil(saisie);
}

function sousLeSeuil(saisie: Saisie): boolean {
  return saisie.sociaux > 0 && sociauxSousLeSeuil(saisie.sociaux, saisie.acomptesSociaux, saisie.soldeSociaux);
}

/** Explique pourquoi les prélèvements sociaux ne sont pas demandés. `null` s'ils le sont. */
export function phraseSoldeSociauxNul(saisie: Saisie): string | null {
  if (!sociauxNonDemandes(saisie)) {
    return null;
  }
  if (sousLeSeuil(saisie) && saisie.soldeSociaux !== 0) {
    return `L'administration ne réclame pas des prélèvements sociaux inférieurs à ${formaterEuros(SEUIL_RECOUVREMENT)}. Ces ${formaterEuros(saisie.sociaux)} ne changent donc pas ce que l'un devrait verser à l'autre, et vous n'avez pas à les répartir.`;
  }
  const lu = (libelle: string) => saisie.lues.find((valeur) => valeur.libelle === libelle)?.valeur;
  const revenus = lu("Revenus au taux forfaitaire");
  const dejaSoumis = lu("RCM déjà soumis aux prélèvements sociaux");
  const credit = lu("Crédit prélèvement forfaitaire");
  const ecart =
    revenus !== undefined && dejaSoumis !== undefined
      ? `Ils portent sur ${formaterEuros(revenus - dejaSoumis)}. C'est l'écart entre vos revenus de capitaux mobiliers (${formaterEuros(revenus)}) et la case 2BH (${formaterEuros(dejaSoumis)}). Cette case est la part de ces revenus sur laquelle la banque a déjà prélevé les prélèvements sociaux.`
      : "Ils portent sur l'écart entre vos revenus de capitaux mobiliers et la case 2BH. Cette case est la part de ces revenus sur laquelle la banque a déjà prélevé les prélèvements sociaux.";
  const deuxCk =
    credit !== undefined
      ? `La case 2CK, ${formaterEuros(credit)}, est le crédit d'impôt de 12,8 % déjà pris par la banque. Ce ne sont pas ces prélèvements sociaux.`
      : "La case 2CK est le crédit d'impôt de 12,8 % déjà pris par la banque. Ce ne sont pas ces prélèvements sociaux.";
  return `L'administration calcule ${formaterEuros(saisie.sociaux)} de prélèvements sociaux. ${ecart} ${deuxCk} Le solde de ces prélèvements est de ${formaterEuros(0)}. L'administration ne les demande pas. Ils ne changent pas ce que l'un devrait verser à l'autre, et vous n'avez pas à les répartir.`;
}

/** Cases de la déclaration qui donnent, par déclarant, les revenus d'activité indépendante soumis à ces prélèvements. */
export const CASES_REVENUS_SOCIAUX = ["5HY", "5IY"] as const;
export const LIBELLES_REVENUS_SOCIAUX = [
  "Revenus soumis aux prélèvements sociaux, conjoint 1",
  "Revenus soumis aux prélèvements sociaux, conjoint 2",
] as const;

/** Vrai pour la ligne « Revenus professions non salariées » de l'avis, ou pour une ligne des cases 5HY et 5IY. */
export function estActiviteIndependante(poste: PosteSocial): boolean {
  return (
    CASES_REVENUS_SOCIAUX.some((nom) => nom === poste.caseFiscale) ||
    /professions? non salariée/i.test(poste.revenu?.source.bloc ?? "")
  );
}

/** Vrai si le montant et le déclarant de cette ligne sont encore ceux des documents. */
function declarantRepris(poste: PosteSocial): boolean {
  const declarant = CASES_REVENUS_SOCIAUX.findIndex((nom) => nom === poste.caseFiscale);
  return declarant >= 0 && poste.pour === declarant && poste.montant === String(poste.revenu?.calcule);
}

/** Dit d'où viennent les lignes de prélèvements sociaux, et quel déclarant reste à indiquer. */
function noticesSociaux(saisie: Saisie): NoticeEtape[] {
  const lignes = saisie.postes.filter((poste) => poste.revenu !== undefined);
  if (lignes.length === 0 || saisie.sociaux === 0 || sociauxNonDemandes(saisie)) {
    return [];
  }
  const plusieurs = lignes.length > 1;
  const cases = [...new Set(lignes.filter(declarantRepris).map((poste) => poste.caseFiscale))];
  const complet = lignes.length === saisie.postes.length && lignes.every(declarantRepris);
  const origine = plusieurs
    ? `✓ Ces ${lignes.length} lignes ont été extraites de la rubrique « Prélèvements sociaux » de votre avis.`
    : "✓ Cette ligne a été extraite de la rubrique « Prélèvements sociaux » de votre avis.";
  const declarant =
    cases.length > 0
      ? ` Pour les revenus d'une activité indépendante, le déclarant vient de votre déclaration des revenus (${cases.length > 1 ? "cases" : "case"} ${cases.join(" et ")}).`
      : "";
  const suite = complet && detailIntact(saisie) ? " Vous n'avez rien à choisir : vérifiez, puis continuez." : "";
  const notices: NoticeEtape[] = [{ ton: "ok", texte: `${origine}${declarant}${suite}` }];

  const sansDeclarant = lignes.filter((poste) => poste.pour === null);
  const independante = sansDeclarant.find(estActiviteIndependante);
  if (independante?.revenu) {
    const declares = LIBELLES_REVENUS_SOCIAUX.reduce(
      (somme, libelle) => somme + (saisie.lues.find((valeur) => valeur.libelle === libelle)?.valeur ?? 0),
      0,
    );
    const base = independante.revenu.source.valeur;
    notices.push({
      ton: "attention",
      texte:
        declares > 0 && declares !== base
          ? `Votre déclaration des revenus indique ${formaterEuros(declares)} de revenus d'activité indépendante soumis aux prélèvements sociaux (cases 5HY et 5IY), alors que votre avis en compte ${formaterEuros(base)}. Le déclarant n'a donc pas été repris. Indiquez à qui revient cette ligne.`
          : "Votre avis ne précise pas à quel déclarant appartiennent les revenus d'activité indépendante. En général, votre déclaration des revenus l'indique : case 5HY pour le déclarant 1, case 5IY pour le déclarant 2.",
    });
  }
  if (sansDeclarant.some((poste) => !estActiviteIndependante(poste))) {
    notices.push({
      ton: "attention",
      texte:
        "Pour les intérêts, les dividendes, les loyers ou les plus-values, votre avis ne précise pas à qui ils appartiennent. Indiquez-le pour chaque ligne concernée.",
    });
  }
  return notices;
}

/** Vrai si les lignes sont encore celles des documents : le texte peut alors citer leurs montants. */
function detailIntact(saisie: Saisie): boolean {
  return (
    saisie.postes.length > 0 &&
    saisie.postes.every((poste) => poste.revenu && poste.montant === String(poste.revenu.calcule)) &&
    saisie.postes.reduce((somme, poste) => somme + (poste.revenu?.calcule ?? 0), 0) === saisie.sociaux
  );
}

/** Dit, avec les montants du foyer, ce que sont ces prélèvements et de quel revenu ils viennent. */
function textesSociauxDetailles(saisie: Saisie): string[] {
  const intro = `Votre avis compte ${formaterEuros(saisie.sociaux)} de prélèvements sociaux, qui s'ajoutent à votre impôt sur le revenu. Ce sont la CSG, la CRDS et le prélèvement de solidarité, que l'administration calcule sur certains revenus.`;
  const [seul, ...autres] = saisie.postes;
  if (autres.length > 0 || !seul?.revenu) {
    return [
      intro,
      `Ils viennent de ${saisie.postes.length} revenus. Chaque ligne ci-dessous indique le revenu concerné et le calcul. Chacun doit les prélèvements sociaux de ses propres revenus.`,
    ];
  }
  const { source, taux } = seul.revenu;
  const revenu = formaterEuros(source.valeur);
  const calcul =
    taux === null
      ? ""
      : ` L'administration en prélève ${taux.toLocaleString("fr-FR")} %, soit ${formaterEuros(saisie.sociaux)}.`;
  const nature = estActiviteIndependante(seul)
    ? `${revenu} de revenus d'une activité indépendante`
    : `${revenu} sur la ligne « ${source.bloc} » de votre avis`;
  if (!declarantRepris(seul) || (seul.pour !== 0 && seul.pour !== 1)) {
    return [intro, `Ils viennent d'un seul revenu : ${nature}.${calcul} La personne qui a perçu ce revenu les doit.`];
  }
  const prenom = saisie.prenoms[seul.pour].trim() || `Le déclarant ${seul.pour + 1}`;
  const memeQueRevenus =
    saisie.bnc[seul.pour] === source.valeur
      ? " C'est le même montant que ses bénéfices non commerciaux nets, à l'étape Revenus."
      : "";
  return [
    intro,
    `Ils viennent d'un seul revenu : ${nature}.${calcul}`,
    `${prenom} a perçu ce revenu, d'après la case ${seul.caseFiscale} de votre déclaration, et doit donc ces ${formaterEuros(saisie.sociaux)}.${memeQueRevenus}`,
  ];
}

const TEXTE_SOCIAUX =
  "Les prélèvements sociaux (CSG, CRDS, prélèvement de solidarité) portent sur les revenus de l'épargne et du patrimoine : intérêts, dividendes, loyers, plus-values. Ils portent aussi sur les revenus d'une activité indépendante qui n'ont pas supporté de cotisations sociales. Ils sont dus par la personne qui a perçu ces revenus.";

const sociaux: DefinitionMontant = {
  forme: "lignes",
  cleTotal: "sociaux",
  cleLignes: "postes",
  exempleLigne: "Par exemple, intérêts d'un compte à terme",
  libelles: ["Prélèvements sociaux"],
  champConjoint: "prelevementsSociaux",
  titreRecap: "Prélèvements sociaux",
  libellePrompt: "Prélèvements sociaux",
  groupePrompt: "apresEpargne",
  ligneFoyer: "Prélèvements sociaux, total",
  ordreFoyer: 3,
  horsVersement: sociauxNonDemandes,
  textes: (saisie) => {
    const phrase = phraseSoldeSociauxNul(saisie);
    if (phrase) {
      return [phrase];
    }
    if (detailIntact(saisie)) {
      return textesSociauxDetailles(saisie);
    }
    return saisie.postes.some((poste) => poste.revenu !== undefined)
      ? [TEXTE_SOCIAUX]
      : [
          TEXTE_SOCIAUX,
          "Votre avis d'imposition donne la nature de ces revenus, mais pas à qui ils appartiennent. Ajoutez une ligne par revenu concerné et indiquez à qui elle revient. Pour une activité indépendante, votre déclaration des revenus l'indique : case 5HY pour le déclarant 1, case 5IY pour le déclarant 2.",
        ];
  },
  infos: (saisie) =>
    !sociauxNonDemandes(saisie) && saisie.sociaux > 0 && saisie.postes.some(declarantRepris)
      ? [
          "Une activité indépendante paie en général ses cotisations et contributions sociales à l'Urssaf ou à la MSA. Les cases 5HY et 5IY sont réservées aux revenus qui ne les ont pas supportées : l'administration calcule alors elle-même ces prélèvements. Si ce revenu a déjà été soumis à ces cotisations, vérifiez votre déclaration, car il n'avait pas à figurer dans ces cases.",
        ]
      : [],
  notices: noticesSociaux,
  label: "Total des prélèvements sociaux",
  aide: [
    "Sur votre avis, ligne « Total des prélèvements sociaux nets ». Le détail des revenus concernés (épargne, loyers, plus-values, activité indépendante) figure juste au-dessus. Laissez 0 si vous n'en avez pas.",
  ],
};

const acomptesSociaux: DefinitionMontant = {
  forme: "parts",
  cleTotal: "acomptesSociaux",
  cleParts: "acomptesSociauxParts",
  libelles: ["Acomptes de prélèvements sociaux"],
  champConjoint: "acomptesSociaux",
  titreRecap: "Acomptes de prélèvements sociaux",
  libellePrompt: "Acomptes de prélèvements sociaux déjà payés",
  groupePrompt: "apresEpargne",
  ligneFoyer: "Acomptes de prélèvements sociaux, total",
  ordreFoyer: 4,
  detailDeclaration: ["Acomptes de prélèvements sociaux, conjoint 1", "Acomptes de prélèvements sociaux, conjoint 2"],
  casesDeclaration: ["8HX", "8IX"],
  textes: [
    "Des acomptes de prélèvements sociaux sont parfois prélevés pendant l'année sur votre compte bancaire, le plus souvent pour des loyers. Ils viennent en déduction de ce que doit la personne qui les a payés.",
  ],
  label: "Total des acomptes de prélèvements sociaux",
  aide: [
    "Sur votre avis, rubrique « Prélèvements sociaux », ligne « Acomptes prélevés sur votre compte bancaire ». Le détail par déclarant est sur votre déclaration des revenus, cases 8HX et 8IX. Laissez 0 si vous n'en avez pas.",
  ],
  notices: (saisie) => [noticeDetail(saisie, acomptesSociaux)].filter((notice) => notice !== null),
};

/** Vrai si des lignes viennent encore du détail par organisme de la déclaration. */
function capitauxRepris(saisie: Saisie): boolean {
  return saisie.capitauxMobiliersPostes.some((poste) => poste.lu !== undefined);
}

/** Dit d'où viennent les lignes et ce qu'il reste à indiquer, ou pourquoi elles n'ont pas été reprises. */
function noticesCapitaux(saisie: Saisie): NoticeEtape[] {
  const lignes = saisie.capitauxMobiliersPostes.filter((poste) => poste.lu !== undefined);
  if (lignes.length === 0) {
    return saisie.versementsDeclares > 0 && saisie.versementsDeclares !== saisie.capitauxMobiliers
      ? [
          {
            ton: "attention",
            texte: `Votre déclaration des revenus détaille ${formaterEuros(saisie.versementsDeclares)} de revenus de capitaux mobiliers, alors que le total retenu ici est de ${formaterEuros(saisie.capitauxMobiliers)}. Ce détail n'a donc pas été repris. Vérifiez quel montant est le bon, puis ajoutez une ligne par compte ou contrat.`,
          },
        ]
      : [];
  }
  const cases = [...new Set(lignes.map((poste) => poste.caseFiscale))].sort();
  const nomCases = cases.length > 1 ? `cases ${cases.slice(0, -1).join(", ")} et ${cases.at(-1)}` : `case ${cases[0]}`;
  const somme = lignes.reduce((total, poste) => total + (poste.lu?.valeur ?? 0), 0);
  const plusieurs = lignes.length > 1;
  const origine = plusieurs
    ? `✓ Ces ${lignes.length} lignes ont été extraites de votre déclaration des revenus (${nomCases}).`
    : `✓ Cette ligne a été extraite de votre déclaration des revenus (${nomCases}).`;
  const controle =
    somme === saisie.lus.capitauxMobiliers?.valeur
      ? ` ${plusieurs ? "Leur total" : "Son montant"} correspond aux ${formaterEuros(somme)} de revenus au taux forfaitaire de votre avis.`
      : "";
  const manque: NoticeEtape[] = lignes.some((poste) => poste.pour === null)
    ? [
        {
          ton: "attention",
          texte: plusieurs
            ? "Votre déclaration ne précise pas à quel déclarant appartient chaque ligne. Indiquez-le pour chacune."
            : "Votre déclaration ne précise pas à quel déclarant appartient cette ligne. Indiquez-le ci-dessous.",
        },
      ]
    : [];
  return [{ ton: "ok", texte: `${origine}${controle}` }, ...manque];
}

const TEXTES_CAPITAUX = [
  "Ce sont les revenus de l'épargne imposés au taux forfaitaire de 12,8 %. Le plus souvent, il s'agit de dividendes d'actions, d'intérêts de comptes à terme, d'obligations ou de comptes courants rémunérés, ou de gains sur un contrat d'assurance-vie.",
  "La banque prélève déjà ces 12,8 % pendant l'année, sur le compte de la personne qui détient l'épargne. Votre avis d'imposition les compte puis les déduit. L'impôt et ce prélèvement reviennent donc à la personne qui détient chaque compte ou contrat.",
];

const capitaux: DefinitionMontant = {
  forme: "lignes",
  cleTotal: "capitauxMobiliers",
  cleLignes: "capitauxMobiliersPostes",
  exempleLigne: "Par exemple, dividendes du compte-titres",
  libelles: ["Revenus au taux forfaitaire"],
  champConjoint: "revenusForfaitaires",
  titreRecap: "Revenus de capitaux mobiliers",
  libellePrompt: "Revenus de capitaux mobiliers au taux forfaitaire",
  groupePrompt: "apresExoneres",
  textes: (saisie) =>
    capitauxRepris(saisie)
      ? TEXTES_CAPITAUX
      : [
          ...TEXTES_CAPITAUX,
          "Votre avis d'imposition ne précise pas qui a déjà été prélevé, et il n'est pas possible de le déduire automatiquement, car le détail par déclarant n'y figure pas. Ajoutez une ligne par compte ou contrat et indiquez à qui il appartient.",
        ],
  notices: noticesCapitaux,
  infos: [
    "Les livrets réglementés (livret A, LDDS, LEP) ne sont pas concernés, car ils sont exonérés.",
  ],
  label: "Revenus imposés au taux forfaitaire",
  precisions: ["Impôt proportionnel", "Crédit prélèvement forfaitaire"],
  aide: [
    "Sur votre avis, ligne « Revenus au taux forfaitaire ». Sur votre déclaration, cases 2DC, 2TR et voisines. Laissez 0 si cela ne vous concerne pas.",
  ],
  rappel: (_saisie, lue) => {
    const impot = lue("Impôt proportionnel");
    const credit = lue("Crédit prélèvement forfaitaire");
    if (!impot || !credit) {
      return null;
    }
    return `${formaterEuros(impot.valeur)} d'impôt au taux forfaitaire sur ces revenus, et ${formaterEuros(credit.valeur)} déjà prélevés par la banque.`;
  },
};

function etapeMontant(
  id: Etape,
  titre: string,
  montant: DefinitionMontant,
  options: { visible?: (saisie: Saisie) => boolean; inconnu?: "document"; recapRang: number },
): DefinitionEtape {
  return {
    id,
    titre,
    visible: options.visible,
    inconnu: options.inconnu,
    composant: "montant",
    recap: "montant",
    recapRang: options.recapRang,
    titreRecap: montant.titreRecap,
    blocage: "montant",
    prerempli: "montant",
    montant,
  };
}

export const ETAPES: DefinitionEtape[] = [
  {
    id: "introduction",
    titre: "Introduction",
    horsAvancement: true,
    composant: "introduction",
    recap: null,
    blocage: "introduction",
    prerempli: null,
  },
  {
    id: "documents",
    titre: "Documents",
    visible: (saisie) => saisie.mode !== "manuel",
    composant: "documents",
    recap: "documents",
    recapRang: 10,
    titreRecap: "Documents",
    blocage: "documents",
    prerempli: "documents",
  },
  {
    id: "declarants",
    titre: "Déclarants",
    composant: "declarants",
    recap: "declarants",
    recapRang: 20,
    titreRecap: "Déclarants",
    blocage: "declarants",
    prerempli: "declarants",
  },
  {
    id: "foyer",
    titre: "Foyer",
    composant: "foyer",
    recap: "foyer",
    recapRang: 30,
    titreRecap: "Foyer",
    blocage: "foyer",
    prerempli: "foyer",
  },
  {
    id: "enfants",
    titre: "Enfants",
    visible: (saisie) => saisie.parts > 2,
    inconnu: "parts",
    composant: "enfants",
    recap: "enfants",
    recapRang: 40,
    titreRecap: "Parts d'enfants",
    blocage: "enfants",
    prerempli: null,
  },
  {
    id: "revenus",
    titre: "Revenus",
    composant: "revenus",
    recap: "revenus",
    recapRang: 50,
    titreRecap: "Revenus retenus",
    blocage: "revenus",
    prerempli: "revenus",
  },
  {
    id: "epargne",
    titre: "Épargne retraite",
    composant: "epargne",
    recap: "epargne",
    recapRang: 60,
    titreRecap: "Épargne retraite",
    blocage: null,
    prerempli: "revenus",
  },
  etapeMontant("csg", "CSG déductible", csg, { visible: siPresent("csg"), inconnu: "document", recapRang: 80 }),
  etapeMontant("dons", "Dons", dons, { recapRang: 120 }),
  etapeMontant("difficulte", "Dons aux personnes en difficulté", difficulte, { recapRang: 90 }),
  etapeMontant("outreMer", "Investissement outre-mer", outreMer, {
    visible: siPresent("outreMer"),
    inconnu: "document",
    recapRang: 100,
  }),
  etapeMontant("pas", "Prélèvement à la source", pas, { recapRang: 130 }),
  etapeMontant("acomptes", "Acomptes", acomptes, { recapRang: 140 }),
  etapeMontant("capitauxMobiliers", "Revenus de capitaux mobiliers", capitaux, {
    visible: siPresent("capitauxMobiliers"),
    inconnu: "document",
    recapRang: 110,
  }),
  etapeMontant("sociaux", "Prélèvements sociaux", sociaux, { recapRang: 150 }),
  etapeMontant("acomptesSociaux", "Acomptes de prélèvements sociaux", acomptesSociaux, {
    visible: (saisie) => saisie.acomptesSociaux > 0 || (saisie.sociaux > 0 && (saisie.mode === "manuel" || acomptesSociauxManquants(saisie))),
    inconnu: "document",
    recapRang: 155,
  }),
  {
    id: "compte",
    titre: "Compte bancaire",
    composant: "compte",
    recap: "compte",
    recapRang: 160,
    titreRecap: "Compte prélevé",
    blocage: "compte",
    prerempli: null,
  },
  {
    id: "anterieurs",
    titre: "Rééquilibrages antérieurs",
    horsAvancement: true,
    composant: "anterieurs",
    recap: "anterieurs",
    recapRang: 170,
    blocage: null,
    prerempli: null,
  },
  {
    id: "repartition",
    titre: "Répartition",
    horsAvancement: true,
    composant: "repartition",
    recap: null,
    blocage: null,
    prerempli: null,
  },
  {
    id: "simulateurOfficiel",
    titre: "Comparer avec le Simulateur officiel des Impôts",
    horsAvancement: true,
    composant: "simulateurOfficiel",
    recap: null,
    blocage: null,
    prerempli: null,
  },
  {
    id: "verification",
    titre: "Vérification complémentaire",
    horsAvancement: true,
    composant: "verification",
    recap: null,
    blocage: null,
    prerempli: null,
  },
];

/** L'ordre complet, le même pour toutes les simulations. */
export const ORDRE: Etape[] = ETAPES.map((etape) => etape.id);

export const TITRES: Record<Etape, string> = Object.fromEntries(ETAPES.map((etape) => [etape.id, etape.titre])) as Record<
  Etape,
  string
>;

const PAR_ID = new Map(ETAPES.map((etape) => [etape.id, etape]));

export function etapeParId(id: Etape): DefinitionEtape {
  const etape = PAR_ID.get(id);
  if (!etape) {
    throw new Error(`Étape inconnue : ${id}`);
  }
  return etape;
}

export const MONTANTS: DefinitionMontant[] = ETAPES.flatMap((etape) => (etape.montant ? [etape.montant] : []));

/** Vrai si l'avis a été lu sans que la ligne de ce montant y soit trouvée, et que rien n'a été indiqué depuis. */
export function ligneAbsente(saisie: Saisie, montant: DefinitionMontant): boolean {
  return (
    saisie.avis !== null &&
    saisie[montant.cleTotal] === 0 &&
    !saisie.lues.some((valeur) => montant.libelles.includes(valeur.libelle)) &&
    sourcesDetail(saisie, montant) === null
  );
}

export function lireMontant(saisie: Saisie, montant: DefinitionMontant): MontantAttribuable {
  if (montant.forme === "parts") {
    return {
      total: saisie[montant.cleTotal],
      parts: saisie[montant.cleParts],
      lignes: null,
      lu: saisie.lus[montant.cleTotal],
    };
  }
  return {
    total: saisie[montant.cleTotal],
    parts: null,
    lignes: saisie[montant.cleLignes],
    lu: saisie.lus[montant.cleTotal],
  };
}

/** Écrit le total. Une saisie remet les deux cases à vide ; un document recrée une ligne. */
export function ecrireTotal(
  montant: DefinitionMontant,
  total: number,
  lignesActuelles: PosteSocial[],
  origine: "saisie" | "document",
  creerLigne: (montant: string) => PosteSocial,
): Partial<Saisie> {
  if (montant.forme === "parts") {
    return { [montant.cleTotal]: total, [montant.cleParts]: ["", ""] };
  }
  const lignes =
    origine === "document"
      ? total > 0
        ? [creerLigne(String(total))]
        : []
      : total > 0 && lignesActuelles.length === 0
        ? [creerLigne(String(total))]
        : lignesActuelles;
  return { [montant.cleTotal]: total, [montant.cleLignes]: lignes };
}

export function ecrireParts(montant: DefinitionMontant & { forme: "parts" }, parts: Paire<string>): Partial<Saisie> {
  return { [montant.cleParts]: parts };
}

export function ecrireLignes(montant: DefinitionMontant & { forme: "lignes" }, lignes: PosteSocial[]): Partial<Saisie> {
  return { [montant.cleLignes]: lignes };
}

/** Pose un total déjà réparti, tel que la déclaration le donne pour le prélèvement ou les acomptes. */
export function poserParts(
  montant: DefinitionMontant & { forme: "parts" },
  total: number,
  parts: Paire<string>,
): Partial<Saisie> {
  return { [montant.cleTotal]: total, [montant.cleParts]: parts };
}

type LireChamp = (champ: Champ, libelle: string) => number | undefined;

/** Pré-remplit chaque montant attribuable à partir des libellés du document. */
export function montantsLus(lire: LireChamp, creerLigne: (montant: string) => PosteSocial): Partial<Saisie> {
  return Object.assign(
    {},
    ...MONTANTS.map((montant) => {
      let total = 0;
      for (const libelle of montant.libelles) {
        const valeur = lire(montant.cleTotal, libelle);
        if (valeur !== undefined) {
          total = valeur;
          break;
        }
      }
      return ecrireTotal(montant, total, [], "document", creerLigne);
    }),
  );
}

export function textesDe(montant: DefinitionMontant, saisie: Saisie): readonly string[] {
  return typeof montant.textes === "function" ? montant.textes(saisie) : montant.textes;
}

export function infosDe(montant: DefinitionMontant, saisie: Saisie): readonly string[] {
  return typeof montant.infos === "function" ? montant.infos(saisie) : (montant.infos ?? []);
}

export function aidesDe(montant: DefinitionMontant, saisie: Saisie, lue: LecteurValeur): readonly string[] {
  return typeof montant.aide === "function" ? montant.aide(saisie, lue) : montant.aide;
}

const ATTRIBUE: Paire<string> = ["attribué par l'utilisateur", "attribué par l'utilisateur"];

export function provenanceMontant(saisie: Saisie, montant: DefinitionMontant): Paire<string> {
  if (detailRepris(saisie, montant)) {
    return ["lu sur la déclaration des revenus", "lu sur la déclaration des revenus"];
  }
  if (montant.cleTotal === "sociaux" && saisie.postes.length > 0 && saisie.postes.every(declarantRepris)) {
    const provenance = "calculé d'après l'avis, déclarant lu sur la déclaration des revenus";
    return [provenance, provenance];
  }
  return ATTRIBUE;
}
