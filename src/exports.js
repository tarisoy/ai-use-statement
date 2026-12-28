// Reads the data exports of ChatGPT and Claude into one shape:
// {id, tool, title, url, files: [names], messages: [{role: "me"|"ai", text, time (ms), model, prompt}]}
// `prompt` is the message that an answer replies to; `files` are uploads whose content is not in the export.
import { unzip } from "./zip.js";

// Thinking, searches, code that ran and its results. A type that is not known is read: better one text too many than an answer missed.
const NOT_SAID = /^(thoughts|reasoning_recap|code|execution_output|computer_output|tether_\w+|system_error|model_editable_context|user_editable_context)$/;
const CONVERSATIONS = /(^|\/)conversations(-\d+)?\.json$/i;

/** Chats of one dropped file; `null` if it is no export. */
export async function readExport(file, pause = () => {}) {
  let sources = [file];
  if (/\.zip$/i.test(file.name)) sources = (await unzip(file)).filter((f) => CONVERSATIONS.test(f.name));
  else if (!/\.json$/i.test(file.name)) return null;
  const chats = [];
  for (const source of sources) {
    await pause();
    const data = JSON.parse(await source.text());
    for (const c of Array.isArray(data) ? data : [data]) {
      if (c?.mapping) chats.push(chatgpt(c));
      else if (c?.chat_messages) chats.push(claude(c));
    }
  }
  return chats.length ? chats.filter((c) => c.messages.length) : null;
}

/** Texts inside a tool call (canvas, artifact, document). What it replaces is left out. */
function texts(value, key) {
  if (typeof value === "string") return /^(pattern|old_str|old_string|old_text)$/.test(key) ? [] : [value];
  return value && typeof value === "object" ? Object.entries(value).flatMap(([k, v]) => texts(v, k)) : [];
}

function parsed(text) {
  try { return texts(JSON.parse(text)).join("\n"); } catch { return text; } // an unfinished canvas is not valid JSON
}

function chatgpt(c) {
  const messages = [], files = new Set(), kept = new Map();
  for (const [id, { message: m }] of Object.entries(c.mapping)) {
    const role = { user: "me", assistant: "ai" }[m?.author?.role];
    if (!role || m.metadata?.is_visually_hidden_from_conversation) continue;
    const names = (m.metadata?.attachments || []).map((f) => f.name);
    for (const name of names) files.add(name);
    const canvas = /^canmore\./.test(m.recipient);
    if (role === "ai" && !canvas && (m.recipient || "all") !== "all") continue; // a search or a script
    const { content_type: type, parts, text = "", ...others } = m.content || {};
    if (NOT_SAID.test(type) && !canvas) continue;
    const said = [...(parts || []).map((p) => (typeof p === "string" ? p : p?.text || "")), text].filter(Boolean);
    const raw = (said.length || /^(text|multimodal_text)$/.test(type) ? said : texts(others)).join("\n");
    const clean = (canvas ? parsed(raw) : raw).replace(/\ue200.*?\ue201|【[^】]*】/gs, "").trim(); // source marks
    if (!clean) {
      if (role === "me" && names.length) kept.set(id, { role, text: names.join(", ") }); // a file without a word is a prompt too
      continue;
    }
    const message = { role, text: clean, time: 1000 * (m.create_time || c.create_time || 0) };
    if (role === "ai") message.model = m.metadata?.model_slug || c.default_model_slug || "";
    messages.push(message);
    kept.set(id, message);
  }
  for (const [id, message] of kept) {
    if (message.role !== "ai") continue;
    const seen = new Set();
    for (let at = c.mapping[id].parent; at && !message.prompt && !seen.has(at); at = c.mapping[at]?.parent) {
      if (kept.get(at)?.role === "me") message.prompt = kept.get(at);
      seen.add(at);
    }
  }
  const id = c.conversation_id || c.id;
  return chat("ChatGPT", id, c.title, `https://chatgpt.com/c/${id}`, files, messages);
}

function claude(c) {
  const messages = [], files = new Set();
  let prompt;
  for (const m of c.chat_messages) {
    const role = m.sender === "human" ? "me" : "ai", time = Date.parse(m.created_at || c.created_at);
    const parts = (m.content || []).flatMap((p) => (p.type === "text" ? [p.text] : p.type === "tool_use" ? texts(p.input) : /^(thinking|redacted_thinking|tool_result|token_budget|flag|image)$/.test(p.type) ? [] : [p.text ?? ""]));
    const text = (parts.join("\n") || m.text || "").trim();
    for (const f of m.files || []) files.add(f.file_name);
    for (const f of m.attachments || []) {
      if (f.extracted_content) messages.push({ role: "me", text: f.extracted_content, time, file: f.file_name });
      else files.add(f.file_name);
    }
    if (!text) { // a file or a long paste without a word is a prompt too
      const sent = [...(m.attachments || []), ...(m.files || [])].map((f) => f.extracted_content || f.file_name).filter(Boolean).join("\n");
      if (role === "me" && sent) prompt = { role, text: sent, time };
      continue;
    }
    const message = { role, text, time };
    if (role === "me") prompt = message;
    else Object.assign(message, { model: m.model || c.model || "", prompt });
    messages.push(message);
  }
  return chat("Claude", c.uuid, c.name, `https://claude.ai/chat/${c.uuid}`, files, messages);
}

function chat(tool, id, title, url, files, messages) {
  for (const m of messages) if (!(Math.abs(m.time) <= 8.64e15)) m.time = 0; // no date, or one that no calendar has
  messages.sort((x, y) => x.time - y.time);
  // Without an id, two chats are the same only if they say the same: otherwise all but one would be dropped.
  return { id: `${tool} ${id || JSON.stringify([title, messages])}`, tool, title: title || "", url: id ? url : "", files: [...files].filter(Boolean), messages };
}
