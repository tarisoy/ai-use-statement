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
  return { tex: fromTex, md: fromMarkdown }[kind]?.(text) ?? text;
}

const flat = (list) => list.map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");

/** The prose of a Markdown file: no settings at the top, code, comments or addresses; one line for each cell of a table. */
function fromMarkdown(text) {
  return text.replace(/\r\n?/g, "\n")
    .replace(/^---\n.*?\n(---|\.\.\.)\n/s, "")
    .replace(/^ {0,3}(```+|~~~+).*?(^ {0,3}\1[`~]*[ \t]*$|$(?![^]))/gms, "")
    .replace(/<!--.*?-->/gs, "")
    .replace(/!?\[([^\]]*)\]\([^()\s]*(?:\([^()]*\))?[^()]*\)/g, "$1")
    .replace(/<?https?:\/\/[^\s<>]+[^\s<>.,;:!?)]>?/g, "")
    .replace(/^[ \t]*\|.*\|[ \t]*$/gm, (row) => (/^[\s|:-]+$/.test(row) ? "" : row.split("|").join("\n")));
}

const ACCENTS = { "`": "\u0300", "'": "\u0301", "^": "\u0302", "~": "\u0303", "=": "\u0304", ".": "\u0307", '"': "\u0308", u: "\u0306", v: "\u030c", H: "\u030b", c: "\u0327", k: "\u0328", r: "\u030a", d: "\u0323", b: "\u0331" };
const LETTERS = { i: "ı", j: "ȷ", ss: "ß", ae: "æ", AE: "Æ", oe: "œ", OE: "Œ", o: "ø", O: "Ø", l: "ł", L: "Ł", aa: "å", AA: "Å" };
const accent = (mark, letter) => `${{ "\\i": "i", "\\j": "j" }[letter] ?? letter}${ACCENTS[mark]}`.normalize("NFC");

/** The prose of a LaTeX file, footnotes and captions as paragraphs of their own. */
function fromTex(text) {
  let body = text.replace(/\r\n?/g, "\n").match(/\\begin\{document\}(.*?)(\\end\{document\}|$)/s)?.[1] ?? text;
  body = body
    .replace(/\\begin\{(verbatim|lstlisting|minted|comment|tikzpicture|thebibliography)\*?\}.*?\\end\{\1\*?\}/gs, "\n\n")
    .replace(/\\href\{[^{}]*\}/g, "").replace(/\\(?:url|path|nolinkurl)\{[^{}]*\}/g, "")
    .replace(/^[ \t]*%.*\n/gm, "").replace(/(^|[^\\])%.*/g, "$1")
    .replace(/\\([`'^"~=.])\s*(?:\{(\\[ij]|\p{L})\}|(\\[ij](?![a-zA-Z])|\p{L}))/gu, (m, mark, a, b) => accent(mark, a ?? b))
    .replace(/\\([uvHckrdb])(?:\s*\{(\\[ij]|\p{L})\}| +(\\[ij](?![a-zA-Z])|\p{L}))/gu, (m, mark, a, b) => accent(mark, a ?? b))
    .replace(/\{\\(i|j|ss|ae|AE|oe|OE|o|O|l|L|aa|AA)\s*\}|\\(i|j|ss|ae|AE|oe|OE|o|O|l|L|aa|AA)(?:\{\}| +|(?![a-zA-Z]))/g, (_, a, b) => LETTERS[a ?? b])
    // a formula on a line of its own can stand in the middle of a sentence
    .replace(/\n?[ \t]*(?:\\begin\{(equation|align|alignat|flalign|gather|multline|eqnarray|displaymath)\*?\}.*?\\end\{\1\*?\}|\\\[.*?\\\]|\$\$.*?\$\$)/gs, " ")
    .replace(/\\begin\{tabular[xy*]?\}.*?\\end\{tabular[xy*]?\}/gs, (cells) => cells.replace(/(^|[^\\])&|\\\\/g, "$1\n\n"))
    .replace(/\\(?:\w*cite\w*|ref|eqref|autoref|cref|Cref|pageref|label|input|include|includegraphics|bibliography\w*|usepackage|vspace|hspace|setlength|addtolength|textcolor|color)\*?(?:\[[^\]]*\])*\{[^{}]*\}/g, "")
    .replace(/\\begin\{(?:tabular[xy*]?|longtable|minipage|multicols|wrapfigure|wraptable)\*?\}(?:\[[^\]]*\]|\{(?:[^{}]|\{[^{}]*\})*\})*/g, "\n\n")
    .replace(/\\(?:begin|end)\{[^{}]*\}(?:\[[^\]]*\])?/g, "\n\n");
  const apart = [];
  // The innermost commands first, so that a caption or a footnote may hold others.
  for (let before; before !== body;) {
    before = body;
    body = body.replace(/\\(\w+)\*?\s?(?:\[[^\]]*\])?\{([^{}]*)\}/g, (_, name, inside) => {
      if (/^(footnote|footnotetext|thanks|caption|captionof|marginpar)$/.test(name)) return apart.push(inside), "";
      return /^(chapter|section|subsection|subsubsection|paragraph|subparagraph|title)$/.test(name) ? `\n\n${inside}\n\n` : inside;
    }).replace(/([^\\\w])\{([^{}\\]*)\}/g, "$1$2");
  }
  return flat([...body.replace(/\\item\b(?:\[[^\]]*\])?/g, "\n\n").split(/\n\s*\n/), ...apart].map((p) => p
    .replace(/``/g, "“").replace(/''/g, "”").replace(/\\\\/g, " ").replace(/\\[,;:! ]/g, " ")
    .replace(/\\([%&_#$])/g, "$1").replace(/\\\w+\s*|[{}]/g, "").replace(/~/g, " ")));
}

/** Sentences of each paragraph. Lines that were broken to fit a page are joined first. */
export function paragraphs(text) {
  let joined = text.replace(/\r\n?/g, "\n").replace(/(\p{Ll})[-\u00ad]\n(?=\p{Ll})/gu, "$1");
  // Text copied from a PDF: most lines end near the same edge, in the middle of a sentence.
  const lines = joined.split("\n").filter((l) => l.trim()), edge = lines.reduce((n, l) => Math.max(n, l.length), 0);
  const cut = (line) => line.length > 0.75 * edge && !/[.!?:;…。！？]["”’»)\]]*\s*$/.test(line);
  if (lines.length > 3 && edge > 40 && edge < 130 && lines.filter(cut).length >= lines.length / 2) {
    joined = joined.replace(/^(.*)\n(?=\S)/gm, (all, line) => (cut(line) ? `${line} ` : all));
  }
  joined = joined.replace(/([^\s.!?:;…])[ \t]*\n(?=[\p{Ll}(])/gu, "$1 ");
  return joined.split("\n").map(sentences).filter((p) => p.length);
}
