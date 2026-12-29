import { formaterEuros } from "./euros";
import type { Resultat } from "./repartir";

type Reequilibrages = Pick<Resultat, "reequilibrage" | "reequilibrageTotal" | "reequilibragesAnterieurs">;

/** La recommandation, au conditionnel : l'outil propose, le couple décide. */
export function phraseReequilibrage(prenoms: [string, string], resultat: Reequilibrages): string {
  const { reequilibrage: reste, reequilibrageTotal: total, reequilibragesAnterieurs: verses } = resultat;
  if (reste.montantEuros === 0) {
    return total.montantEuros === 0
      ? "Vous avez déjà payé chacun votre juste part : aucun versement n'est nécessaire."
      : "Vos rééquilibrages antérieurs suffisent : aucun autre versement n'est nécessaire.";
  }
  const enPartieFait = total.montantEuros > 0 && total.de === reste.de && verses[total.de] > verses[total.vers];
  return `${prenoms[reste.de]} devrait ${enPartieFait ? "encore " : ""}verser ${formaterEuros(reste.montantEuros)} à ${prenoms[reste.vers]}.`;
}

/** Ce qui aurait dû être versé, ce qui l'a déjà été, et l'écart entre les deux ; vide sans rééquilibrage antérieur. */
export function phrasesAnterieurs(prenoms: [string, string], resultat: Reequilibrages): string[] {
  const { reequilibrage: reste, reequilibrageTotal: total, reequilibragesAnterieurs: verses } = resultat;
  if (verses[0] + verses[1] === 0) {
    return [];
  }
  const phrases = [
    total.montantEuros === 0
      ? "Au total, aucun versement n'aurait été nécessaire."
      : `Au total, ${prenoms[total.de]} aurait dû verser ${formaterEuros(total.montantEuros)} à ${prenoms[total.vers]}.`,
  ];
  const fait = (de: 0 | 1, vers: 0 | 1) => `${prenoms[de]} a déjà versé ${formaterEuros(verses[de])} à ${prenoms[vers]}`;
  if (verses[0] > 0 && verses[1] > 0) {
    const difference = Math.abs(verses[0] - verses[1]);
    phrases.push(
      `${fait(0, 1)}, et ${fait(1, 0)}.`,
      difference === 0
        ? "Ces deux montants se compensent."
        : `${prenoms[verses[0] > verses[1] ? 0 : 1]} a versé ${formaterEuros(difference)} de plus.`,
    );
  } else {
    phrases.push(verses[0] > 0 ? `${fait(0, 1)}.` : `${fait(1, 0)}.`);
  }
  if (total.montantEuros > 0) {
    const net = verses[total.de] - verses[total.vers];
    if (net < 0) {
      phrases.push(`Ces ${formaterEuros(-net)} s'ajoutent donc aux ${formaterEuros(total.montantEuros)} à verser à ${prenoms[total.vers]}.`);
    } else if (net > total.montantEuros) {
      phrases.push(`${prenoms[total.de]} a donc versé ${formaterEuros(reste.montantEuros)} de trop.`);
    }
  }
  return phrases;
}
