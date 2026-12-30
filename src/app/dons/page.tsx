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
        <p><strong>Dans l&apos;impôt que nous payons ensemble, quelle est la part de chacun ?</strong></p>
        <p>
          La question a l&apos;air simple. Pourtant, c&apos;est un véritable casse-tête.<br />
          <br />
          <strong>Nous voulions être justes</strong>{" "}
          l&apos;un envers l&apos;autre, mais l&apos;administration fiscale ne nous aide pas : elle calcule un seul impôt pour
          le foyer, sans préciser le prorata de l&apos;impôt généré par les revenus de chacun.
        </p>
        <p>
          Rapidement, j&apos;ai constaté que si l&apos;on choisissait la solution de facilité (moitié-moitié) pour diviser par deux notre impôt, cela serait profondément injuste envers elle, qui gagnait alors moins que moi.
        </p>
        <p>
          Un jour, j&apos;ai décidé de prendre le sujet au sérieux. J&apos;ai construit IR Couple pour nous, puis j&apos;ai décidé de le rendre public, pour tous les couples qui se posent la même question.
        </p>
        <p>
          Il est également gratuit, car je suis passionné d&apos;open source et que je considère que ce type d&apos;outil
          relève de <strong>l&apos;intérêt général</strong>.
        </p>
        <p>Il touche notamment à l&apos;égalité entre les genres, et à l&apos;émancipation financière des
          femmes. <br />
          En effet, dans 73 % des couples composés d&apos;une femme et d&apos;un homme, c&apos;est l&apos;homme qui gagne le
          plus (<Lien href={ECART_DE_REVENUS}>source : Insee, 2023</Lien>). Partager l&apos;impôt à parts égales peut
          alors faire payer à la femme plus que ce qu&apos;elle aurait payé en déclarant séparément.
        </p>
      </div>

      <section className="flex flex-col gap-5 pt-6">
        <h2 className={INTERTITRE}>Deux façons de soutenir mon travail</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <Carte>
            <Titre>Soutenir une association d&apos;intérêt général qui me tient à cœur</Titre>
            <Texte>Votre don à Propulseo soutient des actions d&apos;égalité des chances pour nos jeunes.</Texte>
            <Encadre titre="Don éligible à une réduction d'impôt">
              <p className="mt-2">
                Votre réduction d&apos;impôt peut atteindre 66 % du montant donné, selon votre situation (
                <Lien href={REDUCTION_POUR_DON}>conditions sur Service Public</Lien>).<br />
                <br />
                <i>Vous recevrez <strong>automatiquement un reçu fiscal</strong>, via HelloAsso.</i>
              </p>
            </Encadre>
            <div className="mt-auto flex pt-2">
              <Bouton href={DON_PROPULSEO}>Faire un don</Bouton>
            </div>
          </Carte>
          <Carte>
            <Titre>Me soutenir à titre personnel</Titre>
            <Texte>Votre don soutient le temps que je consacre à mes divers projets d&apos;intérêt public.</Texte>
            <Encadre titre="Don non éligible à une réduction d'impôt">
              <p className="mt-2">
                Il passe par GitHub Sponsors, qui nécessite de disposer d&apos;un compte GitHub.<br />
                <br />
                <i>Vous recevrez <strong>automatiquement un reçu fiscal</strong>, via GitHub.</i>
              </p>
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
              En 2010, c&apos;est grâce à une aide financière reçue in extremis que j&apos;ai pu réaliser mes études. Cet évènement a déclenché chez moi une prise de conscience sur l&apos;importance de l&apos;accès à l&apos;éducation.
              {" "}<Lien href={A_PROPOS}>En savoir plus</Lien>.
            </p>
            <p className="text-[17px] leading-8 text-stone-800">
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
