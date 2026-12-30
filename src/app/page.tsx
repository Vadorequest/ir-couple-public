import type { Metadata } from "next";
import type { ReactNode } from "react";
import { formaterEuros } from "@/repartition/euros";
import { CODE_PUBLIC, NOM_DU_SITE, SIMULATEUR } from "@/site/adresses";
import { DIFFERENTS, SIMILAIRES, TRES_DIFFERENTS, VERSEMENT_LIBERATOIRE, type Exemple } from "@/site/exemple";
import { Onglets } from "./onglets";
import { Bouton, Lien, Page } from "./pages";
import { RelaisLien } from "./relaisLien";

export const metadata: Metadata = {
  title: { absolute: `${NOM_DU_SITE} · Payez-vous plus que votre part de l’impôt ?` },
  description: "Un outil gratuit pour répartir l’impôt sur le revenu entre conjoints, lu et calculé dans votre navigateur.",
};

const ETAPES = [
  {
    titre: "Importez vos avis d'imposition",
    texte: "Avis d'impôt ou avis de situation déclarative. Vous pouvez aussi saisir les montants vous-même.",
  },
  {
    titre: "Complétez ce qui manque",
    texte: "Votre avis ne dit pas toujours à qui revient un don ou un placement. L'outil vous le demande, sans deviner.",
  },
  {
    titre: "Sélectionnez la méthode de répartition qui vous convient",
    texte: "L'outil en compare trois et explique chaque montant. Il vous dit ensuite qui devrait verser combien à l'autre.",
  },
];

const METHODES_COMPAREES = [
  { methode: "prorataDeLImpotIndividuel", nom: "Prorata de l'impôt individuel" },
  { methode: "bonusPartage", nom: "Bonus partagé" },
  { methode: "prorataDesRevenus", nom: "Prorata des revenus" },
] as const;

const INTERTITRE = "text-2xl font-semibold tracking-tight text-balance text-stone-900";

export default function Accueil() {
  return (
    <Page
      titre="Payez-vous plus que votre part de l'impôt ?"
      chapeau="Pour un couple marié ou pacsé, l'administration calcule un seul impôt, sans dire qui devrait payer quoi. Si vous le divisez en deux, la personne qui gagne le moins paie souvent plus qu'elle ne devrait."
    >
      <RelaisLien />
      <div className="flex flex-col items-start gap-3">
        <Bouton href={SIMULATEUR}>Calculer la part de chacun</Bouton>
        <p className="text-sm text-stone-600">
          Service entièrement gratuit et d&apos;intérêt public, dont le <Lien href={CODE_PUBLIC}>code source est public</Lien>.
        </p>
      </div>

      <section className="flex flex-col gap-5 pt-6">
        <h2 className={INTERTITRE}>Diviser l&apos;impôt du foyer moitié-moitié, est-ce vraiment équitable ? Analysons l&apos;écart selon les situations.</h2>
        <Onglets
          nom="Cas de figure"
          onglets={[
            {
              titre: "Revenus différents",
              contenu: (
                <CasDeFigure
                  exemple={DIFFERENTS}
                  situation={
                    <>
                      Par exemple, <b>{DIFFERENTS.prenoms[0]}</b> a {formaterEuros(DIFFERENTS.revenus[0])} de revenu imposable,{" "}
                      <b>{DIFFERENTS.prenoms[1]}</b> en a {formaterEuros(DIFFERENTS.revenus[1])}.
                    </>
                  }
                  dixAns="Presque une année de son revenu imposable."
                >
                  Chaque méthode donne un résultat différent, mais avec n&apos;importe laquelle des trois, {DIFFERENTS.prenoms[1]} paie moins qu&apos;en
                  partageant en deux.
                </CasDeFigure>
              ),
            },
            {
              titre: "Revenus très différents",
              contenu: (
                <CasDeFigure
                  exemple={TRES_DIFFERENTS}
                  situation={
                    <>
                      <b>{TRES_DIFFERENTS.prenoms[0]}</b> a {formaterEuros(TRES_DIFFERENTS.revenus[0])} de revenu imposable,{" "}
                      <b>{TRES_DIFFERENTS.prenoms[1]}</b> en a {formaterEuros(TRES_DIFFERENTS.revenus[1])}. <br />En déclarant séparément,{" "}
                      <b>{TRES_DIFFERENTS.prenoms[1]}</b> n&apos;aurait pas payé d&apos;impôt.
                    </>
                  }
                  dixAns="Plus de trois ans et demi de son revenu imposable."
                >
                  Avec deux méthodes sur trois, {TRES_DIFFERENTS.prenoms[1]} ne paie rien.{" "}
                  Toutefois, la répartition au prorata des revenus lui laisse une part à payer alors qu&apos;en déclarant séparément, {TRES_DIFFERENTS.prenoms[1]} n&apos;aurait pas payé d&apos;impôt.
                </CasDeFigure>
              ),
            },
            {
              titre: "Revenus similaires",
              contenu: (
                <CasDeFigure
                  exemple={SIMILAIRES}
                  situation={
                    <>
                      <b>{SIMILAIRES.prenoms[0]}</b> a {formaterEuros(SIMILAIRES.revenus[0])} de revenu imposable,{" "}
                      <b>{SIMILAIRES.prenoms[1]}</b> en a {formaterEuros(SIMILAIRES.revenus[1])}.
                    </>
                  }
                >
                  Même avec des revenus proches, diviser en deux a un effet : {SIMILAIRES.prenoms[1]} paierait {formaterEuros(SIMILAIRES.ecarts[1])} de plus qu&apos;en
                  déclarant séparément, et {SIMILAIRES.prenoms[0]} {formaterEuros(-SIMILAIRES.ecarts[0])} de moins.
                </CasDeFigure>
              ),
            },
            {
              titre: "Versement libératoire (EI)",
              contenu: (
                <CasDeFigure
                  exemple={VERSEMENT_LIBERATOIRE}
                  situation={
                    <>
                      <b>{VERSEMENT_LIBERATOIRE.prenoms[0]}</b> a {formaterEuros(VERSEMENT_LIBERATOIRE.revenus[0])} de revenu imposable.{" "}
                      <b>{VERSEMENT_LIBERATOIRE.prenoms[1]}</b> exerce en entreprise individuelle, sous le régime de la micro-entreprise. Après
                      abattement, cette activité représente {formaterEuros(VERSEMENT_LIBERATOIRE.exoneres[1])} de revenus exonérés. <br />
                      {VERSEMENT_LIBERATOIRE.prenoms[1]} paie déjà l&apos;impôt sur cette activité chaque mois, avec ses cotisations : c&apos;est le
                      versement libératoire.
                    </>
                  }
                  surcout
                >
                  Pour bien comprendre : ces {formaterEuros(VERSEMENT_LIBERATOIRE.exoneres[1])} ne sont pas imposés une seconde fois, mais ils augmentent
                  le taux d&apos;imposition du foyer qui s&apos;applique ici aux revenus du conjoint. Dans leur situation, déclarer ensemble coûte donc {formaterEuros(VERSEMENT_LIBERATOIRE.surcout)} de plus que
                  séparément. Cette situation, bien que très rare, est cependant possible.
                </CasDeFigure>
              ),
            },
          ]}
        />
        <p className="text-lg leading-8 font-medium text-stone-900">
          IR Couple compare trois méthodes et vous donne de quoi choisir celle qui vous paraît la plus juste dans votre situation.
        </p>
      </section>

      <section className="flex flex-col gap-5 pt-6">
        <h2 className={INTERTITRE}>Trouvez la répartition qui VOUS convient en 3 étapes</h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {ETAPES.map(({ titre, texte }, index) => (
            <li key={titre} className="flex flex-col gap-2 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <span aria-hidden="true" className="text-sm font-semibold text-accent">
                {index + 1}
              </span>
              <h3 className="font-semibold text-stone-900">{titre}</h3>
              <p className="text-sm leading-6 text-stone-700">{texte}</p>
            </li>
          ))}
        </ol>
        <Bouton href={SIMULATEUR}>Calculer la part de chacun</Bouton>
      </section>
    </Page>
  );
}

function CasDeFigure({
  exemple,
  situation,
  dixAns,
  surcout,
  children,
}: {
  exemple: Exemple;
  situation: ReactNode;
  dixAns?: string;
  surcout?: boolean;
  children: ReactNode;
}) {
  const { prenoms, impot, moitie, separement, parts, partsSurcoutAttribue, surDixAns } = exemple;
  const lignes = [
    ...METHODES_COMPAREES.map(({ methode, nom }) => ({ nom, montants: parts[methode] })),
    ...(surcout
      ? [{ nom: `Prorata de l'impôt individuel, dont surcoût pris en charge par ${prenoms[1]}`, montants: partsSurcoutAttribue }]
      : []),
  ];
  return (
    <article className="flex flex-col gap-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <p className="text-[15px] leading-7 text-stone-700">
        {situation}<br />
        Ensemble, leur impôt est de {formaterEuros(impot)} pour l&apos;année.
      </p>
      <div className="flex flex-col gap-6">
        {prenoms.map((prenom, index) => (
          <BarreEcart key={prenom} prenom={prenom} enDeux={moitie} separement={separement[index]} echelle={Math.max(moitie, ...separement)} />
        ))}
      </div>
      {dixAns ? (
        <div className="flex flex-col gap-1 rounded-xl border border-orange-200 bg-orange-50 p-4">
          <p className="text-sm font-semibold text-stone-900">Le coût de la simplicité</p>
          <p className="text-sm leading-6 text-stone-700">En dix ans, par rapport à une déclaration séparée, diviser en deux coûterait à {prenoms[1]}</p>
          <p className="text-4xl font-semibold tracking-tight tabular-nums text-orange-800">{formaterEuros(surDixAns)}</p>
          <p className="text-sm leading-6 text-stone-700">{dixAns}</p>
        </div>
      ) : null}
      <table className="w-full border-collapse text-left text-sm leading-6 text-stone-700">
        <thead>
          <tr className="border-b border-stone-200 text-stone-600">
            <th scope="col" className="py-2 pr-3 font-medium">
              Selon la méthode
            </th>
            {prenoms.map((prenom) => (
              <th key={prenom} scope="col" className="py-2 pl-3 text-right font-medium">
                {prenom}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.map(({ nom, montants }) => (
            <tr key={nom} className="border-b border-stone-100">
              <th scope="row" className="py-2 pr-3 font-normal">
                {nom}
              </th>
              {montants.map((montant, index) => (
                <td key={prenoms[index]} className="py-2 pl-3 text-right font-medium whitespace-nowrap tabular-nums text-stone-900">
                  {formaterEuros(montant)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[15px] leading-7 text-stone-900">{children}</p>
    </article>
  );
}

/** Une barre par personne, à la même échelle : ce qui est payé en partageant en deux, et l'écart avec une déclaration séparée. */
function BarreEcart({ prenom, enDeux, separement, echelle }: { prenom: string; enDeux: number; separement: number; echelle: number }) {
  const plus = enDeux > separement;
  const debut = Math.min(enDeux, separement);
  const ecart = Math.abs(enDeux - separement);
  const position = (montant: number) => `${(montant / echelle) * 100}%`;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="flex justify-between gap-4 text-sm font-semibold text-stone-900">
        <span>{prenom}</span>
        <span>
          {formaterEuros(ecart)} de {plus ? "plus" : "moins"}
        </span>
      </p>
      <Repere libelle="Séparément" montant={separement} echelle={echelle} />
      <div aria-hidden="true" className="relative h-4 overflow-hidden rounded-full bg-stone-100">
        <div className="absolute inset-y-0 left-0 bg-accent" style={{ width: position(debut) }} />
        <div
          className={`absolute inset-y-0 border-l-2 border-white ${plus ? "rounded-r-full bg-orange-700" : "bg-accent/20"}`}
          style={{ left: position(debut), width: position(ecart) }}
        />
      </div>
      <Repere libelle="En deux" montant={enDeux} echelle={echelle} />
    </div>
  );
}

/** Le montant, écrit à sa place sur la barre. Aux deux bouts, il s'aligne sur le bord pour ne pas dépasser. */
function Repere({ libelle, montant, echelle }: { libelle: string; montant: number; echelle: number }) {
  const taux = montant / echelle;
  const alignement = taux < 0.25 ? "" : taux > 0.75 ? "-translate-x-full" : "-translate-x-1/2";
  return (
    <p className="relative h-4 text-xs leading-4 text-stone-600">
      <span className={`absolute whitespace-nowrap ${alignement}`} style={{ left: `${taux * 100}%` }}>
        {libelle} : <span className="font-medium tabular-nums text-stone-900">{formaterEuros(montant)}</span>
      </span>
    </p>
  );
}
