import Link from "next/link";
import { DONS } from "@/site/adresses";

export function EncartDon() {
  return (
    <section className="flex flex-col gap-1 rounded-2xl border border-stone-200 bg-white p-4 text-sm leading-6 shadow-sm">
      <h2 className="font-semibold text-stone-900">Cet outil vous est utile ?</h2>
      <Link href={DONS} className="self-start font-medium text-accent underline underline-offset-2">
        Faites un don
      </Link>
    </section>
  );
}
