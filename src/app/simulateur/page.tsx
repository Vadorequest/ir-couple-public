import type { Metadata } from "next";
import { Simulateur } from "./simulateur";

export const metadata: Metadata = {
  title: "Rééquilibrage",
  description: "Calculez combien l’un devrait verser à l’autre pour que chacun ait payé sa juste part de l’impôt du foyer.",
};

export default function Page() {
  return <Simulateur />;
}
