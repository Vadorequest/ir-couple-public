import { repartir, type ChoixSurcout, type RepartitionRetenue } from "@/repartition/repartir";

/**
 * Les exemples de l'accueil. Les couples sont inventés, mais leurs montants sortent du même calcul que le
 * simulateur : revenus de 2025, sans enfant.
 */
type Paire<T> = readonly [T, T];

function exemple(prenoms: Paire<string>, revenus: Paire<number>, exoneres: Paire<number> = [0, 0]) {
  const calculer = (choixSurcout?: ChoixSurcout) =>
    repartir({
      anneeRevenus: 2025,
      parts: 2,
      compteDuSolde: "commun",
      choixSurcout,
      conjoints: [
        { revenu: revenus[0], exoneres: exoneres[0], prelevementALaSource: 0 },
        { revenu: revenus[1], exoneres: exoneres[1], prelevementALaSource: 0 },
      ],
    });
  const { impotDuFoyer, impotsIndividuels, partsJustes, surcout } = calculer();
  const moitie = impotDuFoyer / 2;
  const ecarts: Paire<number> = [moitie - impotsIndividuels[0], moitie - impotsIndividuels[1]];
  return {
    prenoms,
    revenus,
    exoneres,
    impot: impotDuFoyer,
    moitie,
    separement: impotsIndividuels as Paire<number>,
    /** Ce que chacun paie en plus (positif) ou en moins (négatif) qu'en déclarant séparément. */
    ecarts,
    /** Ce que coûte au second un partage en deux, avec les mêmes revenus et le même barème pendant dix ans. */
    surDixAns: 10 * ecarts[1],
    parts: partsJustes as Record<RepartitionRetenue, Paire<number>>,
    surcout: surcout.montant,
    /** Prorata de l'impôt individuel, quand le surcoût revient à qui a les revenus exonérés. */
    partsSurcoutAttribue: calculer("quiALesRevenusExoneres").partsJustes.prorataDeLImpotIndividuel as Paire<number>,
  };
}

export type Exemple = ReturnType<typeof exemple>;

export const DIFFERENTS = exemple(["Camille", "Dominique"], [45_000, 25_000]);
export const TRES_DIFFERENTS = exemple(["Sacha", "Morgan"], [60_000, 10_000]);
export const VERSEMENT_LIBERATOIRE = exemple(["Charlie", "Maxime"], [30_000, 0], [0, 40_000]);
export const SIMILAIRES = exemple(["Lou", "Swan"], [35_000, 33_000]);
