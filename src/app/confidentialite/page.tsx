import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DISCUSSIONS, fichierPublic, NOM_DU_SITE, SIMULATEUR } from "@/site/adresses";
import { Lien, Liste, MiseAJour, Page, Section } from "../pages";
import { Encadre } from "../ui";

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description: "Où restent vos informations, ce qui peut être transmis, et comment tout effacer.",
};

export default function Confidentialite() {
  return (
    <Page
      titre="Politique de confidentialité"
      chapeau="Vos documents et vos réponses restent dans votre navigateur. L'éditeur du site ne les reçoit pas et ne peut pas les voir."
    >
      <Encadre titre="L'essentiel">
        <ul className="flex list-disc flex-col gap-1 pl-5">
          <li>Il n&apos;y a ni compte à créer, ni base de données, ni publicité, ni mesure d&apos;audience.</li>
          <li>Vos documents sont lus sur votre appareil. Ils ne sont pas envoyés.</li>
          <li>Vos informations ne sont transmises à quelqu&apos;un que si vous le décidez.</li>
          <li>Vous pouvez tout effacer vous-même, à tout moment.</li>
        </ul>
      </Encadre>

      <Section titre="Comment vos documents sont lus">
        <p>
          Quand vous choisissez votre avis d&apos;imposition ou votre déclaration des revenus, le fichier PDF est ouvert par votre navigateur, comme si vous le
          consultiez sur votre appareil. Un lecteur de PDF intégré à la page y repère les montants utiles.
        </p>
        <p>
          Le site interdit aussi à ses pages d&apos;échanger des données en arrière-plan avec un autre site. Votre navigateur fait
          respecter cette règle.
        </p>
        <Preuves>
          <Preuve fichier="src/repartition/lireDocument.ts">la lecture des documents</Preuve>
          <Preuve fichier="next.config.ts">la règle imposée au navigateur</Preuve>
        </Preuves>
      </Section>

      <Section titre="Ce qui est gardé dans votre navigateur">
        <p>
          {NOM_DU_SITE} garde vos simulations pour que vous puissiez les reprendre plus tard et comparer plusieurs années. Comme elles
          n&apos;existent nulle part ailleurs, votre navigateur doit s&apos;en souvenir. Il garde :
        </p>
        <Liste>
          <li>vos prénoms, et vos noms complets s&apos;ils ont été lus sur un document ;</li>
          <li>le nom de chaque simulation, sa date de modification et vos choix pour comparer les années ;</li>
          <li>vos réponses, et vos années de naissance si vous les avez indiquées ;</li>
          <li>les montants lus dans vos documents, avec leur page et leur ligne, et parfois le nom de l&apos;organisme qui a versé un revenu ;</li>
          <li>le nom des fichiers que vous avez choisis ;</li>
          <li>de petites images des lignes où ces montants ont été lus, pour vous montrer d&apos;où vient chaque chiffre.</li>
        </Liste>
        <p>
          Le fichier PDF lui-même n&apos;est pas gardé. Votre adresse postale et votre numéro fiscal ne font pas partie des informations que
          l&apos;outil relève.
        </p>
        <p>Toute personne qui utilise le même navigateur, sur le même appareil, peut ouvrir vos simulations.</p>
        <Preuves>
          <Preuve fichier="src/parcours/simulations.ts">l&apos;enregistrement des simulations</Preuve>
          <Preuve fichier="src/parcours/imagesZones.ts">l&apos;enregistrement des images</Preuve>
        </Preuves>
      </Section>

      <Section titre="Ce que vous pouvez transmettre">
        <p>
          Vous pouvez transmettre vos informations de trois façons. Chacune demande une action manuelle de votre part. Vous êtes responsable
          de l&apos;usage que vous en faites et du choix de la personne ou du service qui les reçoit.
        </p>
        <SousTitre>Transmission du lien de partage d&apos;une ou plusieurs simulations</SousTitre>
        <p>
          Le lien de sauvegarde contient une seule simulation. 
          Le lien de partage contient toutes les simulations de votre
          couple. Ils servent à retrouver vos simulations sur un
          autre appareil ou navigateur, ou à les partager à votre conjoint, par exemple.
        </p>
        <Liste>
          <li>
            Ils contiennent vos prénoms, vos réponses, les montants, le résultat, le nom des simulations, vos années de naissance si vous les avez
            indiquées, et le nom des organismes qui vous ont versé des revenus de capitaux mobiliers.
          </li>
          <li>Ils ne contiennent ni votre nom de famille, ni vos documents entiers, ni le nom de vos fichiers. Mais un texte que vous avez
            écrit vous-même, comme le nom d&apos;une simulation, y figure tel quel.</li>
          <li>
            Le fichier de partage contient aussi les petites images des lignes où vos montants ont été lus, pour que la personne qui
            l&apos;ouvre voie d&apos;où vient chaque chiffre. Les liens ne contiennent pas ces images.
          </li>
          <li>Ils ne sont pas protégés par un mot de passe : toute personne qui les a peut les lire.</li>
          <li>
            Les informations du lien sont placées après le « # ». Votre navigateur n&apos;envoie pas cette partie au
            site. En revanche, le service que vous utilisez pour envoyer le lien, par exemple une messagerie ou un
            e-mail, peut lire ces informations. Le lien peut aussi rester dans votre historique et dans vos favoris.
            Si votre navigateur les synchronise, il peut alors apparaître sur vos autres appareils.
          </li>
          <li>Un lien ou un fichier déjà envoyé ne peut pas être annulé, car les données sont encodées dans le lien lui-même, même si vous supprimez ensuite la simulation d&apos;origine dans votre navigateur.</li>
        </Liste>
        <SousTitre>Le simulateur officiel des impôts</SousTitre>
        <p>
          Une étape facultative permet de comparer le résultat avec le simulateur officiel. Si vous donnez votre accord et cliquez sur le
          bouton initiant le transfert de données, alors, les montants nécessaires au calcul, votre situation familiale, vos enfants à charge et, si vous les avez indiquées,
          votre année de naissance et votre invalidité sont transmis au site de la Direction générale des Finances publiques. Vos prénoms, votre nom et vos documents ne le sont pas.
          Les informations transmises font partie de l&apos;adresse ouverte : elles sont donc également consultables dans l&apos;historique de votre navigateur.
        </p>
        <SousTitre>Prompt de vérification via une IA</SousTitre>
        <p>
          Vous pouvez copier un texte de vérification (« prompt ») pour faire relire le calcul par l&apos;assistant d&apos;intelligence artificielle de
          votre choix. Il contient vos prénoms, vos montants, vos réponses utiles au calcul, comme vos parts et vos enfants à
          charge et, si vous les avez indiquées, votre année de naissance et votre invalidité.
        </p>
        <p>
          Il contient aussi les adresses qui ouvrent votre calcul dans le simulateur officiel. Il demande à l&apos;assistant
          d&apos;obtenir votre accord avant d&apos;en ouvrir une, car les informations décrites plus haut sont alors transmises au site des
          impôts.
        </p>
        <p>
          Vous êtes responsable de l&apos;usage que vous faites de cette fonctionnalité.
        </p>
        <Preuves>
          <Preuve fichier="src/parcours/lien.ts">le contenu des liens</Preuve>
          <Preuve fichier="src/parcours/fichierPartage.ts">les images du fichier de partage</Preuve>
          <Preuve fichier="src/parcours/simulateurOfficiel.ts">les informations transmises au simulateur officiel</Preuve>
          <Preuve fichier="src/repartition/promptVerification.ts">le texte de vérification</Preuve>
        </Preuves>
      </Section>

      <Section titre="Combien de temps vos simulations sont gardées">
        <p>
          Le site ne fixe aucune durée : une simulation reste jusqu&apos;à ce que vous la supprimiez. Mais chaque navigateur a ses propres
          règles, et peut l&apos;effacer plus tôt.
        </p>
        <Liste>
          <li>
            <strong>Chrome, Edge et Firefox</strong> n&apos;ont pas de durée limite. Ils peuvent effacer les données d&apos;un site quand
            l&apos;appareil manque de place.
          </li>
          <li>
            <strong>Safari</strong>, sur Mac, iPhone et iPad, efface en général les données d&apos;un site après sept jours
            d&apos;utilisation du navigateur sans que vous ayez cliqué ou écrit sur ce site.
          </li>
          <li>
            <strong>En navigation privée</strong>, les données sont en général effacées quand vous fermez la fenêtre.
          </li>
        </Liste>
        <p>
          Vos simulations ne vous suivent pas si vous changez de navigateur ou d&apos;appareil, et elles sont perdues si vous effacez les
          données du site. Personne ne peut les récupérer à votre place. Pour les retrouver, gardez leur lien de sauvegarde.
        </p>
      </Section>

      <Section titre="Comment tout effacer">
        <p>
          Ouvrez le <Lien href={SIMULATEUR}>simulateur</Lien>, puis cliquez sur « Supprimer » à côté d&apos;une simulation, ou sur
          « Supprimer toutes les simulations » en bas de la page. Les réponses et les images seront alors définitivement effacées de votre navigateur.
        </p>
      </Section>

      <Section titre="Ce que reçoit l'hébergeur du site">
        <p>
          Pour afficher une page, votre navigateur la demande à Vercel, qui héberge le site. Comme pour tout site, Vercel reçoit alors des
          informations techniques, dont votre adresse IP, la page demandée et le type de votre navigateur. Il ne reçoit ni vos documents, ni
          vos réponses. Sa <Lien href="https://vercel.com/legal/privacy-notice">politique de confidentialité</Lien> explique ce qu&apos;il en
          fait.
        </p>
        <p>L&apos;éditeur n&apos;utilise pas ces informations pour vous identifier ou suivre vos visites.</p>
      </Section>

      <Section titre="Demander l'accès à vos données ou leur suppression">
        <p>
          L&apos;éditeur ne possède aucune copie de vos simulations ni de vos documents. Il ne peut donc ni vous les communiquer, ni les
          corriger, ni les supprimer. Elles se trouvent dans votre navigateur : c&apos;est là que vous pouvez les consulter, les corriger et les
          supprimer.
        </p>
        <p>
          Pour une question sur cette page, utilisez les <Lien href={DISCUSSIONS}>discussions du projet sur GitHub</Lien>. Elles sont
          publiques : n&apos;y communiquez aucune information personnelle.
        </p>
      </Section>
      <MiseAJour date="31 décembre 2026" />
    </Page>
  );
}

function SousTitre({ children }: { children: ReactNode }) {
  return <h3 className="font-semibold text-stone-900">{children}</h3>;
}

function Preuves({ children }: { children: ReactNode }) {
  return (
    <div className="border-l-2 border-stone-300 pl-4 text-sm leading-6">
      <p>Pour vérifier dans le code public :</p>
      <ul>{children}</ul>
    </div>
  );
}

function Preuve({ fichier, children }: { fichier: string; children: ReactNode }) {
  return (
    <li>
      <Lien href={fichierPublic(fichier)}>{children}</Lien>
    </li>
  );
}
