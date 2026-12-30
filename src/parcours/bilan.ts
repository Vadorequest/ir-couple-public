import { expliquer, type Explication } from "@/repartition/expliquer";
import type { ModeleDocument } from "@/repartition/lireDocument";
import { phraseReequilibrage } from "@/repartition/phrase";
import { repartir, type Resultat } from "@/repartition/repartir";
import {
  anomaliesDe,
  avancementDe,
  etapesDe,
  partsEnfants,
  plusLoinDe,
  premiereEtapeOuverte,
  prenomsAffiches,
  situationDe,
} from "./parcours";
import type { Paire, Saisie, ValeurLue } from "./saisie";
import type { Simulation } from "./simulations";

export const NOMS_DOCUMENTS: Record<ModeleDocument, string> = {
  "avis-impot": "l'avis d'impôt",
  "avis-situation-declarative": "l'avis de situation déclarative",
  "declaration-en-ligne": "la déclaration des revenus",
  inconnu: "le document",
};

export function nomDocumentDe(saisie: Saisie, source: ValeurLue): string {
  return source.origine === "declaration"
    ? NOMS_DOCUMENTS["declaration-en-ligne"]
    : NOMS_DOCUMENTS[saisie.avis?.modele ?? "inconnu"];
}

export function explicationDe(saisie: Saisie, incomplete: boolean): Explication {
  return expliquer({
    prenoms: prenomsAffiches(saisie),
    salaires: saisie.salaires,
    bnc: saisie.bnc,
    situation: situationDe(saisie),
    partsIndividuelles: partsEnfants(saisie).map((extra) => 1 + extra) as Paire<number>,
    provenance: (libelle) => {
      const source = saisie.lues.find((valeur) => valeur.libelle === libelle);
      return source ? `lu sur ${nomDocumentDe(saisie, source)}, page ${source.page}, ligne « ${source.bloc} »` : null;
    },
    incomplete,
    versementLiberatoire: saisie.versementLiberatoire,
  });
}

/** Ce que l'accueil montre d'une simulation : son résultat si le couple l'a atteint, son avancement sinon. */
export type Bilan =
  | { etat: "fini"; resultat: Resultat; phrase: string; reserve: "fausse" | "non-controlee" | null }
  | { etat: "en-cours"; avancement: number };

/** À 100 %, le couple n'a pas encore vu son résultat, mais il ne lui manque aucune réponse. */
export function phraseEnCours(avancement: number): string {
  return avancement === 100
    ? "Vos réponses sont complètes. Reprenez cette simulation pour voir le résultat."
    : `Cette simulation est en cours. Son avancement est de ${avancement} %.`;
}

export function bilanDe({ saisie, validees }: Pick<Simulation, "saisie" | "validees">): Bilan {
  const vues = new Set(validees);
  const atteint = plusLoinDe(saisie, vues) >= etapesDe(saisie).indexOf("repartition");
  if (!atteint || premiereEtapeOuverte(saisie, "repartition") !== null) {
    return { etat: "en-cours", avancement: avancementDe(saisie, vues).affiche };
  }
  const resultat = repartir(situationDe(saisie));
  const anomalies = anomaliesDe(saisie, resultat);
  const reserve =
    anomalies.length === 0
      ? null
      : anomalies.every((anomalie) => anomalie.nature === "non-controle")
        ? "non-controlee"
        : "fausse";
  return { etat: "fini", resultat, phrase: phraseReequilibrage(prenomsAffiches(saisie), resultat), reserve };
}
