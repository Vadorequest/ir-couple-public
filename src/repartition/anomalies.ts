import { sociauxSousLeSeuil } from "./annees";
import { formaterEuros } from "./euros";
import { NON_CALCULE } from "./lireDocument";

/**
 * Ce que le contrôle relève. Une anomalie rend la simulation incomplète :
 * la répartition reste affichée, mais elle n'est jamais présentée comme juste.
 */
export type Anomalie = {
  id: string;
  nature: "non-gere" | "ecart" | "incoherence" | "non-controle";
  titre: string;
  texte: string;
  /** Étape du parcours où l'utilisateur peut vérifier ou corriger. */
  etape?: "revenus" | "foyer" | "pas";
  /** Libellés des valeurs lues réellement citées dans le texte. */
  lecturesCitees?: string[];
  /** Sommes nommées citées dans le texte, quand le montant n'est pas lui-même une valeur lue. */
  sommes?: {
    montant: number;
    termes: {
      id: string;
      libelle: string;
      montant: number;
      lectureLibelle?: string;
      termes?: { id: string; libelle: string; montant: number; lectureLibelle?: string }[];
    }[];
  }[];
};

type Paire<T> = [T, T];

export type EntreeControle = {
  prenoms: Paire<string>;
  /** Toutes les valeurs lues sur les documents, telles quelles. */
  lues: { libelle: string; valeur: number; bloc?: string; origine?: "avis" | "declaration" }[];
  salaires: Paire<number>;
  bnc: Paire<number>;
  per: Paire<number>;
  /** Impôt du foyer indiqué par l'avis ou saisi ; null s'il n'est pas connu. */
  impotDuFoyer: number | null;
  /** Impôt du foyer recalculé par le barème à partir des montants retenus. */
  impotRecalcule: number;
  pas: number;
  acomptes: number;
  sociaux?: number;
  acomptesSociaux?: number;
  avance: number;
  /** Revenus de capitaux mobiliers attribués aux déclarants. */
  capitauxMobiliersAttribues?: number;
  /** Vrai si le couple a dit à qui revient le prélèvement de la banque. */
  creditAttribue?: boolean;
  /** Impôt du foyer retenu par le calcul : 0 si l'avis imprime un impôt sous le seuil de recouvrement. */
  impotRetenu?: number;
};

const TOLERANCE_TOTAL = 1;

export function controler(entree: EntreeControle): Anomalie[] {
  const lu = (libelle: string) => entree.lues.find((ligne) => ligne.libelle === libelle)?.valeur;
  const anomalies: Anomalie[] = [];
  const [prenom1, prenom2] = entree.prenoms;
  const prenom = (index: 0 | 1) => (index === 0 ? prenom1 : prenom2);

  // Revenus exonérés, réduction outre-mer et CSG déductible sont calculés et attribués dans le
  // parcours. Seul l'impôt au taux forfaitaire sans revenus attribués reste à signaler.
  const csg = lu("CSG déductible") ?? 0;
  const proportionnel = lu("Impôt proportionnel") ?? 0;
  const creditForfaitaire = lu("Crédit prélèvement forfaitaire") ?? 0;
  if (Math.max(proportionnel, creditForfaitaire) >= 20 && (entree.capitauxMobiliersAttribues ?? 0) === 0 && !entree.creditAttribue) {
    anomalies.push({
      id: "taux-forfaitaire",
      nature: "non-gere",
      titre: "L'impôt sur les revenus de capitaux mobiliers n'est pas attribué",
      texte: `L'avis indique ${formaterEuros(proportionnel)} d'impôt au taux forfaitaire et ${formaterEuros(creditForfaitaire)} déjà prélevés par la banque, mais aucun revenu de capitaux mobiliers n'a été attribué. L'outil partage donc ces montants par moitié, ce qui est probablement faux : indiquez à qui appartiennent ces revenus.`,
      lecturesCitees: ["Impôt proportionnel", "Crédit prélèvement forfaitaire"],
    });
  }

  for (const ligne of entree.lues.filter((valeur) => valeur.libelle.startsWith(NON_CALCULE))) {
    const nom = ligne.libelle.slice(NON_CALCULE.length);
    anomalies.push({
      id: `non-calcule-${nom}`,
      nature: "non-gere",
      titre: `L'outil ne calcule pas la ligne « ${nom} »`,
      texte: `${ligne.origine === "declaration" ? "Votre déclaration des revenus" : "Votre avis"} indique ${formaterEuros(ligne.valeur)} à la ligne « ${ligne.bloc ?? nom} ». L'outil ne sait pas encore à qui rattacher ce montant ni en tenir compte dans l'impôt hors couple de chacun.`,
      lecturesCitees: [ligne.libelle],
    });
  }
  const totalReductions = lu("Total des réductions");
  if (totalReductions !== undefined) {
    const connues =
      (lu("Réduction dons") ?? 0) + (lu("Réduction dons aux personnes en difficulté") ?? 0) + (lu("Réduction outre-mer") ?? 0);
    const reste = Math.abs(totalReductions) - connues;
    if (reste > TOLERANCE_TOTAL) {
      anomalies.push({
        id: "reductions-inconnues",
        nature: "non-gere",
        titre: "Une réduction d'impôt n'est pas prise en compte",
        texte: `L'avis indique ${formaterEuros(Math.abs(totalReductions))} de réductions d'impôt au total. L'outil en a reconnu ${formaterEuros(connues)}. Les ${formaterEuros(reste)} restants ne sont rattachés à personne dans l'impôt hors couple.`,
        lecturesCitees: ["Total des réductions"],
      });
    }
  }

  // Sous 61 €, l'administration ne réclame pas ces prélèvements : un solde nul est alors normal.
  const soldeSociaux = lu("Solde des prélèvements sociaux");
  const sociaux = entree.sociaux ?? 0;
  const acomptesSociaux = entree.acomptesSociaux ?? 0;
  if (
    soldeSociaux !== undefined &&
    !sociauxSousLeSeuil(sociaux, acomptesSociaux, soldeSociaux) &&
    Math.abs(sociaux - acomptesSociaux - soldeSociaux) > TOLERANCE_TOTAL
  ) {
    anomalies.push({
      id: "solde-sociaux",
      nature: "incoherence",
      titre: "Le solde des prélèvements sociaux ne tombe pas juste",
      texte: `Les prélèvements sociaux sont de ${formaterEuros(sociaux)} et les acomptes déjà payés de ${formaterEuros(acomptesSociaux)}. L'avis indique un solde de ${formaterEuros(soldeSociaux)}. Un acompte de prélèvements sociaux manque peut-être : vérifiez les cases 8HX et 8IX de votre déclaration des revenus.`,
      lecturesCitees: ["Solde des prélèvements sociaux"],
    });
  }

  // Contrôles A − B = C sur les montants lus : une erreur de lecture ne tombe pas juste.
  for (const index of [0, 1] as const) {
    const n = index + 1;
    const total = lu(`Total des salaires et assimilés, conjoint ${n}`);
    const net = lu(`Salaires, pensions, rentes nets, conjoint ${n}`);
    if (total !== undefined && net !== undefined) {
      const deduction =
        (lu(`Déduction des salaires, conjoint ${n}`) ?? 0) + (lu(`Déduction minimale, conjoint ${n}`) ?? 0);
      if (Math.abs(total - deduction - net) > TOLERANCE_TOTAL) {
        const termes = [
          lu(`Déduction des salaires, conjoint ${n}`),
          lu(`Déduction minimale, conjoint ${n}`),
        ];
        const deductions = [
          {
            id: `deduction-salaires-${index}`,
            libelle: "Déduction des salaires",
            montant: termes[0] ?? 0,
            lectureLibelle: `Déduction des salaires, conjoint ${n}`,
          },
          {
            id: `deduction-minimale-${index}`,
            libelle: "Déduction minimale",
            montant: termes[1] ?? 0,
            lectureLibelle: `Déduction minimale, conjoint ${n}`,
          },
        ].filter((terme) => terme.montant !== 0);
        anomalies.push({
          id: `salaires-${index}`,
          nature: "incoherence",
          titre: "Un total des salaires ne tombe pas juste",
          texte: `Pour ${prenom(index)}, l'avis indique ${formaterEuros(total)} de salaires et ${formaterEuros(deduction)} de déduction, soit ${formaterEuros(total - deduction)} nets. Le montant net lu est de ${formaterEuros(net)}. Vérifiez-le à l'étape Revenus.`,
          etape: "revenus",
          lecturesCitees: [
            `Total des salaires et assimilés, conjoint ${n}`,
            `Salaires, pensions, rentes nets, conjoint ${n}`,
            ...(deductions.length === 1 && deductions[0].lectureLibelle ? [deductions[0].lectureLibelle] : []),
          ],
          sommes: [
            ...(deductions.length >= 2 ? [{ montant: deduction, termes: deductions }] : []),
            {
              montant: total - deduction,
              termes: [
                {
                  id: `total-salaires-${index}`,
                  libelle: "Total des salaires et assimilés",
                  montant: total,
                  lectureLibelle: `Total des salaires et assimilés, conjoint ${n}`,
                },
                ...(deduction !== 0
                  ? [
                      {
                        id: `retrait-deduction-${index}`,
                        libelle: "Déduction",
                        montant: -deduction,
                        lectureLibelle: deductions.length === 1 ? deductions[0].lectureLibelle : undefined,
                        termes: deductions.length >= 2 ? deductions : undefined,
                      },
                    ]
                  : []),
              ],
            },
          ].filter((somme) => somme.termes.length >= 2),
        });
      }
    }
    const declares = lu(`BNC déclarés, conjoint ${n}`);
    const nets = lu(`BNC nets, conjoint ${n}`);
    const abattement = lu(`Abattement BNC, conjoint ${n}`);
    if (declares !== undefined && nets !== undefined && abattement !== undefined) {
      if (Math.abs(declares - abattement - nets) > TOLERANCE_TOTAL) {
        anomalies.push({
          id: `bnc-${index}`,
          nature: "incoherence",
          titre: "Un total des bénéfices non commerciaux ne tombe pas juste",
          texte: `Pour ${prenom(index)}, l'avis indique ${formaterEuros(declares)} de recettes et ${formaterEuros(abattement)} d'abattement, soit ${formaterEuros(declares - abattement)} nets. Le montant net lu est de ${formaterEuros(nets)}. Vérifiez-le à l'étape Revenus.`,
          etape: "revenus",
          lecturesCitees: [`BNC déclarés, conjoint ${n}`, `Abattement BNC, conjoint ${n}`, `BNC nets, conjoint ${n}`],
          sommes: [
            {
              montant: declares - abattement,
              termes: [
                {
                  id: `bnc-declares-${index}`,
                  libelle: "Recettes des bénéfices non commerciaux",
                  montant: declares,
                  lectureLibelle: `BNC déclarés, conjoint ${n}`,
                },
                {
                  id: `bnc-abattement-${index}`,
                  libelle: "Abattement du régime micro",
                  montant: -abattement,
                  lectureLibelle: `Abattement BNC, conjoint ${n}`,
                },
              ],
            },
          ],
        });
      }
    }
  }

  const revenusRetenus =
    entree.salaires[0] + entree.salaires[1] + entree.bnc[0] + entree.bnc[1];
  const brutGlobal = lu("Revenu brut global");
  if (brutGlobal !== undefined && Math.abs(brutGlobal - revenusRetenus) > TOLERANCE_TOTAL) {
    anomalies.push({
      id: "revenu-brut-global",
      nature: "incoherence",
      titre: "Les revenus retenus ne correspondent pas à l'avis",
      texte: `Les salaires et bénéfices retenus pour les deux déclarants font ${formaterEuros(revenusRetenus)}. L'avis indique un revenu brut global de ${formaterEuros(brutGlobal)}. Un revenu manque ou a été modifié : vérifiez l'étape Revenus.`,
      etape: "revenus",
      lecturesCitees: ["Revenu brut global"],
      sommes: [
        {
          montant: revenusRetenus,
          termes: [
            {
              id: "salaire-1",
              libelle: `Salaires et pensions nets, ${prenom1}`,
              montant: entree.salaires[0],
              lectureLibelle: "Salaires, pensions, rentes nets, conjoint 1",
            },
            {
              id: "salaire-2",
              libelle: `Salaires et pensions nets, ${prenom2}`,
              montant: entree.salaires[1],
              lectureLibelle: "Salaires, pensions, rentes nets, conjoint 2",
            },
            {
              id: "bnc-1",
              libelle: `Bénéfices non commerciaux nets, ${prenom1}`,
              montant: entree.bnc[0],
              lectureLibelle: "BNC nets, conjoint 1",
            },
            {
              id: "bnc-2",
              libelle: `Bénéfices non commerciaux nets, ${prenom2}`,
              montant: entree.bnc[1],
              lectureLibelle: "BNC nets, conjoint 2",
            },
          ].filter((terme) => terme.montant !== 0),
        },
      ].filter((somme) => somme.termes.length >= 2),
    });
  }
  const imposable = lu("Revenu imposable");
  if (brutGlobal !== undefined && imposable !== undefined) {
    const attendu = brutGlobal - csg - entree.per[0] - entree.per[1];
    if (Math.abs(attendu - imposable) > TOLERANCE_TOTAL) {
      anomalies.push({
        id: "revenu-imposable",
        nature: "incoherence",
        titre: "Le revenu imposable ne tombe pas juste",
        texte: `Revenu brut global de ${formaterEuros(brutGlobal)}, moins ${formaterEuros(csg)} de CSG déductible, moins ${formaterEuros(entree.per[0] + entree.per[1])} d'épargne retraite : cela fait ${formaterEuros(attendu)}. L'avis indique un revenu imposable de ${formaterEuros(imposable)}. Vérifiez l'épargne retraite retenue.`,
        lecturesCitees: [
          "Revenu brut global",
          "CSG déductible",
          "Revenu imposable",
          ...(entree.per[0] !== 0 && entree.per[1] === 0 ? ["Épargne retraite, conjoint 1"] : []),
          ...(entree.per[1] !== 0 && entree.per[0] === 0 ? ["Épargne retraite, conjoint 2"] : []),
        ],
        sommes: [
          ...(entree.per[0] !== 0 && entree.per[1] !== 0
            ? [
                {
                  montant: entree.per[0] + entree.per[1],
                  termes: [
                    {
                      id: "per-1",
                      libelle: `Épargne retraite retenue, ${prenom1}`,
                      montant: entree.per[0],
                      lectureLibelle: "Épargne retraite, conjoint 1",
                    },
                    {
                      id: "per-2",
                      libelle: `Épargne retraite retenue, ${prenom2}`,
                      montant: entree.per[1],
                      lectureLibelle: "Épargne retraite, conjoint 2",
                    },
                  ],
                },
              ]
            : []),
          {
            montant: attendu,
            termes: [
              {
                id: "brut-global",
                libelle: "Revenu brut global",
                montant: brutGlobal,
                lectureLibelle: "Revenu brut global",
              },
              ...(csg !== 0
                ? [{ id: "csg", libelle: "CSG déductible", montant: -csg, lectureLibelle: "CSG déductible" }]
                : []),
              ...(entree.per[0] + entree.per[1] !== 0
                ? [
                {
                  id: "epargne",
                  libelle: "Épargne retraite retenue",
                  montant: -(entree.per[0] + entree.per[1]),
                  termes:
                    entree.per[0] !== 0 && entree.per[1] !== 0
                      ? [
                          {
                            id: "epargne-1",
                            libelle: `Épargne retraite retenue, ${prenom1}`,
                            montant: entree.per[0],
                            lectureLibelle: "Épargne retraite, conjoint 1",
                          },
                          {
                            id: "epargne-2",
                            libelle: `Épargne retraite retenue, ${prenom2}`,
                            montant: entree.per[1],
                            lectureLibelle: "Épargne retraite, conjoint 2",
                          },
                        ]
                      : undefined,
                  lectureLibelle:
                    entree.per[0] !== 0 && entree.per[1] === 0
                      ? "Épargne retraite, conjoint 1"
                      : entree.per[1] !== 0 && entree.per[0] === 0
                        ? "Épargne retraite, conjoint 2"
                        : undefined,
                },
                  ]
                : []),
            ],
          },
        ].filter((somme) => somme.termes.length >= 2),
      });
    }
  }

  const soldeLu = lu("Solde");
  if (soldeLu !== undefined && entree.impotDuFoyer !== null) {
    const attendu = entree.impotDuFoyer - entree.pas - entree.acomptes + entree.avance;
    const nonReclame = entree.impotDuFoyer - (entree.impotRetenu ?? entree.impotDuFoyer);
    if ([attendu, attendu - nonReclame].every((solde) => Math.abs(solde - soldeLu) > TOLERANCE_TOTAL)) {
      anomalies.push({
        id: "solde",
        nature: "incoherence",
        titre: "Le solde ne tombe pas juste",
        texte: `Impôt du foyer de ${formaterEuros(entree.impotDuFoyer)}, moins ${formaterEuros(entree.pas)} de prélèvement à la source, moins ${formaterEuros(entree.acomptes)} d'acomptes, plus ${formaterEuros(entree.avance)} d'avance sur réductions et crédits d'impôt : cela fait ${formaterEuros(attendu)}. L'avis indique un solde de ${formaterEuros(soldeLu)}. Vérifiez ces montants.`,
        etape: "pas",
        lecturesCitees: ["Solde"],
        sommes: [
          {
            montant: attendu,
            termes: [
              { id: "impot-foyer", libelle: "Impôt du foyer", montant: entree.impotDuFoyer, lectureLibelle: "Impôt du foyer" },
              ...(entree.pas !== 0
                ? [{ id: "pas", libelle: "Prélèvement à la source", montant: -entree.pas, lectureLibelle: "Retenue à la source" }]
                : []),
              ...(entree.acomptes !== 0
                ? [{ id: "acomptes", libelle: "Acomptes", montant: -entree.acomptes, lectureLibelle: "Acomptes d'impôt sur le revenu" }]
                : []),
              ...(entree.avance !== 0
                ? [{ id: "avance", libelle: "Avance sur réductions et crédits d'impôt", montant: entree.avance, lectureLibelle: "Avance sur réductions et crédits" }]
                : []),
            ],
          },
        ].filter((somme) => somme.termes.length >= 2),
      });
    }
  }

  if (entree.impotDuFoyer === null) {
    anomalies.push({
      id: "controle-absent",
      nature: "non-controle",
      titre: "Le calcul n'a pas pu être comparé à votre avis",
      texte:
        "Vous n'avez pas indiqué l'impôt sur le revenu net du foyer. L'outil l'a calculé avec le barème, sans pouvoir vérifier qu'il retrouve le montant de l'administration. Reportez ce montant à l'étape Foyer pour contrôler le calcul.",
      etape: "foyer",
    });
  } else {
    const ecart = entree.impotDuFoyer - entree.impotRecalcule;
    const seuil = Math.max(20, Math.abs(entree.impotDuFoyer) * 0.01);
    if (Math.abs(ecart) > seuil) {
      const explique = anomalies.some((anomalie) => anomalie.nature === "non-gere");
      anomalies.push({
        id: "ecart-impot",
        nature: "ecart",
        titre: "L'impôt recalculé ne correspond pas à celui de l'avis",
        texte: `À partir des revenus retenus, le barème donne ${formaterEuros(entree.impotRecalcule)} d'impôt pour le foyer. L'avis indique ${formaterEuros(entree.impotDuFoyer)}, soit un écart de ${formaterEuros(Math.abs(ecart))}. ${
          explique
            ? "Les lignes signalées ci-dessus expliquent probablement cet écart."
            : "Une partie de votre situation n'est pas prise en compte, ou un montant a été mal lu ou mal saisi."
        } Tant que cet écart n'est pas expliqué, la répartition peut être fausse.`,
      });
    }
  }

  return anomalies;
}
