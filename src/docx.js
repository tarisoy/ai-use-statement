// Reads the text of a Word file and writes the statement as one.
import { isRtl, scriptOf, withRegion } from "./languages.js";
import { unzip, zip } from "./zip.js";

const decode = (xml) => xml.replace(/&(lt|gt|quot|apos|amp|#\d+|#x[\da-f]+);/gi, (_, e) =>
  ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[e] ?? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)));

/** The text of a .docx, one paragraph on each line, footnotes and endnotes at the end. */
export async function readDocx(blob) {
  const files = await unzip(blob);
  const main = files.find((f) => /^word\/document\d*\.xml$/.test(f.name));
  if (!main) throw new Error("not a Word file");
  const notes = files.filter((f) => /^word\/(foot|end)notes\.xml$/.test(f.name));
  const all = await Promise.all([main, ...notes].map((f) => f.text()));
  return all.map((xml) => {
    let text = "";
    // Left out: the second copy of a text box for old versions, and the old place of text that was moved
    for (const [, end, t] of xml.replace(/<w:moveFrom\s[^>]*\/>/g, "").replace(/<(mc:Fallback|w:moveFrom)(?=[\s>])[^>]*>.*?<\/\1>/gs, "").matchAll(/<(\/w:p|w:br|w:cr|w:tab|w:noBreakHyphen)(?=[\s/>])[^>]*>|<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)) {
      text += t !== undefined ? decode(t) : { "/w:p": "\n", "w:tab": " ", "w:noBreakHyphen": "-" }[end] ?? "\n";
    }
    return text;
  }).join("\n");
}

const escape = (text) => text.replace(/[\0-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "").replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]);

const RTL = /[\p{Script=Arabic}\p{Script=Hebrew}]/u;
const FONTS = { Hans: "SimSun", Hant: "PMingLiU", Jpan: "MS Mincho", Kore: "Batang", Thai: "Tahoma", Deva: "Nirmala UI", Beng: "Nirmala UI", Taml: "Nirmala UI" };

/** A place that the person still has to fill in. The two marks are characters that nobody types, unlike [[ and ]]. */
export const blank = (text) => `\ue000${text}\ue001`;
export const pieces = (text) => text.split(/(\ue000.*?\ue001)/s).filter(Boolean)
  .map((part) => (part[0] === "\ue000" ? { fill: true, text: `[${part.slice(1, -1)}]` } : { text: part }));

/** Text with the places to fill in marked yellow. */
function runs(text, bold) {
  return pieces(text).map((part) => {
    const look = (bold ? "<w:b/><w:bCs/>" : "") + (part.fill ? '<w:highlight w:val="yellow"/>' : "") + (RTL.test(part.text) ? "<w:rtl/>" : "");
    const lines = escape(part.text).split(/\r?\n/).map((l) => `<w:t xml:space="preserve">${l}</w:t>`);
    return `<w:r>${look && `<w:rPr>${look}</w:rPr>`}${lines.join("<w:br/>")}</w:r>`;
  }).join("");
}

function paragraph(text, style = "", bold = false) {
  const look = (style && `<w:pStyle w:val="${style}"/>`) + (RTL.test(text.match(/\p{L}/u)?.[0]) ? "<w:bidi/>" : "");
  return `<w:p>${look && `<w:pPr>${look}</w:pPr>`}${runs(text, bold)}</w:p>`;
}

const WIDTHS = [2100, 6972]; // twips: A4 with the usual thesis margins, 9072 between them

function table(rows, rtl) {
  const cell = (width, lines, bold) =>
    `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${lines.map((l) => paragraph(l, "Cell", bold)).join("")}</w:tc>`;
  const line = (side) => `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`;
  return `<w:tbl><w:tblPr>${rtl ? "<w:bidiVisual/>" : ""}<w:tblW w:w="9072" w:type="dxa"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(line).join("")}</w:tblBorders>` +
    `<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `<w:tblGrid>${WIDTHS.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>` +
    rows.map(([name, ...lines]) => `<w:tr>${cell(WIDTHS[0], [name], true)}${cell(WIDTHS[1], lines, false)}</w:tr>`).join("") + "</w:tbl>";
}

/** blocks: [{h1}|{h2}|{p}|{table: [[name, line, ...], ...]}|{page: true}] */
export function writeDocx(blocks, language = "en") {
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml";
  const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", PACKAGE = "http://schemas.openxmlformats.org/package/2006";
  const rtl = isRtl(language), font = FONTS[scriptOf(language)] || "Times New Roman", tag = withRegion(language);
  const body = blocks.map((b) =>
    b.table ? table(b.table, rtl) + paragraph("")
      : b.page ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'
        : b.h1 ? paragraph(b.h1, "Heading1") : b.h2 ? paragraph(b.h2, "Heading2") : paragraph(b.p)).join("");
  const style = (id, name, rest) => `<w:style w:type="paragraph" w:styleId="${id}"${id === "Normal" ? ' w:default="1"' : ""}><w:name w:val="${name}"/>${id === "Normal" ? "" : '<w:basedOn w:val="Normal"/>'}<w:qFormat/>${rest}</w:style>`;
  const heading = (level, size) => `<w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="${level}"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr>`;
  return zip({
    "[Content_Types].xml": `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${TYPE}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${TYPE}.styles+xml"/></Types>`,
    "_rels/.rels": `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels": `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    "word/styles.xml": `${XML}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="${font}" w:cs="${font}"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="${tag}" w:eastAsia="${tag}" w:bidi="${tag}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr>${rtl ? "<w:bidi/>" : ""}<w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>` +
      style("Normal", "Normal", "") + style("Heading1", "heading 1", heading(0, 28)) + style("Heading2", "heading 2", heading(1, 24)) +
      style("Cell", "Table text", '<w:pPr><w:spacing w:before="40" w:after="40" w:line="240" w:lineRule="auto"/></w:pPr><w:rPr><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr>') + "</w:styles>",
    "word/document.xml": `${XML}<w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/>${rtl ? "<w:bidi/>" : ""}</w:sectPr></w:body></w:document>`,
  });
}
