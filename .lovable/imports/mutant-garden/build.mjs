import { build } from "esbuild";
import fs from "node:fs";

const result = await build({
  entryPoints: ["main.tsx"],
  bundle: true,
  minify: true,
  write: false,
  target: "es2020",
});
const output = result.outputFiles[0];
if (!output) throw new Error("O jogo não gerou o JavaScript esperado.");

const world = asset("mutant-premium-world.webp");
const icons = asset("mutant-premium-icons.webp");
const html =
  '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><meta name="theme-color" content="#102f27"><title>Mutant Garden • The Last Harvest</title><link rel="preload" as="image" href="' +
  world +
  '"><link rel="preload" as="image" href="' +
  icons +
  '"><style>' +
  fs
    .readFileSync("style.css", "utf8")
    .replaceAll("COVER_URL", asset("mutant-garden-lobby.webp"))
    .replaceAll("LAWN_URL", asset("mutant-garden-garden.webp"))
    .replaceAll("ICONS_URL", icons) +
  '</style></head><body><div id="lawn"></div><canvas></canvas><div id="root"></div><script>' +
  output.text
    .replaceAll("WORLD_URL", world)
    .replaceAll("GUARDIAN_URL", asset("mutant-premium-guardian.webp"))
    .replaceAll("CAMPAIGN_URL", asset("mutant-premium-campaign.webp"))
    .replaceAll("</script", "<\\/script") +
  "</script></body></html>";

fs.writeFileSync("../../../public/mutant-garden.html", html);

function asset(name) {
  const pointer = JSON.parse(
    fs.readFileSync(`../../../src/assets/${name}.asset.json`, "utf8"),
  );
  if (typeof pointer.url !== "string") {
    throw new Error(`O asset ${name} não possui uma URL válida.`);
  }
  return pointer.url;
}
