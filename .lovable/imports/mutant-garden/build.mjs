import { build } from "esbuild";
import fs from "node:fs";

const result = await build({
  entryPoints: ["main.tsx"],
  jsx: "automatic",
  jsxImportSource: "./localized",
  bundle: true,
  minify: true,
  write: false,
  target: "es2020",
});
const output = result.outputFiles[0];
if (!output) throw new Error("O jogo não gerou o JavaScript esperado.");

const world = "./bloom/haven.webp";
const icons = asset("mutant-premium-icons.webp");
const html =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><meta name="theme-color" content="#102f27"><title>Muta Bloom</title><link rel="icon" href="./mutabloom-192.png"><link rel="preload" as="image" href="./bloom/mutabloom.webp"><link rel="preload" as="image" href="' +
  world +
  '"><link rel="preload" as="image" href="' +
  icons +
  '"><style>' +
  fs.readFileSync("sanctuary.css","utf8") +
  fs.readFileSync("adventures.css","utf8") +
  fs.readFileSync("season.css","utf8") +
  fs.readFileSync("mentor.css","utf8") +
  fs
    .readFileSync("style.css", "utf8")
    .replaceAll("COVER_URL", asset("mutant-garden-lobby.webp"))
    .replaceAll("LAWN_URL", asset("mutant-garden-garden.webp"))
    .replaceAll("ICONS_URL", icons) +
  '</style></head><body><div id="lawn"></div><canvas></canvas><div id="root"></div><script>' +
  output.text
    .replaceAll("ICONS_URL", icons)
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
