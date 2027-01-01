import { CODE_PUBLIC, NOM_DU_SITE, SIMULATEUR } from "./adresses";

/**
 * Les outils qui aident un couple à répartir son impôt. Chaque avis dit trois choses distinctes : ce que vaut
 * le point pour un couple (le ton et le titre), ce qui a été constaté (le détail), et comment s'en assurer
 * (la preuve).
 */
export const DATE_DES_RELEVES = "31 décembre 2026";

export type Preuve = {
  /** « invérifiable » : le code est fermé, il faut croire l'outil sur parole. */
  niveau: "verifiable" | "inverifiable";
  /** Ce que le lecteur doit faire pour vérifier. C'est aussi le texte du lien. */
  guide: string;
  source: string;
};

type Ton = "bon" | "partiel" | "mauvais";
/** Le titre se lit seul, en quatre mots au plus. Le détail dit ce qui a été évalué. */
export type AvisConnu = { ton: Ton; titre: string; detail?: string; preuve: Preuve };
export type Avis = AvisConnu | { ton: "inconnu" };

export const OUTILS = ["ici", "impotsEnCouple", "deuxPots", "chacunSaPart"] as const;
export type Outil = (typeof OUTILS)[number];

export type Critere = { titre: string; pourquoi?: string; avis: Record<Outil, Avis> };
export type Groupe = { titre: string; criteres: Critere[] };

const IEC = "https://www.impotsencouple.fr/";
const DP = "https://deuxpots.fr/";
const CSP = "https://chacun-sa-part.pages.dev/";
/** Le code est lu à une version précise : la preuve reste la bonne si le projet change. */
const DP_CODE = "https://github.com/tbelhalfaoui/deuxpots/blob/beb4e38";
const CSP_CODE = "https://github.com/rem42/chacun-sa-part/blob/046ca68";

export const NOMS: Record<Outil, { nom: string; adresse?: string }> = {
  ici: { nom: NOM_DU_SITE },
  impotsEnCouple: { nom: "Impôts en Couple", adresse: IEC },
  deuxPots: { nom: "Deux pots", adresse: DP },
  chacunSaPart: { nom: "Chacun sa part", adresse: CSP },
};

const verifiable = (guide: string, source: string): Preuve => ({ niveau: "verifiable", guide, source });

const etape = (nom: string) => verifiable(`Ouvrez le simulateur, étape « ${nom} »`, SIMULATEUR);
const LISTE = verifiable("Ouvrez la liste de vos simulations", SIMULATEUR);
const DOCUMENTS = etape("Documents");
const RESULTAT = etape("Répartition");
const LIMITES = verifiable("Lisez les lignes que l'outil signale sans les calculer", `${CODE_PUBLIC}/blob/main/src/repartition/lireDocument.ts`);

const IEC_ESSAI = verifiable("Essayez le calculateur gratuit", IEC);
const IEC_TARIFS = verifiable("Lisez la page Tarifs", `${IEC}tarifs`);
const IEC_ANALYSE = verifiable("Ouvrez l'analyse payante avec votre avis", `${IEC}premium`);

const DP_ESSAI = verifiable("Ouvrez le site et choisissez « Remplir à partir d'un exemple »", DP);
const DP_CALCUL = verifiable("Lisez le calcul dans le code public", `${DP_CODE}/backend/deuxpots/individualize.py`);
const DP_SIMULATEUR = verifiable("Lisez l'appel au simulateur dans le code public", `${DP_CODE}/backend/deuxpots/tax_calculator.py`);
const DP_LECTURE = verifiable("Lisez la lecture du document dans le code public", `${DP_CODE}/backend/deuxpots/pdf_tax_parser.py`);

const CSP_ESSAI = verifiable("Ouvrez le site et choisissez « Essayer avec un exemple »", CSP);
const CSP_CALCUL = verifiable("Lisez le calcul dans le code public", `${CSP_CODE}/src/lib/split-engine.ts`);
const CSP_SIMULATEUR = verifiable("Lisez l'appel au simulateur dans le code public", `${CSP_CODE}/src/lib/dgfip-client.ts`);
const CSP_PRESENTATION = verifiable("Lisez la présentation du projet", `${CSP_CODE}/README.md`);

const avis =
  (ton: Ton) =>
  (titre: string, preuve: Preuve, detail?: string): AvisConnu => ({ ton, titre, detail, preuve });
const bon = avis("bon");
const partiel = avis("partiel");
const mauvais = avis("mauvais");
const inconnu: Avis = { ton: "inconnu" };

const oui = (preuve: Preuve, detail?: string) => bon("Oui", preuve, detail);
const enPartie = (preuve: Preuve, detail?: string) => partiel("En partie", preuve, detail);
const non = (preuve: Preuve, detail?: string) => mauvais("Non", preuve, detail);

const PAR_PERSONNE = "Vous indiquez le montant de chacun.";
const pasEncore = non(LIMITES, "L'outil ne calcule pas ce point, et vous prévient s'il apparaît sur vos documents.");

/** Deux pots et Chacun sa part font répartir chaque case fiscale entre les deux conjoints. */
const casePartagee = { deuxPots: oui(DP_ESSAI, PAR_PERSONNE), chacunSaPart: oui(CSP_ESSAI, PAR_PERSONNE) };

/** Sous le score : à qui l'outil convient, ou ce qui le rend moins intéressant. Chaque point est prouvé dans le tableau. */
export const RESUMES: Record<Outil, string> = {
  ici: "Outil axé sur la pédagogie. Permet de comprendre facilement et dans le détail qui doit combien à qui, pourquoi, et comment le vérifier. Il gère toutefois moins de situations fiscuales que certaines alternatives.",
  impotsEnCouple: "Outil peu pertinent comparé aux alternatives. Le montant à rééquilibrer est uniquement accessible dans l'offre payante.",
  deuxPots: "Nécessite que vous corrigiez vous-même certaines cases fiscales, et vos informations personnelles sont envoyées au serveur du site.",
  chacunSaPart:
    "Semble couvrir beaucoup de situations fiscales. Mais requiert impérativement de transmettre vos informations personnelles au simulateur officiel de l'État.",
};

export const GROUPES: Groupe[] = [
  {
    titre: "L'essentiel",
    criteres: [
      {
        titre: "Comprendre comment rééquilibrer au sein du couple",
        pourquoi: "C'est la question de départ : qui doit combien à qui ?",
        avis: {
          ici: oui(RESULTAT, "L'outil dit qui devrait verser combien à l'autre, et explique le calcul."),
          impotsEnCouple: partiel("Payant", IEC_TARIFS, "La part de chacun est gratuite. Le montant à verser à l'autre est dans l'offre payante."),
          deuxPots: oui(DP_ESSAI, "L'outil donne le montant à verser à l'autre."),
          chacunSaPart: oui(CSP_ESSAI, "L'outil donne le montant à verser à l'autre."),
        },
      },
      {
        titre: "Confidentialité des données personnelles",
        pourquoi: "Votre avis contient votre adresse, vos revenus et votre numéro fiscal.",
        avis: {
          ici: oui(
            verifiable("Lisez la règle qui interdit à la page de contacter un autre site", `${CODE_PUBLIC}/blob/main/next.config.ts`),
            "Vos documents et vos données personnelles ne sont jamais transmis à des tiers sans votre accord explicite et éclairé.",
          ),
          impotsEnCouple: {
            ton: "partiel",
            titre: "Oui, selon le site",
            detail: "Le site annonce que vos documents et vos données restent dans votre navigateur.",
            preuve: { niveau: "inverifiable", guide: "Lisez ce que le site annonce", source: `${IEC}cgu` },
          },
          deuxPots: enPartie(
            verifiable("Lisez ce que le serveur fait du document", `${DP_CODE}/backend/deuxpots/app.py`),
            "Vous n'avez pas le choix : votre déclaration est envoyée au serveur du site, puis vos montants au simulateur officiel. Le code public montre que le document n'est pas enregistré.",
          ),
          chacunSaPart: enPartie(
            verifiable("Lisez le relais vers le simulateur officiel", `${CSP_CODE}/functions/api/dgfip/%5Byear%5D.ts`),
            "Vos documents restent dans votre navigateur. Mais vous n'avez pas le choix pour vos montants : ils passent par un serveur, puis par le simulateur officiel.",
          ),
        },
      },
      {
        titre: "Pédagogie",
        pourquoi: "Vous devez pouvoir expliquer le résultat à l'autre.",
        avis: {
          ici: oui(
            RESULTAT,
            "Chaque étape explique à quoi sert le montant et où le trouver. Chaque résultat montre son calcul et la ligne de l'avis d'où il vient.",
          ),
          impotsEnCouple: enPartie(IEC_ESSAI, "Les méthodes sont expliquées et le calcul est détaillé, sans renvoi vers votre avis."),
          deuxPots: enPartie(DP_ESSAI, "Les cases de la déclaration sont affichées. Le calcul n'est pas détaillé."),
          chacunSaPart: enPartie(CSP_ESSAI, "Les méthodes sont expliquées et l'impôt est décomposé, sans renvoi vers la ligne de votre avis."),
        },
      },
      {
        titre: "Années de revenus",
        pourquoi: "Utile pour rattraper les années passées.",
        avis: {
          ici: bon("De 2020 à 2025", verifiable("Lisez les barèmes de chaque année", `${CODE_PUBLIC}/blob/main/src/repartition/annees.ts`)),
          impotsEnCouple: partiel("2024 et 2025", IEC_ESSAI),
          deuxPots: partiel("Une seule année", verifiable("Lisez le choix de l'année dans le code public", `${DP_CODE}/backend/deuxpots/__init__.py`), "L'outil calcule seulement la dernière année du simulateur officiel."),
          chacunSaPart: partiel("Une seule année", CSP_SIMULATEUR, "L'outil calcule seulement la dernière année du simulateur officiel."),
        },
      },
      {
        titre: "Vue d'ensemble sur plusieurs années",
        pourquoi: "Pour savoir où vous en êtes au total, et pas seulement cette année.",
        avis: {
          ici: oui(LISTE, "Vos années terminées sont additionnées, et vous comparez les trois méthodes sur l'ensemble."),
          impotsEnCouple: enPartie(IEC_TARIFS, "Un pack payant permet d'analyser deux avis, pour les revenus 2024 et 2025 uniquement."),
          deuxPots: non(DP_ESSAI),
          chacunSaPart: enPartie(CSP_PRESENTATION, "Vous comparez deux simulations enregistrées, sans total."),
        },
      },
      {
        titre: "Prix",
        avis: {
          ici: bon("Gratuit", verifiable("Ouvrez le simulateur", SIMULATEUR)),
          impotsEnCouple: partiel("Payant en partie", IEC_TARIFS, "Le calculateur est gratuit. L'analyse de votre avis coûte 2,99 €, ou 4,49 € pour deux."),
          deuxPots: bon("Gratuit", verifiable("Ouvrez le site", DP)),
          chacunSaPart: bon("Gratuit", verifiable("Ouvrez le site", CSP)),
        },
      },
    ],
  },
  {
    titre: "La facilité d'usage",
    criteres: [
      {
        titre: "Accessible en ligne",
        pourquoi: "Vous l'utilisez sans rien installer.",
        avis: {
          ici: oui(verifiable("Ouvrez le simulateur", SIMULATEUR)),
          impotsEnCouple: oui(verifiable("Ouvrez le site", IEC)),
          deuxPots: oui(verifiable("Ouvrez le site", DP)),
          chacunSaPart: oui(verifiable("Ouvrez le site", CSP), "La page GitHub du projet n'indique pas l'adresse du site."),
        },
      },
      {
        titre: "Questions guidées",
        pourquoi: "Vous n'avez pas besoin de connaître les cases de la déclaration.",
        avis: {
          ici: oui(verifiable("Commencez une simulation", SIMULATEUR), "L'outil pose une question à la fois, et dit où trouver la réponse."),
          impotsEnCouple: oui(IEC_ESSAI, "Le calculateur gratuit demande seulement les revenus et les parts."),
          deuxPots: enPartie(DP_ESSAI, "Vous vérifiez une liste de cases fiscales, comme 1AJ ou 8HV."),
          chacunSaPart: enPartie(CSP_ESSAI, "Vous vérifiez une liste de cases fiscales, comme 1AJ ou 7UD."),
        },
      },
      {
        titre: "Import de vos documents",
        pourquoi: "Vous évitez de recopier chaque montant à la main.",
        avis: {
          ici: oui(DOCUMENTS, "L'outil lit l'avis d'impôt, l'avis de situation déclarative et la déclaration en ligne."),
          impotsEnCouple: partiel("Payant", IEC_TARIFS, "L'outil lit seulement l'avis d'imposition."),
          deuxPots: enPartie(DP_LECTURE, "L'outil lit seulement la déclaration en ligne."),
          chacunSaPart: oui(CSP_ESSAI, "L'outil lit la déclaration en ligne et l'avis de situation déclarative."),
        },
      },
      {
        titre: "Intérêts et dividendes préparés ligne par ligne",
        pourquoi: "Vous reconnaissez chaque banque et chaque placement, et vous dites à qui il appartient.",
        avis: {
          ici: oui(
            verifiable("Lisez la lecture du document dans le code public", `${CODE_PUBLIC}/blob/main/src/repartition/lireDocument.ts`),
            "L'outil crée une ligne par versement, avec le nom de l'organisme, à partir de votre déclaration en ligne.",
          ),
          impotsEnCouple: inconnu,
          deuxPots: non(DP_LECTURE, "L'outil affiche un seul total par case, que vous partagez vous-même."),
          chacunSaPart: non(
            verifiable("Lisez la lecture du document dans le code public", `${CSP_CODE}/src/lib/pdf-parser.ts`),
            "L'outil affiche un seul total par case, que vous partagez vous-même.",
          ),
        },
      },
      {
        titre: "Reprendre votre simulation plus tard",
        avis: {
          ici: oui(LISTE, "Vos simulations restent dans votre navigateur. Un lien de sauvegarde permet de les retrouver ailleurs."),
          impotsEnCouple: partiel("Payant", IEC_TARIFS, "L'offre payante donne un lien permanent vers votre analyse."),
          deuxPots: non(DP_ESSAI),
          chacunSaPart: oui(CSP_PRESENTATION, "Un historique est gardé dans votre navigateur."),
        },
      },
      {
        titre: "Partager avec l'autre",
        pourquoi: "Pour que chacun puisse relire et modifier la simulation.",
        avis: {
          ici: oui(LISTE, "Un seul lien contient toutes vos simulations."),
          impotsEnCouple: partiel("Payant", IEC_TARIFS, "L'offre payante donne un lien permanent vers votre analyse."),
          deuxPots: non(DP_ESSAI),
          chacunSaPart: enPartie(CSP_ESSAI, "Vous pouvez copier un récapitulatif ou imprimer un bilan, sans lien vers la simulation."),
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
          ici: oui(RESULTAT, "C'est la méthode mise en avant."),
          impotsEnCouple: oui(IEC_ESSAI, "C'est la méthode recommandée."),
          deuxPots: oui(DP_CALCUL),
          chacunSaPart: oui(CSP_CALCUL),
        },
      },
      {
        titre: "Bonus partagé",
        pourquoi: "Chacun paie l'impôt qu'il aurait payé séparément, moins la moitié de l'économie du couple.",
        avis: {
          ici: oui(RESULTAT),
          impotsEnCouple: oui(IEC_ESSAI),
          deuxPots: oui(DP_CALCUL),
          chacunSaPart: oui(CSP_PRESENTATION, "C'est la méthode que le projet recommande."),
        },
      },
      {
        titre: "Choisir qui profite de l'économie avec le bonus partagé",
        pourquoi: "Quand la moitié de l'économie dépasse l'impôt de l'un, l'autre personne peut garder la différence, ou la verser à son conjoint.",
        avis: {
          ici: oui(RESULTAT, "Vous comparez les deux options et vous choisissez."),
          impotsEnCouple: non(verifiable("Lisez l'explication de la méthode 3", IEC), "L'outil ramène toujours la part à 0 € : l'autre garde la différence."),
          deuxPots: non(DP_CALCUL, "L'outil compte toujours la moitié entière : l'autre verse la différence."),
          chacunSaPart: non(CSP_CALCUL, "L'outil ramène toujours la part à 0 € : l'autre garde la différence."),
        },
      },
      {
        titre: "Prorata des revenus",
        pourquoi: "Chacun paie en proportion de ses revenus.",
        avis: {
          ici: oui(RESULTAT),
          impotsEnCouple: oui(IEC_ESSAI),
          deuxPots: non(DP_CALCUL),
          chacunSaPart: oui(CSP_CALCUL),
        },
      },
      {
        titre: "Impôt individuel strict",
        pourquoi: "La personne qui gagne le moins paie l'impôt qu'elle aurait payé séparément. L'autre paie le reste et garde toute l'économie.",
        avis: {
          ici: non(RESULTAT),
          impotsEnCouple: non(IEC_ESSAI),
          deuxPots: non(DP_CALCUL),
          chacunSaPart: oui(CSP_CALCUL),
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
          ici: oui(etape("Prélèvement à la source"), "L'outil compte ce que chacun a déjà payé."),
          impotsEnCouple: enPartie(IEC_ANALYSE, "L'offre payante affiche un seul total pour le couple, que vous partagez vous-même."),
          deuxPots: oui(DP_ESSAI, "L'outil compte ce que chacun a déjà payé."),
          chacunSaPart: oui(CSP_ESSAI, "L'outil compte ce que chacun a déjà payé."),
        },
      },
      {
        titre: "Pensions de retraite",
        avis: {
          ici: enPartie(
            etape("Revenus"),
            "Il manque encore l'abattement des plus de 65 ans et le plafond de l'abattement de 10 % propre à chacun.",
          ),
          impotsEnCouple: enPartie(IEC_ESSAI, "Vous ajoutez vous-même ces revenus au revenu de chacun."),
          deuxPots: enPartie(DP_SIMULATEUR, "Le calcul suppose que chacun est né en 1950."),
          chacunSaPart: oui(CSP_ESSAI, "L'année de naissance de chacun est prise en compte."),
        },
      },
      {
        titre: "Revenus d'indépendant",
        avis: {
          ici: enPartie(
            etape("Revenus"),
            "Les professions libérales sont calculées (bénéfices non commerciaux). Le commerce et l'artisanat ne le sont pas encore.",
          ),
          impotsEnCouple: enPartie(IEC_ESSAI, "Vous ajoutez vous-même ces revenus au revenu de chacun."),
          ...casePartagee,
        },
      },
      {
        titre: "Enfants dans la part de chacun",
        pourquoi: "En déclarant séparément, chacun aurait eu des parts pour ses enfants.",
        avis: {
          ici: oui(etape("Enfants"), "Vous indiquez les enfants que chacun aurait eus à charge."),
          impotsEnCouple: non(IEC_ESSAI, "Les enfants comptent seulement dans l'impôt du foyer."),
          deuxPots: oui(DP_ESSAI, "Vous partagez les enfants entre vous."),
          chacunSaPart: oui(CSP_ESSAI, "Vous partagez les enfants entre vous."),
        },
      },
      {
        titre: "Dons aux personnes en difficulté",
        pourquoi: "Par exemple aux Restos du cœur. La réduction est de 75 %, jusqu'à un plafond.",
        avis: {
          ici: oui(etape("Dons aux personnes en difficulté"), "L'effet est donné en euros pour chacun."),
          impotsEnCouple: non(IEC_ESSAI, "L'outil ne demande pas vos dons."),
          ...casePartagee,
        },
      },
      {
        titre: "Dons aux autres organismes",
        pourquoi: "La réduction est de 66 %.",
        avis: {
          ici: oui(etape("Dons"), "L'effet est donné en euros pour chacun."),
          impotsEnCouple: non(IEC_ESSAI, "L'outil ne demande pas vos dons."),
          ...casePartagee,
        },
      },
      {
        titre: "Épargne retraite",
        avis: {
          ici: oui(etape("Épargne retraite"), "L'effet est donné en euros pour chacun."),
          impotsEnCouple: non(IEC_ANALYSE, "Le montant lu sur l'avis est toujours rattaché à la première personne."),
          deuxPots: enPartie(DP_SIMULATEUR, "Vous devez parfois ajouter vous-même votre plafond de déduction de l'épargne retraite."),
          chacunSaPart: casePartagee.chacunSaPart,
        },
      },
      {
        titre: "Intérêts, dividendes et CSG déductible",
        avis: { ici: oui(etape("Revenus de capitaux mobiliers"), PAR_PERSONNE), impotsEnCouple: inconnu, ...casePartagee },
      },
      {
        titre: "Revenus exonérés qui augmentent le taux",
        pourquoi: "Par exemple une micro-entreprise au versement libératoire, ou des revenus de l'étranger.",
        avis: {
          ici: oui(RESULTAT, "L'outil montre l'impôt supplémentaire que ces revenus entraînent, et vous choisissez qui le paie."),
          impotsEnCouple: inconnu,
          deuxPots: enPartie(DP_CALCUL, "Ces revenus comptent dans l'impôt, mais l'outil ne montre pas l'impôt supplémentaire qu'ils entraînent."),
          chacunSaPart: enPartie(CSP_CALCUL, "Ces revenus comptent dans l'impôt, mais l'outil ne montre pas l'impôt supplémentaire qu'ils entraînent."),
        },
      },
      {
        titre: "Investissement outre-mer",
        pourquoi: "Par exemple un investissement Girardin. La réduction baisse l'impôt de la personne qui a investi.",
        avis: {
          ici: oui(etape("Investissement outre-mer"), PAR_PERSONNE),
          impotsEnCouple: non(IEC_ANALYSE, "L'outil ne demande pas cet investissement."),
          deuxPots: enPartie(
            verifiable("Lisez la liste des cases dans le code public", `${DP_CODE}/backend/resources/cerfa_variables.json`),
            "L'outil ne lit pas cet investissement dans votre déclaration. Vous pouvez l'ajouter vous-même, mais seulement s'il date de 2022 ou avant.",
          ),
          chacunSaPart: casePartagee.chacunSaPart,
        },
      },
      ...["Frais de garde des enfants", "Emploi à domicile"].map((titre) => ({
        titre,
        avis: {
          ici: pasEncore,
          impotsEnCouple: enPartie(IEC_ANALYSE, "Le crédit d'impôt lu sur l'avis est affiché, sans être attribué à l'un ou à l'autre."),
          ...casePartagee,
        },
      })),
      ...["Revenus fonciers", "Pensions alimentaires versées", "Plus-values"].map((titre) => ({
        titre,
        avis: { ici: pasEncore, impotsEnCouple: inconnu, ...casePartagee },
      })),
    ],
  },
  {
    titre: "La fiabilité du résultat",
    criteres: [
      {
        titre: "Rééquilibrages antérieurs",
        pourquoi: "Ce que l'un a déjà versé à l'autre pour l'impôt de cette année. Sans cela, vous risquez de payer deux fois la même somme.",
        avis: {
          ici: oui(etape("Rééquilibrages antérieurs"), "Vous indiquez ce que chacun a déjà versé, et l'outil en tient compte."),
          impotsEnCouple: inconnu,
          deuxPots: non(DP_ESSAI),
          chacunSaPart: non(CSP_ESSAI),
        },
      },
      {
        titre: "Solde payé depuis un compte joint ou personnel",
        pourquoi: "Le compte débité ou remboursé change le montant à verser.",
        avis: {
          ici: oui(etape("Compte bancaire"), "Vous indiquez le compte."),
          impotsEnCouple: inconnu,
          deuxPots: non(DP_ESSAI),
          chacunSaPart: non(CSP_ESSAI),
        },
      },
      {
        titre: "Contrôle avec l'impôt de votre avis",
        pourquoi: "Un écart révèle une erreur de lecture, de saisie ou de calcul.",
        avis: {
          ici: oui(
            verifiable("Lisez les contrôles dans le code public", `${CODE_PUBLIC}/blob/main/src/repartition/anomalies.ts`),
            "L'outil vous prévient dès que l'écart dépasse 20 € et 1 % de l'impôt.",
          ),
          impotsEnCouple: inconnu,
          deuxPots: non(DP_CALCUL),
          chacunSaPart: non(CSP_CALCUL),
        },
      },
      {
        titre: "Vérifier avec le simulateur officiel des impôts",
        pourquoi: "C'est la référence pour l'impôt du foyer.",
        avis: {
          ici: oui(
            etape("Comparer avec le Simulateur officiel des Impôts"),
            "Vous ouvrez le simulateur officiel déjà rempli, et vous comparez les résultats.",
          ),
          impotsEnCouple: inconnu,
          deuxPots: enPartie(DP_SIMULATEUR, "Le calcul vient de ce simulateur, mais l'outil ne l'ouvre pas pour vous laisser vérifier."),
          chacunSaPart: enPartie(CSP_SIMULATEUR, "Le calcul vient de ce simulateur, mais l'outil ne l'ouvre pas pour vous laisser vérifier."),
        },
      },
      {
        titre: "Fonctionne si le simulateur officiel est en panne",
        pourquoi: "Il est parfois en maintenance, et il refuse certaines saisies.",
        avis: {
          ici: oui(RESULTAT, "L'outil fait son propre calcul."),
          impotsEnCouple: oui(IEC_ESSAI, "L'outil fait son propre calcul."),
          deuxPots: non(DP_SIMULATEUR),
          chacunSaPart: non(CSP_SIMULATEUR, "Un message vous demande de réessayer plus tard."),
        },
      },
      {
        titre: "Code public et auto-hébergement",
        pourquoi: "Un code public permet à chacun de contrôler les promesses. Vous pouvez aussi installer l'outil sur votre propre serveur.",
        avis: {
          ici: oui(
            verifiable("Lisez la licence", `${CODE_PUBLIC}/blob/main/LICENSE.md`),
            "Licence PolyForm Noncommercial 1.0.0 : l'usage personnel est libre, l'usage commercial est interdit.",
          ),
          impotsEnCouple: non(verifiable("Lisez les conditions d'utilisation, article 6", `${IEC}cgu`), "Toute réutilisation non autorisée est interdite."),
          deuxPots: enPartie(
            verifiable("Ouvrez le code public", "https://github.com/tbelhalfaoui/deuxpots/tree/beb4e38/backend"),
            "Le code est public, sans licence qui précise ce que vous pouvez en faire.",
          ),
          chacunSaPart: oui(verifiable("Lisez la licence", `${CSP_CODE}/LICENSE`), "Licence MIT : l'usage commercial est autorisé."),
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

/** IR Couple reste en premier. Les autres outils suivent le score total, et une égalité garde l'ordre de départ. */
export function outilsOrdonnes(criteres: Critere[]): Outil[] {
  const autres = OUTILS.filter((outil) => outil !== "ici");
  return ["ici", ...autres.toSorted((a, b) => score(b, criteres).points - score(a, criteres).points)];
}

const MEDAILLES = ["🥇", "🥈", "🥉"] as const;

/** Le rang suit le score total. Une égalité garde l'ordre de départ, IR Couple compris. */
function outilsParScore(criteres: Critere[]): Outil[] {
  return [...OUTILS].toSorted((a, b) => {
    const ecart = score(b, criteres).points - score(a, criteres).points;
    return ecart !== 0 ? ecart : OUTILS.indexOf(a) - OUTILS.indexOf(b);
  });
}

/** Le résumé garde son texte. La médaille suit le rang au score total. */
export function resume(outil: Outil, criteres: Critere[]): string {
  const rang = outilsParScore(criteres).indexOf(outil);
  const medaille = MEDAILLES[rang];
  return medaille ? `${medaille} ${RESUMES[outil]}` : RESUMES[outil];
}
