import { SEUIL_RECOUVREMENT, SEUIL_SOLDE, parametresDe, type ParametresAnnee } from "./annees";
import { formaterEuros } from "./euros";

type Paire<T> = [T, T];

export type LignePrompt = { libelle: string; valeurs: Paire<number>; provenance: Paire<string> };
export type LigneFoyer = { libelle: string; valeur: number; provenance: string };

export type EntreePrompt = {
  prenoms: Paire<string>;
  annee: number;
  partsFoyer: number;
  partsIndividuelles: Paire<number>;
  demiPartsPropres?: Paire<number>;
  documents: string;
  declarants: LignePrompt[];
  foyer: LigneFoyer[];
  compte: string;
  /** Compte qui a reçu l'avance sur réductions et crédits d'impôt, s'il y en a eu une. */
  compteAvance?: string;
  horsCouple: Paire<number>;
  methodeChoisie: string;
  methodes: { titre: string; parts: Paire<number>; phrase: string }[];
  incertitudes: string[];
  /** Règles propres à ce foyer (taux effectif, option du surcoût), ajoutées au contexte. */
  complements?: string[];
  /** Ce que chacun a déjà versé à l'autre pour cet impôt. */
  reequilibragesAnterieurs?: Paire<number>;
  /** De quoi comparer avec le simulateur officiel. */
  simulateurOfficiel?: ComparaisonOfficielle;
};

export type ComparaisonOfficielle = {
  comparaisons: { nom: string; adresse: string | null; manques: string[]; attendu: number; sansOutreMer?: number | null }[];
  nonTransmises: string[];
};

/**
 * Le texte que l'utilisateur copie dans l'IA de son choix pour faire relire l'analyse.
 * Instructions d'abord, informations ensuite ; chaque montant dit à quel déclarant il appartient.
 */
export function promptVerification(entree: EntreePrompt): string {
  const [p1, p2] = entree.prenoms;
  const entete = `| | ${p1} (déclarant 1) | ${p2} (déclarant 2) |`;
  const separation = "| --- | --- | --- |";
  const tableDeclarants = entree.declarants.map(
    (ligne) =>
      `| ${ligne.libelle} | ${formaterEuros(ligne.valeurs[0])} (${ligne.provenance[0]}) | ${formaterEuros(ligne.valeurs[1])} (${ligne.provenance[1]}) |`,
  );
  const tableFoyer = entree.foyer.map(
    (ligne) => `| ${ligne.libelle} | ${formaterEuros(ligne.valeur)} | ${ligne.provenance} |`,
  );
  const tableMethodes = entree.methodes.map(
    (methode) =>
      `| ${methode.titre}${methode.titre === entree.methodeChoisie ? " (choisie)" : ""} | ${formaterEuros(methode.parts[0])} | ${formaterEuros(methode.parts[1])} | ${methode.phrase} |`,
  );
  const [verse1, verse2] = entree.reequilibragesAnterieurs ?? [0, 0];
  const avecAnterieurs = verse1 + verse2 > 0;
  const parts = (nombre: number) => nombre.toLocaleString("fr-FR");

  return [
    "# Instructions",
    "",
    "## Contexte",
    "",
    `Un couple marié ou pacsé a déclaré ensemble ses revenus ${entree.annee} en France. L'administration fiscale a calculé un seul impôt sur le revenu pour le foyer, en général prélevé sur un compte joint. Le couple veut savoir combien l'un devrait verser à l'autre pour que chacun ait payé sa juste part de cet impôt.`,
    "",
    "Un outil a fait ce calcul. Il part de l'impôt que chacun aurait payé en déclarant séparément (« impôt hors couple ») : ses propres revenus, sa propre épargne retraite déduite, sa CSG déductible, ses propres dons en réduction d'impôt, sa réduction outre-mer, et ses propres parts. « Séparément » veut dire : comme deux personnes qui vivent ensemble sans être mariées ni pacsées, donc sans demi-part de parent isolé. Il propose ensuite trois façons de répartir l'impôt du barème.",
    "",
    "L'impôt du barème est l'impôt net du foyer, moins l'impôt au taux forfaitaire sur les revenus de capitaux mobiliers, plus le prélèvement forfaitaire déjà fait par la banque. L'impôt au taux forfaitaire et ce prélèvement ne passent pas par les trois méthodes : chacun en reçoit une part proportionnelle à ses revenus de capitaux mobiliers.",
    "",
    "- **Prorata de l'impôt individuel** : l'impôt du barème est réparti en proportion de l'impôt hors couple de chacun.",
    "- **Bonus partagé** : chacun part de son impôt hors couple, puis on lui retire la moitié de l'écart entre la somme des impôts hors couple et l'impôt du barème. Cet écart est une économie quand il est positif, et un surcoût quand il est négatif. Si une part est négative et l'autre positive, le couple choisit. Soit la part dont le signe est contraire à celui de l'impôt du barème est ramenée à zéro, et l'autre part devient égale à cet impôt : la part négative est donc ramenée à zéro quand le foyer paie un impôt, et la part positive quand il est remboursé. Quand l'impôt du barème est nul, les deux parts sont à zéro. Soit les deux parts sont gardées telles quelles, et la personne dont la part est positive reverse la différence à l'autre. Dans les deux cas, la somme des deux parts reste égale à l'impôt du barème. Quand ce choix se pose, il est indiqué plus bas.",
    "- **Prorata des revenus** : l'impôt du barème est réparti en proportion du revenu imposable de chacun (revenus nets, moins l'épargne retraite, moins la CSG déductible). Les revenus exonérés ne comptent pas dans cette base.",
    "",
    "Les parts sont arrondies à l'euro. Si la somme des deux parts ne fait pas le total, l'écart est ajouté à la part dont l'arrondi s'éloignait le plus du montant avant arrondi.",
    ...(entree.complements && entree.complements.length > 0 ? ["", ...entree.complements] : []),
    "",
    "Pour chaque déclarant, le versement se calcule ainsi : part d'impôt selon la méthode, plus sa part d'impôt au taux forfaitaire, plus ses prélèvements sociaux, moins son prélèvement à la source, moins ses acomptes d'impôt et de prélèvements sociaux, moins le prélèvement forfaitaire déjà fait par la banque pour lui, moins la part du solde qu'il a payée. Si le solde est passé par le compte joint, le déclarant 1 en supporte la moitié arrondie à l'euro supérieur, et le déclarant 2 le reste. Celui dont le montant est positif verse cette somme à l'autre. L'avance de janvier sur les réductions d'impôt est reprise dans le solde : elle ne compte pas si un seul compte l'a reçue et rendue. Sinon, ajoute à chacun ce qu'il en a reçu, et retire-lui ce qu'il en a rendu dans le solde. La part du solde ci-dessus se calcule sans cette avance.",
    ...(avecAnterieurs
      ? [
          "",
          "Le couple a déjà échangé de l'argent pour équilibrer cet impôt, en dehors de l'administration fiscale : ce sont les « rééquilibrages antérieurs ». Retire à chacun ce qu'il a déjà versé à l'autre, et ajoute-lui ce qu'il en a reçu. Le versement proposé est donc ce qu'il reste à verser, et son sens peut s'inverser si trop a été versé. Ces montants ne changent ni l'impôt, ni les parts d'impôt des trois méthodes. Le couple a jugé lui-même ce qui en fait partie : l'outil compte chaque montant en entier.",
        ]
      : []),
    "",
    "## Ce que je te demande",
    "",
    `1. Vérifie d'abord les paramètres internes de l'outil pour les revenus ${entree.annee}, listés plus bas. Ils ne viennent pas du document du couple. Compare-les au barème officiel de cette année : tranches, taux, décote, plafond d'une demi-part. S'ils diffèrent, l'erreur vient de la configuration de l'outil, et le calcul qui suit ne peut pas être juste.`,
    "2. Recalcule l'impôt hors couple de chaque déclarant avec ces paramètres et les réductions pour dons décrites avec eux, à partir des seules informations ci-dessous.",
    "3. Recalcule les parts d'impôt des trois méthodes et le versement de chacune.",
    "4. Compare tes résultats à ceux de l'outil, ligne par ligne.",
    "5. Pour chaque écart, remonte jusqu'à sa source et dis s'il vient :",
    "   - d'une information mal saisie ou mal attribuée par l'utilisateur (par exemple les deux déclarants inversés, ou un don attribué à la mauvaise personne), et ce qu'il doit corriger ;",
    "   - des paramètres internes (tranches, décote ou plafond) qui ne correspondent pas au barème officiel de l'année ;",
    "   - ou d'une erreur de calcul ou d'une limite de l'outil.",
    "6. Dis si les points incertains listés à la fin peuvent changer le versement, et dans quel sens.",
    ...(entree.simulateurOfficiel
      ? [
          "7. Propose au couple de comparer avec le simulateur officiel des impôts, à partir des adresses données dans la partie « Simulateur officiel des impôts ». Si tu peux ouvrir une page web, demande d'abord son accord au couple, car ouvrir une adresse transmet ses montants au site des impôts. Sinon, demande-lui de coller chaque adresse dans un nouvel onglet et de te donner le montant de la ligne « Impôt sur le revenu net ». Compare ensuite ce montant à celui de l'outil et au tien, et explique chaque écart. N'invente jamais le résultat du simulateur officiel : tant que tu ne l'as pas, dis que cette comparaison reste à faire.",
        ]
      : []),
    "",
    "N'invente aucun montant. Si une information te manque, dis laquelle. Réponds en français, avec des phrases simples et des montants explicites.",
    "",
    "# Informations",
    "",
    parametresInternes(entree.annee),
    "",
    "## Le foyer",
    "",
    `- Déclarant 1 : ${p1}. Déclarant 2 : ${p2}. Les prénoms seuls sont donnés, aucune autre donnée personnelle.`,
    `- Revenus ${entree.annee}, ${parts(entree.partsFoyer)} parts pour le foyer.`,
    `- Parts retenues pour l'impôt hors couple : ${parts(entree.partsIndividuelles[0])} pour ${p1}, ${parts(entree.partsIndividuelles[1])} pour ${p2}. Chaque enfant compte chez la personne qui l'aurait eu à charge : une demi-part pour chacun de ses deux premiers enfants, une part à partir du troisième, la moitié en résidence alternée. La somme peut donc être différente des parts du foyer.`,
    ...(entree.demiPartsPropres && entree.demiPartsPropres[0] + entree.demiPartsPropres[1] > 0
      ? [
          `- Demi-parts d'invalidité ou d'ancien combattant comprises dans ces parts : ${parts(entree.demiPartsPropres[0])} pour ${p1}, ${parts(entree.demiPartsPropres[1])} pour ${p2}.`,
        ]
      : []),
    `- Source des montants : ${entree.documents}.`,
    `- Compte bancaire sur lequel le solde a été prélevé ou remboursé : ${entree.compte}.`,
    ...(entree.compteAvance ? [`- Compte bancaire qui a reçu l'avance sur réductions et crédits d'impôt : ${entree.compteAvance}.`] : []),
    "",
    "## Montants par déclarant",
    "",
    entete,
    separation,
    ...tableDeclarants,
    ...(avecAnterieurs
      ? [
          `| Rééquilibrages antérieurs, versés à l'autre déclarant | ${formaterEuros(verse1)} (saisi par l'utilisateur) | ${formaterEuros(verse2)} (saisi par l'utilisateur) |`,
        ]
      : []),
    "",
    "## Montants du foyer",
    "",
    "| | Montant | Provenance |",
    "| --- | --- | --- |",
    ...tableFoyer,
    "",
    "## Résultats de l'outil",
    "",
    `Impôt hors couple : ${formaterEuros(entree.horsCouple[0])} pour ${p1}, ${formaterEuros(entree.horsCouple[1])} pour ${p2}.`,
    "",
    `| Méthode | Part d'impôt, ${p1} | Part d'impôt, ${p2} | Versement proposé |`,
    "| --- | --- | --- | --- |",
    ...tableMethodes,
    "",
    ...(entree.simulateurOfficiel ? [...partieSimulateur(entree.simulateurOfficiel), ""] : []),
    "## Points incertains",
    "",
    ...(entree.incertitudes.length > 0
      ? entree.incertitudes.map((texte) => `- ${texte}`)
      : [    "- Aucun point incertain relevé par l'outil."]),
  ].join("\n");
}

function phraseSansOutreMer(montant: number | null | undefined): string {
  return typeof montant === "number"
    ? ` Sans la réduction outre-mer, qui n'est pas transmise, il calcule ${formaterEuros(montant)} : c'est ce montant qu'il faut comparer au simulateur officiel.`
    : "";
}

function partieSimulateur({ comparaisons, nonTransmises }: ComparaisonOfficielle): string[] {
  return [
    "## Simulateur officiel des impôts",
    "",
    "Chaque adresse ouvre directement le résultat du simulateur de l'administration fiscale. Elle contient les montants déclarés, avant la déduction de 10 % et les abattements, sans prénom ni nom. Si une page de maintenance s'affiche, il faut coller l'adresse dans un nouvel onglet ou réessayer plus tard.",
    "",
    ...comparaisons.map(({ nom, adresse, manques, attendu, sansOutreMer }) =>
      adresse
        ? `- ${nom} : l'outil calcule ${formaterEuros(attendu)} d'impôt sur le revenu net.${phraseSansOutreMer(sansOutreMer)} Adresse : ${adresse}`
        : `- ${nom} : l'outil calcule ${formaterEuros(attendu)} d'impôt sur le revenu net. L'adresse n'a pas pu être préparée. ${manques.join(" ")} Cette information se saisit à l'étape « Comparer avec le Simulateur officiel des Impôts » de l'outil.`,
    ),
    "",
    "Le simulateur officiel ne calcule ni les trois méthodes, ni le versement. Son résultat n'engage pas l'administration : l'avis d'impôt reste la référence. Un impôt inférieur à 61 € peut y être affiché, alors que l'outil retient 0 €. L'épargne retraite transmise est celle que l'avis retient, avec un plafond du même montant. Les prélèvements sociaux ne sont pas transmis.",
    ...(nonTransmises.length > 0
      ? ["", "Ce qui n'est pas transmis pour ce foyer :", "", ...nonTransmises.map((ligne) => `- ${ligne}`)]
      : []),
  ];
}

function parametresInternes(annee: number): string {
  const parametres = parametresDe(annee);
  const titre = `## Paramètres internes de l'outil pour les revenus ${annee}`;
  if (!parametres) {
    return `${titre}\n\nL'outil n'a aucun barème enregistré pour cette année. Le calcul ne peut pas être vérifié.`;
  }
  let plancher = 0;
  const tranches = parametres.tranches.map((tranche) => {
    const taux = `${Math.round(tranche.taux * 100)} %`;
    if (!Number.isFinite(tranche.jusqua)) {
      return `| Au-delà de ${formaterEuros(plancher)} | ${taux} |`;
    }
    const ligne = `| De ${formaterEuros(plancher)} à ${formaterEuros(tranche.jusqua)} | ${taux} |`;
    plancher = tranche.jusqua;
    return ligne;
  });
  const tauxDecote = (parametres.decote.taux * 100).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  });
  return [
    titre,
    "",
    "Ces chiffres sont ceux que l'outil a utilisés pour cette année. Ils ne sont pas lus sur le document du couple. Ils doivent être comparés au barème officiel.",
    "",
    "| Tranche du revenu par part | Taux |",
    "| --- | --- |",
    ...tranches,
    "",
    `Décote : la décote vaut le plafond moins ${tauxDecote} % de l'impôt brut, et zéro si ce résultat est négatif. On la retranche ensuite de l'impôt brut. L'impôt après décote ne descend pas en dessous de zéro. Le plafond est de ${formaterEuros(parametres.decote.seule)} pour une personne seule et de ${formaterEuros(parametres.decote.commune)} pour un couple.`,
    `Plafond de l'avantage lié à une demi-part : ${formaterEuros(parametres.plafondDemiPart)}. Quand ce plafond joue, une demi-part d'invalidité ou d'ancien combattant ouvre droit à une réduction complémentaire de ${formaterEuros(parametres.reductionDemiPart)} au plus, sans dépasser la hausse due au plafond.`,
    `Seuil de recouvrement : un impôt inférieur à ${formaterEuros(SEUIL_RECOUVREMENT)}, avant déduction des crédits d'impôt, n'est pas réclamé et compte pour ${formaterEuros(0)} (article 1657, 1 bis, du Code général des impôts). Un prélèvement déjà fait par la banque s'impute d'abord sur cet impôt : seul ce qui le dépasse est remboursé. L'outil applique cette règle au foyer et à l'impôt hors couple de chacun. Les prélèvements sociaux sont jugés à part, avec le même seuil.`,
    `Petit reste à payer : quand il reste moins de ${formaterEuros(SEUIL_SOLDE)} à payer, une fois tout déduit, l'administration ne le réclame pas (article 1657, 2, du Code général des impôts). Le compte bancaire ne compte alors pas. L'outil répartit ce reste comme la méthode : en proportion de l'impôt hors couple, en proportion des revenus imposables, ou par moitié pour le bonus partagé. La part de chacun remplace sa part du solde.`,
    "Réduction pour dons : 66 % du montant retenu, dans la limite de 20 % du revenu imposable, sans dépasser l'impôt de la personne.",
    donsAuxPersonnesEnDifficulte(parametres),
  ].join("\n");
}

function donsAuxPersonnesEnDifficulte({ plafondDonsDifficulte, donsDifficulteReleves }: ParametresAnnee): string {
  const regle = `Dons aux personnes en difficulté : 75 % du montant retenu, jusqu'à ${formaterEuros(plafondDonsDifficulte)} de dons, puis 66 % au-delà, sans dépasser l'impôt de la personne.`;
  return donsDifficulteReleves
    ? `${regle} Les dons faits à partir du ${donsDifficulteReleves.depuis} portent ce plafond à ${formaterEuros(donsDifficulteReleves.plafond)} au total, et ceux d'avant cette date y restent limités à ${formaterEuros(plafondDonsDifficulte)}.`
    : regle;
}

const LIBELLE_IMPOT_FORFAITAIRE = "Impôt au taux forfaitaire sur les revenus de capitaux mobiliers";
const LIBELLE_CREDIT_FORFAITAIRE = "Prélèvement forfaitaire déjà fait par la banque";

/**
 * Montants du foyer que les méthodes ne répartissent pas.
 * Lus sur l'avis quand ils y figurent, sinon calculés à 12,8 % des revenus attribués.
 */
export function lignesImpotForfaitaire(entree: {
  impotLu: { valeur: number; document: string } | null;
  creditLu: { valeur: number; document: string } | null;
  revenus: number;
  impotCalcule: number;
  creditCalcule: number;
}): LigneFoyer[] {
  const ligne = (libelle: string, valeur: number, provenance: string): LigneFoyer => ({
    libelle,
    valeur,
    provenance,
  });
  if (entree.impotLu || entree.creditLu) {
    return [
      ligne(
        LIBELLE_IMPOT_FORFAITAIRE,
        entree.impotLu?.valeur ?? 0,
        entree.impotLu ? `lu sur ${entree.impotLu.document}` : "non lu : l'outil retient 0 €",
      ),
      ligne(
        LIBELLE_CREDIT_FORFAITAIRE,
        entree.creditLu?.valeur ?? 0,
        entree.creditLu ? `lu sur ${entree.creditLu.document}` : "non lu : l'outil retient 0 €",
      ),
    ];
  }
  if (entree.revenus <= 0 && entree.impotCalcule === 0 && entree.creditCalcule === 0) {
    return [];
  }
  return [
    ligne(
      LIBELLE_IMPOT_FORFAITAIRE,
      entree.impotCalcule,
      "calculé : 12,8 % des revenus de capitaux mobiliers",
    ),
    ligne(
      LIBELLE_CREDIT_FORFAITAIRE,
      entree.creditCalcule,
      "calculé : le même montant que l'impôt au taux forfaitaire, faute de prélèvement lu sur le document",
    ),
  ];
}
