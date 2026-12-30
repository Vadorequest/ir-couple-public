"use client";

import { useEffect, useState } from "react";
import { empreinteDe, fragmentDe } from "@/parcours/lien";
import { ANNEES_GEREES } from "@/parcours/saisie";
import { estIdentifiee, type Simulation } from "@/parcours/simulations";
import { retirerLienDeLAdresse } from "./adresse";

/** Faux pour une année dont l'outil ne connaît pas le barème : son lien serait refusé à l'ouverture. */
function anneeGeree({ saisie }: Simulation): boolean {
  return ANNEES_GEREES.some((geree) => geree === saisie.annee);
}

export function lienPossible(simulation: Simulation): boolean {
  return estIdentifiee(simulation) && anneeGeree(simulation);
}

/** Le lien de sauvegarde, préparé d'avance : Safari refuse une copie qui attend un calcul après le clic. */
export function useFragment(simulation: Simulation): string | null {
  const [pret, setPret] = useState<{ pour: Simulation; fragment: string } | null>(null);
  const possible = lienPossible(simulation);
  useEffect(() => {
    if (!possible) {
      return;
    }
    let courant = true;
    void fragmentDe(simulation).then((fragment) => {
      if (courant) {
        setPret({ pour: simulation, fragment });
      }
    });
    return () => {
      courant = false;
    };
  }, [simulation, possible]);
  return pret?.pour === simulation ? pret.fragment : null;
}

/** L'adresse complète, à copier ou à écrire dans un fichier de partage. */
export function lienDe(fragment: string): string {
  return `${window.location.origin}${window.location.pathname}#${fragment}`;
}

/** Faux si le navigateur refuse la copie. */
export async function copierLeLien(fragment: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(lienDe(fragment));
    return true;
  } catch {
    return false;
  }
}

/** Ce qu'il faut savoir avant de copier un lien : le même texte partout où un lien se copie. */
export function AvertissementLien() {
  return (
    <p className="text-xs leading-5 text-stone-500">
      Toute personne qui a ce lien peut lire vos prénoms, vos montants et vos réponses, ainsi que vos années de
      naissance si vous les avez indiquées. L&apos;outil n&apos;y met ni votre nom de famille,
      ni vos documents, ni leurs images. Les textes que vous avez saisis y figurent, comme le nom de la simulation, ainsi que le
      nom des organismes qui vous ont versé des revenus de capitaux mobiliers.
    </p>
  );
}

/** Le raccourci qui ajoute un favori ; null sur un téléphone, où il faut passer par le menu du navigateur. */
function raccourci(): string | null {
  const agent = navigator.userAgent;
  if (/iPhone|iPad|Android/.test(agent) || (/Mac/.test(agent) && navigator.maxTouchPoints > 1)) {
    return null;
  }
  return /Mac/.test(agent) ? "⌘ D" : "Ctrl + D";
}

/** Le lien de sauvegarde, et ce qu'il faut en savoir : à jour, ou à remplacer. */
export function CadreLien({ simulation, sauvee }: { simulation: Simulation; sauvee: () => void }) {
  const [geste, setGeste] = useState<{ pour: Simulation["saisie"]; type: "copie" | "favori" | "echec" } | null>(null);
  const disponible = estIdentifiee(simulation);

  const fragment = useFragment(simulation);
  const { id } = simulation;

  // Changer de page retire le lien de l'adresse : le revoir en revenant en arrière rouvrirait d'anciennes réponses.
  useEffect(() => {
    const surClic = (event: MouseEvent) => {
      const nouvelOnglet = event.metaKey || event.ctrlKey || event.shiftKey;
      if (!nouvelOnglet && event.target instanceof Element && event.target.closest('a[href^="/"]')) {
        retirerLienDeLAdresse(id);
        setGeste(null);
      }
    };
    document.addEventListener("click", surClic, true);
    return () => document.removeEventListener("click", surClic, true);
  }, [id]);

  if (disponible && !anneeGeree(simulation)) {
    return (
      <section className="flex flex-col gap-1 rounded-2xl border border-stone-200 bg-white p-4 text-sm leading-6 text-stone-500 shadow-sm">
        <h2 className="font-semibold">Revenir à cette simulation</h2>
        <p>Aucun lien de sauvegarde n&apos;est proposé : l&apos;outil ne connaît pas le barème des revenus {simulation.saisie.annee}.</p>
      </section>
    );
  }

  if (!disponible) {
    return (
      <section className="flex flex-col gap-1 rounded-2xl border border-stone-200 bg-white p-4 text-sm leading-6 text-stone-500 shadow-sm">
        <h2 className="font-semibold">Revenir à cette simulation</h2>
        <p>Un lien de sauvegarde sera proposé ici une fois les prénoms et l&apos;année confirmés.</p>
      </section>
    );
  }

  const { empreinteSauvee } = simulation;
  const etat =
    empreinteSauvee === undefined ? "jamais" : empreinteSauvee === empreinteDe(simulation.saisie) ? "a-jour" : "perime";
  const dernier = geste?.pour === simulation.saisie ? geste.type : null;
  const touches = raccourci();
  const bouton = "rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-40";
  return (
    <section
      aria-label="Revenir à cette simulation"
      className={`flex flex-col gap-3 rounded-2xl border p-4 text-sm leading-6 shadow-sm transition-colors ${
        etat === "perime" ? "border-amber-400 bg-amber-50 text-amber-950 ring-2 ring-amber-300" : "border-stone-200 bg-white text-stone-700"
      }`}
    >
      <h2 className="flex items-center gap-2 font-semibold text-stone-900">
        {etat === "perime" ? <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-amber-500 motion-safe:animate-pulse" /> : null}
        Revenir à cette simulation
      </h2>
      <div aria-live="polite">
        {etat === "jamais" ? <p>Gardez ce lien pour retrouver toutes vos réponses plus tard, même sur un autre appareil.</p> : null}
        {etat === "a-jour" ? <p className="text-accent">✓ Votre dernier lien contient toutes vos réponses.</p> : null}
        {etat === "perime" ? (
          <p>
            Vos réponses ont changé depuis votre dernière sauvegarde. L&apos;ancien lien ouvre toujours les anciennes
            réponses : copiez le nouveau, ou remplacez votre favori.
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!fragment}
          className={`${bouton} bg-accent text-white hover:bg-accent/90`}
          onClick={async () => {
            const copie = fragment !== null && (await copierLeLien(fragment));
            setGeste({ pour: simulation.saisie, type: copie ? "copie" : "echec" });
            if (copie) {
              sauvee();
            }
          }}
        >
          {dernier === "copie" ? "✓ Lien copié" : "Copier le lien"}
        </button>
        <button
          type="button"
          disabled={!fragment}
          className={`${bouton} border border-stone-300 bg-white text-stone-800 hover:border-accent`}
          onClick={() => {
            window.history.replaceState(null, "", `#${fragment}`);
            document.title = simulation.nom;
            setGeste({ pour: simulation.saisie, type: "favori" });
            sauvee();
          }}
        >
          Ajouter aux favoris
        </button>
      </div>
      {dernier === "favori" ? (
        <p className="font-medium text-stone-900">
          {touches
            ? `Le lien est dans la barre d'adresse. Appuyez maintenant sur ${touches} pour l'ajouter à vos favoris.`
            : "Le lien est dans la barre d'adresse. Ajoutez maintenant cette page à vos favoris depuis le menu de votre navigateur."}
        </p>
      ) : null}
      {dernier === "echec" ? (
        <p className="font-medium text-amber-900">
          Votre navigateur a refusé la copie. Utilisez « Ajouter aux favoris », puis copiez la barre d&apos;adresse.
        </p>
      ) : null}
      <AvertissementLien />
    </section>
  );
}
