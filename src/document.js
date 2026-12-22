// The finished text: from a file or pasted, as paragraphs of sentences.
import { readDocx } from "./docx.js";
import { sentences } from "./match.js";

export async function readDocument(file) {
  const kind = file.name.toLowerCase().match(/\.(docx|txt|md|tex)$/)?.[1];
  if (!kind) return null;
  if (kind === "docx") return readDocx(file);
  const data = new Uint8Array(await file.arrayBuffer()), start = `${data[0]} ${data[1]}`;
  // Another encoding is refused: with wrong letters nothing would match, and that would look like "no AI".
  const text = new TextDecoder({ "255 254": "utf-16le", "254 255": "utf-16be" }[start] ?? "utf-8", { fatal: true }).decode(data);
  if (text.includes("\0")) throw new Error("another encoding");
  return kind === "tex" ? fromTex(text) : text;
}

function fromTex(text) {
  const body = text.match(/\\begin\{document\}(.*?)(\\end\{document\}|$)/s)?.[1] ?? text;
  return body
    .replace(/(^|[^\\])%.*/g, "$1")
    .replace(/\\begin\{(equation|align|figure|tikzpicture|lstlisting|verbatim|thebibliography)\*?\}.*?\\end\{\1\*?\}/gs, "\n\n")
    .replace(/\\(?:\w*cite\w*|ref|eqref|label|input|include|includegraphics|bibliography\w*|begin|end|vspace|hspace)\*?(?:\[[^\]]*\])*\{[^}]*\}/g, "")
    .replace(/\\(?:chapter|section|subsection|subsubsection|paragraph|title|caption)\*?(?:\[[^\]]*\])?\{([^}]*)\}/g, "\n\n$1\n\n")
    .replace(/\\item\b/g, "\n\n")
    .replace(/\\\w+\*?(?:\[[^\]]*\])?\{([^{}]*)\}/g, "$1").replace(/\\\w+\*?(?:\[[^\]]*\])?\{([^{}]*)\}/g, "$1")
    .replace(/\\([%&_#$])/g, "$1").replace(/\\\w+|[{}]/g, "").replace(/~/g, " ")
    .split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
}

/** Sentences of each paragraph. Lines that were broken to fit a page are joined first. */
export function paragraphs(text) {
  const joined = text.replace(/\r\n?/g, "\n").replace(/(\p{Ll})-\n(?=\p{Ll})/gu, "$1").replace(/([^\s.!?:;…])[ \t]*\n(?=[\p{Ll}(])/gu, "$1 ");
  return joined.split("\n").map(sentences).filter((p) => p.length);
}
