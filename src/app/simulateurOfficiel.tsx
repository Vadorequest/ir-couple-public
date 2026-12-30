"use client";

import { useState } from "react";
import { formaterEuros } from "@/repartition/euros";
import {
  comparaisonsDe,
  lignesNonTransmises,
  naissanceObligatoire,
  questionsDe,
  type CaseTransmise,
  type Comparaison,
} from "@/parcours/simulateurOfficiel";
import { TITRES } from "@/parcours/parcours";
import type { Index, MontantsDeclares, Paire, Saisie } from "@/parcours/saisie";
import { Aide, Barre, Carte, ChampEuros, Colonnes, Encadre, Texte, Titre, type ContexteSource } from "./ui";

/** Limites écrites par l'administration, ou visibles sur ses pages. */
const LIMITES: { texte: string; source?: { nom: string; adresse: string } }[] = [
  {
    texte: "Son résultat est une évaluation, qui n'engage pas l'administration. Votre avis d'impôt reste la référence.",
    source: {
      nom: "simulateur officiel",
      adresse: "https://simulateur-ir-ifi.impots.gouv.fr/calcul_impot/2026/index.htm",
    },
  },
  {
    texte: "Il ne peut pas être utilisé par les personnes qui ne résident pas fiscalement en France.",
    source: {
      nom: "simulateur officiel",
      adresse: "https://simulateur-ir-ifi.impots.gouv.fr/calcul_impot/2026/index.htm",
    },
  },
  {
    texte: "Il calcule à partir des seuls montants transmis. Un montant faux dans l'outil donne donc un résultat faux des deux côtés.",
    source: { nom: "Service Public", adresse: "https://www.service-public.gouv.fr/particuliers/vosdroits/R2740" },
  },
  {
    texte: "Il calcule l'impôt d'un foyer ou d'une personne. Il ne calcule ni les trois méthodes, ni ce que l'un devrait verser à l'autre.",
  },
];

export function SimulateurOfficiel({
  saisie,
  maj,
  prenoms,
  source,
  retour,
  continuer,
}: {
  saisie: Saisie;
  maj: (modifications: Partial<Saisie>) => void;
  prenoms: Paire<string>;
  source: ContexteSource;
  retour: () => void;
  continuer: () => void;
}) {
  const comparaisons = comparaisonsDe(saisie);
  const nonTransmises = lignesNonTransmises(saisie);
  // L'accord porte sur ces montants précis : s'ils changent, il faut le redonner.
  const signature = JSON.stringify(comparaisons.map(({ cases }) => cases)) + saisie.annee;
  const [accordPour, setAccordPour] = useState<string | null>(null);
  const accord = accordPour === signature;
  const manques = comparaisons[0].manques;

  return (
    <Carte>
      <Titre>{TITRES.simulateurOfficiel}</Titre>
      <Texte>
        Cette étape est facultative. L&apos;administration fiscale propose un simulateur de l&apos;impôt sur le
        revenu. Vous pouvez y ouvrir votre simulation sans rien ressaisir, puis comparer vous-même son résultat au
        montant calculé ici.
      </Texte>
      <Texte>
        Chaque bouton ouvre un nouvel onglet, directement sur le résultat. Vous ne pourrez
        rien y modifier. Pour corriger un montant, revenez ici, dans votre simulation, à l&apos;étape où vous
        l&apos;avez indiqué. Cliquez ensuite à nouveau sur le bouton pour obtenir un nouveau résultat.
      </Texte>

      <Complements saisie={saisie} maj={maj} prenoms={prenoms} source={source} />

      <Encadre titre="Ce que le simulateur officiel ne fait pas">
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {LIMITES.map((limite) => (
            <li key={limite.texte}>
              {limite.texte}
              {limite.source ? (
                <>
                  {" "}
                  <a href={limite.source.adresse} target="_blank" rel="noopener" className="underline underline-offset-2">
                    Source : {limite.source.nom}
                  </a>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      </Encadre>

      {nonTransmises.length > 0 ? (
        <Encadre ton="attention" titre="Ce qui n'est pas transmis dans votre cas">
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {nonTransmises.map((ligne) => (
              <li key={ligne.nom}>
                <span className="font-medium">{ligne.nom}.</span> {ligne.effet}
              </li>
            ))}
          </ul>
        </Encadre>
      ) : null}

      <section className="flex flex-col gap-3 rounded-xl border border-stone-200 p-4">
        <h3 className="font-semibold text-stone-900">Votre accord</h3>
        <p className="text-sm leading-6 text-stone-700">
          En cliquant sur un bouton, vous transmettez les informations de cette comparaison au site de la Direction
          générale des Finances publiques (simulateur-ir-ifi.impots.gouv.fr). Vos prénoms, votre nom, votre adresse,
          votre numéro fiscal et vos documents ne sont pas transmis. Ces informations font partie de l&apos;adresse de la
          page : elles restent donc dans l&apos;historique de votre navigateur.
        </p>
        <Aide titre="Voir les informations transmises">
          {comparaisons.map((comparaison) => (
            <CasesTransmises key={comparaison.pour} titre={nomDe(comparaison, prenoms)} cases={comparaison.cases} />
          ))}
        </Aide>
        <label className="flex items-start gap-3 text-sm leading-6 text-stone-900">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 shrink-0 accent-accent"
            checked={accord}
            onChange={(event) => setAccordPour(event.target.checked ? signature : null)}
          />
          <span>
            J&apos;accepte que ces informations soient transmises au simulateur officiel quand je clique sur l&apos;un des
            boutons ci-dessous.
          </span>
        </label>
      </section>

      {manques.length > 0 ? (
        <Encadre ton="attention" titre="Il manque une information pour ouvrir la comparaison">
          <ul className="flex flex-col gap-1">
            {manques.map((manque) => (
              <li key={manque}>{manque}</li>
            ))}
          </ul>
        </Encadre>
      ) : null}

      <Encadre titre="Si une page de maintenance s'affiche">
        <p>
          Copiez l&apos;adresse et collez-la dans un nouvel onglet, ou réessayez plus tard. Le site des impôts est
          parfois indisponible.
        </p>
      </Encadre>

      <div className="flex flex-col gap-3">
        {comparaisons.map((comparaison) => (
          <UneComparaison key={comparaison.pour} comparaison={comparaison} prenoms={prenoms} accord={accord} />
        ))}
      </div>

      <LireLeResultat />
      <Barre retour={retour} continuer={continuer} libelle="Faire relire ce calcul par une IA" />
    </Carte>
  );
}

function nomDe(comparaison: Comparaison, prenoms: Paire<string>): string {
  return comparaison.pour === "foyer" ? "Votre foyer" : `${prenoms[comparaison.pour]}, en déclarant séparément`;
}

function UneComparaison({
  comparaison,
  prenoms,
  accord,
}: {
  comparaison: Comparaison;
  prenoms: Paire<string>;
  accord: boolean;
}) {
  const [copie, setCopie] = useState(false);
  const { adresse, attendu, nonReclame, pour, sansOutreMer } = comparaison;
  const libelle = pour === "foyer" ? "Comparer pour le foyer" : `Comparer pour ${prenoms[pour]}`;
  const ouvrable = accord && adresse !== null;
  const style = "rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white";
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-stone-200 p-4">
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold text-stone-900">{nomDe(comparaison, prenoms)}</h3>
        <p className="text-sm leading-6 text-stone-700">
          L&apos;outil calcule <strong className="tabular-nums">{formaterEuros(attendu)}</strong> d&apos;impôt.{" "}
          {sansOutreMer === null
            ? "Sur le simulateur officiel, comparez avec la ligne « Impôt sur le revenu net »."
            : null}
        </p>
        {sansOutreMer === null ? null : (
          <p className="rounded-lg border border-info/40 bg-info-soft px-3 py-2 text-sm leading-6 text-info">
            Le simulateur officiel devrait afficher environ{" "}
            <strong className="tabular-nums">{formaterEuros(sansOutreMer)}</strong> à la ligne « Impôt sur le revenu
            net ». Cet écart est normal : l&apos;outil ne transmet pas votre réduction outre-mer, alors qu&apos;il en
            tient compte dans son propre calcul.
          </p>
        )}
        {pour === "foyer" ? null : (
          <p className="text-sm leading-6 text-stone-600">
            Cette simulation est hypothétique, puisque vous déclarez ensemble. Elle contrôle l&apos;impôt hors couple,
            qui sert à comparer les trois méthodes.
          </p>
        )}
        {nonReclame > 0 && sansOutreMer === null ? (
          <p className="text-sm leading-6 text-stone-600">
            Le simulateur officiel peut afficher {formaterEuros(nonReclame)} d&apos;impôt. L&apos;administration ne
            réclame pas un impôt inférieur à 61 € : l&apos;outil retient donc 0 €.
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {ouvrable ? (
          // Le simulateur refuse une demande qui indique venir d'une autre page : le lien ne l'indique pas.
          <a href={adresse} target="_blank" rel="noopener noreferrer" className={`${style} hover:bg-accent/90`}>
            {libelle}
          </a>
        ) : (
          <button type="button" disabled className={`${style} opacity-40`}>
            {libelle}
          </button>
        )}
        {ouvrable ? (
          <button
            type="button"
            className="text-sm text-accent underline underline-offset-2"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(adresse);
                setCopie(true);
              } catch {
                setCopie(false);
              }
            }}
          >
            {copie ? "✓ Adresse copiée" : "Copier l'adresse"}
          </button>
        ) : null}
      </div>
    </section>
  );
}

function LireLeResultat() {
  return (
    <div className="flex flex-col gap-2 text-sm leading-6 text-stone-700">
      <p>
        <strong>Si les deux montants sont identiques</strong>, les deux calculs donnent le même impôt pour les mêmes
        montants. Cela ne prouve pas que les montants saisis sont les bons, ni que la répartition entre vous est juste.
      </p>
      <p>
        <strong>Si les deux montants sont différents</strong>, vérifiez d&apos;abord les informations transmises et ce qui
        n&apos;est pas transmis. Un écart de 1 € peut venir d&apos;un arrondi.
      </p>
      <p>
        Le montant restant à payer peut aussi différer de votre avis, car les prélèvements sociaux ne sont pas transmis.
      </p>
    </div>
  );
}

function CasesTransmises({ titre, cases }: { titre: string; cases: CaseTransmise[] }) {
  return (
    <div className="flex flex-col gap-1 py-1">
      <p className="font-medium text-stone-900">{titre}</p>
      <ul className="flex flex-col">
        {cases.map((ligne) => (
          <li key={ligne.code} className="flex justify-between gap-3">
            <span>
              {ligne.libelle} (case {ligne.code})
            </span>
            <span className="tabular-nums">{valeurAffichee(ligne)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function valeurAffichee({ code, valeur }: CaseTransmise): string {
  return code.startsWith("0") ? String(valeur) : formaterEuros(valeur);
}

/** Les montants déclarés que les documents ne donnent pas. Rien n'est déduit du montant net. */
function Complements({
  saisie,
  maj,
  prenoms,
  source,
}: {
  saisie: Saisie;
  maj: (modifications: Partial<Saisie>) => void;
  prenoms: Paire<string>;
  source: ContexteSource;
}) {
  const questions = [questionsDe(saisie, 0), questionsDe(saisie, 1)];
  const montants = questions.some(({ salaires, bnc, exoneres }) => salaires || bnc || exoneres);
  const obligatoire = naissanceObligatoire(saisie);
  const changer = (index: Index, champ: keyof MontantsDeclares, valeur: number | null) => {
    const declares: Paire<MontantsDeclares> = [...saisie.declares];
    declares[index] = { ...declares[index], [champ]: valeur };
    maj({ declares });
  };
  const champ = (index: Index, cle: keyof MontantsDeclares, label: string, caseFiscale: string, aide: string) => (
    <ChampEuros
      label={label}
      caseFiscale={caseFiscale}
      vide
      valeur={saisie.declares[index][cle]}
      onChange={(valeur) => changer(index, cle, valeur)}
      contexte={source}
      aide={<p>{aide}</p>}
    />
  );
  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-semibold text-stone-900">Ce que le simulateur officiel demande en plus</h3>
      <p className="text-sm leading-6 text-stone-700">
        {montants
          ? "Le simulateur officiel part des montants que vous avez déclarés, avant la déduction de 10 % et les abattements. Vous les trouverez sur votre déclaration des revenus. Ils servent seulement à cette comparaison."
          : obligatoire
            ? "Pour cette année, le simulateur officiel ne calcule rien sans l'année de naissance de chacun."
            : "L'année de naissance n'est utile qu'à partir de 65 ans : elle peut donner droit à un abattement. Vous pouvez laisser ces champs vides dans les autres cas."}
      </p>
      <Colonnes prenoms={prenoms}>
        {(index) => (
          <>
            {questions[index].salaires ? (
              <>
                {champ(index, "salaires", "Salaires déclarés", index === 0 ? "1AJ" : "1BJ", "Le total avant la déduction de 10 %. Laissez le champ vide s'il n'y a pas de salaire.")}
                {champ(index, "pensions", "Pensions et retraites déclarées", index === 0 ? "1AS" : "1BS", "Le total avant l'abattement de 10 %. Laissez le champ vide s'il n'y a pas de pension.")}
                {champ(index, "fraisReels", "Frais réels", index === 0 ? "1AK" : "1BK", "Seulement si les frais réels ont été choisis à la place de la déduction de 10 %.")}
              </>
            ) : null}
            {questions[index].bnc
              ? champ(index, "bnc", "Bénéfices non commerciaux déclarés", index === 0 ? "5HQ" : "5IQ", "Les recettes du régime micro-BNC, avant l'abattement de 34 %.")
              : null}
            {questions[index].exoneres ? (
              <>
                {champ(index, "recettesExonerees", "Recettes au versement libératoire", index === 0 ? "5TE" : "5UE", "Les recettes d'une micro-entreprise non commerciale au versement libératoire, avant abattement.")}
                {champ(index, "salairesExoneres", "Salaires exonérés déclarés", index === 0 ? "1AC" : "1BC", "Les salaires de l'étranger exonérés en France, retenus pour le taux effectif.")}
              </>
            ) : null}
            <ChampEuros
              label={obligatoire ? "Année de naissance" : "Année de naissance, à partir de 65 ans"}
              caseFiscale={index === 0 ? "0DA" : "0DB"}
              unite=""
              vide
              valeur={saisie.declares[index].naissance}
              onChange={(valeur) => changer(index, "naissance", valeur)}
              contexte={source}
            />
          </>
        )}
      </Colonnes>
    </section>
  );
}
