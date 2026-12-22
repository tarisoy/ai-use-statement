// The languages of the page, and which one a visitor sees first.
import { ar } from "./languages/ar.js";
import { bg } from "./languages/bg.js";
import { bn } from "./languages/bn.js";
import { cs } from "./languages/cs.js";
import { da } from "./languages/da.js";
import { de } from "./languages/de.js";
import { el } from "./languages/el.js";
import { en } from "./languages/en.js";
import { es } from "./languages/es.js";
import { fa } from "./languages/fa.js";
import { fi } from "./languages/fi.js";
import { fil } from "./languages/fil.js";
import { fr } from "./languages/fr.js";
import { he } from "./languages/he.js";
import { hi } from "./languages/hi.js";
import { hr } from "./languages/hr.js";
import { hu } from "./languages/hu.js";
import { id } from "./languages/id.js";
import { it } from "./languages/it.js";
import { ja } from "./languages/ja.js";
import { ko } from "./languages/ko.js";
import { ms } from "./languages/ms.js";
import { nb } from "./languages/nb.js";
import { nl } from "./languages/nl.js";
import { pl } from "./languages/pl.js";
import { pt } from "./languages/pt.js";
import { ro } from "./languages/ro.js";
import { ru } from "./languages/ru.js";
import { sk } from "./languages/sk.js";
import { sr } from "./languages/sr.js";
import { sv } from "./languages/sv.js";
import { sw } from "./languages/sw.js";
import { ta } from "./languages/ta.js";
import { th } from "./languages/th.js";
import { tr } from "./languages/tr.js";
import { uk } from "./languages/uk.js";
import { ur } from "./languages/ur.js";
import { vi } from "./languages/vi.js";
import { zh } from "./languages/zh.js";
import { zhTW } from "./languages/zh-TW.js";

export const WORDS = { ar, bg, bn, cs, da, de, el, en, es, fa, fi, fil, fr, he, hi, hr, hu, id, it, ja, ko, ms, nb, nl, pl, pt, ro, ru, sk, sr, sv, sw, ta, th, tr, uk, ur, vi, zh, "zh-TW": zhTW };
export const CHECKED = ["en", "tr"]; // the others are translations that no native speaker has read yet

// Places where most people read this language. A visitor whose browser is set to English, as many are from the start,
// gets it too. Left out: places where universities mostly work in English, or where the choice is not clear.
const PLACES = {
  ar: "Cairo Algiers Casablanca Tunis Tripoli Khartoum Riyadh Baghdad Amman Damascus Aden Gaza Hebron Muscat",
  bg: "Sofia", bn: "Dhaka", cs: "Prague", da: "Copenhagen", de: "Berlin Vienna Busingen", el: "Athens Nicosia",
  es: "Madrid Canary Ceuta Mexico_City Monterrey Tijuana Cancun Merida Chihuahua Hermosillo Mazatlan Bogota Lima Santiago Caracas Buenos_Aires Cordoba Mendoza Guayaquil La_Paz Montevideo Asuncion Costa_Rica Guatemala El_Salvador Tegucigalpa Managua Panama Havana Santo_Domingo",
  fa: "Tehran Kabul", fi: "Helsinki", fr: "Paris Abidjan Dakar Bamako Ouagadougou Niamey Libreville Reunion Martinique Guadeloupe",
  he: "Jerusalem Tel_Aviv", hr: "Zagreb", hu: "Budapest", id: "Jakarta Pontianak Makassar Jayapura", it: "Rome", ja: "Tokyo", ko: "Seoul", nb: "Oslo", nl: "Amsterdam", pl: "Warsaw",
  pt: "Lisbon Madeira Azores Sao_Paulo Bahia Fortaleza Recife Belem Manaus Cuiaba Campo_Grande Porto_Velho Maceio Araguaina Santarem Boa_Vista Rio_Branco Luanda Maputo",
  ro: "Bucharest Chisinau", ru: "Moscow Kaliningrad Samara Volgograd Saratov Ulyanovsk Yekaterinburg Omsk Novosibirsk Barnaul Tomsk Krasnoyarsk Irkutsk Chita Yakutsk Vladivostok Sakhalin Magadan Kamchatka",
  sk: "Bratislava", sr: "Belgrade", sv: "Stockholm", sw: "Dar_es_Salaam", th: "Bangkok", tr: "Istanbul", uk: "Kyiv Kiev", vi: "Ho_Chi_Minh Saigon", zh: "Shanghai Urumqi", "zh-TW": "Taipei",
};
const SAME = { no: "nb", nn: "nb", tl: "fil", iw: "he", in: "id", bs: "hr" };

function known(tag) {
  const [language, ...rest] = tag.split("-");
  if (language === "zh") return /Hant|TW|HK|MO/.test(rest.join()) ? "zh-TW" : "zh";
  const code = SAME[language] || language;
  return code in WORDS ? code : undefined;
}

/** languages: the browser's list, best first. zone: the computer's time zone, such as "Europe/Istanbul". */
export function firstLanguage(languages, zone = "") {
  const code = languages.map(known).find(Boolean) || "en";
  if (code !== "en") return code;
  const place = zone.split("/").pop();
  return Object.keys(PLACES).find((c) => PLACES[c].split(" ").includes(place)) || "en";
}

const locale = (code) => new Intl.Locale(code).maximize();
export const isRtl = (code) => ["Arab", "Hebr"].includes(locale(code).script);
/** A Latin name inside a text that runs from right to left: two invisible marks keep what follows on its own side. */
export const latin = (name, code) => (isRtl(code) ? `${name}\u200e\u200f` : name);
/** "de" → "de-DE", "zh" → "zh-CN" */
export const withRegion = (code) => `${locale(code).language}-${locale(code).region}`;
export const scriptOf = (code) => locale(code).script;

/** The name of a language in that language, with a capital. */
export function nameOf(code) {
  const tag = code.startsWith("zh") ? `zh-${scriptOf(code)}` : code;
  const name = new Intl.DisplayNames([tag], { type: "language" }).of(tag);
  return name[0].toLocaleUpperCase(code) + name.slice(1);
}
