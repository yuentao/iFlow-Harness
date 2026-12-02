/**
 * Pure logic for the AI-first index (`/init` → `.iflow/index/`).
 *
 * Design source: `docs/init-ai-first-index-design.md` (only the "纯逻辑" unit).
 * This module has ZERO VSCode / Node built-in imports and is safe to load in
 * both the Extension Host and the webview runtimes. No new dependencies.
 *
 * Assumptions where the design doc leaves a choice open (kept deliberately
 * minimal — no new manifest fields are invented beyond §5):
 *  - Token estimation uses the CJK-aware heuristic that backs `estimateTokens`
 *    in `shared/session-state.ts` (`ceil(cjk * 1.5 + other * 0.25)`). A real
 *    tokenizer may be injected; `estimateTokens` itself cannot be imported
 *    here because that module pulls in `vscode` + `gpt-tokenizer`.
 *  - Content hashing is a pure-JS FNV-1a (32-bit, lowercase hex) over UTF-16
 *    code units; an alternative hasher may be injected. No `node:crypto`.
 *  - Stable IDs are path-derived at creation (design §5: "路径即模块 ID").
 *    Renames register the new path in an alias map that points to the same
 *    stable ID, so the entry's `id` and all old references stay resolvable
 *    ("改名不换 ID"). The alias map is a plain JSON object and round-trips.
 *  - Ordering uses code-unit comparison (not `localeCompare`) so output is
 *    identical across processes/locales — required for zero-diff idempotency.
 */

// ---------- Schema version & budget constants ----------

/** Current manifest schema version. Readers branch/migrate on this value.
 * Bumped to 2 for the FRAS four-field card shape: static fallback cards and
 * model cards now share the same four `##` headings, so an older index must
 * be rebuilt cleanly instead of being incrementally mixed.
 * Bumped to 3 for the `@` pointer format: pointers are now relative to the
 * DIRECTORY of the file that contains them (CLI `sfr()` semantics) instead of
 * workspace-relative. In incremental mode `root.md` and unchanged cards are
 * not re-emitted on a no-op run, so a version bump is what guarantees a legacy
 * index with old `@.iflow/index/...` pointers is fully rebuilt and corrected
 * rather than silently kept broken.
 * Bumped to 4 because intra-index `@` imports are fatal: the vendored CLI's
 * `sfr()` recursively inlines every `@<path>` token (maxDepth 5) relative to
 * the containing file, so a v3 index (`root.md` → `@groups/*.md` →
 * `@../modules/*.md`) pulls the entire module-card tree — hundreds of cards,
 * ~1M chars — straight into the prompt and blows the context window. v4 makes
 * every intra-index cross-reference a backtick-wrapped plain-text path (the
 * CLI's `Wmi()` skips codespans and `Hmi()` only collects `@` tokens, so the
 * reference is readable by the model but never expanded). Only the single
 * `AGENTS.md` entry `@.iflow/index/root.md` stays an `@` import. The bump is
 * what forces an existing v3 index to be fully rebuilt instead of kept. */
export const INIT_INDEX_SCHEMA_VERSION = 4 as const;

/**
 * The one canonical set of second-level headings every module card carries
 * (FRAS). Prompts and the validator MUST use these exact strings — never a
 * translated or paraphrased variant — so a model card and a static fallback
 * card have byte-identical structure.
 */
export const CARD_SECTION_TITLES = [
  "Responsibility",
  "Coupled files",
  "Contract",
  "Invariants",
] as const;

/**
 * Token budgets for the AI-first index (design §7). These are SOFT ceilings
 * that drive *per-item* degradation — never silent truncation of model text.
 *
 * The old rule "sum of ALL on-disk index text over budget → whole index
 * incomplete" was a semantic error: cards are loaded ON DEMAND through
 * `@`-pointers, so the text actually injected into model context is the root
 * index plus the single card being read. A real repo (546 files, ~340K tokens
 * of skeletons) would therefore always be flagged incomplete. There is
 * deliberately NO "sum of all cards" budget here; `cardTokensTotal` (reported
 * by the service) is informational only.
 *
 * Degradation is decided per item:
 *  - root index over `rootIndex` → deterministic grouping/truncation (see
 *    `groupEntriesByTopDir` and the renderer in `src/memory/init-index.ts`);
 *  - one card over `cardOutput` → that file falls back to its static card and
 *    ONLY that file is counted as incomplete;
 *  - one batch's output over `llmWrite` → that batch is rejected/re-cut and
 *    its files stay static, without polluting other batches;
 *  - an OPTIONAL caller-supplied cap on accumulated accepted cards → stop
 *    dispatching. There is no default cap: repository size is unbounded, so
 *    a fixed ceiling would arbitrarily leave most files without a summary.
 */
export const INDEX_TOKEN_BUDGETS = {
  /** Single-generation source read/scan budget (input side, unchanged). */
  scanRead: 20_000,
  /** Model output budget for ONE enrichment batch (design §7: 8K). */
  llmWrite: 8_000,
  /** Root index injected into model context (design §7: suggested 8K–12K). */
  rootIndex: 10_000,
  /** A single module card. Raised from 1K to 3K after observing hub-file FRAS
   * cards at 1034–2302 tokens being discarded to static skeletons (losing all
   * semantic summaries). PER-CARD ceiling, not a global budget: the batch
   * partitioner independently caps each batch at `llmWrite` (8K). Kept well
   * below 8K so a single card cannot dominate injected context. */
  cardOutput: 3_000,
  /** Legacy diagnostic value for the OPTIONAL global cap. Applied ONLY when
   * a caller passes a finite `enrichmentTokenBudget`; never used as a default
   * because no fixed ceiling can fit an arbitrarily large repository. */
  enrichmentTotal: 12_000,
  /** Fixed system-prompt/tool-schema overhead when using direct completion. */
  fixedOverhead: 0,
} as const;

export type IndexBudgetKind = keyof typeof INDEX_TOKEN_BUDGETS;

/**
 * One entry in the service's `budgetExceeded` list. Structured (no l10n text
 * in this pure module) so callers render the message; `action` says what the
 * host did about it. Cross-round comparable: no volatile fields.
 */
export interface IndexBudgetExceeded {
  kind: "rootIndex" | "cardOutput" | "llmWrite" | "enrichmentTotal";
  /** Repo-relative source path for a card, else undefined. */
  path?: string;
  /** 1-based batch number for a batch, else undefined. */
  batch?: number;
  estimate: number;
  limit: number;
  action: "grouped" | "static-fallback" | "batch-rejected" | "stopped";
}

// ---------- Index scope tri-state (design §13) ----------

/**
 * Per-source-file scope. `index` is the implicit default (the field is omitted
 * on disk so older manifests stay byte-identical); `observe` files are hashed
 * and recorded in the manifest but never get a card and never reach the LLM —
 * their changes surface only in the drift report. `exclude` files are dropped
 * before enumeration and never appear in the manifest at all.
 */
export type IndexScope = "index" | "observe";

/** Optional repo-level config `.iflow/index-scope.json` (gitignore-style globs). */
export interface IndexScopeConfig {
  observe: string[];
  exclude: string[];
}

/** Why a scope config file was rejected (host turns codes into l10n warnings). */
export type IndexScopeConfigIssue =
  | "invalid-json"
  | "invalid-shape"
  | "absolute-path"
  | "traversal";

export interface IndexScopeConfigResult {
  /** Normalized config; both arrays empty when the file was absent or invalid. */
  config: IndexScopeConfig;
  /** Non-empty exactly when the file existed but was invalid (it was ignored). */
  issues: IndexScopeConfigIssue[];
}

const EMPTY_SCOPE_CONFIG: IndexScopeConfig = { observe: [], exclude: [] };

/** Validate one glob: no absolute paths, no `..` traversal. Empty is skipped. */
function checkScopePattern(pattern: string): IndexScopeConfigIssue | null {
  if (!pattern.trim()) return null;
  const normalized = normalizeRepoPath(pattern);
  if (
    normalized.startsWith("/") ||
    normalized.startsWith("\\") ||
    /^[A-Za-z]:/.test(normalized)
  ) {
    return "absolute-path";
  }
  if (normalized.split("/").some((segment) => segment === "..")) return "traversal";
  return null;
}

function readScopeList(value: unknown): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) return null;
  return (value as string[]).map((item) => item.trim()).filter(Boolean);
}

/**
 * Parse `.iflow/index-scope.json`. Any structural problem or unsafe glob makes
 * the WHOLE file invalid: it is ignored (default all-index behaviour) and the
 * issue codes are returned so the host can log a non-throwing warning.
 */
export function parseIndexScopeConfig(raw: string | null): IndexScopeConfigResult {
  if (!raw || !raw.trim()) return { config: { observe: [], exclude: [] }, issues: [] };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { config: { observe: [], exclude: [] }, issues: ["invalid-json"] };
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { config: { observe: [], exclude: [] }, issues: ["invalid-shape"] };
  }
  const obj = value as Record<string, unknown>;
  const observe = readScopeList(obj.observe);
  const exclude = readScopeList(obj.exclude);
  if (!observe || !exclude) {
    return { config: { observe: [], exclude: [] }, issues: ["invalid-shape"] };
  }
  const issues: IndexScopeConfigIssue[] = [];
  for (const pattern of [...observe, ...exclude]) {
    const issue = checkScopePattern(pattern);
    if (issue && !issues.includes(issue)) issues.push(issue);
  }
  if (issues.length > 0) return { config: { observe: [], exclude: [] }, issues };
  return { config: { observe, exclude }, issues: [] };
}

/** A null-object config used when no scope file is present. */
export function emptyIndexScopeConfig(): IndexScopeConfig {
  return { observe: [...EMPTY_SCOPE_CONFIG.observe], exclude: [...EMPTY_SCOPE_CONFIG.exclude] };
}

// ---------- Manifest types (design §5) ----------

/** One module row in `manifest.json`: stable id, repo-relative path, content hash. */
export interface InitIndexEntry {
  id: string;
  path: string;
  hash: string;
  /** `observe` only; `index` is the implicit default and is never serialized. */
  scope?: IndexScope;
}

/** A batch whose model reply was accepted but incomplete. `reason` is the
 * batch-level status message (timeout/partial), not a global degradation. */
export interface InitIndexPartialBatch {
  /** 1-based index in the deterministic batch plan. */
  index: number;
  reason: string;
}

/** `stats` block: token count, call count, cache hit rate, degradation flag
 * plus optional enrichment diagnostics. All diagnostic fields are OPTIONAL so
 * manifests written by older versions stay parseable and byte-compatible. */
export interface InitIndexStats {
  /**
   * Estimated tokens of the ROOT index injected into model context (the
   * `rootTokens` value). Cards are loaded on demand via pointers and are NOT
   * included — a large repo therefore keeps a small, cross-round comparable
   * number. The on-disk card total is reported separately (informational).
   */
  tokens: number;
  calls: number;
  cacheHitRate: number;
  incomplete: boolean;
  /** Why enrichment stopped before covering every file (`null` = clean run). */
  stopReason?: string | null;
  /** Number of batches in the deterministic plan (0 when nothing was enriched). */
  batches?: number;
  /** Batches accepted with a complete or partial envelope. */
  completedBatches?: number;
  /** Accepted-but-partial batches, in deterministic batch order. */
  partialBatches?: InitIndexPartialBatch[];
  /** Every degradation reason observed this run, in first-seen order and deduplicated. */
  degradedReasons?: string[];
}

/** Normalized path (or old id) → stable module id. Plain JSON-serializable. */
export type AliasMap = Record<string, string>;

export interface InitIndexManifest {
  version: number;
  generatedAt: string;
  model: string | null;
  inputFingerprint: string;
  modules: InitIndexEntry[];
  aliases: AliasMap;
  stats: InitIndexStats;
}

// ---------- Deterministic helpers ----------

/** Code-unit string comparison — locale-independent, safe for sorting keys/ids. */
function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Normalize a repo-relative path: forward slashes, strip `./`, collapse and
 * trim separators. Case is preserved here; `makeModuleId` lowercases for IDs. */
export function normalizeRepoPath(value: string): string {
  return value
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/\/{2,}/g, "/")
    .replace(/\/+$/, "")
    .trim();
}

// ---------- Root index grouping (deterministic degradation) ----------

/** One group in the root index: a top-level directory and its module paths. */
export interface IndexRootGroup {
  /** First path segment, or `(root)` for files directly under the repo root. */
  dir: string;
  /** Repo-relative module paths in this group, code-point sorted. */
  paths: string[];
}

/**
 * Group entries by their top-level path segment. Pure and fully deterministic:
 * groups are sorted by directory, paths inside each group by code point, so a
 * repeated build yields byte-identical root/group files. This is the
 * degradation used when the flat root index exceeds `rootIndex` budget — the
 * root then lists only directories + counts + pointers to one group file per
 * directory, and every module card remains reachable via its group file.
 */
export function groupEntriesByTopDir(entries: readonly InitIndexEntry[]): IndexRootGroup[] {
  const groups = new Map<string, string[]>();
  for (const entry of entries) {
    const rel = normalizeRepoPath(entry.path);
    if (!rel) continue;
    const slash = rel.indexOf("/");
    const dir = slash === -1 ? "(root)" : rel.slice(0, slash);
    const paths = groups.get(dir) ?? [];
    paths.push(rel);
    groups.set(dir, paths);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => cmp(a, b))
    .map(([dir, paths]) => ({ dir, paths: [...new Set(paths)].sort(cmp) }));
}

// ---------- Centrality ranking (Aider-style repo map, pure) ----------

/** One directed dependency edge. `target` must already be a repo-relative
 * source path (the host resolves raw import specifiers before calling). */
export interface CentralityEdge {
  source: string;
  target: string;
}

/**
 * In-degree per target: how many DISTINCT source files depend on it. Higher
 * in-degree means a more "central" (hub) module. Self-edges are excluded
 * (self-reference exclusion), paths are normalized, and duplicate edges from
 * one source to one target collapse. Pure and deterministic.
 */
export function computeInDegreeMap(edges: readonly CentralityEdge[]): Map<string, number> {
  const sourcesByTarget = new Map<string, Set<string>>();
  for (const edge of edges) {
    const source = normalizeRepoPath(edge.source);
    const target = normalizeRepoPath(edge.target);
    if (!source || !target || source === target) continue;
    const sources = sourcesByTarget.get(target) ?? new Set<string>();
    sources.add(source);
    sourcesByTarget.set(target, sources);
  }
  const out = new Map<string, number>();
  for (const [target, sources] of sourcesByTarget) out.set(target, sources.size);
  return out;
}

/**
 * Deterministic centrality order: higher in-degree first, ties by repo path
 * in code-point order (never `localeCompare`). Paths absent from `edges` have
 * in-degree 0. Input order and duplicate paths cannot change the result.
 */
export function rankPathsByCentrality(
  paths: readonly string[],
  edges: readonly CentralityEdge[],
): string[] {
  const degree = computeInDegreeMap(edges);
  const normalized = [...new Set(paths.map(normalizeRepoPath).filter(Boolean))];
  return normalized.sort((a, b) => (degree.get(b) ?? 0) - (degree.get(a) ?? 0) || cmp(a, b));
}

/** First `n` entries of `rankPathsByCentrality` (n clamped to [0, length]). */
export function topCentralityPaths(
  paths: readonly string[],
  edges: readonly CentralityEdge[],
  n: number,
): string[] {
  if (n <= 0 || !Number.isFinite(n)) return [];
  return rankPathsByCentrality(paths, edges).slice(0, Math.floor(n));
}

/**
 * True when at least one ranked path actually has a non-zero in-degree. When
 * false (no `deps`, or none resolve to a known source) callers fall back to
 * the original path-code-point ordering — behaviour is unchanged.
 */
export function hasCentrality(
  paths: readonly string[],
  edges: readonly CentralityEdge[],
): boolean {
  const known = new Set(paths.map(normalizeRepoPath));
  for (const target of computeInDegreeMap(edges).keys()) if (known.has(target)) return true;
  return false;
}

// ---------- FRAS card contract (pure) ----------

/** Exact `## Title` headings found in a card body (H1 and other levels ignored). */
export function cardSectionTitles(content: string): Set<string> {
  const found = new Set<string>();
  for (const line of content.split(/\r?\n/)) {
    const match = /^##[ \t]+([^\r\n]+?)[ \t]*$/.exec(line);
    if (match?.[1]) found.add(match[1]);
  }
  return found;
}

/** FRAS titles missing from `content`. A non-empty result means the card is
 * invalid and must fall back to its static skeleton (single-card tolerance). */
export function missingCardSections(content: string): string[] {
  const found = cardSectionTitles(content);
  return CARD_SECTION_TITLES.filter((title) => !found.has(title));
}

/** Extract path-looking references from one line (backticked or bare). */
function cardPathRefs(line: string): string[] {
  const refs: string[] = [];
  const re = /`([^`\r\n]+)`|([./]*[A-Za-z0-9_][A-Za-z0-9_./\\-]*\.[A-Za-z0-9]+)/g;
  for (const match of line.matchAll(re)) {
    const raw = (match[1] ?? match[2] ?? "").trim().replace(/^@/, "");
    if (!raw || /[\s<>|]/.test(raw) || !/\.[A-Za-z0-9]+$/.test(raw)) continue;
    refs.push(raw);
  }
  return refs;
}

export interface CardSanitizeResult {
  content: string;
  /** Dropped path references / bullet lines, for the host's warning log. */
  dropped: string[];
}

/**
 * Anti-hallucination guard for the two path-bearing FRAS sections
 * (`Coupled files`, `Invariants`). Every repo-relative path reference must
 * resolve via `isKnownPath`; a bad reference is removed from its bullet only
 * (never the whole card). A bullet left with no valid path, or with no path at
 * all in these sections, is dropped entirely — in particular every
 * `Invariants` bullet must cite at least one real path. Other sections and
 * non-bullet lines are copied verbatim. Pure and deterministic.
 */
export function sanitizeCardPathRefs(
  content: string,
  isKnownPath: (repoPath: string) => boolean,
): CardSanitizeResult {
  const dropped: string[] = [];
  const out: string[] = [];
  let section: string | null = null;
  const pathBearing = new Set<string>(["Coupled files", "Invariants"]);
  for (const line of content.split(/\r?\n/)) {
    const heading = /^##[ \t]+([^\r\n]+?)[ \t]*$/.exec(line);
    if (heading) {
      section = heading[1] ?? null;
      out.push(line);
      continue;
    }
    const bullet = section && pathBearing.has(section) ? /^(\s*[-*+]\s+)(.*)$/.exec(line) : null;
    if (!bullet) {
      out.push(line);
      continue;
    }
    const refs = cardPathRefs(line);
    if (refs.length === 0) {
      dropped.push(line.trim());
      continue;
    }
    let kept = line;
    const valid: string[] = [];
    for (const ref of refs) {
      if (isKnownPath(ref)) valid.push(ref);
      else {
        dropped.push(ref);
        kept = kept.split(ref).join("");
      }
    }
    kept = kept
      .replace(/,\s*,/g, ",")
      .replace(/,\s*$/, "")
      .replace(/\(\s*\)/g, "")
      .replace(/[ \t]{2,}/g, " ")
      .trimEnd();
    const body = /^(\s*[-*+]\s+)(.*)$/.exec(kept)?.[2] ?? "";
    if (valid.length === 0 || !body) {
      dropped.push(line.trim());
      continue;
    }
    out.push(kept);
  }
  return { content: out.join("\n"), dropped };
}

// ---------- Stable IDs & aliases ----------

/** Path-based module ID: normalized + lowercase repo-relative path (design §5).
 * "Ambiguous suffixes" (`./`, trailing/duplicate separators) are removed by
 * `normalizeRepoPath`; file extensions are KEPT to avoid `foo.ts`/`foo.js`
 * collisions. Line numbers never participate. */
export function makeModuleId(value: string): string {
  return normalizeRepoPath(value).toLowerCase();
}

/** Symbol ID: `moduleId#name:kind`, lowercased (design §5). */
export function makeSymbolId(moduleId: string, name: string, kind: string): string {
  return `${moduleId}#${name}:${kind}`.toLowerCase();
}

/** Build an alias map from the current entries: each path → its stable id. */
export function createAliasMap(entries: readonly InitIndexEntry[]): AliasMap {
  const map: AliasMap = {};
  for (const entry of entries) {
    map[normalizeRepoPath(entry.path)] = entry.id;
  }
  return map;
}

/** Register a path → id alias without mutating the input (pure). */
export function registerAlias(aliases: AliasMap, path: string, id: string): AliasMap {
  const key = normalizeRepoPath(path);
  if (aliases[key] === id) return aliases;
  return { ...aliases, [key]: id };
}

/** Record a rename: the new path inherits the id the old path resolved to, so
 * the module keeps its identity and existing references stay valid. */
export function registerRename(aliases: AliasMap, oldPath: string, newPath: string): AliasMap {
  const stableId = resolveAlias(aliases, oldPath) ?? makeModuleId(oldPath);
  return registerAlias(aliases, newPath, stableId);
}

/** Resolve a path (or legacy id) to its stable module id, if registered. */
export function resolveAlias(aliases: AliasMap, pathOrId: string): string | undefined {
  return aliases[normalizeRepoPath(pathOrId)];
}

/** Deterministic serialization: alias keys emitted in sorted order. */
export function serializeAliases(aliases: AliasMap): string {
  const sorted: AliasMap = {};
  for (const key of Object.keys(aliases).sort(cmp)) sorted[key] = aliases[key]!;
  return JSON.stringify(sorted);
}

/** Parse a serialized alias map; unknown/malformed input degrades to `{}`. */
export function parseAliases(raw: string | null): AliasMap {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    return readAliasObject(value);
  } catch {
    return {};
  }
}

function readAliasObject(value: unknown): AliasMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: AliasMap = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (typeof val === "string" && val) out[normalizeRepoPath(key)] = val;
  }
  return out;
}

// ---------- Content hashing (pure JS, injectable) ----------

/** FNV-1a 32-bit over UTF-16 code units; deterministic in host and webview. */
export function fnv1a32(content: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < content.length; i++) {
    hash ^= content.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export type ContentHasher = (content: string) => string;

/** Default `ContentHasher`: FNV-1a as 8-char lowercase hex. */
export function defaultContentHasher(content: string): string {
  return fnv1a32(content).toString(16).padStart(8, "0");
}

/** Hash entry content to decide whether a row must be rewritten.
 * An alternative `hasher` can be injected (e.g. a stronger function on the
 * host side); the default keeps this module dependency-free. */
export function hashContent(content: string, hasher: ContentHasher = defaultContentHasher): string {
  return hasher(content);
}

/** Fingerprint the whole input set by hashing its sorted parts (design §5). */
export function computeInputFingerprint(
  parts: readonly string[],
  hasher: ContentHasher = defaultContentHasher,
): string {
  return hasher([...parts].sort(cmp).join("\n"));
}

// ---------- Incremental diff ----------

export interface InitIndexDiff {
  /** ids present only in `current`. */
  added: string[];
  /** ids in both but with a different hash or path (includes renames). */
  changed: string[];
  /** ids present only in `previous`. */
  removed: string[];
  /** ids identical in both by hash and path. */
  unchanged: string[];
}

/** Diff old manifest entries against a fresh scan. Keyed by stable id;
 * symmetric, deterministic (sorted lists) and pure. A second diff against
 * the same `current` snapshot yields everything in `unchanged`. */
export function diffIndexEntries(
  previous: readonly InitIndexEntry[],
  current: readonly InitIndexEntry[],
): InitIndexDiff {
  const before = new Map<string, InitIndexEntry>(previous.map((entry) => [entry.id, entry]));
  const after = new Map<string, InitIndexEntry>(current.map((entry) => [entry.id, entry]));
  const added: string[] = [];
  const changed: string[] = [];
  const removed: string[] = [];
  const unchanged: string[] = [];
  for (const [id, entry] of after) {
    const old = before.get(id);
    if (!old) added.push(id);
    else if (
      old.hash !== entry.hash ||
      old.path !== entry.path ||
      old.scope !== entry.scope
    ) changed.push(id);
    else unchanged.push(id);
  }
  for (const id of before.keys()) if (!after.has(id)) removed.push(id);
  added.sort(cmp);
  changed.sort(cmp);
  removed.sort(cmp);
  unchanged.sort(cmp);
  return { added, changed, removed, unchanged };
}

export function hasIndexChanges(diff: InitIndexDiff): boolean {
  return diff.added.length > 0 || diff.changed.length > 0 || diff.removed.length > 0;
}

// ---------- Drift diagnostics (design §13) ----------

/** Four deterministic drift classes computed at the START of a run from the
 * previous manifest and the current filesystem. All arrays hold repo-relative
 * source paths, sorted by code point (not card paths). */
export interface IndexDrift {
  /** Manifest entry (or card) exists but the source file is gone. */
  missing: string[];
  /** Card on disk has no corresponding manifest entry. */
  orphan: string[];
  /** Source hash no longer matches the manifest hash. */
  stale: string[];
  /** Source file has no manifest entry yet. */
  unbaselined: string[];
}

export function emptyIndexDrift(): IndexDrift {
  return { missing: [], orphan: [], stale: [], unbaselined: [] };
}

export function hasIndexDrift(drift: IndexDrift): boolean {
  return (
    drift.missing.length > 0 ||
    drift.orphan.length > 0 ||
    drift.stale.length > 0 ||
    drift.unbaselined.length > 0
  );
}

/**
 * Pure, deterministic drift computation. `entries` are the previous manifest's
 * modules; `sourceHashByPath` holds current hashes for every enumerated source
 * (index + observe); `cardIds` are the ids parsed from on-disk `modules/*.md`
 * card paths. Paths are normalized and de-duplicated on both sides.
 */
export function computeIndexDrift(args: {
  entries: readonly InitIndexEntry[];
  aliases: AliasMap;
  sourcePaths: readonly string[];
  sourceHashByPath: ReadonlyMap<string, string>;
  cardIds: readonly string[];
}): IndexDrift {
  const { entries, aliases, sourcePaths, sourceHashByPath, cardIds } = args;
  const entryByPath = new Map<string, InitIndexEntry>();
  const entryIds = new Set<string>();
  for (const entry of entries) {
    const normalized = normalizeRepoPath(entry.path);
    if (!normalized) continue;
    entryByPath.set(normalized, entry);
    entryIds.add(normalizeRepoPath(entry.id));
  }
  // Alias map is path → id; invert it so an orphan card id can be reported as a
  // friendly source path when the alias still remembers it.
  const pathById = new Map<string, string>();
  for (const [path, id] of Object.entries(aliases)) {
    const normalized = normalizeRepoPath(path);
    if (normalized && !pathById.has(id)) pathById.set(id, normalized);
  }

  const sources = new Set(sourcePaths.map(normalizeRepoPath).filter(Boolean));
  const entryPaths = new Set(entryByPath.keys());

  const missing: string[] = [];
  for (const path of entryPaths) if (!sources.has(path)) missing.push(path);

  const unbaselined: string[] = [];
  for (const path of sources) if (!entryPaths.has(path)) unbaselined.push(path);

  const stale: string[] = [];
  for (const [path, hash] of sourceHashByPath) {
    const normalized = normalizeRepoPath(path);
    const entry = entryByPath.get(normalized);
    if (entry && hash !== entry.hash) stale.push(normalized);
  }

  const orphan: string[] = [];
  for (const rawId of cardIds) {
    const id = normalizeRepoPath(rawId);
    if (!id || entryIds.has(id)) continue;
    orphan.push(pathById.get(id) ?? id);
  }

  return {
    missing: [...new Set(missing)].sort(cmp),
    orphan: [...new Set(orphan)].sort(cmp),
    stale: [...new Set(stale)].sort(cmp),
    unbaselined: [...new Set(unbaselined)].sort(cmp),
  };
}

// ---------- Deterministic ordering & dedup ----------

function compareEntries(a: InitIndexEntry, b: InitIndexEntry): number {
  return cmp(a.id, b.id) || cmp(a.path, b.path) || cmp(a.hash, b.hash);
}

/** Sort by (id, path, hash) and keep the first row per id. Independent of
 * input order, so repeated builds produce byte-identical output (zero diff). */
export function sortAndDedupEntries(entries: readonly InitIndexEntry[]): InitIndexEntry[] {
  const sorted = [...entries].sort(compareEntries);
  const seen = new Set<string>();
  const out: InitIndexEntry[] = [];
  for (const entry of sorted) {
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    out.push(entry);
  }
  return out;
}

// ---------- Relative index paths (CLI-compatible) ----------
//
// `relativeIndexPointer` / `resolveIndexPointer` compute and resolve a path
// relative to the DIRECTORY of the containing file, mirroring the vendored
// CLI's `path.resolve(path.dirname(currentFile), rawPointer)`. They back both
// the backtick plain-text references used inside the index tree (v4 contract,
// see `renderIndexReference`) and the one remaining `@` import injected into
// AGENTS.md (`@.iflow/index/root.md`, resolved from the workspace root).

/** Split a workspace-relative posix path into normalized segments, resolving
 * `.` and `..` lexically. Pure JS with no filesystem access so this module
 * keeps its zero-Node-built-in-import contract. */
function posixSegments(value: string): string[] {
  const out: string[] = [];
  for (const seg of normalizeRepoPath(value).split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") {
      if (out.length > 0 && out[out.length - 1] !== "..") out.pop();
      else out.push("..");
      continue;
    }
    out.push(seg);
  }
  return out;
}

/** Directory portion of a workspace-relative posix path (no trailing slash). */
function posixDirname(relPath: string): string {
  const normalized = normalizeRepoPath(relPath);
  const slash = normalized.lastIndexOf("/");
  return slash === -1 ? "" : normalized.slice(0, slash);
}

/**
 * The directory-relative path from `fromRelPath` to `toRelPath`, mirroring the
 * vendored CLI's `path.resolve(path.dirname(currentFile), rawPointer)` — i.e.
 * relative to the DIRECTORY of the containing file, never the workspace root.
 * This is the pure-JS equivalent of
 * `path.posix.relative(path.posix.dirname(fromRelPath), toRelPath)`. Callers
 * wrap the result in backticks for an index reference (`renderIndexReference`)
 * or prefix it with `@` for the single AGENTS.md entry. Both arguments are
 * normalized workspace-relative posix paths.
 */
export function relativeIndexPointer(fromRelPath: string, toRelPath: string): string {
  const from = posixSegments(posixDirname(fromRelPath));
  const to = posixSegments(toRelPath);
  let common = 0;
  while (common < from.length && common < to.length && from[common] === to[common]) common++;
  return [...from.slice(common).map(() => ".."), ...to.slice(common)].join("/");
}

/** Resolve a pointer declared in `fromRelPath` to a normalized
 * workspace-relative path, mirroring the CLI's
 * `path.resolve(path.dirname(currentFile), rawPointer)`. This is the inverse
 * of `relativeIndexPointer`; the reachability check uses it so an old-style
 * `@.iflow/index/...` pointer written inside `root.md` is reported missing
 * instead of passing a workspace-root lookup. */
export function resolveIndexPointer(fromRelPath: string, pointer: string): string {
  return posixSegments(`${posixDirname(fromRelPath)}/${normalizeRepoPath(pointer)}`).join("/");
}

// ---------- Managed-block pointer reachability ----------

/** Extract `@`-prefixed pointers (one per line) from a managed-block body.
 * Mirrors `knowledge.ts`'s `readManagedKnowledgeImports` convention; pass the
 * block body (or any text) and normalize away `./` and duplicate separators. */
export function extractPointers(content: string): string[] {
  const found = new Set<string>();
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("@")) continue;
    const pointer = normalizeRepoPath(trimmed.slice(1).trim());
    if (pointer) found.add(pointer);
  }
  return [...found].sort(cmp);
}

export interface PointerCheck {
  ok: boolean;
  reachable: string[];
  missing: string[];
}

/**
 * Every pointer in the managed block must exist in the given file set.
 * Paths are normalized on both sides; duplicates collapse; output is sorted.
 * Comparison is case-insensitive: module ids are lowercased by `makeModuleId`
 * but a model may emit a pointer with the original CamelCase source path, and
 * the Windows filesystem itself is case-insensitive. Only the comparison key
 * is folded — output keeps the pointer's original spelling.
 *
 * `fromRelPath` is the workspace-relative path of the file that CONTAINS these
 * pointers (e.g. `.iflow/index/root.md` or `.iflow/index/groups/src.md`).
 * Pointers are resolved relative to that file's directory, exactly like the
 * CLI's `path.resolve(path.dirname(currentFile), rawPointer)`. Pass `""` (the
 * default) only when pointers are already relative to the workspace root —
 * e.g. the `@.iflow/index/root.md` injected into AGENTS.md. Callers MUST pass
 * the real containing file for index cards, otherwise a stale
 * `@.iflow/index/...` pointer would pass a workspace-root lookup (false green).
 */
export function checkPointerReachability(
  pointers: readonly string[],
  files: readonly string[],
  fromRelPath = "",
): PointerCheck {
  const available = new Set(files.map((file) => normalizeRepoPath(file).toLowerCase()));
  const reachable: string[] = [];
  const missing: string[] = [];
  for (const raw of pointers) {
    const pointer = normalizeRepoPath(raw);
    const resolved = resolveIndexPointer(fromRelPath, pointer);
    if (available.has(resolved.toLowerCase())) reachable.push(pointer);
    else missing.push(pointer);
  }
  return {
    ok: missing.length === 0,
    reachable: [...new Set(reachable)].sort(cmp),
    missing: [...new Set(missing)].sort(cmp),
  };
}

/** Convenience: extract pointers from a managed block, then validate them
 * relative to `fromRelPath`'s directory (see `checkPointerReachability`). */
export function checkManagedPointers(
  content: string,
  files: readonly string[],
  fromRelPath = "",
): PointerCheck {
  return checkPointerReachability(extractPointers(content), files, fromRelPath);
}

// ---------- Backtick plain-text index references (v4 contract) ----------
//
// The vendored CLI's `sfr()` recursively inlines every `@<path>` token it finds
// in a file (maxDepth 5, resolved against `path.dirname(currentFile)`). If the
// index tree used `@` imports for its internal cross-references, starting from
// the single `@.iflow/index/root.md` entry injected into AGENTS.md would pull
// `root.md` → `groups/*.md` → every `modules/*.md` card into the prompt — an
// entire repository's worth of cards (≈1M chars here) that blows the context
// window. So the v4 contract is: intra-index cross-references are plain-text
// paths wrapped in backticks (e.g. `modules/x.md`, `../modules/x.md`,
// `../../symbols.md`). The CLI's `Hmi()` only collects `@` tokens and its
// `Wmi()` skips codespan ranges, so a backticked path is readable by the model
// (which can open it on demand) but is NEVER expanded. The one `@` import that
// remains is the `@.iflow/index/root.md` entry injected into AGENTS.md, which
// lives at the workspace root so it resolves correctly.

/**
 * The reference text to embed in the file at `fromRelPath` so a reader can find
 * `toRelPath`: the directory-relative path wrapped in backticks, with NO `@`
 * prefix. This is the v4 replacement for the old `@`-pointer rendering.
 */
export function renderIndexReference(fromRelPath: string, toRelPath: string): string {
  return `\`${relativeIndexPointer(fromRelPath, toRelPath)}\``;
}

/**
 * True when a codespan's path targets the index tree rather than an ordinary
 * repo source file. Index references are always relative to the containing
 * file's directory, so they start with `..`, `./`, `.iflow/`, `modules/` or
 * `groups/`, or are one of the bare detail/root filenames. A repo source path
 * such as `prompts/asset-gen.md` (backticked inside a card's `Coupled files`)
 * starts with an ordinary top-level segment and is therefore NOT an index
 * reference — this keeps reachability checks from misreading card prose.
 */
function looksLikeIndexReference(raw: string): boolean {
  const norm = normalizeRepoPath(raw);
  if (!norm) return false;
  if (norm.startsWith("..")) return true;
  if (norm.startsWith(".iflow/")) return true;
  if (norm.startsWith("modules/") || norm.startsWith("groups/")) return true;
  return norm === "symbols.md" || norm === "deps.md" || norm === "root.md";
}

/**
 * Extract backtick-wrapped index references from a file body. Only single-line
 * codespans that look like index paths are collected; duplicates collapse and
 * output is sorted. This is the read side of `renderIndexReference`.
 */
export function extractIndexReferences(content: string): string[] {
  const found = new Set<string>();
  const re = /`([^`\r\n]+)`/g;
  for (const match of content.matchAll(re)) {
    const raw = (match[1] ?? "").trim();
    if (!raw || /[\s<>|]/.test(raw)) continue;
    if (!looksLikeIndexReference(raw)) continue;
    const norm = normalizeRepoPath(raw);
    if (norm) found.add(norm);
  }
  return [...found].sort(cmp);
}

/**
 * Validate every backtick index reference in `content` relative to
 * `fromRelPath`'s directory (see `checkPointerReachability`). Used by the root
 * adoption guard and the reachability warnings in place of `@`-pointer checks.
 */
export function checkIndexReferences(
  content: string,
  files: readonly string[],
  fromRelPath = "",
): PointerCheck {
  return checkPointerReachability(extractIndexReferences(content), files, fromRelPath);
}

// ---------- Token estimation & budget ----------

/** CJK-aware heuristic — the fallback of `estimateTokens` in
 * `shared/session-state.ts`: `ceil(cjk * 1.5 + other * 0.25)`.
 * Pure JS (no `gpt-tokenizer`), so it also runs in the webview. */
export function heuristicIndexTokens(text: string): number {
  if (!text) return 0;
  const cjk = (text.match(/[　-鿿぀-ヿ＀-￯]/g) ?? []).length;
  const other = text.length - cjk;
  return Math.ceil(cjk * 1.5 + other * 0.25);
}

export type Tokenizer = (text: string) => number;

/** Estimate tokens with an optional real tokenizer, falling back to the
 * CJK-aware heuristic if it is absent or throws. */
export function estimateIndexTokens(text: string, tokenizer: Tokenizer = heuristicIndexTokens): number {
  if (!text) return 0;
  try {
    return tokenizer(text);
  } catch {
    return heuristicIndexTokens(text);
  }
}

export function estimateEntryTokens(entry: InitIndexEntry, tokenizer?: Tokenizer): number {
  return estimateIndexTokens(JSON.stringify(entry), tokenizer);
}

export function estimateManifestTokens(manifest: InitIndexManifest, tokenizer?: Tokenizer): number {
  return estimateIndexTokens(JSON.stringify(manifest), tokenizer);
}

export interface BudgetCheck {
  kind: IndexBudgetKind;
  limit: number;
  estimate: number;
  /** `estimate <= limit` — equality is within budget (boundary inclusive). */
  withinBudget: boolean;
}

/** Compare an estimate (or raw text) with a named budget ceiling. */
export function checkTokenBudget(
  kind: IndexBudgetKind,
  estimateOrText: number | string,
  tokenizer?: Tokenizer,
): BudgetCheck {
  const estimate =
    typeof estimateOrText === "number"
      ? estimateOrText
      : estimateIndexTokens(estimateOrText, tokenizer);
  const limit = INDEX_TOKEN_BUDGETS[kind];
  return { kind, limit, estimate, withinBudget: estimate <= limit };
}

/** Estimate a serialized root index and check it against the root cap. */
export function evaluateRootIndexBudget(
  manifest: InitIndexManifest,
  tokenizer?: Tokenizer,
): BudgetCheck {
  return checkTokenBudget("rootIndex", estimateManifestTokens(manifest, tokenizer));
}

/** Check a single card's text against the per-card ceiling. */
export function evaluateCardOutputBudget(text: string, tokenizer?: Tokenizer): BudgetCheck {
  return checkTokenBudget("cardOutput", text, tokenizer);
}

// ---------- Manifest parse / validate / migrate / serialize ----------

export type ManifestParseFailure = "empty" | "invalid-json" | "invalid-shape" | "unknown-version";

export type ManifestParseResult =
  | { ok: true; manifest: InitIndexManifest }
  | { ok: false; reason: ManifestParseFailure; version?: number };

/** Parse a serialized manifest and migrate it to the current schema.
 * Unknown *newer* versions fail explicitly (`unknown-version`) so callers can
 * degrade to a static rebuild instead of silently misreading data. Older
 * supported versions are migrated: missing fields are filled and stable IDs
 * are recomputed from paths (design §8). */
export function parseManifest(raw: string | null): ManifestParseResult {
  if (!raw) return { ok: false, reason: "empty" };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "invalid-json" };
  }
  return migrateManifest(value);
}

export function migrateManifest(value: unknown): ManifestParseResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, reason: "invalid-shape" };
  }
  const obj = value as Record<string, unknown>;
  const version = typeof obj.version === "number" ? obj.version : Number.NaN;
  if (!Number.isInteger(version) || version < 0 || version > INIT_INDEX_SCHEMA_VERSION) {
    return Number.isInteger(version) && version > INIT_INDEX_SCHEMA_VERSION
      ? { ok: false, reason: "unknown-version", version }
      : { ok: false, reason: "invalid-shape" };
  }
  const migrating = version < INIT_INDEX_SCHEMA_VERSION;
  const modulesRaw = Array.isArray(obj.modules) ? obj.modules : [];
  const modules: InitIndexEntry[] = [];
  for (const item of modulesRaw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (typeof row.path !== "string") continue;
    const entryPath = normalizeRepoPath(row.path);
    if (!entryPath) continue;
    const id = !migrating && typeof row.id === "string" && row.id ? row.id : makeModuleId(entryPath);
    const hash = typeof row.hash === "string" ? row.hash : "";
    modules.push(
      row.scope === "observe" ? { id, path: entryPath, hash, scope: "observe" } : { id, path: entryPath, hash },
    );
  }
  return {
    ok: true,
    manifest: {
      version: INIT_INDEX_SCHEMA_VERSION,
      generatedAt: typeof obj.generatedAt === "string" ? obj.generatedAt : "",
      model: typeof obj.model === "string" ? obj.model : null,
      inputFingerprint: typeof obj.inputFingerprint === "string" ? obj.inputFingerprint : "",
      modules: sortAndDedupEntries(modules),
      aliases: readAliasObject(obj.aliases),
      stats: readStats(obj.stats),
    },
  };
}

function readOptionalNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function readOptionalStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: string[] = [];
  for (const item of value) if (typeof item === "string") out.push(item);
  return out;
}

function readPartialBatches(value: unknown): InitIndexPartialBatch[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out: InitIndexPartialBatch[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    const index = readOptionalNumber(row.index);
    if (index === undefined || typeof row.reason !== "string") continue;
    out.push({ index, reason: row.reason });
  }
  return out;
}

function readStats(value: unknown): InitIndexStats {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { tokens: 0, calls: 0, cacheHitRate: 0, incomplete: false };
  }
  const obj = value as Record<string, unknown>;
  const stats: InitIndexStats = {
    tokens: typeof obj.tokens === "number" ? obj.tokens : 0,
    calls: typeof obj.calls === "number" ? obj.calls : 0,
    cacheHitRate: typeof obj.cacheHitRate === "number" ? obj.cacheHitRate : 0,
    incomplete: obj.incomplete === true,
  };
  // Optional diagnostics: only materialise when the stored value is valid, so
  // an old manifest round-trips byte-for-byte through `serializeManifest`.
  if (typeof obj.stopReason === "string" || obj.stopReason === null) {
    stats.stopReason = obj.stopReason;
  }
  const batches = readOptionalNumber(obj.batches);
  if (batches !== undefined) stats.batches = batches;
  const completedBatches = readOptionalNumber(obj.completedBatches);
  if (completedBatches !== undefined) stats.completedBatches = completedBatches;
  const partialBatches = readPartialBatches(obj.partialBatches);
  if (partialBatches !== undefined) stats.partialBatches = partialBatches;
  const degradedReasons = readOptionalStringArray(obj.degradedReasons);
  if (degradedReasons !== undefined) stats.degradedReasons = degradedReasons;
  return stats;
}

/** Serialize a manifest deterministically: sorted modules and alias keys,
 * stable field order, two-space indent. Round-trips through `parseManifest`. */
export function serializeManifest(manifest: InitIndexManifest): string {
  const sortedAliases: AliasMap = {};
  for (const key of Object.keys(manifest.aliases).sort(cmp)) {
    sortedAliases[key] = manifest.aliases[key]!;
  }
  // `index` is the implicit default and is intentionally NOT serialized: an
  // old manifest (no scope field) and a current index-only manifest produce
  // identical bytes, preserving zero-diff across the schema addition.
  const modules = sortAndDedupEntries(manifest.modules).map((entry) =>
    entry.scope === "observe"
      ? { id: entry.id, path: entry.path, hash: entry.hash, scope: "observe" as const }
      : { id: entry.id, path: entry.path, hash: entry.hash },
  );
  const normalized: InitIndexManifest = {
    version: manifest.version,
    generatedAt: manifest.generatedAt,
    model: manifest.model,
    inputFingerprint: manifest.inputFingerprint,
    modules,
    aliases: sortedAliases,
    stats: manifest.stats,
  };
  return JSON.stringify(normalized, null, 2);
}
