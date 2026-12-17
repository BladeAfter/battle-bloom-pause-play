/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
import { useRouter } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";

export function GeneticError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return <main className="genetic-error"><h1>O laboratório não respondeu</h1><p>{error instanceof Error ? error.message : "Não foi possível carregar esta área."}</p><button onClick={() => { router.invalidate(); reset(); }}>Tentar novamente</button><a href="/">Voltar ao jardim</a></main>;
}
export function GeneticNotFound() {
  return <main className="genetic-error"><h1>Setor não encontrado</h1><a href="/incubacao">Voltar ao laboratório</a></main>;
}
