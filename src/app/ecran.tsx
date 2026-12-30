"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { formaterEuros } from "@/repartition/euros";
import type { Explication } from "@/repartition/expliquer";
import { imageDeZone, lireAvis } from "@/repartition/lireDocument";
import { NOMS_DOCUMENTS, explicationDe, nomDocumentDe } from "@/parcours/bilan";
import { conserverImages, conserverImagesDuDepot, imageConservee, sourcesDesLignes, oublierImages, type MagasinImages } from "@/parcours/imagesZones";
import { lignesImpotForfaitaire, promptVerification, type LignePrompt } from "@/repartition/promptVerification";
import { repartir, type PartageBonus } from "@/repartition/repartir";
import { resultatChange } from "@/parcours/lien";
import { anneeAttendue, type ResultatSauve, type Simulation } from "@/parcours/simulations";
import { etapeParId } from "@/parcours/catalogue";
import { comparaisonsDe, lignesNonTransmises } from "@/parcours/simulateurOfficiel";
import {
  anomaliesDe,
  avancementDe,
  blocageDe,
  capitauxMobiliersDe,
  etapesDe,
  lignesFoyerMontants,
  lignePromptDons,
  lignesPromptMontants,
  partsEnfants,
  plusLoinDe,
  premiereEtapeOuverte,
  prenomsAffiches,
  recapsDe,
  situationDe,
  soldeDe,
  TITRES,
  type Etape,
} from "@/parcours/parcours";
import {
  deposerAvis,
  deposerDeclaration,
  type Champ,
  type Origine,
  type Paire,
  type PosteSocial,
  type Refus,
  type Saisie,
  type ValeurLue,
} from "@/parcours/saisie";
import {
  Anterieurs,
  Compte,
  Declarants,
  Documents,
  Enfants,
  Epargne,
  EtapeMontant,
  Foyer,
  Introduction,
  Revenus,
  FICHIER_ILLISIBLE,
  type Contexte,
  type DocumentLu,
  type VersAnnee,
} from "./etapes";
import { EncartDon } from "./encartDon";
import { Repartition, Verification } from "./resultat";
import { SimulateurOfficiel } from "./simulateurOfficiel";
import { AvecConfirmation, Carte, Encadre, Jauge, PileVolets, Texte, Titre, type ContexteSource } from "./ui";

export type EtatGarde = Pick<Simulation, "saisie" | "etape" | "validees">;

/** Ces étapes montrent le résultat, ou s'en servent : elles attendent que tout soit réglé avant. */
const ETAPES_DU_RESULTAT: Etape[] = ["repartition", "verification", "simulateurOfficiel"];

/** Une simulation ouverte : le menu des étapes, l'étape en cours et le récapitulatif. */
export default function Ecran({
  simulation,
  garder,
  images,
  encoreGardee,
  supprimer,
  versAnnee,
  navigation,
  cadre,
}: {
  simulation: Simulation;
  /** Enregistre l'état courant. */
  garder: (etat: EtatGarde) => void;
  images: MagasinImages;
  /** Faux si la simulation a été supprimée pendant la lecture d'un document. */
  encoreGardee: () => boolean;
  supprimer: () => void;
  versAnnee: (annee: number) => VersAnnee | null;
  navigation: ReactNode;
  cadre: ReactNode;
}) {
  const [saisie, setSaisie] = useState<Saisie>(simulation.saisie);
  const [etape, setEtape] = useState<Etape>(simulation.etape);
  const [validees, setValidees] = useState<Set<Etape>>(() => new Set(simulation.validees));
  const [refus, setRefus] = useState<Refus | null>(null);
  /** Sur téléphone, le menu des étapes est replié pour que la question apparaisse d'abord. */
  const [menuOuvert, setMenuOuvert] = useState(false);
  const affiche = useRef(true);
  useEffect(() => {
    affiche.current = true;
    return () => {
      affiche.current = false;
    };
  }, []);
  const garde = useRef({ saisie, etape, validees });

  useEffect(() => {
    const dernier = garde.current;
    if (dernier.saisie === saisie && dernier.etape === etape && dernier.validees === validees) {
      return;
    }
    garde.current = { saisie, etape, validees };
    garder({ saisie, etape, validees: [...validees] });
  }, [saisie, etape, validees, garder]);

  const maj = (modifications: Partial<Saisie>) => setSaisie((courante) => ({ ...courante, ...modifications }));
  const prenoms = prenomsAffiches(saisie);
  const etapes = etapesDe(saisie);
  const index = Math.max(0, etapes.indexOf(etape));
  const plusLoin = plusLoinDe(saisie, validees);
  const blocage = blocageDe(saisie, etape);
  const avancement = avancementDe(saisie, validees);
  const resultat = useMemo(() => repartir(situationDe(saisie)), [saisie]);
  const anomalies = useMemo(() => anomaliesDe(saisie, resultat), [saisie, resultat]);

  const attendue = anneeAttendue({ saisie, validees: [...validees], nom: simulation.nom });

  const lue = (libelle: string) => saisie.lues.find((valeur) => valeur.libelle === libelle);
  const nomDocument = (source: ValeurLue) => nomDocumentDe(saisie, source);
  const contexteSource: ContexteSource = {
    nomDocument,
    image: (source) => imageConservee(images, source),
  };

  function aller(cible: Etape) {
    setRefus(null);
    setEtape(cible);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function continuer() {
    if (blocage) {
      return;
    }
    setValidees((liste) => new Set(liste).add(etape));
    const suivante = etapes[index + 1];
    if (suivante) {
      aller(suivante);
    }
  }

  function retour() {
    const precedente = etapes[index - 1];
    if (precedente) {
      aller(precedente);
    }
  }

  async function ajouter(origine: Origine, deposer: typeof deposerAvis, fichier: File) {
    try {
      const octets = new Uint8Array(await fichier.arrayBuffer());
      const lu = await lireAvis(octets.slice());
      if (!affiche.current) {
        // Le couple a quitté cette simulation pendant la lecture : rien n'est ajouté, pas même les images.
        // Le message l'attend s'il visitait seulement une autre page du site.
        setRefus({ erreur: "La lecture de ce document s'est arrêtée quand vous avez changé de page. Ajoutez-le de nouveau." });
        return;
      }
      const depot = deposer({ ...saisie, anneeChoisie: attendue !== null }, lu, fichier.name);
      if ("erreur" in depot) {
        setRefus(depot);
        return;
      }
      const document = depot.saisie[origine];
      const avancement = {
        avant: avancementDe(saisie, validees).affiche,
        apres: avancementDe(depot.saisie, validees).affiche,
      };
      setRefus(null);
      setSaisie({ ...depot.saisie, [origine]: document && { ...document, avancement } });
      await conserverImagesDuDepot(depot, origine, octets, images, imageDeZone);
      if (!encoreGardee()) {
        await oublierImages(images);
      }
    } catch {
      setRefus({ erreur: FICHIER_ILLISIBLE });
    }
  }

  async function lire(fichier: File): Promise<DocumentLu | null> {
    try {
      const octets = new Uint8Array(await fichier.arrayBuffer());
      return { lu: await lireAvis(octets.slice()), octets };
    } catch {
      return null;
    }
  }

  async function garderImages(lignes: PosteSocial[], documents: DocumentLu[]) {
    const sources = sourcesDesLignes(lignes);
    for (const { lu, octets } of documents) {
      const origine: Origine = lu.modele === "declaration-en-ligne" ? "declaration" : "avis";
      await conserverImages(
        images,
        sources.filter((source) => source.origine === origine),
        (zone) => imageDeZone(octets, zone),
      );
    }
    if (!encoreGardee()) {
      await oublierImages(images);
    }
  }

  const contexte: Contexte = {
    lire,
    garderImages: (lignes, documents) => void garderImages(lignes, documents),
    saisie,
    maj,
    prenoms,
    source: contexteSource,
    lue,
    retour,
    continuer,
    blocage,
  };

  const partsIndividuelles = partsEnfants(saisie).map((extra) => 1 + extra) as Paire<number>;
  const ouverte = premiereEtapeOuverte(saisie, "repartition");
  const explication =
    ETAPES_DU_RESULTAT.includes(etape) && ouverte === null
      ? explicationDe(saisie, anomalies.length > 0)
      : null;

  function renduEtape() {
    const definition = etapeParId(etape);
    switch (definition.composant) {
      case "introduction":
        return (
          <Introduction
            choisir={(mode) => {
              maj({ mode });
              setValidees((liste) => new Set(liste).add("introduction"));
              aller(mode === "documents" ? "documents" : "declarants");
            }}
          />
        );
      case "documents":
        return (
          <Documents
            contexte={contexte}
            deposerAvis={(fichier) => void ajouter("avis", deposerAvis, fichier)}
            deposerDeclaration={(fichier) => void ajouter("declaration", deposerDeclaration, fichier)}
            attendue={attendue}
            refus={refus}
            versAnnee={versAnnee}
          />
        );
      case "declarants":
        return <Declarants contexte={contexte} />;
      case "foyer":
        return <Foyer contexte={contexte} />;
      case "enfants":
        return <Enfants contexte={contexte} />;
      case "revenus":
        return <Revenus contexte={contexte} />;
      case "epargne":
        return <Epargne contexte={contexte} />;
      case "montant":
        return definition.montant ? <EtapeMontant contexte={contexte} etape={{ ...definition, montant: definition.montant }} /> : null;
      case "compte":
        return <Compte contexte={contexte} />;
      case "anterieurs":
        return <Anterieurs contexte={contexte} />;
      default:
        return null;
    }
  }

  return (
    <PileVolets>
    <div className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-8 lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start xl:grid-cols-[13rem_minmax(0,1fr)_17rem]">
      <nav aria-label="Étapes" className="flex flex-col gap-4 lg:sticky lg:top-6 lg:row-span-2">
        <div>
          <p className="text-sm font-medium text-accent">Impôt sur le revenu du couple</p>
          <h1 className="text-2xl font-semibold tracking-tight">Rééquilibrage</h1>
        </div>
        <button
          type="button"
          aria-expanded={menuOuvert}
          aria-controls="menu-etapes"
          onClick={() => setMenuOuvert((ouvert) => !ouvert)}
          className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-left text-sm lg:hidden"
        >
          <span>
            Étape {etapes.indexOf(etape) + 1} sur {etapes.length} : {TITRES[etape]}
          </span>
          <span className="shrink-0 text-accent underline underline-offset-2">
            {menuOuvert ? "Fermer" : "Voir les étapes"}
          </span>
        </button>
        <ol id="menu-etapes" className={`${menuOuvert ? "flex" : "hidden"} flex-col gap-1 lg:flex`}>
          {etapes.map((identifiant, position) => {
            const courante = identifiant === etape;
            const accessible = position <= plusLoin;
            const faite = validees.has(identifiant) && blocageDe(saisie, identifiant) === null;
            return (
              <li key={identifiant}>
                <button
                  type="button"
                  disabled={!accessible}
                  aria-current={courante ? "step" : undefined}
                  onClick={() => {
                    setMenuOuvert(false);
                    aller(identifiant);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm ${
                    courante
                      ? "bg-accent text-white"
                      : accessible
                        ? "text-stone-900 hover:bg-white"
                        : "text-stone-400"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                      courante ? "bg-white/20" : faite ? "bg-accent text-white" : "bg-stone-200 text-stone-600"
                    }`}
                  >
                    {faite && !courante ? "✓" : position + 1}
                  </span>
                  {TITRES[identifiant]}
                </button>
              </li>
            );
          })}
        </ol>
        <AvecConfirmation
          libelle="Supprimer cette simulation"
          question="Vos réponses et les images de vos documents seront effacées de ce navigateur."
          confirmer={supprimer}
        />
      </nav>

      <main className="flex min-w-0 flex-col gap-5">
        {navigation}
        <div className="xl:hidden">{cadre}</div>
        <Avancement saisie={avancement.saisie} validation={avancement.validation} affiche={avancement.affiche} />

        {etape === "repartition" && explication && simulation.resultatSauve ? (
          <ResultatDuLien sauve={simulation.resultatSauve} actuel={resultat.reequilibrage} prenoms={prenoms} />
        ) : null}
        {renduEtape()}
        {ETAPES_DU_RESULTAT.includes(etape) && ouverte !== null ? (
          <Carte>
            <Titre>Une question reste à régler</Titre>
            <Texte>
              Le résultat ne s&apos;affiche qu&apos;une fois toutes les étapes complètes. Il reste à compléter
              l&apos;étape {TITRES[ouverte]} : {blocageDe(saisie, ouverte)}
            </Texte>
            <button
              type="button"
              className="self-start rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white"
              onClick={() => aller(ouverte)}
            >
              Aller à l&apos;étape {TITRES[ouverte]}
            </button>
          </Carte>
        ) : null}
        {etape === "repartition" && explication ? (
          <Repartition
            explication={explication}
            anomalies={anomalies}
            prenoms={prenoms}
            choisir={(methode) => maj({ methode })}
            surcout={resultat.surcout}
            impotHorsSurcout={resultat.impotBareme - resultat.surcout.montant}
            exoneres={saisie.exoneres}
            choisirSurcout={(choixSurcout) => maj({ choixSurcout })}
            partageBonus={resultat.partageBonus}
            choisirPartageBonus={(choixPartageBonus) => maj({ choixPartageBonus })}
            ouvrir={aller}
            retour={retour}
            continuer={continuer}
            lectures={saisie.lues}
            source={contexte.source}
          />
        ) : null}
        {etape === "verification" && explication ? (
          <Verification
            texte={texteDeVerification(saisie, prenoms, explication, anomalies, partsIndividuelles, nomDocument)}
            naissance={saisie.declares.some(({ naissance }) => naissance !== null)}
            retour={retour}
          />
        ) : null}
        {etape === "simulateurOfficiel" && explication ? (
          <SimulateurOfficiel saisie={saisie} maj={maj} prenoms={prenoms} source={contexte.source} retour={retour} continuer={continuer} />
        ) : null}
      </main>

      <aside className="lg:col-start-2 xl:sticky xl:top-6 xl:col-start-3 xl:row-start-1 flex flex-col gap-4">
        <div className="hidden xl:block">{cadre}</div>
        <EncartDon />
        <Suivi saisie={saisie} prenoms={prenoms} vues={new Set(etapes.slice(0, plusLoin + 1))} phrase={explication?.retenue.phrase} />
      </aside>
    </div>
    </PileVolets>
  );
}

/** Un vieux lien peut donner un autre résultat : le couple doit savoir que ce n'est pas celui qu'il a gardé. */
function ResultatDuLien({ sauve, actuel, prenoms }: { sauve: ResultatSauve; actuel: ResultatSauve; prenoms: Paire<string> }) {
  if (!resultatChange(sauve, actuel)) {
    return null;
  }
  const verdict = ({ de, montantEuros }: ResultatSauve) =>
    montantEuros === 0
      ? "aucun versement n'est nécessaire"
      : `${prenoms[de]} devrait verser ${formaterEuros(montantEuros)} à ${prenoms[de === 0 ? 1 : 0]}`;
  return (
    <Encadre ton="attention" titre="Le résultat a changé depuis la sauvegarde de ce lien">
      Le jour de la sauvegarde, l&apos;outil donnait ce résultat : {verdict(sauve)}. Le résultat ci-dessous est différent, car
      le calcul de l&apos;outil a été corrigé depuis, ou parce que vous avez complété des réponses.
    </Encadre>
  );
}

function texteDeVerification(
  saisie: Saisie,
  prenoms: Paire<string>,
  explication: Explication,
  anomalies: ReturnType<typeof anomaliesDe>,
  partsIndividuelles: Paire<number>,
  nomDocument: (source: ValeurLue) => string,
): string {
  const documentDe = (libelle: string) => {
    const lu = saisie.lues.find((valeur) => valeur.libelle === libelle);
    return lu ? { valeur: lu.valeur, document: nomDocument(lu) } : null;
  };
  const origine = (champ: Champ, valeur: number) => {
    const lu = saisie.lus[champ];
    if (!lu) {
      return "saisi par l'utilisateur";
    }
    return lu.valeur === valeur
      ? `lu sur ${nomDocument(lu)}`
      : `corrigé par l'utilisateur ; ${nomDocument(lu)} indique ${formaterEuros(lu.valeur)}`;
  };
  const paire = (champ: "salaires" | "bnc" | "per" | "exoneres"): Paire<string> => [
    origine(`${champ}.0` as Champ, saisie[champ][0]),
    origine(`${champ}.1` as Champ, saisie[champ][1]),
  ];
  const situation = situationDe(saisie);
  const resultat = repartir(situation);
  const declarants: LignePrompt[] = [
    { libelle: "Salaires, pensions et rentes nets", valeurs: saisie.salaires, provenance: paire("salaires") },
    { libelle: "Bénéfices non commerciaux nets", valeurs: saisie.bnc, provenance: paire("bnc") },
    { libelle: "Épargne retraite déduite", valeurs: saisie.per, provenance: paire("per") },
    ...lignesPromptMontants(saisie, "apresEpargne"),
    { libelle: "Revenus exonérés retenus pour le taux effectif", valeurs: saisie.exoneres, provenance: paire("exoneres") },
    ...lignesPromptMontants(saisie, "apresExoneres"),
    ...lignePromptDons(saisie),
    {
      libelle: "Versement libératoire (pour information, hors calcul)",
      valeurs: saisie.versementLiberatoire,
      provenance: ["saisi par l'utilisateur", "saisi par l'utilisateur"],
    },
    { libelle: "Impôt hors couple calculé par l'outil", valeurs: resultat.impotsIndividuels, provenance: ["calculé", "calculé"] },
  ];
  const documents = [
    saisie.avis ? NOMS_DOCUMENTS[saisie.avis.modele].replace(/^l'/, "") : null,
    saisie.declaration ? "déclaration des revenus" : null,
  ].filter(Boolean);
  return promptVerification({
    prenoms,
    annee: saisie.annee,
    partsFoyer: saisie.parts,
    partsIndividuelles,
    demiPartsPropres: situation.demiPartsPropres,
    documents: documents.length > 0 ? `${documents.join(" et ")}, vérifiés et complétés par l'utilisateur` : "saisie manuelle de l'utilisateur, d'après son avis d'impôt",
    declarants,
    foyer: [
      {
        libelle: "Impôt sur le revenu net du foyer",
        valeur: resultat.impotDuFoyer,
        provenance:
          saisie.impotFoyer === null ? "non indiqué : l'outil retient l'impôt net recalculé" : origine("impotFoyer", saisie.impotFoyer),
      },
      { libelle: "Impôt net recalculé par l'outil", valeur: resultat.impotMoteur, provenance: "calculé" },
      ...lignesImpotForfaitaire({
        impotLu: documentDe("Impôt proportionnel"),
        creditLu: documentDe("Crédit prélèvement forfaitaire"),
        revenus: capitauxMobiliersDe(saisie).somme,
        impotCalcule: resultat.forfaitaire.impot[0] + resultat.forfaitaire.impot[1],
        creditCalcule: resultat.forfaitaire.credit[0] + resultat.forfaitaire.credit[1],
      }),
      ...lignesFoyerMontants(saisie).map((ligne) => ({
        libelle: ligne.libelle,
        valeur: ligne.valeur,
        provenance: origine(ligne.champ, ligne.valeur),
      })),
      { libelle: "Avance sur les réductions et crédits d'impôt", valeur: saisie.avance, provenance: origine("avance", saisie.avance) },
      { libelle: "Solde d'impôt sur le revenu (négatif : remboursé), avant prélèvements sociaux", valeur: soldeDe(saisie), provenance: saisie.lues.some((valeur) => valeur.libelle === "Solde") ? "lu sur l'avis" : "calculé" },
    ],
    compte: compteDuPrompt(saisie.compte, prenoms),
    compteAvance: saisie.avance > 0 ? compteDuPrompt(saisie.compteAvance, prenoms) : undefined,
    reequilibragesAnterieurs: saisie.reequilibragesAnterieurs,
    horsCouple: explication.horsCouple,
    methodeChoisie: explication.retenue.titre,
    methodes: explication.methodes.map((methode) => ({ titre: methode.titre, parts: methode.parts, phrase: methode.phrase })),
    incertitudes: anomalies.map((anomalie) => `${anomalie.titre}. ${anomalie.texte}`),
    simulateurOfficiel: {
      comparaisons: comparaisonsDe(saisie).map(({ pour, adresse, manques, attendu }) => ({
        nom: pour === "foyer" ? "Le foyer" : `${prenoms[pour]}, en déclarant séparément`,
        adresse,
        manques,
        attendu,
      })),
      nonTransmises: lignesNonTransmises(saisie).map(({ nom, effet }) => `${nom}. ${effet}`),
    },
    complements: [
      ...(saisie.exoneres[0] + saisie.exoneres[1] > 0
        ? [
            "Ce foyer a des revenus exonérés retenus pour le taux effectif : le barème se calcule sur le revenu imposable plus ces revenus exonérés, n'est appliqué qu'à la part imposable, puis la décote s'applique. L'outil fait ce calcul pour l'impôt du foyer et pour l'impôt hors couple de chacun.",
          ]
        : []),
      ...(resultat.surcout.montant > 0
        ? [
            `Déclarer ensemble coûte ${formaterEuros(resultat.surcout.montant)} de plus que déclarer séparément : l'impôt du barème moins la somme des impôts hors couple. ${complementSurcout(resultat, prenoms)}`,
          ]
        : []),
      ...(resultat.partageBonus ? [complementPartageBonus(resultat.partageBonus, prenoms)] : []),
    ],
  });
}

function compteDuPrompt(compte: Saisie["compte"], prenoms: Paire<string>): string {
  if (compte === null) {
    return "non indiqué";
  }
  return compte === "commun" ? "compte joint" : `compte personnel (${prenoms[compte]})`;
}

function complementSurcout(resultat: ReturnType<typeof repartir>, prenoms: [string, string]): string {
  const parts = `${formaterEuros(resultat.surcout.applique[0])} pour ${prenoms[0]}, ${formaterEuros(resultat.surcout.applique[1])} pour ${prenoms[1]}`;
  if (resultat.surcout.choix === "quiALesRevenusExoneres") {
    return `L'utilisateur a choisi d'attribuer ce surcoût à qui a les revenus exonérés (${parts}) ; la méthode répartit l'impôt qui ne vient pas de ce surcoût.`;
  }
  if (resultat.surcout.choix === "lAutre" && resultat.surcout.applique[0] + resultat.surcout.applique[1] > 0) {
    return `L'utilisateur a choisi d'attribuer ce surcoût à l'autre personne (${parts}) ; la méthode répartit l'impôt qui ne vient pas de ce surcoût.`;
  }
  if (resultat.surcout.choix === "moitie") {
    return `L'utilisateur a choisi de couper ce surcoût en deux (${parts}) ; la méthode répartit l'impôt qui ne vient pas de ce surcoût.`;
  }
  return "L'utilisateur a laissé la méthode répartir tout l'impôt du barème, surcoût compris.";
}

function complementPartageBonus(partage: PartageBonus, prenoms: Paire<string>): string {
  const parts = ([p1, p2]: Paire<number>) => `${formaterEuros(p1)} pour ${prenoms[0]} et ${formaterEuros(p2)} pour ${prenoms[1]}`;
  return `Bonus partagé : la moitié de l'économie dépasse l'impôt hors couple de l'une des deux personnes. Les parts seraient de ${parts(partage.partsPartagees)} en coupant toute l'économie en deux. ${
    partage.choix === "toutPartager"
      ? `L'utilisateur a choisi ces parts : ${prenoms[partage.beneficiaire === 0 ? 1 : 0]} reverse ${formaterEuros(partage.complement)} à ${prenoms[partage.beneficiaire]}.`
      : `L'outil retient ${parts(partage.partsLimitees)} : ${prenoms[partage.beneficiaire === 0 ? 1 : 0]} garde les ${formaterEuros(partage.complement)} qu'il faudrait reverser à ${prenoms[partage.beneficiaire]} pour couper toute l'économie en deux. L'utilisateur a laissé ce choix par défaut, ou l'a confirmé.`
  }`;
}

function Avancement({ saisie, validation, affiche }: { saisie: number; validation: number; affiche: number }) {
  return (
    <div className="group relative flex">
      <Jauge libelle="Avancement" pourcentage={affiche} />
      <span
        role="tooltip"
        className="pointer-events-none absolute right-0 top-6 z-10 hidden w-72 rounded-lg bg-stone-900 px-3 py-2 text-xs leading-5 text-white group-hover:block"
      >
        Informations renseignées : {saisie} %. Informations vérifiées par vous : {validation} %. L&apos;avancement
        est la moyenne des deux.
      </span>
    </div>
  );
}

function Suivi({
  saisie,
  prenoms,
  vues,
  phrase,
}: {
  saisie: Saisie;
  prenoms: Paire<string>;
  vues: Set<Etape>;
  phrase?: string;
}) {
  const blocs: ReactNode[] = [];
  const bloc = (titre: string, lignes: [string, string][]) =>
    blocs.push(
      <div key={titre} className="flex flex-col gap-1 border-t border-stone-100 pt-3">
        <h3 className="text-sm font-medium text-stone-900">{titre}</h3>
        {lignes.map(([libelle, valeur]) => (
          <div key={libelle} className="flex justify-between gap-3 text-sm">
            <span className="text-stone-500">{libelle}</span>
            <span className="text-right font-medium tabular-nums text-stone-900">{valeur}</span>
          </div>
        ))}
      </div>,
    );
  for (const recap of recapsDe(saisie, prenoms, vues)) {
    bloc(recap.titre, recap.lignes);
  }
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-stone-500">Vos réponses</h2>
      {blocs.length > 0 ? blocs : <p className="text-sm text-stone-500">Vos réponses s&apos;afficheront ici, au fil des étapes.</p>}
      {phrase ? (
        <div className="border-t border-stone-100 pt-3 text-sm font-medium leading-6 text-accent">{phrase}</div>
      ) : null}
    </section>
  );
}
