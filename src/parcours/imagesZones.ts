import type { Depot, Origine, PosteSocial, ValeurLue } from "./saisie";

/** Une zone source dont on peut garder l'image, sans le PDF. */
export type ZoneConservable = Pick<ValeurLue, "origine" | "page" | "libelle" | "bloc" | "zone">;

export type MagasinImages = {
  lire(cle: string): Promise<string | null>;
  ecrire(cle: string, image: string): Promise<void>;
  cles(): Promise<string[]>;
  oublier(cle: string): Promise<void>;
};

const BASE = "ir-couple";
const OBJETS = "zones";

export function phraseImageIndisponible(): string {
  return "L'image de cette zone n'est plus disponible.";
}

export function texteAlternatifZone(zone: Pick<ZoneConservable, "page" | "bloc">, document: string): string {
  return `L'image montre la ligne « ${zone.bloc} », page ${zone.page}, sur ${document}.`;
}

export function cleZone(zone: Pick<ZoneConservable, "origine" | "page" | "libelle">): string {
  return `${zone.origine}:${zone.page}:${zone.libelle}`;
}

/** Enregistre l'image de chaque zone qui a des coordonnées. Une écriture refusée n'interrompt pas les autres. */
export async function conserverImages<T extends ZoneConservable>(
  magasin: MagasinImages,
  zones: T[],
  rendre: (zone: T) => Promise<string | null>,
): Promise<void> {
  for (const zone of zones) {
    if (!zone.zone) {
      continue;
    }
    try {
      const image = await rendre(zone);
      if (image) {
        await magasin.ecrire(cleZone(zone), image);
      }
    } catch {
      // Une image manquante n'empêche pas de garder les autres, ni de continuer la simulation.
    }
  }
}

export async function imageConservee(magasin: MagasinImages, zone: ZoneConservable): Promise<string | null> {
  try {
    return await magasin.lire(cleZone(zone));
  } catch {
    return null;
  }
}

export async function oublierImages(magasin: MagasinImages): Promise<void> {
  try {
    for (const cle of await magasin.cles()) {
      await magasin.oublier(cle);
    }
  } catch {
    // Effacer les images ne doit pas empêcher de supprimer la simulation.
  }
}

/** Les images d'une seule simulation, dans le magasin commun. */
export function imagesDe(magasin: MagasinImages, id: string): MagasinImages {
  const prefixe = `${id}/`;
  return {
    lire: (cle) => magasin.lire(prefixe + cle),
    ecrire: (cle, image) => magasin.ecrire(prefixe + cle, image),
    cles: async () =>
      (await magasin.cles()).filter((cle) => cle.startsWith(prefixe)).map((cle) => cle.slice(prefixe.length)),
    oublier: (cle) => magasin.oublier(prefixe + cle),
  };
}

/** Rend faux si une image n'a pas pu être copiée. */
export async function copierImages(source: MagasinImages, cible: MagasinImages): Promise<boolean> {
  try {
    for (const cle of await source.cles()) {
      const image = await source.lire(cle);
      if (image) {
        await cible.ecrire(cle, image);
      }
    }
    return true;
  } catch {
    // Une copie sans images reste utilisable : l'écran dit que l'image n'est plus disponible.
    return false;
  }
}

/**
 * La version précédente de l'outil gardait les images d'une seule simulation, sans dire laquelle.
 * Sans simulation à qui les rattacher, elles sont retirées. Rend faux s'il faut réessayer.
 */
export async function rattacherImagesAnciennes(magasin: MagasinImages, id: string | null): Promise<boolean> {
  const anciennes: MagasinImages = {
    ...magasin,
    cles: async () => (await magasin.cles()).filter((cle) => /^(avis|declaration):/.test(cle)),
  };
  const rattachees = id === null || (await copierImages(anciennes, imagesDe(magasin, id)));
  if (rattachees) {
    await oublierImages(anciennes);
  }
  return rattachees;
}

/** Les zones d'où viennent ces lignes. Une zone que plusieurs lignes partagent n'y figure qu'une fois. */
export function sourcesDesLignes(lignes: PosteSocial[]): ValeurLue[] {
  const sources = lignes.flatMap((ligne) => ligne.lu ?? ligne.revenu?.source ?? []);
  return [...new Map(sources.map((source) => [cleZone(source), source])).values()];
}

/**
 * N'enregistre les images que d'un dépôt accepté, pour l'origine de ce fichier.
 * Les octets ne sont pas conservés : le rendu a lieu pendant l'appel.
 */
export async function conserverImagesDuDepot(
  depot: Depot,
  origine: Origine,
  octets: Uint8Array,
  magasin: MagasinImages,
  rendre: (octets: Uint8Array, source: ValeurLue) => Promise<string | null>,
): Promise<void> {
  if (!("saisie" in depot)) {
    return;
  }
  // Une seule copie pour tout le dépôt : le rendu la reconnaît, et n'ouvre le document qu'une fois.
  const copie = octets.slice();
  await conserverImages(
    magasin,
    [
      ...depot.saisie.lues,
      ...sourcesDesLignes([
        ...depot.saisie.capitauxMobiliersPostes,
        ...depot.saisie.postes,
        ...depot.saisie.lignesOrigine.capitauxMobiliers,
        ...depot.saisie.lignesOrigine.sociaux,
      ]),
    ].filter((valeur) => valeur.origine === origine),
    (zone) => rendre(copie, zone),
  );
}

/** Magasin du navigateur. Sans base disponible, les lectures reviennent vides et les écritures échouent. */
export function magasinDuNavigateur(base: IDBFactory | undefined = baseDuNavigateur()): MagasinImages {
  if (!base) {
    return {
      async lire() {
        return null;
      },
      async ecrire() {
        throw new Error("Les images ne peuvent pas être conservées sur cet ordinateur.");
      },
      async cles() {
        return [];
      },
      async oublier() {
        return undefined;
      },
    };
  }
  return {
    lire: (cle) => avecMagasin(base, "readonly", (store) => store.get(cle)).then((image) => image ?? null),
    ecrire: (cle, image) => avecMagasin(base, "readwrite", (store) => store.put(image, cle)).then(() => undefined),
    cles: () => avecMagasin(base, "readonly", (store) => store.getAllKeys()).then((cles) => cles.map(String)),
    oublier: (cle) => avecMagasin(base, "readwrite", (store) => store.delete(cle)).then(() => undefined),
  };
}

function baseDuNavigateur(): IDBFactory | undefined {
  return typeof indexedDB === "undefined" ? undefined : indexedDB;
}

function ouvrir(base: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const requete = base.open(BASE, 1);
    requete.onupgradeneeded = () => {
      if (!requete.result.objectStoreNames.contains(OBJETS)) {
        requete.result.createObjectStore(OBJETS);
      }
    };
    requete.onsuccess = () => resolve(requete.result);
    requete.onerror = () => reject(requete.error ?? new Error("ouverture"));
  });
}

function avecMagasin<T>(base: IDBFactory, mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return ouvrir(base).then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction(OBJETS, mode);
        const requete = action(transaction.objectStore(OBJETS));
        requete.onsuccess = () => resolve(requete.result);
        requete.onerror = () => reject(requete.error ?? new Error("image"));
        transaction.oncomplete = () => db.close();
        transaction.onerror = () => db.close();
      }),
  );
}
