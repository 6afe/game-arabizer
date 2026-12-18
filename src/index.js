/**
 * game-arabizer
 * AI-powered Arabic localization pipeline for games.
 *
 * Scope, honestly: this tool localizes games through their localization /
 * text files — the legitimate, supported path used by professional
 * localization teams. It does NOT inject into, patch, or modify running
 * game processes, and it must not be used to circumvent anti-cheat systems
 * or a game's terms of service. See docs/LIVE-OVERLAY.md for the
 * experimental OCR-overlay concept and its limitations.
 */

import {
  DIALECTS, DIALECT_IDS, DIALECT_HIERARCHY, resolveDialect, getDialect, dialectPrompt,
  detectDialect, dialectQaFlags, isUiKey,
} from "./dialects.js";

export {
  DIALECTS, DIALECT_IDS, DIALECT_HIERARCHY, resolveDialect, getDialect, dialectPrompt,
  detectDialect, dialectQaFlags, isUiKey,
};

export const version = "1.4.0";

function assertString(value, name = "text") {
  if (typeof value !== "string") throw new TypeError(`${name} must be a string`);
  return value;
}

/* ------------------------------------------------------------------ */
/* Format detection                                                    */
/* ------------------------------------------------------------------ */

/**
 * Guess a localization format from a filename (and optionally content).
 * Returns one of: json, rpgmaker, csv, godot, po, yaml, renpy, xml
 * (Android strings.xml), xliff (XLIFF 1.2/2.x, incl. Unity Localization
 * exports), properties (Java .properties), ini.
 */
export function detectFormat(filename = "", content = "") {
  const name = String(filename).toLowerCase();
  if (name.endsWith(".po") || name.endsWith(".pot")) return "po";
  if (name.endsWith(".xlf") || name.endsWith(".xliff")) return "xliff";
  if (name.endsWith(".xml")) return "xml";
  if (name.endsWith(".properties")) return "properties";
  if (name.endsWith(".ini")) return "ini";
  if (name.endsWith(".rpy")) return "renpy";
  if (name.endsWith(".yaml") || name.endsWith(".yml")) return "yaml";
  if (name.endsWith(".csv")) {
    const firstLine = String(content).split(/\r?\n/, 1)[0] ?? "";
    // Godot translation CSVs start with a "keys" column followed by locales.
    if (/^\s*keys\s*,/i.test(firstLine)) return "godot";
    return "csv";
  }
  if (name.endsWith(".json")) {
    // RPG Maker MV/MZ data files are JSON with characteristic names.
    if (/(actors|items|weapons|armors|skills|enemies|states|system|map\d+)\.json$/i.test(name)) {
      return "rpgmaker";
    }
    return "json";
  }
  throw new TypeError(`Cannot detect localization format from "${filename}"`);
}

/* ------------------------------------------------------------------ */
/* CSV parsing (RFC 4180 subset)                                       */
/* ------------------------------------------------------------------ */

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const src = assertString(text, "csv").replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field); field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function csvEscape(value) {
  const s = String(value ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function stringifyCsv(rows) {
  return rows.map((r) => r.map(csvEscape).join(",")).join("\n") + "\n";
}

/* ------------------------------------------------------------------ */
/* Extraction                                                          */
/* ------------------------------------------------------------------ */

function walkJson(node, path, entries) {
  if (typeof node === "string") {
    if (node.trim()) entries.push({ key: path, source: node });
    return;
  }
  if (Array.isArray(node)) {
    node.forEach((item, i) => walkJson(item, `${path}[${i}]`, entries));
    return;
  }
  if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      walkJson(v, path ? `${path}.${k}` : k, entries);
    }
  }
}

function extractJson(content) {
  const data = typeof content === "string" ? JSON.parse(content) : content;
  const entries = [];
  walkJson(data, "", entries);
  return entries;
}

function extractCsv(content) {
  const rows = parseCsv(content);
  if (!rows.length) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const keyIdx = Math.max(0, header.indexOf("key"));
  let sourceIdx = header.findIndex((h) => ["source", "en", "english", "text"].includes(h));
  if (sourceIdx === -1) sourceIdx = keyIdx === 0 ? 1 : 0;
  let targetIdx = header.findIndex((h) => ["target", "ar", "arabic", "translation"].includes(h));
  const entries = [];
  for (const row of rows.slice(1)) {
    const source = row[sourceIdx] ?? "";
    if (!source.trim()) continue;
    const entry = { key: row[keyIdx] ?? "", source };
    if (targetIdx !== -1 && row[targetIdx]) entry.target = row[targetIdx];
    const ctxIdx = header.indexOf("context");
    if (ctxIdx !== -1 && row[ctxIdx]) entry.context = row[ctxIdx];
    entries.push(entry);
  }
  return entries;
}

function extractGodot(content) {
  const rows = parseCsv(content);
  if (!rows.length) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const keyIdx = Math.max(0, header.indexOf("keys"));
  let sourceIdx = header.indexOf("en");
  if (sourceIdx === -1) sourceIdx = keyIdx === 0 ? 1 : 0;
  const arIdx = header.indexOf("ar");
  const entries = [];
  for (const row of rows.slice(1)) {
    const source = row[sourceIdx] ?? "";
    if (!source.trim()) continue;
    const entry = { key: row[keyIdx] ?? "", source };
    if (arIdx !== -1 && row[arIdx]) entry.target = row[arIdx];
    entries.push(entry);
  }
  return entries;
}

function poUnquote(line) {
  const m = line.match(/"((?:[^"\\]|\\.)*)"\s*$/);
  if (!m) return "";
  return m[1]
    .replace(/\\n/g, "\n").replace(/\\t/g, "\t")
    .replace(/\\"/g, '"').replace(/\\\\/g, "\\");
}

function extractPo(content) {
  const entries = [];
  let msgid = null;
  let msgstr = null;
  let mode = null;
  let context = null;
  const flush = () => {
    if (msgid) {
      const entry = { key: msgid, source: msgid };
      if (msgstr) entry.target = msgstr;
      if (context) entry.context = context;
      entries.push(entry);
    }
    msgid = null; msgstr = null; mode = null; context = null;
  };
  for (const raw of assertString(content).split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("#.")) { context = line.slice(2).trim(); continue; }
    if (line.startsWith("#")) continue;
    if (line.startsWith("msgid ")) {
      const pendingContext = context;
      flush();
      context = pendingContext;
      msgid = poUnquote(line);
      mode = "id";
    }
    else if (line.startsWith("msgstr ")) { msgstr = poUnquote(line); mode = "str"; }
    else if (line.startsWith('"')) {
      if (mode === "id") msgid += poUnquote(line);
      else if (mode === "str") msgstr += poUnquote(line);
    } else if (line === "") flush();
  }
  flush();
  return entries;
}

function extractYaml(content) {
  // Simple subset: nested maps by indentation, scalar string values.
  const entries = [];
  const stack = []; // {indent, key}
  for (const raw of assertString(content).split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    const indent = raw.length - raw.trimStart().length;
    const m = raw.trim().match(/^([^:#][^:]*):\s*(.*)$/);
    if (!m) continue;
    const key = m[1].trim().replace(/^["']|["']$/g, "");
    let value = m[2].trim();
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    if (!value) { stack.push({ indent, key }); continue; }
    value = value.replace(/^["']|["']$/g, "");
    const path = [...stack.map((s) => s.key), key].join(".");
    if (value.trim()) entries.push({ key: path, source: value });
  }
  return entries;
}

function extractRenpy(content) {
  const entries = [];
  const lines = assertString(content).split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    // Dialogue:  e "Hello!"   or narration:  "Hello!"
    // Also menu choices and old/new translation strings.
    const m = line.match(/^(?:(\w+)\s+)?"((?:[^"\\]|\\.)*)"\s*:?\s*(?:#.*)?$/);
    if (!m) return;
    const text = m[2].replace(/\\"/g, '"').replace(/\\n/g, "\n");
    if (!text.trim()) return;
    const entry = { key: `line:${i + 1}`, source: text };
    if (m[1] && m[1] !== "old" && m[1] !== "new") entry.context = `speaker:${m[1]}`;
    entries.push(entry);
  });
  return entries;
}


/* Android strings.xml + Java .properties / INI */

/* XLIFF 1.2 / 2.x (Unity Localization, Unreal, Weblate, CAT tools) */

const XLF_BARE_AMP = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g;

/** Inline tags (<g>, <x/>, <ph>, <pc>…) are kept verbatim as text so the
 *  placeholder protection treats them as untouchable. */
function xlfEscape(text) {
  return String(text)
    .replace(XLF_BARE_AMP, "&amp;")
    .replace(/<(?!\/?[A-Za-z][^<>]*>)/g, "&lt;");
}

function xlfUnits(src) {
  const units = [];
  // XLIFF 1.2
  for (const m of src.matchAll(/<trans-unit\b([^>]*)>([\s\S]*?)<\/trans-unit>/g)) {
    const id = m[1].match(/\bid="([^"]*)"/)?.[1];
    if (!id || /\btranslate="no"/.test(m[1])) continue;
    const s = m[2].match(/<source\b[^>]*>([\s\S]*?)<\/source>/);
    if (!s) continue;
    const t = m[2].match(/<target\b[^>]*>([\s\S]*?)<\/target>/);
    const note = m[2].match(/<note\b[^>]*>([\s\S]*?)<\/note>/)?.[1];
    units.push({ key: id, source: s[1].trim(), target: t?.[1].trim(), context: note?.trim() });
  }
  // XLIFF 2.x: <unit id><segment><source/><target/></segment></unit>
  for (const um of src.matchAll(/<unit\b([^>]*)>([\s\S]*?)<\/unit>/g)) {
    const id = um[1].match(/\bid="([^"]*)"/)?.[1];
    if (!id || /\btranslate="no"/.test(um[1])) continue;
    const note = um[2].match(/<note\b[^>]*>([\s\S]*?)<\/note>/)?.[1];
    const segs = [...um[2].matchAll(/<segment\b[^>]*>([\s\S]*?)<\/segment>/g)];
    segs.forEach((sm, i) => {
      const s = sm[1].match(/<source\b[^>]*>([\s\S]*?)<\/source>/);
      if (!s) return;
      const t = sm[1].match(/<target\b[^>]*>([\s\S]*?)<\/target>/);
      units.push({ key: segs.length > 1 ? `${id}#${i}` : id, source: s[1].trim(),
        target: t?.[1].trim(), context: note?.trim() });
    });
  }
  return units;
}

function extractXliff(content) {
  const entries = [];
  for (const u of xlfUnits(assertString(content))) {
    if (!u.source) continue;
    const e = { key: u.key, source: u.source };
    if (u.target) e.target = u.target;
    if (u.context) e.context = u.context;
    entries.push(e);
  }
  return entries;
}

function applyXliff(content, map) {
  let out = assertString(content);
  const put = (inner, value, state) => {
    const t = `<target${state}>${xlfEscape(value)}</target>`;
    return /<target\b[^>]*>[\s\S]*?<\/target>/.test(inner)
      ? inner.replace(/<target\b[^>]*>[\s\S]*?<\/target>/, () => t)
      : inner.replace(/(<\/source>)/, (m) => m + t);
  };
  out = out.replace(/(<trans-unit\b([^>]*)>)([\s\S]*?)(<\/trans-unit>)/g, (whole, open, attrs, inner, close) => {
    const id = attrs.match(/\bid="([^"]*)"/)?.[1];
    const value = id ? map.get(id) : undefined;
    return value ? open + put(inner, value, ' state="translated"') + close : whole;
  });
  out = out.replace(/(<unit\b([^>]*)>)([\s\S]*?)(<\/unit>)/g, (whole, open, attrs, inner, close) => {
    const id = attrs.match(/\bid="([^"]*)"/)?.[1];
    if (!id) return whole;
    let i = 0;
    const total = (inner.match(/<segment\b/g) ?? []).length;
    const next = inner.replace(/(<segment\b[^>]*>)([\s\S]*?)(<\/segment>)/g, (sw, so, si, sc) => {
      const value = map.get(total > 1 ? `${id}#${i}` : id);
      i++;
      return value ? so + put(si, value, "") + sc : sw;
    });
    return open + next + close;
  });
  // declare the target language when the file does not yet
  out = out.replace(/<file\b([^>]*)>/, (w, a) =>
    /source-language=/.test(a) && !/target-language=/.test(a) // 1.2 only
      ? `<file${a} target-language="ar">` : w);
  out = out.replace(/<xliff\b([^>]*\bversion="2[^"]*"[^>]*)>/, (w, a) =>
    /trgLang=/.test(a) ? w : `<xliff${a} trgLang="ar">`);
  return out;
}

function xmlUnescape(text) {
  return text
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&")
    // Android string escapes
    .replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\n/g, "\n")
    .replace(/\\t/g, "\t").replace(/\\\\/g, "\\");
}

function xmlEscape(text) {
  return String(text)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/'/g, "\\'").replace(/\n/g, "\\n");
}

function extractXml(content) {
  const src = assertString(content);
  const entries = [];
  // <string name="x" ...>text</string> (skips translatable="false")
  for (const m of src.matchAll(/<string\s+([^>]*)>([\s\S]*?)<\/string>/g)) {
    const attrs = m[1];
    const name = attrs.match(/\bname="([^"]+)"/)?.[1];
    if (!name || /\btranslatable="false"/.test(attrs)) continue;
    const source = xmlUnescape(m[2].trim());
    if (source) entries.push({ key: name, source });
  }
  // <plurals name="x"><item quantity="one">…</item>…</plurals>
  for (const m of src.matchAll(/<plurals\s+([^>]*)>([\s\S]*?)<\/plurals>/g)) {
    const name = m[1].match(/\bname="([^"]+)"/)?.[1];
    if (!name || /\btranslatable="false"/.test(m[1])) continue;
    for (const item of m[2].matchAll(/<item\s+quantity="([^"]+)"[^>]*>([\s\S]*?)<\/item>/g)) {
      const source = xmlUnescape(item[2].trim());
      if (source) entries.push({
        key: `${name}.${item[1]}`, source,
        context: `plural form: ${item[1]} (Arabic has six plural categories: zero, one, two, few, many, other)`,
      });
    }
  }
  // <string-array name="x"><item>…</item>…</string-array>
  for (const m of src.matchAll(/<string-array\s+([^>]*)>([\s\S]*?)<\/string-array>/g)) {
    const name = m[1].match(/\bname="([^"]+)"/)?.[1];
    if (!name || /\btranslatable="false"/.test(m[1])) continue;
    let i = 0;
    for (const item of m[2].matchAll(/<item[^>]*>([\s\S]*?)<\/item>/g)) {
      const source = xmlUnescape(item[1].trim());
      if (source) entries.push({ key: `${name}[${i}]`, source });
      i++;
    }
  }
  return entries;
}

function extractProperties(content, { sections = false } = {}) {
  const entries = [];
  let section = "";
  // Join continuation lines (trailing single backslash).
  const logical = assertString(content).replace(/\\\r?\n\s*/g, "");
  for (const raw of logical.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith("!") || line.startsWith(";")) continue;
    if (sections) {
      const sec = line.match(/^\[([^\]]+)\]$/);
      if (sec) { section = sec[1].trim(); continue; }
    }
    const m = line.match(/^([^=:]+?)\s*[=:]\s*(.*)$/);
    if (!m) continue;
    const key = (section ? `${section}.` : "") + m[1].trim();
    const source = m[2].trim()
      .replace(/\\n/g, "\n").replace(/\\t/g, "\t")
      .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
      .replace(/\\\\/g, "\\");
    if (source) entries.push({ key, source });
  }
  return entries;
}

/**
 * Extract translatable strings from localization file content.
 * @param {string|object} content file content (object allowed for json)
 * @param {string} format json|rpgmaker|csv|godot|po|yaml|renpy|xml|xliff|properties|ini
 * @returns {{key:string, source:string, target?:string, context?:string}[]}
 */
export function extractStrings(content, format) {
  switch (format) {
    case "json":
    case "rpgmaker":
      return extractJson(content);
    case "csv": return extractCsv(assertString(content));
    case "godot": return extractGodot(assertString(content));
    case "po": return extractPo(content);
    case "yaml": return extractYaml(content);
    case "renpy": return extractRenpy(content);
    case "xml": return extractXml(content);
    case "xliff": return extractXliff(content);
    case "properties": return extractProperties(content);
    case "ini": return extractProperties(content, { sections: true });
    default: throw new TypeError(`Unsupported format: ${format}`);
  }
}

/* ------------------------------------------------------------------ */
/* Placeholder protection                                              */
/* ------------------------------------------------------------------ */

const PLACEHOLDER_RE =
  /\{\{[^{}]+\}\}|\$\{[^{}]+\}|\{[^{}]+\}|%\([A-Za-z_][\w.]*\)[-+#0]*\d*(?:\.\d+)?[a-zA-Z]|%\d+\$[-+#0]*\d*(?:\.\d+)?[a-zA-Z]|%[-+#0]*\d*(?:\.\d+)?[sdiufxXoeEgGcp]|%%|<[^>]+>|\[\/?[a-zA-Z][^\]]*\]|&(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);|\\[nt]|\\[A-Za-z]\[\d+\]|\$[A-Z_][A-Z0-9_]*|@[A-Za-z_]\w*@/g;

/** List placeholders in a string, in order. */
export function findPlaceholders(text) {
  return assertString(text).match(PLACEHOLDER_RE) ?? [];
}

/**
 * Replace placeholders with inert tokens (⟦0⟧, ⟦1⟧…) so a translator —
 * human or AI — cannot break them. Returns { text, map }.
 */
export function protectPlaceholders(text) {
  const map = [];
  const protectedText = assertString(text).replace(PLACEHOLDER_RE, (match) => {
    const token = `\u27E6${map.length}\u27E7`;
    map.push(match);
    return token;
  });
  return { text: protectedText, map };
}

/** Restore placeholders protected by protectPlaceholders. */
export function restorePlaceholders(text, map) {
  return assertString(text).replace(/\u27E6(\d+)\u27E7/g, (whole, i) =>
    map[Number(i)] ?? whole,
  );
}

/**
 * Check that a translation kept exactly the source's placeholders.
 * Returns an array of issue strings (empty when valid).
 */
export function validatePlaceholders(source, translated) {
  const issues = [];
  const src = findPlaceholders(source);
  const dst = findPlaceholders(translated);
  const count = (arr) => arr.reduce((m, p) => m.set(p, (m.get(p) ?? 0) + 1), new Map());
  const srcCount = count(src);
  const dstCount = count(dst);
  for (const [p, n] of srcCount) {
    const got = dstCount.get(p) ?? 0;
    if (got < n) issues.push(`missing placeholder ${p} (expected ${n}, found ${got})`);
  }
  for (const [p, n] of dstCount) {
    const want = srcCount.get(p) ?? 0;
    if (n > want) issues.push(`unexpected placeholder ${p} (expected ${want}, found ${n})`);
  }
  if (/\u27E6\d+\u27E7/.test(translated)) {
    issues.push("unrestored protection token left in translation");
  }
  return issues;
}

/* ------------------------------------------------------------------ */
/* Arabic reshaping for engines without complex-text support           */
/* ------------------------------------------------------------------ */

// Arabic Presentation Forms-B: [isolated, final, initial, medial].
// Right-joining letters have no initial/medial forms (null).
const FORMS = {
  "\u0621": ["\uFE80", null, null, null], // ء
  "\u0622": ["\uFE81", "\uFE82", null, null], // آ
  "\u0623": ["\uFE83", "\uFE84", null, null], // أ
  "\u0624": ["\uFE85", "\uFE86", null, null], // ؤ
  "\u0625": ["\uFE87", "\uFE88", null, null], // إ
  "\u0626": ["\uFE89", "\uFE8A", "\uFE8B", "\uFE8C"], // ئ
  "\u0627": ["\uFE8D", "\uFE8E", null, null], // ا
  "\u0628": ["\uFE8F", "\uFE90", "\uFE91", "\uFE92"], // ب
  "\u0629": ["\uFE93", "\uFE94", null, null], // ة
  "\u062A": ["\uFE95", "\uFE96", "\uFE97", "\uFE98"], // ت
  "\u062B": ["\uFE99", "\uFE9A", "\uFE9B", "\uFE9C"], // ث
  "\u062C": ["\uFE9D", "\uFE9E", "\uFE9F", "\uFEA0"], // ج
  "\u062D": ["\uFEA1", "\uFEA2", "\uFEA3", "\uFEA4"], // ح
  "\u062E": ["\uFEA5", "\uFEA6", "\uFEA7", "\uFEA8"], // خ
  "\u062F": ["\uFEA9", "\uFEAA", null, null], // د
  "\u0630": ["\uFEAB", "\uFEAC", null, null], // ذ
  "\u0631": ["\uFEAD", "\uFEAE", null, null], // ر
  "\u0632": ["\uFEAF", "\uFEB0", null, null], // ز
  "\u0633": ["\uFEB1", "\uFEB2", "\uFEB3", "\uFEB4"], // س
  "\u0634": ["\uFEB5", "\uFEB6", "\uFEB7", "\uFEB8"], // ش
  "\u0635": ["\uFEB9", "\uFEBA", "\uFEBB", "\uFEBC"], // ص
  "\u0636": ["\uFEBD", "\uFEBE", "\uFEBF", "\uFEC0"], // ض
  "\u0637": ["\uFEC1", "\uFEC2", "\uFEC3", "\uFEC4"], // ط
  "\u0638": ["\uFEC5", "\uFEC6", "\uFEC7", "\uFEC8"], // ظ
  "\u0639": ["\uFEC9", "\uFECA", "\uFECB", "\uFECC"], // ع
  "\u063A": ["\uFECD", "\uFECE", "\uFECF", "\uFED0"], // غ
  "\u0641": ["\uFED1", "\uFED2", "\uFED3", "\uFED4"], // ف
  "\u0642": ["\uFED5", "\uFED6", "\uFED7", "\uFED8"], // ق
  "\u0643": ["\uFED9", "\uFEDA", "\uFEDB", "\uFEDC"], // ك
  "\u0644": ["\uFEDD", "\uFEDE", "\uFEDF", "\uFEE0"], // ل
  "\u0645": ["\uFEE1", "\uFEE2", "\uFEE3", "\uFEE4"], // م
  "\u0646": ["\uFEE5", "\uFEE6", "\uFEE7", "\uFEE8"], // ن
  "\u0647": ["\uFEE9", "\uFEEA", "\uFEEB", "\uFEEC"], // ه
  "\u0648": ["\uFEED", "\uFEEE", null, null], // و
  "\u0649": ["\uFEEF", "\uFEF0", null, null], // ى
  "\u064A": ["\uFEF1", "\uFEF2", "\uFEF3", "\uFEF4"], // ي
  "\u0671": ["\uFB50", "\uFB51", null, null], // ٱ
  "\u067E": ["\uFB56", "\uFB57", "\uFB58", "\uFB59"], // پ
  "\u0686": ["\uFB7A", "\uFB7B", "\uFB7C", "\uFB7D"], // چ
  "\u0698": ["\uFB8A", "\uFB8B", null, null], // ژ
  "\u06AF": ["\uFB92", "\uFB93", "\uFB94", "\uFB95"], // گ
  "\u06A4": ["\uFB6A", "\uFB6B", "\uFB6C", "\uFB6D"], // ڤ
};

// Lam-alef ligatures: alef variant -> [isolated, final]
const LAM_ALEF = {
  "\u0627": ["\uFEFB", "\uFEFC"], // لا
  "\u0623": ["\uFEF7", "\uFEF8"], // لأ
  "\u0625": ["\uFEF9", "\uFEFA"], // لإ
  "\u0622": ["\uFEF5", "\uFEF6"], // لآ
};

const DIACRITIC_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED]/;
const TATWEEL = "\u0640";

function isArabicLetter(ch) {
  return ch in FORMS;
}
// Dual-joining: connects to the following letter (has initial/medial form).
function joinsForward(ch) {
  return ch === TATWEEL || (FORMS[ch] && FORMS[ch][2] !== null);
}
// Connects to the preceding letter (everything except ء).
function joinsBackward(ch) {
  return ch === TATWEEL || (FORMS[ch] && FORMS[ch][1] !== null);
}

/** Shape one Arabic word into presentation-form units (logical order). */
function shapeWord(word) {
  const chars = [...word];
  const units = []; // {text, arabic:true}
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (!isArabicLetter(ch) && ch !== TATWEEL) {
      // Attach diacritics to the previous unit; other chars stand alone.
      if (DIACRITIC_RE.test(ch) && units.length) units[units.length - 1].text += ch;
      else units.push({ text: ch, arabic: false });
      continue;
    }
    // Find previous/next Arabic letters, skipping diacritics.
    let prev = null;
    for (let j = i - 1; j >= 0; j--) {
      if (DIACRITIC_RE.test(chars[j])) continue;
      prev = chars[j];
      break;
    }
    let next = null;
    for (let j = i + 1; j < chars.length; j++) {
      if (DIACRITIC_RE.test(chars[j])) continue;
      next = chars[j];
      break;
    }
    const connectedPrev =
      prev !== null && joinsForward(prev) && joinsBackward(ch);
    // Lam-alef ligature: ل + alef variant becomes one glyph unit.
    if (ch === "\u0644" && next !== null && next in LAM_ALEF) {
      // Ensure next is the immediately following letter (only diacritics between).
      let k = i + 1;
      let between = "";
      while (k < chars.length && DIACRITIC_RE.test(chars[k])) between += chars[k++];
      if (chars[k] === next) {
        const form = LAM_ALEF[next][connectedPrev ? 1 : 0];
        units.push({ text: form + between, arabic: true });
        i = k; // consume the alef
        continue;
      }
    }
    if (ch === TATWEEL) {
      units.push({ text: TATWEEL, arabic: true });
      continue;
    }
    const connectedNext =
      next !== null && joinsForward(ch) && joinsBackward(next);
    const forms = FORMS[ch];
    let form;
    if (connectedPrev && connectedNext) form = forms[3] ?? forms[1] ?? forms[0];
    else if (connectedPrev) form = forms[1] ?? forms[0];
    else if (connectedNext) form = forms[2] ?? forms[0];
    else form = forms[0];
    units.push({ text: form, arabic: true });
  }
  return units;
}

/**
 * Reshape Arabic text into presentation forms in visual (display) order,
 * for engines/renderers without complex-text (shaping + bidi) support —
 * e.g. Unity legacy Text, some RPG Maker setups, simple canvas renderers.
 *
 * Do NOT use this when the engine already supports RTL properly (modern
 * Unity TextMeshPro with RTL fixers, Godot 4, browsers, native UI):
 * there, logical-order text is correct and reshaping would break it.
 *
 * The bidi handling is a practical simplification of UAX #9: Arabic words
 * are shaped and reversed; when the first strong character is Arabic the
 * word order is reversed too, while embedded Latin/number words keep
 * their internal order.
 */
export function reshapeArabic(text) {
  const value = assertString(text);
  if (!/[\u0621-\u064A\u0671-\u06D3]/.test(value)) return value;
  const tokens = value.split(/(\s+)/);
  const firstStrong = value.match(/[\u0621-\u064A]|[A-Za-z]/)?.[0] ?? "";
  const rtlBase = /[\u0621-\u064A]/.test(firstStrong);
  const rendered = tokens.map((token) => {
    if (!/[\u0621-\u064A\u0671-\u06D3]/.test(token)) return token;
    // Split leading/trailing punctuation from the Arabic core.
    const m = token.match(/^([^\u0621-\u064A\u0671-\u06D3]*)([\s\S]*?)([^\u0621-\u064A\u0671-\u06D3]*)$/);
    const [, lead, core, trail] = m;
    const units = shapeWord(core);
    const visual = units.reverse().map((u) => u.text).join("");
    // In RTL visual order, trailing punctuation appears on the left.
    return rtlBase ? trail + visual + lead : lead + visual + trail;
  });
  if (rtlBase) {
    // Reverse word order, keeping whitespace tokens in place structure.
    const words = rendered.filter((t) => !/^\s+$/.test(t) && t !== "");
    const spaces = rendered.filter((t) => /^\s+$/.test(t));
    words.reverse();
    let out = "";
    words.forEach((w, i) => {
      out += w;
      if (i < spaces.length) out += spaces[i];
    });
    return out;
  }
  return rendered.join("");
}

/** True when text contains Arabic letters. */
export function containsArabic(text) {
  return /[\u0621-\u064A\u0671-\u06D3]/.test(assertString(text));
}

/* ------------------------------------------------------------------ */
/* Glossary                                                            */
/* ------------------------------------------------------------------ */

/**
 * Parse a glossary from CSV ("term,translation" rows, header optional),
 * JSON (object map or [{term, translation}]), or pass through an object.
 * Returns a plain object { sourceTerm: arabicTranslation }.
 */
export function parseGlossary(input) {
  if (input && typeof input === "object" && !Array.isArray(input)) return { ...input };
  if (Array.isArray(input)) {
    const out = {};
    for (const item of input) {
      if (item?.term && item?.translation) out[item.term] = item.translation;
    }
    return out;
  }
  const text = assertString(input, "glossary").trim();
  if (text.startsWith("{") || text.startsWith("[")) return parseGlossary(JSON.parse(text));
  const out = {};
  for (const row of parseCsv(text)) {
    if (row.length < 2) continue;
    const [term, translation] = [row[0].trim(), row[1].trim()];
    if (!term || !translation) continue;
    if (term.toLowerCase() === "term" && translation.toLowerCase() === "translation") continue;
    out[term] = translation;
  }
  return out;
}

/**
 * Check a translation against glossary terms present in the source.
 * Returns violations: [{term, expected, message}].
 */
export function checkGlossary(source, translated, glossary) {
  const terms = parseGlossary(glossary ?? {});
  const violations = [];
  const srcLower = assertString(source).toLowerCase();
  for (const [term, expected] of Object.entries(terms)) {
    if (!srcLower.includes(term.toLowerCase())) continue;
    // Accept definite-article variation: المهمة ~ مهمة جديدة.
    const variants = [expected, expected.replace(/^ال/, "")];
    if (!variants.some((v) => v && assertString(translated).includes(v))) {
      violations.push({
        term,
        expected,
        message: `glossary term "${term}" should be translated as "${expected}"`,
      });
    }
  }
  return violations;
}

/* ------------------------------------------------------------------ */
/* Coverage / QA                                                       */
/* ------------------------------------------------------------------ */

/**
 * QA report over entries ({key, source, target?|translated?}).
 * Returns counts, coverage %, untranslated keys, placeholder issues,
 * length warnings (Arabic usually expands ~10-30%; extreme ratios are
 * flagged) and strings containing replacement/control characters
 * (likely missing-glyph or encoding problems).
 */
/**
 * Resolve the character limit for a key: entry.maxChars wins, then
 * options.maxChars (a number for all keys, or a {keyPrefix: limit} map
 * where the longest matching prefix wins — e.g. {"menu.": 16, "hud.": 24}
 * for tight UI), then undefined (no limit).
 */
export function resolveLengthLimit(entry, options = {}) {
  if (Number.isFinite(entry?.maxChars)) return entry.maxChars;
  const limit = options.maxChars;
  if (Number.isFinite(limit)) return limit;
  if (limit && typeof limit === "object") {
    const key = String(entry?.key ?? "");
    let best;
    for (const [prefix, value] of Object.entries(limit)) {
      if (key.startsWith(prefix) && Number.isFinite(value) &&
          (best === undefined || prefix.length > best.prefix.length)) {
        best = { prefix, value };
      }
    }
    return best?.value;
  }
  return undefined;
}

export function coverageReport(entries, options = {}) {
  if (!Array.isArray(entries)) throw new TypeError("entries must be an array");
  const { maxExpansion = 1.8, minRatio = 0.3 } = options;
  const untranslated = [];
  const placeholderIssues = [];
  const lengthWarnings = [];
  const lengthLimitIssues = [];
  const glossaryViolations = [];
  const glyphIssues = [];
  const flags = [];
  let translated = 0;
  for (const entry of entries) {
    const target = entry.target ?? entry.translated ?? "";
    if (!target || !String(target).trim()) {
      untranslated.push(entry.key);
      continue;
    }
    translated++;
    for (const issue of validatePlaceholders(entry.source, target)) {
      placeholderIssues.push({ key: entry.key, issue });
    }
    const ratio = target.length / Math.max(1, entry.source.length);
    if (entry.source.length >= 10 && (ratio > maxExpansion || ratio < minRatio)) {
      lengthWarnings.push({
        key: entry.key,
        ratio: Number(ratio.toFixed(2)),
        message: `translation length is ${Math.round(ratio * 100)}% of source`,
      });
    }
    if (/[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(target)) {
      glyphIssues.push({ key: entry.key, issue: "replacement/control character in translation" });
    }
    const maxChars = resolveLengthLimit(entry, options);
    if (maxChars !== undefined && [...String(target)].length > maxChars) {
      lengthLimitIssues.push({
        key: entry.key,
        maxChars,
        length: [...String(target)].length,
        message: `translation is ${[...String(target)].length} characters, over the ${maxChars}-character UI limit for "${entry.key}"`,
      });
    }
    for (const flag of qaFlags(entry.source, target, options)) {
      if (flag.type === "glossary") glossaryViolations.push({ key: entry.key, message: flag.message });
      if (flag.type === "placeholder" || flag.type === "length") continue; // already reported above
      flags.push({ key: entry.key, ...flag });
    }
  }
  // Same source string translated two different ways = inconsistency a
  // player will notice (e.g. "Settings" -> الإعدادات here, الضبط there).
  const bySource = new Map();
  for (const entry of entries) {
    const target = entry.target ?? entry.translated ?? "";
    if (!target || !String(target).trim()) continue;
    const norm = String(entry.source).trim().toLowerCase();
    if (!bySource.has(norm)) bySource.set(norm, { source: entry.source, variants: new Map() });
    const group = bySource.get(norm);
    if (!group.variants.has(target)) group.variants.set(target, []);
    group.variants.get(target).push(entry.key);
  }
  const inconsistent = [...bySource.values()]
    .filter((g) => g.variants.size > 1)
    .map((g) => ({
      source: g.source,
      translations: [...g.variants.entries()].map(([translated, keys]) => ({ translated, keys })),
    }));
  const total = entries.length;
  return {
    total,
    translated,
    untranslatedCount: untranslated.length,
    coverage: total === 0 ? 100 : Number(((translated / total) * 100).toFixed(1)),
    untranslated,
    placeholderIssues,
    lengthWarnings,
    lengthLimitIssues,
    glossaryViolations,
    inconsistent,
    glyphIssues,
    flags,
    needsReview: new Set([
      ...flags.map((f) => f.key),
      ...placeholderIssues.map((f) => f.key),
      ...lengthWarnings.map((f) => f.key),
      ...lengthLimitIssues.map((f) => f.key),
      ...inconsistent.flatMap((g) => g.translations.flatMap((t) => t.keys)),
    ]).size,
    ok: untranslated.length === 0 && placeholderIssues.length === 0 && glyphIssues.length === 0,
  };
}

/* ------------------------------------------------------------------ */
/* Writers                                                             */
/* ------------------------------------------------------------------ */

function translationMap(translations) {
  if (translations instanceof Map) return translations;
  if (Array.isArray(translations)) {
    return new Map(translations.map((t) => [t.key, t.translated ?? t.target ?? ""]));
  }
  return new Map(Object.entries(translations ?? {}));
}

function setJsonPath(root, path, value) {
  const parts = [];
  for (const segment of path.split(".")) {
    const m = segment.match(/^([^\[]*)((?:\[\d+\])*)$/);
    if (m[1]) parts.push(m[1]);
    for (const idx of m[2].matchAll(/\[(\d+)\]/g)) parts.push(Number(idx[1]));
  }
  let node = root;
  for (let i = 0; i < parts.length - 1; i++) node = node[parts[i]];
  node[parts[parts.length - 1]] = value;
}

function poEscape(text) {
  return String(text)
    .replace(/\\/g, "\\\\").replace(/"/g, '\\"')
    .replace(/\n/g, "\\n").replace(/\t/g, "\\t");
}

/**
 * Produce localized file content by applying translations
 * (Map, plain object, or [{key, translated}]) to source content.
 * Supported writers: json, rpgmaker, csv, godot, po, xml (Android
 * strings.xml), properties, ini. Writers preserve comments, ordering
 * and untouched lines; untranslated strings keep their source text.
 * Untranslated strings keep their source text.
 */
export function applyTranslations(content, format, translations) {
  const map = translationMap(translations);
  switch (format) {
    case "json":
    case "rpgmaker": {
      const data = typeof content === "string" ? JSON.parse(content) : structuredClone(content);
      for (const [key, value] of map) {
        if (value) {
          try { setJsonPath(data, key, value); } catch { /* unknown path: skip */ }
        }
      }
      return JSON.stringify(data, null, 2) + "\n";
    }
    case "csv":
    case "godot": {
      const rows = parseCsv(assertString(content));
      if (!rows.length) return content;
      const header = rows[0].map((h) => h.trim().toLowerCase());
      const keyIdx = Math.max(0, header.findIndex((h) => h === "key" || h === "keys"));
      let targetIdx = header.findIndex((h) =>
        ["target", "ar", "arabic", "translation"].includes(h));
      if (targetIdx === -1) {
        rows[0].push("ar");
        targetIdx = rows[0].length - 1;
      }
      for (const row of rows.slice(1)) {
        const value = map.get(row[keyIdx]);
        if (value) {
          while (row.length <= targetIdx) row.push("");
          row[targetIdx] = value;
        }
      }
      return stringifyCsv(rows);
    }
    case "po": {
      const entries = extractPo(content);
      const out = [];
      for (const entry of entries) {
        const value = map.get(entry.key) ?? entry.target ?? "";
        if (entry.context) out.push(`#. ${entry.context}`);
        out.push(`msgid "${poEscape(entry.source)}"`);
        out.push(`msgstr "${poEscape(value)}"`);
        out.push("");
      }
      return out.join("\n");
    }
    case "xml": {
      let out = assertString(content);
      out = out.replace(/<string\s+([^>]*)>([\s\S]*?)<\/string>/g, (whole, attrs) => {
        const name = attrs.match(/\bname="([^"]+)"/)?.[1];
        const value = name ? map.get(name) : undefined;
        return value ? `<string ${attrs}>${xmlEscape(value)}</string>` : whole;
      });
      out = out.replace(/<plurals\s+([^>]*)>([\s\S]*?)<\/plurals>/g, (whole, attrs, body) => {
        const name = attrs.match(/\bname="([^"]+)"/)?.[1];
        if (!name) return whole;
        const next = body.replace(/<item\s+quantity="([^"]+)"([^>]*)>[\s\S]*?<\/item>/g,
          (item, quantity, rest) => {
            const value = map.get(`${name}.${quantity}`);
            return value ? `<item quantity="${quantity}"${rest}>${xmlEscape(value)}</item>` : item;
          });
        return `<plurals ${attrs}>${next}</plurals>`;
      });
      out = out.replace(/<string-array\s+([^>]*)>([\s\S]*?)<\/string-array>/g, (whole, attrs, body) => {
        const name = attrs.match(/\bname="([^"]+)"/)?.[1];
        if (!name) return whole;
        let i = 0;
        const next = body.replace(/<item([^>]*)>[\s\S]*?<\/item>/g, (item, rest) => {
          const value = map.get(`${name}[${i++}]`);
          return value ? `<item${rest}>${xmlEscape(value)}</item>` : item;
        });
        return `<string-array ${attrs}>${next}</string-array>`;
      });
      return out;
    }
    case "xliff": return applyXliff(content, map);
    case "properties":
    case "ini": {
      const sections = format === "ini";
      let section = "";
      return assertString(content).split(/(\r?\n)/).map((part) => {
        if (/^\r?\n$/.test(part)) return part;
        const line = part.trim();
        if (sections) {
          const sec = line.match(/^\[([^\]]+)\]$/);
          if (sec) { section = sec[1].trim(); return part; }
        }
        const m = part.match(/^(\s*[^=:#!;][^=:]*?\s*[=:]\s*)(.*)$/);
        if (!m || line.startsWith("#") || line.startsWith("!") || line.startsWith(";")) return part;
        const bareKey = m[1].replace(/\s*[=:]\s*$/, "").trim();
        const key = (section ? `${section}.` : "") + bareKey;
        const value = map.get(key);
        if (!value) return part;
        const escaped = String(value).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\t/g, "\\t");
        return m[1] + escaped;
      }).join("");
    }
    default:
      throw new TypeError(`No writer for format: ${format} (supported: json, rpgmaker, csv, godot, po, xml, xliff, properties, ini)`);
  }
}

/* ------------------------------------------------------------------ */
/* Translation providers                                               */
/* ------------------------------------------------------------------ */

const DEFAULT_MODELS = {
  openai: "gpt-4o-mini",
  anthropic: "claude-sonnet-4-5",
  gemini: "gemini-2.0-flash",
};

const ENV_KEYS = {
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  gemini: "GEMINI_API_KEY",
};


/**
 * Built-in gaming glossary (EN -> AR), merged under any user glossary.
 * Consistent terminology is what separates professional localization from
 * machine translation: the same concept must use the same Arabic word
 * everywhere in the game.
 */
export const GAMING_GLOSSARY = {
  health: "الصحة", mana: "المانا", stamina: "التحمل", quest: "المهمة",
  "side quest": "المهمة الجانبية", "main quest": "المهمة الرئيسية",
  boss: "الزعيم", loot: "الغنائم", respawn: "إعادة الإحياء",
  checkpoint: "نقطة الحفظ", settings: "الإعدادات", difficulty: "الصعوبة",
  inventory: "المخزون", equipment: "المعدات", weapon: "السلاح",
  armor: "الدرع", shield: "الترس", potion: "الجرعة", elixir: "الإكسير",
  "skill tree": "شجرة المهارات", ability: "القدرة", cooldown: "وقت الانتظار",
  damage: "الضرر", "critical hit": "ضربة حرجة", dodge: "المراوغة",
  block: "الصد", parry: "التصدي", combo: "الضربات المتتالية",
  level: "المستوى", "experience points": "نقاط الخبرة", upgrade: "الترقية",
  unlock: "فتح", achievement: "الإنجاز", trophy: "الكأس",
  leaderboard: "لوحة المتصدرين", multiplayer: "اللعب الجماعي",
  "single player": "اللعب الفردي", campaign: "القصة", tutorial: "التدريب",
  "game over": "انتهت اللعبة", victory: "النصر", defeat: "الهزيمة",
  "new game": "لعبة جديدة", "load game": "تحميل اللعبة",
  "save game": "حفظ اللعبة", pause: "إيقاف مؤقت", resume: "استئناف",
  "main menu": "القائمة الرئيسية", map: "الخريطة", minimap: "الخريطة المصغرة",
  enemy: "العدو", ally: "الحليف", party: "الفريق", guild: "النقابة",
  clan: "العشيرة", gold: "الذهب", coins: "العملات", gems: "الجواهر",
  shop: "المتجر", craft: "الصناعة", "fast travel": "السفر السريع",
  stealth: "التخفي", sprint: "الركض", jump: "القفز", crouch: "الانحناء",
  reload: "إعادة التلقيم", ammo: "الذخيرة", grenade: "القنبلة",
  "health bar": "شريط الصحة", "boss fight": "معركة الزعيم",
  dungeon: "الزنزانة", village: "القرية", kingdom: "المملكة",
  character: "الشخصية", dialogue: "الحوار", cutscene: "المشهد السينمائي",
};

const MOCK_DICTIONARY = {
  "play": "العب", "start": "ابدأ", "settings": "الإعدادات", "quit": "خروج",
  "exit": "خروج", "back": "رجوع", "continue": "متابعة", "new game": "لعبة جديدة",
  "load game": "تحميل لعبة", "save": "حفظ", "health": "الصحة", "level": "المستوى",
  "score": "النقاط", "game over": "انتهت اللعبة", "you win": "لقد فزت",
  "inventory": "المخزون", "quest": "المهمة", "map": "الخريطة", "yes": "نعم",
  "no": "لا", "ok": "حسنًا", "cancel": "إلغاء", "attack": "هجوم", "defend": "دفاع",
  "hello": "مرحبًا", "welcome": "أهلًا بك", "press start": "اضغط ابدأ",
  // Sample dialogue showing context-dependent senses of "right".
  "turn right at the gate.": "انعطف يمينًا عند البوابة.",
  "that's right!": "هذا صحيح!",
  "you have no right to enter the castle.": "ليس لك حق في دخول القلعة.",
  "new quest available": "مهمة جديدة متاحة",
  "you dealt ⟦0⟧ damage to ⟦1⟧!": "ألحقت ⟦0⟧ من الضرر بـ⟦1⟧!",
};

/**
 * The professional-localizer system prompt. Exported via buildPrompt so
 * the exact instructions are inspectable and testable — translation
 * quality here is a designed behavior, not an accident.
 */
export function systemPrompt({ glossary, style, dialect, mixed } = {}) {
  const lines = [
    "You are a professional video-game localizer translating a game from English into Arabic. Your output must read as if the game was originally written in Arabic for Arab players — never as literal, word-for-word machine translation.",
    dialectPrompt(dialect ?? style ?? "fusha", { mixed }),
    "",
    "Context is everything:",
    "- Each string arrives with its key name, any speaker/scene note, and the neighboring strings before and after it. Read them all before translating: dialogue lines form one conversation, menu items form one screen.",
    "- Disambiguate polysemous words by context, never by dictionary default. Examples: \"right\" can mean يمين (direction), صحيح (correct), or الحق (a right/entitlement) — \"Turn right\" is انعطف يمينًا, \"That's right!\" is هذا صحيح!, \"You have no right\" is ليس لك حق. Likewise: save = حفظ (game) vs إنقاذ (a person); charge = شحن / هجوم اندفاعي / تهمة; level = مستوى / مرحلة; party = فريق / حفلة; draw = سحب / تعادل / رسم; fire = إطلاق النار / نار / فصل من العمل.",
    "- Localize idioms, jokes, and cultural references into natural Arabic equivalents with the same effect; never translate them literally. If a pun cannot survive, replace it with an Arabic line that lands the same beat.",
    "",
    "Craft rules:",
    "- UI strings (buttons, menus, labels): keep them SHORT — they must fit the same button. Prefer the standard term Arab players already know.",
    "- Dialogue: preserve each character's voice, age, and attitude; use the speaker/context notes. Natural spoken rhythm beats grammatical perfection.",
    "- Correct Arabic gender and number agreement (dual, plural forms), and correct pronoun suffixes for the addressee when context implies one.",
    "- Preserve every placeholder token exactly as-is (tokens look like ⟦0⟧, ⟦1⟧). Never translate, drop, or duplicate them; place them where Arabic grammar wants them.",
    "- Keep proper nouns consistent across the whole game; transliterate names naturally (e.g. Arthur -> آرثر) unless the glossary says otherwise.",
    "- No Arabizi and no untranslated English words left inside Arabic sentences, except established gaming terms in the glossary.",
    "- Numbers, units, and formatting: keep digits and units as the source has them unless context clearly calls for conversion.",
    "",
    "Respond ONLY with a JSON array of objects: [{\"key\": \"...\", \"translated\": \"...\"}] — no markdown fences, no commentary, one object per input string, same keys.",
  ];
  const terms = Object.entries(glossary ?? {});
  if (terms.length) {
    lines.push("", "Glossary — these terms MUST use exactly these Arabic translations, every time:");
    for (const [term, translation] of terms) lines.push(`- "${term}" -> "${translation}"`);
  }
  return lines.join("\n");
}

/**
 * Attach surrounding context to each entry: neighboring source strings
 * (previous/next dialogue or menu items), key-derived scene grouping,
 * and any existing speaker/context note. Translating strings in
 * isolation is how "right" becomes يمينك in a sentence about being
 * correct — neighbors prevent that.
 */
export function enrichContext(entries, { window = 1 } = {}) {
  return entries.map((entry, i) => {
    if (entry.neighbors?.length) return entry; // already enriched (full list)
    const neighbors = [];
    for (let d = window; d >= 1; d--) {
      if (entries[i - d]) neighbors.push({ position: "before", source: entries[i - d].source });
    }
    for (let d = 1; d <= window; d++) {
      if (entries[i + d]) neighbors.push({ position: "after", source: entries[i + d].source });
    }
    const group = String(entry.key ?? "").split(/[.\[\]:]/)[0] || undefined;
    return { ...entry, neighbors, ...(group ? { group } : {}) };
  });
}

/**
 * Build the exact { system, user } prompt for a batch of entries.
 * Exported for inspection/testing; createTranslator uses this internally.
 */
export function buildPrompt(entries, options = {}) {
  const {
    style,
    dialect,
    mixed = false,
    glossary = {},
    useDefaultGlossary = true,
  } = options;
  const dialectId = getDialect(dialect ?? style ?? "fusha").id;
  const merged = {
    ...(useDefaultGlossary ? GAMING_GLOSSARY : {}),
    ...DIALECTS[dialectId].glossary,
    ...parseGlossary(glossary ?? {}),
  };
  const enriched = enrichContext(
    entries.map((e, i) => (typeof e === "string" ? { key: String(i), source: e } : e)),
  );
  const system = systemPrompt({ glossary: merged, dialect: dialectId, mixed });
  const user = JSON.stringify(
    enriched.map((e) => ({
      key: e.key,
      source: e.protectedSource ?? e.source,
      ...(e.context ? { context: e.context } : {}),
      ...(e.group ? { group: e.group } : {}),
      ...(e.neighbors?.length ? { neighbors: e.neighbors } : {}),
    })),
    null,
    2,
  );
  return { system, user };
}

/**
 * QA flags for one translated entry: placeholder mismatch, glossary
 * violation, length explosion, and literal-translation smells such as
 * untranslated Latin words left inside the Arabic. Flags mean "a human
 * should look at this", not necessarily "wrong".
 */
export function qaFlags(source, translated, options = {}) {
  const flags = [];
  if (!translated || !String(translated).trim()) {
    return [{ type: "untranslated", message: "empty translation" }];
  }
  for (const issue of validatePlaceholders(source, translated)) {
    flags.push({ type: "placeholder", message: issue });
  }
  const dialectId = resolveDialect(options.dialect ?? options.style);
  const glossary = {
    ...(options.useDefaultGlossary === false ? {} : GAMING_GLOSSARY),
    ...(dialectId ? DIALECTS[dialectId].glossary : {}),
    ...parseGlossary(options.glossary ?? {}),
  };
  for (const v of checkGlossary(source, translated, glossary)) {
    flags.push({ type: "glossary", message: v.message });
  }
  const maxChars = resolveLengthLimit({ key: options.key, maxChars: options.entryMaxChars }, options);
  if (maxChars !== undefined && [...translated].length > maxChars) {
    flags.push({
      type: "length-limit",
      message: `translation is ${[...translated].length} characters, over the ${maxChars}-character UI limit`,
    });
  }
  // Numbers must survive translation (damage, prices, counts). Arabic-Indic
  // digits count as their Western equivalents.
  const numbersIn = (text) => (String(text)
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .match(/\d+(?:[.,]\d+)?/g) ?? []).sort();
  const srcNumbers = numbersIn(findPlaceholders(source).reduce((a, p) => a.replace(p, " "), source));
  const dstNumbers = numbersIn(findPlaceholders(translated).reduce((a, p) => a.replace(p, " "), translated));
  if (srcNumbers.join(",") !== dstNumbers.join(",")) {
    flags.push({
      type: "number-mismatch",
      message: `numbers differ: source has [${srcNumbers.join(", ")}], translation has [${dstNumbers.join(", ")}]`,
    });
  }
  const ratio = translated.length / Math.max(1, source.length);
  if (source.length >= 8 && ratio > (options.maxExpansion ?? 1.8)) {
    flags.push({
      type: "length",
      message: `translation is ${Math.round(ratio * 100)}% of source length — may overflow UI`,
    });
  }
  // Untranslated Latin words (excluding placeholders/tags) smell literal.
  const withoutPlaceholders = findPlaceholders(translated).reduce(
    (acc, p) => acc.replace(p, " "),
    translated,
  );
  const latinWords = withoutPlaceholders.match(/[A-Za-z]{3,}/g) ?? [];
  const sourceWords = new Set(
    (source.toLowerCase().match(/[a-z]{3,}/g) ?? []),
  );
  const leftover = latinWords.filter((w) => sourceWords.has(w.toLowerCase()));
  if (leftover.length && containsArabic(translated)) {
    flags.push({
      type: "untranslated-latin",
      message: `possible untranslated words left in Arabic: ${[...new Set(leftover)].join(", ")}`,
    });
  }
  if (containsArabic(source) === false && !containsArabic(translated) && /[A-Za-z]/.test(source)) {
    flags.push({ type: "no-arabic", message: "translation contains no Arabic" });
  }
  if (dialectId) {
    flags.push(...dialectQaFlags(source, translated, {
      dialect: dialectId, mixed: options.mixed, key: options.key,
    }));
  }
  return flags;
}

function parseTranslationResponse(text, chunk) {
  const cleaned = String(text).replace(/```(?:json)?/g, "").trim();
  const tryParse = (s) => { try { return JSON.parse(s); } catch { return null; } };
  let parsed = tryParse(cleaned);
  if (!parsed) {
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (match) parsed = tryParse(match[0]);
  }
  const byKey = new Map();
  if (Array.isArray(parsed)) {
    parsed.forEach((item, i) => {
      if (typeof item === "string") byKey.set(chunk[i]?.key, item);
      else if (item && typeof item === "object") {
        byKey.set(item.key ?? chunk[i]?.key, item.translated ?? item.translation ?? "");
      }
    });
  } else if (parsed && typeof parsed === "object") {
    for (const [k, v] of Object.entries(parsed)) byKey.set(k, v);
  } else {
    // Fallback: one translation per non-empty line, in order.
    const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    lines.forEach((line, i) => byKey.set(chunk[i]?.key, line));
  }
  return byKey;
}

const STATUS_HINTS = {
  400: "bad request — check the model name and request shape",
  401: "authentication failed — check the API key",
  403: "forbidden — the key may lack access to this model",
  404: "not found — check the model name",
  429: "rate limited",
};

function retryDelayMs(res, attempt, baseDelayMs) {
  const header = res?.headers?.get?.("retry-after");
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 60_000);
    const at = Date.parse(header); // HTTP-date form
    if (!Number.isNaN(at)) return Math.min(Math.max(at - Date.now(), 0), 60_000);
  }
  // Exponential backoff with full jitter, capped.
  return Math.min(baseDelayMs * 2 ** attempt, 30_000) * (0.5 + Math.random() / 2);
}

/**
 * fetch with timeout + retry/backoff. Retries 429/5xx, network failures
 * and timeouts; never retries other 4xx (they will not fix themselves).
 * Errors name the provider and status with an actionable hint, and never
 * include the API key.
 */
async function fetchWithRetry(fetchImpl, url, init, {
  retries = 3, baseDelayMs = 500, timeoutMs = 60_000, provider = "provider",
} = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    let res;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        res = await fetchImpl(url, { ...init, signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      const timedOut = err?.name === "AbortError";
      lastError = new Error(
        timedOut
          ? `${provider} request timed out after ${timeoutMs}ms`
          : `${provider} request failed: ${err?.message ?? err}`,
      );
      if (attempt === retries) throw lastError;
      await new Promise((r) => setTimeout(r, retryDelayMs(null, attempt, baseDelayMs)));
      continue;
    }
    if (res.ok) return res;
    const retryable = res.status === 429 || res.status >= 500;
    const body = await res.text().catch(() => "");
    const hint = STATUS_HINTS[res.status] ?? (res.status >= 500 ? "provider server error" : "");
    lastError = new Error(
      `${provider} request failed: HTTP ${res.status}${hint ? ` (${hint})` : ""}` +
      (body ? ` — ${body.slice(0, 200)}` : ""),
    );
    lastError.status = res.status;
    if (!retryable || attempt === retries) throw lastError;
    await new Promise((r) => setTimeout(r, retryDelayMs(res, attempt, baseDelayMs)));
  }
  throw lastError;
}

async function callProvider(provider, { apiKey, model, system, user, fetchImpl, retries, timeoutMs, retryBaseDelayMs }) {
  const retryOpts = { retries, timeoutMs, baseDelayMs: retryBaseDelayMs, provider };
  if (provider === "openai") {
    const res = await fetchWithRetry(fetchImpl, "https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    }, retryOpts);
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? "";
  }
  if (provider === "anthropic") {
    const res = await fetchWithRetry(fetchImpl, "https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        temperature: 0.3,
        system,
        messages: [{ role: "user", content: user }],
      }),
    }, retryOpts);
    const data = await res.json();
    return (data.content ?? []).filter((b) => b.type === "text").map((b) => b.text).join("");
  }
  if (provider === "gemini") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const res = await fetchWithRetry(fetchImpl, url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: { temperature: 0.3 },
      }),
    }, retryOpts);
    const data = await res.json();
    return (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
  }
  throw new TypeError(`Unknown provider: ${provider}`);
}

/**
 * Create a translator.
 * @param {object} options
 * @param {'mock'|'openai'|'anthropic'|'gemini'} [options.provider='mock']
 * @param {string} [options.apiKey] defaults to the provider's env var
 * @param {string} [options.model]
 * @param {object|string} [options.glossary] term map or parseable glossary
 * @param {string} [options.dialect='fusha'] dialect id/alias (see DIALECT_IDS)
 * @param {string} [options.style] legacy alias: formal|dialect-sa|dialect-eg
 * @param {boolean} [options.mixed=false] dialogue in dialect, UI in فصحى
 * @param {object} [options.dictionary] extra mock-provider dictionary
 * @param {number} [options.chunkSize=25]
 * @param {Function} [options.fetch] custom fetch (testing / proxies)
 * @returns {{provider:string, model:string|null, translateBatch(entries):Promise<object[]>}}
 */
export function createTranslator(options = {}) {
  const {
    provider = "mock",
    style,
    dialect,
    mixed = false,
    chunkSize = 25,
    retries = 3,
    fetch: fetchImpl = globalThis.fetch,
  } = options;
  if (!["mock", "openai", "anthropic", "gemini"].includes(provider)) {
    throw new TypeError(`Unknown provider: ${provider} (expected mock, openai, anthropic, or gemini)`);
  }
  // Legacy style names resolve through the dialect registry; an unknown
  // style keeps its old error wording, unknown dialect names its own.
  let dialectId;
  try {
    dialectId = getDialect(dialect ?? style ?? "fusha").id;
  } catch (err) {
    if (dialect === undefined && style !== undefined) {
      throw new TypeError(
        `Unknown style: ${style} (expected formal, dialect-sa, dialect-eg, or any dialect id via the dialect option)`,
      );
    }
    throw err;
  }
  if (!Number.isInteger(chunkSize) || chunkSize < 1 || chunkSize > 500) {
    throw new RangeError("chunkSize must be an integer between 1 and 500");
  }
  if (!Number.isInteger(retries) || retries < 0 || retries > 10) {
    throw new RangeError("retries must be an integer between 0 and 10");
  }
  const timeoutMs = options.timeoutMs ?? 60_000;
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1) {
    throw new RangeError("timeoutMs must be a positive number");
  }
  const useDefaultGlossary = options.useDefaultGlossary !== false;
  const glossary = {
    ...(useDefaultGlossary ? GAMING_GLOSSARY : {}),
    ...DIALECTS[dialectId].glossary,
    ...(options.glossary ? parseGlossary(options.glossary) : {}),
  };
  const model = options.model ?? DEFAULT_MODELS[provider] ?? null;
  const apiKey = options.apiKey ?? (ENV_KEYS[provider] ? process.env[ENV_KEYS[provider]] : undefined);
  if (provider !== "mock" && !apiKey) {
    throw new TypeError(
      `Missing API key for ${provider}: pass apiKey or set ${ENV_KEYS[provider]}`,
    );
  }
  const dictionary = { ...MOCK_DICTIONARY, ...(options.dictionary ?? {}) };

  async function translateChunk(chunk) {
    // Protect placeholders before anything leaves this process.
    const prepared = chunk.map((entry) => {
      const { text, map } = protectPlaceholders(entry.source);
      return { ...entry, protectedSource: text, map };
    });
    let rawByKey;
    if (provider === "mock") {
      rawByKey = new Map(prepared.map((entry) => {
        const key = entry.protectedSource.trim().toLowerCase();
        // Dialect examples/glossary first so mock output actually shows
        // the requested register; then the generic dictionary.
        const example = DIALECTS[dialectId].examples.find(
          (e) => e.en.toLowerCase() === key,
        );
        const hit = example?.ar
          ?? DIALECTS[dialectId].glossary[key]
          ?? dictionary[key];
        return [entry.key, hit ?? entry.protectedSource];
      }));
    } else {
      // Context-aware prompt: neighbors, speaker/scene notes, key groups,
      // glossary and style all flow into the request (see buildPrompt).
      const { system, user } = buildPrompt(prepared, {
        dialect: dialectId,
        mixed,
        glossary,
        useDefaultGlossary: false, // already merged above
      });
      const responseText = await callProvider(provider, {
        apiKey, model, system, user, fetchImpl, retries, timeoutMs, retryBaseDelayMs: options.retryBaseDelayMs,
      });
      rawByKey = parseTranslationResponse(responseText, prepared);
    }
    return prepared.map((entry) => {
      const raw = rawByKey.get(entry.key) ?? "";
      const translated = restorePlaceholders(String(raw), entry.map);
      const flags = qaFlags(entry.source, translated, {
        dialect: dialectId,
        mixed,
        glossary,
        useDefaultGlossary: false, // already merged
        key: entry.key,
        entryMaxChars: entry.maxChars,
        maxChars: options.maxChars,
      });
      if (provider !== "mock" && !rawByKey.has(entry.key)) {
        flags.unshift({
          type: "missing-from-response",
          message: `${provider} returned no translation for key "${entry.key}" — retry or translate it manually`,
        });
      }
      return {
        key: entry.key,
        source: entry.source,
        translated,
        ...(entry.context ? { context: entry.context } : {}),
        issues: flags.map((f) => f.message),
        flags,
        // Simple review signal: 1 = clean, lower = look closer.
        confidence: Math.max(0, 1 - flags.length * 0.25),
        needsReview: flags.length > 0,
      };
    });
  }

  return {
    provider,
    model,
    dialect: dialectId,
    mixed,
    /**
     * Translate entries ([{key, source, context?}] or plain strings).
     * Returns [{key, source, translated, issues}] in input order.
     */
    async translateBatch(entries) {
      if (!Array.isArray(entries)) throw new TypeError("entries must be an array");
      const normalized = entries.map((e, i) =>
        typeof e === "string" ? { key: String(i), source: e } : e,
      );
      // Enrich with neighbors BEFORE chunking so context crosses chunks.
      const enriched = enrichContext(normalized);
      const results = [];
      for (let i = 0; i < enriched.length; i += chunkSize) {
        results.push(...(await translateChunk(enriched.slice(i, i + chunkSize))));
      }
      if (options.backTranslationCheck) {
        const checks = await this.backTranslateCheck(results);
        const byKey = new Map(checks.map((c) => [c.key, c]));
        for (const result of results) {
          const check = byKey.get(result.key);
          if (check?.flag) {
            result.flags.push(check.flag);
            result.issues.push(check.flag.message);
            result.needsReview = true;
            result.confidence = Math.min(result.confidence, 0.5);
          }
          if (check) result.backTranslation = check.backTranslation;
        }
      }
      return results;
    },

    /**
     * Back-translation QA: translate the Arabic back to English with the
     * same provider and flag entries whose meaning drifted (low content-
     * word overlap with the original). Mock provider returns no flags
     * (it cannot judge meaning) but still reports the shape.
     * Returns [{key, backTranslation, overlap, flag|null}].
     */
    async backTranslateCheck(results) {
      if (provider === "mock") {
        return results.map((r) => ({
          key: r.key, backTranslation: null, overlap: null, flag: null,
        }));
      }
      const system =
        "Translate each Arabic game string back into English, literally and plainly. " +
        'Respond ONLY with a JSON array: [{"key":"...","translated":"..."}].';
      const checks = [];
      for (let i = 0; i < results.length; i += chunkSize) {
        const chunk = results.slice(i, i + chunkSize);
        const user = JSON.stringify(
          chunk.map((r) => ({ key: r.key, source: r.translated })),
          null, 2,
        );
        const text = await callProvider(provider, {
          apiKey, model, system, user, fetchImpl, retries, timeoutMs, retryBaseDelayMs: options.retryBaseDelayMs,
        });
        const byKey = parseTranslationResponse(text, chunk);
        for (const r of chunk) {
          const back = String(byKey.get(r.key) ?? "");
          const words = (s) => new Set(
            (s.toLowerCase().match(/[a-z]{3,}/g) ?? [])
              .filter((w) => !["the", "and", "you", "your", "with", "for"].includes(w)),
          );
          const original = words(r.source);
          const returned = words(back);
          const shared = [...original].filter((w) => returned.has(w)).length;
          const overlap = original.size === 0 ? 1 : shared / original.size;
          checks.push({
            key: r.key,
            backTranslation: back,
            overlap: Number(overlap.toFixed(2)),
            flag: overlap < 0.34 && original.size >= 3
              ? {
                  type: "back-translation",
                  message: `meaning may have drifted (back-translation: "${back}")`,
                }
              : null,
          });
        }
      }
      return checks;
    },
  };
}

/**
 * Full pipeline helper: extract -> translate -> (optionally reshape) ->
 * apply to file content. Returns { content, entries, results, report }.
 */
export async function localizeContent(content, format, translator, options = {}) {
  const entries = extractStrings(content, format);
  const results = await translator.translateBatch(entries);
  const finalResults = options.reshape
    ? results.map((r) => ({ ...r, translated: reshapeArabic(r.translated) }))
    : results;
  const localized = applyTranslations(content, format, finalResults);
  const report = coverageReport(
    finalResults.map((r) => ({ key: r.key, source: r.source, target: r.translated })),
    { maxChars: options.maxChars, glossary: options.glossary, dialect: options.dialect ?? translator.dialect, mixed: options.mixed ?? translator.mixed },
  );
  return { content: localized, entries, results: finalResults, report };
}

export default {
  version,
  detectFormat,
  extractStrings,
  findPlaceholders,
  protectPlaceholders,
  restorePlaceholders,
  validatePlaceholders,
  reshapeArabic,
  containsArabic,
  parseGlossary,
  checkGlossary,
  GAMING_GLOSSARY,
  DIALECTS,
  DIALECT_IDS,
  DIALECT_HIERARCHY,
  resolveDialect,
  getDialect,
  dialectPrompt,
  detectDialect,
  dialectQaFlags,
  isUiKey,
  systemPrompt,
  enrichContext,
  buildPrompt,
  qaFlags,
  coverageReport,
  resolveLengthLimit,
  applyTranslations,
  createTranslator,
  localizeContent,
  parseCsv,
  stringifyCsv,
};
