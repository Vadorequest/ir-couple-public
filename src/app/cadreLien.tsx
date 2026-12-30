"use client";

import { useEffect, useState } from "react";
import { empreinteDe, estUnLien, fragmentDe } from "@/parcours/lien";
import { ANNEES_GEREES } from "@/parcours/saisie";
import { estIdentifiee, type Simulation } from "@/parcours/simulations";
import { NOM_DU_SITE } from "@/site/adresses";

const TITRE_DE_PAGE = `Rééquilibrage · ${NOM_DU_SITE}`;

/** Remet l'adresse et le titre ordinaires : le lien ne reste affiché que le temps d'ajouter le favori. */
export function retirerLienDeLAdresse(): void {
  if (estUnLien(window.location.hash)) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    document.title = TITRE_DE_PAGE;
  }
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
  const [pret, setPret] = useState<{ pour: Simulation; fragment: string } | null>(null);
  const [geste, setGeste] = useState<{ pour: Simulation["saisie"]; type: "copie" | "favori" | "echec" } | null>(null);
  const disponible = estIdentifiee(simulation);

  // Le lien est préparé d'avance : Safari refuse une copie qui attend un calcul après le clic.
  useEffect(() => {
    if (!disponible) {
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
  }, [simulation, disponible]);

  // Changer de page retire le lien de l'adresse : le revoir en revenant en arrière rouvrirait d'anciennes réponses.
  useEffect(() => {
    const surClic = (event: MouseEvent) => {
      const nouvelOnglet = event.metaKey || event.ctrlKey || event.shiftKey;
      if (!nouvelOnglet && event.target instanceof Element && event.target.closest('a[href^="/"]')) {
        retirerLienDeLAdresse();
        setGeste(null);
      }
    };
    document.addEventListener("click", surClic, true);
    return () => document.removeEventListener("click", surClic, true);
  }, []);

  const annee = simulation.saisie.annee;
  if (disponible && !ANNEES_GEREES.some((geree) => geree === annee)) {
    return (
      <section className="flex flex-col gap-1 rounded-2xl border border-stone-200 bg-white p-4 text-sm leading-6 text-stone-500 shadow-sm">
        <h2 className="font-semibold">Revenir à cette simulation</h2>
        <p>Aucun lien de sauvegarde n&apos;est proposé : l&apos;outil ne connaît pas le barème des revenus {annee}.</p>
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
  const fragment = pret?.pour === simulation ? pret.fragment : null;
  const adresse = () => `${window.location.origin}${window.location.pathname}#${fragment}`;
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
            try {
              await navigator.clipboard.writeText(adresse());
              setGeste({ pour: simulation.saisie, type: "copie" });
              sauvee();
            } catch {
              setGeste({ pour: simulation.saisie, type: "echec" });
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
      <p className="text-xs leading-5 text-stone-500">
        Toute personne qui a ce lien peut lire vos prénoms, vos montants et vos réponses, ainsi que vos années de
        naissance si vous les avez indiquées. L&apos;outil n&apos;y met ni votre nom de famille,
        ni vos documents, ni leurs images. Les textes que vous avez saisis y figurent, comme le nom de la simulation, ainsi que le
        nom des organismes qui vous ont versé des revenus de capitaux mobiliers.
      </p>
    </section>
  );
}
