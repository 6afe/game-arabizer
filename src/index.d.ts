export declare const version: string;

export type LocalizationFormat =
  | "json" | "rpgmaker" | "csv" | "godot" | "po" | "yaml" | "renpy";

export interface Entry {
  key: string;
  source: string;
  target?: string;
  context?: string;
}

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
export declare function systemPrompt(options?: {
  glossary?: Glossary;
  style?: StyleName;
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
  options?: { style?: StyleName; glossary?: Glossary | string; useDefaultGlossary?: boolean },
): { system: string; user: string };
export interface QaFlag { type: string; message: string }
export declare function qaFlags(
  source: string,
  translated: string,
  options?: { glossary?: Glossary | string; useDefaultGlossary?: boolean; maxExpansion?: number },
): QaFlag[];

export interface CoverageReport {
  total: number;
  translated: number;
  untranslatedCount: number;
  coverage: number;
  untranslated: string[];
  placeholderIssues: { key: string; issue: string }[];
  lengthWarnings: { key: string; ratio: number; message: string }[];
  glyphIssues: { key: string; issue: string }[];
  flags: ({ key: string } & QaFlag)[];
  needsReview: number;
  ok: boolean;
}
export declare function coverageReport(
  entries: (Entry & { translated?: string })[],
  options?: {
    maxExpansion?: number;
    minRatio?: number;
    glossary?: Glossary | string;
    useDefaultGlossary?: boolean;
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
  style?: StyleName;
  dictionary?: Record<string, string>;
  chunkSize?: number;
  retries?: number;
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
  options?: { reshape?: boolean },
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
  systemPrompt: typeof systemPrompt;
  enrichContext: typeof enrichContext;
  buildPrompt: typeof buildPrompt;
  qaFlags: typeof qaFlags;
  coverageReport: typeof coverageReport;
  applyTranslations: typeof applyTranslations;
  createTranslator: typeof createTranslator;
  localizeContent: typeof localizeContent;
  parseCsv: typeof parseCsv;
  stringifyCsv: typeof stringifyCsv;
};
export default gameArabizer;
