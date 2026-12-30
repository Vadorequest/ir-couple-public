import { CODE_PUBLIC, NOM_DU_SITE } from "./adresses";

/**
 * Les outils qui aident un couple à répartir son impôt. Chaque avis dit deux choses distinctes : ce que vaut
 * le point pour un couple (le ton), et ce qui permet de l'affirmer (la preuve).
 */
export const DATE_DES_RELEVES = "29 décembre 2026";

export type Preuve = {
  /** « invérifiable » : le code est fermé, il faut croire l'outil sur parole. */
  niveau: "verifiable" | "inverifiable";
  source: string;
};

export type Avis = { ton: "bon" | "partiel" | "mauvais"; texte: string; preuve: Preuve } | { ton: "inconnu" };

export const OUTILS = ["ici", "impotsEnCouple", "deuxPots", "chacunSaPart"] as const;
export type Outil = (typeof OUTILS)[number];

export type Critere = { titre: string; pourquoi?: string; avis: Record<Outil, Avis> };
export type Groupe = { titre: string; criteres: Critere[] };

const IEC = "https://www.impotsencouple.fr/";
const IEC_TARIFS = "https://www.impotsencouple.fr/tarifs";
const IEC_ANALYSE = "https://www.impotsencouple.fr/premium";
const DP = "https://deuxpots.fr/";
const DP_CODE = "https://github.com/tbelhalfaoui/deuxpots";
const DP_LECTURE = "https://github.com/tbelhalfaoui/deuxpots/blob/beb4e38/backend/deuxpots/pdf_tax_parser.py";
const CSP = "https://github.com/rem42/chacun-sa-part";

export const NOMS: Record<Outil, { nom: string; adresse?: string }> = {
  ici: { nom: NOM_DU_SITE },
  impotsEnCouple: { nom: "Impôts en Couple", adresse: IEC },
  deuxPots: { nom: "Deux pots", adresse: DP },
  chacunSaPart: { nom: "Chacun sa part", adresse: CSP },
};

type Ton = "bon" | "partiel" | "mauvais";
const ici = (ton: Ton, texte: string): Avis => ({ ton, texte, preuve: { niveau: "verifiable", source: CODE_PUBLIC } });
const iec = (ton: Ton, texte: string, source = IEC): Avis => ({ ton, texte, preuve: { niveau: "verifiable", source } });
const inverifiable = (ton: Ton, texte: string, source: string): Avis => ({ ton, texte, preuve: { niveau: "inverifiable", source } });
const dp = (ton: Ton, texte: string, source = DP_CODE): Avis => ({ ton, texte, preuve: { niveau: "verifiable", source } });
const csp = (ton: Ton, texte: string): Avis => ({ ton, texte, preuve: { niveau: "verifiable", source: CSP } });
const inconnu: Avis = { ton: "inconnu" };

const PAS_ENCORE = "Pas encore. L'outil vous prévient si vos documents en contiennent";
const CASE_PARTAGEE = "Oui, et vous réglez la part de chacun";

export const GROUPES: Groupe[] = [
  {
    titre: "L'essentiel",
    criteres: [
      {
        titre: "Savoir combien verser à l'autre",
        pourquoi: "C'est la question de départ : qui doit combien à qui ?",
        avis: {
          ici: ici("bon", "Oui"),
          impotsEnCouple: iec("partiel", "Dans l'offre payante", IEC_TARIFS),
          deuxPots: dp("bon", "Oui"),
          chacunSaPart: csp("bon", "Oui"),
        },
      },
      {
        titre: "Confidentialité des données personnelles",
        pourquoi: "Votre avis contient votre adresse, vos revenus et votre numéro fiscal.",
        avis: {
          ici: ici("bon", "Vos documents sont lus dans votre navigateur et ne sont jamais envoyés"),
          impotsEnCouple: inverifiable("bon", "Le site annonce que vos documents restent dans votre navigateur", IEC_ANALYSE),
          deuxPots: dp("mauvais", "Votre déclaration est envoyée au serveur du site"),
          chacunSaPart: csp(
            "partiel",
            "Vos documents restent dans votre navigateur. Vos montants passent par un serveur, puis par le simulateur officiel",
          ),
        },
      },
      {
        titre: "Import de vos documents",
        pourquoi: "Vous évitez de recopier chaque montant à la main.",
        avis: {
          ici: ici("bon", "Avis d'impôt, avis de situation déclarative et déclaration en ligne"),
          impotsEnCouple: iec("partiel", "Avis d'impôt, dans l'offre payante", IEC_TARIFS),
          deuxPots: dp("partiel", "Déclaration en ligne seulement"),
          chacunSaPart: csp("bon", "Déclaration en ligne et avis de situation déclarative"),
        },
      },
      {
        titre: "Pédagogie",
        pourquoi: "Vous devez pouvoir expliquer le résultat à l'autre.",
        avis: {
          ici: ici(
            "bon",
            "Chaque étape explique à quoi sert le montant et où le trouver. Chaque résultat montre son calcul et la ligne de l'avis d'où il vient",
          ),
          impotsEnCouple: iec("partiel", "Les méthodes sont expliquées et le calcul est détaillé, sans renvoi vers votre avis"),
          deuxPots: dp("partiel", "Les cases de la déclaration sont affichées et modifiables"),
          chacunSaPart: csp("partiel", "Les méthodes sont expliquées, et les cases de la déclaration sont affichées et modifiables"),
        },
      },
      {
        titre: "Prix",
        avis: {
          ici: ici("bon", "Gratuit"),
          impotsEnCouple: iec("partiel", "Gratuit en partie, puis 2,99 € ou 4,49 €", IEC_TARIFS),
          deuxPots: dp("bon", "Gratuit", DP),
          chacunSaPart: csp("bon", "Gratuit"),
        },
      },
    ],
  },
  {
    titre: "Les méthodes de répartition",
    criteres: [
      {
        titre: "Prorata de l'impôt individuel",
        pourquoi: "Chacun paie en proportion de l'impôt qu'il aurait payé en déclarant séparément.",
        avis: {
          ici: ici("bon", "Oui, c'est la méthode mise en avant"),
          impotsEnCouple: iec("bon", "Oui, c'est la méthode recommandée"),
          deuxPots: dp("bon", "Oui"),
          chacunSaPart: csp("bon", "Oui"),
        },
      },
      {
        titre: "Bonus partagé",
        pourquoi: "Chacun paie l'impôt qu'il aurait payé séparément, moins la moitié de l'économie du couple.",
        avis: {
          ici: ici("bon", "Oui"),
          impotsEnCouple: iec("bon", "Oui"),
          deuxPots: dp("bon", "Oui"),
          chacunSaPart: csp("bon", "Oui, c'est la méthode recommandée"),
        },
      },
      {
        titre: "Prorata des revenus",
        pourquoi: "Chacun paie en proportion de ses revenus.",
        avis: {
          ici: ici("bon", "Oui"),
          impotsEnCouple: iec("bon", "Oui"),
          deuxPots: dp("mauvais", "Non"),
          chacunSaPart: csp("bon", "Oui"),
        },
      },
      {
        titre: "Impôt individuel strict",
        pourquoi: "Chacun paie l'impôt qu'il aurait payé séparément. L'économie du couple n'est pas partagée.",
        avis: {
          ici: ici("mauvais", "Non"),
          impotsEnCouple: iec("mauvais", "Non"),
          deuxPots: dp("mauvais", "Non"),
          chacunSaPart: csp("bon", "Oui"),
        },
      },
    ],
  },
  {
    titre: "Les situations prises en compte",
    criteres: [
      {
        titre: "Prélèvement à la source et acomptes",
        pourquoi: "Ce que chacun a déjà payé change ce que l'un doit à l'autre.",
        avis: {
          ici: ici("bon", "Oui, séparément pour chacun"),
          impotsEnCouple: iec("partiel", "Un seul total pour le couple, à partager en pourcentage", IEC_ANALYSE),
          deuxPots: dp("bon", "Oui, séparément pour chacun"),
          chacunSaPart: csp("bon", "Oui, séparément pour chacun"),
        },
      },
      {
        titre: "Pensions de retraite",
        avis: {
          ici: ici("partiel", "Oui, mais pas encore l'abattement des plus de 65 ans, ni le plafond de l'abattement de 10 % propre à chacun"),
          impotsEnCouple: iec("partiel", "À compter vous-même dans le revenu de chacun"),
          deuxPots: dp("partiel", "Oui, mais le calcul suppose que chacun est né en 1950"),
          chacunSaPart: csp("bon", "Oui"),
        },
      },
      {
        titre: "Revenus d'indépendant",
        avis: {
          ici: ici("partiel", "Oui pour les professions libérales (bénéfices non commerciaux). Pas encore pour le commerce et l'artisanat"),
          impotsEnCouple: iec("partiel", "À compter vous-même dans le revenu de chacun"),
          deuxPots: dp("bon", "Oui"),
          chacunSaPart: csp("bon", "Oui"),
        },
      },
      {
        titre: "Enfants dans la part de chacun",
        pourquoi: "En déclarant séparément, chacun aurait eu des parts pour ses enfants.",
        avis: {
          ici: ici("bon", CASE_PARTAGEE),
          impotsEnCouple: iec("mauvais", "Seulement dans l'impôt du foyer"),
          deuxPots: dp("bon", CASE_PARTAGEE),
          chacunSaPart: csp("bon", CASE_PARTAGEE),
        },
      },
      {
        titre: "Dons",
        avis: {
          ici: ici("bon", "Oui, avec leur effet en euros pour chacun"),
          impotsEnCouple: iec("mauvais", "Ils ne sont pas demandés"),
          deuxPots: dp("bon", CASE_PARTAGEE),
          chacunSaPart: csp("bon", CASE_PARTAGEE),
        },
      },
      {
        titre: "Épargne retraite",
        avis: {
          ici: ici("bon", "Oui, avec son effet en euros pour chacun"),
          impotsEnCouple: iec("mauvais", "Le montant lu sur l'avis est toujours rattaché à la première personne", IEC_ANALYSE),
          deuxPots: dp("partiel", "Oui, mais vous devez parfois ajouter vous-même votre plafond"),
          chacunSaPart: csp("bon", CASE_PARTAGEE),
        },
      },
      {
        titre: "Intérêts, dividendes et CSG déductible",
        avis: {
          ici: ici("bon", CASE_PARTAGEE),
          impotsEnCouple: inconnu,
          deuxPots: dp("bon", CASE_PARTAGEE),
          chacunSaPart: csp("bon", CASE_PARTAGEE),
        },
      },
      {
        titre: "Revenus exonérés qui augmentent le taux",
        pourquoi: "Par exemple une micro-entreprise au versement libératoire, ou des revenus de l'étranger.",
        avis: {
          ici: ici("bon", "Oui, et vous choisissez qui supporte le surcoût"),
          impotsEnCouple: inconnu,
          deuxPots: dp("partiel", "Pris en compte dans l'impôt, sans isoler le surcoût"),
          chacunSaPart: csp("partiel", "Pris en compte dans l'impôt, sans isoler le surcoût"),
        },
      },
      {
        titre: "Investissement outre-mer",
        pourquoi: "Par exemple un investissement Girardin. La réduction baisse l'impôt de la personne qui a investi.",
        avis: {
          ici: ici("bon", CASE_PARTAGEE),
          impotsEnCouple: iec("mauvais", "Il n'est pas demandé", IEC_ANALYSE),
          deuxPots: dp(
            "partiel",
            "Il n'est pas lu dans votre déclaration. Vous pouvez l'ajouter vous-même, mais seulement s'il date de 2022 ou avant",
            DP_LECTURE,
          ),
          chacunSaPart: csp("bon", CASE_PARTAGEE),
        },
      },
      ...["Frais de garde des enfants", "Emploi à domicile"].map((titre) => ({
        titre,
        avis: {
          ici: ici("mauvais", PAS_ENCORE),
          impotsEnCouple: iec("partiel", "Le crédit d'impôt lu sur l'avis est affiché, sans être attribué à l'un ou à l'autre", IEC_ANALYSE),
          deuxPots: dp("bon", CASE_PARTAGEE),
          chacunSaPart: csp("bon", CASE_PARTAGEE),
        },
      })),
      ...["Revenus fonciers", "Pensions alimentaires versées", "Plus-values"].map((titre) => ({
        titre,
        avis: {
          ici: ici("mauvais", PAS_ENCORE),
          impotsEnCouple: inconnu,
          deuxPots: dp("bon", CASE_PARTAGEE),
          chacunSaPart: csp("bon", CASE_PARTAGEE),
        },
      })),
    ],
  },
  {
    titre: "Ce que l'un doit vraiment à l'autre",
    criteres: [
      {
        titre: "Solde payé depuis un compte joint ou personnel",
        pourquoi: "Le compte débité ou remboursé change le montant du virement.",
        avis: {
          ici: ici("bon", "Oui, vous indiquez le compte"),
          impotsEnCouple: inconnu,
          deuxPots: dp("mauvais", "Non"),
          chacunSaPart: csp("mauvais", "Non"),
        },
      },
      {
        titre: "Virements déjà faits entre vous",
        pourquoi: "Sans eux, vous risquez de payer deux fois la même somme.",
        avis: {
          ici: ici("bon", "Oui"),
          impotsEnCouple: inconnu,
          deuxPots: dp("mauvais", "Non"),
          chacunSaPart: csp("mauvais", "Non"),
        },
      },
      {
        titre: "Conseil sur le taux de prélèvement",
        pourquoi: "Pour que l'écart entre vous soit plus petit l'année suivante.",
        avis: {
          ici: ici("mauvais", "Non"),
          impotsEnCouple: inconnu,
          deuxPots: dp("mauvais", "Non"),
          chacunSaPart: csp("bon", "Oui, avec une estimation par mois"),
        },
      },
    ],
  },
  {
    titre: "La fiabilité du résultat",
    criteres: [
      {
        titre: "Contrôle avec l'impôt de votre avis",
        pourquoi: "Un écart révèle une erreur de lecture, de saisie ou de calcul.",
        avis: {
          ici: ici("bon", "Oui, dès que l'écart dépasse 20 € et 1 % de l'impôt"),
          impotsEnCouple: inconnu,
          deuxPots: dp("mauvais", "Non"),
          chacunSaPart: csp("mauvais", "Non"),
        },
      },
      {
        titre: "Compatible avec le simulateur officiel des impôts",
        pourquoi: "C'est la référence pour l'impôt du foyer.",
        avis: {
          ici: ici("bon", "Oui, vous l'ouvrez déjà rempli pour comparer les résultats"),
          impotsEnCouple: inconnu,
          deuxPots: dp("bon", "Oui, le calcul vient de ce simulateur"),
          chacunSaPart: csp("bon", "Oui, le calcul vient de ce simulateur"),
        },
      },
      {
        titre: "Fonctionne si le simulateur officiel est en panne",
        pourquoi: "Il est parfois en maintenance, et il refuse certaines saisies.",
        avis: {
          ici: ici("bon", "Oui, l'outil fait son propre calcul"),
          impotsEnCouple: iec("bon", "Oui, l'outil fait son propre calcul"),
          deuxPots: dp("mauvais", "Non"),
          chacunSaPart: csp("mauvais", "Non, un message vous demande de revenir plus tard"),
        },
      },
    ],
  },
  {
    titre: "L'accès à l'outil",
    criteres: [
      {
        titre: "Accessible en ligne",
        avis: {
          ici: ici("bon", "Oui"),
          impotsEnCouple: iec("bon", "Oui"),
          deuxPots: dp("bon", "Oui", DP),
          chacunSaPart: { ton: "mauvais", texte: "Je n'ai trouvé aucun site : il faut l'installer soi-même", preuve: { niveau: "verifiable", source: CSP } },
        },
      },
      {
        titre: "Code public, à héberger soi-même",
        pourquoi: "Un code public permet à chacun de contrôler les promesses.",
        avis: {
          ici: ici("bon", "Oui, sauf pour un usage commercial"),
          impotsEnCouple: inconnu,
          deuxPots: dp("partiel", "Code public, sans licence qui précise ce que vous pouvez en faire"),
          chacunSaPart: csp("bon", "Oui, open source (licence MIT)"),
        },
      },
      {
        titre: "Années de revenus",
        pourquoi: "Utile pour rattraper les années passées.",
        avis: {
          ici: ici("bon", "De 2020 à 2025"),
          impotsEnCouple: iec("partiel", "2024 et 2025"),
          deuxPots: dp("partiel", "La dernière année du simulateur officiel"),
          chacunSaPart: csp("partiel", "La dernière année du simulateur officiel"),
        },
      },
      {
        titre: "Retrouver votre simulation",
        pourquoi: "Pour y revenir plus tard, ou la montrer à l'autre.",
        avis: {
          ici: ici("bon", "Plusieurs simulations gardées, et un lien de sauvegarde"),
          impotsEnCouple: iec("partiel", "Lien de partage, dans l'offre payante", IEC_TARIFS),
          deuxPots: dp("mauvais", "Non"),
          chacunSaPart: csp("bon", "Historique dans le navigateur"),
        },
      },
    ],
  },
];

const POINTS: Record<Avis["ton"], number> = { bon: 1, partiel: 0.25, mauvais: 0, inconnu: 0 };

/** Un point inconnu ne rapporte rien, mais il est compté à part : l'outil fait peut-être mieux que son score. */
export function score(outil: Outil, criteres: Critere[]): { points: number; sur: number; inconnus: number } {
  const tons = criteres.map(({ avis }) => avis[outil].ton);
  return {
    points: tons.reduce((somme, ton) => somme + POINTS[ton], 0),
    sur: tons.length,
    inconnus: tons.filter((ton) => ton === "inconnu").length,
  };
}
