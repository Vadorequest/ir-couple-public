"use client";

import dynamic from "next/dynamic";

const Application = dynamic(() => import("../application"), { ssr: false });

/** Les simulations vivent dans le navigateur : rien n'est préparé côté serveur. */
export function Simulateur() {
  return (
    <div className="min-h-dvh w-full">
      <Application />
    </div>
  );
}
