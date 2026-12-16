#!/usr/bin/env node
/**
 * game-arabizer CLI
 *
 *   game-arabizer scan <file>
 *   game-arabizer translate <file> --provider mock|openai|anthropic|gemini
 *                   --out <file> [--glossary <file>] [--style formal]
 *                   [--reshape] [--back-translate] [--model <model>]
 *   game-arabizer check <file>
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
                 [--glossary <file>] [--style formal|dialect-sa|dialect-eg]
                 [--reshape] [--back-translate] [--model <model>]
  game-arabizer check <file>
  game-arabizer reshape "<text>"

Formats: json, rpgmaker (json), csv, godot (csv), po, yaml, renpy (.rpy)
API keys: OPENAI_API_KEY / ANTHROPIC_API_KEY / GEMINI_API_KEY (environment only)

Note: this localizes games through their text/localization files — the
supported path. It does not inject into running games. Do not use memory
injection tools with anti-cheat games; that violates most games' terms.`;

function parseFlags(args) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--reshape" || arg === "--back-translate") flags[arg.slice(2)] = true;
    else if (arg.startsWith("--")) flags[arg.slice(2)] = args[++i];
    else positional.push(arg);
  }
  return { flags, positional };
}

function readInput(file) {
  const content = readFileSync(file, "utf8");
  const format = detectFormat(file, content);
  return { content, format };
}

const [command, ...rest] = process.argv.slice(2);
const { flags, positional } = parseFlags(rest);

try {
  if (!command || command === "--help" || command === "-h") {
    console.log(HELP);
  } else if (command === "--version" || command === "-v") {
    console.log(version);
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
    const report = coverageReport(extractStrings(content, format));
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
    for (const flag of report.flags) {
      console.log(`  review flag [${flag.key}] ${flag.type}: ${flag.message}`);
    }
    if (report.needsReview) console.log(`Needs human review: ${report.needsReview} strings`);
    if (!report.ok) process.exitCode = 1;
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
      style: flags.style ?? "formal",
      model: flags.model,
      glossary,
      backTranslationCheck: Boolean(flags["back-translate"]),
    });
    const { content: localized, results, report } = await localizeContent(
      content,
      format,
      translator,
      { reshape: Boolean(flags.reshape) },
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
