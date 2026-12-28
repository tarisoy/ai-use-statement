// The page. Everything that comes from a file is put in as text, never as markup.
import { example as exampleOf } from "./example.js";
import { paragraphs, readDocument } from "./document.js";
import { pieces, writeDocx } from "./docx.js";
import { readExport } from "./exports.js";
import { CHECKED, WORDS, firstLanguage, isRtl, latin, nameOf } from "./languages.js";
import { blanks, document as wordDocument, exchanges, facts, fill, labelIn, labelOf, prompts, shortStatement } from "./statement.js";
import { FROM_AI, closest, trace } from "./trace.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c != null));
  return node;
};

const KEY = "ai-use-statement language"; // the only thing that is kept in the browser, and only after a choice
function chosen() {
  try { return localStorage.getItem(KEY); } catch { return null; } // some browsers forbid it for local files
}
let language = WORDS[chosen()] ? chosen() : firstLanguage(navigator.languages, Intl.DateTimeFormat().resolvedOptions().timeZone);
let t = WORDS[language];
let doc = null; // {name, list: [[sentence, ...], ...]}, without a name if it was pasted
let chats = [];
let shown, rows = [], uses = new Map(), run = 0;
const left = new WeakMap(); // what was typed about chats without a trace in this text: a wrong file must not wipe it out
let hands = new Map(); // labels changed by hand, also while the text is replaced by a newer version
const answers = { models: {}, check: "", notFor: [] };
const work = () => ({ rows, chats: shown.chats, uses, ...answers, t, language });

// ---- files ----

function say(text, bad = false) {
  $("status").textContent = text;
  $("status").classList.toggle("bad", bad);
}

let last = 0;
async function pause(text) {
  if (performance.now() - last < 60) return;
  if (text) say(text());
  await new Promise((done) => setTimeout(done));
  last = performance.now();
}

async function take(files) {
  const bad = { badDoc: [], badChats: [] }, texts = [];
  for (const file of files) {
    const isChat = /\.(zip|json)$/i.test(file.name);
    try {
      if (isChat) {
        say(t.reading);
        const read = await readExport(file, () => pause(() => t.reading));
        if (!read) throw new Error("no chats");
        const known = new Map(chats.map((c) => [c.id, c]));
        for (const chat of read) { // of a chat that is there twice, keep the one that went on longer
          const old = known.get(chat.id);
          if (old && old.messages.length >= chat.messages.length) continue;
          if (uses.has(old)) { uses.set(chat, uses.get(old)); uses.delete(old); }
          known.set(chat.id, chat);
        }
        chats = [...known.values()];
      } else {
        const text = await readDocument(file);
        if (!text?.trim()) throw new Error("no text");
        texts.push({ name: file.name, list: paragraphs(text) });
      }
    } catch (error) {
      console.warn(error);
      bad[isChat ? "badChats" : "badDoc"].push(file.name);
    }
  }
  // Several texts at once are the parts of one work.
  if (texts.length) doc = { name: texts.map((x) => x.name).join(", "), list: texts.flatMap((x) => x.list) };
  await update();
  const message = Object.entries(bad).filter(([, names]) => names.length).map(([key, names]) => fill(t[key], { name: names.join(", ") })).join(" ");
  if (!message) return;
  say(message, true);
  $("status").scrollIntoView({ block: "center" });
}

/** Compares again after a change of the text or of the chats. */
async function update() {
  const mine = ++run;
  const example = !doc && !chats.length && exampleOf(t);
  const next = example ? { example, list: paragraphs(example.text), chats: example.chats } : { list: doc?.list || [], chats };
  let n = 0;
  const result = await trace(next.list.flat(), next.chats, () => { n++; return pause(() => fill(t.comparing, { n, all: next.chats.length }, language)); });
  if (mine !== run) return; // a newer change is being compared
  // What the person said about a sentence stays, as long as the comparison says the same about it.
  const same = (row) => [row.text, row.label, row.ref?.chat.id].join("\n");
  for (const row of rows) row.hand ? hands.set(same(row), row.hand) : hands.delete(same(row));
  if (shown?.example || example) { uses = new Map(); hands = new Map(); answers.models = {}; }
  shown = next;
  rows = result;
  for (const row of rows) row.hand = hands.get(same(row));
  if (doc) for (const [chat, use] of uses) {
    const found = rows.filter((r) => traced(r, chat));
    if (!found.length && !use.idea && !exchanges(chat, rows).length) { left.set(chat, use); uses.delete(chat); } // it belongs to another text
    if (!use.on) for (const row of found) row.hand = "none";
  }
  for (const chat of shown.chats) if (!uses.has(chat)) useOf(chat);
  // A pasted answer was added to be declared, with or without a trace.
  for (const chat of shown.chats) if (chat.typed) uses.set(chat, { on: true, purposes: new Set(), why: "", check: "", ...uses.get(chat), idea: true });
  drawStatus();
  draw();
  if (doc && chats.length) $("work").scrollIntoView(); // on a phone the result is below the forms
}

/** What the person says about a chat; nothing for a chat without a trace. The purpose is theirs to say: it goes into the statement. */
function useOf(chat) {
  if (exchanges(chat, rows).length) uses.set(chat, { why: "", check: "", purposes: new Set(), ...left.get(chat), on: true, before: undefined });
}

function drawStatus() {
  const f = facts(work());
  say(shown.example ? "" : !chats.length ? t.waitChats : !doc ? t.waitDoc : GROUPS.map((group) => `${nameOfGroup(group)}: ${f[group].toLocaleString(language)}`).join(", "));
}

// ---- the marked text ----

const GROUPS = [...FROM_AI, "rest"];
const groupOf = (label) => (FROM_AI.includes(label) ? label : "rest");
const nameOfGroup = (group) => t[group === "rest" ? "none" : group];

function drawText() {
  let i = 0;
  $("sheet").replaceChildren(...shown.list.map((list) => el("p", { dir: "auto" }, ...list.flatMap((text) => {
    const label = labelOf(rows[i]), group = groupOf(label);
    const span = el("span", { className: label, textContent: text });
    span.dataset.i = i++;
    if (group !== "rest") Object.assign(span, { tabIndex: 0, role: "button", title: t[label] });
    return [span, /[。！？」』）]$/.test(text) ? "" : " "];
  }))));
  drawTabs();
}

function drawTabs() {
  const f = facts(work());
  $("tabs").replaceChildren(...GROUPS.map((group) => {
    const button = el("button", { onclick: () => jump(group) }, el("b", { textContent: f[group].toLocaleString(language) }), nameOfGroup(group));
    button.style.background = `var(--${group})`;
    return button;
  }));
  $("tabs").hidden = !f.all || !shown.chats.length;
}

/** Opens the next sentence of a group, after the one that is open now. */
function jump(group) {
  const open = $("note") ? +$("note").dataset.i : -1;
  const list = rows.map((r, i) => i).filter((i) => labelOf(rows[i]) !== "short" && groupOf(labelOf(rows[i])) === group);
  if (list.length) openNote(list.find((i) => i > open) ?? list[0], true);
}

function openNote(i, scroll) {
  $("note")?.remove();
  for (const old of $("sheet").querySelectorAll(".at")) old.classList.remove("at");
  const row = rows[i], label = labelOf(row), span = $("sheet").querySelector(`[data-i="${i}"]`);
  span.className = `${label} at`;
  const list = el("dl");
  const add = (name, text) => text && list.append(el("div", {}, el("dt", { textContent: name }), el("dd", { dir: "auto", textContent: text })));
  const inside = (name, { chat, m }) => add(name, closest(row.text, chat.messages[m].text));
  const from = ({ chat, m }) => add(t.from, [chat.title || t.untitled, latin(chat.tool, language), chat.messages[m].time > 0 && new Date(chat.messages[m].time).toLocaleDateString(language, { dateStyle: "long" })].filter(Boolean).join(", "));
  if (label !== "none") {
    if (row.origin) { inside(t.inAnswer, row.origin); from(row.origin); }
    if (row.own) inside(t.inMine, row.own);
    if (row.ref) inside(t.inAnswer, row.ref);
    const ref = label === "own" ? row.own : row.ref;
    if (ref) from(ref);
  }
  const pick = (value) => el("button", {
    textContent: t[value], ariaPressed: String(value === label),
    onclick: () => {
      row.hand = value === row.label ? undefined : value;
      for (const chat of new Set([row.ref, row.origin, row.own].filter(Boolean).map((r) => r.chat))) {
        const use = uses.get(chat);
        if (use) Object.assign(use, { on: use.idea || ((use.on || FROM_AI.includes(value)) && exchanges(chat, rows).length > 0), before: undefined });
        else useOf(chat);
      }
      drawAgain();
      openNote(i);
    },
  });
  const choices = [...(row.ref ? FROM_AI : []), row.label === "own" ? "own" : "none"];
  const shut = () => { note.remove(); span.classList.remove("at"); span.focus(); };
  const note = el("div", { id: "note", tabIndex: -1, role: "group", ariaLabel: t[label], onkeydown: (e) => { if (e.key === "Escape") shut(); } }, el("div", { textContent: t[label] + (row.hand ? ` (${t.byHandMark})` : "") }), list,
    el("div", { className: "row" }, ...(label === "short" ? [] : [t.wrong, ...choices.map(pick)]), el("button", { textContent: t.close, onclick: shut })));
  note.dataset.i = i;
  note.style.borderColor = `var(--${groupOf(label)})`;
  span.closest("p").after(note);
  if (groupOf(label) === "rest") span.tabIndex = -1; // so that the focus can come back to it
  note.focus({ preventScroll: true });
  if (scroll) $("sheet").scrollTo({ top: span.offsetTop - 60, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
}

// ---- the chats ----

function drawChats() {
  const size = new Map(shown.chats.filter((c) => uses.has(c)).map((c) => [c, rows.filter((r) => traced(r, c)).length]));
  const list = [...size.keys()].sort((a, b) => size.get(b) - size.get(a));
  $("used").replaceChildren(...(list.length ? list.map(drawChat) : [el("p", { className: "chat soft", textContent: t.noChats })]));
}

/** Sentences that the comparison or the person linked to this chat. */
const traced = (row, chat) => row.ref?.chat === chat && (groupOf(row.label) !== "rest" || groupOf(labelOf(row)) !== "rest");

const dateOf = (chat) => {
  const time = chat.messages.find((m) => m.time > 0)?.time;
  return time ? new Date(time).toLocaleDateString(language, { dateStyle: "medium" }) : "";
};

function drawChat(chat) {
  const use = uses.get(chat), its = exchanges(chat, rows).flatMap((x) => x.rows);
  const counts = [...FROM_AI, "own"].map((label) => [label, its.filter((r) => labelIn(r, chat) === label)]).filter(([, l]) => l.length).map(([label, l]) => {
    const button = el("button", { className: "count", textContent: `${t[label]}: ${l.length.toLocaleString(language)}`, onclick: () => { $("work").scrollIntoView(); openNote(rows.indexOf(l[0]), true); } });
    button.style.background = `var(--${groupOf(label)})`;
    return button;
  });
  const found = rows.filter((r) => traced(r, chat));
  const sent = [...new Set(prompts(chat, rows))]; // the Word file holds them in full, so the person can read them here first
  const box = el("div", { className: `chat${use.on ? "" : " off"}` });
  // Taking a chat out means that its matches are chance: its sentences lose their label too.
  const id = shown.chats.indexOf(chat);
  const tick = el("input", { id: `use-${id}`, type: "checkbox", checked: use.on, onchange: (e) => {
    use.on = e.target.checked;
    if (!use.on) use.before = new Map(found.map((r) => [r, r.hand]));
    for (const r of new Set([...found, ...(use.before?.keys() ?? [])])) r.hand = !use.on ? "none" : use.before ? use.before.get(r) : r.hand;
    if (use.on && !exchanges(chat, rows).length) use.idea = true; // used, although every match was chance
    drawAgain();
  } });
  const area = (name, key) => el("label", {}, name, el("textarea", { dir: "auto", value: use[key], required: key === "why", oninput: (e) => { use[key] = e.target.value; drawPaper(); } }));
  const given = found.filter((r) => r.label !== "polished");
  const mine = given.length && el("label", { className: "tick" }, el("input", {
    id: `mine-${id}`, type: "checkbox", checked: given.every((r) => r.hand === "polished"),
    onchange: (e) => { for (const r of given) r.hand = e.target.checked ? "polished" : undefined; use.purposes.add("language"); drawAgain(); },
  }), t.mineAll);
  box.append(
    el("div", {}, el("label", { className: "tick" }, tick, el("span", {}, el("h3", { dir: "auto", textContent: chat.title || t.untitled }), el("span", { className: "soft", textContent: [latin(chat.tool, language), dateOf(chat)].filter(Boolean).join(", ") }))), el("div", { className: "counts" }, ...counts),
      its.length === 1 && ["edited", "own"].includes(labelIn(its[0], chat)) ? el("p", { className: "small", textContent: t.single }) : null),
    el("div", { className: "fields", role: "group", ariaLabel: chat.title || t.untitled },
      chat.files.length && its.some((r) => labelOf(r) !== "own") ? el("p", { className: "warn", textContent: fill(t.files, { names: chat.files.join(", ") }) }) : null,
      el("div", {}, t.fPurpose, chips(use.purposes, drawPaper)), area(t.fWhy, "why"), area(t.fCheck, "check"), mine || null,
      sent.length ? el("details", {}, el("summary", { textContent: `${t.logPrompt}: ${sent.length.toLocaleString(language)}` }), ...sent.map((text) => el("p", { dir: "auto", textContent: text }))) : null));
  return box;
}

function chips(set, changed) {
  return el("div", { className: "chips" }, ...Object.entries(t.purposes).map(([key, name]) => el("button", {
    type: "button", textContent: name, ariaPressed: String(set.has(key)),
    onclick: (e) => { set.has(key) ? set.delete(key) : set.add(key); e.target.ariaPressed = String(set.has(key)); changed(); },
  })));
}

function drawSearch() {
  const word = $("search").value.trim().toLocaleLowerCase(language), MAX = 40;
  $("find").hidden = !shown.chats.length;
  if (word.length < 2) return $("found").replaceChildren();
  const list = shown.chats.filter((c) => !exchanges(c, rows).length && (c.title.toLocaleLowerCase(language).includes(word) || c.messages.some((m) => m.text.toLocaleLowerCase(language).includes(word))));
  $("found").replaceChildren(...list.slice(0, MAX).map((chat) => el("label", { className: "tick" }, el("input", {
    type: "checkbox", checked: Boolean(uses.get(chat)),
    onchange: (e) => { e.target.checked ? uses.set(chat, { on: true, idea: true, purposes: new Set(), why: "", check: "" }) : uses.delete(chat); drawChats(); drawEnd(); },
  }), el("span", {}, chat.title || t.untitled, el("span", { className: "soft", textContent: ` (${[latin(chat.tool, language), dateOf(chat)].filter(Boolean).join(", ")})` })))),
  list.length ? "" : t.findNone, list.length > MAX ? fill(t.findMore, { n: list.length - MAX }, language) : "");
}

// ---- the statement ----

function drawEnd() {
  $("models").replaceChildren(...facts(work()).tools.map(({ tool, models }) => el("label", {}, `${tool}: ${t.otherModel}`,
    el("input", { value: models, required: true, oninput: (e) => { answers.models[tool] = e.target.value.trim(); drawPaper(); } }))));
  const set = new Set(answers.notFor);
  $("not-for").replaceWith(Object.assign(chips(set, () => { answers.notFor = [...set]; drawPaper(); }), { id: "not-for" }));
  drawPaper();
}

function drawPaper() {
  const marked = (text) => pieces(text).map((part) => (part.fill ? el("mark", { textContent: part.text }) : part.text));
  $("paper").replaceChildren(el("h3", { textContent: t.sTitle }), ...shortStatement(work()).map((p) => el("p", {}, ...marked(p))));
  const n = blanks(work());
  $("blanks").textContent = n ? fill(t.blanks, { n }, language) : t.noBlanks;
  $("said").textContent = "";
}

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  el("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// ---- everything together ----

function drawAgain() {
  const at = document.activeElement?.id;
  drawText(); drawChats(); drawEnd();
  if (at && document.activeElement?.id !== at) $(at)?.focus({ preventScroll: true });
}

function draw() {
  Object.assign(document.documentElement, { lang: language, dir: isRtl(language) ? "rtl" : "ltr" });
  document.title = `${t.sTitle} – ${t.title}`; // says in a search result what the page does
  $("language").value = language;
  $("language").ariaLabel = t.language;
  $("unchecked").hidden = CHECKED.includes(language);
  for (const node of document.querySelectorAll("[data-t]")) node.textContent = t[node.dataset.t];
  for (const node of document.querySelectorAll("[data-p]")) node.placeholder = t[node.dataset.p];
  $("sample").hidden = !shown.example;
  $("doc-in").hidden = Boolean(doc);
  $("doc-loaded").hidden = !doc;
  if (doc) $("doc-loaded").firstChild.textContent = `${doc.name || t.docTitle} (${fill(t.nSentences, { n: doc.list.flat().length }, language)})`;
  $("chats-loaded").hidden = !chats.length;
  $("chats-loaded").firstChild.textContent = `${latin([...new Set(chats.map((c) => c.tool))].join(", "), language)} (${fill(t.nChats, { n: chats.length }, language)})`;
  $("chats").hidden = $("end").hidden = !rows.length || !shown.chats.length;
  $("sheet").hidden = !rows.length;
  drawAgain();
  drawSearch();
}

const byName = Object.keys(WORDS).map((code) => [nameOf(code), code]).sort(([a], [b]) => a.localeCompare(b, "en"));
$("language").append(...byName.map(([name, value]) => el("option", { value, textContent: name, lang: value })));
$("language").onchange = (e) => {
  language = e.target.value;
  t = WORDS[language];
  try { localStorage.setItem(KEY, language); } catch { /* the choice then lasts as long as the page is open */ }
  if (shown.example) return update();
  drawStatus();
  draw();
};
$("doc-file").onchange = $("chat-file").onchange = (e) => { take([...e.target.files]); e.target.value = ""; };
$("doc-paste").onchange = (e) => {
  if (e.target.value.trim()) { doc = { list: paragraphs(e.target.value) }; e.target.value = ""; update(); }
};
$("doc-paste").onpaste = (e) => setTimeout(() => e.target.onchange({ target: e.target }));
$("doc-loaded").lastChild.onclick = async () => { doc = null; await update(); $("doc-file").focus(); };
$("chats-loaded").lastChild.onclick = async () => { chats = []; uses = new Map(); answers.models = {}; await update(); $("chat-file").focus(); };
$("other-form").onsubmit = (e) => {
  e.preventDefault();
  const [tool, model, date, prompt, answer] = ["tool", "model", "date", "prompt", "answer"].map((k) => $(`other-${k}`).value.trim());
  const time = date ? new Date(`${date}T00:00`).getTime() : 0; // without a time, the answer counts as the older text
  const me = { role: "me", text: prompt, time };
  chats.push({ id: `${tool} ${Date.now()}`, tool, title: prompt.split("\n")[0].slice(0, 80), url: "", files: [], typed: true, messages: [...(prompt ? [me] : []), { role: "ai", text: answer, time, model, prompt: prompt ? me : undefined }] });
  $("other-prompt").value = $("other-answer").value = "";
  update();
};
addEventListener("dragover", (e) => { e.preventDefault(); for (const d of document.querySelectorAll(".drop")) d.classList.add("over"); });
for (const name of ["dragleave", "drop"]) addEventListener(name, (e) => { if (name === "drop" || !e.relatedTarget) for (const d of document.querySelectorAll(".drop")) d.classList.remove("over"); });
addEventListener("drop", (e) => { e.preventDefault(); take([...e.dataTransfer.files]); });
$("sheet").onclick = (e) => { const span = e.target.closest("[data-i]:not(#note)"); if (span) openNote(+span.dataset.i); };
$("sheet").onkeydown = (e) => { if (/^( |Enter)$/.test(e.key) && e.target.matches("span[data-i]")) { e.preventDefault(); openNote(+e.target.dataset.i); } };
$("search").oninput = drawSearch;
$("check").oninput = (e) => { answers.check = e.target.value; drawPaper(); };
$("download").onclick = () => { save(writeDocx(wordDocument(work()), language), "ai-use-statement.docx"); $("said").textContent = t.saved; };
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText([t.sTitle, ...shortStatement(work()).map((p) => pieces(p).map((x) => x.text).join(""))].join("\n\n"));
    $("said").textContent = t.done;
  } catch { $("said").textContent = t.copyFail; }
};
addEventListener("beforeunload", (e) => { if (doc && chats.length) e.preventDefault(); });
update();
new DecompressionStream("deflate-raw"); // stops here in a browser that cannot open a .docx or a .zip
$("old").remove();
