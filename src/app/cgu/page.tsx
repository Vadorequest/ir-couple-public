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
      chapeau="En utilisant ce site, vous acceptez les conditions ci-dessous. Si elles ne vous conviennent pas, ne l'utilisez pas."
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
          En cas de doute, ou si une somme importante est en jeu, demandez-lui son avis.
        </p>
      </Section>
      <Section titre="Votre responsabilité">
        <Liste>
          <li>Vous vérifiez les informations saisies ou lues dans vos documents, ainsi que les résultats.</li>
          <li>Votre couple décide de ce qu&apos;il fait de ces résultats, y compris d&apos;un versement entre vous.</li>
          <li>Vous choisissez à qui vous transmettez un lien, un fichier de partage ou un texte copié depuis le site.</li>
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
          Ces conditions peuvent changer. La version affichée sur cette page est celle qui s&apos;applique. Elles sont soumises au droit
          français.
        </p>
      </Section>
      <MiseAJour date="31 décembre 2026" />
    </Page>
  );
}
