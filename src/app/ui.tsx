"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { formaterEuros } from "@/repartition/euros";
import { phraseImageIndisponible, texteAlternatifZone } from "@/parcours/imagesZones";
import {
  fermerTousLesVolets,
  fermerVolet,
  decouperPhrase,
  origineDe,
  ouvrirVolet,
  type ChampCite,
  type VoletOuvert,
} from "@/parcours/origine";
import { controlerRepartition } from "@/parcours/parcours";
import { lireEuros, type Cible, type Paire, type ValeurLue } from "@/parcours/saisie";

/* Blocs de mise en page */

/** Une barre et son pourcentage. */
export function Jauge({ libelle, pourcentage }: { libelle: string; pourcentage: number }) {
  return (
    <span className="flex flex-1 items-center gap-3 text-sm">
      <span className="text-stone-600">{libelle}</span>
      <span aria-hidden="true" className="h-2 flex-1 overflow-hidden rounded-full bg-stone-200">
        <span className="block h-full rounded-full bg-accent transition-all" style={{ width: `${pourcentage}%` }} />
      </span>
      <span className="w-12 text-right font-medium tabular-nums text-stone-800">{pourcentage} %</span>
    </span>
  );
}

/** Le bouton qui montre ou masque un bloc. L'écran garde l'état, pour le retrouver après être allé ailleurs. */
export function BoutonReplier({
  ouvert,
  basculer,
  controle,
  children,
}: {
  ouvert: boolean;
  basculer: () => void;
  /** Identifiant du bloc montré ou masqué. */
  controle: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-expanded={ouvert}
      aria-controls={controle}
      onClick={basculer}
      className="inline-flex items-center gap-1.5 self-start text-left text-sm font-medium text-accent"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        className={`h-4 w-4 shrink-0 fill-none stroke-current stroke-2 transition-transform ${ouvert ? "rotate-90" : ""}`}
      >
        <path d="M6 3l5 5-5 5" />
      </svg>
      <span className="underline underline-offset-2">{children}</span>
    </button>
  );
}

export function Carte({ children }: { children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
      {children}
    </section>
  );
}

export function Titre({ children }: { children: ReactNode }) {
  return <h2 className="text-xl font-semibold tracking-tight text-stone-900">{children}</h2>;
}

export function Texte({ children }: { children: ReactNode }) {
  return <p className="text-[15px] leading-7 text-stone-700">{children}</p>;
}

/**
 * La couleur dit la nature du texte : bleu pour une information que les documents
 * ne donnent pas, vert pour un contrôle réussi, ambre pour ce qui est à vérifier ou à compléter.
 */
export function Encadre({
  ton = "info",
  titre,
  children,
}: {
  ton?: "info" | "attention" | "ok";
  titre?: ReactNode;
  children: ReactNode;
}) {
  const couleurs = {
    info: "border-info/30 bg-info-soft text-info",
    attention: "border-amber-300 bg-amber-50 text-amber-950",
    ok: "border-accent/30 bg-accent-soft text-accent",
  }[ton];
  return (
    <div className={`rounded-xl border px-4 py-3 text-sm leading-6 ${couleurs}`}>
      {titre ? <p className="font-semibold">{titre}</p> : null}
      <div className="flex flex-col gap-1">{children}</div>
    </div>
  );
}

/** Les deux déclarants côte à côte, déclarant 1 à gauche, comme sur l'avis. */
export function Colonnes({
  prenoms,
  children,
}: {
  prenoms: Paire<string>;
  children: (index: 0 | 1) => ReactNode;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {([0, 1] as const).map((index) => (
        <div key={index} className="flex flex-col overflow-hidden rounded-2xl border border-stone-200">
          <p className="flex items-baseline justify-between gap-2 bg-stone-50 px-4 py-2 text-sm">
            <span className="font-semibold text-stone-900">{prenoms[index]}</span>
            {prenoms[index] !== `Déclarant ${index + 1}` ? (
              <span className="text-stone-500">déclarant {index + 1}</span>
            ) : null}
          </p>
          <div className="flex flex-col gap-4 p-4">{children(index)}</div>
        </div>
      ))}
    </div>
  );
}

export function Barre({
  retour,
  continuer,
  libelle = "Continuer",
  blocage,
}: {
  retour?: () => void;
  continuer?: () => void;
  libelle?: string;
  blocage?: string | null;
}) {
  return (
    <div className="flex flex-col gap-2 border-t border-stone-100 pt-4">
      <div className="flex items-center gap-3">
        {retour ? (
          <button
            type="button"
            onClick={retour}
            className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm text-stone-800 hover:bg-stone-50"
          >
            Retour
          </button>
        ) : null}
        {continuer ? (
          <button
            type="button"
            onClick={continuer}
            disabled={Boolean(blocage)}
            className="ml-auto rounded-lg bg-accent px-5 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-40"
          >
            {libelle}
          </button>
        ) : null}
      </div>
      {blocage ? <p className="text-right text-sm font-medium text-amber-800">{blocage}</p> : null}
    </div>
  );
}

/** Un geste qui efface : le premier clic pose la question, le second agit. */
export function AvecConfirmation({
  libelle,
  question,
  confirmer,
}: {
  libelle: string;
  question: string;
  confirmer: () => void;
}) {
  const [demande, setDemande] = useState(false);
  if (!demande) {
    return (
      <button
        type="button"
        onClick={() => setDemande(true)}
        className="self-start text-sm text-stone-500 underline underline-offset-2"
      >
        {libelle}
      </button>
    );
  }
  return (
    <div role="group" aria-label={libelle} className="flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm leading-6 text-amber-950">
      <p>{question}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={confirmer} className="rounded-lg bg-amber-800 px-3 py-1 font-medium text-white">
          {libelle}
        </button>
        <button
          type="button"
          onClick={() => setDemande(false)}
          className="rounded-lg border border-amber-300 bg-white px-3 py-1"
        >
          Annuler
        </button>
      </div>
    </div>
  );
}

export function Choix({
  actif,
  onClick,
  children,
  petit,
}: {
  actif: boolean;
  onClick: () => void;
  children: ReactNode;
  petit?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={actif}
      className={`rounded-xl border text-left text-sm transition-colors ${petit ? "px-3 py-1.5" : "px-4 py-3"} ${
        actif
          ? "border-accent bg-accent text-white"
          : "border-stone-300 bg-white text-stone-900 hover:border-accent/60"
      }`}
    >
      {children}
    </button>
  );
}

/** Une aide repliée : où trouver la valeur, ce qu'elle veut dire. */
export function Aide({
  children,
  titre = "Où le trouver, à quoi cela correspond",
}: {
  children: ReactNode;
  titre?: string;
}) {
  return (
    <details className="group text-sm text-stone-600">
      <summary className="inline-flex list-none items-center gap-1 text-accent underline decoration-dotted underline-offset-4">
        <span aria-hidden="true">ⓘ</span> {titre}
      </summary>
      <div className="mt-2 flex flex-col gap-1 rounded-lg bg-stone-50 px-3 py-2 leading-6">{children}</div>
    </details>
  );
}

/* Provenance d'une valeur lue */

export type ContexteSource = {
  nomDocument: (source: ValeurLue) => string;
  image: (source: ValeurLue) => Promise<string | null>;
};

export function Source({ source, contexte }: { source: ValeurLue; contexte: ContexteSource }) {
  const [image, setImage] = useState<string | null | undefined>(undefined);
  const [ouverte, setOuverte] = useState(false);
  const capture = source.zone !== null;
  return (
    <div className="text-xs leading-5 text-stone-500">
      <span>
        Lu sur {contexte.nomDocument(source)}, page {source.page}, ligne « {source.bloc} ».
      </span>
      {capture ? (
        <>
          {" "}
          <button
            type="button"
            className="text-accent underline underline-offset-2"
            onClick={async () => {
              // Une image absente est redemandée : elle peut encore être en préparation juste après le dépôt.
              if (!ouverte && !image) {
                setImage(await contexte.image(source));
              }
              setOuverte(!ouverte);
            }}
          >
            {ouverte ? "Masquer" : "Voir sur le document"}
          </button>
          {ouverte ? (
            image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image}
                alt={texteAlternatifZone(source, contexte.nomDocument(source))}
                className="mt-2 max-w-full rounded border border-stone-200"
              />
            ) : (
              <span className="block">{phraseImageIndisponible()}</span>
            )
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/* Champs */

export function ChampEuros({
  label,
  valeur,
  onChange,
  lu,
  contexte,
  caseFiscale,
  vide,
  negatif,
  unite = "€",
  pas = 1,
  aide,
}: {
  label: string;
  valeur: number | null;
  onChange: (valeur: number | null) => void;
  lu?: ValeurLue;
  contexte: ContexteSource;
  caseFiscale?: string;
  /** Autorise un champ vide (valeur null) : sinon un champ vide vaut 0. */
  vide?: boolean;
  negatif?: boolean;
  unite?: string;
  pas?: number;
  aide?: ReactNode;
}) {
  const modifie = lu !== undefined && valeur !== lu.valeur;
  return (
    <div className="flex flex-col gap-1.5">
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-stone-900">
          {label}
          {caseFiscale ? <span className="ml-2 font-normal text-stone-500">case {caseFiscale}</span> : null}
        </span>
        <span className="flex max-w-xs items-center rounded-lg border border-stone-300 bg-white focus-within:border-accent">
          <input
            className="w-full rounded-lg border-0 bg-transparent px-3 py-2 text-right tabular-nums outline-none"
            type="number"
            inputMode="decimal"
            min={negatif ? undefined : 0}
            step={pas}
            value={valeur ?? ""}
            onChange={(event) => {
              const texte = event.target.value;
              if (texte === "") {
                onChange(vide ? null : 0);
                return;
              }
              const nombre = Number(texte);
              onChange(Number.isFinite(nombre) ? nombre : 0);
            }}
          />
          <span className="pr-3 text-stone-500">{unite}</span>
        </span>
      </label>
      {modifie && lu ? (
        <p className="text-xs text-amber-800">
          Montant du document : {unite === "€" ? formaterEuros(lu.valeur) : lu.valeur.toLocaleString("fr-FR")}. Vous
          l&apos;avez modifié.{" "}
          <button type="button" className="underline underline-offset-2" onClick={() => onChange(lu.valeur)}>
            Revenir au montant du document
          </button>
        </p>
      ) : null}
      {lu ? <Source source={lu} contexte={contexte} /> : null}
      {aide ? <Aide>{aide}</Aide> : null}
    </div>
  );
}

/** Une ligne lue sur un document pour une part, avec le montant d'origine si elle a été modifiée. */
export function SourcePart({ source, texte, contexte }: { source: ValeurLue; texte: string; contexte: ContexteSource }) {
  const modifiee = texte.trim() !== "" && lireEuros(texte) !== source.valeur;
  return (
    <>
      {modifiee ? (
        <p className="text-xs text-amber-800">
          Montant du document : {formaterEuros(source.valeur)}. Vous l&apos;avez modifié.
        </p>
      ) : null}
      <Source source={source} contexte={contexte} />
    </>
  );
}

/** Attribuer un montant aux deux déclarants : actions rapides, saisie libre, reste à répartir en direct. */
export function Repartition({
  total,
  parts,
  onChange,
  prenoms,
  sources,
  contexte,
}: {
  total: number;
  parts: Paire<string>;
  onChange: (parts: Paire<string>) => void;
  prenoms: Paire<string>;
  /** Lignes de la déclaration qui donnent la part de chacun. */
  sources?: Paire<ValeurLue | undefined> | null;
  contexte: ContexteSource;
}) {
  const controle = controlerRepartition(parts, total);
  const rapide = (cible: Cible) => {
    if (cible === "moitie") {
      const gauche = Math.ceil(total / 2);
      onChange([String(gauche), String(total - gauche)]);
    } else {
      onChange(cible === 0 ? [String(total), "0"] : ["0", String(total)]);
    }
  };
  const actif = (cible: Cible) => {
    const [gauche, droite] = controle.valeurs;
    if (!controle.valide || total === 0) return false;
    if (cible === "moitie") return Math.abs(gauche - droite) <= 1 && parts[0] !== "";
    return cible === 0 ? gauche === total && parts[0] !== "" : droite === total && parts[1] !== "";
  };
  if (total === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-stone-50/60 p-4">
      <p className="text-sm font-medium text-stone-900">À qui revient ce montant ?</p>
      <div className="flex flex-wrap gap-2">
        <Choix petit actif={actif(0)} onClick={() => rapide(0)}>
          Tout à {prenoms[0]}
        </Choix>
        <Choix petit actif={actif(1)} onClick={() => rapide(1)}>
          Tout à {prenoms[1]}
        </Choix>
        <Choix petit actif={actif("moitie")} onClick={() => rapide("moitie")}>
          Moitié chacun
        </Choix>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {([0, 1] as const).map((index) => (
          <div key={index} className="flex min-w-0 flex-col gap-1.5">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">{prenoms[index]}</span>
              <span className="flex items-center rounded-lg border border-stone-300 bg-white focus-within:border-accent">
                <input
                  className="w-full rounded-lg border-0 bg-transparent px-3 py-2 text-right tabular-nums outline-none"
                  inputMode="numeric"
                  placeholder="0"
                  value={parts[index]}
                  onChange={(event) => {
                    const copie: Paire<string> = [parts[0], parts[1]];
                    copie[index] = event.target.value;
                    onChange(copie);
                  }}
                />
                <span className="pr-3 text-stone-500">€</span>
              </span>
            </label>
            {sources?.[index] ? (
              <SourcePart source={sources[index]} texte={parts[index]} contexte={contexte} />
            ) : null}
          </div>
        ))}
      </div>
      <Reste reste={controle.reste} />
    </div>
  );
}

export function Reste({ reste }: { reste: number }) {
  if (Number.isNaN(reste)) {
    return <p className="text-sm font-medium text-amber-800">Indiquez des montants en euros entiers.</p>;
  }
  if (reste === 0) {
    return <p className="text-sm font-medium text-accent">✓ Tout est réparti.</p>;
  }
  return (
    <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-950">
      {reste > 0 ? `Reste à répartir : ${formaterEuros(reste)}` : `C'est ${formaterEuros(-reste)} de trop.`}
    </p>
  );
}

type LigneCalcul = {
  libelle: string;
  montant: number;
  signe: "+" | "−";
  lu?: ValeurLue;
  aide?: ReactNode;
  /** Ce que l'on sait de la part de chaque déclarant dans ce montant. */
  detail?: ReactNode;
};

/** Un contrôle A − B = C, et s'il tombe juste. Chaque montant lu indique sa provenance. */
export function Calcul({
  lignes,
  resultat,
  attendu,
  contexte,
}: {
  lignes: LigneCalcul[];
  resultat: { libelle: string; montant: number; lu?: ValeurLue; aide?: ReactNode };
  attendu: number;
  contexte?: ContexteSource;
}) {
  const juste = Math.abs(attendu - resultat.montant) <= 1;
  const provenance = (lu?: ValeurLue, aide?: ReactNode) =>
    lu || aide ? (
      <div className="flex flex-col gap-1 px-3 pb-2">
        {lu && contexte ? <Source source={lu} contexte={contexte} /> : null}
        {aide ? <Aide>{aide}</Aide> : null}
      </div>
    ) : null;
  return (
    <div className="rounded-xl border border-stone-200 text-sm">
      <table className="w-full">
        <tbody>
          {lignes.map((ligne, position) => (
            <tr key={ligne.libelle}>
              <td className="p-0" colSpan={2}>
                <div className="flex justify-between gap-3 px-3 py-1.5 text-stone-600">
                  <span>
                    {ligne.signe === "−" ? "− " : position > 0 ? "+ " : ""}
                    {ligne.libelle}
                  </span>
                  <span className="tabular-nums text-stone-900">{formaterEuros(ligne.montant)}</span>
                </div>
                {provenance(ligne.lu, ligne.aide)}
                {ligne.detail ? <div className="px-3 pb-2">{ligne.detail}</div> : null}
              </td>
            </tr>
          ))}
          <tr className="border-t border-stone-200 font-medium">
            <td className="p-0" colSpan={2}>
              <div className="flex justify-between gap-3 px-3 py-1.5">
                <span>= {resultat.libelle}</span>
                <span className="tabular-nums">{formaterEuros(attendu)}</span>
              </div>
              {provenance(resultat.lu, resultat.aide)}
            </td>
          </tr>
        </tbody>
      </table>
      <p className={`border-t border-stone-200 px-3 py-1.5 text-xs ${juste ? "text-accent" : "font-medium text-amber-800"}`}>
        {juste
          ? "✓ Le calcul tombe juste avec le montant retenu."
          : `Le montant retenu est de ${formaterEuros(resultat.montant)} : il ne correspond pas à ce calcul. Vérifiez-le.`}
      </p>
    </div>
  );
}

export function lireEntier(texte: string): number {
  return lireEuros(texte) ?? 0;
}

/* Origine d'un chiffre cité */

type Pile = {
  ouverts: readonly VoletOuvert[];
  basculer: (id: string, parent: string | null) => void;
  fermer: (id: string) => void;
};

const PileContexte = createContext<Pile | null>(null);

export function PileVolets({ children }: { children: ReactNode }) {
  const [ouverts, setOuverts] = useState<VoletOuvert[]>([]);
  useEffect(() => {
    function surClic(event: MouseEvent) {
      const cible = event.target;
      if (!(cible instanceof Element)) {
        return;
      }
      if (cible.closest("[data-volet], [data-origine]")) {
        return;
      }
      setOuverts((courants) => fermerTousLesVolets(courants));
    }
    document.addEventListener("mousedown", surClic);
    return () => document.removeEventListener("mousedown", surClic);
  }, []);
  const pile: Pile = {
    ouverts,
    basculer(id, parent) {
      setOuverts((courants) =>
        courants.some((volet) => volet.id === id) ? fermerVolet(courants, id) : ouvrirVolet(courants, id, parent),
      );
    },
    fermer(id) {
      setOuverts((courants) => fermerVolet(courants, id));
    },
  };
  return <PileContexte.Provider value={pile}>{children}</PileContexte.Provider>;
}

function ImageDeLaZone({ source, contexte }: { source: ValeurLue; contexte: ContexteSource }) {
  const [image, setImage] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let vivant = true;
    void contexte.image(source).then((resultat) => {
      if (vivant) {
        setImage(resultat);
      }
    });
    return () => {
      vivant = false;
    };
  }, [contexte, source]);
  if (source.zone === null) {
    return null;
  }
  if (image === undefined) {
    return null;
  }
  if (!image) {
    return <span className="block">{phraseImageIndisponible()}</span>;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image}
      alt={texteAlternatifZone(source, contexte.nomDocument(source))}
      className="mt-2 max-w-full rounded border border-stone-200"
    />
  );
}

export function ChiffreCite({
  id,
  parent = null,
  montant,
  lecture,
  termes,
  champ,
  exclu,
  contexte,
  complement,
  fin,
  children,
}: {
  id: string;
  parent?: string | null;
  montant: number;
  lecture?: ValeurLue | null;
  termes?: { id: string; libelle: string; montant: number; lecture?: ValeurLue | null; champ?: ChampCite | null; termes?: { id: string; libelle: string; montant: number; lecture?: ValeurLue | null }[] }[];
  champ?: ChampCite | null;
  exclu?: boolean;
  contexte: ContexteSource;
  complement?: string;
  /** Ponctuation qui suit le montant : elle reste collée à lui, avant le volet qui s'ouvre en dessous. */
  fin?: string;
  children: ReactNode;
}) {
  const pile = useContext(PileContexte);
  const origine = origineDe({
    montant,
    lecture,
    termes: termes?.map((terme) => ({ libelle: terme.libelle, montant: terme.montant })),
    champ,
    exclu,
  });
  if (!pile || origine.sorte === "rien") {
    return (
      <>
        {children}
        {fin}
      </>
    );
  }
  const ouvert = pile.ouverts.some((volet) => volet.id === id);
  const entete =
    origine.sorte === "zone" && lecture
      ? `Ce montant est lu sur ${contexte.nomDocument(lecture)}, page ${lecture.page}, ligne « ${lecture.bloc} ».`
      : origine.sorte === "champ"
        ? `Vous avez indiqué ce montant pour « ${origine.libelle} ».`
        : origine.sorte === "justification" && origine.termes.some((terme) => terme.montant < 0)
          ? "Ce montant se calcule à partir de ces montants."
          : "C'est la somme de ces montants.";
  return (
    <span>
      {children}
      {fin}{" "}
      <button
        type="button"
        data-origine=""
        aria-expanded={ouvert}
        aria-label={`Voir l'origine de ${typeof children === "string" ? children : "ce montant"}`}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-stone-300 text-[10px] leading-none text-stone-500"
        onClick={() => pile.basculer(id, parent)}
      >
        <span aria-hidden="true">ⓘ</span>
      </button>
      {ouvert ? (
        <span
          data-volet=""
          className="my-2 flex flex-col gap-1 rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs leading-5 text-stone-600"
        >
          <span className="flex items-start justify-between gap-3">
            <span>{entete}</span>
            <button type="button" className="text-sm text-stone-500" aria-label="Fermer" onClick={() => pile.fermer(id)}>
              ×
            </button>
          </span>
          {origine.sorte === "justification" && termes
            ? termes.map((terme) => (
                <span key={terme.id}>
                  {terme.montant < 0 ? "On retire " : "On ajoute "}
                  <ChiffreCite
                    id={terme.id}
                    parent={id}
                    montant={Math.abs(terme.montant)}
                    lecture={
                      terme.lecture && terme.lecture.valeur === Math.abs(terme.montant) ? terme.lecture : null
                    }
                    termes={terme.termes}
                    champ={
                      terme.termes
                        ? null
                        : terme.champ
                          ? { libelle: terme.champ.libelle, montant: Math.abs(terme.montant) }
                          : { libelle: terme.libelle, montant: Math.abs(terme.montant) }
                    }
                    contexte={contexte}
                  >
                    {formaterEuros(Math.abs(terme.montant))}
                  </ChiffreCite>
                  {` au titre de « ${terme.libelle} ».`}
                </span>
              ))
            : null}
          {complement ? <span>{complement}</span> : null}
          {origine.sorte === "zone" && lecture ? <ImageDeLaZone source={lecture} contexte={contexte} /> : null}
        </span>
      ) : null}
    </span>
  );
}

/** Vrai si ce morceau n'est que le point qui termine la phrase : le montant qui précède le porte. */
export function pointFinal(morceaux: readonly { genre: string; texte?: string }[], index: number): boolean {
  const morceau = morceaux[index];
  return index > 0 && morceau?.genre === "texte" && morceau.texte === "." && morceaux[index - 1].genre !== "texte";
}

export function PhraseCitee({
  texte,
  lectures,
  contexte,
}: {
  texte: string;
  lectures: readonly ValeurLue[];
  contexte: ContexteSource;
}) {
  const morceaux = decouperPhrase(texte, lectures);
  return (
    <>
      {morceaux.map((morceau, index) =>
        morceau.genre === "texte" ? (
          pointFinal(morceaux, index) ? null : <span key={index}>{morceau.texte}</span>
        ) : (
          <ChiffreCite
            key={`${morceau.lecture.libelle}-${index}`}
            id={`${morceau.lecture.libelle}-${index}`}
            montant={morceau.lecture.valeur}
            lecture={morceau.lecture}
            contexte={contexte}
            fin={pointFinal(morceaux, index + 1) ? "." : undefined}
          >
            {formaterEuros(morceau.lecture.valeur)}
          </ChiffreCite>
        ),
      )}
    </>
  );
}
