# CHANGES-BY-OTHER-AI (game-arabizer) — session 2026-12-17, for Muse's review

| File | Version | Why | Evidence |
|---|---|---|---|
| test/index.test.js (line ~436) | 1.4.0 | CLI path used `URL.pathname` → failed when folder has a space (`%20`) | baseline was failing CLI tests; now 64/64 |
| src/index.js | 1.4.0 | XLIFF 1.2/2.x extract+write (`extractXliff`, `applyXliff`, `detectFormat` .xlf/.xliff) | 4 new tests |
| src/index.js (`PLACEHOLDER_RE`) | 1.4.0 | printf flags, `%(n)s`, `${v}`, `@v@`, entities, `\C[2]`, `\t`, `%%`; "50% off" not matched | 1 new test |
| src/index.d.ts, bin/game-arabizer.js | 1.4.0 | "xliff" format type / help text | — |
| package.json | 1.4.0 | version bump (NOT published) | — |
| README.md, CHANGELOG.md | 1.4.0 | honest docs of the above | — |
| examples/menu.xlf | 1.4.0 | sample | Renders/xliff-cli-proof.txt |

Tests: 69 total, 69 pass, 0 fail (`npm test`). Private: nothing published.
