// Puts the modules, the fonts and the page into one file: index.html
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const font = (name) => `data:font/woff;base64,${readFileSync(new URL(`../fonts/${name}.woff`, import.meta.url)).toString("base64")}`;

// Each module becomes a function that returns its exports, so that names cannot clash.
const order = [];
function add(file) {
  if (order.some((m) => m.file === file)) return;
  const code = read(`src/${file}`);
  const uses = [...code.matchAll(/^import \{(.+?)\} from "\.\/(.+?)";$/gm)];
  for (const [, , from] of uses) add(from);
  order.push({ file, code, uses });
}
add("app.js");
const id = (file) => file.replace(/\W/g, "_");
const script = order.map(({ file, code, uses }) => {
  const names = [...code.matchAll(/^export (?:async )?(?:const|function|class) (\w+)/gm)].map((m) => m[1]);
  const head = uses.map(([, list, from]) => `const {${list.replace(/(\w+) as (\w+)/g, "$1: $2")}} = ${id(from)};`).join("\n");
  const body = code.replace(/^import .+\n/gm, "").replace(/^export /gm, "");
  return `const ${id(file)} = (() => {\n${head}\n${body}return {${names.join(", ")}};\n})();`;
}).join("\n\n");

// The policy names the hash of this script, so that no other script can run in the page.
const all = `\n"use strict";\n${script.replace(/<\/script/gi, "<\\/script")}\n`;
const page = read("src/page.html").replace(/FONT:(\w+)/g, (_, name) => font(name))
  .replace("HASH", createHash("sha256").update(all).digest("base64")).replace("\nSCRIPT\n", () => all);
writeFileSync(new URL("../index.html", import.meta.url), page);
console.log(`index.html: ${Math.round(Buffer.byteLength(page) / 1024)} KB, ${order.length} modules`);
