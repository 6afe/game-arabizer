# Changelog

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
