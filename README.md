# game-arabizer 🎮

**AI-powered Arabic localization pipeline for games** — extract strings from
a game's localization files, translate them with context-aware AI
(OpenAI / Claude / Gemini) or an offline mock, enforce a gaming glossary,
QA the result, reshape Arabic for engines without RTL support, and write
the localized files back.

```bash
npm install game-arabizer
# or use the CLI directly:
npx game-arabizer translate examples/en.json --provider mock --out ar.json
```

## Honest scope — read this first

This tool localizes games **through their localization/text files**: the
legitimate, supported path professional localization teams use. It does
**not** inject into, patch, or read the memory of running game processes,
and it never will. Memory injection is indistinguishable from cheating
tools, gets accounts banned by anti-cheat systems, and violates most
games' terms of service.

- Localize games you have the rights to, games that support
  mods/localization, or your own projects. Many indie studios welcome
  community Arabic localization — ask them.
- An experimental live OCR-overlay concept is documented in
  [docs/LIVE-OVERLAY.md](docs/LIVE-OVERLAY.md), including why it is
  fragile and where the ToS lines are. No overlay/injection code ships.

## Why not literal translation?

Word-for-word machine translation ruins games. The classic failure is a
polysemous word translated by dictionary default instead of by meaning:

| Source (with context) | ❌ Literal | ✅ Context-aware |
| --- | --- | --- |
| Guard: "Turn **right** at the gate." | انعطف **يمينك** عند البوابة | انعطف **يمينًا** عند البوابة |
| Guard: "That's **right**!" | هذا **يمينك**! | هذا **صحيح**! |
| Guard: "You have no **right** to enter." | ليس لديك **يمين** للدخول | ليس لك **حق** في الدخول |
| NPC: "Break a leg out there!" (idiom) | اكسر ساقًا هناك! | بالتوفيق هناك! |
| Button: "Save" (UI, must stay short) | عملية الحفظ | حفظ |

> These are illustrative examples of the prompt approach described below,
> not measured benchmark results. Actual output depends on the AI provider
> and model you choose, and flagged strings should get human review.

How game-arabizer pursues that quality:

1. **Context-aware batching** — strings are never sent in isolation. Each
   one travels with its key name, speaker/scene note, file grouping, and
   the neighboring lines before and after it, so dialogue reads as one
   conversation and menus as one screen.
2. **A professional-localizer system prompt** — disambiguate polysemy by
   context (right/left, save, charge, level, party, draw, fire…),
   localize idioms instead of translating them literally, keep UI strings
   short, preserve character voice, correct Arabic gender/number
   agreement, no Arabizi. The exact prompt is inspectable via
   `buildPrompt()` / `systemPrompt()`.
3. **Built-in gaming glossary** — 70+ EN→AR terms shipped in the package
   (`quest` = المهمة, `inventory` = المخزون, `respawn` = إعادة الإحياء…)
   merged under your own glossary, so terminology stays consistent across
   the whole game.
4. **Placeholder protection** — `{0}`, `{name}`, `%s`, `<color=…>`,
   `[b]tags[/b]`, `{{mustache}}`, `$VAR` are replaced with inert tokens
   before translation and restored after; mismatches are flagged.
5. **QA pass with flags** — placeholder mismatch, glossary violations,
   length explosion (UI overflow risk), per-UI **character limits**
   (`maxChars: { "menu.": 16, "hud.": 24 }`, longest key prefix wins),
   dropped/changed **numbers**, the same source string translated two
   different ways anywhere in the file (**inconsistency**), untranslated
   Latin words left in the Arabic, and optional **back-translation
   checking** (translate the Arabic back to English and flag meaning
   drift). Flagged entries carry `needsReview` and a confidence score
   for human review.
6. **45 dialects in a country → region hierarchy** — فصحى plus
   general country dialects (Saudi, Gulf, Egyptian, Levantine,
   Iraqi, Moroccan, Algerian, Tunisian, Libyan, Yemeni, Sudanese,
   Palestinian, Jordanian) and region dialects under each: Saudi
   (qassimi قصيمية, hijazi, najdi, sharqi, janubi, shamali), Gulf
   states (kuwaiti, emirati, qatari, bahraini, omani), Egypt
   (saidi, alexandrian), Levant (syrian, lebanese), Iraq
   (baghdadi, basrawi, moslawi), Morocco (tangier, hassaniya),
   Algeria (algiers, orani), Tunisia (tunis, sfaxi), Libya
   (tripolitanian, benghazi), Yemen (sanaani, adeni, hadrami),
   Sudan (khartoumi, darfuri). Pick general (`--dialect saudi`)
   or region-specific (`--dialect qassimi`). Each dialect is a designed
   register: grammar profile (pronouns, negation, future, question
   words), signature particles, spelling conventions, glossary
   overrides and few-shot example lines injected into the prompt —
   plus QA that flags dialogue with no dialect markers
   (`dialect-missing`) or markers from the wrong dialect
   (`dialect-mismatch`). `--mixed` keeps dialogue in the dialect and
   menus/UI/system text in clear فصحى.

## Quickstart

Offline first (no API key, deterministic mock dictionary):

```bash
npx game-arabizer scan examples/dialogue.csv
npx game-arabizer translate examples/en.json --provider mock --out ar.json
npx game-arabizer check examples/dialogue.csv
```

Real AI translation (keys from the environment only, never hardcoded):

```bash
export ANTHROPIC_API_KEY=...   # or OPENAI_API_KEY / GEMINI_API_KEY
npx game-arabizer translate examples/dialogue.csv \
  --provider anthropic \
  --glossary examples/glossary.csv \
  --dialect saudi --mixed \
  --out dialogue.ar.csv
```

Library use:

```js
import { createTranslator, localizeContent } from "game-arabizer";
import { readFileSync, writeFileSync } from "node:fs";

const translator = createTranslator({
  provider: "anthropic",          // 'mock' | 'openai' | 'anthropic' | 'gemini'
  dialect: "qassimi",             // any of the 45 dialect ids below
  mixed: true,                    // dialogue in dialect, UI in فصحى
  glossary: { "Phoenix Egg": "بيضة العنقاء" },
  backTranslationCheck: true,     // optional meaning-drift QA
});

const { content, report } = await localizeContent(
  readFileSync("en.json", "utf8"), "json", translator,
);
writeFileSync("ar.json", content);
console.log(report.coverage, report.needsReview);
```

> v1.4.0 placeholder protection now also covers printf flags/width (`%-5d`, `%05.2f`), named (`%(name)s`), `${var}`, `@var@`, HTML entities, RPG Maker `\C[2]`/`\V[1]` and `\t`. Unity `.asset` string tables / binary formats are NOT supported; export them to XLIFF or CSV first.

## Dialects — pick your register

Same line, every dialect: *"Come on, hero! We need to hurry — the boss
is waiting for us now, and I want that treasure!"*

| id | اللهجة | Example |
| --- | --- | --- |
| `fusha` | الفصحى | هيا أيها البطل! علينا أن نسرع — الزعيم ينتظرنا الآن، وأريد ذلك الكنز! |
| `saudi` | السعودية | يلا يا بطل! لازم نسرع — الزعيم ينتظرنا الحين، وأبغى ذاك الكنز! |
| `qassimi` | القصيمية | يالله يا بطل! لازم نسرع — الزعيم ينتظرنا هالحين، وأبي ذاك الكنز! |
| `hijazi` | الحجازية | يلا يا بطل! لازم نسرع — الزعيم يستنانا دحين، وأبغى ذاك الكنز! |
| `baghdadi` | البغدادية | يلا يا بطل! لازم نستعجل — الزعيم ينتظرنا هسه، وآني أريد ذاك الكنز! |
| `sanaani` | الصنعانية | يلا يا بطل! لازم نستعجل — الزعيم ينتظرنا ذلحينه، وأنا أشتي ذاك الكنز! |
| `gulf` | الخليجية | يلا يا بطل! لازم نستعجل — الزعيم ينطرنا الحين، وأبي ذاك الكنز! |
| `kuwaiti` | الكويتية | يالله يا بطل! لازم نستعجل — الزعيم ينطرنا الحين، وأبي ذاك الكنز! |
| `egyptian` | المصرية | يلا يا بطل! لازم نستعجل — الزعيم مستنينا دلوقتي، وأنا عايز الكنز ده! |
| `levantine` | الشامية | يلا يا بطل! لازم نستعجل — الزعيم ناطرنا هلق، وأنا بدي هالكنز! |
| `palestinian` | الفلسطينية | يلا يا بطل! لازم نستعجل — الزعيم بيستنانا هسا، وأنا بدي هالكنز! |
| `jordanian` | الأردنية | يلا يا بطل! لازم نستعجل — الزعيم بيستنانا هسا، وأنا بدي هالكنز! |
| `iraqi` | العراقية | يلا يا بطل! لازم نستعجل — الزعيم ينتظرنا هسه، وآني أريد ذاك الكنز! |
| `moroccan` | المغربية (الدارجة) | يلا يا بطل! خاصنا نزربو — الزعيم كيتسنانا دابا، وأنا بغيت داك الكنز! |
| `algerian` | الجزائرية (الدارجة) | يلا يا بطل! لازم نزربو — الزعيم يستنى فينا ضرك، وأنا حبيت ذاك الكنز! |
| `tunisian` | التونسية | يلا يا بطل! يلزمنا نزربو — الزعيم يستنى فينا توة، وأنا نحب هاك الكنز! |
| `libyan` | الليبية | يلا يا بطل! لازم نستعجلو — الزعيم يستنى فينا توا، وأنا نبي هذاك الكنز! |
| `yemeni` | اليمنية | يلا يا بطل! لازم نستعجل — الزعيم ينتظرنا دحين، وأنا أشتي ذاك الكنز! |
| `sudanese` | السودانية | يلا يا بطل! لازم نستعجل — الزعيم منتظرنا هسي، وأنا داير الكنز داك! |

```bash
npx game-arabizer dialects                       # list + example line each
npx game-arabizer translate dialogue.csv --provider anthropic \
  --dialect moroccan --mixed --out dialogue.ar.csv
npx game-arabizer check dialogue.ar.csv --dialect moroccan --mixed
```

Region rows above are examples — `game-arabizer dialects` lists all
45 grouped country → region. Aliases work too (`kw` → kuwaiti,
`قصيمية` → qassimi, `darija` → moroccan, legacy
`formal`/`dialect-sa`/`dialect-eg` → fusha/saudi/egyptian). Dialect
profiles capture widely-shared features for game dialogue; every
dialect varies by region, so a native reviewer from your target
audience is still the final judge.

## Supported formats

| Format | Extract | Write back | Notes |
| --- | --- | --- | --- |
| JSON (nested) | ✅ | ✅ | dot/bracket paths as keys |
| RPG Maker MV/MZ data JSON | ✅ | ✅ | treated as JSON with paths |
| CSV `key,source,target` | ✅ | ✅ | adds `ar` column if missing |
| Godot translation CSV `keys,en,ar` | ✅ | ✅ | |
| gettext PO | ✅ | ✅ | `#. context` comments preserved |
| YAML (simple subset) | ✅ | — | nested maps, scalar values |
| Ren'Py `.rpy` dialogue | ✅ | — | speaker captured as context |
| Android `strings.xml` | ✅ | ✅ | `<string>`, `<plurals>`, `<string-array>`; skips `translatable="false"` |
| XLIFF 1.2 / 2.x (`.xlf`, `.xliff`; Unity Localization exports) | ✅ | ✅ | `<trans-unit>` / `<unit><segment>`; skips `translate="no"`; inline tags (`<x/>`, `<g>`) kept verbatim and protected; sets `<target>` + `target-language="ar"` (1.2) / `trgLang="ar"` (2.x). Tested on small hand-written samples, not on real Unity projects |
| Java `.properties` | ✅ | ✅ | comments/order preserved |
| INI | ✅ | ✅ | `[section]` becomes a `section.key` prefix |

## QA example (real output)

```js
import { coverageReport } from "game-arabizer";

coverageReport([
  { key: "menu.settings", source: "Settings", target: "إعدادات اللعبة الرئيسية" },
  { key: "pause.settings", source: "Settings", target: "الضبط" },
  { key: "hud.hp", source: "Health: 50", target: "الصحة" },
], { maxChars: { "menu.": 10 } });
// lengthLimitIssues: menu.settings is 23 chars, over the 10-char UI limit
// glossaryViolations: pause.settings should use الإعدادات
// inconsistent: "Settings" -> إعدادات اللعبة الرئيسية vs الضبط
// flags: number-mismatch on hud.hp (source has 50, translation has none)
// needsReview: 3
```

The same checks run from the CLI — `check` exits 1 when coverage is
incomplete **or** anything needs review, so it works as a CI gate:

```bash
npx game-arabizer check strings.csv --glossary examples/glossary.csv --max-chars 32
```

## Arabic reshaping (engines without RTL support)

Some engines/renderers (Unity legacy Text, certain RPG Maker setups,
simple canvas renderers) cannot shape Arabic or reorder it right-to-left.
For those, `reshapeArabic()` converts logical-order Arabic into
presentation forms in visual order, with lam-alef ligatures:

```js
import { reshapeArabic } from "game-arabizer";
reshapeArabic("مرحبا بالعالم"); // presentation-form glyphs, visual order
```

**Do not reshape** when the engine already handles RTL (Godot 4, browsers,
native UI, TextMeshPro with a proper RTL fixer): there, logical-order text
is correct and reshaping would break it. CLI: `--reshape` on translate,
or `game-arabizer reshape "مرحبا"`.

## API

| Function | Description |
| --- | --- |
| `detectFormat(filename, content?)` | Guess format from name/content |
| `extractStrings(content, format)` | `[{key, source, target?, context?}]` |
| `protectPlaceholders` / `restorePlaceholders` | Inert-token round-trip |
| `validatePlaceholders(source, translated)` | Placeholder mismatch issues |
| `reshapeArabic(text)` | Presentation forms + visual order |
| `parseGlossary` / `checkGlossary` | CSV/JSON/object glossary handling |
| `GAMING_GLOSSARY` | Built-in 70+ term EN→AR gaming glossary |
| `enrichContext(entries)` | Attach neighbors + grouping |
| `buildPrompt(entries, options)` | Exact `{system, user}` prompt (inspectable) |
| `qaFlags(source, translated, options)` | Review flags for one string |
| `coverageReport(entries, options)` | Coverage %, untranslated, flags, needsReview |
| `applyTranslations(content, format, translations)` | Localized file content |
| `createTranslator(options)` | `{ translateBatch, backTranslateCheck }` |
| `localizeContent(content, format, translator, options)` | Full pipeline |

Translator options: `provider`, `apiKey` (or env var), `model`,
`glossary`, `useDefaultGlossary` (default `true`), `dialect`,
`mixed`, `style` (legacy alias),
`dictionary` (mock), `chunkSize`, `retries`, `timeoutMs` (default
60s), `maxChars`, `backTranslationCheck`, `fetch` (custom fetch for
proxies/tests). Provider calls retry 429/5xx, network failures and
timeouts with jittered exponential backoff (honoring `Retry-After`),
never retry other 4xx, and fail with the provider, status and an
actionable hint (e.g. `openai request failed: HTTP 401
(authentication failed — check the API key)`). A key missing from the
provider's response is flagged `missing-from-response` instead of
silently shipping empty.

Each result: `{key, source, translated, issues, flags, confidence,
needsReview}` — review the flagged ones; AI localization is a strong
first draft, not a replacement for a human pass on shipped dialogue.

## CLI

```bash
game-arabizer scan <file>
game-arabizer translate <file> --provider mock|openai|anthropic|gemini \
  --out <file> [--glossary <file>] [--dialect <id>] [--mixed] \
  [--style formal|dialect-sa|dialect-eg] [--reshape] [--model <model>]
game-arabizer check <file> [--glossary <file>] [--max-chars <n>] \
  [--dialect <id>] [--mixed]
game-arabizer dialects
                               # coverage + QA, exit 1 on problems/review
game-arabizer reshape "<text>"
```

## Examples & demo

`examples/` contains a sample `en.json`, `dialogue.csv`, `messages.po`,
Android `strings.xml`, `messages.properties`, a custom `glossary.csv`,
and `demo.html` (serve the folder with `npx serve .`).

## Development

```bash
npm test   # node --test, no network, no API keys needed
```

## License

[MIT](LICENSE) — Mohammed Alshehri (6afe)
