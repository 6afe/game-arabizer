import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  detectFormat, extractStrings, findPlaceholders, protectPlaceholders,
  restorePlaceholders, validatePlaceholders, reshapeArabic, containsArabic,
  parseGlossary, checkGlossary, GAMING_GLOSSARY, buildPrompt, enrichContext,
  qaFlags, coverageReport, applyTranslations, createTranslator, localizeContent,
  DIALECTS, DIALECT_IDS, DIALECT_HIERARCHY, resolveDialect, getDialect, detectDialect, dialectQaFlags,
} from "../src/index.js";

/* Extraction */
test("detectFormat by extension and content", () => {
  assert.equal(detectFormat("en.json"), "json");
  assert.equal(detectFormat("Actors.json"), "rpgmaker");
  assert.equal(detectFormat("strings.csv", "key,source,target"), "csv");
  assert.equal(detectFormat("translations.csv", "keys,en,ar"), "godot");
  assert.equal(detectFormat("messages.po"), "po");
  assert.equal(detectFormat("en.yaml"), "yaml");
  assert.equal(detectFormat("script.rpy"), "renpy");
});

test("extract nested json with paths", () => {
  const entries = extractStrings('{"menu":{"play":"Play","quit":"Quit"},"hp":"Health"}', "json");
  assert.deepEqual(entries.map((e) => e.key), ["menu.play", "menu.quit", "hp"]);
  assert.equal(entries[0].source, "Play");
});

test("extract json arrays (rpgmaker style)", () => {
  const entries = extractStrings('[{"name":"Potion","description":"Heals {0} HP"}]', "rpgmaker");
  assert.deepEqual(entries.map((e) => e.key), ["[0].name", "[0].description"]);
});

test("extract csv with quoted commas and target", () => {
  const csv = 'key,source,target,context\nintro,"Hello, traveler",,npc\nbye,Goodbye,إلى اللقاء,\n';
  const entries = extractStrings(csv, "csv");
  assert.equal(entries[0].source, "Hello, traveler");
  assert.equal(entries[0].context, "npc");
  assert.equal(entries[1].target, "إلى اللقاء");
});

test("extract godot csv", () => {
  const entries = extractStrings("keys,en,ar\nPLAY,Play,العب\nQUIT,Quit,\n", "godot");
  assert.equal(entries[0].target, "العب");
  assert.equal(entries[1].source, "Quit");
});

test("extract po with multiline and context", () => {
  const po = '#. speaker: Elder\nmsgid "Welcome "\n"traveler"\nmsgstr ""\n\nmsgid "Play"\nmsgstr "العب"\n';
  const entries = extractStrings(po, "po");
  assert.equal(entries[0].source, "Welcome traveler");
  assert.equal(entries[0].context, "speaker: Elder");
  assert.equal(entries[1].target, "العب");
});

test("extract yaml nested subset", () => {
  const entries = extractStrings("menu:\n  play: Play\n  quit: Quit\ntitle: My Game\n", "yaml");
  assert.deepEqual(entries.map((e) => e.key), ["menu.play", "menu.quit", "title"]);
});

test("extract renpy dialogue with speaker", () => {
  const rpy = 'label start:\n    e "Hello there!"\n    "Narration line."\n    # comment\n    menu:\n        "Go left":\n            pass\n';
  const entries = extractStrings(rpy, "renpy");
  assert.equal(entries[0].source, "Hello there!");
  assert.equal(entries[0].context, "speaker:e");
  assert.equal(entries[1].source, "Narration line.");
  assert.equal(entries[2].source, "Go left");
});

/* Placeholders */
test("findPlaceholders covers common syntaxes", () => {
  const found = findPlaceholders("Hi {name} {0} %s %d <color=red>x</color> [b]y[/b] {{hp}} $GOLD \\n");
  assert.ok(found.includes("{name}"));
  assert.ok(found.includes("%s"));
  assert.ok(found.includes("<color=red>"));
  assert.ok(found.includes("[b]"));
  assert.ok(found.includes("{{hp}}"));
  assert.ok(found.includes("$GOLD"));
});

test("protect/restore placeholder round-trip", () => {
  const src = "Deal {0} damage to {name}!";
  const { text, map } = protectPlaceholders(src);
  assert.ok(!text.includes("{0}"));
  assert.equal(restorePlaceholders(text, map), src);
});

test("validatePlaceholders catches missing and extra", () => {
  assert.deepEqual(validatePlaceholders("Hi {name}", "مرحبًا {name}"), []);
  assert.ok(validatePlaceholders("Hi {name}", "مرحبًا").length > 0);
  assert.ok(validatePlaceholders("Hi", "مرحبًا {name}").length > 0);
  assert.ok(validatePlaceholders("Hi {0} {0}", "مرحبًا {0}").length > 0);
});

/* Reshaping */
test("reshapeArabic مرحبا visual order", () => {
  assert.equal(reshapeArabic("مرحبا"), "\uFE8E\uFE92\uFEA3\uFEAE\uFEE3");
});

test("reshapeArabic lam-alef ligature in سلام", () => {
  assert.equal(reshapeArabic("سلام"), "\uFEE1\uFEFC\uFEB3");
});

test("reshapeArabic standalone لا", () => {
  assert.equal(reshapeArabic("لا"), "\uFEFB");
});

test("reshapeArabic السلام", () => {
  assert.equal(reshapeArabic("السلام"), "\uFEE1\uFEFC\uFEB4\uFEDF\uFE8D");
});

test("reshapeArabic لأ ligature", () => {
  assert.equal(reshapeArabic("لأ"), "\uFEF7");
});

test("reshapeArabic reverses word order for RTL base", () => {
  const out = reshapeArabic("مرحبا بالعالم");
  assert.ok(out.startsWith("\uFEE2")); // final م of العالم first visually
  assert.ok(out.endsWith("\uFEE3")); // initial م of مرحبا last visually
});

test("reshapeArabic leaves Latin text unchanged", () => {
  assert.equal(reshapeArabic("Hello world"), "Hello world");
});

test("reshapeArabic mixed Latin keeps Latin order", () => {
  const out = reshapeArabic("Hello مرحبا");
  assert.ok(out.startsWith("Hello "));
});

test("containsArabic", () => {
  assert.equal(containsArabic("مرحبا"), true);
  assert.equal(containsArabic("hello"), false);
});

/* Glossary */
test("parseGlossary csv, json, object", () => {
  assert.deepEqual(parseGlossary("term,translation\nquest,المهمة\n"), { quest: "المهمة" });
  assert.deepEqual(parseGlossary('{"boss":"الزعيم"}'), { boss: "الزعيم" });
  assert.deepEqual(parseGlossary([{ term: "loot", translation: "الغنائم" }]), { loot: "الغنائم" });
});

test("checkGlossary flags missing enforced term", () => {
  const v = checkGlossary("Complete the quest", "أكمل العمل", { quest: "المهمة" });
  assert.equal(v.length, 1);
  assert.deepEqual(checkGlossary("Complete the quest", "أكمل المهمة", { quest: "المهمة" }), []);
});

test("built-in gaming glossary has 50+ terms", () => {
  assert.ok(Object.keys(GAMING_GLOSSARY).length >= 50);
  assert.equal(GAMING_GLOSSARY.quest, "المهمة");
  assert.equal(GAMING_GLOSSARY.respawn, "إعادة الإحياء");
});

/* Context-aware prompting / quality */
test("enrichContext adds neighbors and group", () => {
  const enriched = enrichContext([
    { key: "dialogue.1", source: "Turn right at the gate." },
    { key: "dialogue.2", source: "That's right!" },
    { key: "dialogue.3", source: "You have no right to enter." },
  ]);
  assert.equal(enriched[1].neighbors.length, 2);
  assert.equal(enriched[1].neighbors[0].source, "Turn right at the gate.");
  assert.equal(enriched[1].group, "dialogue");
});

test("buildPrompt includes context, neighbors, glossary, polysemy guidance", () => {
  const { system, user } = buildPrompt(
    [
      { key: "npc.1", source: "Turn right.", context: "speaker: Guard" },
      { key: "npc.2", source: "That's right!" },
    ],
    { style: "formal" },
  );
  assert.match(system, /professional video-game localizer/);
  assert.match(system, /Disambiguate polysemous/);
  assert.match(system, /يمين/);
  assert.match(system, /"quest" -> "المهمة"/);
  const payload = JSON.parse(user);
  assert.equal(payload[0].context, "speaker: Guard");
  assert.equal(payload[1].neighbors[0].source, "Turn right.");
});

test("buildPrompt style changes register guidance", () => {
  const formal = buildPrompt([{ key: "a", source: "Hi" }], { style: "formal" }).system;
  const saudi = buildPrompt([{ key: "a", source: "Hi" }], { style: "dialect-sa" }).system;
  const egyptian = buildPrompt([{ key: "a", source: "Hi" }], { style: "dialect-eg" }).system;
  assert.match(formal, /Modern Standard Arabic/);
  assert.match(saudi, /Saudi dialect/);
  assert.match(egyptian, /Egyptian dialect/);
});

test("buildPrompt user glossary overrides default", () => {
  const { system } = buildPrompt([{ key: "a", source: "Quest" }], {
    glossary: { quest: "المغامرة" },
  });
  assert.match(system, /"quest" -> "المغامرة"/);
  assert.ok(!system.includes('"quest" -> "المهمة"'));
});

/* QA flags */
test("qaFlags catches glossary violation", () => {
  const flags = qaFlags("New quest available", "عمل جديد متاح");
  assert.ok(flags.some((f) => f.type === "glossary"));
});

test("qaFlags catches untranslated Latin smell", () => {
  const flags = qaFlags("Open the inventory now", "افتح inventory الآن");
  assert.ok(flags.some((f) => f.type === "untranslated-latin"));
});

test("qaFlags catches length explosion and placeholder loss", () => {
  const flags = qaFlags("Hi {name}", "مرحبًا بك أيها البطل العظيم في مملكتنا الواسعة الجميلة");
  assert.ok(flags.some((f) => f.type === "placeholder"));
  assert.ok(flags.some((f) => f.type === "length"));
});

test("qaFlags clean translation has no flags", () => {
  assert.deepEqual(qaFlags("Complete the quest", "أكمل المهمة"), []);
});

/* Coverage */
test("coverageReport counts and flags", () => {
  const report = coverageReport([
    { key: "a", source: "Play", target: "العب" },
    { key: "b", source: "Quit", target: "" },
    { key: "c", source: "New quest", target: "عمل جديد" },
  ]);
  assert.equal(report.total, 3);
  assert.equal(report.translated, 2);
  assert.equal(report.coverage, 66.7);
  assert.deepEqual(report.untranslated, ["b"]);
  assert.ok(report.flags.some((f) => f.key === "c" && f.type === "glossary"));
  assert.ok(report.needsReview >= 1);
});

/* Writers */
test("applyTranslations json round-trip", () => {
  const out = applyTranslations('{"menu":{"play":"Play","quit":"Quit"}}', "json", {
    "menu.play": "العب",
  });
  const parsed = JSON.parse(out);
  assert.equal(parsed.menu.play, "العب");
  assert.equal(parsed.menu.quit, "Quit"); // untranslated keeps source
});

test("applyTranslations csv adds ar column", () => {
  const out = applyTranslations("key,source\nplay,Play\n", "csv", { play: "العب" });
  assert.match(out, /key,source,ar/);
  assert.match(out, /play,Play,العب/);
});

test("applyTranslations po fills msgstr", () => {
  const out = applyTranslations('msgid "Play"\nmsgstr ""\n', "po", { Play: "العب" });
  assert.match(out, /msgstr "العب"/);
});

test("applyTranslations godot fills ar column", () => {
  const out = applyTranslations("keys,en,ar\nPLAY,Play,\n", "godot", { PLAY: "العب" });
  assert.match(out, /PLAY,Play,العب/);
});

/* Translator: mock */
test("mock translator translates known UI strings", async () => {
  const t = createTranslator({ provider: "mock" });
  const [r] = await t.translateBatch([{ key: "menu.play", source: "Play" }]);
  assert.equal(r.translated, "العب");
  assert.equal(r.confidence, 1);
});

test("mock translator preserves placeholders", async () => {
  const t = createTranslator({
    provider: "mock",
    dictionary: { "hello ⟦0⟧": "مرحبًا ⟦0⟧" },
  });
  const [r] = await t.translateBatch([{ key: "hi", source: "Hello {name}" }]);
  assert.equal(r.translated, "مرحبًا {name}");
  assert.deepEqual(r.issues, []);
});

test("mock pipeline end-to-end localizeContent", async () => {
  const { content, report } = await localizeContent(
    '{"menu":{"play":"Play","settings":"Settings"}}',
    "json",
    createTranslator({ provider: "mock" }),
  );
  const parsed = JSON.parse(content);
  assert.equal(parsed.menu.play, "العب");
  assert.equal(parsed.menu.settings, "الإعدادات");
  assert.equal(report.coverage, 100);
});

test("localizeContent reshape option", async () => {
  const { content } = await localizeContent(
    '{"play":"Play"}', "json",
    createTranslator({ provider: "mock" }),
    { reshape: true },
  );
  assert.ok(!JSON.parse(content).play.includes("العب"));
});

test("translator requires API key for real providers", () => {
  const saved = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    assert.throws(() => createTranslator({ provider: "openai" }), /Missing API key/);
  } finally {
    if (saved) process.env.OPENAI_API_KEY = saved;
  }
});

/* Translator: fake-fetch provider tests (no network) */
function fakeFetch(responseBody, capture) {
  return async (url, init) => {
    capture.url = url;
    capture.init = init;
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => responseBody,
      text: async () => JSON.stringify(responseBody),
    };
  };
}

test("openai provider sends context-aware prompt and parses JSON", async () => {
  const capture = {};
  const t = createTranslator({
    provider: "openai",
    apiKey: "test-key",
    fetch: fakeFetch(
      { choices: [{ message: { content: '[{"key":"npc.2","translated":"هذا صحيح!"}]' } }] },
      capture,
    ),
  });
  const results = await t.translateBatch([
    { key: "npc.1", source: "Turn right." },
    { key: "npc.2", source: "That's right!" },
  ]);
  const body = JSON.parse(capture.init.body);
  assert.match(body.messages[0].content, /Disambiguate polysemous/);
  assert.match(body.messages[1].content, /Turn right/); // neighbor context sent
  assert.equal(results[1].translated, "هذا صحيح!");
});

test("anthropic provider shape", async () => {
  const capture = {};
  const t = createTranslator({
    provider: "anthropic",
    apiKey: "test-key",
    fetch: fakeFetch(
      { content: [{ type: "text", text: '[{"key":"a","translated":"العب"}]' }] },
      capture,
    ),
  });
  const [r] = await t.translateBatch([{ key: "a", source: "Play" }]);
  assert.equal(r.translated, "العب");
  assert.equal(capture.init.headers["x-api-key"], "test-key");
});

test("gemini provider shape", async () => {
  const capture = {};
  const t = createTranslator({
    provider: "gemini",
    apiKey: "test-key",
    fetch: fakeFetch(
      { candidates: [{ content: { parts: [{ text: '[{"key":"a","translated":"العب"}]' }] } }] },
      capture,
    ),
  });
  const [r] = await t.translateBatch([{ key: "a", source: "Play" }]);
  assert.equal(r.translated, "العب");
  assert.match(capture.url, /generativelanguage/);
});

test("provider retries on 429 then succeeds", async () => {
  let calls = 0;
  const t = createTranslator({
    provider: "openai",
    apiKey: "test-key",
    fetch: async () => {
      calls++;
      if (calls === 1) {
        return {
          ok: false, status: 429,
          headers: { get: () => "0" },
          text: async () => "rate limited",
          json: async () => ({}),
        };
      }
      return {
        ok: true, status: 200,
        headers: { get: () => null },
        json: async () => ({ choices: [{ message: { content: '[{"key":"a","translated":"العب"}]' } }] }),
        text: async () => "",
      };
    },
  });
  const [r] = await t.translateBatch([{ key: "a", source: "Play" }]);
  assert.equal(calls, 2);
  assert.equal(r.translated, "العب");
});

test("back-translation check flags meaning drift", async () => {
  let calls = 0;
  const t = createTranslator({
    provider: "openai",
    apiKey: "test-key",
    backTranslationCheck: true,
    fetch: async () => {
      calls++;
      const content = calls === 1
        ? '[{"key":"a","translated":"افتح الباب السحري الآن"}]'
        : '[{"key":"a","translated":"The dragon sleeps under the mountain"}]';
      return {
        ok: true, status: 200,
        headers: { get: () => null },
        json: async () => ({ choices: [{ message: { content } }] }),
        text: async () => "",
      };
    },
  });
  const [r] = await t.translateBatch([
    { key: "a", source: "Open the magic door now" },
  ]);
  assert.ok(r.flags.some((f) => f.type === "back-translation"));
  assert.equal(r.needsReview, true);
});

/* CLI */
const cli = fileURLToPath(new URL("../bin/game-arabizer.js", import.meta.url));

test("CLI reshape", () => {
  const out = execFileSync("node", [cli, "reshape", "لا"], { encoding: "utf8" }).trim();
  assert.equal(out, "\uFEFB");
});

test("CLI scan + translate mock + check", () => {
  const dir = mkdtempSync(join(tmpdir(), "game-arabizer-"));
  const src = join(dir, "en.json");
  const out = join(dir, "ar.json");
  writeFileSync(src, JSON.stringify({ menu: { play: "Play", settings: "Settings" } }));
  const scan = execFileSync("node", [cli, "scan", src], { encoding: "utf8" });
  assert.match(scan, /2 translatable strings/);
  const translated = execFileSync(
    "node", [cli, "translate", src, "--provider", "mock", "--out", out],
    { encoding: "utf8" },
  );
  assert.match(translated, /Coverage: 100%/);
  assert.equal(JSON.parse(readFileSync(out, "utf8")).menu.play, "العب");
  const csv = join(dir, "strings.csv");
  writeFileSync(csv, "key,source,target\nplay,Play,العب\n");
  const check = execFileSync("node", [cli, "check", csv], { encoding: "utf8" });
  assert.match(check, /Coverage: 100%/);
});

/* v1.1.0: Android XML, properties/INI, QA limits, provider robustness */

test("detect + extract Android strings.xml (skips translatable=false)", () => {
  const xml = `<resources>
    <string name="play">Play</string>
    <string name="brand" translatable="false">Phoenix</string>
    <string name="hp">Health: %1$d</string>
    <plurals name="coins"><item quantity="one">%d coin</item><item quantity="other">%d coins</item></plurals>
    <string-array name="diff"><item>Easy</item><item>Hard</item></string-array>
  </resources>`;
  assert.equal(detectFormat("strings.xml"), "xml");
  const entries = extractStrings(xml, "xml");
  assert.deepEqual(entries.map((e) => e.key),
    ["play", "hp", "coins.one", "coins.other", "diff[0]", "diff[1]"]);
  assert.match(entries[2].context, /plural/);
  assert.deepEqual(findPlaceholders("Health: %1$d"), ["%1$d"]);
});

test("write Android strings.xml back, preserving untouched nodes", () => {
  const xml = `<resources><string name="play">Play</string><string name="brand" translatable="false">Phoenix</string></resources>`;
  const out = applyTranslations(xml, "xml", { play: "العب" });
  assert.match(out, /<string name="play">العب<\/string>/);
  assert.match(out, /translatable="false">Phoenix</);
});

test("extract + write .properties and INI with sections", () => {
  assert.equal(detectFormat("messages.properties"), "properties");
  assert.equal(detectFormat("game.ini"), "ini");
  const props = "# comment\nmenu.play=Play\nmenu.quit=Quit\n";
  assert.deepEqual(extractStrings(props, "properties").map((e) => e.key),
    ["menu.play", "menu.quit"]);
  assert.match(applyTranslations(props, "properties", { "menu.play": "العب" }),
    /# comment\nmenu\.play=العب/);
  const ini = "[menu]\nplay=Play\n[hud]\nplay=Play HUD\n";
  assert.deepEqual(extractStrings(ini, "ini").map((e) => e.key), ["menu.play", "hud.play"]);
  const out = applyTranslations(ini, "ini", { "hud.play": "العب" });
  assert.match(out, /\[menu\]\nplay=Play\n\[hud\]\nplay=العب/);
});

test("QA flags UI length limits and dropped numbers", () => {
  const long = qaFlags("Settings", "إعدادات اللعبة الرئيسية", { key: "menu.settings", maxChars: { "menu.": 10 } });
  assert.ok(long.some((f) => f.type === "length-limit"));
  const dropped = qaFlags("Deal 50 damage", "ألحق ضررًا بالعدو", {});
  assert.ok(dropped.some((f) => f.type === "number-mismatch"));
  const arabicDigits = qaFlags("Deal 50 damage", "ألحق ٥٠ من الضرر", {});
  assert.ok(!arabicDigits.some((f) => f.type === "number-mismatch"));
});

test("coverageReport reports limits, glossary violations, inconsistency", () => {
  const report = coverageReport([
    { key: "menu.settings", source: "Settings", target: "إعدادات اللعبة الرئيسية" },
    { key: "pause.settings", source: "Settings", target: "الضبط" },
  ], { maxChars: { "menu.": 10 } });
  assert.equal(report.lengthLimitIssues.length, 1);
  assert.equal(report.glossaryViolations.length, 1);
  assert.equal(report.inconsistent.length, 1);
  assert.equal(report.inconsistent[0].translations.length, 2);
  assert.equal(report.needsReview, 2);
});

test("provider retries network failures, not 401s, and times out", async () => {
  let calls = 0;
  const flaky = async () => {
    calls++;
    if (calls < 3) throw new Error("ECONNRESET");
    return { ok: true, status: 200, headers: { get: () => null },
      json: async () => ({ choices: [{ message: { content: '[{"key":"a","translated":"مرحبًا"}]' } }] }),
      text: async () => "" };
  };
  const t = createTranslator({ provider: "openai", apiKey: "x", fetch: flaky, retryBaseDelayMs: 1 });
  const [r] = await t.translateBatch([{ key: "a", source: "Hello" }]);
  assert.equal(r.translated, "مرحبًا");
  assert.equal(calls, 3);

  let calls401 = 0;
  const badKey = async () => { calls401++; return { ok: false, status: 401,
    headers: { get: () => null }, text: async () => "bad key" }; };
  await assert.rejects(
    createTranslator({ provider: "openai", apiKey: "x", fetch: badKey, retryBaseDelayMs: 1 })
      .translateBatch([{ key: "a", source: "Hello" }]),
    /HTTP 401 \(authentication failed/);
  assert.equal(calls401, 1);

  const hang = (url, init) => new Promise((_, reject) =>
    init.signal.addEventListener("abort", () => {
      const e = new Error("aborted"); e.name = "AbortError"; reject(e);
    }));
  await assert.rejects(
    createTranslator({ provider: "gemini", apiKey: "x", fetch: hang, timeoutMs: 20, retries: 0 })
      .translateBatch([{ key: "a", source: "Hello" }]),
    /timed out after 20ms/);
});

test("provider response missing a key is flagged, options validated", async () => {
  const empty = async () => ({ ok: true, status: 200, headers: { get: () => null },
    json: async () => ({ choices: [{ message: { content: "[]" } }] }), text: async () => "" });
  const [r] = await createTranslator({ provider: "openai", apiKey: "x", fetch: empty })
    .translateBatch([{ key: "a", source: "Hello" }]);
  assert.ok(r.flags.some((f) => f.type === "missing-from-response"));
  assert.throws(() => createTranslator({ style: "klingon" }), /Unknown style/);
  assert.throws(() => createTranslator({ chunkSize: 0 }), /chunkSize/);
});

test("CLI rejects unknown flags cleanly and checks with --max-chars", () => {
  const dir = mkdtempSync(join(tmpdir(), "game-arabizer-"));
  const csv = join(dir, "strings.csv");
  writeFileSync(csv, "key,source,target\nmenu.settings,Settings,إعدادات اللعبة الرئيسية\n");
  let out = "";
  try {
    execFileSync("node", [cli, "check", csv, "--max-chars", "10"], { encoding: "utf8" });
  } catch (err) { out = err.stdout; }
  assert.match(out, /length limit \[menu\.settings\]/);
  assert.throws(
    () => execFileSync("node", [cli, "check", csv, "--nope"], { encoding: "utf8", stdio: "pipe" }),
    /Unknown flag: --nope/);
});

/* Dialects */
test("dialect registry: 45 dialects, country -> region hierarchy", () => {
  assert.equal(DIALECT_IDS.length, 45);
  for (const id of ["fusha","saudi","qassimi","hijazi","najdi","sharqi","janubi","shamali",
    "gulf","kuwaiti","emirati","qatari","bahraini","omani","egyptian","saidi","alexandrian",
    "levantine","syrian","lebanese","palestinian","jordanian","iraqi","baghdadi","basrawi",
    "moslawi","moroccan","tangier","hassaniya","algerian","algiers","orani","tunisian",
    "tunis","sfaxi","libyan","tripolitanian","benghazi","yemeni","sanaani","adeni","hadrami",
    "sudanese","khartoumi","darfuri"]) assert.ok(DIALECTS[id], id);
  assert.deepEqual([...DIALECT_HIERARCHY.saudi],
    ["qassimi","hijazi","najdi","sharqi","janubi","shamali"]);
  assert.equal(DIALECTS.qassimi.parent, "saudi");
  assert.equal(DIALECTS.baghdadi.parent, "iraqi");
  assert.equal(DIALECTS.sanaani.parent, "yemeni");
  assert.match(DIALECTS.qassimi.profile.particles, /وشلونك|هالحين/);
  assert.match(DIALECTS.qassimi.profile.spelling, /قهيوة/);
  assert.match(DIALECTS.hijazi.profile.future, /حـ/);
  assert.match(DIALECTS.sanaani.profile.future, /شـ/);
  assert.match(DIALECTS.hadrami.profile.particles, /بغيت/);
  assert.notEqual(DIALECTS.kuwaiti, DIALECTS.gulf);
  assert.match(DIALECTS.kuwaiti.profile.particles, /خوش/);
  assert.match(DIALECTS.kuwaiti.profile.questions, /شكو/);
  for (const d of Object.values(DIALECTS)) {
    assert.ok(d.examples.length >= 3, d.id);
    assert.ok(d.profile.negation && d.profile.future && d.profile.questions, d.id);
  }
});

test("resolveDialect aliases incl. legacy styles", () => {
  assert.equal(resolveDialect("formal"), "fusha");
  assert.equal(resolveDialect("dialect-sa"), "saudi");
  assert.equal(resolveDialect("dialect-eg"), "egyptian");
  assert.equal(resolveDialect("kw"), "kuwaiti");
  assert.equal(resolveDialect("qassimi"), "qassimi");
  assert.equal(resolveDialect("قصيمية"), "qassimi");
  assert.equal(resolveDialect("najdi"), "najdi");
  assert.equal(resolveDialect("ae"), "emirati");
  assert.equal(resolveDialect("sy"), "syrian");
  assert.equal(resolveDialect("baghdadi"), "baghdadi");
  assert.equal(resolveDialect("darija"), "moroccan");
  assert.equal(resolveDialect("klingon"), null);
  assert.throws(() => getDialect("klingon"), /Unknown dialect/);
  assert.throws(() => createTranslator({ dialect: "klingon" }), /Unknown dialect/);
});

test("buildPrompt injects dialect profile, examples, glossary overrides", () => {
  const eg = buildPrompt([{ key: "dialogue.1", source: "Come on!" }], { dialect: "egyptian" }).system;
  assert.match(eg, /Egyptian dialect/);
  assert.match(eg, /عايز/);
  assert.match(eg, /ما\.\.\.ش/);
  assert.match(eg, /دلوقتي/);
  assert.match(eg, /"now" -> "دلوقتي"/);
  const kw = buildPrompt([{ key: "a", source: "Hi" }], { dialect: "kuwaiti" }).system;
  assert.match(kw, /Kuwaiti dialect/);
  assert.match(kw, /چذي/);
  assert.match(kw, /شلونك/);
  assert.match(kw, /"come on" -> "يالله"/);
  // User glossary still wins over dialect overrides.
  const user = buildPrompt([{ key: "a", source: "Now" }],
    { dialect: "egyptian", glossary: { now: "حالًا" } }).system;
  assert.match(user, /"now" -> "حالًا"/);
});

test("mixed mode prompt: dialogue dialect, UI formal", () => {
  const { system } = buildPrompt([{ key: "menu.play", source: "Play" }],
    { dialect: "saudi", mixed: true });
  assert.match(system, /MIXED MODE/);
  assert.match(system, /menus, settings, buttons, HUD labels/);
});

test("mock provider speaks the requested dialect", async () => {
  const line = "Come on, hero! We need to hurry — the boss is waiting for us now, and I want that treasure!";
  const ma = await createTranslator({ dialect: "moroccan" })
    .translateBatch([{ key: "dialogue.1", source: line }]);
  assert.match(ma[0].translated, /بغيت/);
  assert.match(ma[0].translated, /دابا/);
  assert.ok(!ma[0].flags.some((f) => f.type.startsWith("dialect")));
  const kw = await createTranslator({ dialect: "kuwaiti" })
    .translateBatch([{ key: "dialogue.1", source: "How are you? This is a really nice sword!" }]);
  assert.match(kw[0].translated, /شلونك/);
  assert.match(kw[0].translated, /خوش/);
  const now = await createTranslator({ dialect: "egyptian" })
    .translateBatch([{ key: "a", source: "Now" }]);
  assert.equal(now[0].translated, "دلوقتي");
  assert.equal(createTranslator({ style: "dialect-sa" }).dialect, "saudi");
});

test("dialect QA: missing markers and wrong-dialect leakage", () => {
  const formalLine = "هيا أيها البطل علينا أن نسرع الآن قبل فوات الأوان";
  const missing = dialectQaFlags("Hurry up hero we must go now", formalLine,
    { dialect: "egyptian", key: "dialogue.1" });
  assert.ok(missing.some((f) => f.type === "dialect-missing"));
  const egyptianInSaudi = dialectQaFlags("I want it now hero come here",
    "أنا عايز الكنز دلوقتي يا بطل تعالى هنا بسرعة", { dialect: "saudi", key: "dialogue.1" });
  assert.ok(egyptianInSaudi.some((f) => f.type === "dialect-mismatch"));
  const goodSaudi = dialectQaFlags("I want it now hero come here",
    "أبغى الكنز الحين يا بطل تعال هنا بسرعة", { dialect: "saudi", key: "dialogue.1" });
  assert.equal(goodSaudi.length, 0);
  // Short UI strings are exempt from dialect-missing.
  assert.equal(dialectQaFlags("Play", "العب", { dialect: "moroccan", key: "menu.play" }).length, 0);
  // Fusha flags dialect leakage.
  const leak = dialectQaFlags("I want it now", "أنا عايز ده دلوقتي", { dialect: "fusha" });
  assert.ok(leak.some((f) => f.type === "dialect-mismatch"));
  // Mixed mode: dialect in a UI string is a mismatch, formal UI is fine.
  const uiDialect = dialectQaFlags("Settings", "إعدادات دلوقتي", { dialect: "egyptian", mixed: true, key: "menu.settings" });
  assert.ok(uiDialect.some((f) => f.type === "dialect-mismatch"));
  assert.equal(dialectQaFlags("Settings", "الإعدادات", { dialect: "egyptian", mixed: true, key: "menu.settings" }).length, 0);
  // qaFlags integration.
  const viaQa = qaFlags("Hurry up hero we must go now", formalLine,
    { dialect: "levantine", key: "dialogue.2" });
  assert.ok(viaQa.some((f) => f.type === "dialect-missing"));
});

test("detectDialect scores shared and unique markers", () => {
  const kw = detectDialect("شلونك؟ هذا خوش سيف وايد قوي، مو چذي؟");
  assert.ok((kw.scores.kuwaiti ?? 0) >= 4);
  const ma = detectDialect("بغيت نمشيو دابا، بزاف ديال الوقت ضاع");
  assert.ok((ma.scores.moroccan ?? 0) >= 3);
});

test("CLI dialects command and --dialect translate", () => {
  const list = execFileSync("node", [cli, "dialects"], { encoding: "utf8" });
  assert.match(list, /kuwaiti\s+Kuwaiti/);
  assert.match(list, /qassimi\s+Qassimi/);
  assert.match(list, /baghdadi/);
  assert.match(list, /moroccan/);
  const dir = mkdtempSync(join(tmpdir(), "game-arabizer-"));
  const input = join(dir, "en.json");
  const out = join(dir, "ar.json");
  writeFileSync(input, JSON.stringify({ dialogue: { line: "Now" } }));
  execFileSync("node", [cli, "translate", input, "--provider", "mock",
    "--dialect", "qassimi", "--out", out], { encoding: "utf8" });
  assert.match(readFileSync(out, "utf8"), /هالحين/);
});

/* v1.4.0: XLIFF + broader placeholder protection */
const XLF12 = `<?xml version="1.0" encoding="UTF-8"?>
<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2">
  <file source-language="en" datatype="plaintext" original="menu">
    <body>
      <trans-unit id="menu.play"><source>Play</source><note>main menu</note></trans-unit>
      <trans-unit id="menu.hello"><source>Hello <x id="1"/>{name} &amp; co</source><target>old</target></trans-unit>
      <trans-unit id="skip" translate="no"><source>Keep</source></trans-unit>
    </body>
  </file>
</xliff>`;
const XLF2 = `<?xml version="1.0"?>
<xliff version="2.0" xmlns="urn:oasis:names:tc:xliff:document:2.0" srcLang="en">
  <file id="f1"><unit id="u1"><segment><source>Settings</source></segment></unit>
  <unit id="u2"><segment><source>One</source></segment><segment><source>Two</source></segment></unit></file>
</xliff>`;

test("xliff: detect and extract 1.2 (skips translate=no, keeps tags)", () => {
  assert.equal(detectFormat("Menu.xlf"), "xliff");
  assert.equal(detectFormat("Menu.xliff"), "xliff");
  const e = extractStrings(XLF12, "xliff");
  assert.deepEqual(e.map((x) => x.key), ["menu.play", "menu.hello"]);
  assert.equal(e[0].context, "main menu");
  assert.equal(e[1].target, "old");
  assert.equal(e[1].source, 'Hello <x id="1"/>{name} &amp; co');
});

test("xliff: writer sets/replaces targets, declares ar, keeps untouched units", () => {
  const out = applyTranslations(XLF12, "xliff", { "menu.play": "العب", "menu.hello": 'مرحبًا <x id="1"/>{name} & شركاه' });
  assert.match(out, /<source>Play<\/source><target state="translated">العب<\/target>/);
  assert.match(out, /<target state="translated">مرحبًا <x id="1"\/>\{name\} &amp; شركاه<\/target>/);
  assert.doesNotMatch(out, /old/);
  assert.match(out, /target-language="ar"/);
  assert.match(out, /<trans-unit id="skip" translate="no"><source>Keep<\/source><\/trans-unit>/);
  assert.deepEqual(extractStrings(out, "xliff").map((x) => x.target).filter(Boolean).length, 2);
});

test("xliff 2.0: units, multi-segment keys, trgLang", () => {
  const e = extractStrings(XLF2, "xliff");
  assert.deepEqual(e.map((x) => x.key), ["u1", "u2#0", "u2#1"]);
  const out = applyTranslations(XLF2, "xliff", { u1: "الإعدادات", "u2#1": "اثنان" });
  assert.match(out, /<target>الإعدادات<\/target>/);
  assert.match(out, /<source>Two<\/source><target>اثنان<\/target>/);
  assert.doesNotMatch(out, /<source>One<\/source><target>/);
  assert.match(out, /trgLang="ar"/);
});

test("xliff: mock pipeline round trip keeps inline tags and placeholders", async () => {
  const { content, report } = await localizeContent(XLF12, "xliff", createTranslator({ provider: "mock" }));
  assert.match(content, /<target[^>]*>[^<]*العب/);
  assert.ok(extractStrings(content, "xliff").every((e) => e.target));
  assert.ok(report);
});

test("placeholders: printf flags, named, ${var}, entities, RPG codes, @var@", () => {
  const cases = ["%-5d", "%05.2f", "%1$s", "%(name)s", "%3$-8.2f", "${user}", "&amp;", "\\C[2]", "\\V[1]", "@name@", "%%", "\\t"];
  for (const p of cases) {
    assert.deepEqual(findPlaceholders(`a ${p} b`), [p], p);
  }
  assert.deepEqual(findPlaceholders("50% off today"), []);
  assert.deepEqual(findPlaceholders("100% of players"), []);
  const { text, map } = protectPlaceholders("Hi %(name)s, you have %05d &amp; ${x}");
  assert.equal(restorePlaceholders(text, map), "Hi %(name)s, you have %05d &amp; ${x}");
  assert.ok(validatePlaceholders("Gold: %-5d", "ذهب: ").length > 0);
});
