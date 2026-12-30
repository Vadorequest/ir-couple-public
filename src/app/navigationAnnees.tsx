"use client";

import { useState } from "react";
import { ANNEES_GEREES } from "@/parcours/saisie";
import { cleDossier, dossiersDe, estIdentifiee, versionsDe, type Simulation } from "@/parcours/simulations";
import { Renommer, type ACommencer, type GestesSimulation } from "./accueil";

/**
 * Passer d'une année à l'autre pour le même couple. Changer de dossier est possible, mais derrière un clic :
 * presque tous les couples n'en ont qu'un.
 */
export function NavigationAnnees({
  simulation,
  simulations,
  gestes,
  comparer,
  preparer,
  accueil,
}: {
  simulation: Simulation;
  simulations: Simulation[];
  gestes: Pick<GestesSimulation, "ouvrir" | "renommer">;
  /** Ouvre une autre année, ou une autre version, sur l'étape affichée. */
  comparer: (cible: Simulation) => void;
  preparer: (debut: ACommencer) => void;
  accueil: () => void;
}) {
  const [panneau, setPanneau] = useState<"dossiers" | "nom" | null>(null);
  const dossiers = dossiersDe(simulations);
  const dossier = dossiers.find(({ cle }) => cle === cleDossier(simulation.saisie));
  const annee = simulation.saisie.annee;
  const lien = "text-sm text-accent underline underline-offset-2";
  const versions = dossier ? versionsDe(dossier, annee) : [];
  // Avant que l'année soit confirmée, proposer d'en changer n'aurait pas de sens.
  const prenoms = estIdentifiee(simulation) ? dossier?.prenoms : null;

  function aller(cible: number) {
    const [version] = dossier ? versionsDe(dossier, cible) : [];
    if (version) {
      comparer(version);
    } else if (prenoms) {
      preparer({ prenoms, annee: cible });
    }
  }

  /** Les années déjà simulées que les deux boutons voisins ne montrent pas. */
  const eloignees = [...new Set((dossier?.simulations ?? []).map(({ saisie }) => saisie.annee))]
    .filter((autre) => autre !== annee && !(Math.abs(autre - annee) === 1 && ANNEES_GEREES.some((geree) => geree === autre)))
    .sort((a, b) => b - a);

  const voisine = (cible: number, sens: "precedente" | "suivante") => {
    if (!dossier || !ANNEES_GEREES.some((geree) => geree === cible)) {
      return <span />;
    }
    const existe = versionsDe(dossier, cible).length > 0;
    const texte = existe ? String(cible) : `Créer ${cible}`;
    return (
      <button
        type="button"
        onClick={() => aller(cible)}
        aria-label={existe ? `Aller à l'année ${cible}` : `Créer la simulation ${cible}`}
        className={`rounded-lg border bg-white px-3 py-2 text-sm font-medium hover:border-accent ${
          existe ? "border-stone-300 text-accent" : "border-dashed border-stone-300 text-stone-600"
        } ${sens === "suivante" ? "justify-self-end" : "justify-self-start"}`}
      >
        {sens === "precedente" ? `← ${texte}` : `${texte} →`}
      </button>
    );
  };

  return (
    <nav aria-label="Simulations" className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        {prenoms ? (
          <button
            type="button"
            aria-expanded={panneau === "dossiers"}
            onClick={() => setPanneau(panneau === "dossiers" ? null : "dossiers")}
            className="text-sm font-medium text-stone-800"
          >
            {prenoms[0]} et {prenoms[1]} <span aria-hidden="true">▾</span>
          </button>
        ) : (
          <span className="text-sm text-stone-600">{simulation.nom}</span>
        )}
        <button type="button" onClick={accueil} className={lien}>
          Toutes les simulations
        </button>
      </div>

      {panneau === "dossiers" ? (
        <ul className="flex flex-col gap-1 rounded-xl border border-stone-200 bg-white p-2 text-sm">
          {dossiers.map((autre) => (
            <li key={autre.cle}>
              <button
                type="button"
                aria-current={autre === dossier ? "true" : undefined}
                onClick={() => (autre === dossier ? setPanneau(null) : gestes.ouvrir(versionsDe(autre, annee)[0] ?? autre.simulations[0]))}
                className={`w-full rounded-lg px-3 py-2 text-left ${autre === dossier ? "bg-accent-soft font-medium text-accent" : "hover:bg-stone-50"}`}
              >
                {autre.titre}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {prenoms ? (
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          {voisine(annee - 1, "precedente")}
          <span className="text-center">
            <span className="block text-xs text-stone-500">Revenus</span>
            <span className="block text-2xl font-semibold tabular-nums tracking-tight" aria-current="page">
              {annee}
            </span>
          </span>
          {voisine(annee + 1, "suivante")}
        </div>
      ) : null}

      {prenoms && eloignees.length > 0 ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600">
          Autres années de ce couple :
          {eloignees.map((autre) => (
            <button key={autre} type="button" onClick={() => aller(autre)} aria-label={`Aller à l'année ${autre}`} className={lien}>
              {autre}
            </button>
          ))}
        </p>
      ) : null}

      {panneau === "nom" ? (
        <Renommer simulation={simulation} renommer={gestes.renommer} fermer={() => setPanneau(null)} />
      ) : prenoms ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          {versions.length > 1 ? (
            <label className="flex min-w-0 items-center gap-2">
              <span className="text-stone-600">Version</span>
              <select
                className="min-w-0 rounded-lg border border-stone-300 bg-white px-2 py-1"
                value={simulation.id}
                onChange={(event) => {
                  const choisie = versions.find(({ id }) => id === event.target.value);
                  if (choisie) {
                    comparer(choisie);
                  }
                }}
              >
                {[...versions]
                  .sort((a, b) => a.nom.localeCompare(b.nom, "fr", { numeric: true }))
                  .map((version) => (
                    <option key={version.id} value={version.id}>
                      {version.nom}
                    </option>
                  ))}
              </select>
            </label>
          ) : (
            <span className="text-stone-600">{simulation.nom}</span>
          )}
          <button type="button" onClick={() => setPanneau("nom")} className={lien}>
            Renommer
          </button>
        </div>
      ) : null}
    </nav>
  );
}
