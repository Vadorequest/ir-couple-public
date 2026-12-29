import type { Metadata } from "next";
import Image from "next/image";
import ambroise from "@/images/ambroise.jpg";
import { DONS, GITHUB, LINKEDIN, PROPULSEO, QUI_SOMMES_NOUS } from "@/site/adresses";
import { Lien, Page } from "../pages";
import { Carte, Titre } from "../ui";

export const metadata: Metadata = {
  title: "À propos",
  description: "Qui a créé cet outil, et où le retrouver.",
};

const LIENS = [
  { adresse: LINKEDIN, nom: "LinkedIn", texte: "Mon parcours professionnel." },
  { adresse: GITHUB, nom: "GitHub", texte: "Mes projets, dont plusieurs sont open source." },
  { adresse: QUI_SOMMES_NOUS, nom: "L'équipe de Propulseo", texte: "L'association, et les personnes qui la font vivre avec moi." },
];

export default function APropos() {
  return (
    <Page titre="Bonjour, je m'appelle Ambroise Dhenain">
      <div className="flex flex-col gap-5 text-[17px] leading-8 text-stone-800">
        <p>
          Je suis développeur, et passionné par ce métier depuis mon plus jeune âge. Je suis profondément convaincu que la technologie doit
          d&apos;abord être mise au service de l&apos;utilité sociale : c&apos;est ce qu&apos;on appelle communément la « tech for good ».
        </p>
        <p>
          Plusieurs autres sujets me tiennent à cœur comme l&apos;open source, l&apos;éducation, l&apos;entrepreneuriat et le
          mentorat. C&apos;est ce qui m&apos;a conduit à cofonder l&apos;association{" "}
          <Lien href={PROPULSEO}>Propulseo</Lien>, une association d&apos;intérêt général qui aide des jeunes à déployer leur plein potentiel.
        </p>
        <p>
          J&apos;ai créé IR Couple parce que ma femme et moi en avions besoin.{" "}
          <Lien href={DONS}>Je raconte cette histoire ici</Lien>.
        </p>
      </div>
      <div className="grid items-center gap-8 md:grid-cols-[2fr_3fr]">
        <Image
          src={ambroise}
          alt="Ambroise Dhenain, souriant, devant un mur orange."
          sizes="(min-width: 768px) 280px, 100vw"
          placeholder="blur"
          className="aspect-square w-full rounded-3xl object-cover shadow-sm"
        />
        <div className="flex flex-col gap-5">
          <h2 className="text-xl font-semibold tracking-tight text-stone-900">Une aide arrivée au bon moment</h2>
          <p className="text-[17px] leading-8 text-stone-800">
            En 2010, j&apos;ai failli ne pas pouvoir faire mes études d&apos;informatique. Une aide financière est arrivée
            in extremis.
          </p>
          <figure className="flex flex-col gap-3 border-l-4 border-accent pl-5">
            <blockquote className="text-lg leading-8 text-stone-900 italic">
              « Ne pas pouvoir suivre sa passion par simple manque de moyens, alors même qu&apos;on sait précisément ce
              qu&apos;on veut faire et qu&apos;on est convaincu d&apos;être fait pour ça, je trouve que c&apos;est un immense
              gâchis, tant sur le plan individuel que collectif. Je ne sais pas où j&apos;en serais aujourd&apos;hui si je
              n&apos;avais pas reçu cette aide à un moment aussi décisif de mon parcours, alors que je traversais la
              période de plus grande précarité financière de ma vie. »
            </blockquote>
            <figcaption className="text-sm text-stone-600">
              Ambroise Dhenain, cofondateur de <Lien href={QUI_SOMMES_NOUS}>Propulseo</Lien>
            </figcaption>
          </figure>
        </div>
      </div>

      <Carte>
        <Titre>Me retrouver</Titre>
        <ul className="flex flex-col gap-4">
          {LIENS.map(({ adresse, nom, texte }) => (
            <li key={adresse} className="text-[15px] leading-7 text-stone-700">
              <span className="font-medium">
                <Lien href={adresse}>{nom}</Lien>
              </span>
              <br />
              {texte}
            </li>
          ))}
        </ul>
      </Carte>
    </Page>
  );
}
