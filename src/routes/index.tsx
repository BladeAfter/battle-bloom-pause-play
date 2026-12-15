import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Mutant Garden • The Last Harvest" },
      { name: "description", content: "Defenda seu jardim, plante sua equipe e enfrente os infectados em Mutant Garden." },
      { property: "og:title", content: "Mutant Garden • The Last Harvest" },
      { property: "og:description", content: "O jardim dos sobreviventes espera por você. Jogue a edição solo original." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="game-shell">
      <iframe
        title="Mutant Garden — The Last Harvest"
        src="/mutant-garden.html"
        className="game-frame"
        allow="autoplay; fullscreen"
        allowFullScreen
      />
    </main>
  );
}
