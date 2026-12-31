import type { Metadata } from "next";
import { DATE_DES_RELEVES, GROUPES, NOMS, OUTILS, RESUMES, score, type Avis, type Critere, type Outil, type Preuve } from "@/site/comparaison";
import { SIMULATEUR } from "@/site/adresses";
import { Bouton, Lien, Page } from "../pages";

export const metadata: Metadata = {
  title: "Les alternatives",
  description: "Les outils qui répartissent l’impôt entre conjoints, comparés point par point, avec les preuves.",
};

const TONS = {
  bon: { symbole: "✓", libelle: "Bon point", classe: "bg-emerald-50 text-emerald-900" },
  partiel: { symbole: "~", libelle: "En partie", classe: "bg-amber-50 text-amber-950" },
  mauvais: { symbole: "✕", libelle: "Mauvais point", classe: "bg-red-50 text-red-900" },
  inconnu: { symbole: "?", libelle: "Inconnu", classe: "bg-stone-50 text-stone-600" },
} as const;

const PREUVES = {
  verifiable: { libelle: "Vérifiable", classe: "border-info/50 text-info" },
  inverifiable: { libelle: "Invérifiable (code fermé)", classe: "border-dashed border-stone-500 text-stone-700" },
} as const;

/** Garde un guillemet ou un « : » sur la même ligne que le mot qu'il accompagne : les colonnes sont étroites. */
const insecable = (texte: string) => texte.replace(/« /g, "«\u00a0").replace(/ ([»:?%€])/g, "\u00a0$1");

const TOUS = GROUPES.flatMap(({ criteres }) => criteres);

export default function Alternatives() {
  return (
    <Page
      large
      titre="Quel outil choisir pour répartir votre impôt ?"
      chapeau="Plusieurs outils aident un couple à répartir son impôt. En voici trois, comparés avec IR Couple. La liste n'est pas exhaustive."
    >
      <section className="flex flex-col gap-3">
        <h2 id="tableau" className="text-xl font-semibold tracking-tight text-stone-900">
          Point par point
        </h2>
        <p className="text-sm leading-6 text-stone-700">
          Un bon point (✓) vaut 1, un point rempli en partie (~) vaut 0,25, un mauvais point (✕) ou un point inconnu (?)
          vaut 0. Tous les critères pèsent autant : regardez surtout ceux qui vous concernent. Relevé du{" "}
          {DATE_DES_RELEVES}.
        </p>
        <p className="text-sm leading-6 text-stone-700">
          Je suis l&apos;auteur d&apos;IR Couple : ne me croyez pas sur parole. Sous chaque réponse connue, un lien vous dit
          comment la vérifier.
        </p>
        <p className="text-sm text-stone-600 lg:hidden">Faites glisser le tableau pour voir les autres outils.</p>
        <div
          role="region"
          aria-labelledby="tableau"
          tabIndex={0}
          className="relative overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm"
        >
          <table className="w-full min-w-[60rem] border-collapse text-left text-sm leading-6">
            <thead>
              <tr className="border-b border-stone-200">
                <th scope="col" className="sticky left-0 z-10 w-40 bg-white p-4 font-medium text-stone-500 sm:w-56">
                  Ce qui compte
                </th>
                {OUTILS.map((outil) => (
                  <th key={outil} scope="col" className={`p-4 font-semibold ${outil === "ici" ? "bg-accent text-white" : "text-stone-900"}`}>
                    <NomOutil outil={outil} />
                  </th>
                ))}
              </tr>
              <tr className="border-b border-stone-200">
                <th scope="row" className="sticky left-0 z-10 bg-white p-4 align-top font-medium text-stone-900">
                  Score total
                </th>
                {OUTILS.map((outil) => (
                  <td key={outil} className="p-4 align-top text-stone-900">
                    <Score outil={outil} criteres={TOUS} total />
                  </td>
                ))}
              </tr>
              <tr className="border-b border-stone-200">
                <th scope="row" className="sticky left-0 z-10 bg-white p-4 align-top font-medium text-stone-900">
                  En bref
                </th>
                {OUTILS.map((outil) => (
                  <td key={outil} className="p-4 align-top font-normal text-stone-800">
                    {insecable(RESUMES[outil])}
                  </td>
                ))}
              </tr>
            </thead>
            {GROUPES.map(({ titre: groupe, criteres }) => (
              <tbody key={groupe}>
                <tr className="border-b border-stone-200 bg-stone-100">
                  <th scope="rowgroup" className="sticky left-0 z-10 bg-stone-100 px-4 py-2.5 font-semibold text-stone-900">
                    {groupe}
                  </th>
                  {OUTILS.map((outil) => (
                    <td key={outil} className="px-4 py-2.5 text-stone-900">
                      <Score outil={outil} criteres={criteres} />
                    </td>
                  ))}
                </tr>
                {criteres.map(({ titre, pourquoi, avis }) => (
                  <tr key={titre} className="border-b border-stone-200">
                    <th scope="row" className="sticky left-0 z-10 bg-white p-4 align-top font-normal">
                      <span className="font-medium text-stone-900">{titre}</span>
                      {pourquoi ? <span className="mt-1 block text-xs leading-5 text-stone-500">{insecable(pourquoi)}</span> : null}
                    </th>
                    {OUTILS.map((outil) => (
                      <Cellule key={outil} avis={avis[outil]} />
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </section>

      <Bouton href={SIMULATEUR}>Ouvrir le simulateur</Bouton>
    </Page>
  );
}

function NomOutil({ outil }: { outil: Outil }) {
  const { nom, adresse } = NOMS[outil];
  return adresse ? <Lien href={adresse}>{nom}</Lien> : nom;
}

function Score({ outil, criteres, total }: { outil: Outil; criteres: Critere[]; total?: boolean }) {
  const { points, sur, inconnus } = score(outil, criteres);
  return (
    <>
      <span className={`font-semibold tabular-nums ${total ? "text-2xl" : ""}`}>{points.toLocaleString("fr-FR")}</span>
      <span className="text-stone-600"> / {sur}</span>
      {total && inconnus > 0 ? (
        <span className="block text-xs text-stone-600">
          dont {inconnus} {inconnus > 1 ? "points inconnus" : "point inconnu"}
        </span>
      ) : null}
    </>
  );
}

function Cellule({ avis }: { avis: Avis }) {
  const { symbole, libelle, classe } = TONS[avis.ton];
  return (
    <td className={`border-l border-white p-4 align-top ${classe}`}>
      <div className="flex gap-2">
        <span aria-hidden="true" className="font-semibold">
          {symbole}
        </span>
        {avis.ton === "inconnu" ? (
          <span className="font-semibold">{libelle}</span>
        ) : (
          <div className="flex flex-col items-start gap-1.5">
            <span className="font-semibold">
              <span className="sr-only">{libelle} : </span>
              {avis.titre}
            </span>
            {avis.detail ? <span>{insecable(avis.detail)}</span> : null}
            <CommentVerifier {...avis.preuve} />
          </div>
        )}
      </div>
    </td>
  );
}

function CommentVerifier({ niveau, guide, source }: Preuve) {
  const { libelle, classe } = PREUVES[niveau];
  return (
    <span className="mt-1 flex flex-col items-start gap-1 text-xs leading-5">
      <span className={`rounded-full border px-2 font-medium whitespace-nowrap ${classe}`}>{libelle}</span>
      <Lien href={source}>{insecable(guide)}</Lien>
    </span>
  );
}
