import { Suspense } from "react";
import BuilderClient from "./BuilderClient";

export default function BuilderPage() {
  return (
    <Suspense fallback={<p className="p-4 text-slate-600">Lade …</p>}>
      <BuilderClient />
    </Suspense>
  );
}
