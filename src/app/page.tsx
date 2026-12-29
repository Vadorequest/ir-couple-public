"use client";

import dynamic from "next/dynamic";

const Application = dynamic(() => import("./application"), { ssr: false });

export default function Page() {
  return (
    <div className="min-h-dvh w-full bg-[#f4f0e8] text-stone-900">
      <Application />
    </div>
  );
}
