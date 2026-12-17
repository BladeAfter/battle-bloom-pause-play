/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

const ModelCanvas = lazy(() => import("./PlantModelCanvas"));

function ModelFallback() {
  return <div className="model-loading" role="status"><i /><span>Preparando modelo tridimensional…</span></div>;
}

export function PlantModelViewer({ species, name }: { species: number; name: string }) {
  return (
    <ClientOnly fallback={<ModelFallback />}>
      <Suspense fallback={<ModelFallback />}><ModelCanvas species={species} name={name} /></Suspense>
    </ClientOnly>
  );
}
