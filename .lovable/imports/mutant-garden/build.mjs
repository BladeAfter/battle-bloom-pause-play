import { build } from "esbuild";
import fs from "node:fs";
const code = (
  await build({
    entryPoints: ["main.tsx"],
    bundle: true,
    minify: true,
    write: false,
    target: "es2020",
  })
).outputFiles[0].text;
fs.writeFileSync(
  "Mutant-Garden-03.html",
  '<!doctype html><html lang="pt-BR"><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Mutant Garden • The Last Harvest</title><style>' +
    fs
      .readFileSync("style.css", "utf8")
      .replaceAll("COVER_URL", asset("lobby"))
      .replaceAll("LAWN_URL", asset("garden")) +
    '</style><div id="lawn"></div><canvas></canvas><div id="root"></div><script>' +
    code.replaceAll("</script", "<\\/script") +
    "</script></html>",
);
function asset(name) {
  return (
    "data:image/webp;base64," +
    fs.readFileSync(name + ".webp").toString("base64")
  );
}
