"use client";

import { useMemo, useState } from "react";
import { bilanDe, phraseEnCours } from "@/parcours/bilan";
import { anneeCompteeDe, prenomsIdentiques, vueEnsembleDe, type AnneeComptee } from "@/parcours/comparatif";
import type { ImagesPartagees } from "@/parcours/fichierPartage";
import { dossiersDe, estIdentifiee, versionsDe, type Dossier, type Renommage, type Simulation } from "@/parcours/simulations";
import { ANNEES_GEREES, type Paire } from "@/parcours/saisie";
import { METHODES } from "@/repartition/expliquer";
import { adresseDe } from "./adresse";
import { AvertissementLien, copierLeLien, lienPossible, useFragment } from "./cadreLien";
import { MethodesDeLAnnee, VueDEnsemble } from "./comparatif";
import { ChoixDuMode, Introduction } from "./etapes";
import { OuvrirUnPartage, PartagerDossier } from "./partager";
import { AvecConfirmation, BoutonReplier, Carte, Encadre, Jauge, Texte, Titre } from "./ui";

export type Mode = "documents" | "manuel";
export type ACommencer = { prenoms: Paire<string>; annee: number };

export type GestesSimulation = {
  ouvrir: (simulation: Simulation) => void;
  renommer: (simulation: Simulation, nom: string) => Renommage;
  dupliquer: (simulation: Simulation) => void;
  supprimer: (simulation: Simulation) => void;
  /** Compte cette version dans le total de son année. */
  compter: (simulation: Simulation) => void;
  lienCopie: (simulation: Simulation) => void;
  /** Les images de ces simulations, à écrire dans un fichier de partage. */
  imagesDe: (simulations: readonly Simulation[]) => Promise<ImagesPartagees>;
  /** Reprend les simulations d'un fichier de partage. */
  ouvrirFichier: (fichier: File) => Promise<void>;
};

/** Les blocs que le couple a repliés, et de quoi en replier ou en déplier plusieurs. */
export type Repliage = {
  replies: ReadonlySet<string>;
  replier: (cles: string[], repli: boolean) => void;
};

/** Toutes les simulations du navigateur, par couple et par année. */
export function Accueil({
  simulations,
  choisies,
  replies,
  replier,
  gestes,
  commencer,
  preparer,
  toutSupprimer,
}: Repliage & {
  simulations: Simulation[];
  /** Versions que le couple compte à la place de la plus récente. */
  choisies: string[];
  gestes: GestesSimulation;
  commencer: (mode: Mode) => void;
  preparer: (debut: ACommencer) => void;
  toutSupprimer: () => void;
}) {
  const dossiers = useMemo(() => dossiersDe(simulations), [simulations]);
  if (simulations.length === 0) {
    return (
      <>
        <Introduction choisir={commencer} />
        <OuvrirUnPartage ouvrir={gestes.ouvrirFichier} />
      </>
    );
  }
  return (
    <>
      {dossiers.map((dossier) => (
        <DossierAccueil
          key={dossier.cle}
          dossier={dossier}
          choisies={choisies}
          replies={replies}
          replier={replier}
          gestes={gestes}
          preparer={preparer}
        />
      ))}
      <Carte>
        <Titre>Commencer une nouvelle simulation</Titre>
        <Texte>Une simulation porte sur une seule année de revenus.</Texte>
        <ChoixDuMode choisir={commencer} />
      </Carte>
      <OuvrirUnPartage ouvrir={gestes.ouvrirFichier} />
      <p className="text-sm leading-6 text-stone-500">
        Vos simulations restent dans ce navigateur. Rien n&apos;est envoyé à un serveur.
      </p>
      <AvecConfirmation
        libelle="Supprimer toutes les simulations"
        question="Toutes vos simulations et les images de vos documents seront effacées de ce navigateur."
        confirmer={toutSupprimer}
      />
    </>
  );
}

/** Une année choisie depuis une autre simulation : il reste à dire comment la remplir. */
export function NouvelleAnnee({
  debut,
  commencer,
  annuler,
}: {
  debut: ACommencer;
  commencer: (mode: Mode) => void;
  annuler: () => void;
}) {
  return (
    <Carte>
      <Titre>Commencer la simulation des revenus {debut.annee}</Titre>
      <Texte>
        Les prénoms {debut.prenoms[0]} et {debut.prenoms[1]} seront déjà remplis. Si vous importez vos documents,
        choisissez ceux des revenus {debut.annee}.
      </Texte>
      <ChoixDuMode choisir={commencer} />
      <button type="button" onClick={annuler} className="self-start text-sm text-accent underline underline-offset-2">
        Revenir
      </button>
    </Carte>
  );
}

function DossierAccueil({
  dossier,
  choisies,
  replies,
  replier,
  gestes,
  preparer,
}: Repliage & {
  dossier: Dossier;
  choisies: string[];
  gestes: GestesSimulation;
  preparer: (debut: ACommencer) => void;
}) {
  const { prenoms } = dossier;
  const manquantes = ANNEES_GEREES.filter((annee) => versionsDe(dossier, annee).length === 0).toReversed();
  const terminees = useMemo(
    () => new Map(dossier.simulations.map((simulation) => [simulation.id, anneeCompteeDe(simulation, prenoms)])),
    [dossier, prenoms],
  );
  const vue = useMemo(() => vueEnsembleDe(dossier, choisies), [dossier, choisies]);
  const anneesTerminees = new Set([...terminees.values()].flatMap((terminee) => (terminee ? [terminee.annee] : [])));
  const anneesCommencees = new Set(dossier.simulations.map(({ saisie }) => saisie.annee)).size;
  /** Dit si cette version est comptée, quand le total peut en compter une autre pour la même année. */
  const comptageDe = ({ id, saisie }: Simulation): Comptage => {
    const concurrentes = versionsDe(dossier, saisie.annee).filter((version) => terminees.get(version.id));
    if (!vue || !terminees.get(id) || concurrentes.length < 2) {
      return null;
    }
    return vue.annees.some(({ simulation }) => simulation.id === id) ? "comptee" : "ecartee";
  };
  const cleVue = `vue-${dossier.cle}`;
  const repliables = prenoms ? dossier.simulations.filter(({ id }) => terminees.get(id)).map(({ id }) => id) : [];
  const toutReplie = repliables.every((id) => replies.has(id));
  return (
    <section className="flex flex-col gap-5">
      <PartagerDossier dossier={dossier} choisies={choisies} lienCopie={gestes.lienCopie} imagesDe={gestes.imagesDe}>
        <h2 className="text-2xl font-semibold tracking-tight text-stone-900">{dossier.titre}</h2>
      </PartagerDossier>
      {prenoms && vue ? (
        <VueDEnsemble
          prenoms={prenoms}
          vue={vue}
          ouverte={!replies.has(cleVue)}
          basculer={() => replier([cleVue], !replies.has(cleVue))}
        />
      ) : null}
      <Carte>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <Titre>Vos simulations, année par année</Titre>
          {repliables.length > 1 ? (
            <button
              type="button"
              className="text-sm font-medium text-accent underline underline-offset-2"
              onClick={() => replier(repliables, !toutReplie)}
            >
              {toutReplie ? "Déplier toutes les années" : "Replier toutes les années"}
            </button>
          ) : null}
        </div>
        {prenoms && prenomsIdentiques(prenoms) && anneesTerminees.size > 1 ? (
          <Texte>
            Vos deux prénoms sont identiques. L&apos;outil n&apos;additionne donc pas vos années, car il pourrait vous
            confondre d&apos;une année à l&apos;autre.
          </Texte>
        ) : null}
        {prenoms && !vue && !prenomsIdentiques(prenoms) && anneesCommencees > 1 ? (
          <Texte>La vue d&apos;ensemble de vos années apparaîtra dès que deux années auront un résultat.</Texte>
        ) : null}
        {dossier.simulations.some(lienPossible) ? (
          <div className="flex flex-col gap-1">
            <p className="text-sm leading-6 text-stone-700">
              Le lien de sauvegarde d&apos;une simulation permet de retrouver toutes ses réponses, même sur un autre appareil.
            </p>
            <AvertissementLien />
          </div>
        ) : null}
        <ul className="flex flex-col gap-3">
          {dossier.simulations.map((simulation) => (
            <Ligne
              key={simulation.id}
              simulation={simulation}
              prenoms={prenoms}
              terminee={terminees.get(simulation.id) ?? null}
              comptage={comptageDe(simulation)}
              avecVue={vue !== null}
              ouverte={!replies.has(simulation.id)}
              basculer={() => replier([simulation.id], !replies.has(simulation.id))}
              gestes={gestes}
            />
          ))}
        </ul>
        {prenoms && manquantes.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 text-sm text-stone-600">
            Ajouter une année :
            {manquantes.map((annee) => (
              <button
                key={annee}
                type="button"
                onClick={() => preparer({ prenoms, annee })}
                className="rounded-lg border border-dashed border-stone-300 px-3 py-1 text-stone-700 hover:border-accent hover:text-accent"
              >
                + {annee}
              </button>
            ))}
          </div>
        ) : null}
      </Carte>
    </section>
  );
}

type Comptage = "comptee" | "ecartee" | null;

function Ligne({
  simulation,
  prenoms,
  terminee,
  comptage,
  avecVue,
  ouverte,
  basculer,
  gestes,
}: {
  simulation: Simulation;
  prenoms: Paire<string> | null;
  terminee: AnneeComptee | null;
  comptage: Comptage;
  avecVue: boolean;
  /** Vrai si le tableau des méthodes est montré. */
  ouverte: boolean;
  basculer: () => void;
  gestes: GestesSimulation;
}) {
  const [renommage, setRenommage] = useState(false);
  const bilan = bilanDe(simulation);
  const action = "text-sm text-accent underline underline-offset-2";
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-stone-200 p-4">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        {estIdentifiee(simulation) ? (
          <span className="text-2xl font-semibold tabular-nums tracking-tight text-stone-900">{simulation.saisie.annee}</span>
        ) : null}
        <div className="flex min-w-48 flex-1 flex-col">
          <span className="text-sm text-stone-500">{simulation.nom}</span>
          <span className="text-[15px] font-medium leading-6 text-stone-900">
            {bilan.etat === "fini" ? bilan.phrase : phraseEnCours(bilan.avancement)}
          </span>
          {bilan.etat === "fini" ? (
            <span className="text-sm text-stone-600">
              selon {METHODES[simulation.saisie.methode].nom}
              {terminee?.methode === "bonusPartage" ? `. ${terminee.partageBonus}.` : null}
            </span>
          ) : (
            <Jauge libelle="Avancement" pourcentage={bilan.avancement} />
          )}
          {bilan.etat === "fini" && bilan.reserve ? (
            <span className="text-sm text-amber-800">
              {bilan.reserve === "fausse"
                ? "Cette répartition est peut-être fausse."
                : "Cette répartition n'a pas pu être contrôlée."}
            </span>
          ) : null}
        </div>
        <a
          href={adresseDe(simulation.id)}
          onClick={(event) => {
            // Un clic ordinaire passe par Next, qui sait alors revenir en arrière ; les autres ouvrent un onglet.
            if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
              event.preventDefault();
              gestes.ouvrir(simulation);
            }
          }}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90"
        >
          {bilan.etat === "fini" ? "Ouvrir" : "Reprendre"}
        </a>
      </div>
      {prenoms && terminee ? (
        <>
          <BoutonReplier ouvert={ouverte} basculer={basculer} controle={`methodes-${simulation.id}`}>
            Ce que donne chaque méthode en {terminee.annee}
          </BoutonReplier>
          <div id={`methodes-${simulation.id}`} hidden={!ouverte}>
            <div className="flex flex-col gap-3">
              <MethodesDeLAnnee prenoms={prenoms} comptee={terminee} reperes={avecVue ? "bref" : "explique"} />
            </div>
          </div>
        </>
      ) : null}
      {comptage === "comptee" ? (
        <p className="text-sm leading-6 text-accent">✓ Cette version compte dans la vue d&apos;ensemble.</p>
      ) : comptage === "ecartee" ? (
        <p className="text-sm leading-6 text-stone-600">
          Une autre version compte dans la vue d&apos;ensemble pour {simulation.saisie.annee}.{" "}
          <button type="button" className={action} onClick={() => gestes.compter(simulation)}>
            Compter celle-ci à la place
          </button>
        </p>
      ) : null}
      {renommage ? (
        <Renommer simulation={simulation} renommer={gestes.renommer} fermer={() => setRenommage(false)} />
      ) : (
        <div className="flex flex-wrap items-start gap-4">
          <button type="button" className={action} onClick={() => setRenommage(true)}>
            Renommer
          </button>
          <button type="button" className={action} onClick={() => gestes.dupliquer(simulation)}>
            Dupliquer
          </button>
          {lienPossible(simulation) ? (
            <CopierLeLien simulation={simulation} className={action} copie={() => gestes.lienCopie(simulation)} />
          ) : null}
          <AvecConfirmation
            libelle="Supprimer"
            question={`La simulation « ${simulation.nom} » sera effacée de ce navigateur, avec les images de vos documents.`}
            confirmer={() => gestes.supprimer(simulation)}
          />
        </div>
      )}
    </li>
  );
}

function CopierLeLien({
  simulation,
  className,
  copie,
}: {
  simulation: Simulation;
  className: string;
  copie: () => void;
}) {
  const fragment = useFragment(simulation);
  const [issue, setIssue] = useState<{ pour: Simulation["saisie"]; reussie: boolean } | null>(null);
  const derniere = issue?.pour === simulation.saisie ? issue : null;
  return (
    <span aria-live="polite" className="flex flex-col gap-1">
      <button
        type="button"
        disabled={!fragment}
        className={`self-start ${className}`}
        onClick={async () => {
          const reussie = fragment !== null && (await copierLeLien(fragment));
          setIssue({ pour: simulation.saisie, reussie });
          if (reussie) {
            copie();
          }
        }}
      >
        {derniere?.reussie ? "✓ Lien copié" : "Copier le lien"}
      </button>
      {derniere?.reussie === false ? (
        <span className="text-sm text-amber-900">
          Votre navigateur a refusé la copie. Ouvrez la simulation, puis utilisez « Ajouter aux favoris ».
        </span>
      ) : null}
    </span>
  );
}

export function Renommer({
  simulation,
  renommer,
  fermer,
}: {
  simulation: Simulation;
  renommer: GestesSimulation["renommer"];
  fermer: () => void;
}) {
  const [nom, setNom] = useState(simulation.nom);
  const [erreur, setErreur] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const resultat = renommer(simulation, nom);
        if ("erreur" in resultat) {
          setErreur(resultat.erreur);
        } else {
          fermer();
        }
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium text-stone-900">Nom de la simulation</span>
        <input
          autoFocus
          maxLength={120}
          value={nom}
          onChange={(event) => {
            setNom(event.target.value);
            setErreur(null);
          }}
          className="rounded-lg border border-stone-300 bg-white px-3 py-2 outline-none focus:border-accent"
        />
      </label>
      {erreur ? <Encadre ton="attention">{erreur}</Encadre> : null}
      <div className="flex gap-2 text-sm">
        <button type="submit" className="rounded-lg bg-accent px-3 py-1.5 font-medium text-white">
          Enregistrer ce nom
        </button>
        <button type="button" onClick={fermer} className="rounded-lg border border-stone-300 bg-white px-3 py-1.5">
          Annuler
        </button>
      </div>
    </form>
  );
}
