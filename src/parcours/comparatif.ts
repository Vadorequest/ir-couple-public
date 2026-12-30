import { formaterEuros } from "@/repartition/euros";
import { ORDRE, textesPartageBonus } from "@/repartition/expliquer";
import {
  partDuSoldeDe,
  repartir,
  versementSigne,
  type ChoixPartageBonus,
  type RepartitionRetenue,
  type Resultat,
  type Situation,
} from "@/repartition/repartir";
import { bilanDe, type Bilan } from "./bilan";
import { situationDe } from "./parcours";
import { ANNEES_GEREES, type Paire } from "./saisie";
import { choixDeVersion, comparable, versionsDe, type Dossier, type Simulation } from "./simulations";

/** La part d'impôt de chacun, et le versement : positif quand la première personne verse à la seconde. */
export type Montants = { parts: Paire<number>; versement: number };

/** Ce que donne chaque méthode, à côté de deux repères qui ne se choisissent pas. */
export type Comparaison = {
  methodes: Record<RepartitionRetenue, Montants>;
  /** Le bonus partagé selon chaque option ; les deux sont égales quand le choix ne se pose pas. */
  optionsBonus: Record<ChoixPartageBonus, Montants>;
  moitie: Paire<number>;
  horsCouple: Paire<number>;
};

export type AnneeComptee = {
  annee: number;
  simulation: Simulation;
  methode: RepartitionRetenue;
  reserve: Extract<Bilan, { etat: "fini" }>["reserve"];
  avecAnterieurs: boolean;
  /** Qui profite de l'économie avec le bonus partagé. Une phrase, sans son point. */
  partageBonus: string;
  /** Les deux options du bonus partagé, et celle de la simulation ; null quand le choix ne se pose pas. */
  choixBonus: { retenue: ChoixPartageBonus; titres: Record<ChoixPartageBonus, string> } | null;
  comparaison: Comparaison;
};

export type VueEnsemble = {
  /** L'année la plus récente d'abord. */
  annees: AnneeComptee[];
  /** Années commencées dont aucune version n'a de résultat. */
  nonComptees: number[];
  /** Années dont l'outil ne connaît pas le barème. */
  sansBareme: number[];
  choix: Montants;
  total: Comparaison;
};

/** Les montants d'une année terminée, dans l'ordre de `prenoms` ; null tant qu'elle n'a pas de résultat. */
export function anneeCompteeDe(simulation: Simulation, prenoms: Paire<string> | null): AnneeComptee | null {
  const { saisie } = simulation;
  const bilan = bilanDe(simulation);
  if (bilan.etat !== "fini" || bilan.resultat.simulationIncomplete) {
    return null;
  }
  // Le déclarant 1 peut changer d'une année à l'autre : les montants suivent le prénom.
  const inverse = prenoms !== null && comparable(saisie.prenoms[0]) !== comparable(prenoms[0]);
  const ranger = <T>([un, deux]: Paire<T>): Paire<T> => (inverse ? [deux, un] : [un, deux]);
  const montantsDe = (methode: RepartitionRetenue, option?: ChoixPartageBonus): Montants => {
    const situation = situationDe(saisie, methode);
    const resultat = repartir(option ? { ...situation, choixPartageBonus: option } : situation);
    const signe = versementSigne(resultat.reequilibrage);
    return { parts: ranger(resultat.partsJustes[methode]), versement: inverse ? 0 - signe : signe };
  };
  const choixBonus = choixBonusDe(saisie.prenoms, bilan.resultat);
  return {
    annee: saisie.annee,
    simulation,
    methode: saisie.methode,
    reserve: bilan.reserve,
    avecAnterieurs: saisie.reequilibragesAnterieurs.some((montant) => montant > 0),
    partageBonus: choixBonus ? choixBonus.titres[choixBonus.retenue] : partageSansChoix(bilan.resultat),
    choixBonus,
    comparaison: {
      methodes: parMethode((methode) => montantsDe(methode)),
      optionsBonus: parOption((option) => montantsDe("bonusPartage", option)),
      moitie: ranger(partsMoitieMoitie(situationDe(saisie), bilan.resultat)),
      horsCouple: ranger(bilan.resultat.impotsIndividuels),
    },
  };
}

/** Une phrase par option, sans son point. */
function choixBonusDe(prenoms: Paire<string>, { partageBonus, impotsIndividuels }: Resultat): AnneeComptee["choixBonus"] {
  if (!partageBonus) {
    return null;
  }
  const { options } = textesPartageBonus(prenoms, impotsIndividuels, partageBonus);
  return {
    retenue: partageBonus.choix,
    titres: parOption((option) => options.find(({ id }) => id === option)!.titre.replace(/\.$/, "")),
  };
}

/** Sans choix à faire, l'économie, quand il y en a une, se partage d'elle-même en deux. */
function partageSansChoix({ impotsIndividuels, impotBareme }: Resultat): string {
  return impotsIndividuels[0] + impotsIndividuels[1] > impotBareme
    ? "L'économie est partagée en deux"
    : "Il n'y a pas d'économie à partager";
}

/**
 * Chacun garde son prélèvement à la source et ses acomptes d'impôt ; le reste de l'impôt du foyer, à payer ou à
 * recevoir, est coupé en deux. La somme est la même que pour les trois méthodes.
 */
function partsMoitieMoitie({ conjoints }: Situation, { impotBareme }: Resultat): Paire<number> {
  const [un, deux] = conjoints.map((conjoint) => conjoint.prelevementALaSource + (conjoint.acomptes ?? 0));
  const reste = impotBareme - un - deux;
  return [un + partDuSoldeDe(reste, "commun", 0), deux + partDuSoldeDe(reste, "commun", 1)];
}

/** La version qui représente l'année : celle que le couple a choisie, sinon la dernière modifiée. */
function compteeParmi(versions: AnneeComptee[], choisies: readonly string[]): AnneeComptee | undefined {
  return versions.find(({ simulation }) => choisies.includes(choixDeVersion(simulation))) ?? versions[0];
}

/** La version qui représente cette année dans la vue d'ensemble ; undefined si aucune n'est terminée. */
export function compteeDe(dossier: Dossier, annee: number, choisies: readonly string[]): AnneeComptee | undefined {
  const terminees = versionsDe(dossier, annee)
    .map((version) => anneeCompteeDe(version, dossier.prenoms))
    .filter((version) => version !== null);
  return compteeParmi(terminees, choisies);
}

/** Le total des années terminées d'un couple ; null s'il y en a moins de deux, ou si les prénoms sont identiques. */
export function vueEnsembleDe(dossier: Dossier, choisies: readonly string[]): VueEnsemble | null {
  const { prenoms } = dossier;
  if (!prenoms || prenomsIdentiques(prenoms)) {
    return null;
  }
  const annees: AnneeComptee[] = [];
  const nonComptees: number[] = [];
  const sansBareme: number[] = [];
  for (const annee of new Set(dossier.simulations.map(({ saisie }) => saisie.annee))) {
    const comptee = compteeDe(dossier, annee, choisies);
    if (comptee) {
      annees.push(comptee);
    } else if (ANNEES_GEREES.some((geree) => geree === annee)) {
      nonComptees.push(annee);
    } else {
      sansBareme.push(annee);
    }
  }
  if (annees.length < 2) {
    return null;
  }
  return {
    annees,
    nonComptees,
    sansBareme,
    choix: additionner(annees.map(({ comparaison, methode }) => comparaison.methodes[methode])),
    total: {
      methodes: parMethode((id) => additionner(annees.map(({ comparaison }) => comparaison.methodes[id]))),
      optionsBonus: parOption((option) => additionner(annees.map(({ comparaison }) => comparaison.optionsBonus[option]))),
      moitie: sommer(annees.map(({ comparaison }) => comparaison.moitie)),
      horsCouple: sommer(annees.map(({ comparaison }) => comparaison.horsCouple)),
    },
  };
}

/** Ce que déclarer ensemble fait gagner par rapport à l'impôt hors couple ; négatif si cela coûte plus cher. */
export type Economie = { foyer: number; chacun: Paire<number> };

/** `parts` : les parts d'impôt selon la méthode choisie, ou leur total sur plusieurs années. */
export function economieDe({ horsCouple }: Comparaison, { parts }: Montants): Economie {
  const chacun: Paire<number> = [horsCouple[0] - parts[0], horsCouple[1] - parts[1]];
  return { foyer: chacun[0] + chacun[1], chacun };
}

export function prenomsIdentiques([un, deux]: Paire<string>): boolean {
  return comparable(un) === comparable(deux);
}

function parMethode(valeur: (id: RepartitionRetenue) => Montants): Comparaison["methodes"] {
  return Object.fromEntries(ORDRE.map((id) => [id, valeur(id)])) as Comparaison["methodes"];
}

function parOption<T>(valeur: (option: ChoixPartageBonus) => T): Record<ChoixPartageBonus, T> {
  return { partAZero: valeur("partAZero"), toutPartager: valeur("toutPartager") };
}

function additionner(montants: Montants[]): Montants {
  return {
    parts: sommer(montants.map(({ parts }) => parts)),
    versement: montants.reduce((somme, { versement }) => somme + versement, 0),
  };
}

function sommer(paires: Paire<number>[]): Paire<number> {
  return paires.reduce<Paire<number>>(([a, b], [un, deux]) => [a + un, b + deux], [0, 0]);
}

/* Textes */

/** « Alex verserait 711 € à Camille », pour une case du tableau. */
export function phraseVersement(prenoms: Paire<string>, versement: number): string {
  if (versement === 0) {
    return "Aucun versement";
  }
  const [de, vers] = versement > 0 ? prenoms : [prenoms[1], prenoms[0]];
  return `${de} verserait ${formaterEuros(Math.abs(versement))} à ${vers}`;
}

/** « Déclarer ensemble vous fait économiser 640 € à vous deux. » */
export function phraseEconomieFoyer({ foyer }: Economie, nombreAnnees = 1): string {
  const montant = formaterEuros(Math.abs(foyer));
  const effet =
    foyer > 0
      ? `vous fait économiser ${montant} à vous deux`
      : foyer < 0
        ? `vous coûte ${montant} de plus à vous deux`
        : "ne change pas votre impôt à vous deux";
  return nombreAnnees > 1 ? `Sur ces ${nombreAnnees} années, déclarer ensemble ${effet}.` : `Déclarer ensemble ${effet}.`;
}

/** La même économie pour chacun, qui dépend des méthodes choisies. */
export function phraseEconomieChacun(prenoms: Paire<string>, { chacun }: Economie, nombreAnnees = 1): string {
  const effet = (index: 0 | 1) => {
    const gain = chacun[index];
    return gain > 0
      ? `${prenoms[index]} économiserait ${formaterEuros(gain)}`
      : gain < 0
        ? `${prenoms[index]} paierait ${formaterEuros(-gain)} de plus qu'en déclarant séparément`
        : `${prenoms[index]} paierait autant qu'en déclarant séparément`;
  };
  const debut =
    nombreAnnees > 1
      ? "Avec les méthodes de répartition de l'impôt choisies"
      : "Avec la méthode de répartition de l'impôt choisie";
  return `${debut}, ${effet(0)}. ${effet(1)}.`;
}

/** « L'économie est partagée en deux en 2025 et 2024. » : une phrase par façon de partager. */
export function phrasesPartageBonus(annees: readonly Pick<AnneeComptee, "annee" | "partageBonus">[]): string[] {
  return [...new Set(annees.map(({ partageBonus }) => partageBonus))].map((partage) => {
    const concernees = annees.filter(({ partageBonus }) => partageBonus === partage).map(({ annee }) => annee);
    return `${partage} en ${enumererAnnees(concernees)}.`;
  });
}

/** Qui garderait l'économie si le couple ne la partageait jamais en deux, pour les seules années où il a le choix. */
export function phrasesSansPartage(annees: readonly Pick<AnneeComptee, "annee" | "choixBonus">[]): string[] {
  return phrasesPartageBonus(
    annees.flatMap(({ annee, choixBonus }) => (choixBonus ? [{ annee, partageBonus: choixBonus.titres.partAZero }] : [])),
  );
}

/** Pourquoi une année n'a qu'une ligne pour le bonus partagé ; rien à ajouter s'il n'y a pas d'économie. */
export function phraseSansChoix({ choixBonus, comparaison }: Pick<AnneeComptee, "choixBonus" | "comparaison">): string | null {
  return choixBonus === null && economieDe(comparaison, comparaison.methodes.bonusPartage).foyer > 0
    ? "Il n'y a pas d'autre option cette année, car chacun profite déjà de la moitié de l'économie."
    : null;
}

/** Les années qui comptent pour le même montant dans les deux totaux du bonus partagé, et pourquoi. */
export function phrasesAnneesSansChoix(
  annees: readonly Pick<AnneeComptee, "annee" | "partageBonus" | "choixBonus">[],
): string[] {
  const sansChoix = annees.filter(({ choixBonus }) => choixBonus === null);
  if (sansChoix.length === 0) {
    return [];
  }
  const concernees = enumererAnnees(sansChoix.map(({ annee }) => annee));
  return [
    `Vous n'avez pas ce choix en ${concernees} : les deux options donnent le même montant.`,
    ...phrasesPartageBonus(sansChoix),
  ];
}

/** Ce que partager l'économie en deux change pour chacun, par rapport à l'autre option. */
export function phraseEcartOptions(prenoms: Paire<string>, { partAZero, toutPartager }: Comparaison["optionsBonus"]): string {
  const ecart = Math.round(toutPartager.parts[0] - partAZero.parts[0]);
  if (ecart === 0) {
    return "Les parts d'impôt sont les mêmes qu'avec l'option précédente.";
  }
  const [plus, moins] = ecart > 0 ? prenoms : [prenoms[1], prenoms[0]];
  const montant = formaterEuros(Math.abs(ecart));
  return `Par rapport à l'option précédente, la part d'impôt augmente de ${montant} pour ${plus}, et baisse de ${montant} pour ${moins}.`;
}

/** Ce que couper en deux le reste de l'impôt change pour chacun, par rapport à l'impôt hors couple. */
export function phraseMoitie(prenoms: Paire<string>, { moitie, horsCouple }: Comparaison): string {
  const effet = (index: 0 | 1) => {
    const ecart = moitie[index] - horsCouple[index];
    return ecart === 0
      ? `${prenoms[index]} aurait payé autant qu'en déclarant séparément`
      : `${prenoms[index]} aurait payé ${formaterEuros(Math.abs(ecart))} de ${ecart > 0 ? "plus" : "moins"} qu'en déclarant séparément`;
  };
  return `Si chacun avait gardé ses prélèvements, et que vous aviez coupé en deux la différence avec l'impôt du foyer, ${effet(0)}. ${effet(1)}.`;
}

/** « 2025 », « 2025 et 2024 », « 2025, 2024 et 2023 ». */
export function enumererAnnees(annees: readonly number[]): string {
  const debut = annees.slice(0, -1).join(", ");
  return debut ? `${debut} et ${annees.at(-1)}` : String(annees[0]);
}
