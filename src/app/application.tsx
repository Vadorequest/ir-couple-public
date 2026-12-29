"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  copierImages,
  imagesDe,
  magasinDuNavigateur,
  oublierImages,
  rattacherImagesAnciennes,
} from "@/parcours/imagesZones";
import { bilanDe } from "@/parcours/bilan";
import { empreinteDe, estUnLien, lireFragment } from "@/parcours/lien";
import { SAISIE_VIDE } from "@/parcours/saisie";
import * as rangement from "@/parcours/simulations";
import type { ACreer, Simulation } from "@/parcours/simulations";
import { CadreLien, retirerLienDeLAdresse } from "./cadreLien";
import { Accueil, NouvelleAnnee, type ACommencer, type GestesSimulation, type Mode } from "./accueil";
import Ecran, { type EtatGarde } from "./ecran";
import { NavigationAnnees } from "./navigationAnnees";
import { Encadre } from "./ui";

type Vue = { page: "accueil" } | { page: "nouvelle"; debut: ACommencer; retour: string | null } | { page: "simulation"; id: string };

/** La simulation ouverte est propre à l'onglet : deux onglets peuvent en montrer deux. */
const OUVERTE = "ir-couple:ouverte";

/** Simulation à qui rattacher les images d'avant, tant que leur copie n'est pas terminée. */
const IMAGES_ANCIENNES = "ir-couple:images-anciennes";

const NON_GARDEE =
  "Votre navigateur n'a pas pu enregistrer vos dernières réponses. Vous pouvez continuer, mais elles seront perdues si vous fermez cette page.";

const PERDUE =
  "Cette simulation a été renommée ou supprimée dans un autre onglet. Vos dernières réponses n'ont pas été enregistrées.";

export default function Application() {
  const [magasin] = useState(magasinDuNavigateur);
  const [depart] = useState(demarrer);
  const [simulations, setSimulations] = useState<Simulation[]>(depart.simulations);
  const [vue, setVue] = useState<Vue>(depart.vue);
  const [message, setMessage] = useState<string | null>(null);
  /** Change quand un autre onglet a modifié la simulation ouverte : l'écran repart de ce qui est gardé. */
  const [revision, setRevision] = useState(0);
  const courantes = useRef(simulations);
  /** Simulations dont le navigateur a refusé la création, ou la dernière écriture : la page est seule à les connaître. */
  const nonGardees = useRef(new Map<string, "creation" | "ecriture">());
  const affichee = useRef(vue);
  const dejaAffichee = useRef(false);

  const poser = useCallback((liste: Simulation[]) => {
    courantes.current = liste;
    setSimulations(liste);
  }, []);

  const montrer = useCallback((suivante: Vue) => {
    setVue(suivante);
    affichee.current = suivante;
    setMessage(suivante.page === "simulation" && nonGardees.current.has(suivante.id) ? NON_GARDEE : null);
    // Le lien affiché est celui de la simulation que l'on quitte.
    retirerLienDeLAdresse();
    try {
      if (suivante.page === "simulation") {
        window.sessionStorage.setItem(OUVERTE, suivante.id);
      } else {
        window.sessionStorage.removeItem(OUVERTE);
      }
    } catch {
      // Sans ce repère, un rafraîchissement revient à l'accueil.
    }
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const { localStorage } = window;
    try {
      if (rangement.ancienneEnAttente(localStorage)) {
        return;
      }
      if (depart.ancienne) {
        localStorage.setItem(IMAGES_ANCIENNES, depart.ancienne);
      }
      const attendue = localStorage.getItem(IMAGES_ANCIENNES);
      const cible = depart.simulations.some((simulation) => simulation.id === attendue) ? attendue : null;
      void rattacherImagesAnciennes(magasin, cible).then((termine) => {
        if (termine) {
          localStorage.removeItem(IMAGES_ANCIENNES);
        }
      });
    } catch {
      // Stockage interdit ou plein : les anciennes images restent en place.
    }
  }, [depart, magasin]);

  useEffect(() => {
    const relire = (aChange: (ouverte: Simulation, rangee: Simulation) => boolean) => {
      const enMemoire = courantes.current.filter(({ id }) => nonGardees.current.has(id));
      const rangees = rangement.lister(window.localStorage).filter(({ id }) => !nonGardees.current.has(id));
      const ouverte = courantes.current.find(
        ({ id }) => affichee.current.page === "simulation" && id === affichee.current.id,
      );
      const rangee = rangees.find(({ id }) => id === ouverte?.id);
      poser([...rangees, ...enMemoire]);
      if (ouverte && rangee && aChange(ouverte, rangee)) {
        setRevision((numero) => numero + 1);
      }
    };
    const surChangement = (event: StorageEvent) => {
      if (event.storageArea === window.localStorage && rangement.estCleDeSimulation(event.key)) {
        relire((ouverte) => rangement.estCleDe(event.key, ouverte));
      }
    };
    // Next garde cette page en mémoire quand on en visite une autre, mais elle n'entend plus les autres onglets.
    if (dejaAffichee.current) {
      relire((ouverte, rangee) => ouverte.modifieeLe !== rangee.modifieeLe || ouverte.etape !== rangee.etape);
    }
    dejaAffichee.current = true;
    window.addEventListener("storage", surChangement);
    return () => window.removeEventListener("storage", surChangement);
  }, [poser]);

  const remplacer = useCallback(
    (simulation: Simulation) => poser(courantes.current.map((autre) => (autre.id === simulation.id ? simulation : autre))),
    [poser],
  );

  const ouverte = vue.page === "simulation" ? simulations.find(({ id }) => id === vue.id) : undefined;
  const id = ouverte?.id;

  const garder = useCallback(
    (etat: EtatGarde) => {
      const actuelle = courantes.current.find((simulation) => simulation.id === id);
      if (!actuelle) {
        return;
      }
      const modifiee = {
        ...actuelle,
        ...etat,
        // Une fois le résultat atteint, une réponse modifiée explique à elle seule un résultat différent.
        resultatSauve:
          etat.saisie !== actuelle.saisie && bilanDe(actuelle).etat === "fini" ? undefined : actuelle.resultatSauve,
        modifieeLe: etat.saisie === actuelle.saisie ? actuelle.modifieeLe : new Date().toISOString(),
      };
      if (nonGardees.current.get(modifiee.id) === "creation") {
        // Elle n'a jamais été rangée : de la place a pu se libérer depuis.
        const rangee = rangement.rangerEnfin(window.localStorage, modifiee);
        if (rangee) {
          nonGardees.current.delete(rangee.id);
        }
        setMessage(rangee ? null : NON_GARDEE);
        retirerLienDeLAdresse();
        remplacer(rangee ? rangement.ajusterNom(window.localStorage, rangee) : modifiee);
        return;
      }
      const issue = rangement.mettreAJour(window.localStorage, modifiee);
      if (issue === "gardee") {
        nonGardees.current.delete(modifiee.id);
      } else if (issue === "refusee") {
        nonGardees.current.set(modifiee.id, "ecriture");
      }
      setMessage(issue === "gardee" ? null : issue === "refusee" || nonGardees.current.has(modifiee.id) ? NON_GARDEE : PERDUE);
      if (etat.saisie !== actuelle.saisie) {
        // L'adresse portait le lien d'avant cette modification : un rafraîchissement le rouvrirait.
        retirerLienDeLAdresse();
      }
      // Le nom suit les prénoms et l'année au changement d'étape, pas à chaque lettre.
      remplacer(
        issue === "gardee" && (etat.etape !== actuelle.etape || etat.saisie.avis !== actuelle.saisie.avis)
          ? rangement.ajusterNom(window.localStorage, modifiee)
          : modifiee,
      );
    },
    [id, remplacer],
  );

  const ajouter = useCallback(
    (contenu: ACreer) => {
      const { simulation, gardee } = rangement.creer(window.localStorage, contenu);
      if (!gardee) {
        nonGardees.current.set(simulation.id, "creation");
      }
      poser([...courantes.current, simulation]);
      montrer({ page: "simulation", id: simulation.id });
    },
    [montrer, poser],
  );

  const marquerSauvee = useCallback(
    (idSauvee: string) => {
      const actuelle = courantes.current.find((simulation) => simulation.id === idSauvee);
      if (actuelle) {
        const sauvee = { ...actuelle, empreinteSauvee: empreinteDe(actuelle.saisie) };
        rangement.mettreAJour(window.localStorage, sauvee);
        remplacer(sauvee);
      }
    },
    [remplacer],
  );

  useEffect(() => {
    // Un favori ouvert dans un onglet où l'outil est déjà affiché ne recharge pas la page : seul le « # » change.
    const ouvrirLeLien = async () => {
      const hash = window.location.hash;
      if (!estUnLien(hash)) {
        return;
      }
      const lu = await lireFragment(hash);
      if (window.location.hash !== hash) {
        return;
      }
      retirerLienDeLAdresse();
      if ("erreur" in lu) {
        montrer({ page: "accueil" });
        setMessage(lu.erreur);
        return;
      }
      const { resultat, ...contenu } = lu.contenu;
      const empreinte = empreinteDe(contenu.saisie);
      const identique = courantes.current.find((simulation) => empreinteDe(simulation.saisie) === empreinte);
      const sauvegarde = { empreinteSauvee: empreinte, resultatSauve: resultat };
      if (identique) {
        const retrouvee = { ...identique, ...sauvegarde };
        rangement.mettreAJour(window.localStorage, retrouvee);
        remplacer(retrouvee);
        montrer({ page: "simulation", id: retrouvee.id });
        setRevision((numero) => numero + 1);
        return;
      }
      ajouter({ ...contenu, ...sauvegarde });
    };
    void ouvrirLeLien();
    const surLien = () => void ouvrirLeLien();
    window.addEventListener("hashchange", surLien);
    return () => window.removeEventListener("hashchange", surLien);
  }, [ajouter, montrer, remplacer]);

  const images = useMemo(() => imagesDe(magasin, id ?? ""), [magasin, id]);

  function commencer(mode: Mode, debut?: ACommencer) {
    ajouter({
      saisie: { ...SAISIE_VIDE, mode, ...debut },
      etape: mode === "documents" ? "documents" : "declarants",
      validees: ["introduction"],
    });
  }

  const gestes: GestesSimulation = {
    ouvrir: (simulation) => montrer({ page: "simulation", id: simulation.id }),
    renommer: (simulation, nom) => {
      const resultat = rangement.renommer(window.localStorage, simulation, nom);
      if ("simulation" in resultat) {
        remplacer(resultat.simulation);
      }
      return resultat;
    },
    dupliquer: (simulation) => {
      const { simulation: copie, gardee } = rangement.dupliquer(window.localStorage, simulation);
      poser([...courantes.current, copie]);
      setMessage(gardee ? null : NON_GARDEE);
      if (!gardee) {
        nonGardees.current.set(copie.id, "creation");
      }
      void copierImages(imagesDe(magasin, simulation.id), imagesDe(magasin, copie.id)).then(() => {
        if (!courantes.current.some(({ id: gardeeId }) => gardeeId === copie.id)) {
          void oublierImages(imagesDe(magasin, copie.id));
        }
      });
    },
    supprimer: (simulation) => {
      rangement.supprimer(window.localStorage, simulation);
      poser(courantes.current.filter((autre) => autre.id !== simulation.id));
      void oublierImages(imagesDe(magasin, simulation.id));
      montrer({ page: "accueil" });
    },
  };

  const alerte = message ? <Encadre ton="attention">{message}</Encadre> : null;

  if (ouverte) {
    return (
      <Ecran
        key={`${ouverte.id}:${revision}`}
        simulation={ouverte}
        garder={garder}
        images={images}
        encoreGardee={() => courantes.current.some((simulation) => simulation.id === ouverte.id)}
        supprimer={() => gestes.supprimer(ouverte)}
        cadre={<CadreLien simulation={ouverte} sauvee={() => marquerSauvee(ouverte.id)} />}
        navigation={
          <>
            {alerte}
            <NavigationAnnees
              simulation={ouverte}
              simulations={simulations}
              gestes={gestes}
              preparer={(debut) => montrer({ page: "nouvelle", debut, retour: ouverte.id })}
              accueil={() => montrer({ page: "accueil" })}
            />
          </>
        }
      />
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-8">
      <header>
        <p className="text-sm font-medium text-accent">Impôt sur le revenu du couple</p>
        <h1 className="text-2xl font-semibold tracking-tight">Rééquilibrage</h1>
      </header>
      {alerte}
      {vue.page === "simulation" ? (
        <Encadre ton="attention">Cette simulation a été supprimée dans un autre onglet.</Encadre>
      ) : null}
      {vue.page === "nouvelle" ? (
        <NouvelleAnnee
          debut={vue.debut}
          commencer={(mode) => commencer(mode, vue.debut)}
          annuler={() => montrer(vue.retour ? { page: "simulation", id: vue.retour } : { page: "accueil" })}
        />
      ) : (
        <Accueil
          simulations={simulations}
          gestes={gestes}
          commencer={(mode) => commencer(mode)}
          preparer={(debut) => montrer({ page: "nouvelle", debut, retour: null })}
          toutSupprimer={() => {
            rangement.toutSupprimer(window.localStorage);
            poser([]);
            void oublierImages(magasin);
            montrer({ page: "accueil" });
          }}
        />
      )}
    </div>
  );
}

function demarrer(): { simulations: Simulation[]; vue: Vue; ancienne: string | null } {
  try {
    const ancienne = rangement.reprendreAncienne(window.localStorage);
    const simulations = rangement.lister(window.localStorage);
    const id = ancienne?.id ?? window.sessionStorage.getItem(OUVERTE);
    return {
      simulations,
      vue: id && simulations.some((simulation) => simulation.id === id) ? { page: "simulation", id } : { page: "accueil" },
      ancienne: ancienne?.id ?? null,
    };
  } catch {
    // Stockage interdit : l'outil reste utilisable, sans rien garder.
    return { simulations: [], vue: { page: "accueil" }, ancienne: null };
  }
}
