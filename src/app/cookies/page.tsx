import type { Metadata } from "next";
import { CONFIDENTIALITE, fichierPublic, SIMULATEUR } from "@/site/adresses";
import { Lien, Liste, MiseAJour, Page, Section } from "../pages";

export const metadata: Metadata = {
  title: "Politique des cookies",
  description: "Aucun cookie, un stockage limité à vos simulations, et comment l’effacer.",
};

export default function Cookies() {
  return (
    <Page
      titre="Politique des cookies"
      chapeau="Ce site n'utilise aucun cookie. Il garde seulement vos simulations dans votre navigateur, pour que vous puissiez les retrouver."
    >
      <Section titre="Un stockage qui ressemble aux cookies">
        <p>
          Un cookie est un petit fichier qu&apos;un site enregistre dans votre navigateur. À chaque visite, le navigateur le renvoie au
          site.
        </p>
        <p>
          Ce site utilise un autre moyen : le stockage du navigateur. Comme un cookie, il garde des informations sur votre appareil. Mais
          le navigateur ne les renvoie pas ailleurs : elles restent uniquement dans le navigateur.
        </p>
        <p>
          Ce stockage contient une copie des informations que vous avez renseignées, des montants lus dans vos documents et de petites images
          des lignes où ils ont été lus. La <Lien href={CONFIDENTIALITE}>politique de confidentialité</Lien> donne la liste complète, la
          durée de conservation selon votre navigateur et les façons de transmettre ces informations.
        </p>
        <p>
          Le code public montre <Lien href={fichierPublic("src/parcours/simulations.ts")}>comment les simulations sont enregistrées</Lien>.
        </p>
      </Section>

      <Section titre="Pourquoi il n'y a pas de bandeau d'acceptation des cookies">
        <p>
          La loi (article 82 de la loi Informatique et Libertés) s&apos;applique aux cookies et aux autres façons d&apos;enregistrer des
          informations sur votre appareil. Elle dispense de demander votre accord quand cet enregistrement est strictement nécessaire à un
          service que vous avez expressément demandé.
        </p>
        <p>C&apos;est le cas ici :</p>
        <Liste>
          <li>le stockage sert uniquement à garder les simulations que vous créez, et vos choix pour les comparer ;</li>
          <li>il ne sert ni à la publicité, ni à la mesure d&apos;audience, ni à vous suivre d&apos;un site à l&apos;autre.</li>
        </Liste>
        <p>
          La CNIL explique ces règles sur sa page{" "}
          <Lien href="https://www.cnil.fr/fr/cookies-et-autres-traceurs/que-dit-la-loi">« Cookies et traceurs : que dit la loi ? »</Lien>.
        </p>
      </Section>

      <Section titre="Comment effacer ces informations">
        <p>
          Le plus simple est de supprimer vos simulations depuis le <Lien href={SIMULATEUR}>simulateur</Lien>. Cliquez sur « Supprimer » à
          côté de chacune, ou sur « Supprimer toutes les simulations » en bas de la page. Les images sont effacées en même temps.
        </p>
        <p>
          Vous pouvez aussi effacer les données de ce site depuis les réglages de votre navigateur. Dans les deux cas, la suppression est
          définitive : seul un lien de partage conservé auparavant permet de restaurer une simulation.
        </p>
      </Section>
      <MiseAJour date="31 décembre 2026" />
    </Page>
  );
}
