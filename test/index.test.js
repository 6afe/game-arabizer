import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  detectFormat, extractStrings, findPlaceholders, protectPlaceholders,
  restorePlaceholders, validatePlaceholders, reshapeArabic, containsArabic,
  parseGlossary, checkGlossary, GAMING_GLOSSARY, buildPrompt, enrichContext,
  qaFlags, coverageReport, applyTranslations, createTranslator, localizeContent,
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
const cli = new URL("../bin/game-arabizer.js", import.meta.url).pathname;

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
