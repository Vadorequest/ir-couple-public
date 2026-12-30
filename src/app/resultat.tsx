"use client";

import { useState } from "react";
import type { Anomalie } from "@/repartition/anomalies";
import { formaterEuros } from "@/repartition/euros";
import { phraseHorsSurcout, textesPartageBonus, type Explication } from "@/repartition/expliquer";
import { TITRES, type Etape } from "@/parcours/parcours";
import { decouperSommes } from "@/parcours/origine";
import type { Paire, ValeurLue } from "@/parcours/saisie";
import { appliquerChoixSurcout, type ChoixPartageBonus, type ChoixSurcout, type PartageBonus, type RepartitionRetenue } from "@/repartition/repartir";
import { Barre, Carte, ChiffreCite, Encadre, PhraseCitee, Texte, Titre, pointFinal, type ContexteSource } from "./ui";

const FICHE_DECOTE = "https://www.service-public.gouv.fr/particuliers/vosdroits/F34328";

export function Repartition({
  explication,
  anomalies,
  prenoms,
  choisir,
  surcout,
  impotHorsSurcout,
  exoneres,
  choisirSurcout,
  partageBonus,
  choisirPartageBonus,
  ouvrir,
  retour,
  continuer,
  lectures = [],
  source,
}: {
  explication: Explication;
  anomalies: Anomalie[];
  prenoms: Paire<string>;
  choisir: (methode: RepartitionRetenue) => void;
  surcout: { montant: number; parDeclarant: Paire<number>; applique: Paire<number>; choix: ChoixSurcout };
  /** Impôt que la méthode répartit encore quand le surcoût est attribué à part. */
  impotHorsSurcout: number;
  exoneres: Paire<number>;
  choisirSurcout: (choix: ChoixSurcout) => void;
  partageBonus: PartageBonus | null;
  choisirPartageBonus: (choix: ChoixPartageBonus) => void;
  ouvrir: (etape: Etape) => void;
  retour: () => void;
  continuer: () => void;
  lectures?: readonly ValeurLue[];
  source?: ContexteSource;
}) {
  const { retenue } = explication;
  return (
    <div className="flex flex-col gap-5">
      {anomalies.length > 0 ? (
        <Encadre
          ton="attention"
          titre={
            anomalies.every((anomalie) => anomalie.nature === "non-controle")
              ? "Cette répartition n'a pas pu être contrôlée"
              : "Cette répartition est peut-être fausse"
          }
        >
          {anomalies.some((anomalie) => anomalie.nature !== "non-controle") ? (
            <p>
              Certains montants ne sont pas encore calculés par l&apos;outil, ou ne tombent pas juste. La
              répartition ci-dessous reste un ordre de grandeur.
            </p>
          ) : null}
          <ul className="mt-1 flex flex-col gap-2">
            {anomalies.map((anomalie) => (
              <li key={anomalie.id}>
                <strong>{anomalie.titre}.</strong>{" "}
                {source ? (
                  <TexteAvecSommes
                    id={anomalie.id}
                    texte={anomalie.texte}
                    sommes={anomalie.sommes ?? []}
                    lectures={lectures.filter((lecture) => anomalie.lecturesCitees?.includes(lecture.libelle))}
                    toutesLesLectures={lectures}
                    source={source}
                  />
                ) : (
                  anomalie.texte
                )}
                {anomalie.etape ? (
                  <>
                    {" "}
                    <button
                      type="button"
                      className="underline underline-offset-2"
                      onClick={() => anomalie.etape && ouvrir(anomalie.etape)}
                    >
                      Revoir l&apos;étape {TITRES[anomalie.etape]}
                    </button>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </Encadre>
      ) : null}

      <section className="rounded-2xl bg-accent px-6 py-6 text-white shadow-sm">
        <p className="text-2xl font-semibold leading-snug tracking-tight">{retenue.phrase}</p>
        <p className="mt-1 text-sm text-white/80">selon {retenue.nom}</p>
        {retenue.rappelAnterieurs.length > 0 ? <p className="mt-3 leading-6">{retenue.rappelAnterieurs.join(" ")}</p> : null}
        {retenue.origineVersement ? <p className="mt-3 leading-6">{retenue.origineVersement}</p> : null}
      </section>

      <Encadre titre="Ce que la déclaration commune change">
        {explication.preambule.map((paragraphe) => (
          <p key={paragraphe}>
            {source ? <PhraseProvenance texte={paragraphe} lectures={lectures} source={source} /> : paragraphe}
          </p>
        ))}
        {explication.ecartDuALaDecote ? (
          <p>
            <a href={FICHE_DECOTE} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
              Comprendre le calcul de la décote sur Service Public
            </a>
            . Les montants de cette page sont ceux de l&apos;année la plus récente.
          </p>
        ) : null}
      </Encadre>

      {surcout.montant > 0 ? (
        <ChoixDuSurcout prenoms={prenoms} surcout={surcout} impotHorsSurcout={impotHorsSurcout} exoneres={exoneres} choisir={choisirSurcout} />
      ) : null}
      {partageBonus ? (
        <ChoixParticulier
          {...textesPartageBonus(prenoms, explication.horsCouple, partageBonus)}
          nom="choix-partage-bonus"
          choisi={partageBonus.choix}
          choisir={choisirPartageBonus}
        />
      ) : null}

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-stone-900">Trois façons de répartir l&apos;impôt</h2>
        <p className="text-sm leading-6 text-stone-600">
          Aucune n&apos;est la seule juste : chacune répond à une idée différente de l&apos;équité. Choisissez
          celle qui vous ressemble.
        </p>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        {explication.methodes.map((methode) => {
          const actif = methode.id === retenue.id;
          return (
            <article
              key={methode.id}
              className={`flex flex-col gap-3 rounded-2xl border p-4 ${
                actif ? "border-accent bg-white ring-2 ring-accent" : "border-stone-200 bg-white"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-stone-900">{methode.titre}</h3>
                {actif ? (
                  <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs text-white">choisie</span>
                ) : null}
              </div>
              <p className="text-lg font-semibold leading-snug text-accent">{methode.phrase}</p>
              {!actif && methode.rappelAnterieurs.length > 0 ? (
                <p className="text-sm leading-6 text-stone-700">{methode.rappelAnterieurs.join(" ")}</p>
              ) : null}
              {methode.comparaison ? (
                <p className="rounded-lg bg-stone-100 px-2 py-1 text-sm text-stone-800">{methode.comparaison}</p>
              ) : null}
              <p className="text-sm leading-6 text-stone-700">{methode.principe}</p>
              <ul className="flex flex-col gap-1 text-sm leading-6">
                {methode.horsCouple.map((ligne) => (
                  <li key={ligne} className="text-stone-600">
                    {ligne}
                  </li>
                ))}
              </ul>
              <div className="text-sm leading-6 text-stone-800">
                <p className="font-medium text-accent">Avantages</p>
                <p>{methode.pointFort}</p>
              </div>
              <div className="text-sm leading-6 text-stone-800">
                <p className="font-medium text-amber-800">Inconvénients</p>
                <p>{methode.limite}</p>
              </div>
              {!actif ? (
                <button
                  type="button"
                  onClick={() => choisir(methode.id)}
                  className="mt-auto rounded-lg border border-accent px-3 py-2 text-sm font-medium text-accent hover:bg-accent-soft"
                >
                  Choisir cette méthode
                </button>
              ) : null}
            </article>
          );
        })}
      </div>

      <details className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <summary className="text-lg font-semibold text-stone-900">Le détail du calcul</summary>
        <div className="mt-4 flex flex-col gap-6">
          {explication.detail.map((section) => (
            <section key={section.titre} className="flex flex-col gap-2">
              <h3 className="font-semibold text-stone-900">{section.titre}</h3>
              {section.paragraphes.map((paragraphe) => (
                <p key={paragraphe} className="text-sm leading-6 text-stone-700">
                  {source ? (
                    <PhraseProvenance texte={paragraphe} lectures={lectures} source={source} />
                  ) : (
                    paragraphe
                  )}
                </p>
              ))}
              {section.tableau ? (
                <table className="w-full max-w-xl text-sm">
                  <thead>
                    <tr className="text-left text-stone-500">
                      <th className="py-1 font-normal" />
                      <th className="py-1 text-right font-medium">{prenoms[0]}</th>
                      <th className="py-1 text-right font-medium">{prenoms[1]}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {section.tableau.map((ligne) => (
                      <tr
                        key={ligne.libelle}
                        className={ligne.total ? "border-t border-stone-300 font-semibold" : "border-t border-stone-100"}
                      >
                        <td className="py-1.5 pr-3">{ligne.libelle}</td>
                        <td className="py-1.5 text-right tabular-nums">{formaterEuros(ligne.valeurs[0])}</td>
                        <td className="py-1.5 text-right tabular-nums">{formaterEuros(ligne.valeurs[1])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </section>
          ))}
        </div>
      </details>
      <Carte>
        <Barre retour={retour} continuer={continuer} libelle="Vérifier ce calcul" />
      </Carte>
    </div>
  );
}

function PhraseProvenance({
  texte,
  lectures,
  source,
}: {
  texte: string;
  lectures: readonly ValeurLue[];
  source: ContexteSource;
}) {
  const provenance = texte.match(/\(lu sur [^,]+, page (\d+), ligne « ([^»]+) »\)/);
  const citees = provenance
    ? lectures.filter(
        (lecture) => lecture.page === Number(provenance[1]) && lecture.bloc === provenance[2],
      )
    : [];
  const sansProvenance = texte.replace(/ \(lu sur [^)]*\)/g, "");
  const lecture = citees.length === 1 ? citees[0] : null;
  const corrige =
    lecture && !sansProvenance.includes(formaterEuros(lecture.valeur)) ? premierMontant(sansProvenance) : null;
  if (lecture && corrige) {
    const affiche = formaterEuros(corrige.valeur);
    return (
      <>
        {sansProvenance.slice(0, corrige.index)}
        <ChiffreCite
          id={`${lecture.libelle}-corrige`}
          montant={corrige.valeur}
          champ={{ libelle: libelleDeChamp(lecture.libelle), montant: corrige.valeur }}
          lecture={lectures.filter((candidate) => candidate.valeur === corrige.valeur).length === 1
            ? lectures.find((candidate) => candidate.valeur === corrige.valeur)
            : null}
          contexte={source}
        >
          {affiche}
        </ChiffreCite>
        {sansProvenance.slice(corrige.index + affiche.length)}
      </>
    );
  }
  return <PhraseCitee texte={texte} lectures={citees} contexte={source} />;
}

function libelleDeChamp(libelle: string): string {
  if (libelle.startsWith("Salaires, pensions")) return "Salaires, pensions et rentes nets";
  if (libelle.startsWith("Bénéfices non commerciaux")) return "Bénéfices non commerciaux nets";
  if (libelle.startsWith("Épargne retraite")) return "Montant retenu de l'épargne retraite";
  return libelle.replace(/, conjoint \d$/, "");
}

function premierMontant(texte: string): { valeur: number; index: number } | null {
  const trouve = texte.match(/(\d[\d\u202f\u00a0 ]*)\s*€/);
  if (!trouve || trouve.index === undefined) {
    return null;
  }
  const valeur = Number(trouve[1].replace(/[\u202f\u00a0 ]/g, ""));
  return Number.isFinite(valeur) ? { valeur, index: trouve.index } : null;
}

function TexteAvecSommes({
  id,
  texte,
  sommes,
  lectures,
  toutesLesLectures,
  source,
}: {
  id: string;
  texte: string;
  sommes: NonNullable<Anomalie["sommes"]>;
  lectures: readonly ValeurLue[];
  toutesLesLectures: readonly ValeurLue[];
  source: ContexteSource;
}) {
  const morceaux = decouperSommes(texte, sommes);
  return (
    <>
      {morceaux.map((morceau, index) => {
        if (morceau.genre === "texte") {
          if (pointFinal(morceaux, index)) {
            return null;
          }
          return <PhraseCitee key={index} texte={morceau.texte} lectures={lectures} contexte={source} />;
        }
        const memesValeurs = toutesLesLectures.filter((lecture) => lecture.valeur === morceau.somme.montant);
        return (
          <ChiffreCite
            key={`${id}-somme-${index}`}
            id={`${id}-somme-${index}`}
            montant={morceau.somme.montant}
            lecture={memesValeurs.length === 1 ? memesValeurs[0] : null}
            termes={morceau.somme.termes.map((terme) => {
              const ligne = toutesLesLectures.find((lecture) => lecture.libelle === terme.lectureLibelle) ?? null;
              const sousTermes = terme.termes?.map((sousTerme) => ({
                id: `${id}-${sousTerme.id}`,
                libelle: sousTerme.libelle,
                montant: sousTerme.montant,
                lecture: toutesLesLectures.find((lecture) => lecture.libelle === sousTerme.lectureLibelle) ?? null,
              }));
              return {
                id: `${id}-${terme.id}`,
                libelle: terme.libelle,
                montant: terme.montant,
                lecture: ligne,
                termes: sousTermes,
                champ: sousTermes ? null : { libelle: libelleDeChamp(terme.libelle), montant: Math.abs(terme.montant) },
              };
            })}
            contexte={source}
            fin={pointFinal(morceaux, index + 1) ? "." : undefined}
          >
            {formaterEuros(morceau.somme.montant)}
          </ChiffreCite>
        );
      })}
    </>
  );
}

export function Verification({
  texte,
  naissance,
  retour,
}: {
  texte: string;
  /** Vrai si le texte contient une année de naissance, dans l'adresse du simulateur officiel. */
  naissance: boolean;
  retour: () => void;
}) {
  const [copie, setCopie] = useState(false);
  return (
    <Carte>
      <Titre>{TITRES.verification}</Titre>
      <Texte>
        Vous pouvez faire relire ce calcul par l&apos;intelligence artificielle de votre choix. Copiez le texte
        ci-dessous et collez-le dans une nouvelle conversation : il explique le contexte, donne tous les
        montants et demande une vérification point par point, en disant si une éventuelle erreur vient
        d&apos;une saisie ou du calcul de l&apos;outil.
      </Texte>
      <Texte>
        Il propose aussi de comparer le résultat avec le simulateur officiel des impôts, avec les adresses déjà
        préparées.
      </Texte>
      <Texte>
        {naissance
          ? "Le texte contient vos prénoms, des montants et l'année de naissance que vous avez indiquée pour le simulateur officiel. Il ne contient ni nom, ni adresse postale, ni numéro fiscal."
          : "Le texte ne contient que vos prénoms et des montants : ni nom, ni adresse postale, ni numéro fiscal."}
      </Texte>
      <button
        type="button"
        className="self-start rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(texte);
            setCopie(true);
          } catch {
            setCopie(false);
          }
        }}
      >
        {copie ? "✓ Texte copié" : "Copier le texte"}
      </button>
      <textarea
        readOnly
        className="min-h-96 w-full rounded-lg border border-stone-300 bg-stone-50 p-3 font-mono text-xs leading-5"
        value={texte}
      />
      <Barre retour={retour} />
    </Carte>
  );
}

function ChoixDuSurcout({
  prenoms,
  surcout,
  impotHorsSurcout,
  exoneres,
  choisir,
}: {
  prenoms: Paire<string>;
  surcout: { montant: number; parDeclarant: Paire<number>; applique: Paire<number>; choix: ChoixSurcout };
  impotHorsSurcout: number;
  exoneres: Paire<number>;
  choisir: (choix: ChoixSurcout) => void;
}) {
  const unSeul = (exoneres[0] > 0) !== (exoneres[1] > 0);
  const indexExoneres = exoneres[0] > 0 ? 0 : 1;
  const autreIndex = indexExoneres === 0 ? 1 : 0;
  const parts = `${prenoms[0]} en porte ${formaterEuros(surcout.parDeclarant[0])}, et ${prenoms[1]} ${formaterEuros(surcout.parDeclarant[1])}.`;
  const ensuite = phraseHorsSurcout(impotHorsSurcout);
  const moitie = appliquerChoixSurcout("moitie", exoneres, surcout.montant);
  const quiALesRevenus = unSeul
    ? `Ce surcoût est attribué à ${prenoms[indexExoneres]}, qui a les revenus exonérés. ${parts} ${ensuite}`
    : `Ce surcoût est attribué au prorata des revenus exonérés. ${parts} ${ensuite}`;
  const options: { id: ChoixSurcout; libelle: string }[] = [
    {
      id: "methode",
      libelle: "La méthode de répartition de l'impôt choisie répartit tout l'impôt, y compris ce surcoût.",
    },
    {
      id: "quiALesRevenusExoneres",
      libelle: quiALesRevenus,
    },
    ...(unSeul
      ? [
          {
            id: "lAutre" as const,
            libelle: `Ce surcoût est attribué à ${prenoms[autreIndex]}, qui n'a pas de revenus exonérés. ${prenoms[autreIndex]} en porte ${formaterEuros(surcout.montant)}. ${ensuite}`,
          },
        ]
      : []),
    {
      id: "moitie",
      libelle: `Seul ce surcoût est coupé en deux. ${prenoms[0]} en porte ${formaterEuros(moitie[0])}, et ${prenoms[1]} ${formaterEuros(moitie[1])}. ${ensuite}`,
    },
  ];
  return (
    <ChoixParticulier
      nom="choix-surcout"
      titre="La déclaration commune vous coûte plus cher"
      texte={`Ce surcoût de ${formaterEuros(surcout.montant)} vient des revenus exonérés de votre foyer. Ces revenus ne sont pas imposés. Ils fixent pourtant le taux du foyer. Ce taux s'applique ensuite à tous les revenus imposables. Choisissez qui porte ce surcoût.`}
      options={options}
      choisi={surcout.choix}
      choisir={choisir}
    />
  );
}

/** Une question propre à certains foyers, posée avant le choix de la méthode. */
function ChoixParticulier<T extends string>({
  nom,
  titre,
  texte,
  options,
  choisi,
  choisir,
}: {
  nom: string;
  titre: string;
  texte: string;
  options: { id: T; titre?: string; libelle: string }[];
  choisi: T;
  choisir: (choix: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950">
      <legend className="text-base font-semibold">{titre}</legend>
      <p className="text-sm leading-6">{texte}</p>
      {options.map((option) => (
        <label key={option.id} className={`flex items-start gap-3 text-sm ${option.titre ? "leading-6" : "font-medium"}`}>
          <input
            type="radio"
            name={nom}
            className="mt-1 h-4 w-4 shrink-0 accent-[#1f4b45]"
            checked={choisi === option.id}
            onChange={() => choisir(option.id)}
          />
          <span>
            {option.titre ? <strong className="font-semibold">{option.titre} </strong> : null}
            {option.libelle}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
