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
import { imagesAPartager, imagesDuFichier, rangerImages, type ImagesLues } from "@/parcours/fichierPartage";
import { empreinteDe, estUnLien, fragmentDansLeTexte, lireLien, SANS_PARTAGE, type LienLu, type PartageLu } from "@/parcours/lien";
import { importerPartage, type Import } from "@/parcours/partage";
import { ANNEES_GEREES, SAISIE_VIDE } from "@/parcours/saisie";
import { etapePourComparer, type Etape } from "@/parcours/parcours";
import * as rangement from "@/parcours/simulations";
import type { ACreer, Simulation } from "@/parcours/simulations";
import { ecrireAdresse, garderEtatDeNext, idDansLAdresse, retirerLienDeLAdresse } from "./adresse";
import { CadreLien } from "./cadreLien";
import { Accueil, NouvelleAnnee, type ACommencer, type GestesSimulation, type Mode } from "./accueil";
import Ecran, { type EtatGarde } from "./ecran";
import type { VersAnnee } from "./etapes";
import { NavigationAnnees } from "./navigationAnnees";
import { BilanImport } from "./partager";
import { Encadre } from "./ui";

type Vue = { page: "accueil" } | { page: "nouvelle"; debut: ACommencer; retour: string | null } | { page: "simulation"; id: string };

const INCONNUE =
  "La simulation demandée n'est pas enregistrée dans ce navigateur. Elle a pu être supprimée, ou créée dans un autre navigateur. Son lien de sauvegarde, si vous l'avez gardé, permet de la retrouver.";

const idDe = (vue: Vue) => (vue.page === "simulation" ? vue.id : null);

/** Simulation à qui rattacher les images d'avant, tant que leur copie n'est pas terminée. */
const IMAGES_ANCIENNES = "ir-couple:images-anciennes";

const NON_GARDEE =
  "Votre navigateur n'a pas pu enregistrer vos dernières réponses. Vous pouvez continuer, mais elles seront perdues si vous fermez cette page.";

/** En octets, très au-dessus d'un partage réel : un gros fichier choisi par erreur n'est pas lu. */
const TAILLE_MAXIMALE_FICHIER = 60_000_000;

const PARTAGE_NON_GARDE =
  "Votre navigateur n'a pas pu enregistrer toutes ces simulations. Vous pouvez les consulter, mais elles seront perdues si vous fermez cette page.";

const IMAGES_NON_GARDEES =
  "Votre navigateur n'a pas pu enregistrer toutes les images des documents. Vos simulations sont complètes, mais certaines images ne s'afficheront pas.";

const PERDUE =
  "Cette simulation a été renommée ou supprimée dans un autre onglet. Vos dernières réponses n'ont pas été enregistrées.";

export default function Application() {
  const [magasin] = useState(magasinDuNavigateur);
  const [depart] = useState(demarrer);
  const [simulations, setSimulations] = useState<Simulation[]>(depart.simulations);
  const [vue, setVue] = useState<Vue>(depart.vue);
  const [choisies, setChoisies] = useState<string[]>(depart.choisies);
  /** Gardé ici, et pas dans la liste, pour la retrouver telle quelle en quittant une simulation. */
  const [replies, setReplies] = useState<ReadonlySet<string>>(new Set());
  const [message, setMessage] = useState<string | null>(null);
  /** Ce que le dernier partage reçu a ajouté. */
  const [recu, setRecu] = useState<Import | null>(null);
  /** Change quand un autre onglet a modifié la simulation ouverte : l'écran repart de ce qui est gardé. */
  const [revision, setRevision] = useState(0);
  const courantes = useRef(simulations);
  /** Simulations dont le navigateur a refusé la création, ou la dernière écriture : la page est seule à les connaître. */
  const nonGardees = useRef(new Map<string, "creation" | "ecriture">());
  const affichee = useRef(vue);
  /** L'étape que le couple compare, quand la simulation ouverte n'a pas pu la montrer : l'année suivante la retrouve. */
  const etapeComparee = useRef<{ repli: Etape; voulue: Etape } | null>(null);
  const dejaAffichee = useRef(false);
  const adresseSuivie = useRef(false);

  const poser = useCallback((liste: Simulation[]) => {
    courantes.current = liste;
    setSimulations(liste);
  }, []);

  /** `remplacer` : la page quittée n'existe plus, le bouton Précédent ne doit pas y revenir. */
  const montrer = useCallback((suivante: Vue, remplacer = false) => {
    // Le lien affiché est celui de la simulation que l'on quitte.
    retirerLienDeLAdresse(idDe(affichee.current));
    ecrireAdresse(idDe(suivante), remplacer);
    setVue(suivante);
    affichee.current = suivante;
    etapeComparee.current = null;
    setRecu(null);
    setMessage(suivante.page === "simulation" && nonGardees.current.has(suivante.id) ? NON_GARDEE : null);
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
      setChoisies(rangement.versionsChoisies(window.localStorage));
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
      if (etat.etape !== actuelle.etape) {
        etapeComparee.current = null;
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
        retirerLienDeLAdresse(actuelle.id);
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
        retirerLienDeLAdresse(actuelle.id);
      }
      // Le nom suit les prénoms et l'année au changement d'étape, pas à chaque lettre.
      remplacer(
        issue === "gardee" &&
          (etat.etape !== actuelle.etape ||
            etat.saisie.avis !== actuelle.saisie.avis ||
            etat.saisie.annee !== actuelle.saisie.annee)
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

  const recevoir = useCallback(
    (lu: LienLu | PartageLu, images?: ImagesLues) => {
      if ("erreur" in lu) {
        montrer({ page: "accueil" });
        setMessage(lu.erreur);
        return;
      }
      if ("partage" in lu) {
        const recus = importerPartage(
          window.localStorage,
          courantes.current,
          rangement.versionsChoisies(window.localStorage),
          lu.partage,
          images,
        );
        recus.nonGardees.forEach((nonGardee) => nonGardees.current.set(nonGardee, "creation"));
        poser(recus.simulations);
        setChoisies(recus.choisies);
        montrer({ page: "accueil" });
        setRecu(recus);
        setMessage(recus.nonGardees.length > 0 ? PARTAGE_NON_GARDE : null);
        void Promise.all(
          recus.images
            .filter(({ id: recue }) => !recus.nonGardees.includes(recue))
            .map(async ({ id: recue, images: recues }) => {
              const gardees = await rangerImages(imagesDe(magasin, recue), recues);
              if (!courantes.current.some((simulation) => simulation.id === recue)) {
                await oublierImages(imagesDe(magasin, recue));
              }
              return gardees;
            }),
        ).then((issues) => {
          if (issues.includes(false)) {
            setMessage((actuel) => actuel ?? IMAGES_NON_GARDEES);
          }
        });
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
    },
    [ajouter, magasin, montrer, poser, remplacer],
  );

  useEffect(() => {
    const ouvrirLeLien = async (hash: string) => {
      const lu = await lireLien(hash);
      if (window.location.hash !== hash) {
        return;
      }
      retirerLienDeLAdresse(idDe(affichee.current));
      recevoir(lu);
    };
    const ouvrirLaSimulation = (demandee: string) => {
      if (demandee === idDe(affichee.current)) {
        return;
      }
      if (courantes.current.some((simulation) => simulation.id === demandee)) {
        montrer({ page: "simulation", id: demandee });
      } else {
        montrer({ page: "accueil" }, true);
        setMessage(INCONNUE);
      }
    };
    /** Rend faux quand l'adresse ne désigne ni un lien, ni une simulation. */
    const suivreLAdresse = () => {
      const { hash } = window.location;
      const demandee = idDansLAdresse(hash);
      if (estUnLien(hash)) {
        void ouvrirLeLien(hash);
      } else if (demandee !== null) {
        ouvrirLaSimulation(demandee);
      } else {
        return false;
      }
      return true;
    };
    garderEtatDeNext();
    if (!suivreLAdresse() && affichee.current.page === "simulation") {
      if (adresseSuivie.current) {
        // Le menu du site ramène à toutes les simulations, même si l'une d'elles était restée ouverte.
        montrer({ page: "accueil" });
      } else {
        // Une simulation de la version précédente vient d'être reprise.
        ecrireAdresse(idDe(affichee.current), true);
      }
    }
    adresseSuivie.current = true;
    // Un favori, une ligne de la liste ou le bouton Précédent ne rechargent pas la page : seul le « # » change.
    const surAdresse = () => {
      garderEtatDeNext();
      if (!suivreLAdresse()) {
        montrer({ page: "accueil" });
      }
    };
    // Le lien « Simulateur » du menu mène à la page déjà affichée : rien d'autre ne signale ce clic.
    const surMenu = (event: MouseEvent) => {
      const nouvelOnglet = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
      if (!nouvelOnglet && event.target instanceof Element && event.target.closest(`a[href="${window.location.pathname}"]`)) {
        montrer({ page: "accueil" });
      }
    };
    window.addEventListener("hashchange", surAdresse);
    document.addEventListener("click", surMenu, true);
    return () => {
      window.removeEventListener("hashchange", surAdresse);
      document.removeEventListener("click", surMenu, true);
    };
  }, [montrer, recevoir]);

  const images = useMemo(() => imagesDe(magasin, id ?? ""), [magasin, id]);

  function commencer(mode: Mode, debut?: ACommencer) {
    ajouter({
      saisie: { ...SAISIE_VIDE, mode, ...debut, anneeChoisie: debut !== undefined },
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
      montrer({ page: "accueil" }, true);
    },
    compter: (simulation) => setChoisies(rangement.choisirVersion(window.localStorage, simulation, courantes.current, choisies)),
    lienCopie: (simulation) => marquerSauvee(simulation.id),
    imagesDe: (partagees) => imagesAPartager(magasin, partagees),
    ouvrirFichier: async (fichier) => {
      const texte = fichier.size > TAILLE_MAXIMALE_FICHIER ? "" : await fichier.text();
      const fragment = fragmentDansLeTexte(texte);
      recevoir(fragment === null ? { erreur: SANS_PARTAGE } : await lireLien(fragment), imagesDuFichier(texte));
    },
  };

  /** Passe à une autre année, ou à une autre version, en restant sur l'étape affichée. */
  function comparer(quittee: Simulation, cible: Simulation) {
    const enCours = etapeComparee.current;
    const voulue = enCours?.repli === quittee.etape ? enCours.voulue : quittee.etape;
    const etape = etapePourComparer(cible, voulue);
    if (etape !== cible.etape) {
      const deplacee = { ...cible, etape };
      if (rangement.mettreAJour(window.localStorage, deplacee) === "gardee") {
        nonGardees.current.delete(cible.id);
      }
      remplacer(deplacee);
    }
    gestes.ouvrir(cible);
    etapeComparee.current = etape === voulue ? null : { repli: etape, voulue };
  }

  /** Mène à la simulation du même couple pour cette année, ou à sa création ; null si ce n'est pas possible. */
  function versAnnee({ id: quittee, saisie }: Simulation, annee: number): VersAnnee | null {
    const versions = rangement.versionsDuCouple(simulations, saisie, annee);
    if (!versions || !ANNEES_GEREES.some((geree) => geree === annee)) {
      return null;
    }
    const [version] = versions;
    return version
      ? { existe: true, aller: () => gestes.ouvrir(version) }
      : {
          existe: false,
          aller: () => montrer({ page: "nouvelle", debut: { prenoms: saisie.prenoms, annee }, retour: quittee }),
        };
  }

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
        versAnnee={(annee) => versAnnee(ouverte, annee)}
        cadre={<CadreLien simulation={ouverte} sauvee={() => marquerSauvee(ouverte.id)} />}
        navigation={
          <>
            {alerte}
            <NavigationAnnees
              simulation={ouverte}
              simulations={simulations}
              gestes={gestes}
              comparer={(cible) => comparer(ouverte, cible)}
              preparer={(debut) => montrer({ page: "nouvelle", debut, retour: ouverte.id })}
              accueil={() => montrer({ page: "accueil" })}
            />
          </>
        }
      />
    );
  }

  const replier = (cles: string[], repli: boolean) =>
    setReplies((courants) => {
      const suivants = new Set(courants);
      for (const cle of cles) {
        if (repli) {
          suivants.add(cle);
        } else {
          suivants.delete(cle);
        }
      }
      return suivants;
    });

  return (
    <div
      className={`mx-auto flex w-full flex-col gap-5 px-4 py-8 ${vue.page !== "nouvelle" && simulations.length > 0 ? "max-w-7xl" : "max-w-3xl"}`}
    >
      <header>
        <p className="text-sm font-medium text-accent">Impôt sur le revenu du couple</p>
        <h1 className="text-2xl font-semibold tracking-tight">Rééquilibrage</h1>
      </header>
      {alerte}
      {recu ? <BilanImport recu={recu} /> : null}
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
          choisies={choisies}
          replies={replies}
          replier={replier}
          gestes={gestes}
          commencer={(mode) => commencer(mode)}
          preparer={(debut) => montrer({ page: "nouvelle", debut, retour: null })}
          toutSupprimer={() => {
            rangement.toutSupprimer(window.localStorage);
            poser([]);
            setChoisies([]);
            void oublierImages(magasin);
            montrer({ page: "accueil" });
          }}
        />
      )}
    </div>
  );
}

function demarrer(): { simulations: Simulation[]; choisies: string[]; vue: Vue; ancienne: string | null } {
  try {
    const ancienne = rangement.reprendreAncienne(window.localStorage);
    const simulations = rangement.lister(window.localStorage);
    const id = ancienne?.id ?? idDansLAdresse(window.location.hash);
    return {
      simulations,
      choisies: rangement.versionsChoisies(window.localStorage),
      vue: id && simulations.some((simulation) => simulation.id === id) ? { page: "simulation", id } : { page: "accueil" },
      ancienne: ancienne?.id ?? null,
    };
  } catch {
    // Stockage interdit : l'outil reste utilisable, sans rien garder.
    return { simulations: [], choisies: [], vue: { page: "accueil" }, ancienne: null };
  }
}
