# Changelog

## 1.4.0 (local, unpublished)

- **XLIFF 1.2 / 2.x** read + write (`.xlf`/`.xliff`, incl. Unity
  Localization exports): `<trans-unit>`, `<unit><segment>` (multi-segment
  units keyed `id#n`), `translate="no"` skipped, `<note>` as context,
  existing `<target>` replaced, `target-language="ar"` / `trgLang="ar"`
  declared, bare `&`/`<` escaped. Inline tags are kept verbatim and treated
  as protected placeholders.
- **Broader placeholder protection**: printf flags/width/precision
  (`%-5d`, `%05.2f`, `%3$-8.2f`), Python `%(name)s`, `${var}`, `@var@`,
  HTML entities (`&amp;`), RPG Maker `\C[2]`/`\V[1]`, `\t`, `%%`. Plain
  prose like "50% off" is not matched.
- Test fix: CLI tests now use `fileURLToPath` (they failed when the project
  path contained a space).
- Tests: 64 → 69. Not covered: Unity binary/`.asset` tables, real-project
  XLIFF samples.

## 1.3.0 (local, unpublished)

- **Region dialects for every country: 45 total**, country/general →
  region hierarchy (`DIALECT_HIERARCHY`, `parent` on region profiles,
  CLI `dialects` grouped/indented). Saudi regions: qassimi (قصيمية —
  وشلونك، هالحين، أبي، زين، يالله، diminutives قهيوة/تميرات),
  hijazi, najdi, sharqi, janubi, shamali. Gulf states: emirati,
  qatari, bahraini, omani (+ kuwaiti). Egypt: saidi, alexandrian.
  Levant: syrian, lebanese. Iraq: baghdadi, basrawi, moslawi.
  Morocco: tangier, hassaniya. Algeria: algiers, orani. Tunisia:
  tunis, sfaxi. Libya: tripolitanian, benghazi. Yemen: sanaani,
  adeni, hadrami. Sudan: khartoumi, darfuri. Each: grammar/spelling
  profile, glossary overrides, few-shot, QA markers. `najdi`/`ae`/
  `qa`/`bh`/`om`/`sy`/`lb` aliases now resolve to their region.

## 1.2.0

- **Dialect system**: 15 registers — fusha, saudi, gulf, kuwaiti
  (distinct from general Gulf: چذي، شلونك، خوش، شكو، يالله), egyptian,
  levantine, palestinian, jordanian, iraqi, moroccan, algerian,
  tunisian, libyan, yemeni, sudanese. Each carries a grammar/spelling
  profile (pronouns, negation, future marker, question words, signature
  particles), gaming-glossary overrides, and few-shot example pairs
  injected into the translation prompt.
- API/CLI: `dialect` option / `--dialect <id>` (aliases incl. `kw`,
  `darija`), `mixed` / `--mixed` (dialogue in dialect, UI in فصحى),
  `game-arabizer dialects` listing, legacy `style`
  (formal/dialect-sa/dialect-eg) still works. New exports: `DIALECTS`,
  `DIALECT_IDS`, `resolveDialect`, `getDialect`, `dialectPrompt`,
  `detectDialect`, `dialectQaFlags`, `isUiKey`.
- Dialect QA: `dialect-missing` (dialogue-length line with no markers
  of the requested dialect) and `dialect-mismatch` (markers from other
  dialects; any dialect marker in fusha or in mixed-mode UI strings).
  Mock provider answers in the requested dialect for known lines/terms.

## 1.1.0

- New formats with extract **and** write-back: Android `strings.xml`
  (`<string>`, `<plurals>` with plural-category context, `<string-array>`;
  `translatable="false"` skipped, `%1$d` placeholders protected), Java
  `.properties`, and INI (sections become `section.key`). Writers preserve
  comments, ordering and untouched lines.
- QA: per-UI character limits (`maxChars` as a number or a
  `{keyPrefix: limit}` map, per-entry `maxChars`, CLI `--max-chars`),
  dropped/changed-number detection (Arabic-Indic digits count as their
  Western equivalents), explicit `glossaryViolations` and
  `lengthLimitIssues` in `coverageReport`, and cross-file inconsistency
  detection (same source translated two ways).
- Provider robustness: per-request timeout (`timeoutMs`, CLI
  `--timeout`), retries on network failures/timeouts as well as 429/5xx
  with jittered backoff honoring `Retry-After` (seconds or HTTP-date),
  no retries on other 4xx, errors naming provider + status + hint, and
  `missing-from-response` flags when a provider omits a key. Invalid
  `style`/`chunkSize`/`retries` now throw clear errors.
- CLI: `check --glossary/--max-chars`, prints length-limit, glossary and
  inconsistency findings, exits 1 when anything needs review (CI gate),
  and rejects unknown flags with a clean error instead of a stack trace.

## 1.0.0

- Initial release.
- Extraction from JSON, RPG Maker data, CSV, Godot CSV, gettext PO,
  simple YAML, and Ren'Py dialogue, with speaker/context capture.
- Context-aware AI translation (OpenAI / Anthropic / Gemini) plus an
  offline deterministic mock provider: neighboring lines, key grouping,
  and speaker notes flow into a professional game-localizer prompt that
  disambiguates polysemy (right = يمين/صحيح/حق), localizes idioms, and
  keeps UI strings short. Styles: formal, dialect-sa, dialect-eg.
- Built-in 76-term gaming glossary (EN→AR), mergeable with user glossaries.
- Placeholder protection/restoration and validation.
- QA: coverage report, review flags (placeholder, glossary, length,
  untranslated-Latin smell), confidence scores, optional
  back-translation meaning-drift check.
- Arabic reshaping to presentation forms + visual order (lam-alef
  ligatures) for engines without complex-text support.
- Writers for JSON, RPG Maker, CSV, Godot CSV, and PO.
- CLI: scan, translate, check, reshape. API keys from environment only.
- Honest scope documentation: file-based localization only, no process
  injection; experimental OCR-overlay concept documented with
  anti-cheat/ToS warnings.
