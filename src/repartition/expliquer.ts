import { SEUIL_RECOUVREMENT, SEUIL_SOLDE, parametresDe } from "./annees";
import { formaterEuros, formaterParts } from "./euros";
import { phraseReequilibrage, phrasesAnterieurs } from "./phrase";
import {
  appliquerChoixSurcout,
  repartir,
  versementSigne,
  type ChoixPartageBonus,
  type PartageBonus,
  type RepartitionRetenue,
  type Resultat,
  type Situation,
} from "./repartir";

type Paire<T> = [T, T];

export type MethodeExpliquee = {
  id: RepartitionRetenue;
  titre: string;
  /** « le prorata de l'impôt individuel », pour « selon … ». */
  nom: string;
  parts: Paire<number>;
  reequilibrage: Resultat["reequilibrage"];
  phrase: string;
  /** Ce qui aurait dû être versé et ce qui l'a déjà été ; vide sans rééquilibrage antérieur. */
  rappelAnterieurs: string[];
  /** D'où vient le versement quand la part d'impôt de la personne qui verse est de 0 € ; null sinon. */
  origineVersement: string | null;
  principe: string;
  pointFort: string;
  limite: string;
  /** Pour chaque déclarant, sa part comparée à l'impôt en déclarant séparément. */
  horsCouple: Paire<string>;
  /** Écart avec la méthode choisie ; null pour la méthode choisie. */
  comparaison: string | null;
};

export type LigneTableau = { libelle: string; valeurs: Paire<number>; total?: boolean };

export type Section = {
  titre: string;
  paragraphes: string[];
  tableau?: LigneTableau[];
};

export type Explication = {
  preambule: string[];
  /** Vrai quand le préambule explique l'écart par la décote : l'écran donne alors un lien pour en savoir plus. */
  ecartDuALaDecote: boolean;
  horsCouple: Paire<number>;
  retenue: MethodeExpliquee;
  methodes: MethodeExpliquee[];
  detail: Section[];
};

export type EntreeExplication = {
  prenoms: Paire<string>;
  salaires: Paire<number>;
  bnc: Paire<number>;
  situation: Situation;
  /** Parts de chacun pour l'impôt hors couple : 1, plus celles de ses enfants et ses demi-parts propres. */
  partsIndividuelles: Paire<number>;
  /** Provenance d'une valeur lue, déjà rédigée : « lu sur l'avis d'impôt, page 2, ligne « … » ». */
  provenance: (libelle: string) => string | null;
  /** Vrai si au moins une anomalie a été relevée. */
  incomplete: boolean;
  /** Versement libératoire payé, saisi pour information : n'entre pas dans le rééquilibrage. */
  versementLiberatoire?: Paire<number>;
};

export const ORDRE: RepartitionRetenue[] = ["prorataDeLImpotIndividuel", "bonusPartage", "prorataDesRevenus"];

export const METHODES: Record<RepartitionRetenue, { titre: string; nom: string }> = {
  prorataDeLImpotIndividuel: {
    titre: "Prorata de l'impôt individuel",
    nom: "le prorata de l'impôt individuel",
  },
  bonusPartage: { titre: "Bonus partagé", nom: "le bonus partagé" },
  prorataDesRevenus: { titre: "Prorata des revenus", nom: "le prorata des revenus" },
};

function pourcent(part: number, total: number): string {
  return `${Math.round((part / total) * 100)} %`;
}



function comparerAuHorsCouple(
  prenom: string,
  part: number,
  seul: number,
  reverse: { montant: number; a: string } | null = null,
): string {
  if (part <= -1) {
    return `${prenom} ne paierait pas d'impôt et recevrait ${formaterEuros(-part)}. En déclarant séparément, ${prenom} aurait payé ${formaterEuros(seul)} d'impôt.`;
  }
  const ecart = part - seul;
  if (Math.abs(ecart) < 1) {
    return `${prenom} paierait ${formaterEuros(part)} d'impôt, autant qu'en déclarant séparément.`;
  }
  const paiement = reverse
    ? `${formaterEuros(part - reverse.montant)} d'impôt et reverserait ${formaterEuros(reverse.montant)} à ${reverse.a}`
    : `${formaterEuros(part)} d'impôt`;
  return `${prenom} paierait ${paiement}, soit ${formaterEuros(Math.abs(ecart))} de ${
    ecart > 0 ? "plus" : "moins"
  } qu'en déclarant séparément.`;
}

function comparer(
  prenoms: Paire<string>,
  methode: Resultat["reequilibrage"],
  retenue: Resultat["reequilibrage"],
  avecAnterieurs: boolean,
): string {
  // Une méthode soldée par un rééquilibrage antérieur demandait bien un versement : il est déjà fait.
  const autre = avecAnterieurs ? "autre " : "";
  const m = versementSigne(methode);
  const r = versementSigne(retenue);
  if (m === r) {
    return "Même versement qu'avec la méthode de répartition de l'impôt choisie.";
  }
  if (r === 0) {
    return `La méthode de répartition de l'impôt choisie ne demande aucun ${autre}versement.`;
  }
  if (m === 0) {
    return `Aucun ${autre}versement, alors que la méthode de répartition de l'impôt choisie en demande un.`;
  }
  if (Math.sign(m) !== Math.sign(r)) {
    return `Le sens s'inverse : avec la méthode de répartition de l'impôt choisie, c'est ${prenoms[retenue.de]} qui verse.`;
  }
  const payeur = prenoms[retenue.de];
  const ecart = Math.abs(m) - Math.abs(r);
  return `${payeur} verserait ${formaterEuros(Math.abs(ecart))} de ${ecart > 0 ? "plus" : "moins"} qu'avec la méthode de répartition de l'impôt choisie.`;
}

export function expliquer(entree: EntreeExplication): Explication {
  const { prenoms, situation } = entree;
  const resultat = repartir(situation);
  const seuls = resultat.impotsIndividuels;
  const sommeSeuls = seuls[0] + seuls[1];
  // L'impôt au taux forfaitaire, déjà prélevé par la banque, ne fait pas partie de la comparaison.
  const ensemble = resultat.impotBareme;
  const economie = sommeSeuls - ensemble;
  const revenus = resultat.revenusImposables;
  const choisie = situation.repartitionRetenue ?? "prorataDeLImpotIndividuel";
  const retenueCalcul = repartir({ ...situation, repartitionRetenue: choisie });

  const methodes = ORDRE.map((id): MethodeExpliquee => {
    const calcul = repartir({ ...situation, repartitionRetenue: id });
    const partsJustes = calcul.partsJustes[id];
    // Une fois le surcoût attribué à part, les méthodes répartissent un impôt sans surcoût.
    const isole = resultat.surcout.applique[0] + resultat.surcout.applique[1] > 0;
    const economieMethodes = isole ? economie + resultat.surcout.montant : economie;
    const textes = textesDe(id, {
      prenoms,
      seuls,
      economie: economieMethodes,
      partsJustes: isole
        ? [partsJustes[0] - resultat.surcout.applique[0], partsJustes[1] - resultat.surcout.applique[1]]
        : partsJustes,
      revenus,
      partageBonus: resultat.partageBonus,
      surcoutPhrase: isole
        ? `${prenoms[0]} porte ${formaterEuros(resultat.surcout.applique[0])} de ce surcoût, et ${prenoms[1]} ${formaterEuros(resultat.surcout.applique[1])}.`
        : undefined,
    });
    const partage = id === "bonusPartage" ? resultat.partageBonus : null;
    const reversePar = (index: 0 | 1) =>
      partage?.choix === "toutPartager" && index !== partage.beneficiaire
        ? { montant: partage.complement, a: prenoms[partage.beneficiaire] }
        : null;
    return {
      id,
      ...METHODES[id],
      parts: partsJustes,
      reequilibrage: calcul.reequilibrage,
      phrase: phraseReequilibrage(prenoms, calcul),
      rappelAnterieurs: phrasesAnterieurs(prenoms, calcul),
      origineVersement: origineVersement(prenoms, situation, calcul, partsJustes),
      ...textes,
      horsCouple: [
        comparerAuHorsCouple(prenoms[0], partsJustes[0], seuls[0], reversePar(0)),
        comparerAuHorsCouple(prenoms[1], partsJustes[1], seuls[1], reversePar(1)),
      ],
      comparaison:
        id === choisie ? null : comparer(prenoms, calcul.reequilibrage, retenueCalcul.reequilibrage, resultat.reequilibragesAnterieurs.some((montant) => montant > 0)),
    };
  });
  const retenue = methodes.find((methode) => methode.id === choisie) ?? methodes[0];

  return {
    preambule: preambule(entree, resultat, seuls, ensemble, economie),
    ecartDuALaDecote: ecartDuALaDecote(entree, resultat, economie),
    horsCouple: seuls,
    retenue,
    methodes,
    detail: detail(entree, resultat, retenue, revenus),
  };
}

/**
 * Un versement sans part d'impôt surprend : il vient de ce que chacun a déjà payé ou reçu. Les montants ne sont
 * donnés que s'ils retombent exactement sur le versement.
 */
function origineVersement(
  prenoms: Paire<string>,
  situation: Situation,
  calcul: Resultat,
  parts: Paire<number>,
): string | null {
  const { de, montantEuros } = calcul.reequilibrage;
  const prenom = prenoms[de];
  const tableau = "Le tableau « Le rééquilibrage », dans le détail du calcul, les donne un par un.";
  const partage = calcul.repartitionRetenue === "bonusPartage" ? calcul.partageBonus : null;
  if (montantEuros > 0 && partage?.choix === "toutPartager" && partage.beneficiaire === de) {
    return `Le partage de l'économie donne ${formaterEuros(partage.complement)} à ${prenom}, et ce versement en tient déjà compte. Il vient des autres montants que chacun a payés, reçus ou doit encore. ${tableau}`;
  }
  if (montantEuros === 0 || parts[de] !== 0) {
    return null;
  }
  const debut = `Ce versement n'est pas une part d'impôt : celle qui revient à ${prenom} est de ${formaterEuros(0)}.`;
  const conjoint = situation.conjoints[de];
  const paye =
    conjoint.prelevementALaSource +
    (conjoint.acomptes ?? 0) +
    (conjoint.acomptesSociaux ?? 0) +
    calcul.prelevementsDejaPayes[de] +
    calcul.forfaitaire.credit[de];
  const enTrop = paye - calcul.forfaitaire.impot[de] - calcul.prelevementsSociaux[de];
  const recu = -calcul.partsDuSolde[de];
  if (enTrop >= 0 && recu > 0 && recu - enTrop === montantEuros) {
    const avance = (situation.avance?.montant ?? 0) > 0 ? " (avance sur les réductions et crédits d'impôt comprise)" : "";
    const compte = situation.compteDuSolde === "commun" ? ", partagé par moitié sur le compte joint" : "";
    const avant = enTrop === 0 ? `${prenom} n'avait rien payé en trop` : `${prenom} avait payé ${formaterEuros(enTrop)} en trop`;
    return `${debut} Il vient du remboursement de ${formaterEuros(-calcul.solde)}${avance}${compte}. ${avant}, mais a reçu ${formaterEuros(recu)}. La différence, ${formaterEuros(montantEuros)}, revient à ${prenoms[de === 0 ? 1 : 0]}.`;
  }
  return `${debut} Il vient des autres montants que chacun a payés, reçus ou doit encore. ${tableau}`;
}

/** Ce que la méthode répartit encore, une fois le surcoût attribué à part. */
export function phraseHorsSurcout(impotRestant: number): string {
  return impotRestant > 0
    ? `La méthode de répartition de l'impôt choisie s'applique ensuite aux ${formaterEuros(impotRestant)} d'impôt qui ne viennent pas de ce surcoût.`
    : "Ce surcoût est tout l'impôt du foyer : il n'y a rien d'autre à répartir.";
}

/** Phrase du préambule selon le choix retenu pour le surcoût. */
export function phraseChoixSurcout(
  prenoms: Paire<string>,
  resultat: Resultat,
  exoneres: Paire<number>,
): string {
  const montant = formaterEuros(resultat.surcout.montant);
  const destinataires = destinatairesSurcout(prenoms, resultat.surcout.parDeclarant);
  const unSeul = (exoneres[0] > 0) !== (exoneres[1] > 0);
  const indexExoneres = exoneres[0] > 0 ? 0 : 1;
  const autreIndex = indexExoneres === 0 ? 1 : 0;
  const parts = `${prenoms[0]} en porte ${formaterEuros(resultat.surcout.applique[0])}, et ${prenoms[1]} ${formaterEuros(resultat.surcout.applique[1])}.`;
  if (resultat.surcout.choix === "quiALesRevenusExoneres") {
    const qui = unSeul
      ? `à ${prenoms[indexExoneres]}, qui a les revenus exonérés`
      : destinataires;
    return `Vous avez choisi d'attribuer ce surcoût ${qui}. ${parts} ${phraseHorsSurcout(resultat.impotBareme - resultat.surcout.montant)}`;
  }
  if (resultat.surcout.choix === "lAutre" && resultat.surcout.applique[autreIndex] > 0) {
    return `Vous avez choisi d'attribuer ce surcoût à ${prenoms[autreIndex]}, qui n'a pas de revenus exonérés. ${parts} ${phraseHorsSurcout(resultat.impotBareme - resultat.surcout.montant)}`;
  }
  if (resultat.surcout.choix === "moitie") {
    return `Vous avez choisi de couper en deux ce seul surcoût. ${parts} ${phraseHorsSurcout(resultat.impotBareme - resultat.surcout.montant)}`;
  }
  const qui = unSeul ? `à ${prenoms[indexExoneres]}, qui a les revenus exonérés` : destinataires;
  const porte = `${prenoms[0]} en porterait ${formaterEuros(resultat.surcout.parDeclarant[0])}, et ${prenoms[1]} ${formaterEuros(resultat.surcout.parDeclarant[1])}.`;
  const moitie = appliquerChoixSurcout("moitie", exoneres, resultat.surcout.montant);
  const coupe = `${prenoms[0]} en porterait ${formaterEuros(moitie[0])}, et ${prenoms[1]} ${formaterEuros(moitie[1])}.`;
  const autre = unSeul
    ? ` Vous pouvez aussi l'attribuer à ${prenoms[autreIndex]}, qui n'a pas de revenus exonérés.`
    : "";
  return `Vous pouvez choisir, plus bas, de laisser ce surcoût de ${montant} dans la méthode de répartition de l'impôt choisie. Vous pouvez l'attribuer ${qui}. ${porte}${autre} Vous pouvez aussi couper en deux ce seul surcoût. ${coupe}`;
}

function limiteDuPartage(prenoms: Paire<string>, partage: PartageBonus): string {
  const recoit = prenoms[partage.beneficiaire];
  const donne = prenoms[partage.beneficiaire === 0 ? 1 : 0];
  const complement = formaterEuros(partage.complement);
  const debut = `En déclarant séparément, ${recoit} aurait payé moins que la moitié de l'économie.`;
  return partage.choix === "toutPartager"
    ? `${debut} Vous avez choisi de partager toute l'économie : ${donne} reverserait ${complement} à ${recoit}, en contrepartie de la réduction obtenue sur son propre impôt.`
    : `${debut} Les ${complement} d'économie qui manquent à ${recoit} pour atteindre cette moitié profitent à ${donne}.`;
}

export type TextesPartageBonus = {
  titre: string;
  texte: string;
  /** `titre` dit le choix, `libelle` son effet. */
  options: { id: ChoixPartageBonus; titre: string; libelle: string }[];
};

/** L'encadré qui précède les trois méthodes, quand l'économie ne se partage pas en deux d'elle-même. */
export function textesPartageBonus(prenoms: Paire<string>, seuls: Paire<number>, partage: PartageBonus): TextesPartageBonus {
  const { beneficiaire, partsLimitees } = partage;
  const autre = beneficiaire === 0 ? 1 : 0;
  const recoit = prenoms[beneficiaire];
  const donne = prenoms[autre];
  const complement = formaterEuros(partage.complement);
  const seul = seuls[beneficiaire];
  const reduction = formaterEuros(seuls[autre] - partsLimitees[autre]);
  const rembourse = -partsLimitees[beneficiaire];
  // Sans impôt hors couple ni remboursement, toute l'économie est du même côté.
  const sansGain = seul === 0 && rembourse <= 0;
  const avant = seul > 0 ? `aurait payé ${formaterEuros(seul)} d'impôt` : "n'aurait pas payé d'impôt";
  const gain = sansGain
    ? "et n'y gagne donc rien"
    : rembourse > 0
      ? `et reçoit le remboursement de ${formaterEuros(rembourse)}`
      : `et n'en paie plus. ${recoit} y gagne donc seulement ${formaterEuros(seul)}`;
  const partDuBeneficiaire =
    rembourse > 0
      ? `${recoit} reçoit le remboursement de ${formaterEuros(rembourse)}`
      : `${recoit} ${formaterEuros(0)}${seul > 0 ? ` au lieu de ${formaterEuros(seul)}` : ""}`;
  return {
    titre: `${donne} profite d'une économie faite grâce à ${recoit}`,
    texte: `Grâce à la déclaration commune avec ${recoit}, ${donne} paie ${reduction} d'impôt de moins qu'en déclarant séparément. ${recoit} ${avant}, ${gain}. Choisissez qui profite de cette économie. Votre choix ne s'applique qu'à la méthode du bonus partagé.`,
    options: [
      {
        id: "partAZero",
        titre: sansGain ? `${donne} garde toute l'économie.` : `${donne} garde toute sa réduction d'impôt.`,
        libelle: `${donne} paie ${formaterEuros(partsLimitees[autre])} au lieu de ${formaterEuros(seuls[autre])}, et ${partDuBeneficiaire}.`,
      },
      {
        id: "toutPartager",
        titre: "L'économie est partagée en deux.",
        libelle: `${donne} profite d'une réduction de ${reduction} sur son impôt grâce à la déclaration commune, et en reverse ${
          sansGain
            ? `la moitié à ${recoit}, soit ${complement}.`
            : `${complement} à ${recoit}. Chacun gagne ainsi la moitié des ${formaterEuros(partage.economie)} économisés à deux.`
        }`,
      },
    ],
  };
}

/** « à Camille », ou « à Camille et à Dominique, au prorata de leurs revenus exonérés ». */
export function destinatairesSurcout(prenoms: Paire<string>, parDeclarant: Paire<number>): string {
  if (parDeclarant[0] > 0 && parDeclarant[1] > 0) {
    return `à ${prenoms[0]} et à ${prenoms[1]}, au prorata de leurs revenus exonérés`;
  }
  return `à ${prenoms[parDeclarant[0] > 0 ? 0 : 1]}`;
}

/** Un impôt net négatif est un remboursement : les crédits d'impôt dépassent l'impôt. */
function phraseEnsemble(ensemble: number): string {
  return ensemble < 0
    ? `Ensemble, l'administration vous rembourse ${formaterEuros(-ensemble)}`
    : `Ensemble, vous payez ${formaterEuros(ensemble)}`;
}

/**
 * La déclaration commune coûte plus cher parce que le foyer n'a qu'une décote, là où chacun aurait eu la sienne.
 * L'explication ne vaut que si l'impôt recalculé est celui de l'avis, et si la décote perdue couvre tout l'écart
 * (à 1 € près, à cause des arrondis). Sinon, l'écart peut venir d'une erreur de saisie.
 */
function ecartDuALaDecote(entree: EntreeExplication, resultat: Resultat, economie: number): boolean {
  return (
    economie <= -1 &&
    !entree.incomplete &&
    resultat.surcout.montant === 0 &&
    resultat.impotMoteur === resultat.impotDuFoyer &&
    -economie <= decotePerdue(resultat) + 1
  );
}

function decotePerdue({ decotes }: Resultat): number {
  return decotes.individuelles[0] + decotes.individuelles[1] - decotes.foyer;
}

function phraseDecote(prenoms: Paire<string>, resultat: Resultat, economie: number): string {
  const { individuelles, foyer } = resultat.decotes;
  const separement =
    individuelles[0] > 0 && individuelles[1] > 0
      ? `chacun aurait eu sa propre décote, soit ${formaterEuros(individuelles[0] + individuelles[1])} à vous deux`
      : `${prenoms[individuelles[0] > 0 ? 0 : 1]} aurait eu une décote de ${formaterEuros(individuelles[0] + individuelles[1])}`;
  const ensemble =
    foyer > 0
      ? `Ensemble, vous n'en avez qu'une, de ${formaterEuros(foyer)}.`
      : "Ensemble, vous n'en avez aucune, car l'impôt du foyer est trop élevé pour y donner droit.";
  const compensation =
    decotePerdue(resultat) + economie > 1
      ? " Les autres effets de la déclaration commune compensent une partie de cette différence."
      : "";
  return `Cet écart vient de la décote, une réduction accordée quand l'impôt est peu élevé. En déclarant séparément, ${separement}. ${ensemble}${compensation} C'est courant quand les deux revenus d'un couple sont modestes.`;
}

function preambule(
  entree: EntreeExplication,
  resultat: Resultat,
  seuls: Paire<number>,
  ensemble: number,
  economie: number,
): string[] {
  const [p1, p2] = entree.prenoms;
  const avecEnfants = entree.partsIndividuelles.some((nombre) => nombre > 1);
  const partsTexte = avecEnfants
    ? ` (avec les parts de chacun : ${formaterParts(entree.partsIndividuelles[0])} pour ${p1}, ${formaterParts(entree.partsIndividuelles[1])} pour ${p2})`
    : "";
  const forfaitaire = resultat.impotDuFoyer !== resultat.impotBareme
    ? ` (hors impôt sur les revenus de capitaux mobiliers, déjà prélevé par la banque)`
    : "";
  const premier = `Si vous aviez déclaré séparément${partsTexte}, ${p1} aurait payé ${formaterEuros(seuls[0])} d'impôt et ${p2} ${formaterEuros(seuls[1])}, soit ${formaterEuros(seuls[0] + seuls[1])} à vous deux.`;
  if (economie >= 1) {
    return [
      `${premier} ${phraseEnsemble(ensemble)}.`,
      `Déclarer en couple vous fait économiser ${formaterEuros(economie)}. À vous de décider comment les répartir.`,
    ];
  }
  if (economie > -1) {
    return [
      `${premier} ${phraseEnsemble(ensemble)}, autant qu'en déclarant séparément.`,
      "Déclarer en couple ne change pas votre impôt : la question est seulement de savoir qui paie quoi.",
    ];
  }
  if (resultat.surcout.montant > 0) {
    const exoneres = entree.situation.conjoints.map((conjoint) => conjoint.exoneres ?? 0);
    const causes = ([0, 1] as const)
      .filter((index) => exoneres[index] > 0)
      .map((index) => `pour ${entree.prenoms[index]}, soit ${formaterEuros(exoneres[index])}`)
      .join(", et ");
    return [
      `${premier} ${phraseEnsemble(ensemble)}${forfaitaire}.`,
      `Déclarer en couple vous coûte donc ${formaterEuros(resultat.surcout.montant)} de plus. Il s'explique par les revenus exonérés déclarés ${causes}. Ces revenus ne sont pas imposés, mais ils comptent pour fixer le taux d'imposition du foyer, et ce taux s'applique à tous les revenus imposables du couple.`,
      "Déclarer séparément n'est possible que l'année du mariage ou du PACS. Les autres années, la déclaration commune est obligatoire.",
      phraseChoixSurcout(
        entree.prenoms,
        resultat,
        entree.situation.conjoints.map((conjoint) => conjoint.exoneres ?? 0) as Paire<number>,
      ),
    ];
  }
  if (ecartDuALaDecote(entree, resultat, economie)) {
    return [
      `${premier} ${phraseEnsemble(ensemble)}, soit ${formaterEuros(-economie)} de plus.`,
      phraseDecote(entree.prenoms, resultat, economie),
    ];
  }
  return [
    `${premier} ${phraseEnsemble(ensemble)}, soit ${formaterEuros(-economie)} de plus.`,
    entree.incomplete
      ? "C'est inhabituel, et cela vient très probablement des points signalés plus haut : une partie de votre situation n'est pas prise en compte."
      : "C'est rare : vérifiez les montants saisis, en particulier l'impôt du foyer.",
  ];
}

function textesDe(
  id: RepartitionRetenue,
  contexte: {
    prenoms: Paire<string>;
    seuls: Paire<number>;
    economie: number;
    partsJustes: Paire<number>;
    revenus: Paire<number>;
    partageBonus: PartageBonus | null;
    surcoutPhrase?: string;
  },
): { principe: string; pointFort: string; limite: string } {
  const { surcoutPhrase, ...base } = contexte;
  const textes = textesDeBase(id, base);
  return surcoutPhrase ? { ...textes, principe: `${surcoutPhrase} ${textes.principe}` } : textes;
}

function textesDeBase(
  id: RepartitionRetenue,
  contexte: {
    prenoms: Paire<string>;
    seuls: Paire<number>;
    economie: number;
    partsJustes: Paire<number>;
    revenus: Paire<number>;
    partageBonus: PartageBonus | null;
  },
): { principe: string; pointFort: string; limite: string } {
  const { prenoms, seuls, economie, partsJustes, revenus, partageBonus } = contexte;
  const sommeSeuls = seuls[0] + seuls[1];
  if (id === "prorataDeLImpotIndividuel") {
    const sansImpot = seuls.findIndex((impot) => impot === 0);
    return {
      principe:
        sommeSeuls > 0
          ? `En déclarant séparément, ${prenoms[0]} aurait payé ${pourcent(seuls[0], sommeSeuls)} de vos deux impôts, et ${prenoms[1]} ${pourcent(seuls[1], sommeSeuls)}. L'impôt du foyer est réparti dans les mêmes proportions.`
          : "En déclarant séparément, aucun de vous n'aurait payé d'impôt. L'impôt du foyer est donc partagé par moitié.",
      pointFort:
        "Chacun garde le bénéfice de ses propres avantages : un don ou un versement retraite allège d'abord l'impôt de celui qui l'a fait.",
      limite:
        sommeSeuls > 0 && sansImpot >= 0
          ? `${prenoms[sansImpot]} n'aurait pas payé d'impôt en déclarant séparément, et ne paie donc rien ici, même avec des revenus.${
              economie >= 1
                ? ` Toute l'économie de la déclaration commune revient à ${prenoms[sansImpot === 0 ? 1 : 0]}.`
                : ""
            }`
          : economie >= 1
            ? "L'économie faite en déclarant ensemble profite surtout à celui qui paie le plus d'impôt."
            : "Celui qui paie le plus d'impôt en déclarant séparément supporte l'essentiel de l'impôt du foyer.",
    };
  }
  if (id === "bonusPartage") {
    const moitie = economie / 2;
    return {
      principe:
        economie >= 1
          ? `Chacun part de l'impôt qu'il aurait payé en déclarant séparément. L'économie de ${formaterEuros(economie)} faite en déclarant ensemble ${
              partageBonus?.choix === "partAZero"
                ? `serait à partager en deux, soit ${formaterEuros(moitie)} chacun. Mais en déclarant séparément, ${prenoms[partageBonus.beneficiaire]} aurait payé moins que cette moitié.`
                : `est partagée en deux : ${formaterEuros(moitie)} chacun.`
            }`
          : economie > -1
            ? "Chacun part de l'impôt qu'il aurait payé en déclarant séparément. Déclarer ensemble ne change rien ici : chacun paie son propre impôt."
            : `Chacun part de l'impôt qu'il aurait payé en déclarant séparément. Déclarer ensemble coûte ici ${formaterEuros(-economie)}, partagés en deux.`,
      pointFort:
        partageBonus?.choix === "partAZero"
          ? "Chacun paie au plus l'impôt qu'il aurait payé en déclarant séparément, et personne ne reverse d'argent à l'autre pour partager l'économie."
          : "Déclarer en couple profite autant à l'un qu'à l'autre.",
      limite:
        partageBonus
          ? limiteDuPartage(prenoms, partageBonus)
          : economie >= 1
            ? "Celui qui gagne le moins reçoit la même part de l'économie que l'autre, alors que c'est souvent grâce à l'écart de revenus que le couple paie moins."
            : "Cette méthode n'a vraiment de sens que si déclarer ensemble fait économiser de l'impôt.",
    };
  }
  const sommeRevenus = revenus[0] + revenus[1];
  const lese = [0, 1].find((index) => partsJustes[index] - seuls[index] >= 1 && revenus[index] < revenus[index === 0 ? 1 : 0]);
  return {
    principe:
      sommeRevenus > 0
        ? `${prenoms[0]} a ${pourcent(revenus[0], sommeRevenus)} des revenus imposables du foyer, et ${prenoms[1]} ${pourcent(revenus[1], sommeRevenus)}. Chacun paie cette proportion de l'impôt.`
        : "Aucun revenu imposable n'est indiqué : l'impôt est partagé par moitié.",
    pointFort: "C'est la méthode la plus simple à comprendre.",
    limite:
      lese !== undefined
        ? `${prenoms[lese]} paierait ${formaterEuros(partsJustes[lese] - seuls[lese])} de plus qu'en déclarant séparément, alors que ses revenus sont les moins imposés.`
        : "Elle ignore ce qui est propre à chacun : un don ou un versement retraite de l'un profite aussi à l'autre.",
  };
}

function detail(
  entree: EntreeExplication,
  resultat: Resultat,
  retenue: MethodeExpliquee,
  revenus: Paire<number>,
): Section[] {
  const { prenoms, situation, provenance } = entree;
  const avec = (texte: string, libelle: string) => {
    const source = provenance(libelle);
    return source ? `${texte} (${source}).` : `${texte}.`;
  };
  const sections: Section[] = [];

  const revenusTexte: string[] = [];
  for (const index of [0, 1] as const) {
    const n = index + 1;
    const prenom = prenoms[index];
    const per = situation.conjoints[index].epargneRetraite ?? 0;
    revenusTexte.push(
      avec(
        `Pour ${prenom}, l'outil retient ${formaterEuros(entree.salaires[index])} de salaires et pensions nets, après la déduction de 10 % ou des frais réels`,
        `Salaires, pensions, rentes nets, conjoint ${n}`,
      ),
    );
    if (entree.bnc[index] > 0) {
      revenusTexte.push(
        avec(
          `S'y ajoutent ${formaterEuros(entree.bnc[index])} de bénéfices non commerciaux nets, après l'abattement du régime micro`,
          `BNC nets, conjoint ${n}`,
        ),
      );
    }
    if (per > 0) {
      revenusTexte.push(
        avec(
          `${prenom} a versé ${formaterEuros(per)} sur un plan d'épargne retraite. Ce montant est déduit de son revenu, qui devient un revenu imposable de ${formaterEuros(revenus[index])}`,
          `Épargne retraite, conjoint ${n}`,
        ),
      );
    } else if (entree.bnc[index] > 0) {
      revenusTexte.push(`Le revenu imposable retenu pour ${prenom} est donc de ${formaterEuros(revenus[index])}.`);
    }
  }
  sections.push({ titre: "Les revenus de chacun", paragraphes: revenusTexte });

  const seuil = parametresDe(situation.anneeRevenus)?.tranches[0]?.jusqua;
  const seulTexte: string[] = [
    "« En déclarant séparément » veut dire : comme deux personnes qui vivent ensemble sans être mariées ni pacsées. La demi-part de parent isolé n'est donc pas comptée.",
  ];
  for (const index of [0, 1] as const) {
    const prenom = prenoms[index];
    const partsTexte = formaterParts(entree.partsIndividuelles[index]);
    const avant = resultat.impotsAvantDons[index];
    const reduction = resultat.reductionsDons[index];
    const don = (situation.conjoints[index].don ?? 0) + (situation.conjoints[index].donDifficulte ?? 0);
    const outreMer = situation.conjoints[index].reductionLue ?? 0;
    const apresDons = avant - reduction;
    const nonReclame = resultat.impotsNonReclames[index];
    const reductions = [...(don > 0 ? ["la réduction pour dons"] : []), ...(outreMer > 0 ? ["la réduction outre-mer"] : [])];
    const avantReductions = reductions.length > 0 ? `, avant ${reductions.join(" et ")}` : "";
    // L'impôt « après » une réduction ne compte jamais celles qui suivent.
    const resteApres = (montant: number, suite: boolean) =>
      suite
        ? ` Il reste alors ${formaterEuros(montant)} d'impôt.`
        : nonReclame > 0
          ? ""
          : ` En déclarant séparément, ${prenom} paierait donc ${formaterEuros(montant)} d'impôt.`;
    const exoneres = situation.conjoints[index].exoneres ?? 0;
    if (exoneres > 0) {
      seulTexte.push(
        `${prenom} a ${formaterEuros(exoneres)} de revenus exonérés. Ils ne sont pas imposés, mais ils fixent le taux : le barème est calculé sur ${formaterEuros(revenus[index] + exoneres)}, puis appliqué aux seuls ${formaterEuros(revenus[index])} imposables. C'est le taux effectif.`,
      );
    }
    if (avant === 0 && exoneres === 0 && seuil !== undefined && revenus[index] / entree.partsIndividuelles[index] <= seuil) {
      seulTexte.push(
        `Avec ${formaterEuros(revenus[index])} de revenu imposable et ${partsTexte}, ${prenom} n'aurait pas payé d'impôt en déclarant séparément : le revenu par part reste sous le seuil de la première tranche, ${formaterEuros(seuil)} pour les revenus ${situation.anneeRevenus}.`,
      );
    } else {
      seulTexte.push(
        `Avec ${formaterEuros(revenus[index])} de revenu imposable et ${partsTexte}, ${prenom} aurait dû payer ${formaterEuros(avant)} d'impôt en déclarant séparément${avantReductions}.`,
      );
    }
    const demiParts = situation.demiPartsPropres?.[index] ?? 0;
    if (demiParts > 0) {
      seulTexte.push(
        `Les parts retenues pour ${prenom} comptent ${formaterParts(demiParts / 2)} au titre d'une invalidité ou d'une carte d'ancien combattant. Les parts font baisser l'impôt, mais la loi limite cette baisse : c'est le plafonnement du quotient familial. Quand cette limite est atteinte, l'invalidité ou la carte d'ancien combattant donne droit à une réduction supplémentaire.`,
      );
    }
    if (don > 0) {
      seulTexte.push(
        reduction < resultat.reductionsDonsTheoriques[index]
          ? `Les dons de ${formaterEuros(don)} donnent droit à une réduction, mais elle est limitée à l'impôt dû : ${prenom} ne paierait plus rien, et le reste de la réduction ne profite qu'au couple.`
          : `Les dons de ${formaterEuros(don)} donnent droit à une réduction de ${formaterEuros(reduction)} (${(situation.conjoints[index].donDifficulte ?? 0) > 0 ? "75 % pour les dons aux personnes en difficulté jusqu'au plafond, 66 % pour le reste" : "66 % du don, dans la limite de 20 % du revenu imposable"}).${resteApres(apresDons, outreMer > 0)}`,
      );
    }
    if (outreMer > 0) {
      const attribuee = `La réduction outre-mer attribuée à ${prenom} est de ${formaterEuros(outreMer)}.`;
      seulTexte.push(
        apresDons === 0
          ? `${attribuee} Elle ne change rien ici, car il n'y a plus d'impôt à réduire.`
          : outreMer >= apresDons
            ? `${attribuee} Elle est limitée aux ${formaterEuros(apresDons)} d'impôt restants : ${prenom} ne paierait plus rien.`
            : `${attribuee}${resteApres(apresDons - outreMer, false)}`,
      );
    }
    if (nonReclame > 0) {
      seulTexte.push(
        `Il resterait ${formaterEuros(nonReclame)} d'impôt à ${prenom}. L'administration ne réclame pas un impôt inférieur à ${formaterEuros(SEUIL_RECOUVREMENT)} : l'impôt retenu est donc de ${formaterEuros(0)}.`,
      );
    }
  }
  sections.push({ titre: "L'impôt de chacun en déclarant séparément", paragraphes: seulTexte });

  const impotTexte: string[] = [];
  if (situation.impotDuFoyerLu !== undefined) {
    impotTexte.push(
      avec(
        `L'impôt sur le revenu du foyer est de ${formaterEuros(situation.impotDuFoyerLu)}, réductions et crédits d'impôt déjà déduits`,
        "Impôt du foyer",
      ),
    );
    if (resultat.impotDuFoyer !== situation.impotDuFoyerLu) {
      impotTexte.push(
        `Avant les crédits d'impôt, il est inférieur à ${formaterEuros(SEUIL_RECOUVREMENT)} : l'administration ne le réclame pas. L'impôt retenu pour la répartition est donc de ${formaterEuros(resultat.impotDuFoyer)}.`,
      );
    }
    impotTexte.push(
      Math.abs(resultat.impotDuFoyer - resultat.impotMoteur) <= Math.max(20, resultat.impotDuFoyer * 0.01)
        ? `Le barème des revenus ${situation.anneeRevenus}, appliqué aux revenus retenus, retrouve ce montant à ${formaterEuros(Math.abs(resultat.impotDuFoyer - resultat.impotMoteur))} près.`
        : `Le barème des revenus ${situation.anneeRevenus}, appliqué aux revenus retenus, donne ${formaterEuros(resultat.impotMoteur)}. La répartition part du montant de l'avis.`,
    );
  } else {
    impotTexte.push(
      `Vous n'avez pas indiqué l'impôt de votre avis. L'outil l'a recalculé avec le barème des revenus ${situation.anneeRevenus} : ${formaterEuros(resultat.impotDuFoyer)}.`,
    );
  }
  sections.push({ titre: "L'impôt du foyer", paragraphes: impotTexte });

  const nonReclame = resultat.soldeNonReclame;
  const compte = situation.compteDuSolde;
  const soldeTexte =
    resultat.solde >= 0
      ? `Une fois déduits le prélèvement à la source et les acomptes, il restait ${formaterEuros(resultat.solde)} à payer, prélèvements sociaux compris.`
      : `Le prélèvement à la source et les acomptes dépassent ce qui était dû : le foyer récupère ${formaterEuros(-resultat.solde)}, prélèvements sociaux compris.`;
  const compteTexte =
    nonReclame > 0
      ? `L'administration ne réclame pas un reste à payer inférieur à ${formaterEuros(SEUIL_SOLDE)}${situation.avance ? ", avance sur réductions et crédits d'impôt comprise" : ""}. Ces ${formaterEuros(nonReclame)} ne sont donc prélevés sur aucun compte. La loi ne dit pas à qui ils profitent dans le couple : l'outil les répartit selon ${retenue.nom}, soit ${formaterEuros(resultat.partsNonReclamees[0])} pour ${prenoms[0]} et ${formaterEuros(resultat.partsNonReclamees[1])} pour ${prenoms[1]}.`
      : compte === "commun"
      ? "Ce montant passe par le compte joint : chacun en supporte la moitié."
      : `C'est ${prenoms[compte]} qui l'a supporté, depuis son compte personnel.`;
  sections.push({
    titre: "Ce que chacun a déjà payé",
    paragraphes: [
      `${soldeTexte} ${compteTexte}`,
      resultat.avanceRendue[0] === 0
        ? "L'avance sur les réductions et crédits d'impôt est versée puis reprise sur le même compte : elle ne change pas la répartition."
        : `L'avance sur les réductions et crédits d'impôt, ${formaterEuros(situation.avance?.montant ?? 0)}, n'a pas été versée sur le compte où le solde la reprend. Le tableau du rééquilibrage compte donc ce que chacun a reçu et rendu.`,
    ],
  });

  const ligne = (libelle: string, valeur: (index: 0 | 1) => number): LigneTableau => ({
    libelle,
    valeurs: [valeur(0), valeur(1)],
  });
  const conjoint = (index: 0 | 1) => situation.conjoints[index];
  const surcout = (index: 0 | 1) => resultat.surcout.applique[index];
  const isole = surcout(0) + surcout(1) > 0;
  const partage = retenue.id === "bonusPartage" && resultat.partageBonus?.choix === "toutPartager" ? resultat.partageBonus : null;
  const complement = (index: 0 | 1) => (partage ? partage.partsPartagees[index] - partage.partsLimitees[index] : 0);
  const avecForfaitaire = [...resultat.forfaitaire.impot, ...resultat.forfaitaire.credit].some((montant) => montant > 0);
  const tableau: LigneTableau[] = [
    ligne(`Part d'impôt selon ${retenue.nom}`, (index) => retenue.parts[index] - surcout(index) - complement(index)),
    ...(partage ? [ligne("Complément pour couper l'économie en deux", complement)] : []),
    ...(isole ? [ligne("Surcoût de la déclaration commune", surcout)] : []),
    ...(avecForfaitaire
      ? [
          ligne("Impôt sur les revenus de capitaux mobiliers", (index) => resultat.forfaitaire.impot[index]),
          ligne("Déjà prélevé par la banque", (index) => -resultat.forfaitaire.credit[index]),
        ]
      : []),
    ligne("Prélèvements sociaux", (index) => resultat.prelevementsSociaux[index]),
    ...(resultat.prelevementsDejaPayes[0] + resultat.prelevementsDejaPayes[1] > 0
      ? [
          ligne(
            "Prélèvements sociaux déjà payés sur un autre compte",
            (index) => -resultat.prelevementsDejaPayes[index],
          ),
        ]
      : []),
    ligne("Prélèvement à la source déjà payé", (index) => -conjoint(index).prelevementALaSource),
    ligne("Acomptes déjà payés", (index) => -(conjoint(index).acomptes ?? 0)),
    ...((conjoint(0).acomptesSociaux ?? 0) + (conjoint(1).acomptesSociaux ?? 0) > 0
      ? [ligne("Acomptes de prélèvements sociaux déjà payés", (index) => -(conjoint(index).acomptesSociaux ?? 0))]
      : []),
    ligne(
      nonReclame > 0 ? "Part du solde, non réclamé par l'administration" : resultat.solde >= 0 ? "Part du solde payée" : "Part du remboursement reçue",
      (index) => -resultat.partsDuSolde[index],
    ),
    ...(resultat.avanceRendue[0] !== 0
      ? [ligne("Avance sur réductions et crédits d'impôt : reçue, moins rendue dans le solde", (index) => -resultat.avanceRendue[index])]
      : []),
  ];
  const anterieurs = resultat.reequilibragesAnterieurs;
  const avecAnterieurs = anterieurs[0] + anterieurs[1] > 0;
  const somme = (index: 0 | 1) => tableau.reduce((total, l) => total + l.valeurs[index], 0);
  const avant: Paire<number> = [somme(0), somme(1)];
  if (avecAnterieurs) {
    tableau.push(
      { libelle: "Total à sa charge, avant vos rééquilibrages antérieurs", valeurs: avant, total: true },
      ligne("Rééquilibrages antérieurs versés", (index) => -anterieurs[index]),
      ligne("Rééquilibrages antérieurs reçus", (index) => anterieurs[index === 0 ? 1 : 0]),
    );
  }
  const reste = (index: 0 | 1) => avant[index] - anterieurs[index] + anterieurs[index === 0 ? 1 : 0];
  tableau.push({ libelle: "Reste à sa charge", valeurs: [reste(0), reste(1)], total: true });
  const versement = entree.versementLiberatoire ?? [0, 0];
  if (versement[0] + versement[1] > 0) {
    sections.push({
      titre: "Le versement libératoire",
      paragraphes: [0, 1]
        .filter((index) => versement[index] > 0)
        .map(
          (index) =>
            `${prenoms[index]} a aussi payé ${formaterEuros(versement[index])} de versement libératoire sur son chiffre d'affaires. Ce montant n'entre pas dans le rééquilibrage, et ce n'est pas un oubli : il aurait été payé de la même façon en déclarant séparément. Au total, ${prenoms[index]} a donc payé ${formaterEuros(versement[index])} de plus que ce que montre le tableau ci-dessous.`,
        ),
    });
  }
  sections.push({
    titre: "Le rééquilibrage",
    paragraphes: [
      "Pour chacun : la part d'impôt qui lui revient, plus ses prélèvements sociaux, moins ce qu'il a déjà payé. Un montant positif reste à sa charge, un montant négatif a été payé en trop.",
      ...(avecAnterieurs
        ? [
            "Un rééquilibrage antérieur compte comme un montant payé par la personne qui l'a versé. Il est retiré de ce que l'autre a payé.",
          ]
        : []),
      retenue.phrase,
    ],
    tableau,
  });
  return sections;
}
