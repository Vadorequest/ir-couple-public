"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { bilanDe } from "@/parcours/bilan";
import { compteeDe, enumererAnnees } from "@/parcours/comparatif";
import { texteDuFichier, type ImagesPartagees } from "@/parcours/fichierPartage";
import { fragmentPartage, textePartage } from "@/parcours/lien";
import { phrasesImport, type Import } from "@/parcours/partage";
import type { Dossier, Simulation } from "@/parcours/simulations";
import { AvertissementLien, copierLeLien, lienDe, lienPossible } from "./cadreLien";
import { Encadre } from "./ui";

/** Le titre d'un dossier, et de quoi envoyer toutes ses simulations en une fois. */
export function PartagerDossier({
  dossier,
  choisies,
  lienCopie,
  imagesDe,
  children,
}: {
  dossier: Dossier;
  choisies: readonly string[];
  lienCopie: (simulation: Simulation) => void;
  imagesDe: (simulations: readonly Simulation[]) => Promise<ImagesPartagees>;
  children: ReactNode;
}) {
  const [ouvert, setOuvert] = useState(false);
  const incluses = useMemo(() => dossier.simulations.filter(lienPossible), [dossier]);
  // Une seule simulation a déjà son lien de sauvegarde ; sans les deux prénoms, rien ne dit que c'est le même couple.
  if (dossier.prenoms === null || incluses.length < 2) {
    return children;
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {children}
        <button
          type="button"
          aria-expanded={ouvert}
          onClick={() => setOuvert(!ouvert)}
          className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-800 hover:border-accent hover:text-accent"
        >
          Partager
        </button>
      </div>
      {ouvert ? <Panneau dossier={dossier} incluses={incluses} choisies={choisies} lienCopie={lienCopie} imagesDe={imagesDe} /> : null}
    </>
  );
}

function Panneau({
  dossier,
  incluses,
  choisies,
  lienCopie,
  imagesDe,
}: {
  dossier: Dossier;
  incluses: Simulation[];
  choisies: readonly string[];
  lienCopie: (simulation: Simulation) => void;
  imagesDe: (simulations: readonly Simulation[]) => Promise<ImagesPartagees>;
}) {
  const annees = useMemo(() => [...new Set(incluses.map(({ saisie }) => saisie.annee))], [incluses]);
  const texte = useMemo(
    () => textePartage(incluses, annees.flatMap((annee) => compteeDe(dossier, annee, choisies)?.simulation.id ?? [])),
    [incluses, annees, dossier, choisies],
  );
  const fragment = useFragmentPartage(texte);
  const [geste, setGeste] = useState<{ pour: string; type: "copie" | "fichier" | "echec" } | null>(null);
  const dernier = geste?.pour === texte ? geste.type : null;
  const enCours = incluses.some((simulation) => bilanDe(simulation).etat !== "fini");
  const absentes = dossier.simulations.filter((simulation) => !incluses.includes(simulation));
  const bouton = "rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-40";
  const partage = (type: "copie" | "fichier") => {
    setGeste({ pour: texte, type });
    incluses.forEach(lienCopie);
  };
  return (
    <section
      aria-label={`Partager les simulations : ${dossier.titre}`}
      className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-6 text-sm leading-6 text-stone-700 shadow-sm"
    >
      <h3 className="text-base font-semibold text-stone-900">Partager toutes vos simulations avec un seul lien</h3>
      <p>
        La personne qui ouvre ce lien retrouve vos simulations et votre vue d&apos;ensemble dans son navigateur. Si elle a
        déjà des simulations, elles sont conservées.
      </p>
      <Encadre ton="attention" titre="Ce lien contient toutes vos années">
        <p>
          Il contient {incluses.length} simulations, pour les revenus {enumererAnnees(annees)}
          {enCours ? ", y compris celles qui ne sont pas terminées" : ""}. Envoyez-le seulement à une personne habilitée à accéder à ces informations.
        </p>
      </Encadre>
      {absentes.length > 0 ? (
        <p>
          Le lien ne contient pas {absentes.map(({ nom }) => `« ${nom} »`).join(", ")}. Il faut d&apos;abord confirmer les
          prénoms et l&apos;année, et l&apos;outil doit connaître le barème de cette année.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!fragment}
          className={`${bouton} bg-accent text-white hover:bg-accent/90`}
          onClick={async () => {
            if (fragment !== null && (await copierLeLien(fragment))) {
              partage("copie");
            } else {
              setGeste({ pour: texte, type: "echec" });
            }
          }}
        >
          {dernier === "copie" ? "✓ Lien copié" : "Copier le lien"}
        </button>
        <button
          type="button"
          disabled={!fragment}
          className={`${bouton} border border-stone-300 bg-white text-stone-800 hover:border-accent`}
          onClick={async () => {
            if (fragment !== null) {
              telecharger(`${dossier.titre}, simulations.txt`, texteDuFichier(lienDe(fragment), await imagesDe(incluses)));
              partage("fichier");
            }
          }}
        >
          Enregistrer un fichier de partage
        </button>
      </div>
      <div aria-live="polite">
        {dernier === "copie" ? (
          <p className="text-accent">Collez ce lien dans un message. Si vous modifiez vos réponses, il faudra en copier un nouveau.</p>
        ) : null}
        {dernier === "fichier" ? (
          <p className="text-accent">
            Envoyez ce fichier en pièce jointe. La personne qui le reçoit l&apos;ouvre avec « Ouvrir un fichier de partage »,
            en bas de la page du simulateur.
          </p>
        ) : null}
        {dernier === "echec" ? (
          <p className="font-medium text-amber-900">
            Votre navigateur a refusé la copie. Enregistrez plutôt un fichier de partage.
          </p>
        ) : null}
      </div>
      <p>
        Ce lien est long, et certaines messageries coupent les longues adresses. Dans ce cas, envoyez le fichier de partage :
        il contient la même chose, et aussi les images des lignes lues sur vos documents. La personne qui l&apos;ouvre peut voir
        d&apos;où vient chaque montant. Le lien, lui, ne contient pas ces images.
      </p>
      <AvertissementLien />
    </section>
  );
}

/** Préparé d'avance, comme le lien de sauvegarde : Safari refuse une copie qui attend un calcul après le clic. */
function useFragmentPartage(texte: string): string | null {
  const [pret, setPret] = useState<{ pour: string; fragment: string } | null>(null);
  useEffect(() => {
    let courant = true;
    void fragmentPartage(texte).then((fragment) => {
      if (courant) {
        setPret({ pour: texte, fragment });
      }
    });
    return () => {
      courant = false;
    };
  }, [texte]);
  return pret?.pour === texte ? pret.fragment : null;
}

function telecharger(nom: string, contenu: string): void {
  const adresse = URL.createObjectURL(new Blob([contenu], { type: "text/plain" }));
  const lien = document.createElement("a");
  lien.href = adresse;
  lien.download = nom.replace(/[\\/:*?"<>|]/g, " ");
  lien.click();
  // Safari lit le fichier après le clic : l'adresse ne peut pas être retirée tout de suite.
  setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
}

export function OuvrirUnPartage({ ouvrir }: { ouvrir: (fichier: File) => Promise<void> }) {
  return (
    <div className="flex flex-col gap-1 text-sm leading-6 text-stone-600">
      <p>Vous avez reçu un fichier de partage ? Il est lu dans votre navigateur, sans être envoyé.</p>
      <label className="self-start cursor-pointer text-accent underline underline-offset-2 focus-within:outline-2 focus-within:outline-accent">
        Ouvrir un fichier de partage
        <input
          type="file"
          accept=".txt,text/plain"
          className="sr-only"
          onChange={(event) => {
            const { files, value } = event.target;
            const fichier = files?.[0];
            if (fichier && value) {
              void ouvrir(fichier);
            }
            // Le même fichier peut être choisi une deuxième fois.
            event.target.value = "";
          }}
        />
      </label>
    </div>
  );
}

/** Ce que l'ouverture d'un partage a ajouté, et ce qui était déjà là. */
export function BilanImport({ recu }: { recu: Import }) {
  return (
    <div role="status">
      <Encadre titre={`Simulations reçues : ${recu.titre}`}>
        {phrasesImport(recu).map((phrase) => (
          <p key={phrase}>{phrase}</p>
        ))}
      </Encadre>
    </div>
  );
}
