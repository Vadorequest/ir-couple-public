import { estUnLien } from "@/parcours/lien";
import { NOM_DU_SITE } from "@/site/adresses";

const TITRE_DE_PAGE = `Rééquilibrage · ${NOM_DU_SITE}`;
const PREFIXE = "#id=";

/** L'adresse d'une simulation dans ce navigateur. Ce qui suit le « # » n'est jamais envoyé au site. */
export function adresseDe(id: string): string {
  return PREFIXE + encodeURIComponent(id);
}

/** L'identifiant que porte l'adresse ; null si elle ne désigne aucune simulation. */
export function idDansLAdresse(hash: string): string | null {
  if (!hash.startsWith(PREFIXE)) {
    return null;
  }
  try {
    return decodeURIComponent(hash.slice(PREFIXE.length)) || null;
  } catch {
    return null;
  }
}

/** État que Next range dans l'historique. Sans lui, le bouton Précédent change l'adresse sans changer de page. */
let etatDeNext: unknown = null;

/** Une adresse collée dans la barre crée une entrée que Next ne connaît pas : elle reçoit l'état de la précédente. */
export function garderEtatDeNext(): void {
  if (window.history.state === null && etatDeNext !== null) {
    window.history.replaceState(etatDeNext, "", window.location.href);
  }
  etatDeNext = window.history.state;
}

/** Fait porter à l'adresse la simulation affichée, ou aucune. `remplacer` n'ajoute pas d'étape au bouton Précédent. */
export function ecrireAdresse(id: string | null, remplacer: boolean): void {
  const { pathname, search, hash } = window.location;
  const voulu = id === null ? "" : adresseDe(id);
  if (hash !== voulu) {
    window.history[remplacer ? "replaceState" : "pushState"](null, "", pathname + search + voulu);
  }
}

/** Remet l'adresse et le titre ordinaires : le lien ne reste affiché que le temps d'ajouter le favori. */
export function retirerLienDeLAdresse(id: string | null): void {
  if (estUnLien(window.location.hash)) {
    ecrireAdresse(id, true);
    document.title = TITRE_DE_PAGE;
  }
}
