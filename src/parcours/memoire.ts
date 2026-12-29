import type { Etape } from "./parcours";
import { SAISIE_VIDE, type DocumentDepose, type PosteSocial, type Saisie, type ValeurLue } from "./saisie";

/** Ce qui est gardé d'une simulation pour la reprendre plus tard. */
export type Memoire = { version: 2; saisie: Saisie; etape: Etape; validees: Etape[] };

type Stockage = Pick<Storage, "getItem" | "removeItem">;

/** Clé de la simulation unique que gardait la version précédente de l'outil. */
const CLE = "ir-couple:simulation";
/** À augmenter quand la lecture des documents change : les montants déjà lus ne sont plus fiables. */
export const VERSION = 2;

export function retrouver(stockage: Stockage): Memoire | null {
  const brut = stockage.getItem(CLE);
  return brut ? lireMemoire(brut) : null;
}

/** Relit une simulation gardée, en complétant ce qu'une version précédente ne connaissait pas. */
export function lireMemoire(brut: string): Memoire | null {
  try {
    const memoire = JSON.parse(brut) as Omit<Memoire, "version"> & { version: number };
    if (![1, VERSION].includes(memoire.version) || !memoire.saisie) {
      return null;
    }
    // La version 1 pouvait mal lire un signe, un nombre de parts ou un prénom : il faut relire le document.
    if (memoire.version === 1 && memoire.saisie.avis) {
      return null;
    }
    // Une simulation gardée par une version précédente n'a pas les champs ajoutés depuis.
    // Le montant des capitaux mobiliers s'appelait `rcm`, et l'étape `placements`.
    return {
      ...memoire,
      version: VERSION,
      etape: renommerEtape(memoire.etape),
      validees: memoire.validees.map(renommerEtape),
      saisie: reprendreSaisie(memoire.saisie),
    };
  } catch {
    return null;
  }
}

type AncienneSaisie = Saisie & {
  rcm?: number;
  rcmPostes?: PosteSocial[];
  lus: Saisie["lus"] & { rcm?: ValeurLue };
  /** Ancienne case à cocher : vrai voulait dire « à qui a les revenus exonérés ». */
  surcoutAttribue?: boolean;
};

function renommerEtape(etape: Etape): Etape {
  return (etape as string) === "placements" ? "capitauxMobiliers" : etape;
}

/** Un document mémorisé avant le détail d'avancement porte encore `gain`, et pas `avancement`. */
function reprendreDocument(document: DocumentDepose | null): DocumentDepose | null {
  if (!document) {
    return null;
  }
  const { nom, modele, informations, avancement } = document;
  if (avancement && typeof avancement.avant === "number" && typeof avancement.apres === "number") {
    return { nom, modele, informations, avancement };
  }
  return { nom, modele, informations };
}

export function reprendreSaisie(brute: Saisie): Saisie {
  const ancienne = brute as AncienneSaisie;
  const { rcm, rcmPostes, surcoutAttribue, ...reste } = ancienne;
  const saisie: Saisie = { ...SAISIE_VIDE, ...reste };
  if (surcoutAttribue === true && saisie.choixSurcout === "methode") {
    saisie.choixSurcout = "quiALesRevenusExoneres";
  }
  // Une reprise déjà réenregistrée a mis le nouveau champ à 0 tout en gardant `rcm`.
  if (saisie.capitauxMobiliers === 0 && typeof rcm === "number" && rcm > 0) {
    saisie.capitauxMobiliers = rcm;
  }
  if (saisie.capitauxMobiliersPostes.length === 0 && Array.isArray(rcmPostes) && rcmPostes.length > 0) {
    saisie.capitauxMobiliersPostes = rcmPostes;
  }
  if (!saisie.lus.capitauxMobiliers && ancienne.lus?.rcm) {
    saisie.lus = { ...saisie.lus, capitauxMobiliers: ancienne.lus.rcm };
  }
  saisie.avis = reprendreDocument(saisie.avis);
  saisie.declaration = reprendreDocument(saisie.declaration);
  // Le document a été lu avant que ce montant ait son propre champ : la ligne est dans `lues`.
  // Si le champ a déjà sa ligne lue, un 0 est une correction du couple : elle est gardée.
  if (saisie.capitauxMobiliers === 0 && !saisie.lus.capitauxMobiliers) {
    const lu = saisie.lues.find((valeur) => valeur.libelle === "Revenus au taux forfaitaire");
    if (lu && lu.valeur > 0) {
      saisie.capitauxMobiliers = lu.valeur;
      if (saisie.capitauxMobiliersPostes.length === 0) {
        saisie.capitauxMobiliersPostes = [{ id: "poste-capitaux", libelle: "", montant: String(lu.valeur), pour: null }];
      }
      saisie.lus = { ...saisie.lus, capitauxMobiliers: lu };
    }
  }
  return saisie;
}

/** Remet une simulation que l'on vient d'oublier : elle tenait dans le stockage, elle y tient encore. */
export function remettre(stockage: Pick<Storage, "setItem">, memoire: Memoire): void {
  try {
    stockage.setItem(CLE, JSON.stringify(memoire));
  } catch {
    // Rien à faire.
  }
}

export function oublier(stockage: Stockage): void {
  try {
    stockage.removeItem(CLE);
  } catch {
    // Rien à faire.
  }
}
