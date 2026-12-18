export declare const version: string;

export type LocalizationFormat =
  | "json" | "rpgmaker" | "csv" | "godot" | "po" | "yaml" | "renpy"
  | "xml" | "xliff" | "properties" | "ini";

export interface Entry {
  key: string;
  source: string;
  target?: string;
  context?: string;
  /** Per-string UI character limit for QA. */
  maxChars?: number;
}

/** A limit for all keys, or a {keyPrefix: limit} map (longest prefix wins). */
export type LengthLimits = number | Record<string, number>;

export declare function detectFormat(filename?: string, content?: string): LocalizationFormat;
export declare function extractStrings(content: string | object, format: LocalizationFormat): Entry[];
export declare function parseCsv(text: string): string[][];
export declare function stringifyCsv(rows: string[][]): string;

export declare function findPlaceholders(text: string): string[];
export declare function protectPlaceholders(text: string): { text: string; map: string[] };
export declare function restorePlaceholders(text: string, map: string[]): string;
export declare function validatePlaceholders(source: string, translated: string): string[];

export declare function reshapeArabic(text: string): string;
export declare function containsArabic(text: string): boolean;

export type Glossary = Record<string, string>;
export declare function parseGlossary(
  input: string | Glossary | { term: string; translation: string }[],
): Glossary;
export interface GlossaryViolation { term: string; expected: string; message: string }
export declare function checkGlossary(
  source: string,
  translated: string,
  glossary: Glossary | string,
): GlossaryViolation[];

export declare const GAMING_GLOSSARY: Glossary;

export type DialectId =
  | "fusha"
  | "saudi" | "qassimi" | "hijazi" | "najdi" | "sharqi" | "janubi" | "shamali"
  | "gulf" | "kuwaiti" | "emirati" | "qatari" | "bahraini" | "omani"
  | "egyptian" | "saidi" | "alexandrian"
  | "levantine" | "syrian" | "lebanese" | "palestinian" | "jordanian"
  | "iraqi" | "baghdadi" | "basrawi" | "moslawi"
  | "moroccan" | "tangier" | "hassaniya"
  | "algerian" | "algiers" | "orani"
  | "tunisian" | "tunis" | "sfaxi"
  | "libyan" | "tripolitanian" | "benghazi"
  | "yemeni" | "sanaani" | "adeni" | "hadrami"
  | "sudanese" | "khartoumi" | "darfuri";
export interface DialectProfile {
  pronouns: string; negation: string; future: string;
  questions: string; particles: string; spelling: string;
}
export interface Dialect {
  id: DialectId; parent?: DialectId; nameEn: string; nameAr: string; aliases: string[];
  profile: DialectProfile; glossary: Glossary;
  examples: { en: string; ar: string }[]; markers: string[];
}
export declare const DIALECTS: Record<DialectId, Dialect>;
export declare const DIALECT_IDS: DialectId[];
/** Country/general dialect -> region dialect ids. */
export declare const DIALECT_HIERARCHY: Record<string, DialectId[]>;
export declare function resolveDialect(input?: string | null): DialectId | null;
export declare function getDialect(input: string): Dialect;
export declare function dialectPrompt(
  input: string, options?: { mixed?: boolean },
): string;
export declare function detectDialect(text: string): {
  scores: Partial<Record<DialectId, number>>;
  found: { marker: string; dialects: DialectId[] }[];
};
export declare function dialectQaFlags(
  source: string, translated: string,
  options?: { dialect?: string; style?: string; mixed?: boolean; key?: string },
): QaFlag[];
export declare function isUiKey(key?: string): boolean;

export declare function systemPrompt(options?: {
  glossary?: Glossary;
  style?: StyleName;
  dialect?: DialectId | string;
  mixed?: boolean;
}): string;
export interface EnrichedEntry extends Entry {
  neighbors?: { position: "before" | "after"; source: string }[];
  group?: string;
}
export declare function enrichContext(
  entries: Entry[],
  options?: { window?: number },
): EnrichedEntry[];
export declare function buildPrompt(
  entries: (Entry | string)[],
  options?: { style?: StyleName; dialect?: DialectId | string; mixed?: boolean; glossary?: Glossary | string; useDefaultGlossary?: boolean },
): { system: string; user: string };
export interface QaFlag { type: string; message: string }
export declare function qaFlags(
  source: string,
  translated: string,
  options?: {
    glossary?: Glossary | string;
    useDefaultGlossary?: boolean;
    maxExpansion?: number;
    key?: string;
    entryMaxChars?: number;
    maxChars?: LengthLimits;
    dialect?: DialectId | string;
    style?: StyleName;
    mixed?: boolean;
  },
): QaFlag[];

export interface CoverageReport {
  total: number;
  translated: number;
  untranslatedCount: number;
  coverage: number;
  untranslated: string[];
  placeholderIssues: { key: string; issue: string }[];
  lengthWarnings: { key: string; ratio: number; message: string }[];
  lengthLimitIssues: { key: string; maxChars: number; length: number; message: string }[];
  glossaryViolations: { key: string; message: string }[];
  inconsistent: {
    source: string;
    translations: { translated: string; keys: string[] }[];
  }[];
  glyphIssues: { key: string; issue: string }[];
  flags: ({ key: string } & QaFlag)[];
  needsReview: number;
  ok: boolean;
}
export declare function resolveLengthLimit(
  entry: { key?: string; maxChars?: number },
  options?: { maxChars?: LengthLimits },
): number | undefined;
export declare function coverageReport(
  entries: (Entry & { translated?: string })[],
  options?: {
    maxExpansion?: number;
    minRatio?: number;
    glossary?: Glossary | string;
    useDefaultGlossary?: boolean;
    maxChars?: LengthLimits;
    dialect?: DialectId | string;
    style?: StyleName;
    mixed?: boolean;
  },
): CoverageReport;

export declare function applyTranslations(
  content: string | object,
  format: LocalizationFormat,
  translations:
    | Map<string, string>
    | Record<string, string>
    | { key: string; translated?: string; target?: string }[],
): string;

export type ProviderName = "mock" | "openai" | "anthropic" | "gemini";
export type StyleName = "formal" | "dialect-sa" | "dialect-eg";

export interface TranslatorOptions {
  provider?: ProviderName;
  apiKey?: string;
  model?: string;
  glossary?: Glossary | string;
  /** Dialect id or alias (see DIALECT_IDS). */
  dialect?: DialectId | string;
  /** Dialogue in dialect, menus/UI/system in فصحى. */
  mixed?: boolean;
  /** Legacy alias: formal | dialect-sa | dialect-eg. */
  style?: StyleName;
  dictionary?: Record<string, string>;
  chunkSize?: number;
  retries?: number;
  /** Per-request timeout in ms (default 60000). Network errors, timeouts, 429 and 5xx are retried with jittered backoff. */
  timeoutMs?: number;
  retryBaseDelayMs?: number;
  maxChars?: LengthLimits;
  useDefaultGlossary?: boolean;
  backTranslationCheck?: boolean;
  fetch?: typeof fetch;
}

export interface TranslationResult {
  key: string;
  source: string;
  translated: string;
  context?: string;
  issues: string[];
  flags: QaFlag[];
  confidence: number;
  needsReview: boolean;
  backTranslation?: string;
}

export interface Translator {
  provider: ProviderName;
  model: string | null;
  dialect: DialectId;
  mixed: boolean;
  translateBatch(entries: (Entry | string)[]): Promise<TranslationResult[]>;
  backTranslateCheck(results: TranslationResult[]): Promise<{
    key: string;
    backTranslation: string | null;
    overlap: number | null;
    flag: QaFlag | null;
  }[]>;
}

export declare function createTranslator(options?: TranslatorOptions): Translator;

export declare function localizeContent(
  content: string,
  format: LocalizationFormat,
  translator: Translator,
  options?: { reshape?: boolean; maxChars?: LengthLimits; glossary?: Glossary | string; dialect?: DialectId | string; mixed?: boolean },
): Promise<{
  content: string;
  entries: Entry[];
  results: TranslationResult[];
  report: CoverageReport;
}>;

declare const gameArabizer: {
  version: typeof version;
  detectFormat: typeof detectFormat;
  extractStrings: typeof extractStrings;
  findPlaceholders: typeof findPlaceholders;
  protectPlaceholders: typeof protectPlaceholders;
  restorePlaceholders: typeof restorePlaceholders;
  validatePlaceholders: typeof validatePlaceholders;
  reshapeArabic: typeof reshapeArabic;
  containsArabic: typeof containsArabic;
  parseGlossary: typeof parseGlossary;
  checkGlossary: typeof checkGlossary;
  GAMING_GLOSSARY: typeof GAMING_GLOSSARY;
  DIALECTS: typeof DIALECTS;
  DIALECT_IDS: typeof DIALECT_IDS;
  resolveDialect: typeof resolveDialect;
  getDialect: typeof getDialect;
  dialectPrompt: typeof dialectPrompt;
  detectDialect: typeof detectDialect;
  dialectQaFlags: typeof dialectQaFlags;
  isUiKey: typeof isUiKey;
  systemPrompt: typeof systemPrompt;
  enrichContext: typeof enrichContext;
  buildPrompt: typeof buildPrompt;
  qaFlags: typeof qaFlags;
  coverageReport: typeof coverageReport;
  resolveLengthLimit: typeof resolveLengthLimit;
  applyTranslations: typeof applyTranslations;
  createTranslator: typeof createTranslator;
  localizeContent: typeof localizeContent;
  parseCsv: typeof parseCsv;
  stringifyCsv: typeof stringifyCsv;
};
export default gameArabizer;
