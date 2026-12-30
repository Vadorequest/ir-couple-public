import type { AvisLu, ModeleDocument } from "@/repartition/lireDocument";
import { formaterEuros } from "@/repartition/euros";
import { NOMS_DOCUMENTS } from "./bilan";
import { estActiviteIndependante } from "./catalogue";
import {
  attribuerActivite,
  fontLeTotal,
  lignesDesRevenusSociaux,
  lignesDesVersements,
  sommeDesLignes,
  type CleOrigine,
  type PosteSocial,
  type Saisie,
} from "./saisie";

/**
 * Revenir aux lignes préparées depuis un document, pour une seule étape. La copie faite à l'import
 * suffit. Sans copie, le document est relu : il ne change rien d'autre dans la simulation.
 */
export type Relecture = { lignes: PosteSocial[] } | { erreur: string };

const DECLARATION = "votre déclaration des revenus";
const AVIS = "votre avis";

const estUnAvis = (modele: ModeleDocument) => modele === "avis-impot" || modele === "avis-situation-declarative";

/** Les lignes d'origine gardées à l'import ; `null` s'il faut relire le document. */
export function lignesGardees(saisie: Saisie, cle: CleOrigine): PosteSocial[] | null {
  const lignes = saisie.lignesOrigine[cle];
  if (lignes.length === 0) {
    return null;
  }
  // Une déclaration ajoutée après l'avis peut encore donner le déclarant.
  return cle === "sociaux" ? attribuerActivite(lignes, declarees(saisie)) : lignes;
}

const declarees = (saisie: Saisie) => saisie.lues.filter((valeur) => valeur.origine === "declaration");

/** Relit le document qui donne les lignes : la déclaration pour les capitaux mobiliers, l'avis pour les prélèvements sociaux. */
export function relireLignes(saisie: Saisie, cle: CleOrigine, lu: AvisLu): Relecture {
  const capitaux = cle === "capitauxMobiliers";
  if (capitaux ? lu.modele !== "declaration-en-ligne" : !estUnAvis(lu.modele)) {
    return {
      erreur: capitaux
        ? "Ce fichier n'est pas la déclaration des revenus. Sur impots.gouv.fr, elle s'appelle « Déclaration en ligne des revenus »."
        : "Ce fichier n'est ni un avis de situation déclarative, ni un avis d'impôt. Ce sont les seuls documents qui détaillent les prélèvements sociaux.",
    };
  }
  // Les montants gardent le nom et l'image de l'avis déposé : un autre avis de la même année les fausserait.
  if (!capitaux && saisie.avis && lu.modele !== saisie.avis.modele) {
    return {
      erreur: `Cette simulation repose sur ${NOMS_DOCUMENTS[saisie.avis.modele]}, et ce fichier est ${NOMS_DOCUMENTS[lu.modele]}. Choisissez ${NOMS_DOCUMENTS[saisie.avis.modele]}.`,
    };
  }
  const refus = refusDuDocument(saisie, lu, capitaux ? DECLARATION : AVIS);
  if (refus) {
    return refus;
  }
  const lignes = capitaux
    ? lignesDesVersements(lu.versements ?? [])
    : attribuerActivite(lignesDesRevenusSociaux(lu.revenusSociaux ?? []), declarees(saisie));
  if (lignes.length === 0) {
    return {
      erreur: capitaux
        ? "Cette déclaration ne détaille aucun revenu de capitaux mobiliers par organisme. Vos lignes n'ont pas changé."
        : "Le détail des prélèvements sociaux n'a pas pu être lu sur cet avis. Vos lignes n'ont pas changé.",
    };
  }
  if (!fontLeTotal(saisie, cle, lignes)) {
    const nature = capitaux ? "revenus de capitaux mobiliers" : "prélèvements sociaux";
    const attendu = saisie.lus[cle]?.valeur ?? saisie[cle];
    return {
      erreur: `Les lignes de ${capitaux ? "cette déclaration des revenus" : "cet avis"} font ${formaterEuros(sommeDesLignes(lignes))} de ${nature}, alors que le total de cette étape est de ${formaterEuros(attendu)} de ${nature}. Elles n'ont pas été reprises. Vérifiez que ${capitaux ? "cette déclaration est bien la vôtre" : "cet avis est bien le vôtre"}.`,
    };
  }
  return { lignes };
}

/** Vrai si la déclaration des revenus peut encore dire à qui appartient l'une de ces lignes. */
export function declarantManquant(lignes: PosteSocial[]): boolean {
  return lignes.some((ligne) => ligne.pour === null && estActiviteIndependante(ligne));
}

/** Complète les lignes de prélèvements sociaux avec le déclarant que donne la déclaration. */
export function relireDeclarant(saisie: Saisie, lignes: PosteSocial[], lu: AvisLu): Relecture {
  if (lu.modele !== "declaration-en-ligne") {
    return { erreur: "Ce fichier n'est pas la déclaration des revenus : elle seule peut indiquer le déclarant." };
  }
  const refus = refusDuDocument(saisie, lu, DECLARATION);
  if (refus) {
    return refus;
  }
  const completees = attribuerActivite(lignes, lu.valeurs);
  return declarantManquant(completees)
    ? {
        erreur:
          "Les cases 5HY et 5IY de cette déclaration ne correspondent pas au revenu d'activité indépendante de votre avis. Vous pourrez indiquer le déclarant vous-même.",
      }
    : { lignes: completees };
}

function refusDuDocument(saisie: Saisie, lu: AvisLu, nomDocument: string): { erreur: string } | null {
  const attendue = saisie.lus.annee?.valeur ?? saisie.annee;
  const annee = lu.valeurs.find((valeur) => valeur.libelle === "Année fiscale")?.valeur;
  if (annee === undefined) {
    return { erreur: `L'année des revenus n'apparaît pas sur ce fichier. Choisissez ${nomDocument} sur les revenus ${attendue}.` };
  }
  if (annee !== attendue) {
    return {
      erreur: `Ce fichier porte sur les revenus ${annee}, alors que cette simulation porte sur les revenus ${attendue}. Vos lignes n'ont pas changé.`,
    };
  }
  // Un lien de sauvegarde ne transporte pas les noms : sans eux, seuls l'année et le total sont contrôlés.
  return saisie.personnes.length === 0 || lu.personnes.length === 0 || memeCouple(saisie.personnes, lu.personnes)
    ? null
    : { erreur: "Les noms de ce fichier ne sont pas ceux de votre avis. Vos lignes n'ont pas changé." };
}

type Personnes = Saisie["personnes"];

/** Chaque personne du document est connue, et un nom de famille est commun : un prénom partagé ne suffit pas. */
function memeCouple(connues: Personnes, lues: Personnes): boolean {
  const mots = connues.flatMap(({ nomComplet }) => motsDe(nomComplet));
  const familles = motsDeFamille(connues);
  return (
    lues.every(({ nomComplet }) => motsDe(nomComplet).some((mot) => mots.includes(mot))) &&
    motsDeFamille(lues).some((mot) => familles.includes(mot))
  );
}

function motsDeFamille(personnes: Personnes): string[] {
  return personnes.flatMap(({ nomComplet, prenom }) => {
    const prenoms = motsDe(prenom);
    return motsDe(nomComplet).filter((mot) => !prenoms.includes(mot));
  });
}

function motsDe(nom: string): string[] {
  return nom
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((mot) => mot.length > 1);
}

/** Remplace les lignes de cette étape, et elles seules. Leur somme redevient le total. */
export function reinitialiser(saisie: Saisie, cle: CleOrigine, lignes: PosteSocial[]): Partial<Saisie> {
  const commun = { [cle]: sommeDesLignes(lignes), lignesOrigine: { ...saisie.lignesOrigine, [cle]: lignes } };
  return cle === "capitauxMobiliers"
    ? { ...commun, capitauxMobiliersPostes: lignes, versementsDeclares: sommeDesLignes(lignes) }
    : { ...commun, postes: lignes };
}

/** Vrai si l'étape montre déjà ces lignes, sans aucun changement du couple. */
export function dejaOrigine(saisie: Saisie, cle: CleOrigine, lignes: PosteSocial[]): boolean {
  const actuelles = cle === "capitauxMobiliers" ? saisie.capitauxMobiliersPostes : saisie.postes;
  const contenu = (liste: PosteSocial[]) =>
    JSON.stringify(liste.map(({ libelle, montant, pour, debitBanque, caseFiscale }) => [libelle, montant, pour, debitBanque, caseFiscale]));
  return saisie[cle] === sommeDesLignes(lignes) && contenu(actuelles) === contenu(lignes);
}
