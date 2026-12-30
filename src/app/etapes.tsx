"use client";

import { useRef, useState, type ReactNode } from "react";
import { SEUIL_SOLDE } from "@/repartition/annees";
import { formaterEuros, formaterParts } from "@/repartition/euros";
import type { AvisLu } from "@/repartition/lireDocument";
import { eurosPrelevementDejaPris, moitiePossible, phrasePrelevementDejaPris, repartir, surplusDeParts } from "@/repartition/repartir";
import {
  aidesDe,
  ecrireLignes,
  ecrireParts,
  ecrireTotal,
  ligneAbsente,
  lireMontant,
  estActiviteIndependante,
  infosDe,
  sociauxNonDemandes,
  sourcesDetail,
  textesDe,
  etapeParId,
  type DefinitionEtape,
  type DefinitionMontant,
} from "@/parcours/catalogue";
import { SANS_ENFANT, TITRES, controlerRepartition, creditSansDeclarant, dateDesDonsUtile, dateReleveDons, doitCompterLesEnfants, moitieSansEffet, partsEnfants, phraseEffetCompte, postesDe, situationDe, soldeDe } from "@/parcours/parcours";
import { effetAnterieurs, effetDe, phraseEffetAvance } from "@/parcours/effets";
import { NOMS_DOCUMENTS } from "@/parcours/bilan";
import {
  declarantManquant,
  dejaOrigine,
  lignesGardees,
  reinitialiser,
  relireDeclarant,
  relireLignes,
  type Relecture,
} from "@/parcours/lignesOrigine";
import {
  ANNEES_GEREES,
  nomDeFamille,
  nomDeFamilleAvant,
  lireEuros,
  nouveauPoste,
  prenomPropose,
  prenomsPossibles,
  phraseAvisDejaDepose,
  phraseBilan,
  phraseDeclarationDejaDeposee,
  sommeDesLignes,
  type DocumentDepose,
  type CleOrigine,
  type Paire,
  type PosteSocial,
  type Refus,
  type Saisie,
  type ValeurLue,
} from "@/parcours/saisie";
import {
  Aide,
  Barre,
  Calcul,
  Carte,
  ChampEuros,
  ChiffreCite,
  Choix,
  Colonnes,
  Encadre,
  PhraseCitee,
  Repartition,
  SourcePart,
  Reste,
  Source,
  Texte,
  Titre,
  type ContexteSource,
} from "./ui";

export type Contexte = {
  saisie: Saisie;
  maj: (modifications: Partial<Saisie>) => void;
  prenoms: Paire<string>;
  source: ContexteSource;
  lue: (libelle: string) => ValeurLue | undefined;
  retour: () => void;
  continuer: () => void;
  blocage: string | null;
  /** Lit un document sans l'ajouter à la simulation ; null s'il est illisible. */
  lire: (fichier: File) => Promise<DocumentLu | null>;
  /** Garde l'image des zones d'où viennent ces lignes. Le document lui-même n'est pas gardé. */
  garderImages: (lignes: PosteSocial[], documents: DocumentLu[]) => void;
};

export type DocumentLu = { lu: AvisLu; octets: Uint8Array };

/** Le chemin vers la simulation du même couple pour une autre année, déjà commencée ou à créer. */
export type VersAnnee = { existe: boolean; aller: () => void };

export const FICHIER_ILLISIBLE =
  "Ce fichier n'a pas pu être lu. Vérifiez qu'il s'agit bien d'un PDF téléchargé depuis impots.gouv.fr.";

const IMPOTS_GOUV = "https://www.impots.gouv.fr/accueil";

function remplacer<T>(paire: Paire<T>, index: 0 | 1, valeur: T): Paire<T> {
  const copie: Paire<T> = [paire[0], paire[1]];
  copie[index] = valeur;
  return copie;
}

/* Introduction */

export function Introduction({ choisir }: { choisir: (mode: "documents" | "manuel") => void }) {
  return (
    <Carte>
      <div className="flex flex-col gap-3">
        <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
          Qui doit combien à qui, une fois l&apos;impôt payé ?
        </h2>
        <Texte>
          Quand on déclare en couple, l&apos;administration calcule un seul impôt, souvent prélevé sur le
          compte joint. Mais vous n&apos;avez ni les mêmes revenus, ni les mêmes dons, ni la même épargne
          retraite : chacun n&apos;a donc pas forcément à en payer la moitié.
        </Texte>
        <Texte>
          Cet outil calcule la part de l&apos;impôt que chacun devrait payer, afin que la
          répartition de cet impôt au sein de votre couple soit juste. Il vous présente trois façons de
          répartir l&apos;impôt, explique chacune d&apos;elles, et vous laisse choisir celle qui vous
          ressemble.
        </Texte>
        <Texte>Il s&apos;utilise une fois votre déclaration de revenus faite.</Texte>
      </div>
      <ChoixDuMode choisir={choisir} />
      <p className="text-sm leading-6 text-stone-500">
        Vos réponses restent dans ce navigateur, pour que vous puissiez reprendre plus tard. Rien
        n&apos;est envoyé à un serveur. À la fin, vous pourrez, si vous le souhaitez, comparer le résultat avec
        le simulateur officiel des impôts : l&apos;outil vous demandera d&apos;abord votre accord.
      </p>
    </Carte>
  );
}

/** Importer ses documents ou tout saisir : le même choix pour chaque nouvelle simulation. */
export function ChoixDuMode({ choisir }: { choisir: (mode: "documents" | "manuel") => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <button
        type="button"
        onClick={() => choisir("documents")}
        className="flex flex-col gap-1 rounded-2xl bg-accent px-5 py-4 text-left text-white hover:bg-accent/90"
      >
        <span className="font-semibold">Importer mes documents fiscaux</span>
        <span className="text-sm leading-6 text-white/85">
          La plupart des montants sont repris automatiquement. Il vous restera à les vérifier et à
          préciser ce que les documents ne disent pas.
        </span>
      </button>
      <button
        type="button"
        onClick={() => choisir("manuel")}
        className="flex flex-col gap-1 rounded-2xl border border-stone-300 bg-white px-5 py-4 text-left hover:border-accent/60"
      >
        <span className="font-semibold text-stone-900">Tout saisir moi-même</span>
        <span className="text-sm leading-6 text-stone-600">
          Gardez votre avis d&apos;impôt sous les yeux : pour chaque montant, l&apos;outil vous indique la
          ligne où le trouver.
        </span>
      </button>
    </div>
  );
}

/* Documents */

function Chemin({ etapes }: { etapes: ReactNode[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      {etapes.map((etape, index) => (
        <li key={index} className="flex items-center gap-2">
          {index > 0 ? <span aria-hidden="true" className="text-stone-400">→</span> : null}
          <span className="rounded-md bg-stone-100 px-2 py-0.5 text-stone-800">{etape}</span>
        </li>
      ))}
    </ol>
  );
}

function Fiche({
  fait,
  titre,
  pourquoi,
  quand,
  ou,
  depot,
  bilan,
  prisEnCompte,
}: {
  fait: boolean;
  titre: string;
  pourquoi: ReactNode;
  quand: ReactNode;
  ou: ReactNode;
  depot: ReactNode;
  bilan: DocumentDepose | null;
  prisEnCompte?: string;
}) {
  const ligne = (icone: string, legende: string, contenu: ReactNode) => (
    <div className="grid grid-cols-[1.75rem_1fr] gap-x-2 gap-y-1">
      <span aria-hidden="true" className="text-lg leading-6">{icone}</span>
      <p className="text-sm font-semibold text-stone-900">{legende}</p>
      <span />
      <div className="text-sm leading-6 text-stone-700">{contenu}</div>
    </div>
  );
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-5">
      <div className="flex items-center gap-3">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm ${
            fait ? "border-accent bg-accent text-white" : "border-stone-300 text-stone-400"
          }`}
          aria-label={fait ? "Document ajouté" : "Document à ajouter"}
        >
          {fait ? "✓" : ""}
        </span>
        <h3 className="text-lg font-semibold text-stone-900">{titre}</h3>
      </div>
      {ligne("💡", "Pourquoi ce document", pourquoi)}
      {ligne("📅", "Quand il est disponible", quand)}
      {ligne("🧭", "Où le trouver", ou)}
      {depot}
      {bilan ? (
        <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm font-medium text-accent">✓ {phraseBilan(bilan)}</p>
      ) : null}
      {prisEnCompte ? <p className="text-sm leading-6 text-stone-700">{prisEnCompte}</p> : null}
    </section>
  );
}

function Depot({ onFichier, libelle }: { onFichier: (fichier: File) => void; libelle: string }) {
  return (
    <label className="flex flex-col gap-2 text-sm font-medium text-stone-900">
      {libelle}
      <input
        className="text-sm text-stone-700 file:mr-3 file:rounded-lg file:border-0 file:bg-accent file:px-4 file:py-2 file:text-sm file:font-medium file:text-white"
        type="file"
        accept="application/pdf"
        onChange={(event) => {
          const fichier = event.target.files?.[0];
          if (fichier) {
            onFichier(fichier);
          }
          event.target.value = "";
        }}
      />
    </label>
  );
}

/** Ce que la déclaration des revenus apporterait à ce foyer. Vide si elle n'apporte rien. */
export function apportsDeclaration(saisie: Saisie): string[] {
  const apports: string[] = [];
  const detaille = (libelle: string) =>
    saisie.lues.some((valeur) => valeur.libelle === libelle && valeur.origine === "declaration");
  if (saisie.pas > 0 && !detaille("Retenue à la source, conjoint 1")) {
    apports.push(
      `Votre avis indique ${formaterEuros(saisie.pas)} de prélèvement à la source pour le foyer, sans dire combien a été prélevé sur les revenus de chacun. Votre déclaration des revenus donne ce détail (cases 8HV et 8IV).`,
    );
  }
  if (saisie.acomptes > 0 && !detaille("Acomptes d'impôt sur le revenu, conjoint 1")) {
    apports.push(
      `De même pour les ${formaterEuros(saisie.acomptes)} d'acomptes : la déclaration indique ce que chacun a versé (cases 8HW et 8IW).`,
    );
  }
  if (saisie.capitauxMobiliers > 0 && saisie.declaration === null) {
    apports.push(
      `Votre avis indique ${formaterEuros(saisie.capitauxMobiliers)} de revenus de capitaux mobiliers, sans dire d'où ils viennent. Votre déclaration des revenus donne en général le détail par organisme : il vous restera à indiquer à qui appartient chaque ligne.`,
    );
  }
  if (
    saisie.declaration === null &&
    !sociauxNonDemandes(saisie) &&
    saisie.postes.some((poste) => poste.pour === null && estActiviteIndependante(poste))
  ) {
    apports.push(
      "Votre avis calcule des prélèvements sociaux sur des revenus d'activité indépendante, sans dire à qui ils appartiennent. Votre déclaration des revenus l'indique (cases 5HY et 5IY).",
    );
  }
  return apports;
}

export function Documents({
  contexte,
  deposerAvis,
  deposerDeclaration,
  attendue,
  refus,
  versAnnee,
}: {
  contexte: Contexte;
  deposerAvis: (fichier: File) => void;
  deposerDeclaration: (fichier: File) => void;
  /** Année que doit porter l'avis, quand le couple l'a choisie. */
  attendue: number | null;
  refus: Refus | null;
  versAnnee: (annee: number) => VersAnnee | null;
}) {
  const { saisie } = contexte;
  const autre = refus?.anneeRefusee === undefined ? null : versAnnee(refus.anneeRefusee);
  const apports = apportsDeclaration(saisie);
  const montrerDeclaration = saisie.avis !== null && (apports.length > 0 || saisie.declaration !== null);
  return (
    <Carte>
      <Encadre titre="Vos documents ne quittent pas votre ordinateur">
        Ils sont lus directement dans votre navigateur : rien n&apos;est envoyé à un serveur, ni à nous ni à
        personne d&apos;autre.
      </Encadre>
      <Titre>Vos documents fiscaux</Titre>
      {attendue !== null && !saisie.avis ? (
        <Texte>
          Cette simulation porte sur les revenus {attendue}. Choisissez l&apos;avis des revenus {attendue} : il a en
          général été établi en {attendue + 1}.
        </Texte>
      ) : null}
      <Fiche
        fait={saisie.avis !== null}
        titre="Avis de situation déclarative ou avis d'impôt"
        pourquoi={
          <>
            C&apos;est le document qui résume votre déclaration : les revenus de chacun, l&apos;impôt du foyer,
            le prélèvement à la source déjà payé et ce qu&apos;il reste à payer. Un seul des deux suffit. Avec
            l&apos;avis d&apos;impôt, vous devrez parfois indiquer vous-même le nombre de parts.
          </>
        }
        quand={
          <>
            L&apos;avis de situation déclarative est disponible dès que vous validez votre déclaration en
            ligne. L&apos;avis d&apos;impôt arrive l&apos;été, en général fin juillet ou début août.
          </>
        }
        ou={
          <Chemin
            etapes={[
              <a key="site" href={IMPOTS_GOUV} target="_blank" rel="noreferrer" className="underline">
                impots.gouv.fr
              </a>,
              "Votre espace particulier",
              "Documents",
              "L'année de vos revenus",
              "Avis de situation déclarative, ou avis d'impôt",
            ]}
          />
        }
        depot={saisie.avis ? null : <Depot libelle="Votre avis, au format PDF" onFichier={deposerAvis} />}
        bilan={saisie.avis}
        prisEnCompte={saisie.avis ? phraseAvisDejaDepose() : undefined}
      />
      {montrerDeclaration ? (
        <Fiche
          fait={saisie.declaration !== null}
          titre="Déclaration des revenus (conseillée)"
          pourquoi={
            <div className="flex flex-col gap-2">
              {apports.length > 0 ? (
                apports.map((apport) => <p key={apport}>{apport}</p>)
              ) : (
                <p>Elle donne le détail par déclarant de ce que l&apos;avis ne fait que totaliser.</p>
              )}
              <p>
                Sans elle, il faudra retrouver ce détail et le saisir vous-même un peu plus loin : autant
                l&apos;ajouter maintenant.
              </p>
            </div>
          }
          quand={<>Dès que vous avez validé votre déclaration en ligne.</>}
          ou={
            <Chemin
              etapes={[
                <a key="site" href={IMPOTS_GOUV} target="_blank" rel="noreferrer" className="underline">
                  impots.gouv.fr
                </a>,
                "Votre espace particulier",
                "Documents",
                "L'année de vos revenus",
                "Déclaration en ligne des revenus",
              ]}
            />
          }
          depot={
            saisie.declaration ? null : (
              <Depot libelle="Votre déclaration, au format PDF" onFichier={deposerDeclaration} />
            )
          }
          bilan={saisie.declaration}
          prisEnCompte={saisie.declaration ? phraseDeclarationDejaDeposee() : undefined}
        />
      ) : null}
      {refus ? (
        <Encadre ton="attention">
          <p>{refus.erreur}</p>
          {autre ? (
            <button type="button" onClick={autre.aller} className="self-start font-medium underline underline-offset-2">
              {autre.existe ? "Ouvrir" : "Créer"} la simulation des revenus {refus.anneeRefusee}
            </button>
          ) : null}
        </Encadre>
      ) : null}
      <Barre
        retour={contexte.retour}
        continuer={contexte.continuer}
        blocage={contexte.blocage}
        libelle={
          montrerDeclaration && saisie.declaration === null
            ? "Continuer, je saisirai les informations manquantes"
            : "Continuer"
        }
      />
    </Carte>
  );
}

/* Déclarants */

export function Declarants({ contexte }: { contexte: Contexte }) {
  const { saisie, maj } = contexte;
  const deuxNoms = saisie.personnes.length === 2;
  const designes = deuxNoms && saisie.personnes.every((personne) => personne.declarant !== null);
  // Les colonnes suivent les déclarants, pas l'ordre des personnes lues.
  const personne = (index: 0 | 1) =>
    deuxNoms ? saisie.personnes[saisie.declarant1 === 1 ? 1 - index : index] : undefined;
  const possibles = (index: 0 | 1) => {
    const lue = personne(index);
    return lue ? prenomsPossibles(lue) : [];
  };
  const choisir = (index: 0 | 1) => {
    const premier = saisie.personnes[index];
    const second = saisie.personnes[index === 0 ? 1 : 0];
    maj({
      declarant1: index,
      prenoms: [prenomPropose(premier), prenomPropose(second)],
      noms: [nomDeFamille(premier), nomDeFamille(second)],
    });
  };
  return (
    <Carte>
      <Titre>{deuxNoms && !designes ? "Qui est le déclarant 1 ?" : "Les déclarants"}</Titre>
      {deuxNoms ? (
        designes ? (
          <Texte>
            Votre avis désigne le déclarant 1 et le déclarant 2. Vérifiez le prénom de chacun.
          </Texte>
        ) : (
          <>
            <Texte>
              Votre avis présente les revenus en deux colonnes, déclarant 1 et déclarant 2. Indiquez qui
              correspond à la première colonne, puis vérifiez le prénom de chacun.
            </Texte>
            <div className="flex flex-wrap gap-2">
              {([0, 1] as const).map((index) => (
                <Choix key={index} actif={saisie.declarant1 === index} onClick={() => choisir(index)}>
                  {saisie.personnes[index].nomComplet}
                </Choix>
              ))}
            </div>
          </>
        )
      ) : (
        <Texte>
          Indiquez le prénom de chacun, dans l&apos;ordre de votre avis d&apos;impôt : le déclarant 1 est la
          première colonne de montants, le déclarant 2 la seconde.
        </Texte>
      )}
      {!deuxNoms || saisie.declarant1 !== null ? (
        <Colonnes prenoms={["Déclarant 1", "Déclarant 2"].map((titre, index) => saisie.prenoms[index] || titre) as Paire<string>}>
          {(index) => (
            <>
              {deuxNoms ? (
                <ChampTexte
                  label="Nom"
                  valeur={saisie.noms[index]}
                  onChange={(valeur) => maj({ noms: remplacer(saisie.noms, index, valeur) })}
                />
              ) : null}
              <ChampTexte
                label="Prénom"
                valeur={saisie.prenoms[index]}
                onChange={(valeur) => maj({ prenoms: remplacer(saisie.prenoms, index, valeur) })}
              />
              {possibles(index).length > 0 && saisie.prenoms[index] === "" ? (
                <div className="flex flex-col gap-2">
                  <p className="text-sm text-stone-600">
                    Votre avis ne sépare pas le nom et le prénom. Choisissez le prénom.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {possibles(index).map((mot, rang) => (
                      <Choix
                        key={`${mot}-${rang}`}
                        petit
                        actif={false}
                        onClick={() =>
                          maj({
                            prenoms: remplacer(saisie.prenoms, index, mot),
                            noms: remplacer(saisie.noms, index, nomDeFamilleAvant(personne(index), rang)),
                          })
                        }
                      >
                        {mot}
                      </Choix>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </Colonnes>
      ) : null}
      {deuxNoms ? (
        <Aide titre="Comment le prénom est proposé">
          L&apos;avis imprime le nom de famille, puis le prénom. Si votre nom de famille est composé, vérifiez que
          le prénom indiqué ici est le bon. Seuls les prénoms figurent dans le texte de vérification.
        </Aide>
      ) : null}
      <Barre retour={contexte.retour} continuer={contexte.continuer} blocage={contexte.blocage} />
    </Carte>
  );
}

function ChampTexte({
  label,
  valeur,
  onChange,
}: {
  label: string;
  valeur: string;
  onChange: (valeur: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-stone-900">{label}</span>
      <input
        className="rounded-lg border border-stone-300 bg-white px-3 py-2 outline-none focus:border-accent"
        value={valeur}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

/* Foyer */

export function Foyer({ contexte }: { contexte: Contexte }) {
  const { saisie, maj, lue } = contexte;
  const rfr = lue("Revenu fiscal de référence");
  const soldeLu = lue("Solde");
  const surplus = surplusDeParts(saisie.parts);
  return (
    <Carte>
      <Titre>Votre foyer</Titre>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-stone-900">Année des revenus</span>
          <select
            className="max-w-xs rounded-lg border border-stone-300 bg-white px-3 py-2"
            value={saisie.annee}
            onChange={(event) => maj({ annee: Number(event.target.value), anneeChoisie: true })}
          >
            {ANNEES_GEREES.map((annee) => (
              <option key={annee} value={annee}>
                Revenus {annee}
              </option>
            ))}
          </select>
          {saisie.lus.annee && saisie.lus.annee.valeur !== saisie.annee ? (
            <span className="text-xs text-amber-800">
              Le document porte sur les revenus {saisie.lus.annee.valeur}. Vous l&apos;avez modifié.
            </span>
          ) : null}
        </label>
        <ChampEuros
          label="Nombre de parts"
          unite="parts"
          pas={0.25}
          vide
          valeur={saisie.parts === 0 ? null : saisie.parts}
          onChange={(valeur) => maj({ parts: valeur ?? 0, enfants: "moitie", charges: null, enfantsSeuls: false, demiParts: [0, 0] })}
          lu={saisie.lus.parts}
          contexte={contexte.source}
          aide={
            <p>
              Sur votre avis, ligne « Nombre de parts ». Un couple a 2 parts. Chaque enfant ajoute une
              demi-part pour les deux premiers, puis une part entière à partir du troisième. Un enfant en
              résidence alternée ajoute la moitié.
            </p>
          }
        />
      </div>
      {saisie.avis && !saisie.lus.parts ? (
        <Encadre ton="attention">
          Le nombre de parts n&apos;a pas pu être lu sur {contexte.source.nomDocument(saisie.lues.find((valeur) => valeur.origine === "avis") ?? saisie.lues[0])}.
          Reportez-le depuis votre avis de situation déclarative ou votre avis d&apos;impôt.
        </Encadre>
      ) : null}
      <ChampEuros
        label="Impôt sur le revenu net du foyer"
        valeur={saisie.impotFoyer}
        vide
        negatif
        onChange={(valeur) => maj({ impotFoyer: valeur })}
        lu={saisie.lus.impotFoyer}
        contexte={contexte.source}
        aide={
          <p>
            Sur votre avis, ligne « Total de l&apos;impôt sur le revenu net » : c&apos;est l&apos;impôt de
            l&apos;année, réductions et crédits d&apos;impôt déjà déduits, avant le prélèvement à la source. Il est
            négatif quand les crédits d&apos;impôt dépassent l&apos;impôt.
          </p>
        }
      />
      {saisie.impotFoyer === null ? (
        <p className="text-sm leading-6 text-stone-600">
          Sans ce montant, l&apos;impôt du foyer est calculé avec le barème. Il ne pourra pas être comparé à celui
          de l&apos;administration, et le résultat le rappellera.
        </p>
      ) : null}
      {saisie.impotFoyer !== null && soldeLu ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-stone-900">Ce que dit {contexte.source.nomDocument(soldeLu)}</p>
          <Calcul
            contexte={contexte.source}
            lignes={[
              { libelle: "Impôt sur le revenu net", montant: saisie.impotFoyer, signe: "+" },
              {
                libelle: "Prélèvement à la source déjà payé",
                montant: saisie.pas,
                signe: "−",
                lu: siInchangee(saisie.lus.pas, saisie.pas),
                detail: saisie.pas > 0 ? <DetailParDeclarant contexte={contexte} etape="pas" /> : null,
              },
              ...(saisie.acomptes > 0
                ? [
                    {
                      libelle: "Acomptes déjà payés",
                      montant: saisie.acomptes,
                      signe: "−" as const,
                      lu: siInchangee(saisie.lus.acomptes, saisie.acomptes),
                      detail: <DetailParDeclarant contexte={contexte} etape="acomptes" />,
                    },
                  ]
                : []),
              ...(saisie.avance > 0
                ? [
                    {
                      libelle: "Avance sur réductions et crédits d'impôt, reprise dans le solde",
                      montant: saisie.avance,
                      signe: "+" as const,
                      lu: siInchangee(saisie.lus.avance, saisie.avance),
                    },
                  ]
                : []),
            ]}
            resultat={{
              libelle: soldeLu.valeur >= 0 ? "Reste à payer" : "À vous rembourser",
              montant: soldeLu.valeur,
              lu: soldeLu,
              aide: (
                <p>
                  Ligne « {soldeLu.bloc} ». C&apos;est ce qu&apos;il reste à payer, ou à se faire rembourser, une
                  fois le prélèvement à la source et les acomptes retranchés de l&apos;impôt.
                </p>
              ),
            }}
            attendu={saisie.impotFoyer - saisie.pas - saisie.acomptes + saisie.avance}
          />
          <p className="text-xs text-stone-500">
            Les étapes suivantes reprennent chacun de ces montants, pour dire qui les a payés.
          </p>
        </div>
      ) : null}
      {rfr ? (
        <p className="text-sm leading-6 text-stone-600">
          Revenu fiscal de référence :{" "}
          <ChiffreCite
            id={rfr.libelle}
            montant={rfr.valeur}
            lecture={rfr}
            contexte={contexte.source}
            complement="Ce montant n'entre pas dans la répartition de l'impôt."
            fin="."
          >
            {formaterEuros(rfr.valeur)}
          </ChiffreCite>{" "}
          Il sert à d&apos;autres calculs (aides, tarifs sociaux), pas à la répartition de l&apos;impôt.
        </p>
      ) : null}
      {surplus > 0 ? (
        <Encadre>
          Votre foyer a {formaterParts(surplus)} de plus que les 2 parts du couple. L&apos;étape suivante vous
          demande ce que chacun aurait eu en déclarant séparément.
        </Encadre>
      ) : null}
      <Barre retour={contexte.retour} continuer={contexte.continuer} blocage={contexte.blocage} />
    </Carte>
  );
}

/** La valeur lue, seulement si le montant affiché est encore le sien. */
function siInchangee(lu: ValeurLue | undefined, montant: number): ValeurLue | undefined {
  return lu?.valeur === montant ? lu : undefined;
}

/** La part de chacun dans un total que l'avis ne détaille pas, et d'où elle vient. */
function DetailParDeclarant({ contexte, etape }: { contexte: Contexte; etape: "pas" | "acomptes" }) {
  const { saisie, prenoms } = contexte;
  const montant = etapeParId(etape).montant;
  if (!montant) {
    return null;
  }
  const { parts, total } = lireMontant(saisie, montant);
  const controle = controlerRepartition(parts ?? ["", ""], total);
  if (!controle.valide) {
    return (
      <p className="text-xs leading-5 text-stone-600">
        L&apos;avis ne donne que le total : il ne permet pas de savoir qui a payé. Vous indiquerez la part de chacun à
        l&apos;étape {TITRES[etape]}.
      </p>
    );
  }
  const sources = sourcesDetail(saisie, montant);
  return (
    <ul className="flex flex-col gap-1 border-l-2 border-stone-200 pl-3">
      {([0, 1] as const).map((index) => {
        const source = siInchangee(sources?.[index], controle.valeurs[index]);
        return (
          <li key={index}>
            <span className="flex justify-between gap-3 text-stone-600">
              <span>dont {prenoms[index]}</span>
              <span className="tabular-nums">{formaterEuros(controle.valeurs[index])}</span>
            </span>
            {source ? (
              <Source source={source} contexte={contexte.source} />
            ) : (
              <span className="text-xs text-stone-500">Part indiquée par vous à l&apos;étape {TITRES[etape]}.</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Ce que la réponse change pour chacun, en euros. N'affiche rien tant que la réponse est incomplète. */
function Effet({ contexte, etape }: { contexte: Contexte; etape: Parameters<typeof effetDe>[1] }) {
  const { phrases, reserve } = effetDe(contexte.saisie, etape, contexte.prenoms);
  const concernes = phrases.filter((liste) => liste.length > 0);
  if (concernes.length === 0) {
    return null;
  }
  return (
    <Encadre>
      <div className="flex flex-col gap-3">
        {concernes.map((liste) => (
          <div key={liste[0]}>
            {liste.map((phrase) => (
              <p key={phrase}>{phrase}</p>
            ))}
          </div>
        ))}
        {reserve ? <p className="text-xs">{reserve}</p> : null}
      </div>
    </Encadre>
  );
}

/* Enfants */

export function Enfants({ contexte }: { contexte: Contexte }) {
  const { saisie, maj, prenoms } = contexte;
  const surplus = surplusDeParts(saisie.parts);
  const obligatoire = doitCompterLesEnfants({ ...saisie, charges: null });
  const comptage = doitCompterLesEnfants(saisie);
  return (
    <Carte>
      <Titre>Les parts des enfants</Titre>
      <Texte>
        Votre foyer a {formaterParts(surplus)} de plus que les 2 parts du couple. Pour comparer, l&apos;outil
        calcule l&apos;impôt que chacun aurait payé en déclarant séparément, comme deux personnes qui vivent
        ensemble sans être mariées ni pacsées. Chaque enfant compte alors chez une seule personne. La demi-part
        de parent isolé n&apos;est pas comptée, car elle suppose de vivre sans autre adulte au foyer.
      </Texte>
      {!obligatoire ? (
        <>
          <Texte>
            Ces parts viennent le plus souvent d&apos;enfants à charge. Une invalidité ou une carte d&apos;ancien
            combattant en donne aussi, et leur effet sur l&apos;impôt n&apos;est pas le même. Un enfant en résidence
            alternée donne la moitié des parts d&apos;un enfant à charge. D&apos;où viennent les vôtres ?
          </Texte>
          <div className="flex flex-wrap gap-2">
            <Choix
              actif={saisie.enfantsSeuls}
              onClick={() => maj({ enfantsSeuls: true, charges: null, demiParts: [0, 0] })}
            >
              Seulement d&apos;enfants à charge
            </Choix>
            <Choix
              actif={comptage}
              onClick={() => {
                if (!comptage) {
                  maj({ enfantsSeuls: false, charges: [SANS_ENFANT, SANS_ENFANT], demiParts: [0, 0], enfants: "moitie" });
                }
              }}
            >
              D&apos;une autre situation : invalidité, ancien combattant ou résidence alternée
            </Choix>
          </div>
        </>
      ) : null}
      {comptage ? <ComptageEnfants contexte={contexte} /> : null}
      {!comptage && saisie.enfantsSeuls ? (
        <>
          <div className="flex flex-wrap gap-2">
            {moitiePossible(saisie.parts) ? (
              <Choix actif={saisie.enfants === "moitie"} onClick={() => maj({ enfants: "moitie" })}>
                Moitié chacun
              </Choix>
            ) : null}
            <Choix actif={saisie.enfants === 0} onClick={() => maj({ enfants: 0 })}>
              Tout à {prenoms[0]}
            </Choix>
            <Choix actif={saisie.enfants === 1} onClick={() => maj({ enfants: 1 })}>
              Tout à {prenoms[1]}
            </Choix>
          </div>
          {!moitiePossible(saisie.parts) ? (
            <p className="text-sm text-stone-600">
              Un seul enfant compte chez une seule personne : sa demi-part revient à l&apos;un ou à l&apos;autre.
            </p>
          ) : null}
          <p className="text-sm text-stone-600">
            En déclarant séparément, {prenoms[0]} aurait {formaterParts(1 + partsEnfants(saisie)[0])} et{" "}
            {prenoms[1]} aurait {formaterParts(1 + partsEnfants(saisie)[1])}.
          </p>
        </>
      ) : null}
      {contexte.blocage === null ? (
        <Texte>
          {partsEnfants(saisie).every((part) => part > 0)
            ? "Ces parts baissent l'impôt que chacun aurait payé en déclarant séparément."
            : "Ces parts baissent l'impôt de la personne qui les reçoit, tel qu'il aurait été en déclarant séparément."}{" "}
          Elles peuvent donc changer la part de chacun, mais pas l&apos;impôt du foyer.
        </Texte>
      ) : null}
      <Effet contexte={contexte} etape="enfants" />
      <Barre retour={contexte.retour} continuer={contexte.continuer} blocage={contexte.blocage} />
    </Carte>
  );
}

function ComptageEnfants({ contexte }: { contexte: Contexte }) {
  const { saisie, maj, prenoms } = contexte;
  const charges = saisie.charges ?? [SANS_ENFANT, SANS_ENFANT];
  const compter = (index: 0 | 1, champ: "exclusifs" | "alternes", valeur: number) =>
    maj({ charges: remplacer(charges, index, { ...charges[index], [champ]: valeur }) });
  return (
    <>
      <Texte>
        La loi donne une demi-part pour chacun des deux premiers enfants, puis une part entière à partir du
        troisième. Les parts de chacun dépendent donc du nombre d&apos;enfants à sa charge, et leur somme peut
        être différente de celle du foyer.
      </Texte>
      <Colonnes prenoms={prenoms}>
        {(index) => (
          <>
            <ChampEuros
              label="Enfants à sa charge"
              unite="enfants"
              pas={1}
              vide
              valeur={saisie.charges ? charges[index].exclusifs : null}
              onChange={(valeur) => compter(index, "exclusifs", Math.round(valeur ?? 0))}
              contexte={contexte.source}
            />
            <ChampEuros
              label="Enfants en résidence alternée"
              unite="enfants"
              pas={1}
              valeur={charges[index].alternes}
              onChange={(valeur) => compter(index, "alternes", Math.round(valeur ?? 0))}
              contexte={contexte.source}
              aide={<p>Comptez ici un enfant d&apos;une autre union, gardé en alternance avec son autre parent. Il donne la moitié des parts d&apos;un enfant à charge.</p>}
            />
            <ChampEuros
              label="Demi-parts d'invalidité ou d'ancien combattant"
              unite="demi-parts"
              pas={0.5}
              valeur={saisie.demiParts[index]}
              onChange={(valeur) =>
                maj({ charges, demiParts: remplacer(saisie.demiParts, index, valeur ?? 0) })
              }
              contexte={contexte.source}
              aide={
                <p>
                  Indiquez une demi-part pour une carte d&apos;invalidité, la sienne ou celle d&apos;un enfant à sa charge,
                  ou pour une carte d&apos;ancien combattant. Comptez 0,5 pour un enfant invalide en résidence
                  alternée.
                </p>
              }
            />
            <p className="text-sm text-stone-600">
              En déclarant séparément, {prenoms[index]} aurait {formaterParts(1 + partsEnfants(saisie)[index])}.
            </p>
          </>
        )}
      </Colonnes>
    </>
  );
}

/* Revenus */

export function Revenus({ contexte }: { contexte: Contexte }) {
  const { saisie, maj, lue, prenoms } = contexte;
  const brutGlobal = lue("Revenu brut global");
  const sourceAvis = saisie.lues.find((valeur) => valeur.origine === "avis");
  const nomAvis = sourceAvis ? contexte.source.nomDocument(sourceAvis) : null;
  const total = saisie.salaires[0] + saisie.salaires[1] + saisie.bnc[0] + saisie.bnc[1];
  return (
    <Carte>
      <Titre>Les revenus</Titre>
      <Texte>
        {nomAvis
          ? `Chaque colonne reprend les revenus nets d'un déclarant, lus sur ${nomAvis}. Le détail reprend le calcul de cet avis, ligne par ligne.`
          : "Reportez les montants nets de chaque déclarant. Sur l'avis d'impôt ou l'avis de situation déclarative, prenez la ligne « Salaires, pensions, rentes nets » et, s'il y a lieu, « BNC pro., régime spécial, nets »."}
      </Texte>
      <Colonnes prenoms={prenoms}>
        {(index) => {
          const n = index + 1;
          const totalSalaires = lue(`Total des salaires et assimilés, conjoint ${n}`);
          const deduction = lue(`Déduction des salaires, conjoint ${n}`);
          const minimale = lue(`Déduction minimale, conjoint ${n}`);
          const bncDeclares = lue(`BNC déclarés, conjoint ${n}`);
          const abattement = lue(`Abattement BNC, conjoint ${n}`);
          const exoneres = lue(`Revenus exonérés nets, conjoint ${n}`);
          return (
            <>
              {totalSalaires ? (
                <Calcul
                  contexte={contexte.source}
                  lignes={[
                    {
                      libelle: "Total des salaires et assimilés",
                      montant: totalSalaires.valeur,
                      signe: "+",
                      lu: totalSalaires,
                      aide: (
                        <p>
                          Ligne « {totalSalaires.bloc} », dans la colonne du déclarant. C&apos;est le total des
                          salaires avant déduction.
                        </p>
                      ),
                    },
                    ...(deduction
                      ? [
                          {
                            libelle: "Déduction de 10 % ou frais réels",
                            montant: deduction.valeur,
                            signe: "−" as const,
                            lu: deduction,
                            aide: (
                              <p>
                                Ligne « {deduction.bloc} », dans la colonne du déclarant. C&apos;est la déduction
                                forfaitaire de 10 %, ou les frais réels s&apos;ils ont été choisis.
                              </p>
                            ),
                          },
                        ]
                      : []),
                    ...(minimale
                      ? [
                          {
                            libelle: "Déduction minimale",
                            montant: minimale.valeur,
                            signe: "−" as const,
                            lu: minimale,
                            aide: (
                              <p>
                                Ligne « {minimale.bloc} », dans la colonne du déclarant. C&apos;est le plancher de
                                la déduction de 10 % : elle s&apos;applique quand 10 % des salaires sont inférieurs
                                à ce minimum.
                              </p>
                            ),
                          },
                        ]
                      : []),
                  ]}
                  resultat={{ libelle: "Salaires nets", montant: saisie.salaires[index] }}
                  attendu={totalSalaires.valeur - (deduction?.valeur ?? 0) - (minimale?.valeur ?? 0)}
                />
              ) : null}
              <ChampEuros
                label="Salaires, pensions et rentes nets"
                valeur={saisie.salaires[index]}
                onChange={(valeur) => maj({ salaires: remplacer(saisie.salaires, index, valeur ?? 0) })}
                lu={saisie.lus[`salaires.${index}`]}
                contexte={contexte.source}
                aide={
                  <p>
                    Sur votre avis, ligne « Salaires, pensions, rentes nets ». C&apos;est le montant après la
                    déduction de 10 % ou des frais réels. Sur la déclaration, les salaires bruts sont en case{" "}
                    {index === 0 ? "1AJ" : "1BJ"}, les pensions en case {index === 0 ? "1AS" : "1BS"}.
                  </p>
                }
              />
              {bncDeclares && abattement ? (
                <Calcul
                  contexte={contexte.source}
                  lignes={[
                    {
                      libelle: "Recettes déclarées",
                      montant: bncDeclares.valeur,
                      signe: "+",
                      lu: bncDeclares,
                      aide: (
                        <p>
                          Ligne « {bncDeclares.bloc} », dans la colonne du déclarant. Ce sont les recettes d&apos;une
                          activité libérale ou d&apos;une micro-entreprise non commerciale, avant l&apos;abattement.
                        </p>
                      ),
                    },
                    {
                      libelle: "Abattement du régime micro",
                      montant: abattement.valeur,
                      signe: "−",
                      lu: abattement,
                      aide: (
                        <p>
                          Ligne « {abattement.bloc} », dans le détail des bénéfices non commerciaux. Cet abattement
                          est retiré des recettes pour obtenir le bénéfice net.
                        </p>
                      ),
                    },
                  ]}
                  resultat={{ libelle: "Bénéfices nets", montant: saisie.bnc[index] }}
                  attendu={bncDeclares.valeur - abattement.valeur}
                />
              ) : null}
              <ChampEuros
                label="Bénéfices non commerciaux nets"
                valeur={saisie.bnc[index]}
                onChange={(valeur) => maj({ bnc: remplacer(saisie.bnc, index, valeur ?? 0) })}
                lu={saisie.lus[`bnc.${index}`]}
                contexte={contexte.source}
                aide={
                  <p>
                    Revenus d&apos;une activité libérale ou d&apos;une micro-entreprise non commerciale. Sur votre
                    avis, ligne « BNC pro., régime spécial, nets ». Laissez 0 si cela ne vous concerne pas.
                  </p>
                }
              />
              <Exoneres contexte={contexte} index={index} lu={exoneres} />
              <p className="rounded-lg bg-stone-50 px-3 py-2 text-sm text-stone-800">
                Revenus retenus :{" "}
                <ChiffreCite
                  id={`revenus-retenus-${index}`}
                  montant={saisie.salaires[index] + saisie.bnc[index]}
                  lecture={lectureEgale(saisie.salaires[index] + saisie.bnc[index], ...saisie.lues)}
                  termes={[
                    {
                      id: `salaire-${index}`,
                      libelle: "Salaires et pensions nets",
                      montant: saisie.salaires[index],
                      lecture: saisie.lus[`salaires.${index}`] ?? null,
                      champ: { libelle: "Salaires et pensions nets", montant: saisie.salaires[index] },
                    },
                    {
                      id: `bnc-${index}`,
                      libelle: "Bénéfices non commerciaux nets",
                      montant: saisie.bnc[index],
                      lecture: saisie.lus[`bnc.${index}`] ?? null,
                      champ: { libelle: "Bénéfices non commerciaux nets", montant: saisie.bnc[index] },
                    },
                  ]}
                  contexte={contexte.source}
                >
                  {formaterEuros(saisie.salaires[index] + saisie.bnc[index])}
                </ChiffreCite>
              </p>
            </>
          );
        }}
      </Colonnes>
      {brutGlobal ? (
        Math.abs(brutGlobal.valeur - total) <= 1 ? (
          <Encadre ton="ok">
            <p>
              ✓ Les revenus des deux colonnes font {formaterEuros(total)}. C&apos;est bien le revenu brut global indiqué
              sur {contexte.source.nomDocument(brutGlobal)} :{" "}
              <ChiffreCite
                id={brutGlobal.libelle}
                montant={brutGlobal.valeur}
                lecture={brutGlobal}
                contexte={contexte.source}
                complement="C'est le total des revenus retenus des deux déclarants. Il sert à vérifier qu'un revenu n'a pas été oublié."
                fin="."
              >
                {formaterEuros(brutGlobal.valeur)}
              </ChiffreCite>
            </p>
          </Encadre>
        ) : (
          <Encadre ton="attention">
            <p>
              Les revenus des deux colonnes font {formaterEuros(total)}, mais {contexte.source.nomDocument(brutGlobal)}{" "}
              indique un revenu brut global de{" "}
              <ChiffreCite
                id={brutGlobal.libelle}
                montant={brutGlobal.valeur}
                lecture={brutGlobal}
                contexte={contexte.source}
                complement="C'est le total des revenus retenus des deux déclarants. Il sert à vérifier qu'un revenu n'a pas été oublié."
                fin="."
              >
                {formaterEuros(brutGlobal.valeur)}
              </ChiffreCite>{" "}
              Un revenu manque ou a été modifié.
            </p>
          </Encadre>
        )
      ) : null}
      <Barre retour={contexte.retour} continuer={contexte.continuer} blocage={contexte.blocage} />
    </Carte>
  );
}

/* Épargne retraite */

export function Epargne({ contexte }: { contexte: Contexte }) {
  const { saisie, maj, lue, prenoms } = contexte;
  const effet = effetDe(saisie, "epargne", prenoms);
  return (
    <Carte>
      <Titre>{TITRES.epargne}</Titre>
      <Texte>
        Un versement sur un plan d&apos;épargne retraite (PER) est déduit du revenu de la personne qui l&apos;a
        fait. Il baisse son impôt, et c&apos;est à elle que l&apos;économie doit revenir.
      </Texte>
      <Colonnes prenoms={prenoms}>
        {(index) => {
          const declare = lue(`Épargne retraite déclarée, conjoint ${index + 1}`);
          return (
            <>
              <ChampEuros
                label="Montant retenu"
                caseFiscale={index === 0 ? "6NS" : "6NT"}
                valeur={saisie.per[index]}
                onChange={(valeur) => maj({ per: remplacer(saisie.per, index, valeur ?? 0) })}
                lu={saisie.lus[`per.${index}`]}
                contexte={contexte.source}
                aide={
                  <p>
                    Sur votre avis, ligne « Versements épargne retraite », colonne « Montant retenu ». Il peut
                    être plus bas que le montant versé, à cause des plafonds. Laissez 0 s&apos;il n&apos;y a pas
                    eu de versement.
                  </p>
                }
              />
              {declare && declare.valeur !== saisie.per[index] ? (
                <p className="text-sm text-stone-600">
                  Montant versé et déclaré :{" "}
                  <ChiffreCite
                    id={declare.libelle}
                    montant={declare.valeur}
                    lecture={declare}
                    contexte={contexte.source}
                    complement="Ce montant peut être plus haut que le montant retenu, à cause des plafonds."
                    fin="."
                  >
                    {formaterEuros(declare.valeur)}
                  </ChiffreCite>
                </p>
              ) : null}
              {effet.phrases[index].length > 0 ? (
                <Encadre>
                  {effet.phrases[index].map((phrase) => (
                    <p key={phrase}>{phrase}</p>
                  ))}
                </Encadre>
              ) : saisie.per[index] > 0 ? null : (
                <p className="text-sm text-stone-600">Pas de versement : rien ne change.</p>
              )}
            </>
          );
        }}
      </Colonnes>
      {effet.reserve ? <p className="text-xs text-stone-500">{effet.reserve}</p> : null}
      <Barre retour={contexte.retour} continuer={contexte.continuer} blocage={contexte.blocage} />
    </Carte>
  );
}

/* Compte bancaire */

function ChoixCompte({
  compte,
  choisir,
  prenoms,
}: {
  compte: Saisie["compte"];
  choisir: (compte: "commun" | 0 | 1) => void;
  prenoms: Paire<string>;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <Choix actif={compte === "commun"} onClick={() => choisir("commun")}>
        <span className="block font-medium">Compte joint</span>
      </Choix>
      {([0, 1] as const).map((index) => (
        <Choix key={index} actif={compte === index} onClick={() => choisir(index)}>
          <span className="block font-medium">{prenoms[index]}</span>
          <span className="block text-xs opacity-80">compte personnel</span>
        </Choix>
      ))}
    </div>
  );
}

export function Compte({ contexte }: { contexte: Contexte }) {
  const { saisie, maj, prenoms } = contexte;
  const credit = creditSansDeclarant(saisie);
  const solde = soldeDe(saisie);
  const effet = phraseEffetCompte(saisie, prenoms);
  const effetAvance = phraseEffetAvance(saisie, prenoms);
  const nonReclame = repartir(situationDe(saisie)).soldeNonReclame;
  const resteSociaux = sociauxNonDemandes(saisie) ? 0 : saisie.sociaux - saisie.acomptesSociaux;
  return (
    <Carte>
      <Titre>
        {solde >= 0
          ? "Sur quel compte le reste de l'impôt est-il prélevé ?"
          : "Sur quel compte le remboursement est-il versé ?"}
      </Titre>
      <Texte>
        {nonReclame > 0
          ? `Il reste ${formaterEuros(nonReclame)} à payer pour les revenus ${saisie.annee}. L'administration ne réclame pas un reste à payer inférieur à ${formaterEuros(SEUIL_SOLDE)} : rien ne sera prélevé. Ce montant sera réparti entre vous selon la méthode que vous choisirez. Indiquez tout de même le compte enregistré dans votre espace particulier.`
          : solde > 0
          ? `Il reste ${formaterEuros(solde)} d'impôt sur le revenu à payer pour les revenus ${saisie.annee}${resteSociaux > 0 && !saisie.avis ? `, plus ${formaterEuros(resteSociaux)} de prélèvements sociaux` : ""}. L'administration les prélève sur le compte bancaire enregistré dans votre espace particulier. Si ce compte est celui d'un seul d'entre vous, cette personne a avancé la part de l'autre.`
          : solde < 0
            ? `L'administration vous rembourse ${formaterEuros(-solde)} pour les revenus ${saisie.annee}, sur le compte bancaire enregistré dans votre espace particulier. Si ce compte est celui d'un seul d'entre vous, cette personne a reçu la part de l'autre.`
            : "Il ne reste rien à payer ni à rembourser. Indiquez tout de même le compte enregistré dans votre espace particulier."}
      </Texte>
      <ChoixCompte compte={saisie.compte} choisir={(compte) => maj({ compte })} prenoms={prenoms} />
      {effet ? <Encadre>{effet}</Encadre> : null}
      {saisie.mode === "manuel" || saisie.avis ? (
        <ChampEuros
          label="Avance sur les réductions et crédits d'impôt"
          valeur={saisie.avance}
          onChange={(valeur) => maj({ avance: valeur ?? 0, compteAvance: null })}
          lu={saisie.lus.avance}
          contexte={contexte.source}
          aide={
            <p>
              Sur votre avis, ligne « Avance perçue sur les réductions et crédits d&apos;impôt ». L&apos;administration
              la verse en général à la mi-janvier. Laissez 0 si vous n&apos;en avez pas reçu.
            </p>
          }
        />
      ) : null}
      {saisie.avance > 0 ? (
        <>
          <Texte>
            L&apos;administration vous a déjà versé une avance de {formaterEuros(saisie.avance)} sur vos réductions et
            crédits d&apos;impôt. Elle la reprend ensuite dans le solde. Indiquez le compte qui l&apos;a reçue.
          </Texte>
          <ChoixCompte
            compte={saisie.compteAvance}
            choisir={(compteAvance) => maj({ compteAvance })}
            prenoms={prenoms}
          />
          {effetAvance ? <Encadre>{effetAvance}</Encadre> : null}
        </>
      ) : null}
      {credit > 0 ? (
        <>
          <Texte>
            La banque a déjà prélevé {formaterEuros(credit)} d&apos;impôt sur des revenus de capitaux mobiliers (case
            2CK). Votre avis ne dit pas à qui ils appartiennent. Indiquez à qui revient ce prélèvement.
          </Texte>
          <div className="flex flex-wrap gap-2">
            {([0, 1] as const).map((index) => (
              <Choix
                key={index}
                actif={saisie.declarantCredit === index}
                onClick={() => maj({ declarantCredit: index })}
              >
                {prenoms[index]}
              </Choix>
            ))}
            <Choix actif={saisie.declarantCredit === "moitie"} onClick={() => maj({ declarantCredit: "moitie" })}>
              Moitié chacun
            </Choix>
          </div>
        </>
      ) : null}
      <Barre retour={contexte.retour} continuer={contexte.continuer} blocage={contexte.blocage} />
    </Carte>
  );
}


/* Rééquilibrages antérieurs */

export function Anterieurs({ contexte }: { contexte: Contexte }) {
  const { saisie, maj, prenoms } = contexte;
  const effet = effetAnterieurs(saisie, prenoms);
  return (
    <Carte>
      <Titre>Avez-vous déjà rééquilibré cet impôt entre vous ?</Titre>
      <Texte>
        Cette étape est facultative. Vous avez peut-être déjà échangé de l&apos;argent pour équilibrer votre impôt
        sur les revenus {saisie.annee}, en dehors de l&apos;administration fiscale. Indiquez-le ici pour que le
        rééquilibrage en tienne compte. Seuls comptent les montants échangés pour les revenus de cette année-là, quelle
        que soit la date du versement.
      </Texte>
      <Texte>
        Il peut s&apos;agir, par exemple, d&apos;un virement fait après une première simulation, d&apos;un versement sur
        le compte joint pour compenser un décalage, ou d&apos;une dépense que l&apos;un a payée pour l&apos;autre en
        échange de sa part d&apos;impôt. L&apos;outil ne peut pas savoir à quoi cet argent a servi : c&apos;est à vous de
        juger ce qui compte.
      </Texte>
      <Colonnes prenoms={prenoms}>
        {(index) => (
          <ChampEuros
            label={`Total déjà versé à ${prenoms[index === 0 ? 1 : 0]}`}
            valeur={saisie.reequilibragesAnterieurs[index]}
            onChange={(valeur) =>
              maj({
                reequilibragesAnterieurs: remplacer(
                  saisie.reequilibragesAnterieurs,
                  index,
                  Math.max(0, Math.round(valeur ?? 0)),
                ),
              })
            }
            contexte={contexte.source}
          />
        )}
      </Colonnes>
      <p className="text-sm text-stone-600">
        S&apos;il y a eu plusieurs versements, additionnez-les. Laissez 0 s&apos;il n&apos;y en a pas eu. Chaque montant
        est compté en entier : il s&apos;ajoute à ce que la personne a déjà payé, et il est retiré de ce que
        l&apos;autre a payé.
      </p>
      {effet ? (
        <>
          <Encadre titre="Ce que ces montants changent">
            {effet.phrases.map((phrase) => (
              <p key={phrase}>{phrase}</p>
            ))}
          </Encadre>
          <p className="text-xs text-stone-500">{effet.reserve}</p>
        </>
      ) : null}
      <Barre retour={contexte.retour} continuer={contexte.continuer} blocage={contexte.blocage} />
    </Carte>
  );
}

/* Revenus exonérés et versement libératoire */

function Exoneres({ contexte, index, lu }: { contexte: Contexte; index: 0 | 1; lu: ValeurLue | undefined }) {
  const { saisie, maj, prenoms } = contexte;
  const champ = (
    <ChampEuros
      label="Revenus exonérés retenus pour le taux effectif"
      valeur={saisie.exoneres[index]}
      onChange={(valeur) => maj({ exoneres: remplacer(saisie.exoneres, index, valeur ?? 0) })}
      lu={saisie.lus[`exoneres.${index}`]}
      contexte={contexte.source}
      aide={
        <>
          <p>
            Ces revenus ne sont pas imposés, mais ils comptent pour fixer le taux d&apos;imposition du foyer :
            c&apos;est le taux effectif. Le plus souvent, ce sont les recettes d&apos;une micro-entreprise au
            versement libératoire, ou des revenus de l&apos;étranger exonérés en France.
          </p>
          <p>Sur votre avis : rubrique « Revenus exonérés », montant net, dans la colonne du déclarant.</p>
        </>
      }
    />
  );
  const versement =
    saisie.exoneres[index] > 0 ? (
      <>
        <ChampEuros
          label="Versement libératoire payé"
          valeur={saisie.versementLiberatoire[index]}
          onChange={(valeur) =>
            maj({
              versementLiberatoire: remplacer(saisie.versementLiberatoire, index, valeur ?? 0),
              sansVersementLiberatoire: remplacer(saisie.sansVersementLiberatoire, index, false),
            })
          }
          contexte={contexte.source}
          aide={
            <p>
              Si {prenoms[index]} a opté pour le versement libératoire, une partie du chiffre d&apos;affaires a
              été versée chaque mois à l&apos;Urssaf au titre de l&apos;impôt. Ce montant n&apos;apparaît pas sur
              l&apos;avis. Vous pouvez l&apos;indiquer pour voir l&apos;ensemble de ce qui a été payé : il ne change
              pas la répartition, puisqu&apos;il aurait été payé de la même façon en déclarant séparément.
            </p>
          }
        />
        {saisie.versementLiberatoire[index] === 0 ? (
          <label className="flex items-start gap-3 text-sm leading-6">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 shrink-0 accent-[#1f4b45]"
              checked={saisie.sansVersementLiberatoire[index]}
              onChange={(event) =>
                maj({
                  sansVersementLiberatoire: remplacer(saisie.sansVersementLiberatoire, index, event.target.checked),
                })
              }
            />
            <span>Je confirme l&apos;absence de versement libératoire pour {prenoms[index]} en {saisie.annee}.</span>
          </label>
        ) : null}
      </>
    ) : null;
  if (lu || saisie.exoneres[index] > 0) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-stone-200 p-3">
        {champ}
        {versement}
      </div>
    );
  }
  return (
    <details className="text-sm">
      <summary className="text-accent underline decoration-dotted underline-offset-4">
        Revenus exonérés (micro-entreprise au versement libératoire, revenus de l&apos;étranger)
      </summary>
      <div className="mt-3 flex flex-col gap-3">{champ}</div>
    </details>
  );
}

/* Montant attribuable */

/** La valeur lue égale au total, seulement quand une seule l'est. */
function lectureEgale(montant: number, ...lectures: (ValeurLue | undefined)[]): ValeurLue | null {
  const egales = lectures.filter((lecture): lecture is ValeurLue => lecture?.valeur === montant);
  return egales.length === 1 ? egales[0] : null;
}

/** La zone qui s'étend le plus loin sur la même ligne, pour n'en montrer qu'une. */
function zoneLaPlusLarge(principale: ValeurLue | undefined, voisines: ValeurLue[]): ValeurLue | undefined {
  const zonePrincipale = principale?.zone;
  if (!principale || !zonePrincipale) {
    return principale;
  }
  const plusLoin = voisines.reduce(
    (retenue, valeur) => {
      if (!valeur.zone || valeur.page !== principale.page || valeur.bloc !== principale.bloc) {
        return retenue;
      }
      const bord = valeur.zone.x + valeur.zone.width;
      return bord > retenue.bord ? { source: valeur, bord } : retenue;
    },
    { source: principale, bord: zonePrincipale.x + zonePrincipale.width },
  );
  return plusLoin.source === principale ? principale : { ...principale, zone: plusLoin.source.zone };
}

export function EtapeMontant({
  contexte,
  etape,
}: {
  contexte: Contexte;
  etape: DefinitionEtape & { montant: DefinitionMontant };
}) {
  const { saisie, maj, prenoms, lue } = contexte;
  const montant = etape.montant;
  const avis = saisie.lues.find((valeur) => valeur.origine === "avis");
  const lecture = lireMontant(saisie, montant);
  const textes = textesDe(montant, saisie);
  const aides = aidesDe(montant, saisie, lue);
  const rappel = montant.rappel?.(saisie, lue) ?? null;
  const notices = montant.notices?.(saisie, lue) ?? [];
  const precisions = (montant.precisions ?? [])
    .map((libelle) => lue(libelle))
    .filter((valeur): valeur is ValeurLue => valeur !== undefined);
  const autresLignes = precisions.filter(
    (valeur) => !lecture.lu || valeur.page !== lecture.lu.page || valeur.bloc !== lecture.lu.bloc,
  );
  const impotCite = autresLignes.find((valeur) => valeur.libelle === "Impôt proportionnel");
  const creditCite = autresLignes.find((valeur) => valeur.libelle === "Crédit prélèvement forfaitaire");
  return (
    <Carte>
      <Titre>{etape.titre}</Titre>
      {textes.map((texte) => (
        <Texte key={texte}>{texte}</Texte>
      ))}
      {infosDe(montant, saisie).map((info) => <Encadre key={info}>{info}</Encadre>)}
      {impotCite && creditCite ? (
        <div className="text-sm leading-6 text-stone-600">
          <ChiffreCite id={impotCite.libelle} montant={impotCite.valeur} lecture={impotCite} contexte={contexte.source}>
            {formaterEuros(impotCite.valeur)}
          </ChiffreCite>
          {" d'impôt au taux forfaitaire sur ces revenus, et "}
          <ChiffreCite id={creditCite.libelle} montant={creditCite.valeur} lecture={creditCite} contexte={contexte.source}>
            {formaterEuros(creditCite.valeur)}
          </ChiffreCite>
          {" déjà prélevés par la banque."}
        </div>
      ) : rappel ? (
        <p className="text-sm text-stone-600">{rappel}</p>
      ) : null}
      <ChampEuros
        label={montant.label}
        caseFiscale={montant.caseFiscale}
        valeur={lecture.total}
        onChange={(valeur) =>
          maj(ecrireTotal(montant, valeur ?? 0, lecture.lignes ?? [], "saisie", nouveauPoste))
        }
        lu={zoneLaPlusLarge(lecture.lu, precisions)}
        contexte={contexte.source}
        aide={
          <>
            {aides.map((aide) => (
              <p key={aide}>{aide}</p>
            ))}
            {montant.precisions?.includes("Don déclaré") && montant.precisions.includes("Réduction dons") && lue("Don déclaré") && lue("Réduction dons") ? (
              <p>
                Les dons déclarés sont de{" "}
                <ChiffreCite
                  id="Don déclaré"
                  montant={lue("Don déclaré")!.valeur}
                  lecture={lue("Don déclaré")}
                  contexte={contexte.source}
                >
                  {formaterEuros(lue("Don déclaré")!.valeur)}
                </ChiffreCite>
                , et la réduction d&apos;impôt est de{" "}
                <ChiffreCite
                  id="Réduction dons"
                  montant={lue("Réduction dons")!.valeur}
                  lecture={lue("Réduction dons")}
                  contexte={contexte.source}
                >
                  {formaterEuros(lue("Réduction dons")!.valeur)}
                </ChiffreCite>
                , déjà déduite de l&apos;impôt du foyer.
              </p>
            ) : null}
          </>
        }
      />
      {ligneAbsente(saisie, montant) && avis ? (
        <p className="text-sm leading-6 text-stone-600">
          Aucune ligne de ce type n&apos;a été trouvée sur {contexte.source.nomDocument(avis)} : il n&apos;y a donc pas
          d&apos;image à montrer. Si votre avis en contient une, indiquez son montant.
        </p>
      ) : null}
      {notices.map((notice) =>
        notice.ton !== "texte" ? (
          <Encadre key={notice.texte} ton={notice.ton}>
            {notice.texte}
          </Encadre>
        ) : (
          <Texte key={notice.texte}>{notice.texte}</Texte>
        ),
      )}
      {montant.forme === "parts" && lecture.parts ? (
        <Repartition
          total={lecture.total}
          parts={lecture.parts}
          onChange={(parts) => maj(ecrireParts(montant, parts))}
          prenoms={prenoms}
          sources={sourcesDetail(saisie, montant)}
          contexte={contexte.source}
        />
      ) : null}
      {montant.cleTotal === "capitauxMobiliers" ? <MoitiePourToutes contexte={contexte} /> : null}
      {montant.forme === "lignes" && lecture.lignes && lecture.total > 0 && !montant.horsVersement?.(saisie) ? (
        <ListePostes
          postes={lecture.lignes}
          onPostes={(lignes) => maj(ecrireLignes(montant, lignes))}
          prenoms={prenoms}
          exemple={montant.exempleLigne}
          reste={lecture.total - postesDe(lecture.lignes, lecture.total).somme}
          contexte={contexte.source}
        />
      ) : null}
      {saisie.avis && (montant.cleTotal === "capitauxMobiliers" || montant.cleTotal === "sociaux") && !montant.horsVersement?.(saisie) ? (
        <Reinitialiser key={montant.cleTotal} contexte={contexte} cle={montant.cleTotal} actuelles={lecture.lignes ?? []} />
      ) : null}
      {montant.cleTotal === "capitauxMobiliers" && !saisie.avis && lecture.total > 0 ? (
        <ChampEuros
          label="Prélèvement déjà fait par la banque"
          caseFiscale="2CK"
          vide
          valeur={saisie.creditBanque}
          onChange={(creditBanque) => maj({ creditBanque })}
          contexte={contexte.source}
          aide={
            <p>
              Sur votre déclaration, case 2CK. Si vous laissez le champ vide, l&apos;outil retient 12,8 % de ces
              revenus, le même montant que l&apos;impôt.
            </p>
          }
        />
      ) : null}
      {montant.cleTotal === "donDifficulte" && dateDesDonsUtile(saisie) ? <DateDesDons contexte={contexte} /> : null}
      {montant.cleTotal === "sociaux" ? <DebitDejaPris contexte={contexte} /> : null}
      <Effet contexte={contexte} etape={etape.id} />
      <Barre retour={contexte.retour} continuer={contexte.continuer} blocage={contexte.blocage} />
    </Carte>
  );
}

/**
 * Revenir aux lignes préparées depuis le document. La copie gardée à l'import suffit ; sans elle,
 * le document est demandé. Rien ne change avant la confirmation.
 */
function Reinitialiser({ contexte, cle, actuelles }: { contexte: Contexte; cle: CleOrigine; actuelles: PosteSocial[] }) {
  const { saisie, maj, prenoms } = contexte;
  const [ouvert, setOuvert] = useState(false);
  const [relues, setRelues] = useState<PosteSocial[] | null>(null);
  const [documents, setDocuments] = useState<DocumentLu[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  // Une lecture terminée après « Annuler », ou après le choix d'un autre fichier, est ignorée.
  const lecture = useRef(0);
  const gardees = lignesGardees(saisie, cle);
  const proposees = relues ?? gardees;
  const capitaux = cle === "capitauxMobiliers";
  if (saisie[cle] === 0 && !saisie.lus[cle]?.valeur) {
    return null;
  }
  if (!ouvert) {
    // Une copie déjà affichée telle quelle ne laisse rien à réinitialiser.
    return gardees && dejaOrigine(saisie, cle, gardees) ? null : (
      <button
        type="button"
        onClick={() => setOuvert(true)}
        className="self-start text-sm text-accent underline underline-offset-2"
      >
        Réinitialiser les lignes depuis {capitaux ? "votre déclaration des revenus" : "votre avis"}
      </button>
    );
  }
  const fermer = () => {
    lecture.current += 1;
    setOuvert(false);
    setRelues(null);
    setDocuments([]);
    setErreur(null);
  };
  const relire = async (fichier: File, reprendre: (lu: AvisLu) => Relecture) => {
    const numero = (lecture.current += 1);
    const document = await contexte.lire(fichier);
    if (numero !== lecture.current) {
      return;
    }
    const relecture: Relecture = document
      ? reprendre(document.lu)
      : { erreur: FICHIER_ILLISIBLE };
    if ("erreur" in relecture) {
      setErreur(relecture.erreur);
    } else if (document) {
      setErreur(null);
      setRelues(relecture.lignes);
      setDocuments((dejaLus) => [...dejaLus, document]);
    }
  };
  const annee = saisie.lus.annee?.valeur ?? saisie.annee;
  return (
    <section
      aria-label="Réinitialiser les lignes"
      className="flex flex-col gap-4 rounded-xl border border-stone-300 bg-white p-4 text-sm leading-6 text-stone-700"
    >
      <h3 className="font-semibold text-stone-900">Réinitialiser les lignes de cette étape</h3>
      {proposees ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <ApercuLignes titre="Vos lignes actuelles" lignes={actuelles} total={saisie[cle]} prenoms={prenoms} />
            <ApercuLignes titre="Après la réinitialisation" lignes={proposees} total={sommeDesLignes(proposees)} prenoms={prenoms} />
          </div>
          <Encadre ton="attention">
            Les lignes actuelles seront remplacées, y compris celles que vous avez ajoutées ou modifiées.{" "}
            {capitaux
              ? "Vous devrez indiquer de nouveau à qui appartient chaque ligne et, si besoin, le compte débité par la banque."
              : "Vous devrez indiquer de nouveau à qui revient chaque ligne dont le déclarant n'est pas connu."}{" "}
            Les autres étapes ne changent pas.
          </Encadre>
          {!capitaux && declarantManquant(proposees) ? (
            <div className="flex flex-col gap-2">
              <p>
                Votre déclaration des revenus peut indiquer à qui appartiennent les revenus d&apos;activité indépendante
                (cases 5HY et 5IY). Vous pouvez l&apos;ajouter, ou indiquer le déclarant vous-même après la
                réinitialisation.
              </p>
              <Depot
                libelle={`Votre déclaration des revenus ${annee}, au format PDF (facultatif)`}
                onFichier={(fichier) => void relire(fichier, (lu) => relireDeclarant(saisie, proposees, lu))}
              />
            </div>
          ) : null}
        </>
      ) : (
        <>
          <p>
            {capitaux
              ? `La déclaration des revenus détaille ces lignes par organisme. Cette simulation n'en a pas de copie : choisissez votre déclaration des revenus ${annee}.`
              : `L'avis détaille ces lignes. Cette simulation n'en a pas de copie : choisissez de nouveau ${NOMS_DOCUMENTS[saisie.avis?.modele ?? "inconnu"]} sur les revenus ${annee}.`}{" "}
            Le fichier est lu dans votre navigateur, sans être envoyé ni conservé. Vous verrez les nouvelles lignes avant
            de confirmer.
          </p>
          <Depot
            libelle={capitaux ? `Votre déclaration des revenus ${annee}, au format PDF` : `Votre avis sur les revenus ${annee}, au format PDF`}
            onFichier={(fichier) => void relire(fichier, (lu) => relireLignes(saisie, cle, lu))}
          />
        </>
      )}
      {erreur ? <Encadre ton="attention">{erreur}</Encadre> : null}
      <div className="flex flex-wrap gap-2">
        {proposees ? (
          <button
            type="button"
            className="rounded-lg bg-accent px-4 py-2 font-medium text-white"
            onClick={() => {
              maj(reinitialiser(saisie, cle, proposees));
              contexte.garderImages(proposees, documents);
              fermer();
            }}
          >
            Remplacer mes lignes
          </button>
        ) : null}
        <button type="button" onClick={fermer} className="rounded-lg border border-stone-300 bg-white px-4 py-2">
          Annuler
        </button>
      </div>
    </section>
  );
}

function ApercuLignes({
  titre,
  lignes,
  total,
  prenoms,
}: {
  titre: string;
  lignes: PosteSocial[];
  total: number;
  prenoms: Paire<string>;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="font-medium text-stone-900">{titre}</p>
      {lignes.length === 0 ? <p>Aucune ligne.</p> : null}
      <ul className="flex flex-col gap-2">
        {lignes.map((ligne) => (
          <li key={ligne.id} className="rounded-lg bg-stone-50 px-3 py-2">
            <span className="flex justify-between gap-3">
              <span className="min-w-0 break-words">{ligne.libelle.trim() || "Ligne sans nom"}</span>
              <span className="shrink-0 font-medium tabular-nums">{formaterEuros(lireEuros(ligne.montant) ?? 0)}</span>
            </span>
            <span className="text-stone-500">
              {ligne.pour === null ? "Déclarant à indiquer" : ligne.pour === "moitie" ? "Moitié chacun" : prenoms[ligne.pour]}
            </span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between gap-3 px-3 font-medium text-stone-900">
        <span>Total de cette étape</span>
        <span className="shrink-0 tabular-nums">{formaterEuros(total)}</span>
      </p>
    </div>
  );
}

/** Le raccourci qui partage toutes les lignes par moitié, seulement quand il ne change pas le versement. */
function MoitiePourToutes({ contexte }: { contexte: Contexte }) {
  const { saisie, maj } = contexte;
  const sansEffet = moitieSansEffet(saisie);
  const postes = saisie.capitauxMobiliersPostes;
  if (!sansEffet || postes.length === 0) {
    return null;
  }
  const { impot, credit, ecart } = sansEffet;
  return (
    <Encadre titre="Vous pouvez partager ces revenus par moitié">
      <p>
        L&apos;impôt sur ces revenus est de {formaterEuros(impot)}, et la banque a déjà prélevé {formaterEuros(credit)}.
        Partager toutes les lignes par moitié ou attribuer chacune à un déclarant revient donc au même
        {ecart > 0 ? `, à ${formaterEuros(ecart)} près,` : ""} pour ce que l&apos;un devrait verser à l&apos;autre.
      </p>
      <p>
        Vous pouvez tout de même indiquer un déclarant pour chaque ligne si vous le souhaitez. Faites-le si la banque a
        prélevé le compte joint ou celui de l&apos;autre personne pour une épargne qui n&apos;appartient qu&apos;à un
        seul de vous deux.
      </p>
      <div className="mt-2">
        <Choix
          petit
          actif={postes.every((poste) => poste.pour === "moitie")}
          onClick={() =>
            maj({ capitauxMobiliersPostes: postes.map((poste) => ({ ...poste, pour: "moitie" as const })) })
          }
        >
          Moitié chacun pour toutes les lignes
        </Choix>
      </div>
    </Encadre>
  );
}

/** Le plafond à 75 % a changé en cours d'année : la part versée après cette date change la réduction. */
function DateDesDons({ contexte }: { contexte: Contexte }) {
  const { saisie, maj, prenoms, lue } = contexte;
  const parts = saisie.donDifficulteReleveParts;
  const declares = lue("Don aux personnes en difficulté, plafond relevé");
  return (
    <>
      <Texte>
        Indiquez, pour chacun, la part de ces dons faite à partir du {dateReleveDons(saisie)}. Écrivez 0 s&apos;il n&apos;y en
        a pas.
        {declares ? ` Votre déclaration indique ${formaterEuros(declares.valeur)} en tout (case 7UQ).` : ""}
      </Texte>
      <Colonnes prenoms={prenoms}>
        {(index) => (
          <ChampEuros
            label={`Dont dons à partir du ${dateReleveDons(saisie)}`}
            vide
            valeur={parts === null || parts[index] === "" ? null : Number(parts[index])}
            onChange={(valeur) =>
              maj({
                donDifficulteReleveParts: remplacer(parts ?? ["", ""], index, valeur === null ? "" : String(valeur)),
              })
            }
            contexte={contexte.source}
          />
        )}
      </Colonnes>
    </>
  );
}

function DebitDejaPris({ contexte }: { contexte: Contexte }) {
  const { saisie, maj, prenoms, lue } = contexte;
  const lecture = lue("RCM déjà soumis aux prélèvements sociaux");
  const base = lecture?.valeur ?? 0;
  if (base <= 0) {
    return null;
  }
  // L'organisme n'est nommé que si tous ces revenus viennent de lui : sinon rien ne dit lequel a prélevé quoi.
  const organismes = [...new Set(saisie.capitauxMobiliersPostes.map((poste) => (poste.lu ? poste.libelle.trim() : "")))];
  const organisme = base === saisie.capitauxMobiliers && organismes.length === 1 && organismes[0] ? organismes[0] : null;
  const choisir = (id: string, debit: Saisie["capitauxMobiliersPostes"][number]["debitBanque"]) =>
    maj({
      capitauxMobiliersPostes: saisie.capitauxMobiliersPostes.map((poste) =>
        poste.id === id ? { ...poste, debitBanque: debit } : poste,
      ),
    });
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-semibold text-stone-900">
        Un autre prélèvement, déjà payé : {formaterEuros(eurosPrelevementDejaPris(base))}
      </h3>
      <div className="text-sm leading-6 text-stone-700">
        <PhraseCitee
          texte={phrasePrelevementDejaPris(base, saisie.sociaux, organisme)}
          lectures={lecture ? [lecture] : []}
          contexte={contexte.source}
        />
      </div>
      {saisie.capitauxMobiliersPostes.length === 0 ? (
        <p className="text-sm leading-6 text-stone-700">
          Ajoutez d&apos;abord une ligne à l&apos;étape Revenus de capitaux mobiliers.
        </p>
      ) : (
        <div className="flex flex-col gap-4 rounded-xl border border-stone-200 bg-stone-50/60 p-4">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-stone-900">
              Sur quel compte la banque a-t-elle gardé ce prélèvement ?
            </p>
            <p className="text-sm leading-6 text-stone-700">
              C&apos;est le compte sur lequel ces revenus ont été versés. Une réponse est déjà choisie : le compte de la
              personne à qui ces revenus sont rattachés, ou le compte joint s&apos;ils sont partagés par moitié. Dans ce
              cas, ce prélèvement ne change pas ce que l&apos;un devrait verser à l&apos;autre. Changez ce choix
              seulement si l&apos;argent a été versé sur un autre compte.
            </p>
          </div>
          {saisie.capitauxMobiliersPostes.map((poste) => (
            <CompteDebite key={poste.id} poste={poste} prenoms={prenoms} onDebit={(debit) => choisir(poste.id, debit)} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Compte sur lequel la banque a prélevé, pour une ligne de revenus de capitaux mobiliers. */
function CompteDebite({
  poste,
  prenoms,
  onDebit,
}: {
  poste: Saisie["capitauxMobiliersPostes"][number];
  prenoms: Paire<string>;
  onDebit: (debit: Saisie["capitauxMobiliersPostes"][number]["debitBanque"]) => void;
}) {
  const { pour, debitBanque } = poste;
  const nom = poste.libelle.trim();
  const montant = formaterEuros(lireEuros(poste.montant) || 0);
  // Un revenu partagé par moitié est supposé versé sur le compte joint : le versement est le même que sans réponse.
  const actuel =
    debitBanque === 0 || debitBanque === 1
      ? debitBanque
      : debitBanque === "joint" || pour === "moitie"
        ? "joint"
        : debitBanque === "autre"
          ? pour === 0
            ? 1
            : 0
          : pour;
  const choisir = (compte: 0 | 1 | "joint") => {
    if (pour === "moitie") {
      onDebit(compte === "joint" ? undefined : compte);
    } else {
      onDebit(compte === "joint" ? "joint" : compte === pour ? undefined : "autre");
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-stone-600">
        {nom ? `${nom} : ${montant} de revenus` : `${montant} de revenus`}
      </p>
      {pour === null ? (
        <p className="text-sm leading-6 text-stone-700">
          Indiquez d&apos;abord à qui appartient ce revenu, à l&apos;étape Revenus de capitaux mobiliers.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-stone-600">Compte débité</span>
          {([0, 1] as const).map((index) => (
            <Choix key={index} petit actif={actuel === index} onClick={() => choisir(index)}>
              {prenoms[index]}
            </Choix>
          ))}
          <Choix petit actif={actuel === "joint"} onClick={() => choisir("joint")}>
            Compte joint
          </Choix>
        </div>
      )}
    </div>
  );
}

function ListePostes({
  postes,
  onPostes,
  prenoms,
  exemple,
  reste,
  contexte,
}: {
  postes: Saisie["postes"];
  onPostes: (postes: Saisie["postes"]) => void;
  prenoms: Paire<string>;
  exemple: string;
  reste: number;
  contexte: Contexte["source"];
}) {
  const majPoste = (id: string, modification: Partial<Saisie["postes"][number]>) =>
    onPostes(postes.map((poste) => (poste.id === id ? { ...poste, ...modification } : poste)));
  // « Tout est réparti » serait faux tant qu'une ligne n'a pas de déclarant : le blocage, plus bas, dit ce qui manque.
  const sansDeclarant = postes.some((poste) => poste.pour === null && lireEuros(poste.montant) !== 0);
  return (
    <div className="flex flex-col gap-3">
      {postes.map((poste) => (
        <div key={poste.id} className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-stone-50/60 p-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Ligne</span>
              <input
                className="rounded-lg border border-stone-300 bg-white px-3 py-2 outline-none focus:border-accent"
                placeholder={exemple}
                value={poste.libelle}
                onChange={(event) => majPoste(poste.id, { libelle: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">
                Montant
                {poste.caseFiscale ? (
                  <span className="ml-2 font-normal text-stone-500">case {poste.caseFiscale}</span>
                ) : null}
              </span>
              <span className="flex items-center rounded-lg border border-stone-300 bg-white focus-within:border-accent">
                <input
                  className="w-full rounded-lg border-0 bg-transparent px-3 py-2 text-right tabular-nums outline-none"
                  inputMode="numeric"
                  placeholder="0"
                  value={poste.montant}
                  onChange={(event) => majPoste(poste.id, { montant: event.target.value })}
                />
                <span className="pr-3 text-stone-500">€</span>
              </span>
            </label>
          </div>
          {poste.lu ? <SourcePart source={poste.lu} texte={poste.montant} contexte={contexte} /> : null}
          {poste.revenu ? <CalculDuPoste revenu={poste.revenu} texte={poste.montant} contexte={contexte} /> : null}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-stone-600">Revient à</span>
            <Choix petit actif={poste.pour === 0} onClick={() => majPoste(poste.id, { pour: 0 })}>
              {prenoms[0]}
            </Choix>
            <Choix petit actif={poste.pour === 1} onClick={() => majPoste(poste.id, { pour: 1 })}>
              {prenoms[1]}
            </Choix>
            <Choix petit actif={poste.pour === "moitie"} onClick={() => majPoste(poste.id, { pour: "moitie" })}>
              Moitié chacun
            </Choix>
            {postes.length > 1 ? (
              <button
                type="button"
                className="ml-auto text-sm text-stone-500 underline underline-offset-2"
                onClick={() => onPostes(postes.filter((item) => item.id !== poste.id))}
              >
                Retirer cette ligne
              </button>
            ) : null}
          </div>
        </div>
      ))}
      <button
        type="button"
        className="self-start rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm hover:border-accent/60"
        onClick={() => onPostes([...postes, nouveauPoste()])}
      >
        + Ajouter une ligne
      </button>
      {reste !== 0 || !sansDeclarant ? <Reste reste={reste} /> : null}
    </div>
  );
}

/** Comment ce prélèvement social a été calculé, et le revenu lu dont il vient. */
function CalculDuPoste({
  revenu,
  texte,
  contexte,
}: {
  revenu: NonNullable<Saisie["postes"][number]["revenu"]>;
  texte: string;
  contexte: Contexte["source"];
}) {
  const { source, taux, calcule } = revenu;
  const revenus = `${formaterEuros(source.valeur)} de revenus`;
  return (
    <div className="flex flex-col gap-1">
      {texte.trim() !== "" && lireEuros(texte) !== calcule ? (
        <p className="text-xs text-amber-800">
          Montant calculé d&apos;après votre avis : {formaterEuros(calcule)}. Vous l&apos;avez modifié.
        </p>
      ) : null}
      <p className="text-sm text-stone-600">
        {taux === null
          ? `Ces ${formaterEuros(calcule)} de prélèvements sociaux portent sur ${revenus}.`
          : `Ces ${formaterEuros(calcule)} de prélèvements sociaux représentent ${taux.toLocaleString("fr-FR")} % de ${revenus}.`}
      </p>
      <Source source={source} contexte={contexte} />
    </div>
  );
}
