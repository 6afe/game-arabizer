#!/usr/bin/env node
/**
 * game-arabizer CLI
 *
 *   game-arabizer scan <file>
 *   game-arabizer translate <file> --provider mock|openai|anthropic|gemini
 *                   --out <file> [--glossary <file>] [--style formal]
 *                   [--reshape] [--back-translate] [--model <model>]
 *   game-arabizer check <file> [--glossary <file>] [--max-chars <n>]
 *   game-arabizer reshape "<text>"
 *
 * API keys come from the environment only:
 *   OPENAI_API_KEY / ANTHROPIC_API_KEY / GEMINI_API_KEY
 *
 * This tool localizes games through their localization/text files.
 * It does not inject into or modify running game processes.
 */
import { readFileSync, writeFileSync } from "node:fs";
import {
  DIALECTS,
  DIALECT_IDS,
  DIALECT_HIERARCHY,
  detectFormat,
  extractStrings,
  coverageReport,
  createTranslator,
  localizeContent,
  reshapeArabic,
  version,
} from "../src/index.js";

const HELP = `game-arabizer v${version} — AI-powered Arabic localization for games

Usage:
  game-arabizer scan <file>
  game-arabizer translate <file> --provider mock|openai|anthropic|gemini --out <file>
                 [--glossary <file>] [--dialect <id>] [--mixed]
                 [--style formal|dialect-sa|dialect-eg]   (legacy alias)
                 [--reshape] [--back-translate] [--model <model>]
  game-arabizer check <file> [--glossary <file>] [--max-chars <n>]
                 [--dialect <id>] [--mixed]
  game-arabizer dialects
  game-arabizer reshape "<text>"

Dialects (45): country/general or region id, e.g. saudi, qassimi, hijazi,
  egyptian, saidi, iraqi, baghdadi, yemeni, sanaani — run: game-arabizer dialects
  --mixed = dialogue in the dialect, menus/UI/system in فصحى

Formats: json, rpgmaker (json), csv, godot (csv), po, yaml, renpy (.rpy),
         xml (Android strings.xml), xliff (.xlf/.xliff, Unity), properties, ini
API keys: OPENAI_API_KEY / ANTHROPIC_API_KEY / GEMINI_API_KEY (environment only)

Note: this localizes games through their text/localization files — the
supported path. It does not inject into running games. Do not use memory
injection tools with anti-cheat games; that violates most games' terms.`;

const BOOLEAN_FLAGS = new Set(["reshape", "back-translate", "mixed"]);
const VALUE_FLAGS = new Set([
  "provider", "out", "glossary", "style", "dialect", "model", "max-chars", "timeout",
]);

function parseFlags(args) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith("--")) { positional.push(arg); continue; }
    const name = arg.slice(2);
    if (BOOLEAN_FLAGS.has(name)) flags[name] = true;
    else if (VALUE_FLAGS.has(name)) {
      const value = args[++i];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`Flag --${name} needs a value`);
      }
      flags[name] = value;
    } else {
      throw new Error(`Unknown flag: --${name} (run game-arabizer --help)`);
    }
  }
  return { flags, positional };
}

function maxCharsFlag(flags) {
  if (flags["max-chars"] === undefined) return undefined;
  const n = Number(flags["max-chars"]);
  if (!Number.isInteger(n) || n < 1) throw new Error("--max-chars must be a positive integer");
  return n;
}

function readInput(file) {
  const content = readFileSync(file, "utf8");
  const format = detectFormat(file, content);
  return { content, format };
}

const [command, ...rest] = process.argv.slice(2);

try {
  const { flags, positional } = parseFlags(rest);
  if (!command || command === "--help" || command === "-h") {
    console.log(HELP);
  } else if (command === "--version" || command === "-v") {
    console.log(version);
  } else if (command === "dialects") {
    console.log("Dialects — country/general, with region dialects indented:");
    for (const [parent, regions] of Object.entries(DIALECT_HIERARCHY)) {
      const d = DIALECTS[parent];
      console.log(`${parent.padEnd(16)} ${d.nameEn} — ${d.nameAr}`);
      console.log(`                 "${d.examples[0].ar}"`);
      for (const id of regions) {
        const r = DIALECTS[id];
        console.log(`  ${id.padEnd(14)} ${r.nameEn} — ${r.nameAr}`);
        console.log(`                 "${r.examples[0].ar}"`);
      }
    }
  } else if (command === "reshape") {
    if (!positional.length) throw new Error('Usage: game-arabizer reshape "<text>"');
    console.log(reshapeArabic(positional.join(" ")));
  } else if (command === "scan") {
    const [file] = positional;
    if (!file) throw new Error("Usage: game-arabizer scan <file>");
    const { content, format } = readInput(file);
    const entries = extractStrings(content, format);
    console.log(`${file} (${format}): ${entries.length} translatable strings`);
    for (const e of entries) {
      console.log(`  ${e.key}${e.context ? ` [${e.context}]` : ""}: ${e.source}`);
    }
  } else if (command === "check") {
    const [file] = positional;
    if (!file) throw new Error("Usage: game-arabizer check <file>");
    const { content, format } = readInput(file);
    const glossary = flags.glossary ? readFileSync(flags.glossary, "utf8") : undefined;
    const report = coverageReport(extractStrings(content, format), {
      glossary, maxChars: maxCharsFlag(flags),
      dialect: flags.dialect ?? flags.style, mixed: Boolean(flags.mixed),
    });
    console.log(
      `Coverage: ${report.coverage}% (${report.translated}/${report.total} translated)`,
    );
    for (const key of report.untranslated) console.log(`  untranslated: ${key}`);
    for (const { key, issue } of report.placeholderIssues) {
      console.log(`  placeholder issue [${key}]: ${issue}`);
    }
    for (const { key, message } of report.lengthWarnings) {
      console.log(`  length warning [${key}]: ${message}`);
    }
    for (const { key, issue } of report.glyphIssues) {
      console.log(`  glyph issue [${key}]: ${issue}`);
    }
    for (const { key, message } of report.lengthLimitIssues) {
      console.log(`  length limit [${key}]: ${message}`);
    }
    for (const { key, message } of report.glossaryViolations) {
      console.log(`  glossary violation [${key}]: ${message}`);
    }
    for (const group of report.inconsistent) {
      const variants = group.translations
        .map((t) => `"${t.translated}" (${t.keys.join(", ")})`).join(" vs ");
      console.log(`  inconsistent: "${group.source}" -> ${variants}`);
    }
    for (const flag of report.flags) {
      console.log(`  review flag [${flag.key}] ${flag.type}: ${flag.message}`);
    }
    if (report.needsReview) console.log(`Needs human review: ${report.needsReview} strings`);
    // CI-friendly: fail on incomplete coverage or anything needing review.
    if (!report.ok || report.needsReview) process.exitCode = 1;
  } else if (command === "translate") {
    const [file] = positional;
    if (!file || !flags.out) {
      throw new Error(
        "Usage: game-arabizer translate <file> --provider mock --out <file>",
      );
    }
    const { content, format } = readInput(file);
    const glossary = flags.glossary
      ? readFileSync(flags.glossary, "utf8")
      : undefined;
    const translator = createTranslator({
      provider: flags.provider ?? "mock",
      dialect: flags.dialect,
      style: flags.style,
      mixed: Boolean(flags.mixed),
      model: flags.model,
      glossary,
      backTranslationCheck: Boolean(flags["back-translate"]),
      maxChars: maxCharsFlag(flags),
      timeoutMs: flags.timeout ? Number(flags.timeout) * 1000 : undefined,
    });
    const { content: localized, results, report } = await localizeContent(
      content,
      format,
      translator,
      { reshape: Boolean(flags.reshape), maxChars: maxCharsFlag(flags), glossary },
    );
    writeFileSync(flags.out, localized);
    const issues = results.flatMap((r) => r.issues.map((i) => `[${r.key}] ${i}`));
    console.log(
      `Translated ${results.length} strings (${translator.provider}) -> ${flags.out}`,
    );
    console.log(`Coverage: ${report.coverage}%`);
    for (const issue of issues) console.log(`  issue: ${issue}`);
    if (issues.length) process.exitCode = 1;
  } else {
    console.error(`Unknown command: ${command}\n\n${HELP}`);
    process.exitCode = 1;
  }
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exitCode = 1;
}
