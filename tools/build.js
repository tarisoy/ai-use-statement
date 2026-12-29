// Puts the modules, the fonts and the page into one file: index.html
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8").replace(/\r\n/g, "\n"); // Git for Windows checks out CRLF
const font = (name) => `data:font/woff;base64,${readFileSync(new URL(`../fonts/${name}.woff`, import.meta.url)).toString("base64")}`;

// Each module becomes a function that returns its exports, so that names cannot clash.
const order = [];
const IMPORT = /^import \{(.+?)\} from "\.\/(.+?)";\n/gm;
async function add(file) {
  if (order.some((m) => m.file === file)) return;
  const code = read(`src/${file}`);
  const uses = [...code.matchAll(IMPORT)];
  for (const [, , from] of uses) await add(from);
  // Node says what a module exports; app.js exports nothing and needs a browser.
  const names = file === "app.js" ? [] : Object.keys(await import(new URL(`../src/${file}`, import.meta.url)));
  order.push({ file, code, uses, names });
}
await add("app.js");
const id = (file) => file.replace(/\W/g, "_");
const script = order.map(({ file, code, uses, names }) => {
  const head = uses.map(([, list, from]) => `const {${list.replace(/(\w+) as (\w+)/g, "$1: $2")}} = ${id(from)};`).join("\n");
  const body = code.replace(IMPORT, "").replace(/^export /gm, "");
  return `const ${id(file)} = (() => {\n${head}\n${body}return {${names.join(", ")}};\n})();`;
}).join("\n\n");
new Function(script); // stops the build at an import or export of a form that is not rewritten above

// The policy names the hash of this script, so that no other script can run in the page.
const all = `\n"use strict";\n${script.replace(/<\/script/gi, "<\\/script")}\n`;
const page = read("src/page.html").replace(/FONT:([\w-]+)/g, (_, name) => font(name))
  .replace("HASH", createHash("sha256").update(all).digest("base64")).replace("\nSCRIPT\n", () => all);
writeFileSync(new URL("../index.html", import.meta.url), page);
console.log(`index.html: ${Math.round(Buffer.byteLength(page) / 1024)} KB, ${order.length} modules`);
