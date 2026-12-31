import Link from "next/link";
import { PAGES_LEGALES } from "@/site/adresses";

export function PiedDePage() {
  return (
    <footer className="border-t border-stone-200 bg-white/60">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-6 text-sm text-stone-600">
        <p>Les résultats de ce site sont donnés à titre indicatif et pédagogique et ne représentent pas un conseil fiscal, juridique ou financier.</p>
        <nav aria-label="Informations légales">
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {PAGES_LEGALES.map(({ adresse, libelle }) => (
              <li key={adresse}>
                <Link href={adresse} className="hover:text-accent">
                  {libelle}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
