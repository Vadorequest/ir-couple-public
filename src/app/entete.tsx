"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CODE_PUBLIC, MENU, NOM_DU_SITE } from "@/site/adresses";

export function Entete() {
  const adresse = usePathname();
  return (
    <header className="border-b border-stone-200 bg-white/60">
      <nav
        aria-label="Pages du site"
        className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 text-sm"
      >
        <Link href="/" className="font-semibold text-accent">
          {NOM_DU_SITE}
        </Link>
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          {MENU.map((page) => {
            const courante = adresse === page.adresse;
            return (
              <li key={page.adresse}>
                <Link
                  href={page.adresse}
                  aria-current={courante ? "page" : undefined}
                  className={
                    courante
                      ? "font-medium text-stone-900 underline decoration-accent decoration-2 underline-offset-8"
                      : "text-stone-600 hover:text-accent"
                  }
                >
                  {page.libelle}
                </Link>
              </li>
            );
          })}
          <li>
            <a href={CODE_PUBLIC} target="_blank" rel="noopener noreferrer" className="text-stone-600 hover:text-accent">
              GitHub <span aria-hidden="true">↗</span>
              <span className="sr-only"> (nouvel onglet)</span>
            </a>
          </li>
        </ul>
      </nav>
    </header>
  );
}
