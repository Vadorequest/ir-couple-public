"use client";

import { useState } from "react";
import { bilanDe } from "@/parcours/bilan";
import { dossiersDe, estIdentifiee, versionsDe, type Dossier, type Renommage, type Simulation } from "@/parcours/simulations";
import { ANNEES_GEREES, type Paire } from "@/parcours/saisie";
import { ChoixDuMode, Introduction } from "./etapes";
import { AvecConfirmation, Carte, Encadre, Texte, Titre } from "./ui";

export type Mode = "documents" | "manuel";
export type ACommencer = { prenoms: Paire<string>; annee: number };

export type GestesSimulation = {
  ouvrir: (simulation: Simulation) => void;
  renommer: (simulation: Simulation, nom: string) => Renommage;
  dupliquer: (simulation: Simulation) => void;
  supprimer: (simulation: Simulation) => void;
};

/** Toutes les simulations du navigateur, par couple et par année. */
export function Accueil({
  simulations,
  gestes,
  commencer,
  preparer,
  toutSupprimer,
}: {
  simulations: Simulation[];
  gestes: GestesSimulation;
  commencer: (mode: Mode) => void;
  preparer: (debut: ACommencer) => void;
  toutSupprimer: () => void;
}) {
  if (simulations.length === 0) {
    return <Introduction choisir={commencer} />;
  }
  return (
    <>
      {dossiersDe(simulations).map((dossier) => (
        <DossierAccueil key={dossier.cle} dossier={dossier} gestes={gestes} preparer={preparer} />
      ))}
      <Carte>
        <Titre>Commencer une nouvelle simulation</Titre>
        <Texte>Une simulation porte sur une seule année de revenus.</Texte>
        <ChoixDuMode choisir={commencer} />
      </Carte>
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
  gestes,
  preparer,
}: {
  dossier: Dossier;
  gestes: GestesSimulation;
  preparer: (debut: ACommencer) => void;
}) {
  const { prenoms } = dossier;
  const manquantes = ANNEES_GEREES.filter((annee) => versionsDe(dossier, annee).length === 0).toReversed();
  return (
    <Carte>
      <Titre>{dossier.titre}</Titre>
      <ul className="flex flex-col gap-3">
        {dossier.simulations.map((simulation) => (
          <Ligne key={simulation.id} simulation={simulation} gestes={gestes} />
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
  );
}

function Ligne({ simulation, gestes }: { simulation: Simulation; gestes: GestesSimulation }) {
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
            {bilan.etat === "fini" ? bilan.phrase : `Cette simulation est en cours. Son avancement est de ${bilan.avancement} %.`}
          </span>
          {bilan.etat === "fini" && bilan.reserve ? (
            <span className="text-sm text-amber-800">
              {bilan.reserve === "fausse"
                ? "Cette répartition est peut-être fausse."
                : "Cette répartition n'a pas pu être contrôlée."}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => gestes.ouvrir(simulation)}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90"
        >
          {bilan.etat === "fini" ? "Ouvrir" : "Reprendre"}
        </button>
      </div>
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
