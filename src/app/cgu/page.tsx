import type { Metadata } from "next";
import { CODE_PUBLIC, NOM_DU_SITE } from "@/site/adresses";
import { Lien, Liste, MiseAJour, Page, Section } from "../pages";

export const metadata: Metadata = {
  title: "Conditions générales d’utilisation",
  description: "Ce que les résultats d’IR Couple valent, et ce qui reste de votre responsabilité.",
};

export default function ConditionsGenerales() {
  return (
    <Page
      titre="Conditions générales d'utilisation"
      chapeau="L'utilisation de ce site vaut acceptation des présentes conditions générales d'utilisation. Si vous ne les acceptez pas, vous devez vous abstenir de l'utiliser."
    >
      <Section titre="Ce que propose le site">
        <p>
          {NOM_DU_SITE} aide un couple marié ou pacsé à répartir entre conjoints l&apos;impôt sur le revenu du foyer. Il compare trois
          méthodes et indique, pour chacune, qui devrait verser combien à l&apos;autre. Le site est gratuit et n&apos;a aucun lien avec
          l&apos;administration fiscale.
        </p>
      </Section>
      <Section titre="Des résultats indicatifs">
        <p>
          Les résultats dépendent des informations que vous donnez, de la lecture de vos documents et des situations que l&apos;outil sait
          calculer. Ils peuvent contenir des erreurs. Ils ne modifient ni votre déclaration, ni l&apos;impôt que vous devez.
        </p>
        <p>
          Ils ne sont pas un conseil fiscal, juridique ou financier, et ne remplacent pas l&apos;accompagnement d&apos;un professionnel.
        </p>
      </Section>
      <Section titre="Votre responsabilité">
        <Liste>
          <li>Vous êtes seuls responsables de l&apos;usage que vous faites de ces résultats, y compris d&apos;un versement entre vous.</li>
          <li>Vous êtes seuls responsables du partage d&apos;une simulation par un lien de partage ou tout autre moyen mis à votre disposition par IR Couple.</li>
        </Liste>
      </Section>
      <Section titre="Responsabilité de l'éditeur">
        <p>
          Dans les limites prévues par la loi, l&apos;éditeur ne répond pas des décisions prises à partir des résultats, ni de leurs
          conséquences. Il ne garantit pas que le site soit toujours disponible, ni que vos simulations soient conservées par votre
          navigateur.
        </p>
      </Section>
      <Section titre="Code source">
        <p>
          Le <Lien href={CODE_PUBLIC}>code source est public</Lien>. Sa licence autorise l&apos;usage personnel et interdit l&apos;usage
          commercial.
        </p>
      </Section>
      <Section titre="Modification et droit applicable">
        <p>
          Ces conditions peuvent changer à tout moment. Elles sont soumises au droit
          français.
        </p>
      </Section>
      <MiseAJour date="31 décembre 2026" />
    </Page>
  );
}
