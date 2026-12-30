import { getDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";

function ouvrir(donnees: Uint8Array) {
  if (typeof window !== "undefined") {
    GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }
  return getDocument({
    data: donnees.slice(),
    ...(typeof window === "undefined" ? { disableWorker: true } : {}),
  } as never).promise;
}

type Pdf = Awaited<ReturnType<typeof ouvrir>>;

/**
 * Un document ouvert et ses pages déjà dessinées, gardés le temps que ses octets servent. Sans cela, chaque
 * image rouvrait le document et redessinait la page entière : une vingtaine d'images prenait plus de 25 secondes.
 */
const ouverts = new WeakMap<Uint8Array, { pdf: Promise<Pdf>; pages: Map<number, Promise<HTMLCanvasElement | null>> }>();

function documentOuvert(donnees: Uint8Array) {
  const connu = ouverts.get(donnees);
  if (connu) {
    return connu;
  }
  const nouveau = { pdf: ouvrir(donnees), pages: new Map<number, Promise<HTMLCanvasElement | null>>() };
  ouverts.set(donnees, nouveau);
  return nouveau;
}

export type ZoneSource = {
  libelle: string;
  valeur: number;
  page: number;
  bloc: string;
  zone: { x: number; y: number; width: number; height: number } | null;
};

export type ModeleDocument =
  | "avis-impot"
  | "declaration-en-ligne"
  | "avis-situation-declarative"
  | "inconnu";

export type PersonneRelevee = {
  nomComplet: string;
  prenom: string;
  page: number;
  declarant: 1 | 2 | null;
  /** Vrai si le document imprime le nom et les prénoms sur deux lignes : le prénom est alors certain. */
  prenomCertain?: boolean;
  /** Lu sur la seule ligne « Nom de naissance » : le second mot peut être la fin d'un nom composé. */
  prenomDouteux?: boolean;
};

/** Un revenu de capitaux mobiliers versé par un organisme, tel que la déclaration le détaille. */
export type VersementLu = ZoneSource & { caseFiscale: string; organisme: string };

/**
 * Une ligne du tableau « Détail des revenus » des prélèvements sociaux de l'avis. `valeur` est le revenu imprimé,
 * `prelevement` ce qu'il produit : l'avis ne l'imprime que pour le total.
 */
export type RevenuSocialLu = ZoneSource & { nature: string; prelevement: number; taux: number | null };

export type AvisLu = {
  valeurs: ZoneSource[];
  /** Les revenus soumis aux prélèvements sociaux, seulement si leur calcul redonne le total de l'avis. */
  revenusSociaux?: RevenuSocialLu[];
  /** Le détail par organisme de la déclaration. Elle ne dit pas à quel déclarant appartient chaque ligne. */
  versements?: VersementLu[];
  personnes: PersonneRelevee[];
  modele: ModeleDocument;
};

type Fragment = {
  texte: string;
  x: number;
  y: number;
  width: number;
  height: number;
  page: number;
};

type Ligne = {
  y: number;
  page: number;
  fragments: Fragment[];
};

type Colonne = "declarant1" | "declarant2" | "total";

type Colonnes = Record<Colonne, number>;

function zone(libelle: string, valeur: number, ligne: Ligne): ZoneSource {
  return {
    libelle,
    valeur,
    page: ligne.page,
    bloc: libelle,
    zone: null,
  };
}

function libelleDe(ligne: Ligne): string {
  return ligne.fragments
    .filter((fragment) => fragment.x < 300 && !/^\d+$/.test(fragment.texte.trim()))
    .sort((a, b) => a.x - b.x)
    .map((fragment) => fragment.texte.trim())
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function lireMontant(texte: string): number | null {
  const propre = texte.replace(/€/g, "").replace(/\s/g, "").replace(/^[−–]/, "-").replace(",", ".");
  if (!/^-?\d+(?:\.\d+)?$/.test(propre)) {
    return null;
  }
  return Math.round(Number(propre));
}

/** Un nombre de parts garde ses décimales : 2,25, 2,5 ou 2,75. */
function lireParts(texte: string): number | null {
  const propre = texte.replace(/\s/g, "").replace(",", ".");
  return /^\d+(?:\.\d+)?$/.test(propre) ? Number(propre) : null;
}

function montantsDe(ligne: Ligne) {
  return ligne.fragments.flatMap((fragment) => {
    if (fragment.x < 240) {
      return [];
    }
    const valeur = lireMontant(fragment.texte);
    if (valeur === null) {
      return [];
    }
    return [{ x: fragment.x, valeur, fragment }];
  }).sort((a, b) => a.x - b.x);
}

/** Le signe est parfois un texte à part, placé entre le montant précédent et celui-ci. */
function montantSigne(ligne: Ligne, montants: ReturnType<typeof montantsDe>, montant: (typeof montants)[number]): number {
  const precedent = montants.filter((autre) => autre.x < montant.x).at(-1);
  const negatif = ligne.fragments.some(
    (fragment) =>
      /^[-−–]$/.test(fragment.texte.trim()) && fragment.x < montant.x && (!precedent || fragment.x > precedent.x),
  );
  return negatif ? -Math.abs(montant.valeur) : montant.valeur;
}

function colonnesDe(ligne: Ligne): Colonnes | null {
  const declarant1 = ligne.fragments.find((fragment) => fragment.texte.includes("Déclar. 1"));
  const declarant2 = ligne.fragments.find((fragment) => fragment.texte.includes("Déclar. 2"));
  const total = ligne.fragments.find((fragment) => fragment.texte === "Total");
  if (!declarant1 || !declarant2 || !total) {
    return null;
  }
  return { declarant1: declarant1.x, declarant2: declarant2.x, total: total.x };
}

type EnteteMontants = {
  declare?: number;
  retenu?: number;
  reduction?: number;
};

const MOTS_ECARTES = new Set([
  "RUE",
  "ALL",
  "ALLEE",
  "AVENUE",
  "BOULEVARD",
  "CHEMIN",
  "IMPASSE",
  "PLACE",
  "ROUTE",
  "CLOS",
  "LOT",
  "BD",
  "AV",
  "CHEZ",
  "RESIDENCE",
  "DES",
  "LES",
  "AUX",
  "PAR",
  "POUR",
  "SUR",
  "DANS",
  "AVEC",
  "SANS",
  "VOS",
  "VOTRE",
  "TIERS",
  "IMPOT",
  "AVIS",
]);

const TITRES_CIVILS = new Set(["MME", "MR", "MLE", "MLLE", "OU", "M"]);

function motsDeNom(texte: string): string[] | null {
  const mots = texte
    .trim()
    .split(/\s+/)
    .filter((mot) => !TITRES_CIVILS.has(mot));
  if (!mots.every((mot) => /^[A-ZÀ-ÖØ-Ý][A-ZÀ-ÖØ-Ý'’-]*$/.test(mot))) {
    return null;
  }
  return mots;
}

function capitaliserMot(mot: string): string {
  return mot
    .split("-")
    .map((partie) => (partie ? partie.charAt(0) + partie.slice(1).toLowerCase() : partie))
    .join("-");
}

function personneDe(ligne: Ligne): PersonneRelevee | null {
  if (ligne.page !== 1) {
    return null;
  }
  const fragment = ligne.fragments.reduce<Fragment | null>(
    (droite, courante) => (!droite || courante.x > droite.x ? courante : droite),
    null,
  );
  if (!fragment || fragment.x < 280 || fragment.x > 450) {
    return null;
  }
  const texte = fragment.texte.trim();
  if (/\d/.test(texte) || texte.length > 60) {
    return null;
  }
  const mots = motsDeNom(texte);
  if (!mots || mots.length < 2 || mots.length > 6) {
    return null;
  }
  if (!mots.every((mot) => /^[A-ZÀ-ÖØ-Ý][A-ZÀ-ÖØ-Ý'’-]*$/.test(mot))) {
    return null;
  }
  if (mots.some((mot) => MOTS_ECARTES.has(mot)) || mots[0] === "SIP" || mots[0] === "SAID") {
    return null;
  }
  return {
    nomComplet: mots.map(capitaliserMot).join(" "),
    prenom: capitaliserMot(mots[1]),
    page: ligne.page,
    declarant: null,
  };
}

export function modeleDe(texte: string): ModeleDocument {
  if (/DÉCLARATION DES REVENUS \d{4}/.test(texte)) {
    return "declaration-en-ligne";
  }
  if (/AVIS DE SITUATION DÉCLARATIVE/.test(texte)) {
    return "avis-situation-declarative";
  }
  if (/AVIS_IR_RG/.test(texte) || /Impôt sur les revenus de \d{4}/.test(texte)) {
    return "avis-impot";
  }
  return "inconnu";
}

function libelleNet(libelle: string): string {
  return libelle.replace(/\.{2,}/g, " ").replace(/\s+/g, " ").trim();
}

function identiteNomComplet(
  declarant: 1 | 2,
  majuscules: string,
  page: number,
): PersonneRelevee | null {
  const mots = majuscules
    .trim()
    .split(/\s+/)
    .filter((mot) => mot !== "OU" && /^[A-ZÀ-ÖØ-Ý][A-ZÀ-ÖØ-Ý'’-]*$/.test(mot));
  if (mots.length < 2) {
    return null;
  }
  return {
    nomComplet: mots.map(capitaliserMot).join(" "),
    prenom: capitaliserMot(mots[1]),
    page,
    declarant,
    prenomDouteux: true,
  };
}

function ajouterValeur(
  valeurs: ZoneSource[],
  libelle: string,
  valeur: number,
  ligne: Ligne,
  bloc: string,
) {
  const deja = valeurs.find((connue) => connue.libelle === libelle);
  if (deja) {
    deja.valeur += valeur;
    // Une somme de plusieurs lignes n'a pas d'image : une seule ligne ne montrerait pas ce montant.
    deja.zone = null;
    return;
  }
  valeurs.push({ libelle, valeur, page: ligne.page, bloc, zone: zoneDeLigne(ligne) });
}

/** La fin de la ligne, où se trouve le montant. Le cadre de l'image part toujours du bord gauche de la page. */
function zoneDeLigne(ligne: Ligne): ZoneSource["zone"] {
  const imprimes = ligne.fragments.filter((fragment) => fragment.texte.trim() !== "");
  const dernier = imprimes.reduce<Fragment | null>(
    (droite, fragment) => (!droite || fragment.x + fragment.width > droite.x + droite.width ? fragment : droite),
    null,
  );
  return dernier && { x: dernier.x, y: dernier.y, width: dernier.width, height: dernier.height };
}

function fusionnerPersonne(personnes: PersonneRelevee[], personne: PersonneRelevee) {
  const nom = personne.nomComplet.split(" ")[0]?.toLowerCase();
  const connue = personnes.find((connue) => connue.nomComplet.split(" ")[0]?.toLowerCase() === nom);
  if (!connue) {
    personnes.push(personne);
    return;
  }
  if (personne.nomComplet.length > connue.nomComplet.length) {
    connue.nomComplet = personne.nomComplet;
  }
  if (personne.declarant) {
    connue.declarant = personne.declarant;
  }
  if (connue.prenom.toLowerCase() === nom) {
    connue.prenom = personne.prenom;
  }
}

function nomAssemble(ligne: Ligne): PersonneRelevee | null {
  if (ligne.page !== 1) {
    return null;
  }
  const mots = ligne.fragments
    .filter((fragment) => fragment.x >= 280 && fragment.x <= 450)
    .sort((a, b) => a.x - b.x)
    .flatMap((fragment) => fragment.texte.trim().split(/\s+/));
  const propres = motsDeNom(mots.join(" "));
  if (!propres || propres.length < 2 || propres.length > 6) {
    return null;
  }
  if (propres.some((mot) => MOTS_ECARTES.has(mot)) || propres[0] === "SIP" || propres[0] === "SAID") {
    return null;
  }
  return {
    nomComplet: propres.map(capitaliserMot).join(" "),
    prenom: capitaliserMot(propres[1]),
    page: ligne.page,
    declarant: null,
  };
}

const LIBELLE_DE_CASE: Record<string, string> = {
  "1AJ": "Salaires bruts, conjoint 1",
  "1AG": "Salaires bruts, conjoint 1",
  "1BJ": "Salaires bruts, conjoint 2",
  "1BG": "Salaires bruts, conjoint 2",
  "1AP": "Autres revenus imposables, conjoint 1",
  "1BP": "Autres revenus imposables, conjoint 2",
  "5HQ": "BNC déclarés, conjoint 1",
  "5IQ": "BNC déclarés, conjoint 2",
  "5HY": "Revenus soumis aux prélèvements sociaux, conjoint 1",
  "5IY": "Revenus soumis aux prélèvements sociaux, conjoint 2",
  "6NS": "Épargne retraite, conjoint 1",
  "6NT": "Épargne retraite, conjoint 2",
  "6DE": "CSG déductible",
  "7UF": "Don déclaré",
  "7UD": "Don aux personnes en difficulté",
  "7UQ": "Don aux personnes en difficulté, plafond relevé",
  "8HV": "Retenue à la source, conjoint 1",
  "8IV": "Retenue à la source, conjoint 2",
  "8HW": "Acomptes d'impôt sur le revenu, conjoint 1",
  "8IW": "Acomptes d'impôt sur le revenu, conjoint 2",
  "8HX": "Acomptes de prélèvements sociaux, conjoint 1",
  "8IX": "Acomptes de prélèvements sociaux, conjoint 2",
  "2BH": "RCM déjà soumis aux prélèvements sociaux",
  "2CK": "Crédit prélèvement forfaitaire",
  HKS: "Réduction outre-mer",
};

/** Préfixe des lignes reconnues que le moteur ne calcule pas. Le contrôle les nomme. */
export const NON_CALCULE = "Non calculé : ";

/** Revenus, charges et réductions de la déclaration que le moteur ne calcule pas. */
const CASES_CALCULEES = new Set(["7UF", "7UD", "7UQ"]);
function caseNonCalculee(code: string): boolean {
  return /^(?:[347][A-Z]{2}|6(?:GI|GJ|GK|GL|GP|GU|EL|EM|EU|EV|DD|DG|FL))$/.test(code) && !CASES_CALCULEES.has(code);
}

const LIGNES_NON_CALCULEES: [RegExp, string][] = [
  [/^Revenus? foncier/i, "Revenus fonciers"],
  [/^Pensions? alimentaires?/i, "Pensions alimentaires versées"],
  [/^Prestations? compensatoires?/i, "Prestation compensatoire"],
  [/emploi.*(?:salarié|domicile)|services? à la personne/i, "Emploi à domicile"],
  [/garde.*enfants?/i, "Frais de garde des enfants"],
  [/^Contribution (?:exceptionnelle|différentielle).*hauts revenus/i, "Contribution sur les hauts revenus"],
  [/^Plus-values?/i, "Plus-values"],
  [/cotisations? syndicales?/i, "Cotisations syndicales"],
  [/scolarité|enfants? poursuivant/i, "Frais de scolarité"],
];

/**
 * Cases dont les lignes par organisme sont des revenus au taux forfaitaire. Les cases 2BH et 2CK reprennent les
 * mêmes versements : les compter ajouterait deux fois le même revenu.
 */
const CASES_VERSEMENTS = new Set(["2DC", "2TR", "2ZZ"]);

function enteteMontants(ligne: Ligne): EnteteMontants | null {
  const trouve = (motif: RegExp) =>
    ligne.fragments.find((fragment) => fragment.x > 250 && motif.test(fragment.texte.trim()));
  const declare = trouve(/^déclarés?$/i);
  const retenu = trouve(/^retenu$/i);
  const reduction = trouve(/^réduction$/i);
  if (!declare && !retenu && !reduction) {
    return null;
  }
  return { declare: declare?.x, retenu: retenu?.x, reduction: reduction?.x };
}

function attribuerMontants<T extends { x: number }>(
  montants: T[],
  entete: EnteteMontants | null,
): Partial<Record<"declare" | "retenu" | "reduction", T>> {
  const slots: Partial<Record<"declare" | "retenu" | "reduction", T>> = {};
  if (!entete) {
    return slots;
  }
  const tetes = (
    [
      ["declare", entete.declare],
      ["retenu", entete.retenu],
      ["reduction", entete.reduction],
    ] as const
  ).filter((entree): entree is [(typeof entree)[0], number] => entree[1] !== undefined);
  if (tetes.length === 0) {
    return slots;
  }
  const meilleur = new Map<string, { dist: number; montant: T }>();
  for (const montant of montants) {
    let choix = tetes[0];
    let dist = Math.abs(montant.x - choix[1]);
    for (const tete of tetes.slice(1)) {
      const ecart = Math.abs(montant.x - tete[1]);
      if (ecart < dist) {
        choix = tete;
        dist = ecart;
      }
    }
    const deja = meilleur.get(choix[0]);
    if (!deja || dist < deja.dist) {
      meilleur.set(choix[0], { dist, montant });
    }
  }
  for (const [cle, valeur] of meilleur) {
    slots[cle as "declare" | "retenu" | "reduction"] = valeur.montant;
  }
  return slots;
}

function colonneDe(x: number, colonnes: Colonnes): Colonne {
  const choix: [Colonne, number][] = [
    ["declarant1", colonnes.declarant1],
    ["declarant2", colonnes.declarant2],
    ["total", colonnes.total],
  ];
  return choix.reduce((meilleure, courante) =>
    Math.abs(x - courante[1]) < Math.abs(x - meilleure[1]) ? courante : meilleure,
  )[0];
}

/** Partage un montant entier en proportion de `poids`. L'euro d'arrondi va au plus gros poids. */
export function partagerArrondi(total: number, poids: readonly number[]): number[] {
  const somme = poids.reduce((cumul, un) => cumul + un, 0);
  if (somme <= 0) {
    return poids.map(() => 0);
  }
  const parts = poids.map((un) => Math.round((total * un) / somme));
  const ecart = total - parts.reduce((cumul, part) => cumul + part, 0);
  parts[poids.indexOf(Math.max(...poids))] += ecart;
  return parts;
}

type TableSociale = { lignes: Ligne[]; base?: Ligne; taux?: Ligne; montant?: Ligne };

/** Au-delà de cet écart entre deux bords droits, un montant n'est pas dans la colonne du taux. */
const ECART_COLONNE = 12;

/**
 * Les revenus du tableau, chacun avec ses prélèvements sociaux. Les taux sont ceux que l'avis imprime, colonne par
 * colonne : la CSG peut en avoir deux la même année. Le tableau n'est repris que si tous ses contrôles tombent juste.
 */
function revenusSociauxDe(table: TableSociale | null, total: number | undefined): RevenuSocialLu[] {
  if (!table?.base || !table.taux || !table.montant || !total) {
    return [];
  }
  const droite = (fragment: Fragment) => fragment.x + fragment.width;
  const colonnes = table.taux.fragments
    .flatMap((fragment) => {
      const taux = fragment.texte.trim().match(/^(\d+(?:,\d+)?)\s*%$/);
      return taux ? [{ droite: droite(fragment), taux: Number(taux[1].replace(",", ".")) }] : [];
    })
    .sort((a, b) => a.droite - b.droite);
  const parColonne = (ligne: Ligne): number[] | null => {
    const valeurs = colonnes.map(() => 0);
    for (const { valeur, fragment } of montantsDe(ligne)) {
      const rang = colonnes.findIndex((colonne) => Math.abs(colonne.droite - droite(fragment)) <= ECART_COLONNE);
      if (rang < 0) {
        return null;
      }
      valeurs[rang] += valeur;
    }
    return valeurs;
  };
  const base = parColonne(table.base);
  const montant = parColonne(table.montant);
  if (colonnes.length < 2 || !base || !montant || montant.reduce((somme, un) => somme + un, 0) !== total) {
    return [];
  }
  const revenus: { ligne: Ligne; nature: string; bases: number[] }[] = [];
  for (const ligne of table.lignes) {
    const bases = parColonne(ligne);
    const nature = libelleNet(libelleDe(ligne));
    // Le prélèvement de solidarité, dernière colonne, porte sur le même revenu que la CSG et la CRDS.
    const memeRevenu = bases !== null && bases.slice(0, -1).reduce((somme, un) => somme + un, 0) === bases.at(-1);
    if (!bases || !memeRevenu || nature === "" || bases.some((un) => un < 0)) {
      return [];
    }
    if (bases.some((un) => un > 0)) {
      revenus.push({ ligne, nature, bases });
    }
  }
  const juste = colonnes.every(
    ({ taux }, rang) =>
      revenus.reduce((somme, revenu) => somme + revenu.bases[rang], 0) === base[rang] &&
      Math.abs((base[rang] * taux) / 100 - montant[rang]) <= 1,
  );
  if (!juste) {
    return [];
  }
  const prelevements = partagerArrondi(
    total,
    revenus.map(({ bases }) => bases.reduce((somme, un, rang) => somme + un * colonnes[rang].taux, 0)),
  );
  return revenus.map(({ ligne, nature, bases }, index) => {
    const utiles = colonnes.filter((_, rang) => bases[rang] > 0);
    return {
      libelle: `Revenu soumis aux prélèvements sociaux ${index + 1}`,
      valeur: bases[bases.length - 1],
      page: ligne.page,
      bloc: nature,
      zone: zoneDeLigne(ligne),
      nature,
      prelevement: prelevements[index],
      // Deux taux de CSG sur la même ligne : aucun taux unique ne la décrit.
      taux: utiles.length === 2 ? Math.round((utiles[0].taux + utiles[1].taux) * 100) / 100 : null,
    };
  });
}

export async function lireAvis(donnees: Uint8Array): Promise<AvisLu> {
  const document = await ouvrir(donnees);
  const fragments: Fragment[] = [];
  for (let numero = 1; numero <= document.numPages; numero += 1) {
    const page = await document.getPage(numero);
    const contenu = await page.getTextContent();
    for (const item of contenu.items) {
      if (!("str" in item) || item.str.trim() === "") {
        continue;
      }
      const [, , , scaleY, x, y] = item.transform;
      fragments.push({
        texte: item.str,
        x,
        y,
        width: item.width,
        height: Math.abs(scaleY) || 10,
        page: numero,
      });
    }
  }
  fragments.sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
  const lignes: Ligne[] = [];
  for (const fragment of fragments) {
    const derniere = lignes.at(-1);
    if (!derniere || derniere.page !== fragment.page || Math.abs(derniere.y - fragment.y) > 2) {
      lignes.push({ y: fragment.y, page: fragment.page, fragments: [fragment] });
    } else {
      derniere.fragments.push(fragment);
    }
  }

  const valeurs: ZoneSource[] = [];
  const versements: VersementLu[] = [];
  let rubriqueOrganismes: string | null = null;
  let tableSociale: TableSociale | null = null;
  const personnes: PersonneRelevee[] = [];
  const modele = modeleDe(fragments.map((fragment) => fragment.texte).join("\n"));
  let colonnes: Colonnes | null = null;
  let colonnesMontant: EnteteMontants | null = null;
  let rubriqueSolde: "impot" | "sociaux" | null = null;
  let colonnesIdentite: { x1: number; x2: number } | null = null;
  let nomsDeclaration: [string, string] | null = null;
  let etapeIdentite: 0 | 1 | 2 = 0;
  let exoneresDe: 1 | 2 | null = null;
  for (const ligne of lignes) {
    const personne = personneDe(ligne) ?? nomAssemble(ligne);
    if (personne) {
      fusionnerPersonne(personnes, personne);
    }
    const enteteLigne = enteteMontants(ligne);
    if (enteteLigne) {
      colonnesMontant = enteteLigne;
    }
    const brut = ligne.fragments
      .slice()
      .sort((a, b) => a.x - b.x)
      .map((fragment) => fragment.texte)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    const titreAnnee =
      brut.match(/^LES REVENUS DE (\d{4})$/i) ??
      brut.match(/^IMP[OÔ]T SUR LES REVENUS DE L['’]ANN[EÉ]E (\d{4})$/i) ??
      brut.match(/^Impôt sur les revenus de (\d{4})$/i) ??
      brut.match(/^Impôt et prélèvements sociaux sur les revenus de (\d{4})$/i) ??
      brut.match(/^D[ÉE]CLARATION DES REVENUS (\d{4})$/i);
    if (titreAnnee && !valeurs.some((valeur) => valeur.libelle === "Année fiscale")) {
      valeurs.push({
        ...zone("Année fiscale", Number(titreAnnee[1]), ligne),
        bloc: brut,
      });
    }
    const naissance = brut.match(/Déclarant ([12]) - Nom de naissance : ([A-ZÀ-ÖØ-Ý'’ -]+)/);
    if (naissance) {
      const declarant = Number(naissance[1]) as 1 | 2;
      const identite = identiteNomComplet(declarant, naissance[2], ligne.page);
      if (identite) {
        fusionnerPersonne(personnes, identite);
      } else {
        const nom = naissance[2].trim().split(/\s+/)[0];
        const connue = personnes.find((personne) =>
          personne.nomComplet.toUpperCase().startsWith(nom),
        );
        if (connue) {
          connue.declarant = declarant;
        }
      }
    }
    const declarant1 = ligne.fragments.find((fragment) => /D[ÉE]CLARANT\s*1/.test(fragment.texte));
    const declarant2 = ligne.fragments.find((fragment) => /D[ÉE]CLARANT\s*2/.test(fragment.texte));
    if (declarant1 && declarant2) {
      colonnesIdentite = { x1: declarant1.x, x2: declarant2.x };
      etapeIdentite = 1;
      nomsDeclaration = null;
    } else if (colonnesIdentite && etapeIdentite > 0) {
      const candidats = ligne.fragments.filter((fragment) => {
        const texte = fragment.texte.trim();
        return (
          fragment.x > 50 &&
          /^[A-ZÀ-ÖØ-Ý][A-ZÀ-ÖØ-Ý'’ ]+$/.test(texte) &&
          !/D[ÉE]CLARANT/.test(texte)
        );
      });
      if (candidats.length >= 2) {
        const proche = (x: number) =>
          candidats.reduce((meilleur, courant) =>
            Math.abs(courant.x - x) < Math.abs(meilleur.x - x) ? courant : meilleur,
          );
        const paire: [string, string] = [
          proche(colonnesIdentite.x1).texte.trim(),
          proche(colonnesIdentite.x2).texte.trim(),
        ];
        if (etapeIdentite === 1) {
          nomsDeclaration = paire;
          etapeIdentite = 2;
        } else if (nomsDeclaration) {
          const [nom1, nom2] = nomsDeclaration;
          const [prenoms1, prenoms2] = paire;
          for (const [declarant, nom, prenoms] of [
            [1, nom1, prenoms1],
            [2, nom2, prenoms2],
          ] as const) {
            const motsNom = nom.split(/\s+/);
            const motsPrenom = prenoms.split(/\s+/);
            personnes.push({
              nomComplet: [...motsNom, ...motsPrenom].map(capitaliserMot).join(" "),
              prenom: capitaliserMot(motsPrenom[0]),
              page: ligne.page,
              declarant,
              prenomCertain: true,
            });
          }
          etapeIdentite = 0;
        }
      }
    }
    const caseFiscale = brut.match(/^([0-9][A-Z]{2}|[A-Z]{3})\s+(.+?)\s*:\s*(\d+)\s*$/);
    if (caseFiscale) {
      const libelleCase = LIBELLE_DE_CASE[caseFiscale[1]];
      if (libelleCase) {
        ajouterValeur(valeurs, libelleCase, Number(caseFiscale[3]), ligne, brut);
      } else if (caseNonCalculee(caseFiscale[1]) && Number(caseFiscale[3]) > 0) {
        ajouterValeur(valeurs, `${NON_CALCULE}case ${caseFiscale[1]}`, Number(caseFiscale[3]), ligne, brut);
      }
    }
    // « Informations connues de l'administration » : une rubrique par case, une ligne par versement, puis un total.
    const rubrique = brut.match(/^([0-9][A-Z]{2})\) /);
    if (rubrique) {
      rubriqueOrganismes = rubrique[1];
    } else if (/^Total : \d+ euros?$/.test(brut)) {
      rubriqueOrganismes = null;
    } else if (rubriqueOrganismes && CASES_VERSEMENTS.has(rubriqueOrganismes)) {
      // Le SIRET, en tête de ligne, n'est pas gardé : le nom de l'organisme suffit à reconnaître le compte.
      const versement = brut.match(/^\d{14} - (.+?) : (\d+) euros?$/);
      if (versement && Number(versement[2]) > 0) {
        versements.push({
          libelle: `Versement ${versements.length + 1}, case ${rubriqueOrganismes}`,
          valeur: Number(versement[2]),
          page: ligne.page,
          bloc: `${versement[1]} : ${versement[2]} euros`,
          zone: zoneDeLigne(ligne),
          caseFiscale: rubriqueOrganismes,
          organisme: versement[1],
        });
      }
    }
    const avanceDeclaration = brut.match(/Déclarant 1 : (\d+) \/ Déclarant 2 : (\d+)/);
    if (avanceDeclaration) {
      const gauche = Number(avanceDeclaration[1]);
      const droite = Number(avanceDeclaration[2]);
      ajouterValeur(valeurs, "Avance, conjoint 1", gauche, ligne, brut);
      ajouterValeur(valeurs, "Avance, conjoint 2", droite, ligne, brut);
      ajouterValeur(valeurs, "Avance sur réductions et crédits", gauche + droite, ligne, brut);
    }
    const entete = colonnesDe(ligne);
    if (entete) {
      colonnes = entete;
    }
    const salaireSimple = brut.match(/Salaire déclarant 1\s+(\d+)/i);
    if (salaireSimple) {
      const fragment = ligne.fragments[0];
      valeurs.push({
        libelle: "Revenu, conjoint 1",
        valeur: Number(salaireSimple[1]),
        page: ligne.page,
        bloc: "Salaire déclarant 1",
        zone: fragment
          ? {
              x: fragment.x,
              y: fragment.y,
              width: fragment.width,
              height: fragment.height,
            }
          : null,
      });
    }
    const libelle = libelleNet(libelleDe(ligne));
    if (/^Détail des revenus\b.*\bCSG\b/.test(brut)) {
      tableSociale = { lignes: [] };
    } else if (tableSociale && !tableSociale.montant) {
      if (libelle === "BASE IMPOSABLE") {
        tableSociale.base = ligne;
      } else if (libelle.startsWith("Taux de l'imposition")) {
        tableSociale.taux = ligne;
      } else if (libelle.startsWith("Montant de l'imposition")) {
        tableSociale.montant = ligne;
      } else if (!tableSociale.base && montantsDe(ligne).length > 0) {
        tableSociale.lignes.push(ligne);
      }
    }
    const exoneres = brut.match(/Revenus exonérés.*Déclar\. ([12])/);
    if (exoneres) {
      exoneresDe = Number(exoneres[1]) as 1 | 2;
    } else if (exoneresDe && /PLAFOND|AUTRES INFORMATIONS/.test(brut)) {
      exoneresDe = null;
    } else if (exoneresDe) {
      const dernier = montantsDe(ligne).at(-1);
      const genre = /\bNets\b/.test(brut) ? "nets" : /\bDéclarés\b/.test(brut) ? "déclarés" : null;
      if (dernier && genre) {
        ajouterValeur(
          valeurs,
          `Revenus exonérés ${genre}, conjoint ${exoneresDe}`,
          dernier.valeur,
          ligne,
          `Revenus exonérés du déclarant ${exoneresDe}, montant ${genre === "nets" ? "net" : "déclaré"}`,
        );
      }
    }
    if (libelle === "IMPOT SUR LE REVENU") {
      rubriqueSolde = "impot";
    } else if (libelle === "PRELEVEMENTS SOCIAUX") {
      rubriqueSolde = "sociaux";
    }
    const montants = montantsDe(ligne);
    if (
      (libelle.startsWith("Revenu fiscal de référence") || libelle.startsWith("Solde d'impôt")) &&
      montants.length > 0
    ) {
      const dernier = montants[montants.length - 1];
      const nom = libelle.startsWith("Solde") ? "Solde" : "Revenu fiscal de référence";
      if (!valeurs.some((valeur) => valeur.libelle === nom)) {
        valeurs.push({
          libelle: nom,
          valeur: nom === "Solde" ? montantSigne(ligne, montants, dernier) : dernier.valeur,
          page: ligne.page,
          bloc: libelle,
          zone: {
            x: dernier.fragment.x,
            y: dernier.fragment.y,
            width: dernier.fragment.width,
            height: dernier.fragment.height,
          },
        });
      }
    }
    if (libelle.startsWith("Nombre de parts") && montants.length > 0) {
      const parts = montants[montants.length - 1];
      valeurs.push({
        libelle: "Nombre de parts",
        valeur: lireParts(parts.fragment.texte) ?? parts.valeur,
        page: ligne.page,
        bloc: libelle,
        zone: {
          x: parts.fragment.x,
          y: parts.fragment.y,
          width: parts.fragment.width,
          height: parts.fragment.height,
        },
      });
    }
    const nonCalculee = modele === "declaration-en-ligne" ? undefined : LIGNES_NON_CALCULEES.find(([motif]) => motif.test(libelle));
    if (nonCalculee && montants.some((montant) => montant.valeur !== 0)) {
      const nom = `${NON_CALCULE}${nonCalculee[1]}`;
      if (!valeurs.some((valeur) => valeur.libelle === nom)) {
        ajouterValeur(valeurs, nom, Math.abs(montants[montants.length - 1].valeur), ligne, libelle);
      }
    }
    if (!colonnes || montants.length === 0) {
      continue;
    }
    const parColonne = new Map<Colonne, (typeof montants)[number]>();
    for (const montant of montants) {
      parColonne.set(colonneDe(montant.x, colonnes), montant);
    }
    const ajouter = (nom: string, montant: (typeof montants)[number] | undefined) => {
      if (!montant) {
        return;
      }
      valeurs.push({
        libelle: nom,
        valeur: montant.valeur,
        page: ligne.page,
        bloc: libelle,
        zone: {
          x: montant.fragment.x,
          y: montant.fragment.y,
          width: montant.fragment.width,
          height: montant.fragment.height,
        },
      });
    };
    const ajouterSigne = (nom: string, montant: (typeof montants)[number]) =>
      ajouter(nom, { ...montant, valeur: montantSigne(ligne, montants, montant) });
    if (libelle === "Salaires") {
      ajouter("Salaires bruts, conjoint 1", parColonne.get("declarant1"));
      ajouter("Salaires bruts, conjoint 2", parColonne.get("declarant2"));
    } else if (libelle === "Autres revenus imposables") {
      ajouter("Autres revenus imposables, conjoint 1", parColonne.get("declarant1"));
      ajouter("Autres revenus imposables, conjoint 2", parColonne.get("declarant2"));
    } else if (libelle === "BNC pro., régime spécial, déclarés") {
      ajouter("BNC déclarés, conjoint 1", parColonne.get("declarant1"));
      ajouter("BNC déclarés, conjoint 2", parColonne.get("declarant2"));
    } else if (libelle.startsWith("Déduction 10%")) {
      ajouter("Déduction des salaires, conjoint 1", parColonne.get("declarant1"));
      ajouter("Déduction des salaires, conjoint 2", parColonne.get("declarant2"));
    } else if (libelle.startsWith("Déduction minimale")) {
      ajouter("Déduction minimale, conjoint 1", parColonne.get("declarant1"));
      ajouter("Déduction minimale, conjoint 2", parColonne.get("declarant2"));
    } else if (libelle === "Abattement") {
      ajouter("Abattement BNC, conjoint 1", parColonne.get("declarant1"));
      ajouter("Abattement BNC, conjoint 2", parColonne.get("declarant2"));
    } else if (libelle === "Total des salaires et assimilés") {
      ajouter("Total des salaires et assimilés, conjoint 1", parColonne.get("declarant1"));
      ajouter("Total des salaires et assimilés, conjoint 2", parColonne.get("declarant2"));
    } else if (libelle === "Revenu brut global") {
      ajouter("Revenu brut global", montants[montants.length - 1]);
    } else if (libelle === "Revenu imposable") {
      ajouter("Revenu imposable", montants[montants.length - 1]);
    } else if (libelle.startsWith("Revenus au taux forfaitaire")) {
      ajouter("Revenus au taux forfaitaire", montants[montants.length - 1]);
    } else if (libelle === "Impôt proportionnel") {
      ajouter("Impôt proportionnel", montants[montants.length - 1]);
    } else if (libelle === "Salaires, pensions, rentes nets") {
      ajouter("Salaires, pensions, rentes nets, conjoint 1", parColonne.get("declarant1"));
      ajouter("Salaires, pensions, rentes nets, conjoint 2", parColonne.get("declarant2"));
    } else if (libelle === "BNC pro., régime spécial, nets") {
      ajouter("BNC nets, conjoint 1", parColonne.get("declarant1"));
      ajouter("BNC nets, conjoint 2", parColonne.get("declarant2"));
    } else if (/^Versements épargne retraite déclarant [12]/.test(libelle)) {
      const qui = libelle.includes("déclarant 1") ? "conjoint 1" : "conjoint 2";
      const slots = attribuerMontants(montants, colonnesMontant);
      ajouter(`Épargne retraite déclarée, ${qui}`, slots.declare);
      ajouter(`Épargne retraite, ${qui}`, slots.retenu ?? montants[montants.length - 1]);
    } else if (libelle === "CSG déductible") {
      ajouter("CSG déductible", montants[montants.length - 1]);
    } else if (libelle.startsWith("RCM déjà soumis")) {
      ajouter("RCM déjà soumis aux prélèvements sociaux", montants[montants.length - 1]);
    } else if (libelle === "sur revenus de capitaux mobiliers") {
      ajouter("Crédit prélèvement forfaitaire", montants[montants.length - 1]);
    } else if (/cadre de l'entreprise|outre-mer/i.test(libelle)) {
      const slots = attribuerMontants(montants, colonnesMontant);
      ajouter("Réduction outre-mer", slots.reduction ?? montants[montants.length - 1]);
    } else if (/REMBOURSE/.test(libelle)) {
      ajouter("Montant remboursé", montants[montants.length - 1]);
    } else if (libelle.startsWith("Acomptes prélevés") && rubriqueSolde === "impot") {
      ajouter("Acomptes d'impôt sur le revenu", montants[montants.length - 1]);
    } else if (libelle.startsWith("Acomptes prélevés") && rubriqueSolde === "sociaux") {
      // Une colonne par contribution (CSG et CRDS, prélèvement de solidarité) : l'acompte est leur somme.
      ajouter("Acomptes de prélèvements sociaux", {
        ...montants[montants.length - 1],
        valeur: montants.reduce((somme, montant) => somme + Math.abs(montant.valeur), 0),
      });
    } else if (/personnes en difficult/i.test(libelle)) {
      const slots = attribuerMontants(montants, colonnesMontant);
      ajouter("Don aux personnes en difficulté", slots.retenu ?? slots.declare ?? montants[0]);
      ajouter("Réduction dons aux personnes en difficulté", slots.reduction);
    } else if (libelle.startsWith("Total des réductions d'impôt")) {
      ajouter("Total des réductions", montants[montants.length - 1]);
    } else if (libelle === "Dons aux oeuvres") {
      const slots = attribuerMontants(montants, colonnesMontant);
      ajouter("Don déclaré", slots.declare ?? montants[0]);
      ajouter("Don du foyer", slots.retenu ?? slots.declare ?? montants[0]);
      ajouter("Réduction dons", slots.reduction);
    } else if (libelle.startsWith("Taux effectif")) {
      ajouter("Revenu au taux effectif", montants[montants.length - 1]);
    } else if (libelle.startsWith("Impôt après application du taux effectif")) {
      ajouter("Impôt au taux effectif", montants[montants.length - 1]);
    } else if (libelle === "Total de l'impôt sur le revenu net") {
      ajouterSigne("Impôt du foyer", parColonne.get("total") ?? montants[montants.length - 1]);
    } else if (libelle === "Total des prélèvements sociaux nets") {
      ajouter("Prélèvements sociaux", montants[montants.length - 1]);
    } else if (libelle.startsWith("Solde des prélèvements sociaux")) {
      ajouterSigne("Solde des prélèvements sociaux", montants[montants.length - 1]);
    } else if (libelle.startsWith("Retenue à la source")) {
      ajouter("Retenue à la source", montants[montants.length - 1]);
    } else if (libelle.startsWith("Avance perçue")) {
      ajouter("Avance sur réductions et crédits", montants[montants.length - 1]);
    }
  }
  const retenue1 = valeurs.find((valeur) => valeur.libelle === "Retenue à la source, conjoint 1");
  const retenue2 = valeurs.find((valeur) => valeur.libelle === "Retenue à la source, conjoint 2");
  if (
    retenue1 &&
    retenue2 &&
    !valeurs.some((valeur) => valeur.libelle === "Retenue à la source")
  ) {
    valeurs.push({
      libelle: "Retenue à la source",
      valeur: retenue1.valeur + retenue2.valeur,
      page: retenue1.page,
      bloc: "8HV + 8IV",
      zone: null,
    });
  }
  const totalSociaux = valeurs.find((valeur) => valeur.libelle === "Prélèvements sociaux")?.valeur;
  return { valeurs, versements, revenusSociaux: revenusSociauxDe(tableSociale, totalSociaux), personnes, modele };
}

export async function lireDocument(donnees: Uint8Array): Promise<ZoneSource[]> {
  return (await lireAvis(donnees)).valeurs;
}

const repereGauche = 10;
const margeCadre = 16;
const airCadre = 5;
const ecartLigne = 2;

type Encre = { gauche: number; droite: number; bas: number; haut: number };

function encreDe(fragment: Fragment): Encre {
  const descente = /[pqgyj]/i.test(fragment.texte) ? fragment.height / 4 : 0;
  return {
    gauche: fragment.x,
    droite: fragment.x + fragment.width,
    bas: fragment.y - descente,
    haut: fragment.y + fragment.height,
  };
}

function rangeesDe(fragments: Fragment[]): (Encre & { morceaux: Encre[] })[] {
  const tries = [...fragments].sort((a, b) => b.y - a.y || a.x - b.x);
  const rangees: { y: number; fragments: Fragment[] }[] = [];
  for (const fragment of tries) {
    const derniere = rangees.at(-1);
    if (!derniere || Math.abs(derniere.y - fragment.y) > ecartLigne) {
      rangees.push({ y: fragment.y, fragments: [fragment] });
    } else {
      derniere.fragments.push(fragment);
    }
  }
  return rangees.map((rangee) => {
    const morceaux = rangee.fragments.map(encreDe);
    return {
      morceaux,
      gauche: Math.min(...morceaux.map((morceau) => morceau.gauche)),
      droite: Math.max(...morceaux.map((morceau) => morceau.droite)),
      bas: Math.min(...morceaux.map((morceau) => morceau.bas)),
      haut: Math.max(...morceaux.map((morceau) => morceau.haut)),
    };
  });
}

function seChevauchent(debutA: number, finA: number, debutB: number, finB: number): boolean {
  return debutA < finB && debutB < finA;
}

function bordDansLEncre(bord: number, debut: number, fin: number): boolean {
  return debut < bord && bord < fin;
}

function coupeLaBande(debut: number, fin: number, bord: number, exterieur: number): boolean {
  const proche = Math.min(bord, exterieur);
  const loin = Math.max(bord, exterieur);
  return debut < loin && fin > proche && (fin > bord || debut < bord);
}

/** Rectangle de page couvert par l'image de la zone source. L'origine est en bas à gauche. */
export async function cadreDeZone(
  donnees: Uint8Array,
  source: ZoneSource,
): Promise<{ x: number; y: number; width: number; height: number } | null> {
  if (!source.zone) {
    return null;
  }
  const pdf = await documentOuvert(donnees).pdf;
  const page = await pdf.getPage(source.page);
  const vue = page.getViewport({ scale: 1 });
  const contenu = await page.getTextContent();
  const fragments: Fragment[] = [];
  for (const item of contenu.items) {
    if (!("str" in item) || item.str.trim() === "") {
      continue;
    }
    const [, , , scaleY, x, y] = item.transform;
    fragments.push({
      texte: item.str,
      x,
      y,
      width: item.width,
      height: Math.abs(scaleY) || 10,
      page: source.page,
    });
  }
  const rangees = rangeesDe(fragments);
  const zone = source.zone;
  const base = {
    gauche: repereGauche,
    droite: zone.x + zone.width + margeCadre,
    bas: zone.y - margeCadre,
    haut: zone.y + zone.height + margeCadre,
  };
  let { gauche, droite, bas, haut } = base;
  const surLaLargeur = (rangee: Encre) =>
    seChevauchent(rangee.gauche, rangee.droite, base.gauche, base.droite);
  const surLaHauteur = (rangee: Encre) => seChevauchent(rangee.bas, rangee.haut, base.bas, base.haut);

  const coupeesHaut = rangees.filter(
    (rangee) => surLaLargeur(rangee) && bordDansLEncre(base.haut, rangee.bas, rangee.haut),
  );
  if (coupeesHaut.length > 0) {
    haut = Math.max(...coupeesHaut.map((rangee) => rangee.haut));
  }
  const coupeesBas = rangees.filter(
    (rangee) => surLaLargeur(rangee) && bordDansLEncre(base.bas, rangee.bas, rangee.haut),
  );
  if (coupeesBas.length > 0) {
    bas = Math.min(...coupeesBas.map((rangee) => rangee.bas));
  }
  const coupeesGauche = rangees.filter(
    (rangee) =>
      surLaHauteur(rangee) &&
      rangee.morceaux.some((morceau) => bordDansLEncre(base.gauche, morceau.gauche, morceau.droite)),
  );
  if (coupeesGauche.length > 0) {
    gauche = Math.min(...coupeesGauche.map((rangee) => rangee.gauche));
  }
  const coupeesDroite = rangees.filter(
    (rangee) =>
      surLaHauteur(rangee) &&
      rangee.morceaux.some((morceau) => bordDansLEncre(base.droite, morceau.gauche, morceau.droite)),
  );
  if (coupeesDroite.length > 0) {
    droite = Math.max(...coupeesDroite.map((rangee) => rangee.droite));
  }

  const dansLaPage = (valeur: number, taille: number) => valeur >= 0 && valeur <= taille;
  if (
    haut !== base.haut &&
    dansLaPage(haut + airCadre, vue.height) &&
    !rangees.some(
      (rangee) =>
        seChevauchent(rangee.gauche, rangee.droite, gauche, droite) &&
        coupeLaBande(rangee.bas, rangee.haut, haut, haut + airCadre),
    )
  ) {
    haut += airCadre;
  }
  if (
    bas !== base.bas &&
    dansLaPage(bas - airCadre, vue.height) &&
    !rangees.some(
      (rangee) =>
        seChevauchent(rangee.gauche, rangee.droite, gauche, droite) &&
        coupeLaBande(rangee.bas, rangee.haut, bas, bas - airCadre),
    )
  ) {
    bas -= airCadre;
  }
  if (
    gauche !== base.gauche &&
    dansLaPage(gauche - airCadre, vue.width) &&
    !rangees.some(
      (rangee) =>
        seChevauchent(rangee.bas, rangee.haut, bas, haut) &&
        coupeLaBande(rangee.gauche, rangee.droite, gauche, gauche - airCadre),
    )
  ) {
    gauche -= airCadre;
  }
  if (
    droite !== base.droite &&
    dansLaPage(droite + airCadre, vue.width) &&
    !rangees.some(
      (rangee) =>
        seChevauchent(rangee.bas, rangee.haut, bas, haut) &&
        coupeLaBande(rangee.gauche, rangee.droite, droite, droite + airCadre),
    )
  ) {
    droite += airCadre;
  }

  gauche = Math.max(0, Math.min(gauche, vue.width));
  droite = Math.max(0, Math.min(droite, vue.width));
  bas = Math.max(0, Math.min(bas, vue.height));
  haut = Math.max(0, Math.min(haut, vue.height));
  return { x: gauche, y: bas, width: droite - gauche, height: haut - bas };
}

const echelleImage = 2;

function pageDessinee(donnees: Uint8Array, numero: number): Promise<HTMLCanvasElement | null> {
  const { pdf, pages } = documentOuvert(donnees);
  const connue = pages.get(numero);
  if (connue) {
    return connue;
  }
  const dessin = pdf.then(async (ouvert) => {
    const page = await ouvert.getPage(numero);
    const viewport = page.getViewport({ scale: echelleImage });
    const plein = document.createElement("canvas");
    plein.width = Math.ceil(viewport.width);
    plein.height = Math.ceil(viewport.height);
    const contexte = plein.getContext("2d");
    if (!contexte) {
      return null;
    }
    await page.render({ canvas: plein, canvasContext: contexte, viewport }).promise;
    return plein;
  });
  pages.set(numero, dessin);
  return dessin;
}

export async function imageDeZone(
  donnees: Uint8Array,
  source: ZoneSource,
): Promise<string | null> {
  if (!source.zone || typeof document === "undefined") {
    return null;
  }
  const cadre = await cadreDeZone(donnees, source);
  if (!cadre) {
    return null;
  }
  const plein = await pageDessinee(donnees, source.page);
  if (!plein) {
    return null;
  }
  const scale = echelleImage;
  const page = await (await documentOuvert(donnees).pdf).getPage(source.page);
  const viewport = page.getViewport({ scale });
  const largeur = Math.ceil(cadre.width * scale);
  const hauteur = Math.ceil(cadre.height * scale);
  const extrait = document.createElement("canvas");
  extrait.width = largeur;
  extrait.height = hauteur;
  const contexte = extrait.getContext("2d");
  if (!contexte) {
    return null;
  }
  const x = cadre.x * scale;
  const y = viewport.height - (cadre.y + cadre.height) * scale;
  contexte.drawImage(plein, x, y, largeur, hauteur, 0, 0, largeur, hauteur);
  return extrait.toDataURL();
}
