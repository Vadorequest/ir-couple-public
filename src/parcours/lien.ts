import { bilanDe } from "./bilan";
import { ORDRE } from "./catalogue";
import { reprendreSaisie } from "./memoire";
import { ANNEES_GEREES, RIEN_DECLARE, SAISIE_VIDE, type DocumentDepose, type Saisie, type ValeurLue } from "./saisie";
import type { ResultatSauve, Simulation } from "./simulations";

/**
 * À augmenter seulement si un champ change de sens. Un champ ajouté n'en a pas besoin : absent d'un ancien
 * lien, il prend sa valeur de départ, et une page plus ancienne refuse un lien qui le contient.
 */
const VERSION_LIEN = 1;
const PREFIXE = "simulation=";
/** Bien au-dessus d'une simulation réelle : protège d'un lien fabriqué pour saturer la mémoire. */
const TAILLE_MAXIMALE = 500_000;

type Contenu = Pick<Simulation, "nom" | "nomChoisi" | "saisie" | "etape" | "validees"> & { resultat?: ResultatSauve };

export type LienLu = { contenu: Contenu } | { erreur: string };

const ABIME = "Ce lien est incomplet ou abîmé : aucune simulation n'a pu être reprise. Vérifiez qu'il a été copié en entier.";
const PLUS_RECENT = "Ce lien a été créé avec une version plus récente de l'outil. Rechargez la page, puis ouvrez-le à nouveau.";

/** Ce qui suit le « # » de l'adresse. Le navigateur n'envoie jamais cette partie au site. */
export async function fragmentDe(simulation: Pick<Simulation, "nom" | "nomChoisi" | "saisie" | "etape" | "validees">): Promise<string> {
  const { nom, nomChoisi, etape, validees } = simulation;
  const contenu: Contenu = { nom, nomChoisi, etape, validees, saisie: sansIdentite(simulation.saisie), resultat: resultatDe(simulation) };
  const flux = new Blob([JSON.stringify(contenu)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return `${PREFIXE}${VERSION_LIEN}.${versBase64(new Uint8Array(await new Response(flux).arrayBuffer()))}`;
}

export function estUnLien(hash: string): boolean {
  return hash.replace(/^#/, "").startsWith(PREFIXE);
}

export async function lireFragment(hash: string): Promise<LienLu> {
  const morceaux = /^(\d+)\.([\w-]+)$/.exec(hash.replace(/^#/, "").slice(PREFIXE.length));
  if (!morceaux) {
    return { erreur: ABIME };
  }
  if (Number(morceaux[1]) > VERSION_LIEN) {
    return { erreur: PLUS_RECENT };
  }
  try {
    const brut: unknown = JSON.parse(await decompresser(depuisBase64(morceaux[2])));
    if (estObjet(brut) && estObjet(brut.saisie) && Number(brut.saisie.annee) > ANNEES_GEREES[ANNEES_GEREES.length - 1]) {
      return { erreur: PLUS_RECENT };
    }
    if (!estObjet(brut) || !estContenu(brut)) {
      return { erreur: ABIME };
    }
    const { nom, nomChoisi, etape, validees, saisie, resultat } = brut;
    // Une réponse que cette page ne connaît pas vient d'une version plus récente : l'ignorer fausserait le résultat.
    if (Object.keys(saisie).some((champ) => !Object.hasOwn(CONTROLES, champ))) {
      return { erreur: PLUS_RECENT };
    }
    const reprise = reprendreSaisie(saisie);
    const [un, deux] = reprise.declares;
    const declares: Saisie["declares"] = [{ ...RIEN_DECLARE, ...un }, { ...RIEN_DECLARE, ...deux }];
    // Une étape renommée ou retirée depuis ne porte aucune réponse : elle ne rend pas le lien illisible.
    return {
      contenu: {
        nom,
        nomChoisi,
        etape: estEtape(etape) ? etape : "introduction",
        validees: validees.filter(estEtape),
        saisie: { ...reprise, declares },
        resultat,
      },
    };
  } catch {
    return { erreur: ABIME };
  }
}

/** Le résultat de ce jour, si le couple l'a atteint. */
function resultatDe(simulation: Pick<Simulation, "saisie" | "validees">): ResultatSauve | undefined {
  const bilan = bilanDe(simulation);
  if (bilan.etat !== "fini") {
    return undefined;
  }
  const { de, montantEuros } = bilan.resultat.reequilibrage;
  return { de, montantEuros };
}

/** Vrai quand le lien donnait un autre résultat le jour de sa création. */
export function resultatChange(sauve: ResultatSauve, actuel: ResultatSauve): boolean {
  return sauve.montantEuros !== actuel.montantEuros || (sauve.montantEuros > 0 && sauve.de !== actuel.de);
}

/** Retire ce qui identifie le couple au-delà des prénoms, et la place des images, qui ne suivent pas le lien. */
function sansIdentite(saisie: Saisie): Saisie {
  const sansZone = (valeur: ValeurLue): ValeurLue => ({ ...valeur, zone: null });
  const sansNom = (document: DocumentDepose | null) => document && { ...document, nom: "" };
  // Un champ gardé par une ancienne version de l'outil n'est plus une réponse : le lien serait refusé à l'ouverture.
  const connue = Object.fromEntries(Object.entries(saisie).filter(([champ]) => Object.hasOwn(CONTROLES, champ))) as Saisie;
  return {
    ...connue,
    noms: ["", ""],
    personnes: [],
    declarant1: null,
    avis: sansNom(saisie.avis),
    declaration: sansNom(saisie.declaration),
    lues: saisie.lues.map(sansZone),
    capitauxMobiliersPostes: saisie.capitauxMobiliersPostes.map((poste) =>
      poste.lu ? { ...poste, lu: sansZone(poste.lu) } : poste,
    ),
    postes: saisie.postes.map((poste) =>
      poste.revenu ? { ...poste, revenu: { ...poste.revenu, source: sansZone(poste.revenu.source) } } : poste,
    ),
    lus: Object.fromEntries(Object.entries(saisie.lus).map(([champ, valeur]) => [champ, sansZone(valeur)])),
  };
}

/* Comparer deux simulations */

/**
 * Les réponses qu'un lien transporte, écrites toujours de la même façon. Une valeur de départ n'y figure pas :
 * un champ ajouté par une nouvelle version de l'outil ne fait pas croire que les réponses ont changé.
 */
export function empreinteDe(saisie: Saisie): string {
  const reponses = Object.entries(sansIdentite(saisie))
    .filter(([champ, valeur]) => stable(valeur) !== stable(SAISIE_VIDE[champ as keyof Saisie]))
    .sort(([a], [b]) => a.localeCompare(b));
  return condenser(stable(reponses));
}

/** Ni l'identifiant d'une ligne, propre à chaque saisie, ni l'avancement d'alors ne sont des réponses. */
function stable(valeur: unknown): string {
  return JSON.stringify(valeur, (cle, contenu: unknown) => {
    if (cle === "id" || cle === "avancement") {
      return undefined;
    }
    return estObjet(contenu)
      ? Object.fromEntries(Object.entries(contenu).sort(([a], [b]) => a.localeCompare(b)))
      : contenu;
  }) ?? "";
}

/** Condensé de 53 bits (cyrb53) : il sert à comparer, pas à protéger. */
function condenser(texte: string): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let rang = 0; rang < texte.length; rang += 1) {
    const code = texte.charCodeAt(rang);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/* Compression */

function versBase64(octets: Uint8Array): string {
  let binaire = "";
  octets.forEach((octet) => {
    binaire += String.fromCharCode(octet);
  });
  return btoa(binaire).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function depuisBase64(texte: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(texte.replaceAll("-", "+").replaceAll("_", "/")), (lettre) => lettre.charCodeAt(0));
}

async function decompresser(octets: Uint8Array<ArrayBuffer>): Promise<string> {
  const lecteur = new Blob([octets]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const decodeur = new TextDecoder("utf-8", { fatal: true });
  let texte = "";
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) {
      return texte + decodeur.decode();
    }
    texte += decodeur.decode(value, { stream: true });
    if (texte.length > TAILLE_MAXIMALE) {
      await lecteur.cancel();
      throw new Error("lien trop grand");
    }
  }
}

/* Contrôle : un lien vient de l'extérieur, et une valeur inattendue donnerait un résultat faux. */

type Controle = (valeur: unknown) => boolean;

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === "object" && valeur !== null && !Array.isArray(valeur);
}

const texte: Controle = (valeur) => typeof valeur === "string" && valeur.length <= 1000;
const nombre: Controle = (valeur) => typeof valeur === "number" && Number.isFinite(valeur);
const booleen: Controle = (valeur) => typeof valeur === "boolean";
const parmi = (...choix: readonly unknown[]): Controle => (valeur) => choix.includes(valeur);
const ouNul = (controle: Controle): Controle => (valeur) => valeur === null || controle(valeur);
const facultatif = (controle: Controle): Controle => (valeur) => valeur === undefined || controle(valeur);
const liste = (controle: Controle): Controle => (valeur) =>
  Array.isArray(valeur) && valeur.length <= 1000 && valeur.every(controle);
const paire = (controle: Controle): Controle => (valeur) =>
  Array.isArray(valeur) && valeur.length === 2 && valeur.every(controle);
const objet = (champs: Record<string, Controle>): Controle => (valeur) =>
  estObjet(valeur) && Object.entries(champs).every(([champ, controle]) => controle(valeur[champ]));

const cible = parmi(0, 1, "moitie");
const compte = parmi("commun", 0, 1);
const estEtape = parmi(...ORDRE);
const valeurLue = objet({
  libelle: texte,
  valeur: nombre,
  page: nombre,
  bloc: texte,
  zone: parmi(null),
  origine: parmi("avis", "declaration"),
});
const document = objet({
  nom: texte,
  modele: parmi("avis-impot", "declaration-en-ligne", "avis-situation-declarative", "inconnu"),
  informations: nombre,
  avancement: facultatif(objet({ avant: nombre, apres: nombre })),
});
const lignes = liste(
  objet({
    id: texte,
    libelle: texte,
    montant: texte,
    pour: ouNul(cible),
    debitBanque: facultatif(parmi("autre", "joint", 0, 1)),
    lu: facultatif(valeurLue),
    caseFiscale: facultatif(texte),
    revenu: facultatif(objet({ source: valeurLue, taux: ouNul(nombre), calcule: nombre })),
  }),
);

/**
 * Un contrôle par champ : un champ ajouté à la saisie sans son contrôle ne compile pas.
 * Pour que les anciens liens s'ouvrent encore :
 * - si le champ ajouté change le résultat, retirer son étape des étapes validées d'un lien qui ne l'a pas ;
 * - un champ ajouté à l'intérieur d'une ligne ou d'un document est facultatif ;
 * - un champ retiré de la saisie reste accepté à la lecture.
 */
const CONTROLES: Record<keyof Saisie, Controle> = {
  mode: parmi("documents", "manuel"),
  avis: ouNul(document),
  declaration: ouNul(document),
  lues: liste(valeurLue),
  lus: (valeur) => estObjet(valeur) && Object.values(valeur).every(valeurLue),
  personnes: (valeur) => Array.isArray(valeur) && valeur.length === 0,
  declarant1: parmi(null),
  prenoms: paire(texte),
  noms: paire(parmi("")),
  annee: parmi(...ANNEES_GEREES),
  parts: nombre,
  enfants: (valeur) => cible(valeur) || paire(nombre)(valeur),
  charges: ouNul(paire(objet({ exclusifs: nombre, alternes: nombre }))),
  enfantsSeuls: booleen,
  demiParts: paire(nombre),
  impotFoyer: ouNul(nombre),
  salaires: paire(nombre),
  bnc: paire(nombre),
  per: paire(nombre),
  exoneres: paire(nombre),
  versementLiberatoire: paire(nombre),
  sansVersementLiberatoire: paire(booleen),
  csg: nombre,
  csgParts: paire(texte),
  don: nombre,
  donParts: paire(texte),
  donDifficulte: nombre,
  donDifficulteParts: paire(texte),
  donDifficulteReleveParts: ouNul(paire(texte)),
  outreMer: nombre,
  outreMerParts: paire(texte),
  capitauxMobiliers: nombre,
  capitauxMobiliersPostes: lignes,
  versementsDeclares: nombre,
  choixSurcout: parmi("methode", "quiALesRevenusExoneres", "lAutre", "moitie"),
  choixPartageBonus: parmi("partAZero", "toutPartager"),
  pas: nombre,
  pasParts: paire(texte),
  acomptes: nombre,
  acomptesParts: paire(texte),
  sociaux: nombre,
  acomptesSociaux: nombre,
  acomptesSociauxParts: paire(texte),
  soldeSociaux: ouNul(nombre),
  postes: lignes,
  avance: nombre,
  compte: ouNul(compte),
  compteAvance: ouNul(compte),
  creditBanque: ouNul(nombre),
  declarantCredit: ouNul(cible),
  reequilibragesAnterieurs: paire(nombre),
  methode: parmi("prorataDesRevenus", "prorataDeLImpotIndividuel", "bonusPartage"),
  declares: paire(objet(Object.fromEntries(Object.keys(RIEN_DECLARE).map((champ) => [champ, facultatif(ouNul(nombre))])))),
};

function estContenu(brut: Record<string, unknown>): brut is Record<string, unknown> & Contenu {
  const { saisie } = brut;
  return (
    texte(brut.nom) &&
    booleen(brut.nomChoisi) &&
    texte(brut.etape) &&
    liste(texte)(brut.validees) &&
    facultatif(objet({ de: parmi(0, 1), montantEuros: nombre }))(brut.resultat) &&
    estObjet(saisie) &&
    // Ces champs existent depuis le premier lien : sans eux, rien ne dit de quelle simulation il s'agit.
    ["mode", "prenoms", "annee"].every((champ) => champ in saisie) &&
    Object.entries(CONTROLES).every(([champ, controle]) => !(champ in saisie) || controle(saisie[champ]))
  );
}
