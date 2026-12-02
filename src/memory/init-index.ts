/**
 * AI-first index generation & memory-pointer injection (design §6 / §5).
 *
 * Layering convention (same as `memory/curate-llm.ts`): every external effect
 * is injected through `deps` — the file list + content IO, the direct-gateway
 * completion function, the clock and the tokenizer. The production adapter
 * `createVscodeIndexFs` is the only place that touches `vscode.workspace.fs`
 * (pitfall #9); the completion seam is the shared `createInternalCompletion`
 * factory (`src/acp/internal-completion.ts`, pitfall #26 — no CLI session, no
 * ~61K fixed prompt). Tests therefore never touch the real disk, credentials
 * or network.
 *
 * All schema/version/hash/diff/budget primitives come from `shared/init-index.ts`
 * and are deliberately NOT reimplemented here.
 */

import * as vscode from "vscode";
import path from "node:path";
import { renderPrompt } from "../../prompts/index.js";
import {
  INDEX_TOKEN_BUDGETS,
  INIT_INDEX_SCHEMA_VERSION,
  type BudgetCheck,
  type IndexBudgetExceeded,
  type InitIndexEntry,
  type InitIndexManifest,
  type Tokenizer,
  checkPointerReachability,
  checkIndexReferences,
  computeIndexDrift,
  diffIndexEntries,
  emptyIndexDrift,
  estimateIndexTokens,
  extractIndexReferences,
  extractPointers,
  groupEntriesByTopDir,
  hasCentrality,
  hasIndexChanges,
  hasIndexDrift,
  hashContent,
  makeModuleId,
  makeSymbolId,
  missingCardSections,
  normalizeRepoPath,
  parseIndexScopeConfig,
  parseManifest,
  rankPathsByCentrality,
  renderIndexReference,
  resolveIndexPointer,
  sanitizeCardPathRefs,
  serializeManifest,
  sortAndDedupEntries,
  type CentralityEdge,
  type IndexDrift,
  type IndexRootGroup,
} from "../../shared/init-index.js";
import { digObjectDetailed, type JsonRepair } from "../../shared/json-extract.js";
import { buildWorkspaceTreeSummary } from "./knowledge.js";
import { isWithin, resolveContextFileNames } from "./files.js";
import type { CompletionResult } from "../acp/complete.js";
import {
  INTERNAL_PROMPT_IDLE_MS,
  INTERNAL_PROMPT_TIMEOUT_MS,
} from "../../shared/panel-constants.js";

// ---------------------------------------------------------------------------
// Constants & public types
// ---------------------------------------------------------------------------

export const INDEX_DIR = ".iflow/index";
export const INDEX_ROOT_CARD = `${INDEX_DIR}/root.md`;
export const INDEX_MANIFEST = `${INDEX_DIR}/manifest.json`;
export const INDEX_DRIFT_REPORT = `${INDEX_DIR}/drift.md`;
/** Optional repo-level scope config (gitignore-style globs). */
export const INDEX_SCOPE_CONFIG = ".iflow/index-scope.json";
export const INDEX_MANAGED_START = "<!-- iflow-harness:init-index:start -->";
export const INDEX_MANAGED_END = "<!-- iflow-harness:init-index:end -->";
/**
 * The one pointer injected into project memory.
 * Single source of truth is `INDEX_ROOT_CARD`; this name is its intentional
 * semantic alias for the memory-pointer contract (same value, distinct role).
 * @alias INDEX_ROOT_CARD
 */
export const INDEX_POINTER = INDEX_ROOT_CARD;

/** Directories / file kinds excluded even before ignore files are read. */
export const DEFAULT_IGNORE_PATTERNS = [
  "node_modules/",
  ".git/",
  ".iflow/",
  "dist/",
  "vendor/",
  "coverage/",
  "**/*.log",
] as const;

/** Exclude glob handed to `vscode.workspace.findFiles` (respects .gitignore). */
export const VSCODE_INDEX_EXCLUDE = "**/{node_modules,.git,.iflow,dist,vendor,coverage}/**";

const BINARY_EXT = /\.(?:png|jpe?g|gif|bmp|ico|webp|avif|pdf|zip|gz|tgz|tar|7z|rar|exe|dll|so|dylib|wasm|mp3|mp4|mov|avi|woff2?|ttf|otf|eot|class|pyc|db|sqlite3?)$/i;
const MAX_UNKNOWN_KEYS = 2;
/** Per-card hard character cap (DoS guard only — NOT a token budget). */
const MAX_CARD_CHARS = 50_000;

/**
 * Enrichment batching (arbitrary project sizes). A batch is cut when ANY of
 * three ceilings is reached: model-output estimate (8K, design §7), input
 * `excerpts` characters (48K) or file count (8). All are inclusive. The
 * outline cap keeps a single huge source file from monopolising a request.
 *
 * Sizing evidence (diagnosis/P1 task): the output estimate used when
 * partitioning is `estimateIndexTokens(outline)` — a bounded 4,000-char
 * outline is ~1,000 heuristic tokens, so 8 files ≈ 8,000, exactly the 8K
 * output ceiling; the 48K char cap is still roomy (8 × 4,000 = 32K). The file
 * count was lowered from 16 to 8 because larger prompts materially raised
 * single-request timeout/stall rates on slow gateways, and a timed-out
 * 16-file batch loses all 16 cards; 8 halves that blast radius while keeping
 * the output estimate within the same ceiling. `buildEnrichmentOutline`
 * emits exported declarations BEFORE the leading body window, so raising the
 * per-file cap actually exposes deep exports (e.g. line 500+) instead of
 * spending all chars on the first 60 lines of the file.
 */
export const ENRICH_BATCH_MAX_CHARS = 48_000;
export const ENRICH_BATCH_MAX_FILES = 8;
export const ENRICH_BATCH_MAX_OUTPUT_TOKENS = INDEX_TOKEN_BUDGETS.llmWrite;
export const ENRICH_FILE_OUTLINE_CHARS = 4_000;
export const ENRICH_OUTLINE_HEAD_LINES = 60;
/** Requests in flight (default 6, hard ceiling 8). Raised from 3/4: each
 * request is independent and the gateway is the bottleneck; 6 in flight
 * roughly doubles throughput on a slow gateway. `enrichConcurrency` still
 * clamps to this ceiling so a caller cannot amplify into a request storm. */
export const ENRICH_DEFAULT_CONCURRENCY = 6;
export const ENRICH_MAX_CONCURRENCY = 8;

/** Max hub pointers kept directly in the root when it exceeds its budget. */
export const ROOT_CENTRALITY_HUB_LIMIT = 16;

/**
 * Bounded adaptive split-retry ceiling for enrichment batches. Only a batch
 * that failed for a transport reason (`timeout` / `stalled` / `failed`, or a
 * thrown error) is retried: split into two deterministic halves, retry each
 * half once, and repeat at most this many levels (8 → 4 → 2 → stop). This
 * keeps the worst case at 1 + 2 + 4 + 8 = 15 attempts per batch instead of an
 * unbounded retry loop. Parse / contract / budget / cancel / empty-content
 * failures are never retried (see `dispatchBatch`).
 */
export const INDEX_RETRY_MAX_DEPTH = 3;

/**
 * Default wall-clock ceiling for the WHOLE enrichment phase. Unlimited by
 * default: repository size is unbounded, so elapsed time must never truncate
 * an index run. A caller can pass a finite
 * `IndexGenerationOptions.enrichmentTimeBudgetMs` to opt back into a ceiling
 * (tests / deliberate limits); 0 also disables it. This is independent of the
 * per-request timeout below, which still bounds every single completion call.
 */
export const ENRICHMENT_TIME_BUDGET_MS = Number.POSITIVE_INFINITY;

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Workspace file as seen by the injected file-listing seam. */
export interface IndexSourceFile {
  /** Absolute path (used for reading). */
  path: string;
  /** Workspace-relative path with forward slashes. */
  rel: string;
  size?: number;
  mtimeMs?: number;
}

/**
 * Low-level filesystem seam. `writeRaw` + `rename` + `remove` are the
 * primitives the service composes into an atomic tmp+rename replace; the
 * VSCode adapter implements every primitive with `vscode.workspace.fs`.
 */
export interface IndexFs {
  listFiles(): Promise<IndexSourceFile[]>;
  /** Workspace-relative paths of files currently under `.iflow/index/`.
   * Optional: without it, reconciliation falls back to the previous manifest. */
  listIndexFiles?(): Promise<string[]>;
  /** UTF-8 text; `null` for missing / binary / unreadable files. */
  readFile(absPath: string): Promise<string | null>;
  writeRaw(absPath: string, content: string): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  remove(absPath: string): Promise<void>;
  createDirectory(dir: string): Promise<void>;
}

/** Direct-completion seam — mirrors `streamChatCompletion` minus the endpoint. */
export type IndexCompletion = (
  prompt: string,
  opts: { timeoutMs: number; idleMs: number },
) => Promise<CompletionResult>;

export type IndexMode = "full" | "incremental";

export interface IndexGenerationOptions {
  /** CLI `contextFileName` (string or array) naming the project memory file.
   * Used for the self-reference guard and deferred-injection reporting; this
   * service never creates the file itself. */
  contextFileName?: string | string[] | null;
  /** Already-discovered project memory files (absolute, exists && editable). */
  memoryFiles?: readonly string[];
  /** Model id for the direct completion call. */
  model?: string;
  timeoutMs?: number;
  idleMs?: number;
  maxFiles?: number;
  maxExcerptChars?: number;
  maxTotalExcerptChars?: number;
  /**
   * Override the ROOT INDEX injection budget (design §7: 8K–12K). Exceeding
   * it degrades the root to deterministic top-level grouping — it never
   * silently truncates model text and never flags the whole repo incomplete.
   * The panel passes `initIndex.tokenBudget` here.
   */
  indexOutputBudget?: number;
  /**
   * Override the single-card budget (default `INDEX_TOKEN_BUDGETS.cardOutput`).
   * A card over this ceiling is replaced by its static skeleton and only that
   * file is marked incomplete.
   */
  cardOutputBudget?: number;
  /** Treat an incremental run as a full rebuild. */
  forceFull?: boolean;
  /** Max files in one enrichment batch (default 16, any positive integer). */
  enrichBatchFiles?: number;
  /** Max `{{excerpts}}` characters in one batch (default 48000). */
  enrichBatchChars?: number;
  /** Max estimated output tokens in one batch (default 8000, design §7). */
  enrichBatchOutputTokens?: number;
  /** Max characters of a single file outline (default 1500). */
  enrichOutlineChars?: number;
  /** Number of leading source lines kept in a file outline (default 60). */
  enrichHeadLines?: number;
  /** Requests in flight (default 6, hard ceiling 8). */
  enrichConcurrency?: number;
  /**
   * OPTIONAL global output-token ceiling accumulated across ALL batches.
   * DEFAULT: unlimited — a finite value is honoured when a caller deliberately
   * opts in (tests / a user-set limit), but no fixed ceiling is imposed by
   * default because any repository can outgrow it. When a finite cap is hit,
   * no further batch is dispatched and the remaining files stay static +
   * `incomplete` (no silent truncation).
   */
  enrichmentTokenBudget?: number;
  /**
   * OPTIONAL global wall-clock budget for the WHOLE enrichment phase, in ms.
   * DEFAULT: unlimited (`ENRICHMENT_TIME_BUDGET_MS` is `Infinity`); 0 also
   * disables it. A finite value is honoured when explicitly passed. This does
   * not change the per-request timeout applied to each completion call.
   */
  enrichmentTimeBudgetMs?: number;
}

/** Progress record handed to the optional host callback after each batch. */
export interface EnrichmentBatchProgress {
  /** 1-based position in the deterministic batch partition. */
  index: number;
  total: number;
  files: string[];
  status: "ok" | "partial" | "failed" | "budget" | "skipped";
  durationMs: number;
  /** Localised, user-visible one-liner suitable for a progress log. */
  message: string;
}

export interface IndexGenerationDeps {
  fs: IndexFs;
  /** `null` explicitly means "no credentials" → static degradation. */
  complete?: IndexCompletion | null;
  now?: () => Date;
  tokenizer?: Tokenizer;
  render?: (
    name: "init-index" | "init-index-incremental",
    vars: Record<string, string>,
  ) => string;
  discoverMemoryFiles?: () => Promise<string[]>;
  /**
   * Per-file gate for the managed-pointer injection (step 8). Called once for
   * every candidate memory file right before injection; returning `false`
   * skips that file entirely (no read, no write) because another writer owns
   * it right now (dirty working tree / running super task). The host records
   * the skip and re-injects deterministically once the workspace settles —
   * this service stays pure and does not schedule anything. Omitted → inject
   * every candidate, i.e. today's behaviour.
   */
  canInjectPointer?: (absPath: string) => boolean | Promise<boolean>;
  /** Optional observability hook; failures here never abort generation. */
  onBatch?: (progress: EnrichmentBatchProgress) => void | Promise<void>;
}

/** Why enrichment stopped dispatching new batches/retries before every file
 * was covered. `null` means the run finished (or had nothing to enrich). */
export type EnrichmentStopReason =
  | "enrichmentTimeBudgetExceeded"
  | "enrichmentTokenBudgetExceeded";

export interface IndexGenerationResult {
  mode: IndexMode;
  /** Workspace-relative paths written (index files + memory files). */
  written: string[];
  /** Workspace-relative paths removed. */
  removed: string[];
  /** All workspace-relative paths in the final index file set. */
  files: string[];
  degraded: boolean;
  degradationReason: string | null;
  /**
   * Estimated tokens of the ROOT index actually written to disk — the amount
   * injected into model context. Cards are loaded on demand and excluded, so
   * this number is small and cross-round comparable. Alias of `rootTokens`.
   */
  tokens: number;
  /** Root index injection tokens (same value as `tokens`). */
  rootTokens: number;
  /** Sum of ALL on-disk card tokens. INFORMATIONAL ONLY — never a budget
   * criterion: cards are lazy-loaded and a large repo legitimately has a very
   * large total without being incomplete. */
  cardTokensTotal: number;
  /** Accepted model output tokens accumulated across all batches. */
  batchOutputTokens: number;
  /** Per-item budget overruns and the deterministic action taken for each. */
  budgetExceeded: IndexBudgetExceeded[];
  /** Budget check for the root index against `rootIndex` (or its override). */
  budget: BudgetCheck;
  calls: number;
  /** Fraction of files reused from the previous manifest (0 for a full run).
   * Exposed here so a zero-diff incremental run can keep the old manifest
   * bytes while still reporting its statistics to the caller. */
  cacheHitRate: number;
  /** Memory files whose managed block changed. */
  injectedMemoryFiles: string[];
  /**
   * Memory files whose injection was skipped by `deps.canInjectPointer`.
   * Workspace-relative. Only already-existing, non-empty project memory files
   * can appear here — a missing file is never reported under a fallback name,
   * so there is nothing to re-inject until a real file actually appears.
   */
  skippedInjectionFiles: string[];
  /** Drift detected at the START of this run (four repo-relative path lists). */
  drift: IndexDrift;
  errors: string[];
  /** Number of enrichment batches actually dispatched (0 for zero-diff). */
  batches: number;
  /** Batches whose cards were accepted (partial output counts as accepted). */
  successfulBatches: number;
  /** Accepted batches whose text was salvaged from a JSON candidate in the
   * reasoning stream (`CompletionResult.salvagedFromReasoning`). Only counted
   * AFTER `parseIndexEnvelope` accepted the text, so a salvage is never a
   * degradation signal by itself. */
  salvagedBatches: number;
  /** Batches rejected because of a parse error, throw, timeout or out-of-batch cards. */
  failedBatches: number;
  /** Per-batch wall-clock milliseconds in deterministic batch order. */
  batchDurationsMs: number[];
  /** Total wall-clock milliseconds of the enrichment phase. */
  enrichmentDurationMs: number;
  /** Source files left with a static card because their batch failed, timed
   * out, was budget-skipped, returned an empty card, or whose card exceeded
   * the per-card token budget. */
  staticRetainedFiles: string[];
  /** Number of ORIGINAL batches that entered the bounded split-retry path
   * (their first attempt failed for timeout/stalled/failed only). */
  batchRetries: number;
  /** Number of half-batch completion attempts dispatched by split retries
   * (included in `calls`). Zero when no batch needed a retry. */
  splitBatches: number;
  /** Batches whose reply needed at least one JSON repair (fence / prose /
   * single quotes / trailing comma / truncation) before it would parse. */
  jsonRepairedBatches: number;
  /** Effective enrichment settings used this run (after option overrides). */
  enrichBatchFiles: number;
  enrichRetryMaxDepth: number;
  /** Effective wall-clock ceiling in ms (`Infinity` by default = unlimited;
   * 0 also disables it). */
  enrichmentTimeBudgetMs: number;
  /** Set when a global budget stopped enrichment early; null otherwise. */
  enrichmentStopReason: EnrichmentStopReason | null;
}

/** One deterministic enrichment batch: bounded by both excerpt characters and
 * file count. Exposed for tests and for hosts that want to preview the plan. */
export interface EnrichmentBatch {
  /** 1-based batch number. */
  index: number;
  /** Repo-relative source paths in code-point order. */
  files: string[];
  /** Ready-to-render `{{excerpts}}` block (already capped). */
  excerpts: string;
  /** `excerpts.length` — the exact character charge against the batch cap. */
  chars: number;
  /** Heuristic estimate of this batch's output tokens (the 8K third cap). */
  estimatedOutputTokens: number;
}

/** Production filesystem adapter. Every workspace write goes through
 * `vscode.workspace.fs`; no bare `node:fs` write appears in this module. */
export function createVscodeIndexFs(workspaceRoot: string): IndexFs {
  return {
    async listFiles() {
      const uris = await vscode.workspace.findFiles(
        new vscode.RelativePattern(workspaceRoot, "**/*"),
        VSCODE_INDEX_EXCLUDE,
      );
      const out: IndexSourceFile[] = [];
      for (const uri of uris) {
        const rel = path.relative(workspaceRoot, uri.fsPath).replace(/\\/g, "/");
        if (!rel || rel.startsWith("../")) continue;
        try {
          const info = await vscode.workspace.fs.stat(uri);
          if ((info.type & vscode.FileType.File) === 0) continue;
          out.push({ path: uri.fsPath, rel, size: info.size, mtimeMs: info.mtime });
        } catch {
          // A file removed between findFiles and stat is not an error.
        }
      }
      out.sort((a, b) => cmp(a.rel, b.rel));
      return out;
    },
    async listIndexFiles() {
      const out: string[] = [];
      const walk = async (relDir: string): Promise<void> => {
        let entries: Array<[string, vscode.FileType]>;
        try {
          entries = await vscode.workspace.fs.readDirectory(
            vscode.Uri.file(path.join(workspaceRoot, relDir)),
          );
        } catch {
          return; // index directory does not exist yet
        }
        for (const [name, type] of entries) {
          if (!name || name === "." || name === "..") continue;
          if ((type & vscode.FileType.SymbolicLink) !== 0) continue;
          const rel = `${relDir}/${name}`;
          if ((type & vscode.FileType.Directory) !== 0) await walk(rel);
          else if ((type & vscode.FileType.File) !== 0) out.push(rel);
        }
      };
      await walk(INDEX_DIR);
      return out.sort(cmp);
    },
    async readFile(absPath) {
      try {
        const bytes = await vscode.workspace.fs.readFile(vscode.Uri.file(absPath));
        return Buffer.from(bytes).toString("utf8");
      } catch {
        return null;
      }
    },
    async writeRaw(absPath, content) {
      await vscode.workspace.fs.writeFile(vscode.Uri.file(absPath), Buffer.from(content, "utf8"));
    },
    async rename(from, to) {
      await vscode.workspace.fs.rename(vscode.Uri.file(from), vscode.Uri.file(to), {
        overwrite: true,
      });
    },
    async remove(absPath) {
      await vscode.workspace.fs.delete(vscode.Uri.file(absPath));
    },
    async createDirectory(dir) {
      await vscode.workspace.fs.createDirectory(vscode.Uri.file(dir));
    },
  };
}

// ---------------------------------------------------------------------------
// Ignore rules & file enumeration (pure)
// ---------------------------------------------------------------------------

interface IgnoreRule {
  re: RegExp;
  negated: boolean;
}

function escapeRegex(ch: string): string {
  return /[.*+?^${}()|[\]\\]/.test(ch) ? `\\${ch}` : ch;
}

export function compileIgnoreRules(lines: readonly string[]): IgnoreRule[] {
  const rules: IgnoreRule[] = [];
  for (const raw of lines) {
    let line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    let negated = false;
    if (line.startsWith("!")) {
      negated = true;
      line = line.slice(1);
    } else if (line.startsWith("\\#") || line.startsWith("\\!")) {
      line = line.slice(1);
    }
    const anchored = line.startsWith("/");
    if (anchored) line = line.slice(1);
    const dirOnly = line.endsWith("/");
    if (dirOnly) line = line.slice(0, -1);
    if (!line) continue;
    let pattern = "";
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (ch === "*") {
        if (line[i + 1] === "*") {
          i++;
          if (line[i + 1] === "/") {
            i++;
            pattern += "(?:.*/)?";
          } else {
            pattern += ".*";
          }
        } else {
          pattern += "[^/]*";
        }
      } else if (ch === "?") {
        pattern += "[^/]";
      } else {
        pattern += escapeRegex(ch);
      }
    }
    const prefix = anchored ? "^" : "(?:^|.*/)";
    const suffix = dirOnly ? "(?:/.*)?$" : "(?:$|/.*)";
    rules.push({ re: new RegExp(`${prefix}${pattern}${suffix}`), negated });
  }
  return rules;
}

export function isIgnoredByRules(rel: string, rules: readonly IgnoreRule[]): boolean {
  let ignored = false;
  for (const rule of rules) if (rule.re.test(rel)) ignored = !rule.negated;
  return ignored;
}

export function filterIndexFiles(
  files: readonly IndexSourceFile[],
  rules: readonly IgnoreRule[],
): IndexSourceFile[] {
  const out: IndexSourceFile[] = [];
  for (const file of files) {
    const rel = normalizeRepoPath(file.rel);
    if (!rel || BINARY_EXT.test(rel) || isIgnoredByRules(rel, rules)) continue;
    out.push({ ...file, rel });
  }
  out.sort((a, b) => cmp(a.rel, b.rel));
  return out;
}

async function loadIgnoreRules(root: string, fs: IndexFs): Promise<IgnoreRule[]> {
  const lines: string[] = [...DEFAULT_IGNORE_PATTERNS];
  for (const name of [".gitignore", ".iflowignore"]) {
    const raw = await fs.readFile(path.join(root, name));
    if (raw) lines.push(...raw.split(/\r?\n/));
  }
  return compileIgnoreRules(lines);
}

/**
 * Self-reference guard (source enumeration). Files this very service writes
 * must never be indexed as source files:
 *  - `.iflow/` is our own output tree (also in `DEFAULT_IGNORE_PATTERNS`;
 *    restated here so the contract stays explicit and cannot be broken by
 *    editing that list in isolation).
 *  - project memory files that receive our managed pointer block. Such a file
 *    may be created between runs by a child session or the user; without this
 *    guard it would then look like a BRAND-NEW source file — one extra model
 *    call, card/manifest churn and a broken "zero diff = zero writes"
 *    guarantee. The rel paths come from `contextFileName` and from every
 *    file discovered for injection/update (this service never creates them).
 *
 * Both kinds go through `compileIgnoreRules` / `isIgnoredByRules` — the SAME
 * predicate as `.gitignore` / `DEFAULT_IGNORE_PATTERNS` — so "is this a
 * source file?" has exactly one decision point.
 */
function selfReferenceIgnoreRules(
  workspaceRoot: string,
  memoryAbsPaths: readonly string[],
): IgnoreRule[] {
  const rels = memoryAbsPaths
    .map((abs) => normalizeRepoPath(path.relative(workspaceRoot, abs).replace(/\\/g, "/")))
    .filter((rel) => rel && !rel.startsWith("../") && !path.isAbsolute(rel));
  // Leading `/` anchors each memory path to the workspace root. The dedicated
  // `.iflow/memories.md` is named explicitly (not just covered by `.iflow/`)
  // so this contract survives narrowing the directory rule above.
  return compileIgnoreRules([
    ".iflow/",
    "/.iflow/memories.md",
    ...rels.map((rel) => `/${rel}`),
  ]);
}

// ---------------------------------------------------------------------------
// Static extraction (pure)
// ---------------------------------------------------------------------------

interface SourceDoc {
  rel: string;
  text: string;
}

interface ExtractedSymbol {
  name: string;
  kind: string;
  signature: string;
  rel: string;
  line: number;
  id: string;
}

interface DepEdge {
  source: string;
  target: string;
  evidence: string;
}

/** One module card == one source file (file-level granularity).
 * `docs` always holds exactly one document; `symbols` and `deps` stay
 * attributed to that file instead of being merged at directory level. */
interface ModuleView {
  /** Repo-relative source file path. */
  path: string;
  id: string;
  hash: string;
  docs: SourceDoc[];
  symbols: ExtractedSymbol[];
  deps: DepEdge[];
}

const DECL_RE =
  /^[ \t]*export[ \t]+(?:default[ \t]+)?(?:async[ \t]+)?(function|class|const|let|var|interface|type|enum)[ \t]+([A-Za-z_$][\w$]*)/gm;

/**
 * Zero-dependency lexer for import extraction.
 *
 * Why not the TypeScript compiler API: this repo pins `typescript@7` (native
 * tsgo). Its public entry only exports `version` / `versionMajorMinor` — the
 * classic `ts.createSourceFile(fileName, text, ...)` parser no longer exists —
 * and the `unstable/*` AST surfaces are native-process/WASM clients that
 * cannot be bundled into the esbuild CJS host (measurement: +0.22 MB and a
 * native binary that `.vscodeignore` strips). This lexer adds 0 bytes to
 * `dist/extension.cjs`, keeps `typescript` a build-only devDependency and
 * leaves the VSIX packaging boundary untouched.
 *
 * Comments, strings, template literals and regex literals are emitted as
 * single opaque tokens. The import scanners below only inspect *tokens*, so
 * `// import "./fake.js"` (comment) and `const s = "import(\"./x.js\")"`
 * (string) can never produce an import site: their contents are not tokens.
 * Every token records its 1-based start line, which is reused as the `deps`
 * evidence line number. `masked` blanks comment/string bodies (newlines kept)
 * for the outline's import-line guard.
 */
type LexTokenType = "ident" | "string" | "template" | "regex" | "number" | "punct";

interface LexToken {
  type: LexTokenType;
  /** Decoded value for string / constant-template tokens; source text otherwise. */
  value: string;
  /** 1-based line where the token starts (deps evidence). */
  line: number;
  /** True when a template contains `${...}` (non-constant specifier). */
  interpolated: boolean;
}

interface LexResult {
  tokens: LexToken[];
  /** Source length preserved; comment/string bodies blanked, newlines kept. */
  masked: string;
}

function isIdentStart(c: string | undefined): boolean {
  return !!c && /[A-Za-z_$]/.test(c);
}

function isIdentPart(c: string | undefined): boolean {
  return !!c && /[A-Za-z0-9_$]/.test(c);
}

/** Decode the short escapes that can legitimately appear in a specifier. */
function decodeSimpleEscapes(raw: string): string {
  return raw.replace(/\\(.)/gs, (_m, ch: string) => {
    switch (ch) {
      case "n": return "\n";
      case "r": return "\r";
      case "t": return "\t";
      case "\\": return "\\";
      case "'": return "'";
      case '"': return '"';
      case "`": return "`";
      case "$": return "$";
      default: return ch;
    }
  });
}

/** Whether a `/` starts a regex literal rather than division. */
function isRegexStart(tokens: readonly LexToken[]): boolean {
  const prev = tokens[tokens.length - 1];
  if (!prev) return true;
  if (prev.type === "ident") {
    return /^(?:return|throw|case|typeof|instanceof|in|of|new|delete|void|yield|await|else|do)$/.test(prev.value);
  }
  if (prev.type === "punct") return !/^[)\]}]$/.test(prev.value);
  return false;
}

function lex(text: string): LexResult {
  const tokens: LexToken[] = [];
  const masked = text.split("");
  const blank = (from: number, to: number): void => {
    for (let k = from; k < to; k++) {
      const ch = text[k];
      if (ch !== "\n" && ch !== "\r") masked[k] = " ";
    }
  };
  const len = text.length;
  let i = 0;
  let line = 1;

  while (i < len) {
    const c = text[i] ?? "";
    const startLine = line;

    if (c === "\n") { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }

    // line comment
    if (c === "/" && text[i + 1] === "/") {
      let end = i + 2;
      while (end < len && text[end] !== "\n" && text[end] !== "\r") end++;
      blank(i, end);
      i = end;
      continue;
    }
    // block comment (may span lines — blank keeps newlines, line counter advances)
    if (c === "/" && text[i + 1] === "*") {
      let end = i + 2;
      while (end < len && !(text[end] === "*" && text[end + 1] === "/")) {
        if (text[end] === "\n") line++;
        end++;
      }
      const stop = Math.min(end + 2, len);
      blank(i, stop);
      i = stop;
      continue;
    }

    // string literal
    if (c === "'" || c === '"') {
      const start = i;
      i++;
      let closed = false;
      while (i < len) {
        const d = text[i] ?? "";
        if (d === "\\") { if (text[i + 1] === "\n") line++; i += 2; continue; }
        if (d === "\n") line++;
        if (d === c) { closed = true; break; }
        i++;
      }
      const innerStart = start + 1;
      blank(innerStart, i);
      tokens.push({
        type: "string",
        value: decodeSimpleEscapes(text.slice(innerStart, i)),
        line: startLine,
        interpolated: false,
      });
      i = closed ? i + 1 : i;
      continue;
    }

    // template literal — `${...}` handled with balanced braces + nested strings
    if (c === "`") {
      const start = i;
      i++;
      let interpolated = false;
      let closed = false;
      let braceDepth = 0;
      while (i < len) {
        const d = text[i] ?? "";
        if (d === "\\") { if (text[i + 1] === "\n") line++; i += 2; continue; }
        if (braceDepth === 0 && d === "`") { closed = true; break; }
        if (d === "$" && text[i + 1] === "{") {
          interpolated = true;
          braceDepth = 1;
          i += 2;
          continue;
        }
        if (braceDepth > 0) {
          if (d === "{") braceDepth++;
          else if (d === "}") braceDepth--;
          else if (d === "'" || d === '"') {
            const quote = d;
            i++;
            while (i < len) {
              const e = text[i] ?? "";
              if (e === "\\") { i += 2; continue; }
              if (e === quote) { i++; break; }
              if (e === "\n") line++;
              i++;
            }
            continue;
          } else if (d === "/" && text[i + 1] === "/") {
            while (i < len && text[i] !== "\n") i++;
            continue;
          } else if (d === "/" && text[i + 1] === "*") {
            i += 2;
            while (i < len && !(text[i] === "*" && text[i + 1] === "/")) {
              if (text[i] === "\n") line++;
              i++;
            }
            i = Math.min(i + 2, len);
            continue;
          }
        }
        if (d === "\n") line++;
        i++;
      }
      blank(start + 1, i);
      tokens.push({
        type: "template",
        value: interpolated ? "" : decodeSimpleEscapes(text.slice(start + 1, i)),
        line: startLine,
        interpolated,
      });
      i = closed ? i + 1 : i;
      continue;
    }

    // regex literal — blank it so its contents cannot masquerade as imports
    if (c === "/" && isRegexStart(tokens)) {
      const start = i;
      i++;
      let inClass = false;
      let closed = false;
      while (i < len) {
        const d = text[i] ?? "";
        if (d === "\\") { i += 2; continue; }
        if (d === "[") { inClass = true; i++; continue; }
        if (d === "]") { inClass = false; i++; continue; }
        if (d === "/" && !inClass) { i++; closed = true; break; }
        if (d === "\n") break;
        i++;
      }
      if (closed) while (i < len && /[a-z]/.test(text[i] ?? "")) i++;
      blank(start, i);
      tokens.push({ type: "regex", value: "", line: startLine, interpolated: false });
      continue;
    }

    if (isIdentStart(c)) {
      const start = i;
      i++;
      while (i < len && isIdentPart(text[i])) i++;
      tokens.push({ type: "ident", value: text.slice(start, i), line: startLine, interpolated: false });
      continue;
    }

    if (/[0-9]/.test(c)) {
      const start = i;
      i++;
      while (i < len && /[0-9a-fA-FxXoObBeE_.]/.test(text[i] ?? "")) i++;
      tokens.push({ type: "number", value: text.slice(start, i), line: startLine, interpolated: false });
      continue;
    }

    tokens.push({ type: "punct", value: c, line: startLine, interpolated: false });
    i++;
  }

  return { tokens, masked: masked.join("") };
}

/** Constant module specifier from a string / non-interpolated template token. */
function specifierOf(tok: LexToken | undefined): string | undefined {
  if (!tok) return undefined;
  if (tok.type === "string") return tok.value;
  if (tok.type === "template" && !tok.interpolated) return tok.value;
  return undefined;
}

/**
 * Find a `from <specifier>` clause after an import/export keyword. Scans until
 * `;` or the next statement keyword so a later unrelated `from` is never
 * captured; multi-line clauses and `from` used as a binding name are handled.
 */
function findFromSpecifier(tokens: readonly LexToken[], after: number): string | undefined {
  const limit = Math.min(tokens.length, after + 200);
  for (let j = after; j < limit; j++) {
    const t = tokens[j];
    if (!t) break;
    if (t.type === "punct" && t.value === ";") return undefined;
    if (t.type === "ident" && (t.value === "import" || t.value === "export")) return undefined;
    if (t.type === "ident" && t.value === "from") {
      const spec = specifierOf(tokens[j + 1]);
      if (spec !== undefined) return spec;
    }
  }
  return undefined;
}

interface ImportSite {
  specifier: string;
  line: number;
}

/** Collect token-level import/require sites from a lexed source. */
function collectImportSites(tokens: readonly LexToken[]): ImportSite[] {
  const out: ImportSite[] = [];
  const add = (spec: string | undefined, line: number): void => {
    if (spec !== undefined) out.push({ specifier: spec, line });
  };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!t || t.type !== "ident") continue;
    const next = tokens[i + 1];
    if (t.value === "import") {
      if (next?.type === "punct" && next.value === ".") continue; // import.meta
      if (next?.type === "punct" && next.value === "(") {
        add(specifierOf(tokens[i + 2]), t.line); // dynamic import / typeof import
        continue;
      }
      add(specifierOf(next), t.line); // side-effect import "x"
      add(findFromSpecifier(tokens, i + 1), t.line); // static / type-only import clause
      continue;
    }
    if (t.value === "export") {
      add(findFromSpecifier(tokens, i + 1), t.line); // re-export
      continue;
    }
    if (t.value === "require" && next?.type === "punct" && next.value === "(") {
      add(specifierOf(tokens[i + 2]), t.line); // require("x")
    }
  }
  return out;
}

/** Top-level directories that denote an in-repo path in an import specifier. */
const REPO_TOP_DIRS = new Set([
  "src", "shared", "webview", "test", "prompts", "scripts", "vendor", "docs", "dist", "l10n", "media", ".github",
]);

/**
 * Final shape gate for a captured specifier. Accepts:
 *  - relative paths: `./b.js`, `../../shared/x.js`
 *  - `node:` builtins: `node:fs`, `node:fs/promises`
 *  - scoped packages: `@scope/pkg`, `@scope/pkg/sub`
 *  - bare npm packages: `react`, `gpt-tokenizer`, `lodash-es`
 *  - in-repo paths starting at a known top-level dir: `src/memory/x.ts`
 * Rejects anything with whitespace, CJK, or punctuation outside `[A-Za-z0-9_@./:-]`.
 */
function isValidModuleSpecifier(target: string): boolean {
  if (!target || /\s/.test(target)) return false;
  if (!/^[\w@./:-]+$/.test(target)) return false;
  if (target.startsWith("./") || target.startsWith("../")) return true;
  if (target.startsWith("node:")) return /^node:[\w./-]+$/.test(target);
  if (target.startsWith("@")) {
    // @scope/pkg (optional subpath); scope name must not be empty.
    return /^@[\w.-]+\/[\w@./-]+$/.test(target);
  }
  const first = target.split("/", 1)[0];
  if (REPO_TOP_DIRS.has(first ?? "")) return true;
  // Bare npm package: name starts with a letter/underscore, no leading dot or
  // slash; may contain `-`, `.`, `_` and subpaths.
  return /^[A-Za-z_][\w.-]*(?:\/[\w@./-]+)*$/.test(target);
}

/** 0-based line indices that fall inside a fenced code block (` ``` ` or `~~~`).
 * Markdown prose outside a fence must not be scanned for import statements. */
function fencedCodeLineIndices(text: string): Set<number> {
  const result = new Set<number>();
  let inFence = false;
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (/^[ \t]*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) result.add(i);
  }
  return result;
}

/**
 * Markdown-only preprocessing: blank every line outside a fenced code block
 * (newline layout preserved, so line numbers stay accurate). Without this the
 * lexer would parse the ``` fences as template literals and swallow the whole
 * block. Non-markdown sources are returned untouched.
 */
function codeOnlyText(doc: { rel: string; text: string }): string {
  if (!/\.md$/i.test(doc.rel)) return doc.text;
  const code = fencedCodeLineIndices(doc.text);
  return doc.text
    .split("\n")
    .map((line, idx) => (code.has(idx) ? line : ""))
    .join("\n");
}

export function extractSymbols(doc: SourceDoc): ExtractedSymbol[] {
  const out: ExtractedSymbol[] = [];
  const fileModuleId = makeModuleId(doc.rel);
  for (const match of doc.text.matchAll(DECL_RE)) {
    const kind = match[1];
    const name = match[2];
    const index = match.index ?? 0;
    if (!kind || !name) continue;
    const line = doc.text.slice(0, index).split("\n").length;
    const fullLine = (doc.text.slice(index).split("\n")[0] ?? "").trim();
    out.push({
      name,
      kind,
      signature: fullLine.length > 120 ? `${fullLine.slice(0, 117)}...` : fullLine,
      rel: doc.rel,
      line,
      id: makeSymbolId(fileModuleId, name, kind),
    });
  }
  return out;
}

export function extractDependencies(doc: SourceDoc): DepEdge[] {
  // Markdown prose/fences are blanked before lexing, so only fenced code can
  // ever yield an import site (line numbers are preserved by codeOnlyText).
  const { tokens } = lex(codeOnlyText(doc));
  const out: DepEdge[] = [];
  for (const site of collectImportSites(tokens)) {
    if (!isValidModuleSpecifier(site.specifier)) continue;
    out.push({ source: doc.rel, target: site.specifier, evidence: `${doc.rel}:${site.line}` });
  }
  const seen = new Set<string>();
  return out
    .filter((edge) => {
      const key = `${edge.source}\u0000${edge.target}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => cmp(a.source, b.source) || cmp(a.target, b.target));
}

/** Build one module card per source file. No two files are ever merged, even
 * when they live in the same directory. */
function buildModules(docs: readonly SourceDoc[]): ModuleView[] {
  const modules: ModuleView[] = docs.map((doc) => ({
    path: doc.rel,
    id: makeModuleId(doc.rel),
    hash: hashContent(doc.text),
    docs: [doc],
    symbols: extractSymbols(doc).sort((a, b) => cmp(a.name, b.name) || cmp(a.id, b.id)),
    deps: extractDependencies(doc),
  }));
  modules.sort((a, b) => cmp(a.id, b.id));
  return modules;
}

function entriesFor(modules: readonly ModuleView[]): InitIndexEntry[] {
  return sortAndDedupEntries(
    modules.map((module) => ({ id: module.id, path: module.path, hash: module.hash })),
  );
}

export function cardIndexPath(moduleId: string): string {
  return `${INDEX_DIR}/modules/${moduleId}.md`;
}

// ---------------------------------------------------------------------------
// Static skeleton renderers
// ---------------------------------------------------------------------------

/**
 * Static fallback card. It carries EXACTLY the four FRAS second-level
 * headings (the same canonical titles the prompts and validator use), so a
 * degraded card has byte-identical structure to a model card. Key exports
 * and notable dependencies are kept as third-level headings underneath
 * `## Contract` — they are facts, not additional top-level sections.
 */
function renderStaticCard(module: ModuleView): string {
  const exports = module.symbols.length
    ? module.symbols.map((symbol) => `- ${symbol.name} | ${symbol.kind} | ${symbol.signature}`)
    : ["- (none)"];
  const dependencies = module.deps.length
    ? module.deps.map((dep) => `- ${dep.target} | ${dep.evidence}`)
    : ["- (none)"];
  const coupled = module.deps.length
    ? module.deps.map((dep) => `- ${dep.target} (${dep.evidence})`)
    : [`- ${module.path}`];
  const cardRel = cardIndexPath(module.id);
  const lines = [
    `# Module ${module.id}`,
    "",
    `- Path: ${module.path}`,
    `- Symbol count: ${module.symbols.length}`,
    "",
    "## Responsibility",
    "",
    `- Statically extracted from source file \`${module.path}\`; semantic summary pending LLM enrichment.`,
    "",
    "## Coupled files",
    "",
    ...coupled,
    "",
    "## Contract",
    "",
    "### Key Exports",
    "",
    ...exports,
    "",
    "### Notable Dependencies",
    "",
    ...dependencies,
    "",
    "## Invariants",
    "",
    "- Static skeleton contains only verifiable facts; see the symbol and dependency indexes for details.",
    `- Module ID for \`${module.path}\` is derived from the repo-relative path; line numbers are not considered.`,
    "",
    renderIndexReference(cardRel, `${INDEX_DIR}/symbols.md`),
    renderIndexReference(cardRel, `${INDEX_DIR}/deps.md`),
  ];
  return `${lines.join("\n")}\n`;
}

/** Workspace-relative path of a top-level directory's group pointer file. */
export function rootGroupIndexPath(dir: string): string {
  return `${INDEX_DIR}/groups/${makeModuleId(dir)}.md`;
}

/** Flat (one pointer per module) root index. */
function renderFlatStaticRoot(modules: readonly ModuleView[]): string {
  const lines = [
    "# Project Index",
    "",
    `- Module count: ${modules.length}`,
    "",
    "## Modules",
    "",
  ];
  for (const module of modules) {
    lines.push(`- ${module.path} — ${module.symbols.length} symbols`);
    lines.push(renderIndexReference(INDEX_ROOT_CARD, cardIndexPath(module.id)));
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

interface StaticRootRender {
  /** `root.md` bytes — within budget whenever grouping is possible. */
  root: string;
  /** Extra group pointer files, non-empty only in grouped mode. */
  groupFiles: Map<string, string>;
  /** True when the flat root exceeded the budget and was grouped. */
  grouped: boolean;
}

/**
 * Resolve raw import specifiers (`DepEdge.target`) to repo-relative source
 * paths known to this run. Only edges that land on a real file contribute to
 * centrality; bare/native imports and unresolved specifiers are ignored, so
 * `deps` being empty or unusable degrades to the original path ordering.
 */
function resolveCentralityEdges(
  edges: readonly DepEdge[],
  knownPaths: ReadonlySet<string>,
): CentralityEdge[] {
  const out: CentralityEdge[] = [];
  for (const edge of edges) {
    const source = normalizeRepoPath(edge.source);
    if (!source) continue;
    const rawTarget = edge.target.trim().replace(/^@/, "");
    let target: string;
    if (rawTarget.startsWith("./") || rawTarget.startsWith("../")) {
      // `normalizeRepoPath` strips a leading `./`, so resolve BEFORE it runs.
      const dir = source.includes("/") ? source.slice(0, source.lastIndexOf("/")) : "";
      const parts = [...dir.split("/").filter(Boolean), ...rawTarget.split("/")];
      const stack: string[] = [];
      for (const part of parts) {
        if (!part || part === ".") continue;
        if (part === "..") {
          stack.pop();
          continue;
        }
        stack.push(part);
      }
      target = normalizeRepoPath(stack.join("/"));
    } else {
      target = normalizeRepoPath(rawTarget);
    }
    if (!target) continue;
    const candidates = new Set<string>();
    if (knownPaths.has(target)) candidates.add(target);
    const dot = target.lastIndexOf(".");
    const stem = dot > 0 ? target.slice(0, dot) : target;
    for (const ext of [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".md", ".json"]) {
      const candidate = `${stem}${ext}`;
      if (knownPaths.has(candidate)) candidates.add(candidate);
    }
    const indexCandidate = `${stem}/index.ts`;
    if (knownPaths.has(indexCandidate)) candidates.add(indexCandidate);
    for (const candidate of candidates) out.push({ source, target: candidate });
  }
  return out;
}

/** Render the budget-degraded root with optional centrality hubs. Every card
 * is reachable exactly once: either as a hub pointer in the root, or through
 * exactly one group file. Deterministic in both input order and hub count. */
function renderDegradedRoot(
  modules: readonly ModuleView[],
  groups: readonly IndexRootGroup[],
  hubs: readonly string[],
): StaticRootRender {
  const hubSet = new Set(hubs);
  const activeGroups = groups
    .map((group) => ({ ...group, paths: group.paths.filter((path) => !hubSet.has(path)) }))
    .filter((group) => group.paths.length > 0);
  const lines = [
    "# Project Index",
    "",
    `- Module count: ${modules.length}`,
    `- Group count: ${activeGroups.length}`,
    ...(hubs.length > 0 ? [`- Hubs: ${hubs.length}`] : []),
    "",
    hubs.length > 0
      ? "> Root index exceeded the token budget: high-centrality module pointers are kept and the rest are grouped by top-level directory; all module pointers remain reachable."
      : "> Root index exceeded the token budget: modules are grouped by top-level directory; all module pointers remain reachable via the group files.",
    "",
  ];
  if (hubs.length > 0) {
    lines.push("## Hubs", "");
    for (const path of hubs) {
      const module = modules.find((candidate) => candidate.path === path);
      lines.push(`- ${path} — ${module?.symbols.length ?? 0} symbols`);
      lines.push(renderIndexReference(INDEX_ROOT_CARD, cardIndexPath(makeModuleId(path))));
      lines.push("");
    }
  }
  lines.push("## Groups", "");
  const groupFiles = new Map<string, string>();
  for (const group of activeGroups) {
    const rel = rootGroupIndexPath(group.dir);
    lines.push(`- ${group.dir} — ${group.paths.length} modules`);
    lines.push(renderIndexReference(INDEX_ROOT_CARD, rel));
    lines.push("");
    const body = [
      `# Group ${group.dir}`,
      "",
      `- Module count: ${group.paths.length}`,
      "",
      "## Modules",
      "",
    ];
    for (const path of group.paths) {
      body.push(`- ${path}`);
      body.push(renderIndexReference(rel, cardIndexPath(makeModuleId(path))));
      body.push("");
    }
    groupFiles.set(rel, `${body.join("\n").trimEnd()}\n`);
  }
  return { root: `${lines.join("\n").trimEnd()}\n`, groupFiles, grouped: true };
}

/**
 * Render the root index within `budget`. A flat list is preferred while it
 * fits. Once it exceeds the budget:
 *  - with resolvable dependency edges, rank modules by in-degree centrality
 *    (ties by path code-point order) and keep the top hubs directly in the
 *    root; every other module goes into exactly one deterministic group file.
 *    If the root still does not fit, reduce the hub count until it does —
 *    ultimately degrading to pure grouping with no hubs.
 *  - with no usable `deps`, skip hub selection entirely so the output is
 *    byte-identical to the original pure top-level grouping.
 * All pointers stay reachable; identical inputs yield byte-identical files.
 */
function renderStaticRoot(
  modules: readonly ModuleView[],
  centralityEdges: readonly CentralityEdge[],
  tokenizer: Tokenizer | undefined,
  budget: number,
): StaticRootRender {
  const flat = renderFlatStaticRoot(modules);
  if (estimateIndexTokens(flat, tokenizer) <= budget) {
    return { root: flat, groupFiles: new Map(), grouped: false };
  }
  const entries: InitIndexEntry[] = modules.map((module) => ({
    id: module.id,
    path: module.path,
    hash: module.hash,
  }));
  const groups = groupEntriesByTopDir(entries);
  const paths = modules.map((module) => module.path);
  if (!hasCentrality(paths, centralityEdges)) {
    return renderDegradedRoot(modules, groups, []);
  }
  const ranked = rankPathsByCentrality(paths, centralityEdges);
  const hubCap = Math.min(ranked.length, ROOT_CENTRALITY_HUB_LIMIT);
  for (let hubCount = hubCap; hubCount > 0; hubCount--) {
    const render = renderDegradedRoot(modules, groups, ranked.slice(0, hubCount));
    if (estimateIndexTokens(render.root, tokenizer) <= budget) return render;
  }
  return renderDegradedRoot(modules, groups, []);
}

function renderStaticSymbols(symbols: readonly ExtractedSymbol[]): string {
  const lines = [...symbols].sort((a, b) => cmp(a.name, b.name) || cmp(a.id, b.id));
  const body = lines.map(
    (symbol) =>
      `- ${symbol.name} | ${symbol.kind} | ${symbol.id} | ${symbol.signature} | ${symbol.rel}:${symbol.line}`,
  );
  return ["# Symbol Index", "", ...body].join("\n").trimEnd() + "\n";
}

function renderStaticDeps(edges: readonly DepEdge[]): string {
  const body = [...edges]
    .sort((a, b) => cmp(a.source, b.source) || cmp(a.target, b.target))
    .map((edge) => `- ${edge.source} | ${edge.target} | import | ${edge.evidence}`);
  return ["# Dependency Edges", "", ...body].join("\n").trimEnd() + "\n";
}

function renderIncomplete(reason: string): string {
  return `# Degradation Notes\n\n- Reason: ${reason.trim().replace(/\s+/g, " ")}\n`;
}

// ---------------------------------------------------------------------------
// Prompt building
// ---------------------------------------------------------------------------

const OUTLINE_IMPORT_RE = /^\s*(?:import\b|export\s+.*\bfrom\b|.*\b(?:require|import)\s*\()/;
const OUTLINE_DECL_RE =
  /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function|class|const|let|var|interface|type|enum)\b/;

/**
 * A compact, deterministic per-file outline for `{{excerpts}}`. It carries
 * only verifiable facts — import lines, exported declarations (signature
 * lines), a leading window and dependency edges — never the full source text.
 * The result is always at most `maxChars` characters, so one huge file cannot
 * blow up a request.
 */
export function buildEnrichmentOutline(
  doc: { rel: string; text: string },
  maxChars = ENRICH_FILE_OUTLINE_CHARS,
  headLines = ENRICH_OUTLINE_HEAD_LINES,
): string {
  const sourceLines = doc.text.split("\n");
  const seen = new Set<string>();
  const unique: string[] = [];
  const add = (line: string): void => {
    const trimmed = line.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    unique.push(trimmed);
  };

  // Priority 1 — exported symbols and declaration signatures. These are the
  // verifiable API surface and may live at line 500+; they must reach the
  // model even when the leading body window has to be dropped entirely.
  // `extractSymbols` scans the WHOLE file (not just the head window), so
  // deep exports such as `queryModelIds` are captured before any prose.
  for (const symbol of extractSymbols(doc)) add(`- ${symbol.kind} ${symbol.name}: ${symbol.signature}`);
  for (const line of sourceLines) if (OUTLINE_DECL_RE.test(line)) add(line);
  const essentialCount = unique.length;

  // Priority 2-4 — imports, leading body window, dependency edges. Useful
  // context, but deliberately DISPLACEABLE: a long file's first 60 lines
  // must never crowd out an export declared further down.
  // OUTLINE_IMPORT_RE now runs against the lexer's masked view: a commented-out
  // `// import(...)` or a stringified import has its contents blanked, so it is
  // not shown as a real import line (parity with extractDependencies). The
  // original line is still added so the model sees the actual statement.
  const maskedLines = lex(codeOnlyText(doc)).masked.split("\n");
  for (let i = 0; i < sourceLines.length; i++) {
    if (OUTLINE_IMPORT_RE.test(maskedLines[i] ?? "")) add(sourceLines[i] ?? "");
  }
  for (const line of sourceLines.slice(0, headLines)) add(line);
  for (const edge of extractDependencies(doc)) add(`- import ${edge.target} (${edge.evidence})`);

  const header = `### ${doc.rel}\n`;
  const body = unique.join("\n");
  if (header.length + body.length <= maxChars) return header + body;

  // Priority-aware truncation: keep as many high-priority lines as fit,
  // reserving one char for the ellipsis marker. Lower-priority lines are
  // only admitted with the remaining budget, never at the cost of a symbol.
  const budget = Math.max(0, maxChars - header.length);
  const ellipsis = "…";
  const kept: string[] = [];
  let used = 0;
  for (const line of unique.slice(0, essentialCount)) {
    const cost = kept.length === 0 ? line.length : 1 + line.length;
    if (used + cost + ellipsis.length > budget) break;
    used += cost;
    kept.push(line);
  }
  for (const line of unique.slice(essentialCount)) {
    const cost = kept.length === 0 ? line.length : 1 + line.length;
    if (used + cost + ellipsis.length > budget) break;
    used += cost;
    kept.push(line);
  }
  const truncated = kept.length < unique.length;
  return header + kept.join("\n") + (truncated ? ellipsis : "");
}

/**
 * Partition files into enrichment batches. Ordering is code-point sorted by
 * repo-relative path and a batch closes as soon as ANY of the three ceilings
 * is reached: estimated output tokens (8K), excerpt characters (48K) or file
 * count (16). Same input → same batches, independent of completion timing or
 * map insertion order.
 */
export function partitionEnrichmentBatches(
  docs: readonly { rel: string; text: string }[],
  opts: {
    maxChars?: number;
    maxFiles?: number;
    maxOutputTokens?: number;
    outlineChars?: number;
    headLines?: number;
  } = {},
): EnrichmentBatch[] {
  const maxChars = Math.max(1, opts.maxChars ?? ENRICH_BATCH_MAX_CHARS);
  const maxFiles = Math.max(1, opts.maxFiles ?? ENRICH_BATCH_MAX_FILES);
  const maxOutputTokens = Math.max(1, opts.maxOutputTokens ?? ENRICH_BATCH_MAX_OUTPUT_TOKENS);
  const outlineChars = Math.max(1, opts.outlineChars ?? ENRICH_FILE_OUTLINE_CHARS);
  const headLines = Math.max(1, opts.headLines ?? ENRICH_OUTLINE_HEAD_LINES);
  const sorted = [...docs].sort((a, b) => cmp(a.rel, b.rel));
  const batches: EnrichmentBatch[] = [];
  let files: string[] = [];
  let chunks: string[] = [];
  let chars = 0;
  let outputTokens = 0;
  const flush = (): void => {
    if (files.length === 0) return;
    const excerpts = chunks.join("\n\n");
    batches.push({
      index: batches.length + 1,
      files,
      excerpts,
      chars: excerpts.length,
      estimatedOutputTokens: outputTokens,
    });
    files = [];
    chunks = [];
    chars = 0;
    outputTokens = 0;
  };
  for (const doc of sorted) {
    const outline = buildEnrichmentOutline(doc, outlineChars, headLines);
    const extra = chunks.length === 0 ? outline.length : outline.length + 2;
    // A model card is expected to restate the outline facts; its heuristic
    // token count is a deterministic proxy for the per-batch output ceiling.
    const outlineTokens = estimateIndexTokens(outline);
    if (
      files.length >= maxFiles ||
      chars + extra > maxChars ||
      outputTokens + outlineTokens > maxOutputTokens
    ) {
      flush();
    }
    files.push(doc.rel);
    chunks.push(outline);
    chars += chunks.length === 1 ? outline.length : outline.length + 2;
    outputTokens += estimateIndexTokens(outline);
  }
  flush();
  return batches;
}

/** Every batch uses the incremental template: full runs are merely "all files
 * added", so no separate envelope shape or extra field is introduced. */
function renderBatchPrompt(
  render: NonNullable<IndexGenerationDeps["render"]>,
  args: { manifest: string; batch: EnrichmentBatch; tree: string },
): string {
  return render("init-index-incremental", {
    manifest: args.manifest,
    changes: summarizeChanges(args.batch.files, [], []),
    tree: args.tree,
    excerpts: args.batch.excerpts,
  });
}

function summarizeChanges(added: readonly string[], changed: readonly string[], removed: readonly string[]): string {
  const list = (label: string, values: readonly string[]): string =>
    `${label}: ${values.length > 0 ? values.join(", ") : "none"}`;
  return [list("added", added), list("modified", changed), list("removed", removed)].join("\n");
}

// ---------------------------------------------------------------------------
// Envelope parsing (strict)
// ---------------------------------------------------------------------------

/** A card whose model output exceeded the per-card token budget. */
export interface OverBudgetCard {
  /** Workspace-relative card path under `.iflow/index/`. */
  path: string;
  /** Estimated tokens of the rejected card. */
  estimate: number;
}

export interface ParsedIndexEnvelope {
  root: string | null;
  cards: Map<string, string>;
  /** Card paths whose model content was empty/whitespace-only and was dropped.
   * The caller falls those files back to the static skeleton and marks the
   * generation incomplete (design §6: empty content must never be written). */
  emptyCards: string[];
  /** Cards dropped solely for exceeding the per-card token budget. */
  overBudgetCards: OverBudgetCard[];
  /** Cards rejected because one or more FRAS `##` headings were missing.
   * Only the offending file falls back to its static card. */
  invalidCards: string[];
  /** Subset of `invalidCards`: FRAS-valid cards whose `## Contract` did not
   * mention any real export of the target file. The enrichment path retries
   * exactly these files individually; parser-only callers see an empty list. */
  symbolMismatchCards: string[];
  /** Hallucinated repo-relative paths stripped out of `Coupled files` /
   * `Invariants` sections. Logged, never a reason to drop the whole card. */
  hallucinatedPaths: string[];
  /** Raw card paths dropped because they could not be resolved to exactly one
   * module in the batch (illegal / ambiguous / out-of-batch). Such a card is
   * never written; its source file keeps the static skeleton. */
  droppedCards: string[];
  removePaths: string[];
  symbols: string | null;
  deps: string | null;
  incomplete: string | null;
  /** The incremental `root`/`symbols`/`deps`/`incomplete` key was present. */
  overrides: Set<"root" | "symbols" | "deps" | "incomplete">;
}

export type EnvelopeParseResult =
  | { ok: true; envelope: ParsedIndexEnvelope; repairs: JsonRepair[] }
  | { ok: false; reason: string; repairs: JsonRepair[] };

/** Validate a model-emitted card path (`modules/<id>.md`) and map it to the
 * workspace-relative path under `.iflow/index/`. Rejects `..`, absolute and
 * non-card paths. */
export function validateIndexCardPath(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const normalized = normalizeRepoPath(raw).replace(/\\/g, "/");
  if (!normalized.startsWith("modules/") || !normalized.endsWith(".md")) return null;
  if (normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized) || path.isAbsolute(normalized)) {
    return null;
  }
  const segments = normalized.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === "..")) return null;
  return `${INDEX_DIR}/${segments.join("/")}`;
}

/** A module in the current batch, used to resolve a model-emitted card path
 * back to exactly one on-disk card. */
interface IndexCardModule {
  id: string;
  path: string;
  /** Real exported symbol names extracted from this file. Optional so
   * direct `parseIndexEnvelope` callers keep the legacy behaviour. */
  symbols?: readonly string[];
}

/** Strip a trailing file extension (`src/mod16.ts` → `src/mod16`). A leading
 * dot in a dotfile is not treated as an extension. */
function stripCardExtension(value: string): string {
  const dot = value.lastIndexOf(".");
  return dot > 0 ? value.slice(0, dot) : value;
}

/**
 * Tolerantly map a model-emitted card `path` to the canonical on-disk card
 * path of EXACTLY ONE module in a batch. Resolution is per-card by design:
 * an unresolvable / ambiguous / unsafe path drops only that card — never the
 * whole batch (a single drifted path must not cost eight good files).
 *
 * The security gate runs BEFORE any matching, in lockstep with
 * `validateIndexCardPath` / `resolveIndexPath`: absolute paths, `..`
 * traversal and empty/dot segments are rejected outright, so a hostile path
 * can never be turned into a file that lands on disk.
 *
 * Matching order, restricted to `modules`:
 *   1. exact `cardIndexPath(id)`;
 *   2. case-insensitive equality with the module id;
 *   3. trailing-extension-stripped equality with the module id
 *      (`modules/src/mod16.md` → `src/mod16` ↔ `src/mod16.ts`);
 *   4. a bare repo-relative source path (no `modules/` prefix).
 * A candidate that matches more than one module (e.g. `a.ts` and `a.js`) is
 * ambiguous and dropped — we never guess.
 */
function resolveIndexCardPath(raw: unknown, modules: readonly IndexCardModule[]): string | null {
  if (typeof raw !== "string") return null;
  const normalized = normalizeRepoPath(raw).replace(/\\/g, "/");
  if (!normalized) return null;
  if (normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized) || path.isAbsolute(normalized)) {
    return null;
  }
  const segments = normalized.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === "..")) return null;

  const prefixed = /^modules\//i.test(normalized);
  let middle = prefixed ? normalized.slice("modules/".length) : normalized;
  // `modules/<id>.md` is the card convention; peel the marker before matching
  // (bare source paths keep their own extension).
  if (prefixed && /\.md$/i.test(middle)) middle = middle.slice(0, -3);
  if (!middle) return null;

  const unique = (matches: readonly IndexCardModule[]): string | null =>
    matches.length === 1 ? cardIndexPath(matches[0]!.id) : null;

  const exact = modules.filter((module) => module.id === middle);
  if (exact.length > 0) return unique(exact);
  const folded = middle.toLowerCase();
  const insensitive = modules.filter((module) => module.id.toLowerCase() === folded);
  if (insensitive.length > 0) return unique(insensitive);
  const stripped = stripCardExtension(folded);
  const byExtension = modules.filter((module) => stripCardExtension(module.id) === stripped);
  if (byExtension.length > 0) return unique(byExtension);
  if (!prefixed) {
    const bySource = modules.filter(
      (module) => normalizeRepoPath(module.path).toLowerCase() === folded,
    );
    if (bySource.length > 0) return unique(bySource);
  }
  return null;
}

/** Resolve a workspace-relative index path to an absolute path, refusing any
 * path outside `.iflow/index/` or outside the workspace. */
export function resolveIndexPath(workspaceRoot: string, rel: string): string {
  const normalized = normalizeRepoPath(rel).replace(/\\/g, "/");
  if (!normalized.startsWith(`${INDEX_DIR}/`) || normalized.endsWith("/")) {
    throw new Error(vscode.l10n.t("索引路径必须位于 .iflow/index/ 下"));
  }
  if (normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized) || path.isAbsolute(normalized)) {
    throw new Error(vscode.l10n.t("索引路径不能是绝对路径"));
  }
  const segments = normalized.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === "..")) {
    throw new Error(vscode.l10n.t("索引路径不能包含越界段"));
  }
  const abs = path.resolve(workspaceRoot, ...segments);
  if (!isWithin(workspaceRoot, abs)) {
    throw new Error(vscode.l10n.t("索引路径越出工作区"));
  }
  return abs;
}

/**
 * The prompts ask the model for bare JSON, but the parser deliberately
 * tolerates a fenced code block (models often wrap JSON in ```json…```).
 * This leniency is intentional — do not tighten it or change the prompt.
 */
function stripJsonFence(raw: string): string {
  const text = raw.trim();
  const fenced = /^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/i.exec(text);
  return (fenced?.[1] ?? text).trim();
}

/**
 * Content↔symbol consistency gate for enrichment cards. A model can emit a
 * perfectly shaped FRAS card that describes a DIFFERENT file (a common
 * crossover when several file outlines share one prompt). We only inspect
 * the `## Contract` section and only when `batchModules` carries real export
 * symbols. Acceptance rules, in order:
 *   1. the file has NO extractable export → accept (nothing to anchor on);
 *   2. Contract mentions any real symbol name (case-insensitive substring)
 *      or the file's basename-without-extension → accept. The basename
 *      fallback covers cards written in Chinese / prose-only that never
 *      spell out an identifier;
 *   3. Contract contains NO identifier-like token (≥3 alnum chars, minus a
 *      small generic stoplist) → accept: the text is too generic / entirely
 *      non-Latin to judge, so rejecting it would be a false positive;
 *   4. otherwise the card names a DIFFERENT code identifier → reject.
 * Files with very few exports are therefore still tolerated via rules 1–3.
 */
function cardMentionsModuleFacts(
  content: string,
  rel: string,
  modules: readonly IndexCardModule[],
): boolean {
  const module = modules.find((candidate) => cardIndexPath(candidate.id) === rel);
  const symbols = module?.symbols ?? [];
  if (symbols.length === 0) return true;
  const lines = content.split("\n");
  const start = lines.findIndex((line) => /^##\s+Contract\s*$/i.test(line.trim()));
  if (start < 0) return true; // FRAS validation already handles a missing section.
  const section: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i]!.trim())) break;
    section.push(lines[i]!);
  }
  const haystack = section.join("\n").toLowerCase();
  if (symbols.some((symbol) => haystack.includes(symbol.toLowerCase()))) return true;
  const stem = stripCardExtension(path.basename(module!.path)).toLowerCase();
  if (stem && haystack.includes(stem)) return true;
  const generic = new Set([
    "api", "the", "and", "for", "with", "this", "that", "from", "into", "are",
    "not", "use", "used", "using", "const", "let", "var", "function", "class",
    "type", "interface", "enum", "export", "return", "module", "file", "true",
    "false", "null", "void", "string", "number", "boolean",
  ]);
  const identifiers = haystack.match(/\b[a-z_$][a-z0-9_$]*\b/g) ?? [];
  const hasForeignIdentifier = identifiers.some(
    (token) => token.length >= 3 && !generic.has(token),
  );
  return !hasForeignIdentifier;
}

/**
 * Read a card array into path→content maps. Empty/whitespace-only content is
 * dropped into `empty`, and content over the per-card token budget into
 * `overBudget` — in BOTH cases only that file falls back to its static card.
 * When `batchModules` is supplied (the enrichment path), a card whose path is
 * illegal or cannot be mapped to exactly one module is dropped into `dropped`
 * instead of rejecting the envelope; the caller keeps that file static. A
 * malformed array/row still rejects the whole envelope (contract violation).
 * A card missing any FRAS heading goes to `invalid` (that one file falls back
 * to static). A card whose `## Contract` disagrees with the file's real
 * exports is also recorded in `symbolMismatch` (a subset of `invalid`) so the
 * caller can retry that file individually. When `isKnownPath` is supplied,
 * unresolvable path references in `Coupled files` / `Invariants` are stripped
 * into `hallucinatedPaths` while the card itself is kept. There is
 * intentionally NO "sum of all cards" rejection: cards are lazy loaded and a
 * large repo has a legitimately large on-disk total.
 */
function readCardArray(
  value: unknown,
  mode: IndexMode,
  cardTokenLimit: number,
  tokenizer?: Tokenizer,
  batchModules?: readonly IndexCardModule[],
  isKnownPath?: (repoPath: string) => boolean,
): {
  cards: Map<string, string>;
  empty: string[];
  overBudget: OverBudgetCard[];
  dropped: string[];
  invalid: string[];
  symbolMismatch: string[];
  hallucinatedPaths: string[];
} | null {
  if (!Array.isArray(value)) return null;
  const cards = new Map<string, string>();
  const empty: string[] = [];
  const overBudget: OverBudgetCard[] = [];
  const dropped: string[] = [];
  const invalid: string[] = [];
  const symbolMismatch: string[] = [];
  const hallucinatedPaths: string[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const row = item as Record<string, unknown>;
    const rel = batchModules
      ? resolveIndexCardPath(row.path, batchModules)
      : validateIndexCardPath(row.path);
    if (!rel) {
      if (batchModules) {
        // Per-card tolerance: only this card is discarded. A hostile path is
        // rejected here too, so it can never reach disk.
        dropped.push(typeof row.path === "string" ? row.path : "<non-string path>");
        continue;
      }
      return null;
    }
    if (typeof row.content !== "string") return null;
    if (row.content.length > MAX_CARD_CHARS) return null;
    if (!row.content.trim()) {
      empty.push(rel);
      continue;
    }
    const cardTokens = estimateIndexTokens(row.content, tokenizer);
    if (cardTokens > cardTokenLimit) {
      overBudget.push({ path: rel, estimate: cardTokens });
      continue;
    }
    // FRAS contract: all four `##` headings must be present. A single bad
    // card only falls back to its static skeleton — never reject the batch.
    if (missingCardSections(row.content).length > 0) {
      invalid.push(rel);
      continue;
    }
    if (batchModules && !cardMentionsModuleFacts(row.content, rel, batchModules)) {
      // The card is well-formed but describes different symbols. Fall back to
      // the static card AND flag it for a single-file retry (see dispatchBatch).
      invalid.push(rel);
      symbolMismatch.push(rel);
      continue;
    }
    let content = row.content;
    if (isKnownPath) {
      const sanitized = sanitizeCardPathRefs(content, isKnownPath);
      content = sanitized.content;
      hallucinatedPaths.push(...sanitized.dropped);
    }
    if (mode === "full" && cards.has(rel)) return null;
    cards.set(rel, content);
  }
  return { cards, empty, overBudget, dropped, invalid, symbolMismatch, hallucinatedPaths };
}

function readOptionalText(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string" || value.length > MAX_CARD_CHARS) return undefined;
  return value;
}

type EnvelopeParseCore =
  | { ok: true; envelope: ParsedIndexEnvelope }
  | { ok: false; reason: string };

/**
 * Parse a model reply into an index envelope. The reply is first run through
 * `digObjectDetailed`, which repairs the malformed shapes a real gateway
 * produces (fences, prose, single quotes, trailing commas and — crucially — a
 * response truncated mid-string). The previous strict parser is kept as a
 * fallback so every existing rejection reason stays byte-for-byte identical.
 */
export function parseIndexEnvelope(
  raw: string,
  mode: IndexMode,
  budget: { cardTokenLimit?: number; tokenizer?: Tokenizer; knownPaths?: ReadonlySet<string> } = {},
  batchModules?: readonly IndexCardModule[],
): EnvelopeParseResult {
  const extracted = digObjectDetailed(raw);
  const core = parseIndexEnvelopeCore(
    raw,
    extracted.ok ? extracted.value : undefined,
    mode,
    budget,
    batchModules,
  );
  return { ...core, repairs: extracted.repairs };
}

function parseIndexEnvelopeCore(
  raw: string,
  repaired: Record<string, unknown> | undefined,
  mode: IndexMode,
  budget: { cardTokenLimit?: number; tokenizer?: Tokenizer; knownPaths?: ReadonlySet<string> } = {},
  batchModules?: readonly IndexCardModule[],
): EnvelopeParseCore {
  const cardTokenLimit = Math.max(0, budget.cardTokenLimit ?? INDEX_TOKEN_BUDGETS.cardOutput);
  const tokenizer = budget.tokenizer;
  const knownPaths = budget.knownPaths;
  const knownLower = knownPaths ? new Set([...knownPaths].map((path) => path.toLowerCase())) : null;
  const isKnownPath = knownPaths
    ? (rawPath: string): boolean => {
        const normalized = normalizeRepoPath(rawPath);
        return knownPaths.has(normalized) || (knownLower?.has(normalized.toLowerCase()) ?? false);
      }
    : undefined;
  let parsed: unknown;
  if (repaired) {
    parsed = repaired;
  } else {
    try {
      parsed = JSON.parse(stripJsonFence(raw));
    } catch {
      return { ok: false, reason: "invalid-json" };
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, reason: "not-an-object" };
  }
  const obj = parsed as Record<string, unknown>;
  const allowed =
    mode === "full"
      ? new Set(["root", "moduleCards", "symbols", "deps", "incomplete"])
      : new Set(["upsertCards", "removePaths", "root", "symbols", "deps", "incomplete"]);
  const unknown = Object.keys(obj).filter((key) => !allowed.has(key));
  if (unknown.length > MAX_UNKNOWN_KEYS) return { ok: false, reason: "too-many-unknown-keys" };

  const envelope: ParsedIndexEnvelope = {
    root: null,
    cards: new Map(),
    emptyCards: [],
    overBudgetCards: [],
    invalidCards: [],
    symbolMismatchCards: [],
    hallucinatedPaths: [],
    droppedCards: [],
    removePaths: [],
    symbols: null,
    deps: null,
    incomplete: null,
    overrides: new Set(),
  };

  if (mode === "full") {
    // Contract alignment (P0): symbols.md/deps.md are host-generated repo-wide
    // facts. The model never emits these keys, so a full envelope must not
    // require them, adopt them, or mark them as overrides. Legacy envelopes
    // may still carry them — they are tolerated by `allowed` but ignored here.
    if (typeof obj.root !== "string") {
      return { ok: false, reason: "missing-required-fields" };
    }
    const parsedCards = readCardArray(
      obj.moduleCards,
      mode,
      cardTokenLimit,
      tokenizer,
      batchModules,
      isKnownPath,
    );
    if (!parsedCards) return { ok: false, reason: "invalid-moduleCards" };
    envelope.root = obj.root;
    envelope.cards = parsedCards.cards;
    envelope.emptyCards = parsedCards.empty;
    envelope.overBudgetCards = parsedCards.overBudget;
    envelope.invalidCards = parsedCards.invalid;
    envelope.symbolMismatchCards = parsedCards.symbolMismatch;
    envelope.hallucinatedPaths = parsedCards.hallucinatedPaths;
    envelope.droppedCards = parsedCards.dropped;
    envelope.overrides = new Set(["root"]);
    const incomplete = readOptionalText(obj.incomplete);
    if (incomplete === undefined && obj.incomplete !== undefined) {
      return { ok: false, reason: "invalid-incomplete" };
    }
    envelope.incomplete = incomplete ?? null;
    if (obj.incomplete !== undefined) envelope.overrides.add("incomplete");
    return { ok: true, envelope };
  }

  const parsedCards = readCardArray(
    obj.upsertCards,
    mode,
    cardTokenLimit,
    tokenizer,
    batchModules,
    isKnownPath,
  );
  if (!parsedCards) return { ok: false, reason: "invalid-upsertCards" };
  // A truncated reply (repaired by digObjectDetailed) legitimately loses
  // trailing keys, and enrichment batches only ever upsert — removals are
  // gated separately by `staleCards`. Default a MISSING removePaths to empty
  // instead of voiding the whole batch; only a present non-array is invalid.
  const rawRemoves = obj.removePaths === undefined ? [] : obj.removePaths;
  if (!Array.isArray(rawRemoves)) return { ok: false, reason: "invalid-removePaths" };
  const removes: string[] = [];
  for (const item of rawRemoves) {
    const rel = validateIndexCardPath(item);
    if (!rel) return { ok: false, reason: "invalid-removePaths" };
    removes.push(rel);
  }
  envelope.cards = parsedCards.cards;
  envelope.emptyCards = parsedCards.empty;
  envelope.overBudgetCards = parsedCards.overBudget;
  envelope.invalidCards = parsedCards.invalid;
  envelope.symbolMismatchCards = parsedCards.symbolMismatch;
  envelope.hallucinatedPaths = parsedCards.hallucinatedPaths;
  envelope.droppedCards = parsedCards.dropped;
  envelope.removePaths = [...new Set(removes)].sort(cmp);
  for (const key of ["root", "symbols", "deps", "incomplete"] as const) {
    const value = readOptionalText(obj[key]);
    if (value === undefined && obj[key] !== undefined) return { ok: false, reason: `invalid-${key}` };
    if (obj[key] !== undefined) {
      envelope.overrides.add(key);
      if (key === "incomplete") envelope.incomplete = value ?? null;
      else envelope[key] = value ?? "";
    }
  }
  return { ok: true, envelope };
}

// ---------------------------------------------------------------------------
// Managed pointer block (own markers; never reuses the knowledge markers)
// ---------------------------------------------------------------------------

function normalizePointer(value: string): string {
  return normalizeRepoPath(value).replace(/\/$/, "");
}

export function readManagedIndexPointers(content: string): string[] {
  const start = content.indexOf(INDEX_MANAGED_START);
  const end = content.indexOf(INDEX_MANAGED_END, start + INDEX_MANAGED_START.length);
  if (start === -1 || end === -1) return [];
  return [
    ...new Set(
      content
        .slice(start + INDEX_MANAGED_START.length, end)
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.startsWith("@"))
        .map((line) => normalizePointer(line.slice(1)))
        .filter(Boolean),
    ),
  ].sort(cmp);
}

export function setManagedIndexBlock(content: string, pointers: readonly string[]): string {
  const unique = [...new Set(pointers.map((p) => normalizePointer(p)).filter(Boolean))].sort(cmp);
  const start = content.indexOf(INDEX_MANAGED_START);
  const end = content.indexOf(INDEX_MANAGED_END, start + INDEX_MANAGED_START.length);
  const hasBlock = start !== -1 && end !== -1;
  if (unique.length === 0) {
    if (!hasBlock) return content;
    const before = content.slice(0, start).trimEnd();
    const after = content.slice(end + INDEX_MANAGED_END.length).trimStart();
    const joined = [before, after].filter(Boolean).join("\n\n");
    return joined ? `${joined}\n` : "";
  }
  const block = [
    INDEX_MANAGED_START,
    "## Project Index",
    ...unique.map((pointer) => `@${pointer}`),
    INDEX_MANAGED_END,
  ].join("\n");
  if (hasBlock) {
    return `${content.slice(0, start)}${block}${content.slice(end + INDEX_MANAGED_END.length)}`.trimEnd() + "\n";
  }
  const base = content.trimEnd();
  return `${base}${base ? "\n\n" : ""}${block}\n`;
}

function pathKey(abs: string): string {
  const resolved = path.normalize(path.resolve(abs));
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function uniqueMemoryFiles(files: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const file of files) {
    const key = pathKey(file);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(file);
  }
  return out;
}

async function resolveMemoryFiles(
  root: string,
  options: IndexGenerationOptions,
  deps: IndexGenerationDeps,
): Promise<string[]> {
  if (deps.discoverMemoryFiles) return uniqueMemoryFiles(await deps.discoverMemoryFiles());
  if (options.memoryFiles) return uniqueMemoryFiles(options.memoryFiles);
  const names = resolveContextFileNames(options.contextFileName);
  const out: string[] = [];
  for (const name of names) {
    const abs = path.join(root, name);
    if ((await deps.fs.readFile(abs)) !== null) out.push(abs);
  }
  return uniqueMemoryFiles(out);
}

/** Ensure / remove the managed pointer across every exists && non-empty
 * project memory file (trap #30), de-duplicated by resolved path. Returns the
 * workspace-relative paths actually written. NEVER creates a memory file: a
 * fabricated (even marker-only) AGENTS.md in the host workspace would be an
 * untracked file that a child session's later `git merge --no-ff` refuses to
 * cover, and stripping the marker leaves the 0-byte residue seen in the wild.
 * `fallbackName` is kept only for call-site compatibility — it is inert. */
export async function applyIndexPointers(
  workspaceRoot: string,
  memoryFiles: readonly string[],
  fs: IndexFs,
  ensure: boolean,
  fallbackName?: string,
): Promise<string[]> {
  const holders: Array<{ path: string; content: string; pointers: string[] }> = [];
  for (const file of uniqueMemoryFiles(memoryFiles)) {
    const content = await fs.readFile(file);
    // A 0-byte file is historical residue, not an injection target: leave it
    // byte-for-byte untouched instead of filling it with our managed block.
    if (content === null || content.length === 0) continue;
    holders.push({ path: file, content, pointers: readManagedIndexPointers(content) });
  }
  const relOf = (abs: string): string => path.relative(workspaceRoot, abs).replace(/\\/g, "/");
  const target = normalizePointer(INDEX_POINTER);
  const hasPointer = (pointers: readonly string[]): boolean => pointers.includes(target);
  const changes: string[] = [];

  if (ensure) {
    const withPointer = holders.filter((holder) => hasPointer(holder.pointers));
    if (withPointer.length === 1) return changes;
    if (withPointer.length === 0) {
      // Never fabricate a memory file. Only annotate a file the user (or a
      // child session) already wrote — an untracked placeholder created here
      // is exactly what blocks the later child merge.
      const primary = holders[0];
      if (!primary) return changes;
      const current = primary.content;
      const next = setManagedIndexBlock(current, [INDEX_POINTER]);
      if (next !== current) {
        await atomicWrite(fs, primary.path, next);
        changes.push(relOf(primary.path));
      }
      return changes;
    }
    // Several files carry the pointer: keep the first, strip the rest (dedup).
    for (const holder of withPointer.slice(1)) {
      const next = setManagedIndexBlock(
        holder.content,
        holder.pointers.filter((pointer) => pointer !== target),
      );
      if (next !== holder.content) {
        await atomicWrite(fs, holder.path, next);
        changes.push(relOf(holder.path));
      }
    }
    return changes;
  }

  for (const holder of holders) {
    if (!hasPointer(holder.pointers)) continue;
    const next = setManagedIndexBlock(
      holder.content,
      holder.pointers.filter((pointer) => pointer !== target),
    );
    if (next !== holder.content) {
      await atomicWrite(fs, holder.path, next);
      changes.push(relOf(holder.path));
    }
  }
  return changes;
}

// ---------------------------------------------------------------------------
// Atomic write (tmp + rename), content-addressed
// ---------------------------------------------------------------------------

let indexTmpSeq = 0;

async function atomicWrite(fs: IndexFs, abs: string, content: string): Promise<void> {
  await fs.createDirectory(path.dirname(abs));
  indexTmpSeq += 1;
  const tmp = `${abs}.iflow-index-tmp-${Date.now()}-${indexTmpSeq}`;
  await fs.writeRaw(tmp, content);
  try {
    await fs.rename(tmp, abs);
  } catch (error) {
    await fs.remove(tmp).catch(() => {});
    throw error;
  }
}

async function writeIfChanged(
  fs: IndexFs,
  abs: string,
  content: string,
  written: string[],
  relOf: (abs: string) => string,
): Promise<void> {
  if ((await fs.readFile(abs)) === content) return;
  await atomicWrite(fs, abs, content);
  written.push(relOf(abs));
}

// ---------------------------------------------------------------------------
// Manifest reconciliation (the zero-diff keystone)
// ---------------------------------------------------------------------------

function reconcileManifest(previousRaw: string | null, next: InitIndexManifest): string {
  if (previousRaw) {
    const parsed = parseManifest(previousRaw);
    if (parsed.ok) {
      const before = parsed.manifest;
      const same =
        before.version === next.version &&
        before.model === next.model &&
        before.inputFingerprint === next.inputFingerprint &&
        before.stats.tokens === next.stats.tokens &&
        before.stats.calls === next.stats.calls &&
        before.stats.cacheHitRate === next.stats.cacheHitRate &&
        before.stats.incomplete === next.stats.incomplete &&
        serializeManifest({ ...before, generatedAt: next.generatedAt, aliases: next.aliases }) ===
          serializeManifest({ ...next, aliases: next.aliases });
      if (same) return previousRaw;
    }
  }
  return serializeManifest(next);
}

/** Read the raw `version` from a serialized manifest WITHOUT migrating it.
 * `parseManifest` silently upgrades older versions, so schema isolation needs
 * this independent peek to decide whether a full rebuild is required. */
function readManifestVersion(raw: string | null): number | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const version = (value as Record<string, unknown>).version;
      if (typeof version === "number") return version;
    }
  } catch {
    // invalid JSON is handled by parseManifest below
  }
  return null;
}

/** Extract module ids from repo-relative card paths under `.iflow/index/modules/`. */
function cardIdsFromIndexFiles(rels: readonly string[]): string[] {
  const prefix = `${INDEX_DIR}/modules/`;
  const ids: string[] = [];
  for (const raw of rels) {
    const rel = normalizeRepoPath(raw).replace(/\\/g, "/");
    if (!rel.startsWith(prefix) || !rel.endsWith(".md")) continue;
    const id = rel.slice(prefix.length, -3);
    if (id && !id.includes("/")) ids.push(id);
  }
  return [...new Set(ids)].sort(cmp);
}

/** Deterministic, locale-independent drift report body (same conventions as
 * the other generated markdown files: hardcoded English, code-point order). */
function renderDriftReport(drift: IndexDrift): string {
  const section = (title: string, paths: readonly string[]): string[] => [
    title,
    ...(paths.length > 0 ? paths.map((rel) => `- ${rel}`) : ["- (none)"]),
    "",
  ];
  return [
    "# Index Drift",
    "",
    "> Generated from drift detected at the start of the previous run; removed automatically once the drift clears.",
    "",
    ...section("## Missing source files (missing)", drift.missing),
    ...section("## Orphan cards (orphan)", drift.orphan),
    ...section("## Hash mismatch (stale)", drift.stale),
    ...section("## Unbaselined (unbaselined)", drift.unbaselined),
  ]
    .join("\n")
    .trimEnd() + "\n";
}

// ---------------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------------

interface AssembledIndex {
  files: Map<string, string>;
  removes: string[];
}

/**
 * Minimum share of this run's module cards a model-written root must make
 * reachable before it may replace the deterministic static root. An enrichment
 * batch only sees a bounded slice of the repository, so a partial batch root
 * cannot clear this bar on a larger repo, while a genuine repo-wide root (all
 * cards, or all group files) always can.
 */
const ROOT_COVERAGE_MIN_RATIO = 0.8;

/** True when the root keeps the whole module set reachable: either it points
 * at every group file of this run (root → group → card stays intact), or it
 * reaches enough module cards directly / through the group files it points at.
 * References are v4 backtick plain-text paths (see `renderIndexReference`).
 * Used only as an adoption guard; it never rewrites the model's bytes. */
function rootCoversModules(
  references: readonly string[],
  availableFiles: ReadonlySet<string>,
  groupFiles: ReadonlyMap<string, string>,
): boolean {
  const cardPrefix = `${INDEX_DIR}/modules/`;
  const groupPrefix = `${INDEX_DIR}/groups/`;
  // Root references are relative to root.md's directory (`.iflow/index/`), not
  // the workspace root. Resolve them the same way the CLI would before
  // comparing with the canonical workspace-relative file set.
  const resolved = references.map((p) => resolveIndexPointer(INDEX_ROOT_CARD, p));
  // Compare on folded keys: card/group files are emitted with lowercase ids
  // (`makeModuleId`), while a model root may keep the original CamelCase path.
  const expectedCards = new Set(
    [...availableFiles].filter((p) => p.startsWith(cardPrefix)).map((p) => p.toLowerCase()),
  );
  if (expectedCards.size === 0) return true;

  const pointed = new Set(resolved.map((p) => p.toLowerCase()));
  const expectedGroups = [...availableFiles].filter((p) => p.startsWith(groupPrefix));
  if (expectedGroups.length > 0 && expectedGroups.every((group) => pointed.has(group.toLowerCase()))) {
    return true;
  }

  const groupBodies = new Map(
    [...groupFiles].map(([rel, body]) => [rel.toLowerCase(), { rel, body }] as const),
  );
  const covered = new Set<string>();
  for (const absRel of resolved) {
    const key = absRel.toLowerCase();
    if (expectedCards.has(key)) {
      covered.add(key);
      continue;
    }
    const entry = groupBodies.get(key);
    if (!entry) continue;
    // Inner references live in a group file (`.iflow/index/groups/`), so they
    // are relative to THAT file's directory, not root.md's.
    for (const inner of extractIndexReferences(entry.body)) {
      const innerKey = resolveIndexPointer(entry.rel, inner).toLowerCase();
      if (expectedCards.has(innerKey)) covered.add(innerKey);
    }
  }
  return covered.size / expectedCards.size >= ROOT_COVERAGE_MIN_RATIO;
}

/**
 * P0 guard for the model-written root. An enrichment batch only sees a subset
 * of the repository, so its `root` is a partial summary, not a repo-wide index
 * root. Adopt it only when it still looks like a real index root:
 *   - it contains at least one `## ` section,
 *   - it contains NO `@`-prefixed index import (an `@` in root.md would be
 *     recursively inlined by the CLI and blow the context — reject outright),
 *   - it carries at least one backtick index reference to a module card or
 *     group file, and every such reference resolves to a file that exists
 *     after this run, and
 *   - it covers the whole module set (every group file, or enough module cards).
 * Otherwise fall back to the deterministic static root, which always covers
 * the full module set. Applied in both full and incremental modes.
 */
function resolveIndexRoot(
  llmRoot: string | null | undefined,
  staticRoot: string,
  availableFiles: ReadonlySet<string>,
  groupFiles: ReadonlyMap<string, string>,
): string {
  if (llmRoot) {
    const hasSection = /^##[ \t]+\S/m.test(llmRoot);
    // Safety: any `@` index import in the root would be recursively inlined by
    // the CLI (root.md → groups → every card). Reject such a root outright.
    const hasAtImport = extractPointers(llmRoot).some(
      (pointer) =>
        pointer.startsWith("modules/") ||
        pointer.startsWith("groups/") ||
        pointer.startsWith(`${INDEX_DIR}/modules/`) ||
        pointer.startsWith(`${INDEX_DIR}/groups/`) ||
        pointer === "symbols.md" ||
        pointer === "deps.md",
    );
    // v4 references are backtick plain-text paths relative to root.md's
    // directory; only those targeting the card/group tree count for coverage.
    const scopedReferences = extractIndexReferences(llmRoot).filter(
      (reference) => reference.startsWith("modules/") || reference.startsWith("groups/"),
    );
    // root.md lives in `.iflow/index/`; resolve references relative to that
    // directory (CLI sfr semantics), not the workspace root.
    const check = checkPointerReachability(scopedReferences, [...availableFiles], INDEX_ROOT_CARD);
    if (
      hasSection &&
      !hasAtImport &&
      scopedReferences.length > 0 &&
      check.ok &&
      rootCoversModules(scopedReferences, availableFiles, groupFiles)
    ) {
      return llmRoot;
    }
  }
  return staticRoot;
}

function assembleIndex(args: {
  mode: IndexMode;
  modules: readonly ModuleView[];
  symbols: readonly ExtractedSymbol[];
  edges: readonly DepEdge[];
  manifest: string;
  envelope: ParsedIndexEnvelope | null;
  useLlm: boolean;
  degraded: boolean;
  reason: string | null;
  /** Pre-rendered root (flat or deterministically grouped). */
  rootRender: StaticRootRender;
  /** Incremental: ids whose cards may be re-emitted. */
  upsertIds?: ReadonlySet<string>;
  /** Incremental: card paths of modules that no longer exist. */
  staleCards?: readonly string[];
}): AssembledIndex {
  const files = new Map<string, string>();
  const removes: string[] = [];
  const { mode, modules, envelope, useLlm, degraded, reason } = args;

  files.set(INDEX_MANIFEST, args.manifest);
  // Group pointer files are deterministic facts derived from the module set,
  // so they are emitted in both full and incremental modes.
  for (const [rel, content] of args.rootRender.groupFiles) files.set(rel, content);
  const staticRoot = args.rootRender.root;
  const staticSymbols = renderStaticSymbols(args.symbols);
  const staticDeps = renderStaticDeps(args.edges);
  // Every managed index path that exists (or is written) after this run, used
  // by the root guard. In incremental mode unchanged cards stay on disk, so we
  // enumerate all modules rather than only the upserts.
  const availableFiles = new Set<string>([
    INDEX_ROOT_CARD,
    `${INDEX_DIR}/symbols.md`,
    `${INDEX_DIR}/deps.md`,
    ...args.rootRender.groupFiles.keys(),
    ...modules.map((module) => cardIndexPath(module.id)),
  ]);

  if (mode === "full") {
    files.set(
      INDEX_ROOT_CARD,
      useLlm && envelope
        ? resolveIndexRoot(envelope.root, staticRoot, availableFiles, args.rootRender.groupFiles)
        : staticRoot,
    );
    // P0 invariant: symbols.md/deps.md are repo-wide static facts extracted
    // from the full module/edge sets. A single batch's model output must never
    // overwrite them — the model only owns module cards and the root summary.
    files.set(`${INDEX_DIR}/symbols.md`, staticSymbols);
    files.set(`${INDEX_DIR}/deps.md`, staticDeps);
    for (const module of modules) {
      const rel = cardIndexPath(module.id);
      const llmCard = useLlm ? envelope?.cards.get(rel) : undefined;
      files.set(rel, llmCard ?? renderStaticCard(module));
    }
    if (degraded) files.set(`${INDEX_DIR}/incomplete.md`, renderIncomplete(reason ?? "unknown"));
    else removes.push(`${INDEX_DIR}/incomplete.md`);
    return { files, removes };
  }

  // Incremental: unchanged cards are never read or re-emitted.
  const upserts = args.upsertIds ?? new Set<string>();
  for (const module of modules) {
    if (!upserts.has(module.id)) continue;
    const rel = cardIndexPath(module.id);
    files.set(rel, envelope?.cards.get(rel) ?? renderStaticCard(module));
  }
  for (const rel of [...(envelope?.removePaths ?? []), ...(args.staleCards ?? [])]) removes.push(rel);
  if (useLlm && envelope && envelope.overrides.has("root")) {
    files.set(
      INDEX_ROOT_CARD,
      resolveIndexRoot(envelope.root, staticRoot, availableFiles, args.rootRender.groupFiles),
    );
  }
  // Same repo-wide invariant as full mode: these two files are always static
  // extracts over the whole workspace, never a batch's model override.
  files.set(`${INDEX_DIR}/symbols.md`, staticSymbols);
  files.set(`${INDEX_DIR}/deps.md`, staticDeps);
  if (useLlm && envelope && envelope.overrides.has("incomplete")) {
    if (envelope.incomplete) files.set(`${INDEX_DIR}/incomplete.md`, envelope.incomplete);
    else removes.push(`${INDEX_DIR}/incomplete.md`);
  }
  if (degraded && !files.has(`${INDEX_DIR}/incomplete.md`)) {
    if (!removes.includes(`${INDEX_DIR}/incomplete.md`)) {
      files.set(`${INDEX_DIR}/incomplete.md`, renderIncomplete(reason ?? "unknown"));
    }
  }
  return { files, removes };
}

export async function runIndexGeneration(input: {
  workspaceRoot: string;
  mode: IndexMode;
  options?: IndexGenerationOptions;
  deps: IndexGenerationDeps;
}): Promise<IndexGenerationResult> {
  const { workspaceRoot, deps } = input;
  const mode: IndexMode = input.options?.forceFull ? "full" : input.mode;
  const options = input.options ?? {};
  const fs = deps.fs;
  const now = deps.now ?? (() => new Date());
  const tokenizer = deps.tokenizer;
  const render = deps.render ?? renderPrompt;
  const written: string[] = [];
  const removed: string[] = [];
  const errors: string[] = [];
  const relOf = (abs: string): string => path.relative(workspaceRoot, abs).replace(/\\/g, "/");
  let calls = 0;
  let degraded = false;
  let reason: string | null = null;
  /** Every degradation reason observed this run, in first-seen order. The
   * first one stays `reason` (incomplete.md / degradationReason) for
   * backwards compatibility; the full list is persisted in manifest stats. */
  const degradationReasons: string[] = [];
  const degrade = (why: string): void => {
    if (!why.trim()) return;
    if (!degraded) {
      degraded = true;
      reason = why;
    }
    if (!degradationReasons.includes(why)) degradationReasons.push(why);
  };

  // 1. Optional repo-level scope config (design §13). Absent → today's exact
  // behaviour (every enumerated file is indexed). Invalid → ignored + warning.
  const scopeResult = parseIndexScopeConfig(
    await fs.readFile(path.join(workspaceRoot, INDEX_SCOPE_CONFIG)),
  );
  for (const issue of scopeResult.issues) {
    errors.push(vscode.l10n.t("索引范围配置无效（{0}），已忽略该文件", issue));
  }
  const observeRules = compileIgnoreRules(scopeResult.config.observe);
  const excludeRules = compileIgnoreRules(scopeResult.config.exclude);

  // Controlled file list. Resolve memory files BEFORE enumeration so the
  // self-reference guard can exclude every path this service may write into
  // (including the contextFileName targets a child could create between runs).
  // Exclude globs join the SAME ignore predicate, so they are never enumerated,
  // hashed or carded.
  const memoryFiles = await resolveMemoryFiles(workspaceRoot, options, deps);
  const contextNames = resolveContextFileNames(options.contextFileName);
  const potentialMemoryAbs = uniqueMemoryFiles([
    ...memoryFiles,
    ...contextNames.map((name) => path.join(workspaceRoot, name)),
  ]);
  const rules = [
    ...await loadIgnoreRules(workspaceRoot, fs),
    ...selfReferenceIgnoreRules(workspaceRoot, potentialMemoryAbs),
    ...excludeRules,
  ];
  const listed = filterIndexFiles(await fs.listFiles(), rules).slice(0, options.maxFiles ?? 2_000);
  // `observe` files are enumerated + hashed but never get a card or an LLM
  // call; their changes surface only in the drift report.
  const docs: SourceDoc[] = [];
  const observeDocs: SourceDoc[] = [];
  const sourceHashByPath = new Map<string, string>();
  for (const file of listed) {
    const text = await fs.readFile(file.path);
    if (text === null || text.includes("\0")) continue;
    const doc: SourceDoc = { rel: file.rel, text };
    sourceHashByPath.set(file.rel, hashContent(text));
    if (isIgnoredByRules(file.rel, observeRules)) observeDocs.push(doc);
    else docs.push(doc);
  }

  // 2. Static skeleton — the degradation fallback and the fact base. Only
  // `index` docs produce cards/symbols/deps; observe docs are metadata only.
  const modules = buildModules(docs);
  const symbols = modules.flatMap((module) => module.symbols);
  const edges = docs.flatMap((doc) => extractDependencies(doc));
  const currentEntries = sortAndDedupEntries([
    ...entriesFor(modules),
    ...observeDocs.map((doc): InitIndexEntry => ({
      id: makeModuleId(doc.rel),
      path: doc.rel,
      hash: hashContent(doc.text),
      scope: "observe",
    })),
  ]);

  // 3. Previous manifest / incremental diff + schema isolation. A version
  // mismatch forces a full rebuild; step-7 reconciliation then drops every
  // stale index file through the existing migration capability.
  const previousRaw = await fs.readFile(path.join(workspaceRoot, INDEX_MANIFEST));
  const previous = parseManifest(previousRaw);
  const manifestVersion = readManifestVersion(previousRaw);
  const schemaMismatch =
    manifestVersion !== null && manifestVersion !== INIT_INDEX_SCHEMA_VERSION;
  if (schemaMismatch) {
    errors.push(vscode.l10n.t(
      "索引 schema 版本不匹配（{0} → {1}），强制全量重建",
      String(manifestVersion),
      String(INIT_INDEX_SCHEMA_VERSION),
    ));
  }
  const hasPrevious = previous.ok && mode === "incremental" && !schemaMismatch;
  const effectiveMode: IndexMode = hasPrevious ? "incremental" : "full";
  const diff = hasPrevious
    ? diffIndexEntries(previous.manifest.modules, currentEntries)
    : null;
  const upsertIds = new Set<string>(diff ? [...diff.added, ...diff.changed] : []);
  const staleCards = diff
    ? diff.removed.map((id) => cardIndexPath(id))
    : [];

  // 3b. Four-class drift diagnostic, computed against the PREVIOUS manifest
  // before anything is written. With no usable baseline there is nothing to
  // drift from, so an empty report is returned (no first-run noise).
  const drift: IndexDrift = previous.ok
    ? computeIndexDrift({
        entries: previous.manifest.modules,
        aliases: previous.manifest.aliases,
        sourcePaths: [...docs.map((doc) => doc.rel), ...observeDocs.map((doc) => doc.rel)],
        sourceHashByPath,
        cardIds: cardIdsFromIndexFiles(fs.listIndexFiles ? await fs.listIndexFiles() : []),
      })
    : emptyIndexDrift();

  // Budget ceilings (design §7). `indexOutputBudget` from the panel overrides
  // ONLY the root-injection budget — never the summed on-disk card tokens.
  const rootBudget = Math.max(0, options.indexOutputBudget ?? INDEX_TOKEN_BUDGETS.rootIndex);
  const cardBudget = Math.max(0, options.cardOutputBudget ?? INDEX_TOKEN_BUDGETS.cardOutput);
  const outputBudget = Math.max(0, options.enrichBatchOutputTokens ?? ENRICH_BATCH_MAX_OUTPUT_TOKENS);
  const budgetExceeded: IndexBudgetExceeded[] = [];
  // Paths that actually resolve in this workspace. Used both to rank hubs by
  // dependency in-degree and to strip hallucinated references from FRAS cards.
  const knownPaths = new Set<string>([
    ...docs.map((doc) => normalizeRepoPath(doc.rel)),
    ...observeDocs.map((doc) => normalizeRepoPath(doc.rel)),
    INDEX_ROOT_CARD,
    `${INDEX_DIR}/symbols.md`,
    `${INDEX_DIR}/deps.md`,
    `${INDEX_DIR}/manifest.json`,
  ]);
  const centralityEdges = resolveCentralityEdges(edges, knownPaths);
  const rootRender = renderStaticRoot(modules, centralityEdges, tokenizer, rootBudget);

  // 4. Static-first safety net. Before ANY model call, every markdown file
  // that belongs to a usable index exists on disk as a static card. Missing
  // files are filled atomically; existing bytes are never clobbered, so a
  // second full run and a zero-diff incremental run stay byte-silent. The
  // manifest is committed once at the very end (step 7) with the real stats.
  const staticFiles = new Map<string, string>();
  staticFiles.set(INDEX_ROOT_CARD, rootRender.root);
  for (const [rel, content] of rootRender.groupFiles) staticFiles.set(rel, content);
  staticFiles.set(`${INDEX_DIR}/symbols.md`, renderStaticSymbols(symbols));
  staticFiles.set(`${INDEX_DIR}/deps.md`, renderStaticDeps(edges));
  for (const module of modules) staticFiles.set(cardIndexPath(module.id), renderStaticCard(module));
  for (const [rel, content] of staticFiles) {
    const abs = resolveIndexPath(workspaceRoot, rel);
    if ((await fs.readFile(abs)) === null) {
      await atomicWrite(fs, abs, content);
      written.push(relOf(abs));
    }
  }

  // 5. Enrichment targets: full = every source file, incremental =
  // added/changed only. Zero targets means zero requests.
  const moduleById = new Map(modules.map((module) => [module.id, module] as const));
  const cardToSource = new Map(modules.map((module) => [cardIndexPath(module.id), module.path] as const));
  const targetIds = effectiveMode === "incremental"
    ? [...upsertIds].sort(cmp)
    : modules.map((module) => module.id);
  const targetDocs: SourceDoc[] = [];
  for (const id of targetIds) {
    const module = moduleById.get(id);
    if (!module) continue;
    for (const doc of module.docs) targetDocs.push(doc);
  }
  targetDocs.sort((a, b) => cmp(a.rel, b.rel));

  const batchDurationsMs: number[] = [];
  /** Per-batch status messages (1:1 with the deterministic plan), persisted
   * into `stats.partialBatches` for partial-batch diagnostics. */
  const batchMessages: string[] = [];
  let batchStatuses: Array<EnrichmentBatchProgress["status"] | undefined> = [];
  const staticRetainedFiles: string[] = [];
  const merged: ParsedIndexEnvelope = {
    root: null,
    cards: new Map(),
    emptyCards: [],
    overBudgetCards: [],
    invalidCards: [],
    symbolMismatchCards: [],
    hallucinatedPaths: [],
    droppedCards: [],
    removePaths: [],
    symbols: null,
    deps: null,
    incomplete: null,
    overrides: new Set(),
  };
  let batches = 0;
  let successfulBatches = 0;
  let salvagedBatches = 0;
  let failedBatches = 0;
  let batchRetries = 0;
  let splitBatches = 0;
  let jsonRepairedBatches = 0;
  let batchOutputTokens = 0;
  // No global hard cap by default: a finite ceiling is only applied when a
  // caller explicitly opts in. The per-batch output cap (partitioning) and the
  // per-card cap remain in force regardless.
  const budgetCeiling = Math.max(0, options.enrichmentTokenBudget ?? Number.POSITIVE_INFINITY);
  // `ENRICHMENT_TIME_BUDGET_MS` is `Infinity` by default, so elapsed time can
  // never stop the run unless a finite value is explicitly supplied.
  const timeBudgetMs = Math.max(0, options.enrichmentTimeBudgetMs ?? ENRICHMENT_TIME_BUDGET_MS);
  let enrichmentStopReason: EnrichmentStopReason | null = null;
  let enrichmentDurationMs = 0;
  let envelope: ParsedIndexEnvelope | null = null;
  // The injected clock drives both the manifest timestamp and the enrichment
  // wall clock, so tests can advance time deterministically without real waits.
  const enrichmentStartedAt = now().getTime();
  const timeExceeded = (): boolean =>
    timeBudgetMs > 0 && now().getTime() - enrichmentStartedAt >= timeBudgetMs;

  if (targetDocs.length === 0) {
    // Zero-diff incremental: no request and no enrichment state change.
  } else {
    const treeFiles = docs.map((doc) => ({
      path: doc.rel,
      rel: doc.rel,
      size: doc.text.length,
      mtimeMs: 0,
    }));
    const tree = buildWorkspaceTreeSummary(treeFiles, options.maxFiles ?? 2_000);
    const rawManifest = hasPrevious ? serializeManifest(previous.manifest) : "";
    const manifestText = rawManifest.length > 12_000
      ? `${rawManifest.slice(0, 12_000)}\n… (truncated)`
      : rawManifest;
    const batchesPlan = partitionEnrichmentBatches(targetDocs, {
      maxChars: options.enrichBatchChars ?? ENRICH_BATCH_MAX_CHARS,
      maxFiles: options.enrichBatchFiles ?? ENRICH_BATCH_MAX_FILES,
      maxOutputTokens: options.enrichBatchOutputTokens ?? ENRICH_BATCH_MAX_OUTPUT_TOKENS,
      outlineChars: options.enrichOutlineChars ?? ENRICH_FILE_OUTLINE_CHARS,
      headLines: options.enrichHeadLines ?? ENRICH_OUTLINE_HEAD_LINES,
    });
    batches = batchesPlan.length;
    const statuses: Array<EnrichmentBatchProgress["status"] | undefined> =
      new Array(batchesPlan.length).fill(undefined);
    batchStatuses = statuses;
    /** A retried batch can yield one accepted envelope per successful half, so
     * each ORIGINAL batch index maps to a list instead of a single envelope. */
    const accepted: Array<Array<{ envelope: ParsedIndexEnvelope; partial: boolean }>> =
      Array.from({ length: batchesPlan.length }, () => []);
    /** Source paths whose (sub)batch definitively failed and stayed static. */
    const retained: Array<string[]> = Array.from({ length: batchesPlan.length }, () => []);
    const reported = new Set<number>();
    const report = (i: number, status: EnrichmentBatchProgress["status"], message: string): void => {
      if (reported.has(i)) return;
      reported.add(i);
      batchMessages[i] = message;
      try {
        const maybe = deps.onBatch?.({
          index: i + 1,
          total: batchesPlan.length,
          files: batchesPlan[i]?.files ?? [],
          status,
          durationMs: batchDurationsMs[i] ?? 0,
          message,
        });
        if (maybe && typeof maybe.catch === "function") maybe.catch(() => {});
      } catch {
        // Observability must never abort generation.
      }
    };

    // Rebuild a deterministic sub-batch from an arbitrary subset of a batch's
    // files. Outlines use the SAME options as the original plan, so each half
    // is byte-identical to the matching slice of the parent prompt and stays
    // within every batch ceiling. `batch.files` is code-point sorted, so both
    // halves keep a deterministic order regardless of completion timing.
    const docByRel = new Map(targetDocs.map((doc) => [doc.rel, doc] as const));
    const outlineChars = options.enrichOutlineChars ?? ENRICH_FILE_OUTLINE_CHARS;
    const headLines = options.enrichHeadLines ?? ENRICH_OUTLINE_HEAD_LINES;
    const makeSubBatch = (files: string[], index: number): EnrichmentBatch => {
      const chunks = files.map((rel) =>
        buildEnrichmentOutline(
          docByRel.get(rel) ?? { rel, text: "" },
          outlineChars,
          headLines,
        ),
      );
      const excerpts = chunks.join("\n\n");
      return {
        index,
        files,
        excerpts,
        chars: excerpts.length,
        estimatedOutputTokens: chunks.reduce((sum, chunk) => sum + estimateIndexTokens(chunk), 0),
      };
    };

    const complete = deps.complete;
    if (!complete) {
      degrade(vscode.l10n.t("无可用模型凭据，生成静态索引"));
      for (let i = 0; i < batchesPlan.length; i++) {
        statuses[i] = "skipped";
        batchDurationsMs[i] = 0;
        report(i, "skipped", vscode.l10n.t("索引补全第 {0}/{1} 批跳过（无凭据），保留静态卡片", i + 1, batchesPlan.length));
      }
    } else {
      const concurrency = Math.max(
        1,
        Math.min(ENRICH_MAX_CONCURRENCY, options.enrichConcurrency ?? ENRICH_DEFAULT_CONCURRENCY),
      );
      let budgetStopped = false;
      let nextBatch = 0;
      let timeStopReported = false;
      let timeStopMessage = "";
      /** Mark the run as time-stopped exactly once; unfinished files stay
       * static + incomplete and no new work is dispatched after this point. */
      const stopForTime = (remainingFiles: number): string => {
        enrichmentStopReason = "enrichmentTimeBudgetExceeded";
        timeStopMessage = vscode.l10n.t(
          "索引补全时间预算耗尽，剩余 {0} 个文件保留静态卡片",
          remainingFiles,
        );
        if (!timeStopReported) {
          timeStopReported = true;
          errors.push(timeStopMessage);
          degrade(timeStopMessage);
        }
        return timeStopMessage;
      };

      type AttemptOutcome =
        | { kind: "accepted"; envelope: ParsedIndexEnvelope; partial: boolean; message: string }
        | { kind: "retryable"; reason: string; message: string }
        | { kind: "contract"; reason: string; message: string; repairs: JsonRepair[] }
        | { kind: "failed"; reason: string; message: string }
        | { kind: "budget"; reason: string; message: string };

      /**
       * One completion call + strict validation of a single (possibly split)
       * batch. `retryable` means "the gateway did not finish" (timeout /
       * stalled / failed / thrown) — NOT a contract problem. Parse errors,
       * out-of-batch cards, budget stops, cancellations and thinking-only
       * (`empty-content`) responses are final.
       */
      const attemptBatch = async (
        batch: EnrichmentBatch,
        index: number,
      ): Promise<AttemptOutcome> => {
        const t0 = now().getTime();
        let outcome: AttemptOutcome;
        try {
          // With no whole-phase ceiling (the default), each request keeps its
          // full 180s/90s timeout. Only a caller-supplied FINITE wall-clock
          // budget is split across in-flight requests — an unlimited budget
          // must never shrink the per-request window just because earlier
          // batches took a long time.
          const remaining = Number.isFinite(timeBudgetMs) && timeBudgetMs > 0
            ? Math.max(1, timeBudgetMs - (now().getTime() - enrichmentStartedAt))
            : Number.POSITIVE_INFINITY;
          const timeoutMs = Math.min(options.timeoutMs ?? INTERNAL_PROMPT_TIMEOUT_MS, remaining);
          const idleMs = Math.min(options.idleMs ?? INTERNAL_PROMPT_IDLE_MS, timeoutMs);
          const result = await complete(
            renderBatchPrompt(render, { manifest: manifestText, batch, tree }),
            {
              // Pitfall #26: same direct-gateway channel as enhance / AI
              // titles; use the shared 180s/90s defaults instead of local
              // 90s/30s literals that cut off slow-but-progressing gateways.
              timeoutMs,
              idleMs,
            },
          );
          calls += 1;
          const unusable = !result.text.trim();
          const reasonFailed = result.reason === "failed" || result.reason === "cancelled";
          if (unusable || reasonFailed) {
            // A thinking-only stream (SSE data but zero `content`) is a
            // model/config problem, not a slow gateway: splitting the batch
            // cannot produce a body. The same holds for a stall/timeout that
            // burned the whole window on thinking deltas with zero content:
            // retrying halves only multiplies real HTTP calls (observed: 7
            // from a single batch) without ever yielding a body. The new
            // `reasoningChars` diagnostic is what separates the two cases.
            const emptyContent = result.reason === "empty-content";
            const reasoningStalled =
              (result.reason === "stalled" || result.reason === "timeout") &&
              (result.reasoningChars ?? 0) > 0 &&
              !result.text.trim();
            const unsplittable = emptyContent || reasoningStalled;
            const why = emptyContent
              ? vscode.l10n.t("模型只返回了思考内容，未返回索引正文；请更换模型或关闭思考模式")
              : reasoningStalled
                ? vscode.l10n.t("模型思考占满输出导致停滞，未返回索引正文；拆分重试无法解决，请更换模型或关闭思考模式")
                : vscode.l10n.t("模型未返回可用结果：{0}", result.reason);
            const message = unsplittable
              ? why
              : vscode.l10n.t("索引补全第 {0}/{1} 批失败：{2}", index + 1, batchesPlan.length, result.reason);
            // Only gateway-side transport reasons are worth a split retry,
            // and only when thinking did NOT swallow the whole output.
            const retryable =
              !reasoningStalled &&
              (result.reason === "timeout" ||
                result.reason === "stalled" ||
                result.reason === "failed");
            outcome = retryable
              ? { kind: "retryable", reason: why, message }
              : { kind: "failed", reason: why, message };
          } else {
            const batchModules = batch.files.map((rel) => {
              const id = makeModuleId(rel);
              return {
                id,
                path: rel,
                // Real exports from the source module, not model claims.
                symbols: (moduleById.get(id)?.symbols ?? []).map((symbol) => symbol.name),
              };
            });
            const parsed = parseIndexEnvelope(result.text, "incremental", {
              cardTokenLimit: cardBudget,
              tokenizer,
              knownPaths,
            }, batchModules);
            if (!parsed.ok) {
              // A JSON-contract failure used to void the ENTIRE batch (the
              // repeated `invalid-json` in the wild). Mark it `contract` so
              // `dispatchBatch` retries each card individually — the cards
              // that parse are kept, only the truly broken ones stay static.
              // Fold the attempted repairs into the {0} argument so the reason
              // is specific (truncation / single-quote / trailing-comma) while
              // reusing the existing l10n keys — no new UI strings.
              const detail = parsed.repairs.length > 0
                ? `${parsed.reason}（JSON 修复尝试：${parsed.repairs.join(", ")}）`
                : parsed.reason;
              const why = vscode.l10n.t("模型结果不符合索引契约：{0}", detail);
              outcome = {
                kind: "contract",
                reason: why,
                repairs: parsed.repairs,
                message: vscode.l10n.t("索引补全第 {0}/{1} 批失败：{2}", index + 1, batchesPlan.length, detail),
              };
            } else {
              if (parsed.repairs.length > 0) jsonRepairedBatches += 1;
              const allowedRemoves = new Set(staleCards);
              // Card paths are resolved to this batch's canonical paths by
              // `parseIndexEnvelope` (see `batchModules`), so an unresolvable
              // card was already dropped per-card. Only stale-card removals
              // still need a batch-scope guard: an out-of-range removal is
              // discarded rather than failing the whole batch.
              parsed.envelope.removePaths = parsed.envelope.removePaths.filter(
                (rel) => allowedRemoves.has(rel),
              );
              const charge = estimateIndexTokens(
                [...parsed.envelope.cards.values()].join("\n"),
                tokenizer,
              );
              if (charge > outputBudget) {
                // Per-batch output overrun degrades ONLY this batch.
                const why = vscode.l10n.t("单批输出超出 token 预算：{0} > {1}，该批保留静态卡片", charge, outputBudget);
                budgetExceeded.push({
                  kind: "llmWrite",
                  batch: index + 1,
                  estimate: charge,
                  limit: outputBudget,
                  action: "batch-rejected",
                });
                outcome = { kind: "failed", reason: why, message: why };
              } else if (batchOutputTokens + charge > budgetCeiling) {
                // Reachable ONLY with an explicit finite `enrichmentTokenBudget`
                // — the default ceiling is Infinity. Kept so a deliberate cap
                // still stops cleanly and records full diagnostics.
                budgetStopped = true;
                enrichmentStopReason ??= "enrichmentTokenBudgetExceeded";
                const why = vscode.l10n.t("索引补全预算耗尽，剩余 {0} 个文件保留静态卡片", batch.files.length);
                budgetExceeded.push({
                  kind: "enrichmentTotal",
                  estimate: batchOutputTokens + charge,
                  limit: budgetCeiling,
                  action: "stopped",
                });
                outcome = { kind: "budget", reason: why, message: why };
              } else {
                batchOutputTokens += charge;
                const partial = result.reason !== "complete";
                if (partial) {
                  // P0: a partial/timeout reply is a truncated view of ONE
                  // batch. Its global keys must never overwrite repo-wide
                  // facts — keep only the file cards (merged by path later).
                  for (const key of ["root", "symbols", "deps", "incomplete"] as const) {
                    parsed.envelope.overrides.delete(key);
                  }
                  parsed.envelope.root = null;
                  parsed.envelope.symbols = null;
                  parsed.envelope.deps = null;
                  parsed.envelope.incomplete = null;
                }
                outcome = {
                  kind: "accepted",
                  envelope: parsed.envelope,
                  partial,
                  message: vscode.l10n.t("索引补全第 {0}/{1} 批完成：{2} 个文件", index + 1, batchesPlan.length, batch.files.length),
                };
                // Diagnostic ONLY: the text already passed `parseIndexEnvelope`
                // above, so a reasoning salvage is a valid answer, not a
                // degraded run. No `degrade()` call is made here.
                if (result.salvagedFromReasoning) salvagedBatches += 1;
                if (parsed.envelope.emptyCards.length > 0) {
                  degrade(vscode.l10n.t("模型返回空卡片，已回退静态骨架：{0}", parsed.envelope.emptyCards.join(", ")));
                  for (const rel of parsed.envelope.emptyCards) {
                    const source = cardToSource.get(rel);
                    if (source && !staticRetainedFiles.includes(source)) staticRetainedFiles.push(source);
                  }
                }
                if (parsed.envelope.invalidCards.length > 0) {
                  const mismatchOnly =
                    parsed.envelope.symbolMismatchCards.length === parsed.envelope.invalidCards.length;
                  const why = mismatchOnly
                    // Reuse the existing contract l10n key; no new UI string.
                    ? vscode.l10n.t(
                        "模型结果不符合索引契约：{0}",
                        `卡片内容与文件导出符号不一致，已回退静态骨架：${parsed.envelope.invalidCards.join(", ")}`,
                      )
                    : vscode.l10n.t(
                        "卡片缺少 FRAS 四字段标题，已回退静态骨架：{0}",
                        parsed.envelope.invalidCards.join(", "),
                      );
                  degrade(why);
                  for (const rel of parsed.envelope.invalidCards) {
                    const source = cardToSource.get(rel);
                    if (source && !staticRetainedFiles.includes(source)) staticRetainedFiles.push(source);
                  }
                }
                if (parsed.envelope.hallucinatedPaths.length > 0) {
                  errors.push(vscode.l10n.t(
                    "卡片引用路径无法解析，已丢弃该条：{0}",
                    parsed.envelope.hallucinatedPaths.join(", "),
                  ));
                }
                if (parsed.envelope.overBudgetCards.length > 0) {
                  for (const card of parsed.envelope.overBudgetCards) {
                    const source = cardToSource.get(card.path);
                    const path = source ?? card.path;
                    if (!staticRetainedFiles.includes(path)) staticRetainedFiles.push(path);
                    budgetExceeded.push({
                      kind: "cardOutput",
                      path,
                      estimate: card.estimate,
                      limit: cardBudget,
                      action: "static-fallback",
                    });
                  }
                  degrade(vscode.l10n.t(
                    "单卡超出 token 预算，已回退静态骨架：{0}",
                    parsed.envelope.overBudgetCards.map((card) => card.path).join(", "),
                  ));
                }
                if (parsed.envelope.droppedCards.length > 0) {
                  degrade(vscode.l10n.t(
                    "卡片路径无法对应到本批文件，已丢弃该卡：{0}",
                    parsed.envelope.droppedCards.join(", "),
                  ));
                  // Only files whose card was discarded stay static; files
                  // with an adopted card keep their model-written content.
                  for (const rel of batch.files) {
                    if (parsed.envelope.cards.has(cardIndexPath(makeModuleId(rel)))) continue;
                    if (!staticRetainedFiles.includes(rel)) staticRetainedFiles.push(rel);
                  }
                }
                if (partial) {
                  degrade(vscode.l10n.t("模型响应超时或部分返回：{0}", result.reason));
                }
                if (parsed.envelope.overrides.has("root")) {
                  // Reachability only: a root may reference any card/group that
                  // will exist after this run, not just this batch's cards.
                  // Coverage (no partial root) is enforced later by
                  // `resolveIndexRoot` when the root is assembled.
                  const expected = new Set([
                    INDEX_ROOT_CARD,
                    `${INDEX_DIR}/symbols.md`,
                    `${INDEX_DIR}/deps.md`,
                    ...rootRender.groupFiles.keys(),
                    ...modules.map((module) => cardIndexPath(module.id)),
                  ]);
                  const check = checkIndexReferences(
                    parsed.envelope.root ?? "",
                    [...expected],
                    INDEX_ROOT_CARD,
                  );
                  if (!check.ok) degrade(vscode.l10n.t("索引指针不可达：{0}", check.missing.join(", ")));
                }
              }
            }
          }
        } catch (error) {
          calls += 1;
          const detail = errorMessage(error);
          outcome = {
            kind: "retryable",
            reason: vscode.l10n.t("索引补全失败：{0}", detail),
            message: vscode.l10n.t("索引补全第 {0}/{1} 批失败：{2}", index + 1, batchesPlan.length, detail),
          };
        }
        // Retries accumulate under the ORIGINAL batch index so progress and
        // the per-batch duration report stay 1:1 with the deterministic plan.
        batchDurationsMs[index] = (batchDurationsMs[index] ?? 0) + (now().getTime() - t0);
        return outcome;
      };

      const recordFailure = (outcome: { reason: string }): void => {
        errors.push(outcome.reason);
        degrade(outcome.reason);
      };

      /**
       * Per-card degradation for a JSON/contract failure OR a card whose
       * `## Contract` disagrees with the file's real exports. The old code
       * made `invalid-json` final, so ONE malformed reply voided all cards in
       * the batch (the repeated failures in the wild). Retry each affected
       * card as its own 1-file completion: cards that parse and match are
       * kept, only the truly broken ones fall back to their static skeleton.
       * Bounded by any explicitly configured wall-clock/token budget; no
       * recursion. Neither bound applies by default.
       */
      const retryCardsIndividually = async (
        batch: EnrichmentBatch,
        index: number,
        failure: { reason: string; message: string },
        filesToRetry: readonly string[] = batch.files,
      ): Promise<{ status: EnrichmentBatchProgress["status"]; message: string }> => {
        let recovered = 0;
        let partial = false;
        const failedFiles: string[] = [];
        for (const rel of filesToRetry) {
          if (timeExceeded() || budgetStopped) {
            failedFiles.push(rel);
            continue;
          }
          const single = makeSubBatch([rel], index);
          const outcome = await attemptBatch(single, index);
          const cardPath = cardIndexPath(makeModuleId(rel));
          // "Accepted" only means the envelope parsed. A card that is still
          // empty / invalid / symbol-mismatched / over budget contributes no
          // usable content, so it must NOT count as a recovery (that would
          // wrongly clear the static fallback decided by the first attempt).
          if (outcome.kind === "accepted" && outcome.envelope.cards.has(cardPath)) {
            accepted[index]!.push({ envelope: outcome.envelope, partial: outcome.partial });
            // The retry adopted a model card: undo the static fallback that
            // the original (rejected) card had queued for this file.
            const fallbackIndex = staticRetainedFiles.indexOf(rel);
            if (fallbackIndex >= 0) staticRetainedFiles.splice(fallbackIndex, 1);
            recovered += 1;
            if (outcome.partial) partial = true;
          } else {
            failedFiles.push(rel);
          }
        }
        retained[index]!.push(...failedFiles);
        // A retry that still fails keeps the static card and records WHY in
        // `degradedReasons` (first reason remains the primary one).
        if (failedFiles.length > 0) recordFailure({ reason: failure.reason });
        if (recovered === 0) return { status: "failed", message: failure.message };
        const message = failedFiles.length === 0
          ? vscode.l10n.t("索引补全第 {0}/{1} 批拆分重试后完成：{2} 个文件", index + 1, batchesPlan.length, batch.files.length)
          : vscode.l10n.t("索引补全第 {0}/{1} 批拆分重试后仍有失败，保留静态卡片", index + 1, batchesPlan.length);
        return {
          status: failedFiles.length === 0 ? (partial ? "partial" : "ok") : "partial",
          message,
        };
      };

      /**
       * Bounded adaptive binary split-retry for slow gateways:
       *  - only `retryable` outcomes are split-retried (timeout/stalled/failed
       *    or a thrown error); budget/cancel/empty-content failures are final;
       *  - a `contract` (JSON) failure is degraded per-card — each card is
       *    retried as a 1-file batch so the parseable cards survive instead of
       *    one malformed reply voiding the whole batch;
       *  - an ACCEPTED batch can still contain FRAS-valid cards whose Contract
       *    names different symbols — exactly those files are retried once
       *    individually; a retry that still fails stays static and is
       *    recorded in `degradedReasons`;
       *  - a retry splits the batch into two deterministic halves (the files
       *    are code-point sorted) and retries EACH half once per level, capped
       *    at INDEX_RETRY_MAX_DEPTH (8 → 4 → 2 → stop; ≤ 15 attempts/batch).
       *  - when explicitly configured, a finite wall-clock budget is checked
       *    before every attempt, before a split and before each half. Once
       *    exhausted nothing new is sent. No budget is active by default, so
       *    retries are bounded only by `INDEX_RETRY_MAX_DEPTH`.
       *  - a half that still fails keeps its static card and is listed in
       *    `incomplete` via `retained`; no exception escapes this function.
       */
      const dispatchBatch = async (
        batch: EnrichmentBatch,
        index: number,
        depth: number,
      ): Promise<{ status: EnrichmentBatchProgress["status"]; message: string }> => {
        // Only when an explicit finite wall-clock budget has elapsed.
        if (timeExceeded()) {
          retained[index]!.push(...batch.files);
          return { status: "budget", message: stopForTime(batch.files.length) };
        }
        const outcome = await attemptBatch(batch, index);
        if (outcome.kind === "accepted") {
          accepted[index]!.push({ envelope: outcome.envelope, partial: outcome.partial });
          // FRAS-valid cards whose Contract names a DIFFERENT file's symbols
          // are retried individually. Cards from the original reply that did
          // match are kept; only the mismatching files get a second chance.
          const mismatch = outcome.envelope.symbolMismatchCards;
          if (mismatch.length > 0 && !timeExceeded() && !budgetStopped) {
            const retryFiles = [...new Set(
              mismatch.map((rel) => cardToSource.get(rel)).filter((rel): rel is string => Boolean(rel)),
            )];
            if (retryFiles.length > 0) {
              const why = vscode.l10n.t(
                "模型结果不符合索引契约：{0}",
                "卡片内容与文件导出符号不一致，逐卡重试后仍保留静态卡片",
              );
              const retry = await retryCardsIndividually(
                batch,
                index,
                { reason: why, message: why },
                retryFiles,
              );
              if (retry.status === "failed") return { status: "failed", message: retry.message };
              if (outcome.partial || retry.status === "partial") {
                return { status: "partial", message: outcome.message };
              }
            }
          }
          return { status: outcome.partial ? "partial" : "ok", message: outcome.message };
        }
        if (outcome.kind === "budget") {
          recordFailure(outcome);
          return { status: "budget", message: outcome.message };
        }
        if (outcome.kind === "contract") {
          // A full-batch JSON/contract failure is no longer final: retry each
          // card on its own so the parseable ones survive. Single-file batches
          // (and an exhausted clock) fall back to their static card directly.
          if (batch.files.length < 2 || timeExceeded()) {
            recordFailure(outcome);
            retained[index]!.push(...batch.files);
            return { status: "failed", message: outcome.message };
          }
          return retryCardsIndividually(batch, index, outcome);
        }
        if (outcome.kind === "retryable" && timeExceeded()) {
          // The gateway failed AND the budget is gone: stop splitting instead
          // of turning one slow request into many more slow requests.
          retained[index]!.push(...batch.files);
          return { status: "budget", message: stopForTime(batch.files.length) };
        }
        if (outcome.kind === "failed" || depth >= INDEX_RETRY_MAX_DEPTH || batch.files.length < 2) {
          recordFailure(outcome);
          retained[index]!.push(...batch.files);
          return { status: "failed", message: outcome.message };
        }
        const mid = Math.ceil(batch.files.length / 2);
        const halves = [batch.files.slice(0, mid), batch.files.slice(mid)];
        batchRetries += 1;
        const halfStatuses: EnrichmentBatchProgress["status"][] = [];
        let halfStoppedByTime = false;
        for (const files of halves) {
          if (files.length === 0) continue;
          if (timeExceeded()) {
            halfStoppedByTime = true;
            retained[index]!.push(...files);
            halfStatuses.push("budget");
            stopForTime(files.length);
            continue;
          }
          splitBatches += 1;
          const half = makeSubBatch(files, index);
          const status = (await dispatchBatch(half, index, depth + 1)).status;
          halfStatuses.push(status);
          if (status === "budget" && enrichmentStopReason === "enrichmentTimeBudgetExceeded") {
            halfStoppedByTime = true;
          }
        }
        if (halfStoppedByTime) return { status: "budget", message: timeStopMessage };
        const recovered =
          halfStatuses.length > 0 &&
          halfStatuses.every((status) => status === "ok" || status === "partial");
        const message = recovered
          ? vscode.l10n.t("索引补全第 {0}/{1} 批拆分重试后完成：{2} 个文件", index + 1, batchesPlan.length, batch.files.length)
          : vscode.l10n.t("索引补全第 {0}/{1} 批拆分重试后仍有失败，保留静态卡片", index + 1, batchesPlan.length);
        return {
          status: recovered ? (halfStatuses.includes("partial") ? "partial" : "ok") : "failed",
          message,
        };
      };

      const worker = async (): Promise<void> => {
        while (true) {
          // Both guards are inert by default (Infinity ceilings): every batch
          // is dispatched. They only fire for an explicit finite budget.
          if (budgetStopped || batchOutputTokens >= budgetCeiling) break;
          if (timeExceeded()) {
            // Stop dispatching new batches; the cleanup pass below marks every
            // not-yet-dispatched batch as a static + incomplete budget skip.
            enrichmentStopReason = "enrichmentTimeBudgetExceeded";
            break;
          }
          const i = nextBatch++;
          const batch = batchesPlan[i];
          if (!batch) break;
          const result = await dispatchBatch(batch, i, 0);
          statuses[i] = result.status;
          report(i, result.status, result.message);
        }
      };
      await Promise.all(
        Array.from({ length: Math.min(concurrency, batchesPlan.length) }, worker),
      );
      enrichmentDurationMs = now().getTime() - enrichmentStartedAt;
    }

    // A batch that never got dispatched (an explicit finite budget exhausted
    // before its turn) is a budget skip: its files stay static and are
    // reported as such. With the default unlimited budgets this loop never
    // finds an un-dispatched batch, so no budget skip is ever recorded.
    for (let i = 0; i < batchesPlan.length; i++) {
      if (statuses[i] === undefined) {
        statuses[i] = "budget";
        batchDurationsMs[i] = 0;
        const byTime = enrichmentStopReason === "enrichmentTimeBudgetExceeded";
        const why = byTime
          ? vscode.l10n.t("索引补全时间预算耗尽，剩余 {0} 个文件保留静态卡片", batchesPlan[i]!.files.length)
          : vscode.l10n.t("索引补全预算耗尽，剩余 {0} 个文件保留静态卡片", batchesPlan[i]!.files.length);
        errors.push(why);
        degrade(why);
        if (!byTime) {
          // The four token budgets stay intact: a wall-clock stop is reported
          // via `enrichmentStopReason`, not as a fake token-budget row.
          budgetExceeded.push({
            kind: "enrichmentTotal",
            estimate: batchOutputTokens,
            limit: budgetCeiling,
            action: "stopped",
          });
        }
        report(i, "budget", why);
      }
      if (batchDurationsMs[i] === undefined) batchDurationsMs[i] = 0;
      // Files a retry gave up on stay static even when some sibling halves
      // were accepted (e.g. the time budget ran out mid-retry).
      for (const rel of retained[i] ?? []) {
        if (!staticRetainedFiles.includes(rel)) staticRetainedFiles.push(rel);
      }
      const status = statuses[i];
      if (status === "failed" || status === "budget" || status === "skipped") {
        // A retried batch records only the halves that definitively failed;
        // whole-batch skips (no credentials / never dispatched) fall back to
        // every file in the batch.
        const failed = retained[i]?.length ? retained[i]! : batchesPlan[i]!.files;
        for (const rel of failed) {
          if (!staticRetainedFiles.includes(rel)) staticRetainedFiles.push(rel);
        }
      }
    }
    successfulBatches = statuses.filter((s) => s === "ok" || s === "partial").length;
    failedBatches = statuses.filter((s) => s === "failed" || s === "budget" || s === "skipped").length;

    // Merge in deterministic BATCH order, never completion order, so bounded
    // concurrency cannot change the bytes that land on disk.
    for (let i = 0; i < batchesPlan.length; i++) {
      for (const acc of accepted[i] ?? []) {
        const env = acc.envelope;
        for (const [rel, content] of env.cards) merged.cards.set(rel, content);
        merged.removePaths.push(...env.removePaths);
        // P0: symbols/deps are repo-wide static facts and are never adopted
        // from a batch — `assembleIndex` regenerates them over the full
        // module/edge sets. The old `merged[key] = env[key] ?? ""` was a
        // last-writer-wins overwrite that could silently replace the whole
        // repo value with one batch's partial text (or an empty string).
        // The model contributes module cards and (guarded) root summary only.
        if (env.overrides.has("root") && env.root && !merged.overrides.has("root")) {
          merged.root = env.root;
          merged.overrides.add("root");
        }
        if (env.overrides.has("incomplete")) {
          merged.incomplete = env.incomplete;
          merged.overrides.add("incomplete");
        }
        merged.emptyCards.push(...env.emptyCards);
        merged.overBudgetCards.push(...env.overBudgetCards);
        merged.invalidCards.push(...env.invalidCards);
        merged.symbolMismatchCards.push(...env.symbolMismatchCards);
        merged.hallucinatedPaths.push(...env.hallucinatedPaths);
        merged.droppedCards.push(...env.droppedCards);
      }
    }
    merged.removePaths = [...new Set(merged.removePaths)].sort(cmp);
    envelope = merged.cards.size > 0 || merged.overrides.size > 0 ? merged : null;
  }

  // 5. Manifest draft — `stats.tokens` is filled in step 6 from the final text.
  const fingerprintParts = currentEntries.map((entry) => `${entry.path}\n${entry.hash}`);
  const inputFingerprint = hashContent(fingerprintParts.sort(cmp).join("\n"));
  const aliases = previous.ok ? { ...previous.manifest.aliases } : {};
  for (const entry of currentEntries) aliases[entry.path] = entry.id;
  const unchanged = diff?.unchanged.length ?? 0;
  const cacheHitRate = currentEntries.length > 0 ? unchanged / currentEntries.length : 0;
  const partialBatches = batchStatuses.flatMap((status, i) =>
    status === "partial" ? [{ index: i + 1, reason: batchMessages[i] ?? "" }] : [],
  );
  const stats = {
    tokens: 0,
    calls,
    cacheHitRate,
    incomplete: degraded,
    // Optional diagnostics — persisted alongside the existing counters so a
    // degraded/full run is explainable without re-running generation.
    stopReason: enrichmentStopReason,
    batches,
    completedBatches: successfulBatches,
    partialBatches,
    degradedReasons: [...degradationReasons],
  };
  const nextManifest: InitIndexManifest = {
    version: INIT_INDEX_SCHEMA_VERSION,
    generatedAt: now().toISOString(),
    model: options.model ?? null,
    inputFingerprint,
    modules: currentEntries,
    aliases,
    stats,
  };

  // 6. Assemble with PER-ITEM budgets (design §7). There is deliberately NO
  // "sum of all index text" check: cards are loaded on demand, so the only
  // text injected by default is the root index. A big repo is not incomplete
  // merely because its on-disk cards total hundreds of thousands of tokens.
  const assemble = (
    llm: ParsedIndexEnvelope | null,
    useLlm: boolean,
    isDegraded: boolean,
  ): AssembledIndex =>
    assembleIndex({
      mode: effectiveMode,
      modules,
      symbols,
      edges,
      manifest: "", // replaced by the reconciled manifest below
      envelope: llm,
      useLlm,
      degraded: isDegraded,
      reason,
      rootRender,
      upsertIds,
      staleCards,
    });

  const assembled = assemble(envelope, envelope !== null, degraded);

  // (a) Root injection budget: keep the model's root only while it fits;
  // otherwise fall back to the deterministic grouped/flat static root.
  // `tokens` must report the root index that is ACTUALLY injected into model
  // context. A run that rewrites the root uses the freshly assembled bytes;
  // a no-op incremental run does NOT re-emit the root (see `assembleIndex`),
  // so estimate the real on-disk root.md through the injected filesystem seam
  // instead. Only when that file is missing/unreadable do we fall back to 0 —
  // in that case there is no index to inject at all.
  const assembledRoot = assembled.files.get(INDEX_ROOT_CARD);
  const injectedRoot =
    assembledRoot ?? (await fs.readFile(resolveIndexPath(workspaceRoot, INDEX_ROOT_CARD))) ?? "";
  let rootTokens = estimateIndexTokens(injectedRoot, tokenizer);
  if (rootTokens > rootBudget) {
    budgetExceeded.push({
      kind: "rootIndex",
      estimate: rootTokens,
      limit: rootBudget,
      action: "grouped",
    });
    if (injectedRoot !== rootRender.root) {
      assembled.files.set(INDEX_ROOT_CARD, rootRender.root);
      rootTokens = estimateIndexTokens(rootRender.root, tokenizer);
    }
    if (rootTokens > rootBudget) {
      // Even the grouped root cannot fit — flag it honestly (no truncation).
      degrade(vscode.l10n.t("索引超出 token 预算：{0} > {1}", rootTokens, rootBudget));
    }
  }

  // (b) Per-card budget: a card over the ceiling is replaced by its static
  // skeleton and ONLY that file is flagged. The summed card total stays
  // informational — never a reason to mark the whole index incomplete.
  const cardPrefix = `${INDEX_DIR}/modules/`;
  for (const [rel, content] of assembled.files) {
    if (!rel.startsWith(cardPrefix) || !rel.endsWith(".md")) continue;
    const tokens = estimateIndexTokens(content, tokenizer);
    if (tokens <= cardBudget) continue;
    const id = rel.slice(cardPrefix.length, -3);
    const module = moduleById.get(id);
    if (module) {
      const staticCard = renderStaticCard(module);
      if (content !== staticCard) assembled.files.set(rel, staticCard);
    }
    const path = module?.path ?? id;
    if (!staticRetainedFiles.includes(path)) staticRetainedFiles.push(path);
    budgetExceeded.push({
      kind: "cardOutput",
      path,
      estimate: tokens,
      limit: cardBudget,
      action: "static-fallback",
    });
    degrade(vscode.l10n.t("单卡超出 token 预算：{0}（{1} > {2}），已回退静态骨架", path, tokens, cardBudget));
  }

  // Refresh after step-6 per-item degradations (root still over, over-budget
  // cards) so the manifest and the zero-diff check see the final state.
  nextManifest.stats.incomplete = degraded;
  nextManifest.stats.degradedReasons = [...degradationReasons];

  // F1: a no-op incremental run must be byte-for-byte silent. The manifest's
  // stats (cacheHitRate/calls/tokens) are a historical record, not a reason to
  // rewrite it — report them through the result instead. Zero-diff requires:
  // no added/changed/removed entries, no non-manifest file diverging from disk,
  // no pending deletes, and an unchanged degradation state.
  const noEntryChanges = diff !== null && !hasIndexChanges(diff);
  let diskUnchanged = true;
  if (noEntryChanges) {
    for (const [rel, content] of assembled.files) {
      if (rel === INDEX_MANIFEST) continue;
      try {
        if ((await fs.readFile(resolveIndexPath(workspaceRoot, rel))) !== content) {
          diskUnchanged = false;
          break;
        }
      } catch {
        diskUnchanged = false;
        break;
      }
    }
  }
  const incompleteUnchanged =
    previous.ok && previous.manifest.stats.incomplete === nextManifest.stats.incomplete;
  const zeroDiff =
    effectiveMode === "incremental" &&
    noEntryChanges &&
    diskUnchanged &&
    assembled.removes.length === 0 &&
    incompleteUnchanged;

  nextManifest.stats.tokens = rootTokens;
  const manifestJson =
    zeroDiff && previousRaw ? previousRaw : reconcileManifest(previousRaw, nextManifest);
  assembled.files.set(INDEX_MANIFEST, manifestJson);

  // `tokens` reports the injected root index amount (alias of `rootTokens`).
  // Cards are on demand and excluded, so the number is small and identical
  // across runs with unchanged input — no volatile manifest bytes involved.
  const tokens = rootTokens;
  const budget: BudgetCheck = {
    kind: "rootIndex",
    limit: rootBudget,
    estimate: rootTokens,
    withinBudget: rootTokens <= rootBudget,
  };

  // 7. Write only what changed; delete stale cards / stale incomplete file.
  for (const [rel, content] of assembled.files) {
    await writeIfChanged(fs, resolveIndexPath(workspaceRoot, rel), content, written, relOf);
  }
  const finalFiles = new Set(assembled.files.keys());
  // Expected final index set. In incremental mode unchanged cards and the
  // shared root/symbols/deps files are kept on disk without being re-emitted,
  // so they must be excluded from reconciliation.
  const expected = new Set(finalFiles);
  if (effectiveMode === "incremental") {
    for (const module of modules) expected.add(cardIndexPath(module.id));
    expected.add(INDEX_ROOT_CARD);
    expected.add(`${INDEX_DIR}/symbols.md`);
    expected.add(`${INDEX_DIR}/deps.md`);
  }
  for (const rel of assembled.removes) expected.delete(rel);
  // A live drift report is an expected index file; when drift is empty it is
  // deliberately absent from `expected` so reconciliation removes a stale one.
  if (hasIndexDrift(drift)) expected.add(INDEX_DRIFT_REPORT);

  const removeStale = async (raw: string): Promise<void> => {
    if (expected.has(raw) || finalFiles.has(raw)) return;
    const rel = normalizeRepoPath(raw).replace(/\\/g, "/");
    if (!rel.startsWith(`${INDEX_DIR}/`) || rel.endsWith("/")) return;
    let abs: string;
    try {
      abs = resolveIndexPath(workspaceRoot, rel);
    } catch {
      return; // never touch anything outside .iflow/index/
    }
    if ((await fs.readFile(abs)) === null) return;
    await fs.remove(abs);
    removed.push(rel);
  };

  for (const rel of [...new Set(assembled.removes)]) await removeStale(rel);

  // Migration / reconciliation: after switching from directory-level to
  // file-level cards, old cards (and orphan files) can linger because they
  // are no longer named by any manifest entry. Enumerate the index directory
  // and drop everything not in the new expected set. The scope is strictly
  // limited to .iflow/index/ by both checks below.
  if (fs.listIndexFiles) {
    for (const rel of await fs.listIndexFiles()) await removeStale(rel);
  } else if (effectiveMode === "full" && previous.ok) {
    for (const entry of previous.manifest.modules) {
      await removeStale(cardIndexPath(entry.id));
    }
  }

  // 7b. Drift report lifecycle, deliberately OUTSIDE the zero-diff manifest
  // check: with no drift and no existing report nothing is written or deleted;
  // with drift the report is deterministic; when drift clears an existing
  // report is removed (reconciliation above also covers that case).
  const driftAbs = resolveIndexPath(workspaceRoot, INDEX_DRIFT_REPORT);
  if (hasIndexDrift(drift)) {
    await writeIfChanged(fs, driftAbs, renderDriftReport(drift), written, relOf);
  } else if ((await fs.readFile(driftAbs)) !== null) {
    await fs.remove(driftAbs);
    removed.push(INDEX_DRIFT_REPORT);
  }

  // 8. Managed pointer in every exists && editable project memory file.
  // Reuses the list resolved in step 1 (same paths the self-reference guard
  // excluded from enumeration), so injection and enumeration stay in sync.
  // Single-writer gate: a memory file that is dirty in the working tree or
  // currently owned by a running super task must NOT be touched here — the
  // child session writes the same path in its worktree and the merge would be
  // skipped on the overlap. `.iflow/index/*` above is already on disk, so the
  // static-first guarantee is unaffected. The host re-injects when quiet.
  const fallbackName = contextNames[0] ?? "AGENTS.md";
  const gated = typeof deps.canInjectPointer === "function";
  const injectCandidates: string[] = [];
  const deferredTargets: string[] = [];
  for (const file of memoryFiles) {
    const allowed = deps.canInjectPointer ? await deps.canInjectPointer(file) : true;
    if (!allowed) {
      // Only real, on-disk files count as skipped: a missing memory file must
      // not be reported under the fallback name — there is nothing to
      // re-inject until a real file appears (applyIndexPointers still never
      // fabricates one).
      if ((await fs.readFile(file)) !== null) deferredTargets.push(file);
      continue;
    }
    const content = await fs.readFile(file);
    // A 0-byte file is historical residue: applyIndexPointers deliberately
    // leaves it byte-for-byte untouched, but the host MUST still register it
    // as deferred so that once a child writes real content the quiet-point
    // flush re-injects the managed pointer. Without this the skip was silent
    // and the pointer never arrived.
    if (content !== null && content.length === 0) {
      deferredTargets.push(file);
      continue;
    }
    injectCandidates.push(file);
  }
  const skippedInjectionFiles = [...new Set(deferredTargets.map(relOf))].sort(cmp);
  // applyIndexPointers NEVER fabricates a memory file: with no existing
  // non-empty memory file it is a no-op and only the .iflow/index/* files are
  // written. The gate additionally defers injection for dirty/owned files.
  const injected = (!gated || injectCandidates.length > 0)
    ? await applyIndexPointers(workspaceRoot, gated ? injectCandidates : memoryFiles, fs, true, fallbackName)
    : [];
  written.push(...injected);

  // Informational only: summed tokens of ALL on-disk module cards. This is
  // intentionally NOT compared to any budget — cards are loaded on demand.
  let cardTokensTotal = 0;
  for (const module of modules) {
    const rel = cardIndexPath(module.id);
    const content =
      assembled.files.get(rel) ?? (await fs.readFile(resolveIndexPath(workspaceRoot, rel)));
    if (content !== null) cardTokensTotal += estimateIndexTokens(content, tokenizer);
  }

  return {
    mode: effectiveMode,
    written: [...new Set(written)].sort(cmp),
    removed,
    files: [...finalFiles].sort(cmp),
    degraded,
    degradationReason: reason,
    tokens,
    rootTokens,
    cardTokensTotal,
    batchOutputTokens,
    budgetExceeded,
    budget,
    calls,
    cacheHitRate,
    injectedMemoryFiles: injected,
    skippedInjectionFiles,
    drift,
    errors,
    batches,
    successfulBatches,
    salvagedBatches,
    failedBatches,
    batchDurationsMs,
    enrichmentDurationMs,
    staticRetainedFiles: [...staticRetainedFiles].sort(cmp),
    batchRetries,
    splitBatches,
    jsonRepairedBatches,
    enrichBatchFiles: Math.max(1, options.enrichBatchFiles ?? ENRICH_BATCH_MAX_FILES),
    enrichRetryMaxDepth: INDEX_RETRY_MAX_DEPTH,
    enrichmentTimeBudgetMs: timeBudgetMs,
    enrichmentStopReason,
  };
}
