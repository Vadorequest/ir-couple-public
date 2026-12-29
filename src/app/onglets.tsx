"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

/** Un seul contenu affiché à la fois. Les flèches, Début et Fin changent d'onglet au clavier. */
export function Onglets({ nom, onglets }: { nom: string; onglets: { titre: string; contenu: ReactNode }[] }) {
  const [actif, setActif] = useState(0);
  const boutons = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();

  function auClavier(evenement: KeyboardEvent) {
    const dernier = onglets.length - 1;
    const suivant = {
      ArrowRight: actif === dernier ? 0 : actif + 1,
      ArrowLeft: actif === 0 ? dernier : actif - 1,
      Home: 0,
      End: dernier,
    }[evenement.key];
    if (suivant === undefined) return;
    evenement.preventDefault();
    setActif(suivant);
    boutons.current[suivant]?.focus();
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label={nom} onKeyDown={auClavier} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {onglets.map(({ titre }, index) => (
          <button
            key={titre}
            ref={(bouton) => {
              boutons.current[index] = bouton;
            }}
            type="button"
            role="tab"
            id={`${id}-onglet-${index}`}
            aria-selected={index === actif}
            aria-controls={`${id}-contenu-${index}`}
            tabIndex={index === actif ? 0 : -1}
            onClick={() => setActif(index)}
            className={`rounded-lg border px-3 py-2.5 text-sm font-medium ${
              index === actif ? "border-accent bg-accent text-white" : "border-stone-300 bg-white text-stone-700 hover:border-accent"
            }`}
          >
            {titre}
          </button>
        ))}
      </div>
      {onglets.map(({ titre, contenu }, index) => (
        <div
          key={titre}
          role="tabpanel"
          id={`${id}-contenu-${index}`}
          aria-labelledby={`${id}-onglet-${index}`}
          hidden={index !== actif}
        >
          {contenu}
        </div>
      ))}
    </div>
  );
}
