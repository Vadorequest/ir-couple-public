import { cleZone, imageConservee, imagesDe, type MagasinImages } from "./imagesZones";
import { transformerSources } from "./lien";
import type { Saisie, ValeurLue } from "./saisie";
import type { Simulation } from "./simulations";

/** L'image d'une ligne lue, avec sa place dans le document : le lien retire cette place, et l'image n'aurait plus de bouton. */
export type ImagePartagee = { cle: string; zone: NonNullable<ValeurLue["zone"]>; image: string };

/** Les images de chaque simulation du partage, au même rang que dans le lien. */
export type ImagesPartagees = ImagePartagee[][];

export type ImagesLues = { images: ImagesPartagees; abimees: boolean };

/** À augmenter si la forme des images change : une page plus ancienne les laisse alors de côté. */
const VERSION_IMAGES = 1;
const PREFIXE = "images=";
/** Seule une image écrite dans le fichier est acceptée : rien ne peut être chargé depuis une adresse. */
const PNG = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/;

/** Les images des lignes que ces simulations citent encore. Une image absente est laissée de côté. */
export function imagesAPartager(magasin: MagasinImages, simulations: readonly Simulation[]): Promise<ImagesPartagees> {
  return Promise.all(
    simulations.map(async ({ id, saisie }) => {
      const images = await Promise.all(
        sourcesDe(saisie).map(async (source) => {
          const image = source.zone && (await imageConservee(imagesDe(magasin, id), source));
          return source.zone && image ? [{ cle: cleZone(source), zone: source.zone, image }] : [];
        }),
      );
      return images.flat();
    }),
  );
}

/** Le lien vient en premier : une ancienne page le trouve, et reprend les simulations sans leurs images. */
export function texteDuFichier(lien: string, images: ImagesPartagees): string {
  return images.some((liste) => liste.length > 0) ? `${lien}\n\n${PREFIXE}${VERSION_IMAGES}.${JSON.stringify(images)}\n` : lien;
}

export function imagesDuFichier(texte: string): ImagesLues {
  const debut = texte.indexOf(`\n${PREFIXE}`);
  if (debut === -1) {
    return { images: [], abimees: false };
  }
  const corps = texte.slice(debut + 1 + PREFIXE.length);
  const version = `${VERSION_IMAGES}.`;
  try {
    const images: unknown = corps.startsWith(version) ? JSON.parse(corps.slice(version.length)) : null;
    if (Array.isArray(images) && images.every((liste) => Array.isArray(liste) && liste.every(estImage))) {
      return { images, abimees: false };
    }
  } catch {
    // Un fichier coupé garde ses simulations : le lien, au début, a son propre contrôle.
  }
  return { images: [], abimees: true };
}

function estImage(valeur: unknown): valeur is ImagePartagee {
  if (typeof valeur !== "object" || valeur === null) {
    return false;
  }
  const { cle, zone, image } = valeur as Partial<ImagePartagee>;
  return (
    typeof cle === "string" &&
    typeof image === "string" &&
    PNG.test(image) &&
    typeof zone === "object" &&
    zone !== null &&
    [zone.x, zone.y, zone.width, zone.height].every(Number.isFinite)
  );
}

/** Rend leur place aux lignes dont l'image est reçue. Une place déjà connue vient du document de ce navigateur : elle reste. */
export function remettreZones(saisie: Saisie, images: readonly ImagePartagee[]): Saisie {
  const zones = new Map(images.map(({ cle, zone }) => [cle, zone]));
  return transformerSources(saisie, (source) => ({ ...source, zone: source.zone ?? zones.get(cleZone(source)) ?? null }));
}

/** Range les images reçues, sans remplacer celles qui sont déjà là. Rend faux si le navigateur en refuse une. */
export async function rangerImages(magasin: MagasinImages, images: readonly ImagePartagee[]): Promise<boolean> {
  try {
    const presentes = new Set(await magasin.cles());
    for (const { cle, image } of images) {
      if (!presentes.has(cle)) {
        await magasin.ecrire(cle, image);
      }
    }
    return true;
  } catch {
    return false;
  }
}

/** Chaque ligne lue de la simulation, une seule fois. */
export function sourcesDe(saisie: Saisie): ValeurLue[] {
  const sources = new Map<string, ValeurLue>();
  transformerSources(saisie, (source) => {
    sources.set(cleZone(source), source);
    return source;
  });
  return [...sources.values()];
}
