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
   length explosion (UI overflow risk), untranslated Latin words left in
   the Arabic, and optional **back-translation checking** (translate the
   Arabic back to English and flag meaning drift). Flagged entries carry
   `needsReview` and a confidence score for human review.
6. **Style registers** — `formal` (فصحى), `dialect-sa` (Saudi dialogue,
   clear فصحى menus), `dialect-eg` (Egyptian dialogue) actually change
   the prompt guidance.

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
  --style formal \
  --out dialogue.ar.csv
```

Library use:

```js
import { createTranslator, localizeContent } from "game-arabizer";
import { readFileSync, writeFileSync } from "node:fs";

const translator = createTranslator({
  provider: "anthropic",          // 'mock' | 'openai' | 'anthropic' | 'gemini'
  style: "formal",                // 'formal' | 'dialect-sa' | 'dialect-eg'
  glossary: { "Phoenix Egg": "بيضة العنقاء" },
  backTranslationCheck: true,     // optional meaning-drift QA
});

const { content, report } = await localizeContent(
  readFileSync("en.json", "utf8"), "json", translator,
);
writeFileSync("ar.json", content);
console.log(report.coverage, report.needsReview);
```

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
`glossary`, `useDefaultGlossary` (default `true`), `style`,
`dictionary` (mock), `chunkSize`, `retries` (429/5xx backoff),
`backTranslationCheck`, `fetch` (custom fetch for proxies/tests).

Each result: `{key, source, translated, issues, flags, confidence,
needsReview}` — review the flagged ones; AI localization is a strong
first draft, not a replacement for a human pass on shipped dialogue.

## CLI

```bash
game-arabizer scan <file>
game-arabizer translate <file> --provider mock|openai|anthropic|gemini \
  --out <file> [--glossary <file>] [--style formal|dialect-sa|dialect-eg] \
  [--reshape] [--model <model>]
game-arabizer check <file>     # coverage + QA, exit 1 on problems
game-arabizer reshape "<text>"
```

## Examples & demo

`examples/` contains a sample `en.json`, `dialogue.csv`, `messages.po`,
a custom `glossary.csv`, and `demo.html` (serve the folder with
`npx serve .`).

## Development

```bash
npm test   # node --test, no network, no API keys needed
```

## License

[MIT](LICENSE) — Mohammed Alshehri (6afe)
