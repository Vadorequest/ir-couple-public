export const NOM_DU_SITE = "IR Couple";
export const SITE = "https://ir-couple.vercel.app";
export const CODE_PUBLIC = "https://github.com/Vadorequest/ir-couple-public";

/** L'adresse du simulateur entre dans les liens de sauvegarde : la changer casserait des favoris. */
export const SIMULATEUR = "/simulateur";
export const DONS = "/dons";
export const ALTERNATIVES = "/alternatives";
export const A_PROPOS = "/a-propos";
export const MENTIONS_LEGALES = "/mentions-legales";
export const CGU = "/cgu";
export const CONFIDENTIALITE = "/confidentialite";
export const COOKIES = "/cookies";

export const MENU = [
  { adresse: SIMULATEUR, libelle: "Simulateur" },
  { adresse: ALTERNATIVES, libelle: "Alternatives" },
  { adresse: DONS, libelle: "Faire un don" },
  { adresse: A_PROPOS, libelle: "À propos" },
  { adresse: CONFIDENTIALITE, libelle: "Vie privée" },
] as const;

/** Les pages du pied de page. */
export const PAGES_LEGALES = [
  { adresse: MENTIONS_LEGALES, libelle: "Mentions légales" },
  { adresse: CONFIDENTIALITE, libelle: "Politique de confidentialité" },
  { adresse: COOKIES, libelle: "Politique des cookies" },
  { adresse: CGU, libelle: "Conditions générales d'utilisation" },
] as const;

/** Un fichier du code public, pour qu'un lecteur vérifie ce que le site affirme. */
export function fichierPublic(chemin: string): string {
  return `${CODE_PUBLIC}/blob/main/${chemin}`;
}

/** Seul moyen de contact du site : des discussions publiques. */
export const DISCUSSIONS = `${CODE_PUBLIC}/discussions`;

/** France, portrait social 2026, dossier 3 : l'homme gagne plus que la femme dans 73 % des couples cohabitants en 2023. */
export const ECART_DE_REVENUS = "https://www.insee.fr/fr/statistiques/9092587?sommaire=9092603";
/** Article 200 du CGI, relevé le 29 décembre 2026 : 66 %, dans la limite de 20 % du revenu imposable. */
export const REDUCTION_POUR_DON = "https://www.service-public.gouv.fr/particuliers/vosdroits/F426";
export const PROPULSEO = "https://propulseo.org/";
export const DON_PROPULSEO = "https://propulseo.org/don";
export const DON_GITHUB = "https://github.com/sponsors/Vadorequest?frequency=one-time&sponsor=Vadorequest";
export const QUI_SOMMES_NOUS = "https://propulseo.org/qui-sommes-nous";
export const LINKEDIN = "https://www.linkedin.com/in/ambroise-dhenain/";
export const GITHUB = "https://github.com/Vadorequest/";
