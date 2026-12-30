import { useId, type ReactNode } from "react";
import {
  economieDe,
  enumererAnnees,
  phraseEcartOptions,
  phraseEconomieChacun,
  phraseEconomieFoyer,
  phraseMoitie,
  phraseSansChoix,
  phrasesAnneesSansChoix,
  phrasesPartageBonus,
  phrasesSansPartage,
  phraseVersement,
  type AnneeComptee,
  type Comparaison,
  type Montants,
  type VueEnsemble,
} from "@/parcours/comparatif";
import type { Paire } from "@/parcours/saisie";
import { formaterEuros } from "@/repartition/euros";
import { METHODES, ORDRE } from "@/repartition/expliquer";
import type { ChoixPartageBonus, RepartitionRetenue } from "@/repartition/repartir";
import { BoutonReplier } from "./ui";

/** Une couleur par personne, la même partout sur la page. */
const COULEURS: Paire<string> = ["#008a76", "#c4762a"];

type LigneAffichee = {
  cle: string;
  titre: string;
  /** L'option du bonus partagé, à la suite de son titre. */
  option?: string;
  precisions?: string[];
  parts: Paire<number>;
  /** Absent pour un repère, qui n'est pas une méthode à choisir. */
  versement?: number;
  /** Sous le versement : ce que cette option change. */
  ecart?: string;
  /** À la place du versement : une phrase mise en avant, puis son détail. */
  commentaire?: { principal: string; detail: string };
  /** Rangée mise en avant : la méthode choisie, ou le total des choix. */
  choisie?: boolean;
  /** L'option de la simulation, quand le bonus partagé n'est pas la méthode choisie. */
  optionRetenue?: boolean;
};

/** Ce que chaque méthode donne pour une année terminée. */
export function MethodesDeLAnnee({
  prenoms,
  comptee,
  reperes,
}: {
  prenoms: Paire<string>;
  comptee: AnneeComptee;
  reperes: "bref" | "explique";
}) {
  const { comparaison, methode, choixBonus } = comptee;
  const sansChoix = phraseSansChoix(comptee);
  const optionDe = ({ retenue, titres }: NonNullable<AnneeComptee["choixBonus"]>, option: ChoixPartageBonus) => ({
    option: titres[option],
    choisie: methode === "bonusPartage" && retenue === option,
    optionRetenue: methode !== "bonusPartage" && retenue === option,
  });
  const lignesBonus: LigneAffichee[] = choixBonus
    ? lignesOptions(prenoms, comparaison, {
        partAZero: optionDe(choixBonus, "partAZero"),
        toutPartager: optionDe(choixBonus, "toutPartager"),
      })
    : [
        {
          ...ligneMethode(comparaison, "bonusPartage", methode),
          precisions: [`${comptee.partageBonus}.`, ...(sansChoix ? [sansChoix] : [])],
        },
      ];
  return (
    <>
      <Tableau
        titre={`Ce que donne chaque méthode de répartition pour les revenus ${comptee.annee}`}
        prenoms={prenoms}
        groupes={[
          lignesMethodes(comparaison, methode, [], lignesBonus),
          lignesReperes(prenoms, comparaison, comparaison.methodes[methode], reperes),
        ]}
      />
      {comptee.avecAnterieurs ? <NoteAnterieurs /> : null}
    </>
  );
}

function NoteAnterieurs() {
  return (
    <p className="text-sm leading-6 text-stone-700">
      Les versements tiennent déjà compte des rééquilibrages antérieurs que vous avez indiqués.
    </p>
  );
}

/** Le total des années terminées d'un couple. */
export function VueDEnsemble({
  prenoms,
  vue,
  ouverte,
  basculer,
}: {
  prenoms: Paire<string>;
  vue: VueEnsemble;
  ouverte: boolean;
  basculer: () => void;
}) {
  const detail = useId();
  const { annees, nonComptees, sansBareme, choix, total } = vue;
  const de = (reserve: AnneeComptee["reserve"]) => annees.filter((annee) => annee.reserve === reserve).map(({ annee }) => annee);
  const fausses = de("fausse");
  const nonControlees = de("non-controlee");
  const memeMethode = "La même méthode chaque année";
  const memeOption = "Le bonus partagé chaque année, avec la même option quand vous avez le choix";
  const lignesBonus: LigneAffichee[] = annees.some(({ choixBonus }) => choixBonus)
    ? lignesOptions(prenoms, total, {
        partAZero: {
          option: "Sans partager l'économie en deux",
          precisions: [memeOption, ...phrasesSansPartage(annees), ...phrasesAnneesSansChoix(annees)],
        },
        toutPartager: {
          option: "En partageant l'économie en deux",
          precisions: [memeOption],
        },
      })
    : [{ ...ligneMethode(total, "bonusPartage", null), precisions: [memeMethode, ...phrasesPartageBonus(annees)] }];
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-accent/30 bg-accent-soft/60 p-6 shadow-sm">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold tracking-tight text-stone-900">Vue d&apos;ensemble de vos {annees.length} années</h2>
        <p className="text-sm leading-6 text-stone-700">
          Le total compte les années terminées : {enumererAnnees(annees.map(({ annee }) => annee))}.
          {nonComptees.length === 1
            ? ` L'année ${nonComptees[0]} n'est pas comptée, car sa simulation n'a pas encore de résultat.`
            : nonComptees.length > 1
              ? ` Les années ${enumererAnnees(nonComptees)} ne sont pas comptées, car leurs simulations n'ont pas encore de résultat.`
              : null}
          {sansBareme.length > 0
            ? ` L'outil ne compte pas non plus ${designer(sansBareme)}, car il n'en connaît pas le barème.`
            : null}
        </p>
      </div>
      <p className="text-xl font-semibold leading-snug text-accent">{insecable(phraseTotal(prenoms, choix))}</p>
      {fausses.length > 0 ? (
        <p className="text-sm leading-6 text-amber-800">
          Ce total est peut-être faux, car il compte {designer(fausses)}, dont la répartition est peut-être fausse.
        </p>
      ) : null}
      {nonControlees.length > 0 ? (
        <p className="text-sm leading-6 text-amber-800">
          Ce total compte {designer(nonControlees)}, dont la répartition n&apos;a pas pu être contrôlée.
        </p>
      ) : null}
      <BoutonReplier ouvert={ouverte} basculer={basculer} controle={detail}>
        Le total selon chaque méthode
      </BoutonReplier>
      <div id={detail} hidden={!ouverte}>
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-stone-200 bg-white p-3">
            <Tableau
              titre="Total selon la méthode de répartition de l'impôt"
              prenoms={prenoms}
              groupes={[
                [
                  {
                    cle: "choix",
                    titre: "Vos choix",
                    precisions: annees.map(({ annee, methode, partageBonus }) =>
                      methode === "bonusPartage"
                        ? `${annee} : ${METHODES[methode].nom}. ${partageBonus}.`
                        : `${annee} : ${METHODES[methode].nom}`,
                    ),
                    choisie: true,
                    ...choix,
                  },
                ],
                lignesMethodes(total, null, [memeMethode], lignesBonus),
                lignesReperes(prenoms, total, choix, "explique", annees.length),
              ]}
            />
          </div>
          <p className="text-sm leading-6 text-stone-700">{phraseMoitie(prenoms, total)}</p>
          <p className="text-sm leading-6 text-stone-700">
            Les parts d&apos;impôt ne comprennent ni les prélèvements sociaux, ni l&apos;impôt au taux forfaitaire sur vos
            revenus de capitaux mobiliers. Les versements tiennent compte de tout ce que chacun a déjà payé ou reçu.
          </p>
          {annees.some(({ avecAnterieurs }) => avecAnterieurs) ? <NoteAnterieurs /> : null}
        </div>
      </div>
    </section>
  );
}

/** Garde le symbole de l'euro sur la même ligne que son montant. */
function insecable(texte: string): string {
  return texte.replaceAll(" €", "\u00a0€");
}

function designer(annees: number[]): string {
  return annees.length === 1 ? `l'année ${annees[0]}` : `les années ${enumererAnnees(annees)}`;
}

function phraseTotal(prenoms: Paire<string>, { versement }: Montants): string {
  if (versement === 0) {
    return "Avec les méthodes de répartition de l'impôt choisies, aucun versement n'est nécessaire au total.";
  }
  const [de, vers] = versement > 0 ? prenoms : [prenoms[1], prenoms[0]];
  return `Avec les méthodes de répartition de l'impôt choisies, ${de} devrait verser ${formaterEuros(Math.abs(versement))} à ${vers} au total.`;
}

function ligneMethode(comparaison: Comparaison, id: RepartitionRetenue, choisie: RepartitionRetenue | null): LigneAffichee {
  return { cle: id, titre: METHODES[id].titre, choisie: id === choisie, ...comparaison.methodes[id] };
}

/** Le bonus partagé a ses propres lignes : une seule, ou une par option. */
function lignesMethodes(
  comparaison: Comparaison,
  choisie: RepartitionRetenue | null,
  precisions: string[],
  lignesBonus: LigneAffichee[],
): LigneAffichee[] {
  return ORDRE.flatMap((id) => (id === "bonusPartage" ? lignesBonus : [{ ...ligneMethode(comparaison, id, choisie), precisions }]));
}

/** Les deux options du bonus partagé, l'une sous l'autre, et l'écart entre elles. */
function lignesOptions(
  prenoms: Paire<string>,
  { optionsBonus }: Comparaison,
  textes: Record<ChoixPartageBonus, Pick<LigneAffichee, "option" | "precisions" | "choisie" | "optionRetenue">>,
): LigneAffichee[] {
  const { titre } = METHODES.bonusPartage;
  return [
    { cle: "partAZero", titre, ...textes.partAZero, ...optionsBonus.partAZero },
    {
      cle: "toutPartager",
      titre,
      ...textes.toutPartager,
      ...optionsBonus.toutPartager,
      ecart: phraseEcartOptions(prenoms, optionsBonus),
    },
  ];
}

/** Les repères sont expliqués une fois, dans la vue d'ensemble ou, sans elle, sous chaque année. */
function lignesReperes(
  prenoms: Paire<string>,
  comparaison: Comparaison,
  choix: Montants,
  ton: "bref" | "explique",
  nombreAnnees = 1,
): LigneAffichee[] {
  const { moitie, horsCouple } = comparaison;
  const economie = economieDe(comparaison, choix);
  return [
    {
      cle: "moitie",
      titre: "Moitié-moitié",
      precisions: [ton === "bref" ? "Pour comparaison" : "Chacun garde ses prélèvements, et la différence avec l'impôt du foyer est coupée en deux. Ce partage est montré pour comparaison."],
      parts: moitie,
    },
    {
      cle: "hors-couple",
      titre: "En déclarant séparément",
      precisions: [ton === "bref" ? "Pour comparaison" : "C'est l'impôt que chacun aurait payé hors couple. Il est montré pour comparaison."],
      parts: horsCouple,
      commentaire: {
        principal: phraseEconomieFoyer(economie, nombreAnnees),
        detail: phraseEconomieChacun(prenoms, economie, nombreAnnees),
      },
    },
  ];
}

function Tableau({ titre, prenoms, groupes }: { titre: string; prenoms: Paire<string>; groupes: LigneAffichee[][] }) {
  const recoit = groupes.flat().some(({ parts }) => parts.some((part) => part < 0));
  const hachure = groupes.flat().some(({ parts }) => parts.some((part) => part < 0) && parts[0] + parts[1] > 0);
  const entete = "px-2 pb-2 align-bottom text-xs font-medium text-stone-600";
  return (
    <div className="flex flex-col gap-2">
      <table className="w-full border-collapse text-sm lg:table-fixed">
        <caption className="sr-only">{titre}</caption>
        <thead>
          <tr>
            <th scope="col" className={`${entete} text-left lg:w-1/2`}>
              Méthode
            </th>
            {prenoms.map((prenom, index) => (
              <th key={index} scope="col" className={`${entete} text-right lg:w-32`}>
                <span className="block whitespace-nowrap font-normal text-stone-500">Part d&apos;impôt</span>
                <span className="inline-flex items-center gap-1.5 break-words text-stone-800">
                  <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: COULEURS[index] }} />
                  {prenom}
                </span>
              </th>
            ))}
            <th scope="col" className={`${entete} hidden text-left sm:table-cell sm:pl-5`}>
              Versement de l&apos;un à l&apos;autre
            </th>
          </tr>
        </thead>
        {groupes.map((lignes) => (
          <tbody key={lignes[0].cle} className="border-t border-stone-200">
            {lignes.map((ligne) => (
              <Rangee key={ligne.cle} ligne={ligne} prenoms={prenoms} />
            ))}
          </tbody>
        ))}
      </table>
      {recoit ? (
        <p className="px-2 text-xs leading-5 text-stone-500">
          Un montant négatif est une somme que cette personne recevrait.
          {hachure ? " Dans la barre, la partie hachurée est cette somme, que l'autre personne paierait en plus de l'impôt du foyer." : null}
        </p>
      ) : null}
    </div>
  );
}

function Rangee({ ligne, prenoms }: { ligne: LigneAffichee; prenoms: Paire<string> }) {
  const { titre, option, precisions = [], parts, versement, ecart, commentaire, choisie, optionRetenue } = ligne;
  const texteVersement: ReactNode = commentaire ? (
    <>
      <span className="block font-semibold text-accent">{insecable(commentaire.principal)}</span>
      <span className="block">{insecable(commentaire.detail)}</span>
    </>
  ) : versement === undefined ? null : (
    <>
      <span className="block">{insecable(phraseVersement(prenoms, versement))}</span>
      {ecart ? <span className="block font-normal text-stone-600">{insecable(ecart)}</span> : null}
    </>
  );
  const montant = `px-2 py-2 text-right align-top tabular-nums whitespace-nowrap ${choisie ? "font-semibold text-stone-900" : "text-stone-700"}`;
  return (
    <tr className={choisie ? "bg-accent-soft" : undefined}>
      <th scope="row" className="px-2 py-2 text-left align-top font-normal">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={choisie && !option ? "font-semibold text-stone-900" : "text-stone-800"}>
            {titre}
            {option ? (
              <>
                {" - "}
                <strong className="font-semibold text-stone-900">{option}</strong>
              </>
            ) : null}
          </span>
          {choisie && ligne.cle !== "choix" ? (
            <span className="rounded-full bg-accent px-2 py-0.5 text-xs text-white">choisie</span>
          ) : null}
          {optionRetenue ? (
            <span className="rounded-full border border-stone-300 px-2 py-0.5 text-xs text-stone-600">option de votre simulation</span>
          ) : null}
        </span>
        {precisions.map((precision) => (
          <span key={precision} className="block text-xs leading-5 text-stone-500">
            {precision}
          </span>
        ))}
        <Proportion prenoms={prenoms} parts={parts} />
        {texteVersement ? <span className="mt-1 block text-xs leading-5 text-stone-700 sm:hidden">{texteVersement}</span> : null}
      </th>
      <td className={montant}>{formaterEuros(parts[0])}</td>
      <td className={montant}>{formaterEuros(parts[1])}</td>
      <td className={`hidden px-2 py-2 align-top sm:table-cell sm:pl-5 ${choisie ? "font-semibold text-stone-900" : "text-stone-700"}`}>
        {texteVersement ?? (
          <>
            <span aria-hidden="true">—</span>
            <span className="sr-only">Sans objet</span>
          </>
        )}
      </td>
    </tr>
  );
}

/**
 * Le partage de l'impôt en une barre. Quand l'un reçoit de l'argent, la barre est celle de l'autre : ce qui va à l'impôt
 * du foyer est plein, ce qui revient à l'autre personne est hachuré. Sans impôt à payer pour le foyer, il n'y a pas de barre.
 */
function Proportion({ prenoms, parts }: { prenoms: Paire<string>; parts: Paire<number> }) {
  const somme = parts[0] + parts[1];
  if (somme <= 0) {
    return null;
  }
  const payeur = parts[0] < 0 ? 1 : parts[1] < 0 ? 0 : null;
  const premier = Math.round((parts[0] / somme) * 100);
  const segments =
    payeur === null
      ? parts.map((part, index) => ({ part, fond: COULEURS[index] }))
      : [
          { part: somme, fond: COULEURS[payeur] },
          { part: parts[payeur] - somme, fond: hachures(COULEURS[payeur]) },
        ];
  const titre =
    payeur === null
      ? `${prenoms[0]} paierait ${premier} % de l'impôt, et ${prenoms[1]} ${100 - premier} %.`
      : `${prenoms[payeur]} paierait ${formaterEuros(parts[payeur])}, dont ${formaterEuros(somme)} pour l'impôt du foyer et ${formaterEuros(parts[payeur] - somme)} pour ${prenoms[payeur === 0 ? 1 : 0]}.`;
  return (
    <span aria-hidden="true" title={titre} className="flex h-4 max-w-56 items-center gap-0.5 lg:max-w-sm">
      {segments.map(({ part, fond }, index) =>
        part > 0 ? (
          <span key={index} className="h-2 min-w-0.5 rounded-sm" style={{ background: fond, flexGrow: part, flexBasis: 0 }} />
        ) : null,
      )}
    </span>
  );
}

function hachures(couleur: string): string {
  return `repeating-linear-gradient(135deg, ${couleur} 0 2px, ${couleur}33 2px 5px)`;
}
