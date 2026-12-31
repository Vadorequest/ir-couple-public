import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NOM_DU_SITE, SITE } from "@/site/adresses";
import { Entete } from "./entete";
import { PiedDePage } from "./piedDePage";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: NOM_DU_SITE, template: `%s · ${NOM_DU_SITE}` },
  openGraph: { siteName: NOM_DU_SITE, locale: "fr_FR", type: "website" },
  description: "Répartir l’impôt sur le revenu du foyer entre les deux déclarants.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} min-h-full bg-[#f4f0e8] text-stone-900 antialiased`}
    >
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col bg-[#f4f0e8] font-sans text-stone-900"
      >
        <Entete />
        <div className="flex-1">{children}</div>
        <PiedDePage />
      </body>
    </html>
  );
}
