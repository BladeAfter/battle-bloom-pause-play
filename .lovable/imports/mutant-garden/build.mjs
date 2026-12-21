import { build } from "esbuild";
import fs from "node:fs";

const gpu = await build({entryPoints:["garden.ts"],format:"esm",bundle:true,minify:true,write:false,target:"es2020"});
const renderer=gpu.outputFiles[0];
fs.writeFileSync("../../../public/garden-renderer.js",renderer.contents);
const result = await build({
  entryPoints: ["main.tsx"],
  charset: "utf8",
  // The parent already ships the full catalog. The standalone game fetches it once.
  plugins: [{name:"shared-catalog",setup(builder){
    builder.onLoad({filter:/mutabloom-locales\.json$/},({path})=>{
      const json=fs.readFileSync(path,"utf8");
      fs.writeFileSync("../../../public/bloom/translations.json",json);
      return {loader:"js",contents:`
        const phrases=Object.create(null);
        if(window===window.parent){
          fetch("./bloom/translations.json").then(r=>r.json()).then(data=>Object.assign(phrases,data)).catch(()=>{});
        } else {
          window.addEventListener("mutant-cloud-ready",()=>{
            Object.assign(phrases,window.mutantCloud?.phrases)
          });
        }
        export default phrases;
      `};
    });
  }}],
  jsx: "automatic",
  jsxImportSource: "./localized",
  bundle: true,
  minify: true,
  write: false,
  target: "es2020",
});
const output = result.outputFiles[0];
if (!output) throw new Error("O jogo não gerou o JavaScript esperado.");

const world = "./bloom/lite/haven.webp";
const icons = asset("mutant-premium-icons.webp");
const html =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><meta name="theme-color" content="#102f27"><title>Muta Bloom</title><link rel="icon" href="./mutabloom-192.png"><link rel="preload" as="image" href="' +
  world +
  '"><link rel="preload" as="image" href="' +
  "./bloom/lite/mutabloom.webp" +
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
  output.text.replaceAll("RENDERER_VERSION",renderer.hash)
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
