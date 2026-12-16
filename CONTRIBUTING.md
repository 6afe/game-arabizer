# Contributing

Thanks for helping Arab players play in their language.

## Ground rules

- **File-based localization only.** Contributions that inject into,
  patch, or read the memory of running games will not be accepted —
  that path gets players banned and violates game terms.
- **Quality over literalness.** Prompt/glossary changes should include
  before/after examples showing the context that makes the new output
  correct.
- **No network in tests.** Provider tests use fake `fetch`
  implementations; the mock provider must stay deterministic.
- **No hardcoded API keys**, ever. Keys come from options/environment.

## Development

```bash
npm test
node bin/game-arabizer.js scan examples/dialogue.csv
node bin/game-arabizer.js translate examples/en.json --provider mock --out /tmp/ar.json
```

## Good first contributions

- New extraction formats (Unity Localization CSV, Unreal String Tables,
  Twine, Ink) with sample files and tests.
- Glossary additions with a note on where the term is used.
- Reshaping edge cases (more presentation forms, punctuation in RTL).
- Dialect style guidance improvements from native speakers.
