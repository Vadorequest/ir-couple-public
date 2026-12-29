"use client";

import { useEffect } from "react";
import { SIMULATEUR } from "@/site/adresses";

/**
 * Le simulateur était sur l'accueil quand les premiers liens de sauvegarde ont été créés.
 * Ce qui suit le « # » passe d'une page à l'autre sans quitter le navigateur.
 */
export function RelaisLien() {
  useEffect(() => {
    const relayer = async () => {
      const { hash } = window.location;
      if (hash === "") {
        return;
      }
      const { estUnLien } = await import("@/parcours/lien");
      if (estUnLien(hash)) {
        window.location.replace(`${SIMULATEUR}${hash}`);
      }
    };
    const surLien = () => void relayer();
    surLien();
    window.addEventListener("hashchange", surLien);
    return () => window.removeEventListener("hashchange", surLien);
  }, []);
  return null;
}
