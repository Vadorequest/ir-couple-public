import { formaterEuros } from "@/repartition/euros";

export type LectureCitee = { libelle: string; valeur: number; page: number; bloc: string };

export type ChampCite = { libelle: string; montant: number };

export type TermeCite = { libelle: string; montant: number };

export type Origine =
  | { sorte: "zone" }
  | { sorte: "justification"; termes: TermeCite[] }
  | { sorte: "champ"; libelle: string }
  | { sorte: "rien" };

/** Ce qu'un chiffre cité dans une phrase peut ouvrir. Une valeur lue prime sur une somme, qui prime sur un champ. */
export function origineDe(demande: {
  montant: number;
  lecture?: LectureCitee | null;
  termes?: TermeCite[] | null;
  champ?: ChampCite | null;
  exclu?: boolean;
}): Origine {
  if (demande.exclu) {
    return { sorte: "rien" };
  }
  if (demande.lecture && demande.lecture.valeur === demande.montant) {
    return { sorte: "zone" };
  }
  const termes = demande.termes ?? [];
  if (termes.length >= 2 && termes.reduce((somme, terme) => somme + terme.montant, 0) === demande.montant) {
    return { sorte: "justification", termes };
  }
  if (demande.champ && demande.champ.montant === demande.montant) {
    return { sorte: "champ", libelle: demande.champ.libelle };
  }
  return { sorte: "rien" };
}

export type VoletOuvert = { id: string; parent: string | null };

/** Ajoute un volet sans fermer ceux qui sont déjà ouverts. */
export function ouvrirVolet(
  ouverts: readonly VoletOuvert[],
  id: string,
  parent: string | null,
): VoletOuvert[] {
  if (ouverts.some((volet) => volet.id === id)) {
    return [...ouverts];
  }
  return [...ouverts, { id, parent }];
}

/** Ferme ce volet et ceux qui en descendent. Le volet d'où il vient reste ouvert. */
export function fermerVolet(ouverts: readonly VoletOuvert[], id: string): VoletOuvert[] {
  const partis = new Set<string>([id]);
  let grandi = true;
  while (grandi) {
    grandi = false;
    for (const volet of ouverts) {
      if (volet.parent !== null && partis.has(volet.parent) && !partis.has(volet.id)) {
        partis.add(volet.id);
        grandi = true;
      }
    }
  }
  return ouverts.filter((volet) => !partis.has(volet.id));
}

export function fermerTousLesVolets(ouverts: readonly VoletOuvert[]): VoletOuvert[] {
  void ouverts;
  return [];
}

export function decouperPhrase<T extends LectureCitee>(
  texte: string,
  lectures: readonly T[],
): ({ genre: "texte"; texte: string } | { genre: "chiffre"; lecture: T })[] {
  const sansProvenance = texte.replace(/ \(lu sur [^)]*\)/g, "");
  const parMontant = new Map<string, T[]>();
  for (const lecture of lectures) {
    const affiche = formaterEuros(lecture.valeur);
    parMontant.set(affiche, [...(parMontant.get(affiche) ?? []), lecture]);
  }
  const uniques = [...parMontant.entries()]
    .filter(([, groupe]) => groupe.length === 1)
    .sort(([a], [b]) => b.length - a.length);
  let morceaux: ({ genre: "texte"; texte: string } | { genre: "chiffre"; lecture: T })[] = [
    { genre: "texte", texte: sansProvenance },
  ];
  for (const [affiche, groupe] of uniques) {
    const suivant: ({ genre: "texte"; texte: string } | { genre: "chiffre"; lecture: T })[] = [];
    for (const morceau of morceaux) {
      if (morceau.genre !== "texte" || !morceau.texte.includes(affiche)) {
        suivant.push(morceau);
        continue;
      }
      const parts = morceau.texte.split(affiche);
      parts.forEach((part, index) => {
        if (part) {
          suivant.push({ genre: "texte", texte: part });
        }
        if (index < parts.length - 1) {
          suivant.push({ genre: "chiffre", lecture: groupe[0] });
        }
      });
    }
    morceaux = suivant;
  }
  return morceaux;
}

/** Découpe une phrase sur les sommes ou les différences nommées, quand le montant n'apparaît qu'une fois. */
export function decouperSommes<T extends { montant: number }>(
  texte: string,
  sommes: readonly T[],
): ({ genre: "texte"; texte: string } | { genre: "somme"; somme: T })[] {
  const parMontant = new Map<string, T[]>();
  for (const somme of sommes) {
    const affiche = formaterEuros(somme.montant);
    if (!texte.includes(affiche)) {
      continue;
    }
    parMontant.set(affiche, [...(parMontant.get(affiche) ?? []), somme]);
  }
  const uniques = [...parMontant.entries()]
    .filter(([, groupe]) => groupe.length === 1)
    .sort(([a], [b]) => b.length - a.length);
  let morceaux: ({ genre: "texte"; texte: string } | { genre: "somme"; somme: T })[] = [
    { genre: "texte", texte },
  ];
  for (const [affiche, groupe] of uniques) {
    const suivant: ({ genre: "texte"; texte: string } | { genre: "somme"; somme: T })[] = [];
    for (const morceau of morceaux) {
      if (morceau.genre !== "texte" || !morceau.texte.includes(affiche)) {
        suivant.push(morceau);
        continue;
      }
      const parts = morceau.texte.split(affiche);
      parts.forEach((part, index) => {
        if (part) {
          suivant.push({ genre: "texte", texte: part });
        }
        if (index < parts.length - 1) {
          suivant.push({ genre: "somme", somme: groupe[0] });
        }
      });
    }
    morceaux = suivant;
  }
  return morceaux;
}
