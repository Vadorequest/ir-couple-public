import type { Metadata } from "next";
import { DISCUSSIONS, NOM_DU_SITE } from "@/site/adresses";
import { Lien, MiseAJour, Page, Section } from "../pages";

export const metadata: Metadata = {
  title: "Mentions légales",
  description: "Qui édite et qui héberge IR Couple, et comment poser une question.",
};

export default function MentionsLegales() {
  return (
    <Page titre="Mentions légales">
      <Section titre="Éditeur">
        <p>{NOM_DU_SITE} est édité à titre non professionnel par Ambroise Dhenain, qui en est aussi le directeur de la publication.</p>
      </Section>
      <Section titre="Hébergeur">
        <p>
          Vercel Inc.
          <br />
          440 N Barranca Avenue, n° 4133, Covina, CA 91723, États-Unis
          <br />
          <Lien href="https://vercel.com">vercel.com</Lien>
        </p>
      </Section>
      <Section titre="Contact">
        <p>
          Pour poser une question ou signaler une erreur, écrivez dans les <Lien href={DISCUSSIONS}>discussions du projet sur GitHub</Lien>.
          Il faut un compte GitHub.
        </p>
        <p>
          Ces discussions sont publiques : n&apos;y publiez jamais de document fiscal, de lien de sauvegarde, de lien de partage ni
          d&apos;information personnelle.
        </p>
      </Section>
      <MiseAJour date="31 décembre 2026" />
    </Page>
  );
}
