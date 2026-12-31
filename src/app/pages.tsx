import Link from "next/link";
import type { ReactNode } from "react";

/* Blocs des pages qui entourent le simulateur. Aucune donnée du couple n'y passe. */

export function Page({ titre, chapeau, large, children }: { titre: string; chapeau?: ReactNode; large?: boolean; children: ReactNode }) {
  return (
    <main className={`mx-auto flex w-full flex-col gap-8 px-4 py-10 sm:py-14 ${large ? "max-w-6xl" : "max-w-3xl"}`}>
      <div className="flex max-w-3xl flex-col gap-4">
        <h1 className="text-3xl font-semibold tracking-tight text-balance text-stone-900 sm:text-4xl">{titre}</h1>
        {chapeau ? <p className="text-lg leading-8 text-stone-700">{chapeau}</p> : null}
      </div>
      {children}
    </main>
  );
}

/** Une partie d'une page de texte : un titre, puis des paragraphes et des listes. */
export function Section({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 text-[15px] leading-7 text-stone-700">
      <h2 className="text-xl font-semibold tracking-tight text-balance text-stone-900">{titre}</h2>
      {children}
    </section>
  );
}

export function Liste({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5">{children}</ul>;
}

export function MiseAJour({ date }: { date: string }) {
  return <p className="text-sm text-stone-600">Dernière mise à jour : {date}</p>;
}

const BOUTON = {
  plein: "bg-accent text-white hover:bg-accent/90",
  contour: "border border-stone-300 bg-white text-stone-900 hover:border-accent",
};

export function Bouton({ href, ton = "plein", children }: { href: string; ton?: keyof typeof BOUTON; children: ReactNode }) {
  return (
    <Ancre href={href} classe={`inline-flex self-start rounded-lg px-5 py-3 text-[15px] font-medium ${BOUTON[ton]}`}>
      {children}
    </Ancre>
  );
}

export function Lien({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Ancre href={href} classe="text-accent underline underline-offset-2">
      {children}
    </Ancre>
  );
}

/** Une page du site s'ouvre sur place, un autre site dans un nouvel onglet. */
function Ancre({ href, classe, children }: { href: string; classe: string; children: ReactNode }) {
  return href.startsWith("/") ? (
    <Link href={href} className={classe}>
      {children}
    </Link>
  ) : (
    <a href={href} target="_blank" rel="noopener noreferrer" className={classe}>
      {children}
      <span className="sr-only"> (nouvel onglet)</span>
    </a>
  );
}
