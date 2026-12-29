import type { Metadata } from "next";
import Image from "next/image";
import fondateurs from "@/images/fondateurs.jpg";
import { A_PROPOS, DON_GITHUB, DON_PROPULSEO, ECART_DE_REVENUS, PROPULSEO, REDUCTION_POUR_DON } from "@/site/adresses";
import { Bouton, Lien, Page } from "../pages";
import { Carte, Encadre, Texte, Titre } from "../ui";

export const metadata: Metadata = {
  title: "Faire un don",
  description: "L’histoire d’IR Couple, un outil gratuit, et deux façons de le soutenir.",
};

const RECIT = "flex max-w-3xl flex-col gap-5 text-[17px] leading-8 text-stone-800";
const INTERTITRE = "text-2xl font-semibold tracking-tight text-balance text-stone-900";
const SOUS_TITRE = "text-xl font-semibold tracking-tight text-balance text-stone-900";

export default function PageDons() {
  return (
    <Page large titre="Tout est parti d'une question entre ma femme et moi">
      <div className={RECIT}>
        <p>Dans l&apos;impôt que nous payons ensemble, quelle est la part de chacun ?</p>
        <p>
          La question a l&apos;air simple. Pourtant, nous nous sommes pris la tête dessus. Nous voulions être justes
          l&apos;un envers l&apos;autre, mais l&apos;administration ne nous y aidait pas : elle calcule un seul impôt pour
          le foyer, sans dire qui en génère combien.
        </p>
        <p>
          J&apos;ai donc fabriqué mes propres outils. Mais ils sont toujours restés approximatifs, parce que la fiscalité
          française est complexe et qu&apos;elle change souvent.
        </p>
        <p>
          Un jour, j&apos;ai décidé de prendre le sujet au sérieux. J&apos;ai construit IR Couple pour nous, puis je
          l&apos;ai mis à la disposition de tous les couples qui se posent la même question.
        </p>
        <p>
          Il est gratuit, parce que je suis passionné d&apos;open source et que je crois ce type d&apos;outil
          d&apos;intérêt général. Il touche à l&apos;égalité entre les femmes et les hommes, et à l&apos;émancipation des
          femmes : dans 73 % des couples composés d&apos;une femme et d&apos;un homme, c&apos;est l&apos;homme qui gagne le
          plus (<Lien href={ECART_DE_REVENUS}>source : Insee, 2023</Lien>). Partager l&apos;impôt à parts égales peut
          alors faire payer à la femme plus que sa part.
        </p>
      </div>

      <section className="flex flex-col gap-5 pt-6">
        <h2 className={INTERTITRE}>Deux façons de soutenir mon travail</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <Carte>
            <Titre>Soutenir une association d&apos;intérêt général qui me tient à cœur</Titre>
            <Texte>Votre don à Propulseo finance le mentorat d&apos;un jeune.</Texte>
            <Encadre titre="Don éligible à une réduction d'impôt">
              <p>
                Elle peut atteindre 66 % du montant donné, selon votre situation (
                <Lien href={REDUCTION_POUR_DON}>conditions sur Service Public</Lien>). Vous recevrez
                automatiquement un reçu fiscal, via HelloAsso.
              </p>
            </Encadre>
            <div className="mt-auto flex pt-2">
              <Bouton href={DON_PROPULSEO}>Faire un don</Bouton>
            </div>
          </Carte>
          <Carte>
            <Titre>Me soutenir à titre personnel</Titre>
            <Texte>Votre don soutient le temps que je consacre à IR Couple.</Texte>
            <Encadre titre="Don non éligible à une réduction d'impôt">
              <p>Il passe par GitHub Sponsors, qui demande un compte GitHub.</p>
            </Encadre>
            <div className="mt-auto flex pt-2">
              <Bouton href={DON_GITHUB}>Me soutenir sur GitHub</Bouton>
            </div>
          </Carte>
        </div>
      </section>

      <section className="flex flex-col gap-6 pt-8">
        <h2 className={INTERTITRE}>En savoir plus sur Propulseo</h2>
        <div className="grid items-center gap-8 md:grid-cols-[3fr_2fr] md:gap-12">
          <div className="flex flex-col gap-5">
            <h3 className={SOUS_TITRE}>Rendre à d&apos;autres ce que j&apos;ai reçu</h3>
            <p className="text-[17px] leading-8 text-stone-800">
              En 2010, une aide financière reçue in extremis m&apos;a permis de faire mes études.{" "}
              <Lien href={A_PROPOS}>J&apos;en parle brièvement ici</Lien>.{" "}
              {" "}
              Avec Jérémy et Maureen, nous avons cofondé l&apos;association <Lien href={PROPULSEO}>Propulseo</Lien> en 2021. Nous accompagnons
              des jeunes talentueux qui ont besoin d&apos;un petit coup de pouce : chacun rencontre un·e mentor, qui lui ouvre les portes du
              monde de l&apos;entreprise.
            </p>
          </div>
          <figure className="flex flex-col gap-2">
            <Image
              src={fondateurs}
              alt="Ambroise, Jérémy et Maureen, assis côte à côte devant un mur orange."
              sizes="(min-width: 768px) 440px, 100vw"
              placeholder="blur"
              className="aspect-[4/3] w-full rounded-3xl object-cover shadow-sm"
            />
            <figcaption className="text-sm text-stone-600">
              Ambroise, Jérémy et Maureen, les trois fondateurs de Propulseo.
            </figcaption>
          </figure>
        </div>
      </section>
    </Page>
  );
}
