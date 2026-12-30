import { lireMemoire, oublier, remettre, retrouver, VERSION, type Memoire } from "./memoire";
import type { Index, Paire, Saisie } from "./saisie";

/** Ce que l'outil recommandait le jour où un lien a été créé. */
export type ResultatSauve = { de: Index; montantEuros: number };

/** Une simulation gardée dans le navigateur, sous une clé qui contient son nom. */
export type Simulation = Memoire & {
  /** Identifiant interne, qui ne change jamais : il relie la simulation à ses images. */
  id: string;
  nom: string;
  /** Vrai quand le couple a écrit ce nom : l'outil ne le change plus. */
  nomChoisi: boolean;
  /** Date de la dernière réponse modifiée ; changer d'étape ne compte pas. */
  modifieeLe: string;
  /** Empreinte des réponses au moment de la dernière sauvegarde dans un lien. */
  empreinteSauvee?: string;
  /** Présent tant qu'une simulation ouverte depuis un lien n'a pas été modifiée. */
  resultatSauve?: ResultatSauve;
};

export type Stockage = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

const PREFIXE = "ir-couple:simulation:";
/** Les versions que le couple a choisi de compter à la place de la plus récente. */
const COMPTEES = "ir-couple:versions-comptees";
const SANS_NOM = "Simulation sans nom";

const cleDe = (nom: string) => PREFIXE + nom;

/** Une clé nulle annonce que tout le stockage a été vidé. */
export function estCleDeSimulation(cle: string | null): boolean {
  return cle === null || cle === COMPTEES || cle.startsWith(PREFIXE);
}

export function estCleDe(cle: string | null, simulation: Simulation): boolean {
  return cle === null || cle === cleDe(simulation.nom);
}

/** Deux noms qui ne diffèrent que par une majuscule ou une espace se confondent à l'écran. */
export function comparable(texte: string): string {
  return nettoyer(texte).toLocaleLowerCase("fr");
}

function nettoyer(texte: string): string {
  return texte.trim().replace(/\s+/g, " ");
}

/* Noms */

/** Tous les noms pris, y compris ceux des simulations que cette version ne sait pas relire. */
export function nomsPris(stockage: Stockage): string[] {
  const noms: string[] = [];
  for (let rang = 0; rang < stockage.length; rang += 1) {
    const cle = stockage.key(rang);
    if (cle?.startsWith(PREFIXE)) {
      noms.push(cle.slice(PREFIXE.length));
    }
  }
  return noms;
}

/** « Alice et Bruno 2025 (2) » devient « Alice et Bruno 2025 ». */
function racine(nom: string): string {
  return nom.replace(/ \(\d+\)$/, "");
}

export function nomLibre(voulu: string, pris: readonly string[]): string {
  const occupes = new Set(pris.map(comparable));
  const base = nettoyer(voulu) || SANS_NOM;
  if (!occupes.has(comparable(base))) {
    return base;
  }
  const depart = racine(base);
  let numero = 2;
  while (occupes.has(comparable(`${depart} (${numero})`))) {
    numero += 1;
  }
  return `${depart} (${numero})`;
}

/** Le nom proposé, dans l'ordre des déclarants ; null tant que les deux prénoms ne sont pas connus. */
export function nomPropose(saisie: Pick<Saisie, "prenoms" | "annee">): string | null {
  const [un, deux] = saisie.prenoms.map(nettoyer);
  return un && deux ? `${un} et ${deux} ${saisie.annee}` : null;
}

/** Vrai quand les prénoms et l'année sont connus : la simulation peut porter son nom et se sauvegarder. */
export function estIdentifiee(simulation: Pick<Simulation, "saisie" | "validees" | "nom">): boolean {
  const { saisie, validees, nom } = simulation;
  const propose = nomPropose(saisie);
  const anneeConnue =
    saisie.anneeChoisie || saisie.lus.annee !== undefined || validees.includes("foyer") || racine(nom) === propose;
  return propose !== null && anneeConnue;
}

/** L'année que doit porter l'avis ; null quand le couple n'en a pas choisi, et que l'avis la donnera. */
export function anneeAttendue(simulation: Pick<Simulation, "saisie" | "validees" | "nom">): number | null {
  // Une simulation créée avant `anneeChoisie` porte déjà son année dans son nom.
  return simulation.saisie.anneeChoisie || estIdentifiee(simulation) ? simulation.saisie.annee : null;
}

/* Rangement */

export function lister(stockage: Stockage): Simulation[] {
  return nomsPris(stockage)
    .map((nom) => lire(stockage, nom))
    .filter((simulation) => simulation !== null);
}

export function lire(stockage: Stockage, nom: string): Simulation | null {
  const texte = stockage.getItem(cleDe(nom));
  const memoire = texte ? lireMemoire(texte) : null;
  if (!memoire) {
    return null;
  }
  const { id, nomChoisi, modifieeLe, empreinteSauvee, resultatSauve } = memoire as Simulation;
  return typeof id === "string"
    ? { ...memoire, id, nom, nomChoisi: nomChoisi === true, modifieeLe: modifieeLe ?? "", empreinteSauvee, resultatSauve }
    : null;
}

function ecrire(stockage: Stockage, simulation: Simulation): boolean {
  try {
    stockage.setItem(cleDe(simulation.nom), JSON.stringify(simulation));
    return true;
  } catch {
    // Stockage plein ou interdit : l'écran le dit, et la simulation continue.
    return false;
  }
}

export type ACreer = Pick<Simulation, "saisie" | "etape" | "validees"> &
  Partial<Pick<Simulation, "nom" | "nomChoisi" | "modifieeLe" | "empreinteSauvee" | "resultatSauve">>;

/** Une copie ou un lien garde son nom, sauf s'il annonce d'autres prénoms ou une autre année que ses réponses. */
function nomDeDepart({ nom, nomChoisi, saisie, validees }: ACreer): string | null {
  const propose = nomPropose(saisie);
  if (nom === undefined) {
    return propose;
  }
  const perime = !nomChoisi && estIdentifiee({ saisie, validees, nom }) && racine(nom) !== propose;
  return perime ? propose : nom;
}

/** Range une nouvelle simulation sous un nom libre. `gardee` est faux si le navigateur refuse l'écriture. */
export function creer(stockage: Stockage, contenu: ACreer): { simulation: Simulation; gardee: boolean } {
  const simulation: Simulation = {
    ...contenu,
    version: VERSION,
    id: nouvelId(),
    nom: nomLibre(nomDeDepart(contenu) ?? SANS_NOM, nomsPris(stockage)),
    nomChoisi: contenu.nomChoisi ?? false,
    modifieeLe: contenu.modifieeLe ?? new Date().toISOString(),
  };
  return { simulation, gardee: ecrire(stockage, simulation) };
}

/** Range une simulation que le navigateur avait refusée à sa création ; null s'il la refuse encore. */
export function rangerEnfin(stockage: Stockage, simulation: Simulation): Simulation | null {
  const rangee = { ...simulation, nom: nomLibre(simulation.nom, nomsPris(stockage)) };
  return ecrire(stockage, rangee) ? rangee : null;
}

/** Une simulation renommée ou supprimée dans un autre onglet est « perdue » : elle n'est pas recréée. */
export function mettreAJour(stockage: Stockage, simulation: Simulation): "gardee" | "perdue" | "refusee" {
  if (!estRangee(stockage, simulation)) {
    return "perdue";
  }
  return ecrire(stockage, simulation) ? "gardee" : "refusee";
}

export type Renommage = { simulation: Simulation } | { erreur: string };

/** Faux quand le nom est maintenant celui d'une autre simulation, ou que celle-ci n'a jamais pu être gardée. */
function estRangee(stockage: Stockage, simulation: Simulation): boolean {
  return lire(stockage, simulation.nom)?.id === simulation.id;
}

export function renommer(stockage: Stockage, simulation: Simulation, voulu: string, choisi = true): Renommage {
  if (!estRangee(stockage, simulation)) {
    return { erreur: "Cette simulation n'est pas enregistrée dans ce navigateur : elle ne peut pas être renommée." };
  }
  const nom = nettoyer(voulu);
  if (nom === "") {
    return { erreur: "Indiquez un nom." };
  }
  const occupant = nomsPris(stockage).find(
    (pris) => pris !== simulation.nom && comparable(pris) === comparable(nom),
  );
  if (occupant !== undefined) {
    return {
      erreur: `Une autre simulation s'appelle déjà « ${occupant} ». Renommez-la d'abord, ou choisissez un autre nom.`,
    };
  }
  const renommee = { ...simulation, nom, nomChoisi: choisi };
  // La nouvelle clé est écrite avant de retirer l'ancienne : un refus d'écriture ne perd rien.
  if (!ecrire(stockage, renommee)) {
    return { erreur: "Votre navigateur n'a pas pu enregistrer ce nom." };
  }
  if (nom !== simulation.nom) {
    stockage.removeItem(cleDe(simulation.nom));
  }
  return { simulation: renommee };
}

/** Donne à la simulation le nom tiré des prénoms et de l'année, sauf si le couple en a choisi un. */
export function ajusterNom(stockage: Stockage, simulation: Simulation): Simulation {
  const propose = nomPropose(simulation.saisie);
  if (simulation.nomChoisi || propose === null || !estIdentifiee(simulation) || racine(simulation.nom) === propose) {
    return simulation;
  }
  const autres = nomsPris(stockage).filter((nom) => nom !== simulation.nom);
  const resultat = renommer(stockage, simulation, nomLibre(propose, autres), false);
  return "simulation" in resultat ? resultat.simulation : simulation;
}

export function supprimer(stockage: Stockage, simulation: Simulation): void {
  if (estRangee(stockage, simulation)) {
    stockage.removeItem(cleDe(simulation.nom));
  }
}

export function toutSupprimer(stockage: Stockage): void {
  nomsPris(stockage).forEach((nom) => stockage.removeItem(cleDe(nom)));
  stockage.removeItem(COMPTEES);
  oublier(stockage);
}

export function dupliquer(stockage: Stockage, simulation: Simulation) {
  const { nom, nomChoisi, saisie, etape, validees } = simulation;
  return creer(stockage, { nom, nomChoisi, saisie, etape, validees });
}

/** Vrai tant que l'ancienne simulation unique attend d'être reprise. */
export function ancienneEnAttente(stockage: Stockage): boolean {
  return retrouver(stockage) !== null;
}

/** Reprend la simulation unique que gardait la version précédente de l'outil ; null s'il n'y en a pas. */
export function reprendreAncienne(stockage: Stockage): Simulation | null {
  const memoire = retrouver(stockage);
  if (!memoire || memoire.saisie.mode === null) {
    // Illisible ou vide : rien à montrer au couple, donc rien à laisser dans son navigateur.
    oublier(stockage);
    return null;
  }
  const { simulation, gardee } = creer(stockage, { ...memoire, nom: undefined });
  oublier(stockage);
  if (!gardee && !ecrire(stockage, simulation)) {
    // Même la place libérée par l'ancienne ne suffit pas : elle est remise, pour réessayer plus tard.
    remettre(stockage, memoire);
    return null;
  }
  return simulation;
}

function nouvelId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/* Dossiers et années */

export type Dossier = { cle: string; titre: string; prenoms: Paire<string> | null; simulations: Simulation[] };

/** Le couple, quel que soit l'ordre des déclarants : il peut changer d'une année à l'autre. */
export function cleDossier(saisie: Pick<Saisie, "prenoms">): string {
  const prenoms = saisie.prenoms.map(comparable);
  return prenoms.every(Boolean) ? JSON.stringify(prenoms.sort()) : "";
}

/** Les dossiers, le plus récemment modifié d'abord. Dans chacun, l'année la plus récente d'abord. */
export function dossiersDe(simulations: readonly Simulation[]): Dossier[] {
  const recentes = [...simulations].sort((a, b) => b.modifieeLe.localeCompare(a.modifieeLe));
  const dossiers = new Map<string, Dossier>();
  for (const simulation of recentes) {
    const cle = cleDossier(simulation.saisie);
    const prenoms = cle === "" ? null : (simulation.saisie.prenoms.map(nettoyer) as Paire<string>);
    const dossier = dossiers.get(cle) ?? {
      cle,
      titre: prenoms ? `${prenoms[0]} et ${prenoms[1]}` : "Prénoms à compléter",
      prenoms,
      simulations: [],
    };
    dossier.simulations.push(simulation);
    dossiers.set(cle, dossier);
  }
  // Une simulation à peine commencée passe après les couples déjà nommés.
  const ordonnes = [...dossiers.values()].sort((a, b) => Number(a.cle === "") - Number(b.cle === ""));
  return ordonnes.map((dossier) => ({
    ...dossier,
    simulations: dossier.simulations.sort((a, b) => b.saisie.annee - a.saisie.annee),
  }));
}

/** Les versions d'une année, la dernière modifiée d'abord. */
export function versionsDe(dossier: Dossier, annee: number): Simulation[] {
  return dossier.simulations.filter((simulation) => simulation.saisie.annee === annee);
}

/** Les versions d'une année pour le couple de cette simulation ; null tant que ses prénoms ne sont pas connus. */
export function versionsDuCouple(simulations: readonly Simulation[], saisie: Saisie, annee: number): Simulation[] | null {
  const cle = cleDossier(saisie);
  const dossier = cle === "" ? undefined : dossiersDe(simulations).find((candidat) => candidat.cle === cle);
  return dossier ? versionsDe(dossier, annee) : null;
}

/** Le choix porte sur une version et son année : changer l'année d'une simulation ne la fait pas compter dans l'autre. */
export function choixDeVersion({ id, saisie }: Pick<Simulation, "id" | "saisie">): string {
  return `${saisie.annee}:${id}`;
}

/** Les versions que le couple a choisi de compter ; une année absente compte la dernière modifiée. */
export function versionsChoisies(stockage: Stockage): string[] {
  try {
    const choix: unknown = JSON.parse(stockage.getItem(COMPTEES) ?? "[]");
    return Array.isArray(choix) ? choix.filter((version) => typeof version === "string") : [];
  } catch {
    return [];
  }
}

/** Compte cette version à la place des autres de la même année. Rend le choix, même si le navigateur ne le garde pas. */
export function choisirVersion(
  stockage: Stockage,
  simulation: Simulation,
  simulations: readonly Simulation[],
  actuelles: readonly string[],
): string[] {
  const cle = cleDossier(simulation.saisie);
  const autres = new Set(
    simulations
      .filter(({ saisie }) => saisie.annee === simulation.saisie.annee && cleDossier(saisie) === cle)
      .map(choixDeVersion),
  );
  const connues = new Set(simulations.map(choixDeVersion));
  const choisies = [...actuelles.filter((choix) => connues.has(choix) && !autres.has(choix)), choixDeVersion(simulation)];
  try {
    stockage.setItem(COMPTEES, JSON.stringify(choisies));
  } catch {
    // Stockage plein ou interdit : le choix vaut jusqu'à la fermeture de la page.
  }
  return choisies;
}
