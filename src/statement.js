// Writes the statement and the log from the labels and from what the person filled in.
import { blank } from "./docx.js";
import { latin } from "./languages.js";
import { FROM_AI, closest } from "./trace.js";
import { MIN_WORDS, words } from "./match.js";

export const labelOf = (row) => row.hand ?? row.label;
export const VENDORS = { ChatGPT: "OpenAI", Claude: "Anthropic" };
const unique = (list) => [...new Set(list)];

/** Everything that the statement needs to know, counted once for the page and the Word file.
 *  work: {rows, chats, uses: Map(chat → {on, purposes, why, check}), models: {tool: text}, check, notFor: [], t, language} */
export function facts({ rows, chats, uses, models }) {
  const counted = rows.filter((r) => labelOf(r) !== "short");
  const count = (label) => counted.filter((r) => labelOf(r) === label).length;
  const used = chats.filter((c) => uses.get(c)?.on).sort((a, b) => (timesOf(a)[0] ?? 0) - (timesOf(b)[0] ?? 0));
  const tools = unique(used.map((c) => c.tool)).map((tool) => {
    const its = used.filter((c) => c.tool === tool);
    return { tool, models: models[tool] ?? modelsOf(its), dates: range(its.flatMap(timesOf)) };
  });
  return {
    used, tools, all: counted.length, copied: count("copied"), edited: count("edited"), polished: count("polished"),
    rest: count("own") + count("none"),
    byHand: rows.filter((r) => r.hand && r.hand !== r.label).length,
    purposes: unique(used.flatMap((c) => [...uses.get(c).purposes])),
  };
}

export const modelsOf = (chats) => unique(chats.flatMap((c) => c.messages.map((m) => m.model)).filter(Boolean)).join(", ");
const timesOf = (chat) => chat.messages.map((m) => m.time).filter((t) => t > 0);
const range = (times) => (times.length ? [times.reduce((a, b) => Math.min(a, b)), times.reduce((a, b) => Math.max(a, b))] : null);

export function dates(span, { t, language }) {
  return span ? new Intl.DateTimeFormat(language, { dateStyle: "long" }).formatRange(...span) : blank(t.otherDate);
}

/** Puts values into a text; numbers are written the way the language writes them. */
export const fill = (template, values, language) =>
  template.replace(/\{(\w+)\}/g, (_, key) => (typeof values[key] === "number" ? values[key].toLocaleString(language) : values[key]));
const toolName = (tool, models, { t, language }) =>
  latin(`${tool} (${[VENDORS[tool], models || blank(t.otherModel)].filter(Boolean).join(", ")})`, language);
const listOf = (keys, { t, language }) => new Intl.ListFormat(language).format(keys.map((key) => t.purposes[key])) || blank(t.fill);
const together = (...texts) => texts.join(" ").replace(/。 /g, "。");
/** What a person typed, with the full stop of the language if they left it out. */
const ended = (text, t) => (text && !/\p{P}$/u.test(text) ? text + (/\p{P}$/u.exec(t.sLog)?.[0] ?? "") : text);

/** The short statement, one string per paragraph, with a `blank` where the person still has to write. */
export function shortStatement(work) {
  const { t, language } = work, f = facts(work);
  if (!f.used.length) return [together(fill(t.sNothing, { all: f.all, sources: sources(work) }, language), ...(f.byHand ? [fill(t.byHand, { n: f.byHand }, language)] : []), blank(t.sNothingFill))];
  const tools = f.tools.map((x) => `${toolName(x.tool, x.models, work)}, ${dates(x.dates, work)}`).join("; ");
  return [
    together(fill(t.sTools, { tools }), fill(t.sPurpose, { purposes: listOf(f.purposes, work) })),
    f.byHand ? together(fill(t.sCounts, f, language), fill(t.byHand, { n: f.byHand }, language)) : fill(t.sCounts, f, language),
    together(fill(t.sCheck, { check: ended(work.check.trim(), t) || blank(t.fill) }), fill(t.sNotFor, { list: listOf(work.notFor, work) }), t.sLog),
  ];
}

const sources = (work) => unique(work.chats.map((c) => c.tool)).map((tool) => {
  const its = work.chats.filter((c) => c.tool === tool);
  return `${latin(tool, work.language)} (${fill(work.t.nChats, { n: its.length }, work.language)}, ${dates(range(its.flatMap(timesOf)), work)})`;
}).join("; ");

/** The label of a sentence as this chat sees it: what another chat changed afterwards is no longer the same as its answer. */
export const labelIn = (row, chat) => (labelOf(row) !== "own" && row.ref.chat !== chat ? "edited" : labelOf(row));

/** The exchanges of a chat that left a trace: [{prompt, answer, rows}].
 *  A sentence that the person sent and kept is a trace too: the AI has read it and answered. */
export function exchanges(chat, rows) {
  const by = new Map();
  for (const row of rows) {
    const own = labelOf(row) === "own", ref = own ? row.own : [row.ref, row.origin].find((r) => r?.chat === chat);
    if (ref?.chat !== chat || !(own || FROM_AI.includes(labelOf(row)))) continue;
    const m = own ? chat.messages.findIndex((x, i) => i > ref.m && x.role === "ai") : ref.m; // the answer that followed
    if (m >= 0) by.set(m, [...(by.get(m) ?? []), row]);
  }
  return [...by].sort(([a], [b]) => a - b).map(([m, its]) => ({ answer: chat.messages[m], prompt: chat.messages[m].prompt, rows: its }));
}

/** What the person sent, as the Word file holds it: in full. A chat without a trace in the text gives all its prompts. */
export function prompts(chat, rows) {
  const list = exchanges(chat, rows);
  return (list.length ? list.map((x) => x.prompt) : chat.messages.filter((m) => m.role === "me" && !m.file)).map((m) => m?.text).filter(Boolean);
}

const same = (a, b) => words(a).join(" ") === words(b).join(" ");
const start = (text) => (text.length > 300 ? `${text.slice(0, 300)}…` : text);

function chatTable(chat, work) {
  const { t, rows, uses } = work, use = uses.get(chat);
  // A name that the person typed is about all chats with the tool, unless they had different models.
  const models = unique(facts(work).used.filter((c) => c.tool === chat.tool).map((c) => modelsOf([c])));
  const table = [
    [t.logTool, toolName(chat.tool, (models.length > 1 && modelsOf([chat])) || (work.models[chat.tool] ?? modelsOf([chat])), work)],
    [t.otherDate, dates(range(timesOf(chat)), work)],
    [t.logPurpose, listOf([...use.purposes], work)],
    ...(chat.url ? [[t.logLink, chat.url, t.linkNote]] : []),
  ];
  const list = exchanges(chat, rows);
  if (!list.length) { // used without a trace in the text: ideas, sources, code
    const sent = prompts(chat, rows), answers = chat.messages.filter((m) => m.role === "ai" && !m.file).map((m) => start(m.text));
    table.push([t.logPrompt, ...(sent.length ? sent : [t.noPrompt])], [t.logOutput, t.noTrace, ...answers]);
  }
  const edits = [];
  let n = 0;
  for (const { prompt, answer, rows: its } of list) {
    const output = [];
    for (const row of its) {
      const theirs = closest(row.text, answer.text), label = labelIn(row, chat);
      if (label === "own") continue;
      output.push(`(${++n}) ${theirs}`);
      if (label === "copied") edits.push(`(${n}) ${t.kept}`);
      else if (label === "edited") edits.push(`(${n}) ${same(theirs, row.text) ? t.kept : `${t.changed} “${row.text}”`}`);
      else {
        const mine = row.own ? closest(row.text, row.own.chat.messages[row.own.m].text) : "";
        edits.push(`(${n}) ${mine ? `${t.mine} “${mine}”` : t.mineByHand}${same(theirs, row.text) ? "" : ` ${t.inText} “${row.text}”`}`);
      }
    }
    table.push([t.logPrompt, prompt?.text || t.noPrompt], [t.logOutput, ...(output.length ? output : [start(answer.text)])]);
  }
  table.push([t.logEdits, ...edits, use.why.trim() || blank(t.fill)]);
  table.push([t.logCheck, use.check.trim() || work.check.trim() || blank(t.fill)]);
  return table;
}

/** The whole Word file as blocks for writeDocx. */
export function document(work) {
  const { t } = work, f = facts(work);
  return [
    { h1: t.sTitle }, ...shortStatement(work).map((p) => ({ p })),
    ...(f.used.length ? [{ page: true }, { h1: t.logTitle }] : [{ h1: t.howTitle }]),
    ...f.used.flatMap((c, i) => [{ h2: `${i + 1}. ${c.title || t.untitled}` }, { table: chatTable(c, work) }]),
    ...(f.used.length ? [{ h2: t.howTitle }] : []),
    { p: fill(t.how, { sources: sources(work), min: MIN_WORDS }, work.language) },
    { p: fill(t.byHand, { n: f.byHand }, work.language) },
  ];
}

/** How many answers are still missing. */
export function blanks(work) {
  const f = facts(work), missing = (list) => list.filter((x) => !x).length;
  if (!f.used.length) return 1;
  return missing([work.check.trim(), work.notFor.length, ...f.tools.flatMap((x) => [x.models, x.dates]),
    ...f.used.flatMap((c) => [work.uses.get(c).why.trim(), work.uses.get(c).purposes.size])]);
}
