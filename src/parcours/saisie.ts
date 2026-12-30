import {
  partagerArrondi,
  type AvisLu,
  type ModeleDocument,
  type PersonneRelevee,
  type RevenuSocialLu,
  type VersementLu,
  type ZoneSource,
} from "@/repartition/lireDocument";
import type { ChoixPartageBonus, ChoixSurcout, EnfantsACharge, RepartitionRetenue } from "@/repartition/repartir";
import {
  CASES_REVENUS_SOCIAUX,
  LIBELLES_REVENUS_SOCIAUX,
  MONTANTS,
  estActiviteIndependante,
  montantsLus,
  poserParts,
} from "./catalogue";

export type Paire<T> = [T, T];
export type Index = 0 | 1;
/** À qui va un montant : déclarant 1, déclarant 2, ou les deux par moitié. */
export type Cible = Index | "moitie";

export type Origine = "avis" | "declaration";

/** Une valeur lue sur un document, avec le document d'où elle vient. */
export type ValeurLue = ZoneSource & { origine: Origine };

export type DocumentDepose = {
  nom: string;
  modele: ModeleDocument;
  informations: number;
  /**
   * Avancement affiché juste avant et juste après l'ajout du document.
   * Absent si le document a été mémorisé avant ce détail : on ne l'invente pas.
   */
  avancement?: { avant: number; apres: number };
};

/** Phrase sous un document déjà ajouté. Sans avancement mémorisé, le passage n'est pas inventé. */
export function phraseBilan(document: Pick<DocumentDepose, "nom" | "informations" | "avancement">): string {
  // Un lien de sauvegarde ne transporte pas le nom du fichier.
  const reprise = `${document.nom || "Votre document"} : ${document.informations} informations reprises.`;
  if (!document.avancement) {
    return reprise;
  }
  return `${reprise} L'avancement passe de ${document.avancement.avant} % à ${document.avancement.apres} %.`;
}

export function phraseAvisDejaDepose(): string {
  return "Votre avis est déjà pris en compte. Pour en choisir un autre, commencez une nouvelle simulation depuis l'accueil.";
}

export function phraseDeclarationDejaDeposee(): string {
  return "Votre déclaration des revenus est déjà prise en compte. Pour en choisir une autre, commencez une nouvelle simulation depuis l'accueil.";
}

export function phraseAnneeAvisAbsente(): string {
  return "L'année des revenus n'apparaît pas sur ce fichier. Choisissez l'avis de situation déclarative ou l'avis d'impôt de l'année à répartir.";
}

export function phraseAnneeDeclarationAbsente(): string {
  return "L'année des revenus n'apparaît pas sur cette déclaration. Choisissez la déclaration de la même année que votre avis.";
}

export function phraseAnneeAvisInconnue(): string {
  return "Votre avis n'indique pas l'année des revenus. Pour repartir d'un avis qui l'indique, commencez une nouvelle simulation depuis l'accueil.";
}

/** L'année de l'avis suit celle des revenus : le message donne les deux, car elles se confondent facilement. */
export function phraseAnneeAvisRefusee(attendue: number, lue: number): string {
  return `Cet avis porte sur les revenus ${lue}, alors que cette simulation porte sur les revenus ${attendue}. Il n'a pas été ajouté, et vos réponses n'ont pas changé. Choisissez l'avis des revenus ${attendue} : il a en général été établi en ${attendue + 1}.`;
}

export type PosteSocial = {
  id: string;
  libelle: string;
  montant: string;
  pour: Cible | null;
  /**
   * Compte débité pour les prélèvements sociaux de cette ligne.
   * Absent : le compte du titulaire. `autre` : l'autre personne. `0` ou `1` : cette personne. `joint` : le compte joint.
   */
  debitBanque?: "autre" | "joint" | 0 | 1;
  /** La ligne de la déclaration d'où vient ce montant, et sa case. Absentes : la ligne est écrite par le couple. */
  lu?: ValeurLue;
  caseFiscale?: string;
  /** Le revenu, lu sur un document, qui produit ce prélèvement social. `calcule` est le montant proposé au départ. */
  revenu?: { source: ValeurLue; taux: number | null; calcule: number };
};

/** Les montants dont les lignes sont préparées depuis un document. */
export type CleOrigine = "capitauxMobiliers" | "sociaux";

/** Champs dont la valeur peut venir d'un document, et donc être comparée à la valeur lue. */
export type Champ =
  | "annee"
  | "parts"
  | "impotFoyer"
  | "salaires.0"
  | "salaires.1"
  | "bnc.0"
  | "bnc.1"
  | "per.0"
  | "per.1"
  | "exoneres.0"
  | "exoneres.1"
  | "csg"
  | "don"
  | "donDifficulte"
  | "outreMer"
  | "capitauxMobiliers"
  | "pas"
  | "acomptes"
  | "acomptesSociaux"
  | "sociaux"
  | "avance";

/**
 * Montants de la déclaration que l'avis ne donne pas toujours, demandés seulement pour comparer avec le
 * simulateur officiel. `null` tant qu'ils ne sont pas indiqués. Ils n'entrent pas dans le rééquilibrage.
 */
export type MontantsDeclares = {
  /** Année de naissance. */
  naissance: number | null;
  salaires: number | null;
  pensions: number | null;
  fraisReels: number | null;
  bnc: number | null;
  salairesExoneres: number | null;
  recettesExonerees: number | null;
};

export const RIEN_DECLARE: MontantsDeclares = {
  naissance: null,
  salaires: null,
  pensions: null,
  fraisReels: null,
  bnc: null,
  salairesExoneres: null,
  recettesExonerees: null,
};

export type Saisie = {
  mode: "documents" | "manuel" | null;
  avis: DocumentDepose | null;
  declaration: DocumentDepose | null;
  lues: ValeurLue[];
  /** Valeur lue pour chaque champ pré-rempli, avec sa source. */
  lus: Partial<Record<Champ, ValeurLue>>;
  personnes: PersonneRelevee[];
  /** Index, dans `personnes`, de la personne qui est le déclarant 1. */
  declarant1: Index | null;
  prenoms: Paire<string>;
  noms: Paire<string>;
  annee: number;
  /** Vrai quand le couple a choisi cette année lui-même : un avis d'une autre année est refusé. */
  anneeChoisie: boolean;
  /** Nombre de parts du foyer ; 0 tant que le document ne l'a pas donné. */
  parts: number;
  enfants: Cible | Paire<number>;
  /** Enfants que chacun aurait eus à charge ; null tant que ce n'est pas indiqué. */
  charges: Paire<EnfantsACharge> | null;
  /** Vrai quand le couple a dit que ses parts en plus viennent seulement d'enfants à charge. */
  enfantsSeuls: boolean;
  /** Demi-parts d'invalidité ou d'ancien combattant de chacun. */
  demiParts: Paire<number>;
  /** Impôt du foyer de l'avis ; null en saisie manuelle tant qu'il n'est pas renseigné. */
  impotFoyer: number | null;
  salaires: Paire<number>;
  bnc: Paire<number>;
  per: Paire<number>;
  /** Revenus exonérés retenus pour le taux effectif. */
  exoneres: Paire<number>;
  /** Versement libératoire payé, à titre indicatif : n'entre pas dans le rééquilibrage. */
  versementLiberatoire: Paire<number>;
  /** Vrai quand le couple a confirmé que ce déclarant n'a payé aucun versement libératoire. */
  sansVersementLiberatoire: Paire<boolean>;
  csg: number;
  csgParts: Paire<string>;
  don: number;
  donParts: Paire<string>;
  donDifficulte: number;
  donDifficulteParts: Paire<string>;
  /** Part de chacun versée à partir du 14 octobre 2025 ; null tant que ce n'est pas indiqué. */
  donDifficulteReleveParts: Paire<string> | null;
  outreMer: number;
  outreMerParts: Paire<string>;
  /** Revenus de capitaux mobiliers au taux forfaitaire, répartis ligne par ligne. */
  capitauxMobiliers: number;
  capitauxMobiliersPostes: PosteSocial[];
  /** Somme des versements que la déclaration détaille par organisme ; 0 si elle n'en détaille aucun. */
  versementsDeclares: number;
  choixSurcout: ChoixSurcout;
  /** Partage de l'économie quand sa moitié dépasse l'impôt hors couple de l'un des deux. */
  choixPartageBonus: ChoixPartageBonus;
  pas: number;
  pasParts: Paire<string>;
  acomptes: number;
  acomptesParts: Paire<string>;
  sociaux: number;
  /** Acomptes de prélèvements sociaux déjà payés (cases 8HX et 8IX). */
  acomptesSociaux: number;
  acomptesSociauxParts: Paire<string>;
  /**
   * Solde des prélèvements sociaux lu sur l'avis.
   * `null` quand la ligne est absente : le total reste alors compté dans le versement.
   */
  soldeSociaux: number | null;
  postes: PosteSocial[];
  /** Les lignes telles que les documents les ont données, pour pouvoir y revenir ; vides si rien n'a été préparé. */
  lignesOrigine: Record<CleOrigine, PosteSocial[]>;
  avance: number;
  compte: "commun" | Index | null;
  /** Compte qui a reçu l'avance sur réductions et crédits d'impôt ; null tant que ce n'est pas indiqué. */
  compteAvance: "commun" | Index | null;
  /** Prélèvement de 12,8 % déjà fait par la banque (case 2CK), en saisie manuelle ; null : égal à l'impôt. */
  creditBanque: number | null;
  /** À qui revient ce prélèvement, quand aucun revenu au taux forfaitaire ne le dit. */
  declarantCredit: Cible | null;
  /** Ce que chacun a déjà versé à l'autre pour l'impôt de l'année, hors de l'administration. */
  reequilibragesAnterieurs: Paire<number>;
  methode: RepartitionRetenue;
  declares: Paire<MontantsDeclares>;
};

export const ANNEES_GEREES = [2020, 2021, 2022, 2023, 2024, 2025] as const;

export const SAISIE_VIDE: Saisie = {
  mode: null,
  avis: null,
  declaration: null,
  lues: [],
  lus: {},
  personnes: [],
  declarant1: null,
  prenoms: ["", ""],
  noms: ["", ""],
  annee: ANNEES_GEREES[ANNEES_GEREES.length - 1],
  anneeChoisie: false,
  parts: 2,
  enfants: "moitie",
  charges: null,
  enfantsSeuls: false,
  demiParts: [0, 0],
  impotFoyer: null,
  salaires: [0, 0],
  bnc: [0, 0],
  per: [0, 0],
  exoneres: [0, 0],
  versementLiberatoire: [0, 0],
  sansVersementLiberatoire: [false, false],
  csg: 0,
  csgParts: ["", ""],
  don: 0,
  donParts: ["", ""],
  donDifficulte: 0,
  donDifficulteParts: ["", ""],
  donDifficulteReleveParts: null,
  outreMer: 0,
  outreMerParts: ["", ""],
  capitauxMobiliers: 0,
  capitauxMobiliersPostes: [],
  versementsDeclares: 0,
  choixSurcout: "methode",
  choixPartageBonus: "partAZero",
  pas: 0,
  pasParts: ["", ""],
  acomptes: 0,
  acomptesParts: ["", ""],
  sociaux: 0,
  acomptesSociaux: 0,
  acomptesSociauxParts: ["", ""],
  soldeSociaux: null,
  postes: [],
  lignesOrigine: { capitauxMobiliers: [], sociaux: [] },
  avance: 0,
  compte: null,
  compteAvance: null,
  creditBanque: null,
  declarantCredit: null,
  reequilibragesAnterieurs: [0, 0],
  methode: "prorataDeLImpotIndividuel",
  declares: [RIEN_DECLARE, RIEN_DECLARE],
};

/** Un champ vide vaut 0. Renvoie null si le texte n'est pas un nombre entier d'euros. */
export function lireEuros(texte: string): number | null {
  const propre = texte.trim().replace(/\s/g, "").replace(/€$/, "");
  if (propre === "") {
    return 0;
  }
  if (!/^\d+$/.test(propre)) {
    return null;
  }
  return Number(propre);
}

let compteurPostes = 0;
export function nouveauPoste(montant = ""): PosteSocial {
  compteurPostes += 1;
  // L'horodatage évite de reprendre l'identifiant d'une ligne gardée avant un rafraîchissement.
  return { id: `poste-${Date.now().toString(36)}-${compteurPostes}`, libelle: "", montant, pour: null };
}

function valeurDe(avis: AvisLu, libelle: string) {
  return avis.valeurs.find((valeur) => valeur.libelle === libelle);
}

/** Une ligne par versement que la déclaration détaille, sans déclarant : elle ne dit pas à qui il appartient. */
export function lignesDesVersements(versements: VersementLu[]): PosteSocial[] {
  return versements.map(({ caseFiscale, organisme, ...source }) => ({
    ...nouveauPoste(String(source.valeur)),
    libelle: organisme,
    caseFiscale,
    lu: { ...source, origine: "declaration" as const },
  }));
}

export function sommeDesLignes(lignes: PosteSocial[]): number {
  return lignes.reduce((total, ligne) => total + (lireEuros(ligne.montant) ?? 0), 0);
}

/** Les lignes ne sont reprises que si leur somme fait le total de l'avis, ou celui que le couple a corrigé. */
export function fontLeTotal(saisie: Saisie, montant: CleOrigine, lignes: PosteSocial[]): boolean {
  const somme = sommeDesLignes(lignes);
  return lignes.length > 0 && (somme === saisie[montant] || somme === saisie.lus[montant]?.valeur);
}

/** Les lignes de la déclaration sont gardées comme lignes d'origine, et affichées si le couple n'a rien complété. */
function capitauxDeclares(
  saisie: Saisie,
  versements: VersementLu[],
): Pick<Saisie, "lignesOrigine"> & Partial<Pick<Saisie, "capitauxMobiliersPostes">> {
  const lignes = lignesDesVersements(versements);
  const intactes = saisie.capitauxMobiliersPostes.every((poste) => poste.pour === null && poste.libelle.trim() === "");
  return {
    lignesOrigine: {
      ...saisie.lignesOrigine,
      capitauxMobiliers: fontLeTotal(saisie, "capitauxMobiliers", lignes) ? lignes : [],
    },
    ...(lignes.length > 0 && sommeDesLignes(lignes) === saisie.capitauxMobiliers && intactes
      ? { capitauxMobiliersPostes: lignes }
      : {}),
  };
}

/** Une ligne par revenu du tableau de l'avis. Le déclarant reste à indiquer : l'avis ne le donne pas. */
export function lignesDesRevenusSociaux(revenus: RevenuSocialLu[]): PosteSocial[] {
  return revenus.map(({ nature, prelevement, taux, ...source }) => ({
    ...nouveauPoste(String(prelevement)),
    libelle: nature,
    revenu: { source: { ...source, origine: "avis" as const }, taux, calcule: prelevement },
  }));
}

/**
 * Les cases 5HY et 5IY disent à quel déclarant appartiennent les revenus d'activité indépendante de l'avis.
 * Rien n'est attribué si leur somme ne fait pas la ligne de l'avis, ou si le couple a déjà complété cette ligne.
 */
export function attribuerActivite(postes: PosteSocial[], valeurs: readonly ZoneSource[]): PosteSocial[] {
  const sources = LIBELLES_REVENUS_SOCIAUX.map((libelle) => valeurs.find((valeur) => valeur.libelle === libelle));
  const bases = sources.map((source) => source?.valeur ?? 0);
  return postes.flatMap((poste) => {
    const { revenu } = poste;
    const intact = revenu && poste.pour === null && poste.montant === String(revenu.calcule);
    if (!intact || !estActiviteIndependante(poste) || bases[0] + bases[1] !== revenu.source.valeur) {
      return [poste];
    }
    const montants = partagerArrondi(revenu.calcule, bases);
    return ([0, 1] as const).flatMap((index) => {
      const source = sources[index];
      return source && source.valeur > 0
        ? [
            {
              ...nouveauPoste(String(montants[index])),
              libelle: poste.libelle,
              pour: index,
              caseFiscale: CASES_REVENUS_SOCIAUX[index],
              revenu: {
                source: { ...source, origine: "declaration" as const },
                taux: revenu.taux,
                calcule: montants[index],
              },
            },
          ]
        : [];
    });
  });
}

/** `anneeRefusee` : l'année du document, quand c'est elle qui l'a fait refuser. */
export type Refus = { erreur: string; anneeRefusee?: number };
export type Depot = { saisie: Saisie } | Refus;

/**
 * Pré-remplit la saisie à partir de l'avis de situation déclarative ou de l'avis d'impôt.
 * Rien n'est attribué à un déclarant quand le document ne le dit pas.
 */
export function deposerAvis(saisie: Saisie, avis: AvisLu, nom: string): Depot {
  if (saisie.avis) {
    return { erreur: phraseAvisDejaDepose() };
  }
  if (avis.modele === "declaration-en-ligne") {
    return {
      erreur:
        "Ce fichier est la déclaration des revenus. Commencez par l'avis de situation déclarative ou l'avis d'impôt : c'est lui qui indique l'impôt du foyer et les revenus nets. La déclaration pourra être ajoutée juste après.",
    };
  }
  const net = (index: 1 | 2) => valeurDe(avis, `Salaires, pensions, rentes nets, conjoint ${index}`);
  if (avis.modele === "inconnu" && !net(1) && !net(2)) {
    return {
      erreur:
        "Ce fichier ne ressemble ni à un avis de situation déclarative, ni à un avis d'impôt. Vérifiez que vous avez choisi le bon document, au format PDF tel que le donne impots.gouv.fr.",
    };
  }
  const lus: Saisie["lus"] = {};
  const lire = (champ: Champ, libelle: string): number | undefined => {
    const source = valeurDe(avis, libelle);
    if (source) {
      lus[champ] = { ...source, origine: "avis" };
    }
    return source?.valeur;
  };
  const annee = lire("annee", "Année fiscale");
  if (annee === undefined) {
    return { erreur: phraseAnneeAvisAbsente() };
  }
  if (saisie.anneeChoisie && annee !== saisie.annee) {
    return { erreur: phraseAnneeAvisRefusee(saisie.annee, annee), anneeRefusee: annee };
  }
  const parts = lire("parts", "Nombre de parts");
  const impotFoyer = lire("impotFoyer", "Impôt du foyer");
  const salaires: Paire<number> = [
    lire("salaires.0", "Salaires, pensions, rentes nets, conjoint 1") ?? 0,
    lire("salaires.1", "Salaires, pensions, rentes nets, conjoint 2") ?? 0,
  ];
  const bnc: Paire<number> = [
    lire("bnc.0", "BNC nets, conjoint 1") ?? 0,
    lire("bnc.1", "BNC nets, conjoint 2") ?? 0,
  ];
  const per: Paire<number> = [
    lire("per.0", "Épargne retraite, conjoint 1") ?? 0,
    lire("per.1", "Épargne retraite, conjoint 2") ?? 0,
  ];
  const exoneres: Paire<number> = [
    lire("exoneres.0", "Revenus exonérés nets, conjoint 1") ?? 0,
    lire("exoneres.1", "Revenus exonérés nets, conjoint 2") ?? 0,
  ];
  const montants = montantsLus(lire, nouveauPoste);
  const sociaux = lignesDesRevenusSociaux(avis.revenusSociaux ?? []);
  const avance = lire("avance", "Avance sur réductions et crédits") ?? 0;
  const declarant1 = avis.personnes.findIndex((personne) => personne.declarant === 1);
  const premier: Index | null = declarant1 === 0 ? 0 : declarant1 === 1 ? 1 : null;
  const ordre = premier === 1 ? [avis.personnes[1], avis.personnes[0]] : avis.personnes;
  const avecPrenoms = avis.personnes.length === 2 && premier !== null;
  return {
    saisie: {
      ...saisie,
      mode: "documents",
      avis: { nom, modele: avis.modele, informations: avis.valeurs.length, avancement: { avant: 0, apres: 0 } },
      declaration: null,
      lues: avis.valeurs.map((valeur) => ({ ...valeur, origine: "avis" as const })),
      lus,
      personnes: avis.personnes,
      declarant1: premier,
      prenoms: avecPrenoms
        ? [prenomConnu(ordre[0], saisie.prenoms), prenomConnu(ordre[1], saisie.prenoms)]
        : ["", ""],
      noms: avecPrenoms ? [nomDeFamille(ordre[0]), nomDeFamille(ordre[1])] : ["", ""],
      annee,
      parts: parts ?? 0,
      enfants: "moitie",
      charges: null,
      enfantsSeuls: false,
      demiParts: [0, 0],
      impotFoyer: impotFoyer ?? null,
      salaires,
      bnc,
      per,
      exoneres,
      versementLiberatoire: [0, 0],
      sansVersementLiberatoire: [false, false],
      ...montants,
      ...(sociaux.length > 0 ? { postes: sociaux } : {}),
      lignesOrigine: { capitauxMobiliers: [], sociaux },
      soldeSociaux: valeurDe(avis, "Solde des prélèvements sociaux")?.valeur ?? null,
      donDifficulteReleveParts: null,
      choixSurcout: "methode",
      choixPartageBonus: "partAZero",
      avance,
      compte: null,
      compteAvance: null,
      creditBanque: null,
      declarantCredit: null,
      reequilibragesAnterieurs: [0, 0],
      declares: [RIEN_DECLARE, RIEN_DECLARE],
    },
  };
}

/** Ajoute la déclaration des revenus : elle donne le prélèvement à la source et les acomptes de chacun. */
export function deposerDeclaration(saisie: Saisie, declaration: AvisLu, nom: string): Depot {
  if (saisie.declaration) {
    return { erreur: phraseDeclarationDejaDeposee() };
  }
  if (declaration.modele !== "declaration-en-ligne") {
    return {
      erreur:
        "Ce fichier n'est pas la déclaration des revenus. Sur impots.gouv.fr, elle s'appelle « Déclaration en ligne des revenus » et reprend les cases que vous avez remplies (1AJ, 8HV…).",
    };
  }
  const annee = valeurDe(declaration, "Année fiscale")?.valeur;
  if (annee === undefined) {
    return { erreur: phraseAnneeDeclarationAbsente() };
  }
  if (!saisie.lus.annee) {
    return { erreur: phraseAnneeAvisInconnue() };
  }
  if (annee !== saisie.lus.annee.valeur) {
    return {
      erreur: `Cette déclaration porte sur les revenus ${annee}, et votre avis sur les revenus ${saisie.lus.annee.valeur}. Choisissez la déclaration de la même année.`,
    };
  }
  const nouvelles = declaration.valeurs.map((valeur) => ({ ...valeur, origine: "declaration" as const }));
  // Le détail n'est repris que s'il fait le total de l'avis ; sinon l'étape dit l'écart.
  const repris = MONTANTS.map((montant): Partial<Saisie> => {
    if (montant.forme !== "parts" || !montant.detailDeclaration) {
      return {};
    }
    const [un, deux] = montant.detailDeclaration.map((libelle) => valeurDe(declaration, libelle)?.valeur ?? 0);
    const total = saisie[montant.cleTotal];
    const connu = un + deux > 0 && (total === 0 || un + deux === total);
    return connu ? poserParts(montant, un + deux, [String(un), String(deux)]) : {};
  });
  const capitaux = capitauxDeclares(saisie, declaration.versements ?? []);
  return {
    saisie: {
      ...saisie,
      declaration: {
        nom,
        modele: declaration.modele,
        informations: declaration.valeurs.length,
        avancement: { avant: 0, apres: 0 },
      },
      lues: [...saisie.lues.filter((valeur) => valeur.origine === "avis"), ...nouvelles],
      prenoms: ([0, 1] as const).map(
        (index) =>
          saisie.prenoms[index] ||
          (declaration.personnes.find((personne) => personne.prenomCertain && personne.declarant === index + 1)
            ?.prenom ??
            ""),
      ) as Paire<string>,
      ...Object.assign({}, ...repris),
      ...capitaux,
      postes: attribuerActivite(saisie.postes, declaration.valeurs),
      lignesOrigine: {
        ...capitaux.lignesOrigine,
        sociaux: attribuerActivite(saisie.lignesOrigine.sociaux, declaration.valeurs),
      },
      versementsDeclares: (declaration.versements ?? []).reduce((total, versement) => total + versement.valeur, 0),
    },
  };
}

/**
 * Le prénom, seulement s'il est certain. « Nom Prénom » tient en deux mots. Au-delà, rien ne distingue un nom
 * composé d'un second prénom : le champ reste vide, pour qu'un nom de famille ne passe jamais pour un prénom.
 */
export function prenomPropose(personne: PersonneRelevee): string {
  if (personne.prenomCertain) {
    return personne.prenom;
  }
  return !personne.prenomDouteux && personne.nomComplet.split(/\s+/).length === 2 ? personne.prenom : "";
}

/** Le prénom du document ou, s'il n'est pas certain, celui que le couple a déjà indiqué et que le nom contient. */
export function prenomConnu(personne: PersonneRelevee, indiques: Paire<string>): string {
  const mots = personne.nomComplet.toLocaleLowerCase("fr").split(/\s+/).slice(1);
  const presents = indiques.filter((prenom) => mots.includes(prenom.trim().toLocaleLowerCase("fr")));
  return prenomPropose(personne) || (presents.length === 1 ? presents[0] : "");
}

/** Mots parmi lesquels choisir le prénom quand il n'est pas certain ; vide sinon. */
export function prenomsPossibles(personne: PersonneRelevee): string[] {
  return prenomPropose(personne) === "" ? personne.nomComplet.split(/\s+/).slice(1) : [];
}

/** Le nom tel que l'avis l'imprime, sans le mot de rang `rang` choisi comme prénom ni ceux qui le suivent. */
export function nomDeFamilleAvant(personne: PersonneRelevee | undefined, rang: number): string {
  return personne?.nomComplet.split(/\s+/).slice(0, rang + 1).join(" ") ?? "";
}

export function nomDeFamille(personne: PersonneRelevee | undefined): string {
  return personne?.nomComplet.split(/\s+/)[0] ?? "";
}

export function valeurLue(saisie: Saisie, libelle: string): ValeurLue | undefined {
  return saisie.lues.find((valeur) => valeur.libelle === libelle);
}
