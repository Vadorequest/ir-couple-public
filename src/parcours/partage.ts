import { bilanDe } from "./bilan";
import { compteeDe, enumererAnnees } from "./comparatif";
import { remettreZones, sourcesDe, type ImagePartagee, type ImagesLues } from "./fichierPartage";
import { cleZone } from "./imagesZones";
import { empreinteDe, resultatChange, type ContenuPartage } from "./lien";
import {
  choisirVersion,
  choixDeVersion,
  cleDossier,
  creer,
  dossiersDe,
  mettreAJour,
  versionsDe,
  type Simulation,
  type Stockage,
} from "./simulations";

/** Ce qu'un partage a changé dans ce navigateur. */
export type Import = {
  /** Toutes les simulations du navigateur, après l'import. */
  simulations: Simulation[];
  choisies: string[];
  /** Le couple dont viennent les simulations reçues. */
  titre: string;
  ajoutees: Simulation[];
  /** Simulations reçues qui étaient déjà là, avec les mêmes réponses. */
  dejaLa: Simulation[];
  /** Années pour lesquelles une version différente existait déjà. */
  autresVersions: number[];
  /** Années dont la vue d'ensemble compte ici une autre version que chez l'expéditeur. */
  compteesAutrement: number[];
  /** Années dont le résultat n'est plus celui que voyait l'expéditeur. */
  resultatsChanges: number[];
  /** Identifiants des simulations que le navigateur a refusé d'enregistrer. */
  nonGardees: string[];
  /** Images reçues, avec la simulation à laquelle les rattacher. */
  images: { id: string; images: ImagePartagee[] }[];
  /** Vrai si le fichier contenait des images qui n'ont pas pu être lues. */
  imagesAbimees: boolean;
};

/** Ajoute les simulations reçues sans jamais modifier les réponses d'une simulation déjà présente. */
export function importerPartage(
  stockage: Stockage,
  presentes: readonly Simulation[],
  choisiesAvant: readonly string[],
  { simulations: recues, comptees }: ContenuPartage,
  { images, abimees }: ImagesLues = { images: [], abimees: false },
): Import {
  const cle = cleDossier(recues[0].saisie);
  const avant = presentes.filter(({ saisie }) => cleDossier(saisie) === cle);
  const parId = new Map(presentes.map((simulation) => [simulation.id, simulation]));
  const idParEmpreinte = new Map(presentes.map(({ id, saisie }) => [empreinteDe(saisie), id]));
  const ajoutees = new Set<string>();
  const resultatsChanges = new Set<number>();
  const nonGardees: string[] = [];
  const aRanger: Import["images"] = [];
  const maintenant = new Date().toISOString();

  const ids = recues.map(({ resultat, modifieeLe, ...contenu }, rang) => {
    const citees = new Set(sourcesDe(contenu.saisie).map(cleZone));
    // Une image qu'aucune ligne ne cite ne serait jamais affichée.
    const imagesRecues = (images[rang] ?? []).filter(({ cle: ligne }) => citees.has(ligne));
    const empreinte = empreinteDe(contenu.saisie);
    const sauvegarde = { empreinteSauvee: empreinte, resultatSauve: resultat };
    const identique = parId.get(idParEmpreinte.get(empreinte) ?? "");
    let simulation: Simulation;
    if (identique) {
      // Mêmes réponses, mais l'expéditeur a pu valider des étapes de plus, jusqu'au résultat.
      const nouvelles = contenu.validees.filter((etape) => !identique.validees.includes(etape));
      simulation = {
        ...identique,
        ...sauvegarde,
        saisie: remettreZones(identique.saisie, imagesRecues),
        validees: [...identique.validees, ...nouvelles],
        etape: nouvelles.length > 0 ? contenu.etape : identique.etape,
      };
      mettreAJour(stockage, simulation);
    } else {
      // La date d'origine garde le même ordre entre les versions. Une horloge en avance ne doit pas l'emporter toujours.
      const date = modifieeLe > maintenant ? maintenant : modifieeLe;
      const saisie = remettreZones(contenu.saisie, imagesRecues);
      const creee = creer(stockage, { ...contenu, saisie, ...sauvegarde, modifieeLe: date });
      simulation = creee.simulation;
      ajoutees.add(simulation.id);
      idParEmpreinte.set(empreinte, simulation.id);
      if (!creee.gardee) {
        nonGardees.push(simulation.id);
      }
    }
    parId.set(simulation.id, simulation);
    aRanger.push({ id: simulation.id, images: imagesRecues });
    const bilan = bilanDe(simulation);
    if (resultat && (bilan.etat !== "fini" || resultatChange(resultat, bilan.resultat.reequilibrage))) {
      resultatsChanges.add(simulation.saisie.annee);
    }
    return simulation.id;
  });

  const simulations = [...parId.values()];
  const dossier = dossiersDe(simulations).find((candidat) => candidat.cle === cle)!;
  const duPartage = new Set(ids);
  const compteesAutrement: number[] = [];
  let choisies = [...choisiesAvant];
  for (const rang of comptees) {
    const attendue = parId.get(ids[rang])!;
    const { annee } = attendue.saisie;
    const comptee = compteeDe(dossier, annee, choisies);
    if (!comptee || comptee.simulation.id === attendue.id) {
      continue;
    }
    // Un choix fait ici, ou une version propre à ce navigateur, passe avant le choix de l'expéditeur.
    const aDecider = versionsDe(dossier, annee).some(
      (version) => choisies.includes(choixDeVersion(version)) || !duPartage.has(version.id),
    );
    if (aDecider) {
      compteesAutrement.push(annee);
    } else {
      choisies = choisirVersion(stockage, attendue, simulations, choisies);
    }
  }

  const uniques = [...duPartage].map((id) => parId.get(id)!);
  const nouvelles = uniques.filter(({ id }) => ajoutees.has(id));
  const anneesAvant = new Set(avant.map(({ saisie }) => saisie.annee));
  return {
    simulations,
    choisies,
    titre: dossier.titre,
    ajoutees: nouvelles,
    dejaLa: uniques.filter(({ id }) => !ajoutees.has(id)),
    autresVersions: [...new Set(nouvelles.map(({ saisie }) => saisie.annee))].filter((annee) => anneesAvant.has(annee)),
    compteesAutrement,
    resultatsChanges: [...resultatsChanges],
    nonGardees,
    images: aRanger,
    imagesAbimees: abimees,
  };
}

/** Ce que le couple doit savoir après avoir ouvert un partage. */
export function phrasesImport({
  ajoutees,
  dejaLa,
  autresVersions,
  compteesAutrement,
  resultatsChanges,
  imagesAbimees,
}: Import): string[] {
  const phrases: string[] = [];
  const noms = (simulations: Simulation[]) => simulations.map(({ nom }) => `« ${nom} »`).join(", ");
  if (ajoutees.length === 0) {
    phrases.push("Toutes les simulations reçues sont déjà dans ce navigateur, avec les mêmes réponses. Rien n'a été ajouté.");
  } else {
    phrases.push(
      ajoutees.length === 1
        ? `Une simulation a été ajoutée : ${noms(ajoutees)}.`
        : `${ajoutees.length} simulations ont été ajoutées : ${noms(ajoutees)}.`,
    );
    if (dejaLa.length > 0) {
      phrases.push(
        dejaLa.length === 1
          ? `Une simulation était déjà dans ce navigateur, avec les mêmes réponses : ${noms(dejaLa)}. Elle n'a pas été ajoutée une deuxième fois.`
          : `${dejaLa.length} simulations étaient déjà dans ce navigateur, avec les mêmes réponses : ${noms(dejaLa)}. Elles n'ont pas été ajoutées une deuxième fois.`,
      );
    }
  }
  if (autresVersions.length > 0) {
    phrases.push(
      `Vous aviez déjà une simulation différente pour les revenus ${enumererAnnees(autresVersions)}. Vos réponses n'ont pas été modifiées, et toutes les versions sont dans la liste.`,
    );
  }
  if (compteesAutrement.length > 0) {
    phrases.push(
      `Pour les revenus ${enumererAnnees(compteesAutrement)}, la vue d'ensemble ne compte pas la même version que chez la personne qui a partagé ces simulations. Vous pouvez choisir la version à compter dans la liste.`,
    );
  }
  if (resultatsChanges.length > 0) {
    phrases.push(
      `Pour les revenus ${enumererAnnees(resultatsChanges)}, le résultat est différent de celui qui a été partagé, car le calcul de l'outil a été corrigé depuis.`,
    );
  }
  if (imagesAbimees) {
    phrases.push(
      "Les images des documents n'ont pas pu être reprises, car le fichier est incomplet, ou créé par une version plus récente de l'outil. Les montants, eux, sont bien là.",
    );
  }
  return phrases;
}
