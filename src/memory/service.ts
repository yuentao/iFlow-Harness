import { readdir } from "node:fs/promises";
import path from "node:path";
import * as vscode from "vscode";
import type {
  Block,
  HostToWebview,
  InjectedContextItem,
  KnowledgeDocUi,
  KnowledgeStateUi,
  MemoryCandidateUi,
  MemoryExistingFact,
  MemoryFileUi,
  MemoryScope,
  MemoryStateUi,
} from "../../shared/messages.js";
import { estimateTokens } from "../../shared/session-state.js";
import {
  advanceFence,
  appendArchivedSection,
  createFenceState,
} from "../../shared/memory-format.js";
import { createBackup, readBackup } from "./backup.js";
import { discoverMemoryFiles, type DiscoveredMemoryFile } from "./discovery.js";
import { buildExtractionConversation, normalizeFact, parseCandidates } from "./extract.js";
import {
  appendFact,
  deleteFacts,
  GLOBAL_MEMORIES_FILE_NAME,
  isWithin,
  MEMORY_MARKER,
  memoryHome,
  parseFacts,
  readIfExists,
  resolveContextFileNames,
  sha256,
  statIfExists,
  writeAtomic,
} from "./files.js";
import {
  KNOWLEDGE_DIR,
  KNOWLEDGE_INDEX,
  buildChangedKeyExcerpts,
  buildIncrementalKnowledgePrompt,
  buildKnowledgePrompt,
  buildKnowledgeSources,
  buildWorkspaceDigest,
  buildWorkspaceTreeSummary,
  diffKnowledgeSources,
  hasKnowledgeChanges,
  parseKnowledgeManifest,
  readManagedKnowledgeImports,
  sanitizeGeneratedMarkdown,
  setManagedKnowledgeBlock,
  type KnowledgeManifest,
  type WorkspaceScan,
} from "./knowledge.js";

export interface MemoryServiceOptions {
  log: { info(message: string): void; warn(message: string): void };
  /** Test hook: override the hardcoded `~/.iflow` memory home. */
  home?: string;
  getCwd: () => string | null;
  getWorkspaceRoots: () => string[];
  /** CLI settings.json `contextFileName` (string or array). */
  getContextFileName: () => string | string[] | null;
  /** `iflow.autoMemoryCapture` at call time (VSCode configuration is truth). */
  isAutoCaptureEnabled: () => boolean;
  /** Current session id, used to drop stale extraction results. */
  getSessionId: () => string | null;
  /** Workspace scan for knowledge generation (panel uses findFiles). */
  scanWorkspace: () => Promise<WorkspaceScan>;
  /** Read one workspace file for the digest (absolute path). */
  readWorkspaceFile: (file: string) => Promise<string | null>;
  /** One direct completion for the knowledge index (longer ceiling). */
  runKnowledgePrompt: (prompt: string) => Promise<string | null>;
  /** Model name recorded in the manifest. */
  getModelName: () => string | null;
  post: (message: HostToWebview) => void;
  /** Prefer SessionStore.sendToast (assigns toastId so action clicks can
   * dismiss immediately); the direct `post` toast is the fallback. */
  sendToast?: (
    level: "info" | "warning" | "error",
    message: string,
    opts?: {
      durationMs?: number;
      sticky?: boolean;
      action?: { actionId: string; label: string };
      displayOnly?: boolean;
      persistent?: boolean;
      /** Decision-card notices list what would be written (see `toast` wire). */
      preview?: { text: string; scope: MemoryScope }[];
    },
  ) => unknown;
  /** Remove a previously posted toast (host-assigned id). */
  dismissToast?: (toastId: number) => void;
  openFile: (file: string) => void;
}

export interface MemoryWriteResult {
  ok: boolean;
  path: string;
  conflict?: boolean;
  error?: string;
}

/**
 * Thrown by the fact-level editing APIs when the caller's `expectedHash` no
 * longer matches the file. Same meaning as the `conflict: true` reply that
 * `saveFile` posts to the WebView — the file was changed by someone else
 * (the CLI's save_memory tool, another editor) and the edit must not land on
 * top of it. Callers can catch this and re-read before retrying.
 */
export class MemoryConflictError extends Error {
  readonly conflict = true;
  constructor(message = "文件已被其他程序改动，请重新打开后再保存") {
    super(message);
    this.name = "MemoryConflictError";
  }
}

export interface RewriteFactsResult {
  /** Rewrite entries that matched at least one fact. */
  applied: number;
  /** Rewrite entries that matched nothing (or asked for an empty result). */
  skipped: number;
}

export interface ArchiveFactsResult {
  /** Number of fact entries moved into the Archived Memories section. */
  archived: number;
}

/** Intent for the single managed-knowledge-block write path. `ensure` adds the
 * import to the CLI's primary project memory file after proving no loaded
 * memory file already has it; `remove` strips it from every loaded file. */
type KnowledgeBlockOperation =
  | { kind: "ensure"; docPath: string }
  | { kind: "remove"; docPath: string };

interface KnowledgeBlockWriteResult {
  /** Memory files actually rewritten (projectMemoryFiles already dedupes). */
  changedPaths: string[];
}

/** Archived heading lives in shared/memory-format.ts (ARCHIVED_MARKER); the
 * parseFacts boundary rule below is why archived rows stop being live facts. */

/**
 * Character range of the managed section body: right after the
 * `## iFlow Added Memories` marker up to (excluding) the next `## ` heading.
 * Null when the file has no marker.
 */
function managedSectionBounds(content: string): { bodyStart: number; bodyEnd: number } | null {
  const markerIndex = content.indexOf(MEMORY_MARKER);
  if (markerIndex === -1) return null;
  const bodyStart = markerIndex + MEMORY_MARKER.length;
  let bodyEnd = content.indexOf("\n## ", bodyStart);
  if (bodyEnd === -1) bodyEnd = content.length;
  return { bodyStart, bodyEnd };
}

interface BulletLine {
  index: number;
  prefix: string;
  text: string;
}

/**
 * Bullet entries inside the managed body, skipping fenced code blocks: a
 * `- item` line inside ``` fences is illustrative, not a fact, and must never
 * be rewritten or archived.
 */
function scanBullets(lines: readonly string[]): BulletLine[] {
  const out: BulletLine[] = [];
  const fence = createFenceState();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (advanceFence(fence, line)) continue;
    if (fence.active) continue;
    const match = /^(\s*-\s+)(.*\S)\s*$/.exec(line);
    if (!match) continue;
    out.push({ index: i, prefix: match[1] ?? "- ", text: (match[2] ?? "").trim() });
  }
  return out;
}

/** Same fact? Exact trimmed text first, then the extractor's normalized form
 * so punctuation / whitespace drift still matches. */
function sameFact(a: string, b: string): boolean {
  if (a === b) return true;
  const na = normalizeFact(a);
  return na.length > 0 && na === normalizeFact(b);
}

/** Apply rewrites to the managed body. Returns the new body and per-entry hit
 * counts; the input is never mutated. `applied + skipped` always equals the
 * number of rewrites passed in — an entry with a blank `from`/`to` can never
 * hit, so it lands in `skipped` instead of vanishing from the tally. */
function rewriteManagedBody(
  body: string,
  rewrites: readonly { from: string; to: string }[],
): { body: string; applied: number; skipped: number } {
  const lines = body.split("\n");
  const entries = rewrites.map((rewrite) => ({
    from: rewrite.from.trim(),
    to: rewrite.to.trim(),
    hit: false,
  }));
  const usable = entries.filter((entry) => entry.from.length > 0 && entry.to.length > 0);
  for (const bullet of scanBullets(lines)) {
    for (const entry of usable) {
      if (!sameFact(bullet.text, entry.from)) continue;
      lines[bullet.index] = `${bullet.prefix}${entry.to}`;
      entry.hit = true;
      break;
    }
  }
  const applied = entries.filter((entry) => entry.hit).length;
  return { body: lines.join("\n"), applied, skipped: entries.length - applied };
}

/** Remove matching facts from the managed body and return both the new body
 * and the texts that were actually moved out. */
function archiveManagedBody(
  body: string,
  texts: readonly string[],
): { body: string; archived: string[] } {
  const wanted = texts.map((text) => text.trim()).filter((text) => text.length > 0);
  if (wanted.length === 0) return { body, archived: [] };
  const lines = body.split("\n");
  const drop = new Set<number>();
  const archived: string[] = [];
  for (const bullet of scanBullets(lines)) {
    if (wanted.some((text) => sameFact(bullet.text, text))) {
      drop.add(bullet.index);
      archived.push(bullet.text);
    }
  }
  if (drop.size === 0) return { body, archived: [] };
  return { body: lines.filter((_, index) => !drop.has(index)).join("\n"), archived };
}

/** Minimum gap between automatic extractions (one per ~2 minutes at most). */
const EXTRACT_MIN_INTERVAL_MS = 2 * 60_000;

const PROJECT_TEMPLATE = `# 项目记忆

## 项目约定

## 已知陷阱

${MEMORY_MARKER}
`;

/**
 * F3 Phase 1 host-side memory manager. Owns file discovery, reads/writes and
 * the WebView reply contract. Kept out of panel.ts (already ~7k lines): the
 * panel only passes cwd / workspace roots / settings and forwards messages.
 *
 * Write discipline:
 *   - every write is serialized through one promise chain (a save and a
 *     quick-add cannot interleave inside one temp+rename sequence);
 *   - saveMemoryFile echoes the sha256 the card read and refuses on mismatch;
 *   - only paths discovered by the loader are writable (the WebView never
 *     supplies an arbitrary absolute path for a write).
 */
export class MemoryService {
  private disposed = false;
  private writeChain: Promise<void> = Promise.resolve();
  /** Manifest has its own chain: knowledge generation is long-running and is
   * NOT inside `enqueue`, while injection toggles (which sync source stats)
   * are. A shared manifest chain keeps read-modify-write atomic without
   * blocking memory writes for the whole model call. */
  private manifestChain: Promise<void> = Promise.resolve();
  private discovered: DiscoveredMemoryFile[] = [];
  /** path → (content hash, token estimate). Large AGENTS.md files are
   * re-tokenized only when their content actually changes. */
  private readonly tokenCache = new Map<string, { hash: string; tokens: number }>();
  /** Rate-limit slot for turn-end extraction; stamped by `beginExtraction`
   * (only when the merged request actually runs), reset by `invalidate()`. */
  private lastExtractAt = 0;
  /** Candidate batch awaiting the user's review (never written automatically). */
  private pendingCandidates: { sessionId: string | null; candidates: MemoryCandidateUi[] } | null = null;
  /** Host-assigned id of the sticky candidate toast (null when absent). */
  private toastId: number | null = null;
  private knowledgeJob: string | null = null;

  constructor(private readonly options: MemoryServiceOptions) {}

  private home(): string {
    return this.options.home ?? memoryHome();
  }

  /** Session swap: drop file discovery + pending candidates + rate-limit
   * state so a fresh session can extract immediately. */
  invalidate(): void {
    this.invalidateDiscovery();
    this.pendingCandidates = null;
    this.dismissCandidateToast();
    this.lastExtractAt = 0;
  }

  /** Remove the sticky candidate toast from the webview (idempotent). */
  private dismissCandidateToast(): void {
    if (this.toastId === null) return;
    this.options.dismissToast?.(this.toastId);
    this.toastId = null;
  }

  /** Loading pill for the in-flight turn-end extraction: displayOnly (the
   * wait is not an interaction) + persistent (the WebView must not auto-drop
   * it while the model call runs). Returns the host id for the finally
   * dismissal; null on the direct-post fallback, which the WebView ages
   * normally — same shape as the candidate toast's fallback. */
  private sendExtractingToast(): number | null {
    const message = vscode.l10n.t("正在整理可以记住的内容…");
    if (this.options.sendToast) {
      const toastId = this.options.sendToast("info", message, { displayOnly: true, persistent: true });
      return typeof toastId === "number" ? toastId : null;
    }
    this.options.post({ type: "toast", level: "info", message, displayOnly: true, persistent: true });
    return null;
  }

  private clearExtractingToast(toastId: number | null): void {
    if (toastId === null) return;
    this.options.dismissToast?.(toastId);
  }

  /** File-set changed but the session did not (e.g. a project memory file was
   * just created): keep pending candidates untouched. */
  private invalidateDiscovery(): void {
    this.discovered = [];
  }

  dispose(): void {
    this.disposed = true;
    this.discovered = [];
    this.tokenCache.clear();
    this.pendingCandidates = null;
    this.dismissCandidateToast();
  }

  async sendState(requestId?: number): Promise<void> {
    try {
      const state = await this.buildState();
      if (this.disposed) return;
      this.options.post({ type: "memoryState", ...(requestId !== undefined ? { requestId } : {}), state });
    } catch (error) {
      if (this.disposed) return;
      this.options.post({
        type: "memoryState",
        ...(requestId !== undefined ? { requestId } : {}),
        state: {
          home: this.home(),
          cwd: this.options.getCwd(),
          workspaceRoots: this.options.getWorkspaceRoots(),
          files: [],
          globalPrimary: null,
          projectPrimary: null,
          error: messageOf(error),
        },
      });
    }
  }

  /**
   * Disk-side fallback for the auto-injected-context card (used when the
   * bundled CLI does not carry the acp-context-report Mod). Only files the
   * loader actually reads are returned; `memory.md` is deliberately excluded.
   */
  async injectedContextItems(): Promise<InjectedContextItem[]> {
    const files = await this.discover();
    const items: InjectedContextItem[] = [];
    for (const file of files) {
      if (!file.injected || !file.exists) continue;
      const content = await readIfExists(file.path);
      if (content === null) continue;
      if (file.role === "legacy") continue;
      items.push({
        kind: file.scope === "global" ? "memory" : "context-file",
        label:
          file.scope === "global"
            ? vscode.l10n.t("记忆（{0}）", file.displayPath)
            : path.basename(file.path),
        path: file.path,
        content,
      });
    }
    return items;
  }

  async readFile(file: string): Promise<void> {
    const target = await this.resolveTarget(file);
    if (!target) {
      this.options.post({
        type: "memoryFileContent",
        path: file,
        content: "",
        hash: null,
        error: vscode.l10n.t("这个文件不在可编辑的记忆文件里"),
      });
      return;
    }
    try {
      const content = await readIfExists(target.path);
      this.options.post({
        type: "memoryFileContent",
        path: target.path,
        content: content ?? "",
        hash: content === null ? null : sha256(content),
      });
    } catch (error) {
      this.options.post({
        type: "memoryFileContent",
        path: file,
        content: "",
        hash: null,
        error: messageOf(error),
      });
    }
  }

  async saveFile(input: { path: string; content: string; expectedHash?: string | null }): Promise<void> {
    const target = await this.resolveTarget(input.path);
    if (!target) {
      this.postSaveError(input.path, vscode.l10n.t("这个文件不在可编辑的记忆文件里"));
      return;
    }
    if (!target.editable) {
      this.postSaveError(input.path, vscode.l10n.t("这个文件是只读的（在工作区之外）"));
      return;
    }
    await this.enqueue(async () => {
      const current = await readIfExists(target.path);
      const currentHash = current === null ? null : sha256(current);
      if (input.expectedHash !== undefined && input.expectedHash !== currentHash) {
        const file = await this.buildFileUi(target);
        this.options.post({
          type: "memorySaved",
          path: target.path,
          ok: false,
          conflict: true,
          ...(file ? { file } : {}),
          error: vscode.l10n.t("文件已被其他程序改动，请重新打开后再保存"),
        });
        return;
      }
      try {
        await writeAtomic(target.path, input.content);
        target.exists = true;
        const file = await this.buildFileUi(target);
        this.options.post({
          type: "memorySaved",
          path: target.path,
          ok: true,
          ...(file ? { file } : {}),
        });
        this.options.log.info(`memory saved: ${target.path} (${input.content.length} chars)`);
      } catch (error) {
        this.postSaveError(target.path, messageOf(error));
      }
    });
  }

  async appendFact(input: {
    scope: MemoryScope;
    fact: string;
    path?: string;
    requestId?: number;
  }): Promise<MemoryWriteResult> {
    const fact = input.fact.trim();
    if (!fact) {
      const error = vscode.l10n.t("记忆内容不能为空");
      this.postSaveError(input.path ?? "", error, input.requestId);
      return { ok: false, path: input.path ?? "", error };
    }
    const target = input.path
      ? await this.resolveTarget(input.path)
      : await this.primaryTarget(input.scope);
    if (!target) {
      const error =
        input.scope === "project"
          ? vscode.l10n.t("找不到可用的项目目录，项目记忆无法写入")
          : vscode.l10n.t("找不到可用的全局记忆文件");
      this.postSaveError(input.path ?? "", error, input.requestId);
      return { ok: false, path: input.path ?? "", error };
    }
    if (!target.editable) {
      const error = vscode.l10n.t("这个文件是只读的（在工作区之外）");
      this.postSaveError(target.path, error, input.requestId);
      return { ok: false, path: target.path, error };
    }
    return this.enqueue(async () => {
      try {
        const current = (await readIfExists(target.path)) ?? "";
        const next = appendFact(current, fact);
        await writeAtomic(target.path, next);
        target.exists = true;
        const file = await this.buildFileUi(target);
        this.options.post({
          type: "memorySaved",
          path: target.path,
          ok: true,
          ...(file ? { file } : {}),
          ...(input.requestId !== undefined ? { requestId: input.requestId } : {}),
        });
        this.options.log.info(`memory fact appended: ${target.path}`);
        return { ok: true, path: target.path };
      } catch (error) {
        const message = messageOf(error);
        this.postSaveError(target.path, message, input.requestId);
        return { ok: false, path: target.path, error: message };
      }
    });
  }

  async deleteFacts(input: { path: string; factIds: readonly string[] }): Promise<void> {
    const target = await this.resolveTarget(input.path);
    if (!target || !target.editable) {
      this.postSaveError(input.path, vscode.l10n.t("这个文件不可编辑"));
      return;
    }
    await this.enqueue(async () => {
      try {
        const current = (await readIfExists(target.path)) ?? "";
        const next = deleteFacts(current, input.factIds);
        if (next !== current) await writeAtomic(target.path, next);
        const file = await this.buildFileUi(target);
        this.options.post({
          type: "memorySaved",
          path: target.path,
          ok: true,
          ...(file ? { file } : {}),
        });
      } catch (error) {
        this.postSaveError(target.path, messageOf(error));
      }
    });
  }

  /**
   * Fact-level rewrite inside the managed `## iFlow Added Memories` section.
   * Each entry is matched by exact text, then by the extractor's normalized
   * form, so whitespace / punctuation drift still lands. Unmatched entries
   * are counted in `skipped`. Fenced code and `@` imports are never touched.
   *
   * `expectedHash` mirrors `saveFile`: a mismatch means another writer edited
   * the file in the meantime, so we back out with `MemoryConflictError`
   * instead of clobbering their change. The current content is backed up
   * before the write so the edit can be rolled back.
   */
  async rewriteFacts(
    filePath: string,
    rewrites: ReadonlyArray<{ from: string; to: string }>,
    expectedHash?: string | null,
  ): Promise<RewriteFactsResult> {
    const target = await this.resolveTarget(filePath);
    if (!target || !target.editable) {
      throw new Error(vscode.l10n.t("这个文件不可编辑"));
    }
    return this.enqueue(async () => {
      const current = (await readIfExists(target.path)) ?? "";
      const currentHash = sha256(current);
      if (expectedHash !== undefined && expectedHash !== null && expectedHash !== currentHash) {
        throw new MemoryConflictError();
      }
      const bounds = managedSectionBounds(current);
      if (!bounds) return { applied: 0, skipped: rewrites.length };
      const body = current.slice(bounds.bodyStart, bounds.bodyEnd);
      const result = rewriteManagedBody(body, rewrites);
      if (result.applied === 0) return { applied: 0, skipped: result.skipped };
      const next = `${current.slice(0, bounds.bodyStart)}${result.body}${current.slice(bounds.bodyEnd)}`;
      if (next === current) return { applied: result.applied, skipped: result.skipped };
      const backup = await createBackup(this.home(), target.path, current);
      if (backup.backupPath === null) {
        // Fail closed: without a recovery copy the edit cannot be rolled
        // back, so abort before touching the user's file. Surface the real
        // write error, not a generic "backup failed".
        throw new Error(vscode.l10n.t("记忆文件备份失败，已中止写入：{0}", backup.error ?? "未知错误"));
      }
      await writeAtomic(target.path, next);
      target.exists = true;
      const file = await this.buildFileUi(target);
      this.options.post({
        type: "memorySaved",
        path: target.path,
        ok: true,
        ...(file ? { file } : {}),
      });
      this.options.log.info(`memory facts rewritten: ${target.path} (${result.applied})`);
      return { applied: result.applied, skipped: result.skipped };
    });
  }

  /**
   * Move facts out of the managed section into a file-end `## Archived
   * Memories` section. `parseFacts` stops at the next `## ` heading, so an
   * archived row stops counting as a live fact immediately. Fenced code and
   * `@` imports are preserved verbatim; the current file is backed up first.
   */
  async archiveFacts(filePath: string, texts: readonly string[]): Promise<ArchiveFactsResult> {
    const target = await this.resolveTarget(filePath);
    if (!target || !target.editable) {
      throw new Error(vscode.l10n.t("这个文件不可编辑"));
    }
    return this.enqueue(async () => {
      const current = (await readIfExists(target.path)) ?? "";
      const bounds = managedSectionBounds(current);
      if (!bounds) return { archived: 0 };
      const body = current.slice(bounds.bodyStart, bounds.bodyEnd);
      const result = archiveManagedBody(body, texts);
      if (result.archived.length === 0) return { archived: 0 };
      const withBody = `${current.slice(0, bounds.bodyStart)}${result.body}${current.slice(bounds.bodyEnd)}`;
      const next = appendArchivedSection(withBody, result.archived);
      const backup = await createBackup(this.home(), target.path, current);
      if (backup.backupPath === null) {
        throw new Error(vscode.l10n.t("记忆文件备份失败，已中止写入：{0}", backup.error ?? "未知错误"));
      }
      await writeAtomic(target.path, next);
      target.exists = true;
      const file = await this.buildFileUi(target);
      this.options.post({
        type: "memorySaved",
        path: target.path,
        ok: true,
        ...(file ? { file } : {}),
      });
      this.options.log.info(`memory facts archived: ${target.path} (${result.archived.length})`);
      return { archived: result.archived.length };
    });
  }

  /**
   * Restore a memory file from one of its backups. The current content is
   * backed up first, so the restore itself is reversible. `expectedHash`
   * gates the overwrite exactly like `saveFile` — a file edited since the
   * backup was taken is refused rather than silently replaced.
   */
  async restoreFromBackup(
    backupPath: string,
    targetPath: string,
    expectedHash?: string | null,
  ): Promise<{ ok: boolean; path: string }> {
    const target = await this.resolveTarget(targetPath);
    if (!target || !target.editable) {
      throw new Error(vscode.l10n.t("这个文件不可编辑"));
    }
    const content = await readBackup(backupPath);
    if (content === null) {
      throw new Error(vscode.l10n.t("备份文件不存在或无法读取，无法回退这次记忆改动。"));
    }
    return this.enqueue(async () => {
      const current = (await readIfExists(target.path)) ?? "";
      const currentHash = sha256(current);
      if (expectedHash !== undefined && expectedHash !== null && expectedHash !== currentHash) {
        throw new MemoryConflictError();
      }
      const backup = await createBackup(this.home(), target.path, current);
      if (backup.backupPath === null) {
        throw new Error(vscode.l10n.t("记忆文件备份失败，已中止写入：{0}", backup.error ?? "未知错误"));
      }
      await writeAtomic(target.path, content);
      target.exists = true;
      const file = await this.buildFileUi(target);
      this.options.post({
        type: "memorySaved",
        path: target.path,
        ok: true,
        ...(file ? { file } : {}),
      });
      this.options.log.info(`memory restored from backup: ${target.path}`);
      return { ok: true, path: target.path };
    });
  }

  async createProjectMemory(fileName: "AGENTS.md" | "IFLOW.md"): Promise<void> {
    if (fileName !== "AGENTS.md" && fileName !== "IFLOW.md") return;
    const cwd = this.options.getCwd() ?? this.options.getWorkspaceRoots()[0] ?? null;
    if (!cwd) {
      this.postSaveError("", vscode.l10n.t("没有打开的工作区，无法创建项目记忆"));
      return;
    }
    const target = path.join(cwd, fileName);
    await this.enqueue(async () => {
      try {
        const existing = await readIfExists(target);
        if (existing === null) {
          await writeAtomic(target, PROJECT_TEMPLATE);
          this.options.log.info(`project memory created: ${target}`);
        }
        this.invalidateDiscovery();
        await this.sendState();
      } catch (error) {
        this.postSaveError(target, messageOf(error));
      }
    });
  }

  async openFile(file: string): Promise<void> {
    const target = await this.resolveTarget(file);
    if (!target) return;
    this.options.openFile(target.path);
  }

  /**
   * Turn-end extraction gate: `iflow.autoMemoryCapture`, the originating
   * session id, the 2-minute interval and a transcript that actually carries
   * conversation. Consumes NO rate-limit slot — the merged turn-end request may
   * be skipped by the panel's own lane, and a skipped attempt must not burn the
   * interval (the next real turn still extracts).
   */
  isExtractionEligible(sessionId: string, blocks: readonly Block[]): boolean {
    if (this.disposed || !this.options.isAutoCaptureEnabled()) return false;
    if (this.options.getSessionId() !== sessionId) return false;
    if (Date.now() - this.lastExtractAt < EXTRACT_MIN_INTERVAL_MS) return false;
    return blocks.some((block) => block.kind === "text" || block.kind === "user");
  }

  /** Memory section inputs for the merged turn-end prompt: existing facts (for
   * the "don't repeat" list AND post-hoc dedupe) plus the transcript excerpt.
   * Null when there is nothing to feed the model. */
  async buildExtractionInput(
    blocks: readonly Block[],
  ): Promise<{
    conversation: string;
    existingFacts: string[];
    existingMemory: MemoryExistingFact[];
  } | null> {
    const conversation = buildExtractionConversation(blocks, { maxInputChars: 6_000 });
    if (!conversation) return null;
    const existingMemory = await this.collectExistingMemory();
    return {
      conversation,
      existingFacts: existingMemory.map((fact) => fact.text),
      existingMemory,
    };
  }

  /** The merged request is about to run: take the rate-limit slot and show the
   * loading pill. Returns the host toast id for `finishExtraction`. */
  beginExtraction(): number | null {
    this.lastExtractAt = Date.now();
    return this.sendExtractingToast();
  }

  /** Retire the loading pill — every settle path (success, empty, failure)
   * must call it, or the WebView sits on a stuck spinner. */
  finishExtraction(toastId: number | null): void {
    this.clearExtractingToast(toastId);
  }

  /**
   * Feed the merged reply's `facts` array through the strict parser and queue
   * the candidates. Nothing is written until the user confirms in the review
   * dialog; a session swap or a disposed panel drops the batch.
   */
  applyExtractionResult(
    raw: string,
    sessionId: string,
    existingFacts: readonly (string | MemoryExistingFact)[],
    existingMemory: readonly MemoryExistingFact[] = [],
  ): void {
    if (this.disposed || this.options.getSessionId() !== sessionId) return;
    const allowProject = Boolean(this.options.getCwd() ?? this.options.getWorkspaceRoots()[0]);
    const candidates = parseCandidates(raw, { existingFacts, existingMemory, allowProject });
    if (candidates.length === 0) {
      this.options.log.info("memory extraction produced no candidates");
      return;
    }
    this.pendingCandidates = { sessionId, candidates };
    // The card owns the decision: the title states what was found, the preview
    // lines show what would be written, the buttons ask the question.
    const message = vscode.l10n.t("发现 {0} 条可记忆内容", candidates.length);
    // `memory-review` only opens the review dialog — nothing is written until
    // the user saves there, so the label must not promise an immediate write.
    const action = { actionId: "memory-review", label: vscode.l10n.t("查看并确认") };
    const preview = candidates.slice(0, 3).map((candidate) => ({
      text: candidate.text.length > 90 ? `${candidate.text.slice(0, 89)}…` : candidate.text,
      scope: candidate.scope,
    }));
    this.dismissCandidateToast();
    if (this.options.sendToast) {
      const toastId = this.options.sendToast("info", message, { sticky: true, action, preview });
      if (typeof toastId === "number") this.toastId = toastId;
    } else {
      this.options.post({ type: "toast", level: "info", message, sticky: true, action, preview });
    }
    this.options.log.info(`memory extraction: ${candidates.length} candidates`);
  }

  /** Toast action: show the pending candidate batch in the review dialog. */
  reviewCandidates(): void {
    const pending = this.pendingCandidates;
    if (!pending) return;
    const current = this.options.getSessionId();
    if (pending.sessionId && current !== pending.sessionId) {
      this.pendingCandidates = null;
      this.dismissCandidateToast();
      return;
    }
    this.options.post({
      type: "memoryCandidates",
      sessionId: pending.sessionId,
      candidates: pending.candidates,
    });
  }

  /** Review dialog save: write every selected candidate, then refresh state. */
  async applyCandidates(
    candidates: readonly MemoryCandidateUi[],
    sessionId: string | null,
  ): Promise<void> {
    if (this.pendingCandidates?.sessionId && sessionId !== this.pendingCandidates.sessionId) {
      this.pendingCandidates = null;
      this.options.post({
        type: "toast",
        level: "warning",
        message: vscode.l10n.t("已切换会话，这次整理的内容已丢弃"),
      });
      return;
    }
    const valid = candidates.filter(
      (candidate) =>
        typeof candidate?.text === "string" &&
        candidate.text.trim().length >= 5 &&
        candidate.text.trim().length <= 300 &&
        (candidate.scope === "global" || candidate.scope === "project"),
    );
    if (valid.length === 0) {
      this.pendingCandidates = null;
      return;
    }
    let added = 0;
    let updated = 0;
    let failed = 0;
    let firstError: string | undefined;
    for (const candidate of valid) {
      if (candidate.action === "update" && candidate.targetPath && candidate.targetText) {
        try {
          const result = await this.rewriteFacts(candidate.targetPath, [
            { from: candidate.targetText, to: candidate.text },
          ]);
          if (result.applied > 0) {
            updated++;
          } else {
            failed++;
            firstError ??= vscode.l10n.t("原记忆已被改动，更新未应用");
          }
        } catch (error) {
          failed++;
          firstError ??= messageOf(error);
        }
        continue;
      }
      const result = await this.appendFact({
        scope: candidate.scope,
        fact: candidate.text,
      });
      if (result.ok) added++;
      else {
        failed++;
        firstError ??= result.error;
      }
    }
    const saved = added + updated;
    this.pendingCandidates = null;
    if (saved > 0) {
      const message =
        failed > 0
          ? updated > 0
            ? vscode.l10n.t("已处理 {0} 条记忆，{1} 条失败：{2}", saved, failed, firstError ?? "")
            : vscode.l10n.t("已添加 {0} 条记忆，{1} 条失败：{2}", saved, failed, firstError ?? "")
          : updated > 0 && added > 0
            ? vscode.l10n.t("已添加 {0} 条记忆并更新 {1} 条（新会话生效）", added, updated)
            : updated > 0
              ? vscode.l10n.t("已更新 {0} 条记忆（新会话生效）", updated)
              : vscode.l10n.t("已添加 {0} 条记忆（新会话生效）", added);
      this.options.post({
        type: "toast",
        level: failed > 0 ? "warning" : "info",
        message,
      });
    } else {
      this.options.post({
        type: "toast",
        level: "warning",
        message: vscode.l10n.t("记忆写入失败：{0}", firstError ?? ""),
      });
    }
    await this.sendState();
  }

  dismissCandidates(_sessionId: string | null): void {
    this.pendingCandidates = null;
    this.toastId = null;
  }

  /** Existing facts from every loaded memory file, each with a stable,
   * scope-prefixed locator (G1… / P1…) the model echoes back on updates.
   * Read order is global first, project second; when the same fact exists in
   * both scopes the project copy wins (the global duplicate is dropped).
   * Legacy AGENTS.md / IFLOW.md marker sections are still read for
   * compatibility — only new writes are redirected to memories.md. */
  private async collectExistingMemory(): Promise<MemoryExistingFact[]> {
    const files = await this.discover();
    const byScope: Record<MemoryScope, MemoryExistingFact[]> = { global: [], project: [] };
    for (const file of files) {
      if (!file.exists) continue;
      const content = await readIfExists(file.path);
      if (!content) continue;
      const scope = file.scope === "project" ? "project" : "global";
      for (const fact of parseFacts(content)) {
        byScope[scope].push({ id: "", scope, text: fact.text, path: file.path });
      }
    }
    const projectTexts = new Set(
      byScope.project.map((fact) => normalizeFact(fact.text)).filter((text) => text.length > 0),
    );
    const keptGlobal = byScope.global.filter((fact) => {
      const normalized = normalizeFact(fact.text);
      return normalized.length === 0 || !projectTexts.has(normalized);
    });
    return [
      ...keptGlobal.map((fact, index) => ({ ...fact, id: `G${index + 1}` })),
      ...byScope.project.map((fact, index) => ({ ...fact, id: `P${index + 1}` })),
    ].slice(0, 60);
  }

  // --- F3 Phase 3: project knowledge -----------------------------------------

  private projectRoot(): string | null {
    const cwd = this.options.getCwd();
    const roots = this.options.getWorkspaceRoots().map((root) => path.resolve(root));
    if (cwd) {
      const containing = roots.find((root) => isWithin(root, cwd));
      return path.resolve(containing ?? cwd);
    }
    return roots[0] ?? null;
  }

  /** The file the CLI's `contextFileName` setting designates for a new project
   * memory. Never hardcode AGENTS.md: a custom contextFileName (CLAUDE.md,
   * .iflow/INSTRUCTIONS.md, …) would otherwise be silently ignored by the CLI. */
  private defaultProjectMemoryFile(root: string): string {
    const names = resolveContextFileNames(this.options.getContextFileName());
    return path.join(root, names[0] ?? "AGENTS.md");
  }

  private pathKey(file: string): string {
    const normalized = path.normalize(path.resolve(file));
    return process.platform === "win32" ? normalized.toLowerCase() : normalized;
  }

  /** Every project memory file the CLI will load: primary, additional
   * ancestors, the dedicated `<root>/.iflow/memories.md` and recursively
   * discovered hierarchy files. The memories file participates in knowledge
   * import de-duplication/removal, but is NEVER selected as the import target:
   * `memoryFileForKnowledge` still uses the `contextFileName` primary under
   * the workspace root. `sourceRel` intentionally drops `.iflow/` paths, so
   * writing the managed import into memories.md would make it invisible to
   * the manifest's source fingerprints and look deleted on every refresh. */
  private async projectMemoryFiles(root: string): Promise<string[]> {
    const files = await this.discover();
    const paths = new Map<string, string>();
    for (const file of files) {
      if (file.scope !== "project" || !file.exists || !file.editable) continue;
      paths.set(this.pathKey(file.path), file.path);
    }
    const fallback = this.defaultProjectMemoryFile(root);
    if ((await readIfExists(fallback)) !== null) {
      paths.set(this.pathKey(fallback), fallback);
    }
    return [...paths.values()];
  }

  private async findExistingPrimaryMemory(root: string): Promise<string | null> {
    const files = await this.discover();
    const primary = files.find(
      (file) => file.scope === "project" && file.role === "primary" && file.exists && file.editable,
    );
    if (primary) return primary.path;
    const fallback = this.defaultProjectMemoryFile(root);
    return (await readIfExists(fallback)) === null ? null : fallback;
  }

  private async memoryFileForKnowledge(root: string): Promise<string> {
    const existing = await this.findExistingPrimaryMemory(root);
    if (existing) return existing;
    const target = this.defaultProjectMemoryFile(root);
    if ((await readIfExists(target)) === null) await writeAtomic(target, "# 项目记忆\n\n");
    return target;
  }

  private importPathFor(memoryFile: string, docPath: string): string {
    const rel = path.relative(path.dirname(memoryFile), docPath).replace(/\\/g, "/");
    return rel.startsWith(".") ? rel : `./${rel}`;
  }

  private normalizeImport(value: string): string {
    return value.replace(/\\/g, "/").replace(/^\.\//, "").trim();
  }

  /** @imports resolve relative to the MEMORY FILE's directory. A workspace-
   * relative spelling is only valid when that file sits at the workspace root;
   * accepting it everywhere would mark a nested file's broken import as live. */
  private knowledgeImportMatches(
    memoryFile: string,
    docPath: string,
    root: string,
    imports: ReadonlySet<string>,
  ): boolean {
    if (imports.has(this.normalizeImport(this.importPathFor(memoryFile, docPath)))) return true;
    if (this.pathKey(path.dirname(memoryFile)) === this.pathKey(root)) {
      return imports.has(this.normalizeImport(path.relative(root, docPath)));
    }
    return false;
  }

  async generateKnowledge(
    jobId: string,
    mode: "incremental" | "full" = "incremental",
  ): Promise<void> {
    if (this.disposed) return;
    if (this.knowledgeJob) {
      this.postKnowledgeJob(jobId, "error", vscode.l10n.t("已有知识生成任务进行中"));
      return;
    }
    const root = this.projectRoot();
    if (!root) {
      this.postKnowledgeJob(jobId, "error", vscode.l10n.t("没有打开的工作区，无法生成项目知识"));
      return;
    }
    this.knowledgeJob = jobId;
    try {
      this.postKnowledgeJob(jobId, "scanning");
      const scan = await this.options.scanWorkspace();
      const files = scan.files;
      const truncated = scan.truncated === true;
      if (files.length === 0) throw new Error(vscode.l10n.t("工作区中没有可分析的文件"));
      const sources = buildKnowledgeSources(files);
      const dir = path.join(root, KNOWLEDGE_DIR);
      const indexPath = path.join(dir, KNOWLEDGE_INDEX);
      const manifestPath = path.join(dir, "manifest.json");
      const previousManifest = parseKnowledgeManifest(await readIfExists(manifestPath));
      const previousIndex = await readIfExists(indexPath);
      const previousDoc = previousManifest?.docs.find((doc) => doc.path === KNOWLEDGE_INDEX);
      const previousIndexHash = previousIndex === null ? null : sha256(previousIndex);
      const abortMessage = vscode.l10n.t(
        "知识索引可能已被手动修改，请点「全量重建」确认覆盖",
      );
      let baselineAbort = false;
      let forceFullNotice: string | null = null;
      if (mode === "incremental") {
        if (previousIndex !== null) {
          if (previousManifest === null) {
            // An index without a manifest may be user-created; never overwrite
            // it from the incremental path.
            baselineAbort = true;
          } else if (previousManifest.version < 2) {
            if (previousDoc !== undefined && previousDoc.hash === previousIndexHash) {
              forceFullNotice = vscode.l10n.t("正在升级知识索引格式，执行一次全量生成");
            } else {
              baselineAbort = true;
            }
          } else if (
            previousDoc === undefined ||
            previousDoc.hash !== previousIndexHash ||
            previousManifest.sources.length === 0
          ) {
            // v2 manifest but index hash drifted (manual edit) or the snapshot
            // is incomplete: require an explicit full rebuild.
            baselineAbort = true;
          } else if (previousManifest.truncated) {
            forceFullNotice = vscode.l10n.t("上次扫描未完整，改为全量生成");
          }
        } else {
          forceFullNotice = vscode.l10n.t("上次的扫描记录不可用，改为全量生成");
        }
        if (truncated && !baselineAbort) {
          forceFullNotice = vscode.l10n.t("工作区文件超过扫描上限，已改为全量生成");
        }
      }

      if (baselineAbort) {
        this.postKnowledgeJob(jobId, "error", abortMessage);
        this.options.post({ type: "toast", level: "warning", message: abortMessage });
        this.knowledgeJob = null;
        await this.sendState();
        return;
      }
      if (forceFullNotice) {
        this.options.post({ type: "toast", level: "info", message: forceFullNotice });
      }

      const canIncremental =
        mode === "incremental" &&
        !truncated &&
        !baselineAbort &&
        !forceFullNotice &&
        previousManifest !== null &&
        previousManifest.version >= 2 &&
        previousManifest.sources.length > 0 &&
        previousIndex !== null &&
        previousDoc !== undefined &&
        previousDoc.hash === previousIndexHash;

      let markdown: string | null = null;
      let usedMode: "full" | "incremental" = "full";
      let fallbackNotice: string | null = null;

      if (canIncremental && previousManifest && previousIndex) {
        const change = diffKnowledgeSources(previousManifest.sources, sources);
        if (!hasKnowledgeChanges(change)) {
          // Pure no-op: do not re-add an import the user deliberately removed
          // via 「取消注入」; that toggle is the explicit repair path.
          this.postKnowledgeJob(jobId, "done", vscode.l10n.t("知识库已是最新"));
          this.knowledgeJob = null;
          this.options.post({
            type: "toast",
            level: "info",
            message: vscode.l10n.t("知识库已是最新，无需更新"),
          });
          await this.sendState();
          return;
        }
        this.postKnowledgeJob(
          jobId,
          "summarizing",
          vscode.l10n.t("检测到 {0} 个文件变化", change.added.length + change.modified.length + change.deleted.length),
        );
        const tree = buildWorkspaceTreeSummary(files);
        const excerpts = await buildChangedKeyExcerpts(
          files,
          change,
          (file) => this.options.readWorkspaceFile(file),
        );
        const raw = await this.options.runKnowledgePrompt(
          buildIncrementalKnowledgePrompt(previousIndex, change, tree, excerpts),
        );
        if (raw && raw.trim().length >= 200 && raw.includes("##")) {
          markdown = sanitizeGeneratedMarkdown(raw);
          usedMode = "incremental";
        } else {
          this.options.log.warn("incremental knowledge output invalid — falling back to full generation");
          fallbackNotice = vscode.l10n.t("增量刷新失败，回退全量生成…");
          this.postKnowledgeJob(jobId, "summarizing", fallbackNotice);
        }
      }

      if (!markdown) {
        const digest = await buildWorkspaceDigest(
          files,
          (file) => this.options.readWorkspaceFile(file),
          { truncated },
        );
        if (this.disposed) return;
        this.postKnowledgeJob(jobId, "summarizing", fallbackNotice ?? undefined);
        const raw = await this.options.runKnowledgePrompt(buildKnowledgePrompt(digest));
        if (!raw) throw new Error(vscode.l10n.t("模型未返回知识索引"));
        markdown = sanitizeGeneratedMarkdown(raw);
        usedMode = "full";
      }

      if (this.disposed) return;
      this.postKnowledgeJob(jobId, "writing");
      await writeAtomic(indexPath, markdown);
      // Write the import BEFORE the manifest so its own mtime lands in the
      // snapshot; otherwise the next incremental refresh always sees the
      // memory file as modified (self-trigger).
      const importedFile = await this.ensureKnowledgeImport(root, indexPath);
      if (importedFile) {
        const info = await statIfExists(importedFile);
        const rel = this.sourceRel(root, importedFile);
        if (info && rel) {
          const existing = sources.findIndex((source) => source.rel === rel);
          const entry = { rel, size: info.bytes, mtimeMs: info.mtimeMs };
          if (existing >= 0) sources[existing] = entry;
          else sources.push(entry);
          sources.sort((a, b) => a.rel.localeCompare(b.rel));
        }
      }
      const hash = sha256(markdown);
      const tokens = estimateTokens(markdown);
      const manifest: KnowledgeManifest = {
        version: 2,
        generatedAt: new Date().toISOString(),
        model: this.options.getModelName(),
        mode: usedMode,
        docs: [{ path: KNOWLEDGE_INDEX, hash, tokens }],
        sources,
        ...(truncated ? { truncated: true } : {}),
      };
      await this.enqueueManifest(async () => {
        await writeAtomic(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
      });
      this.invalidateDiscovery();
      this.postKnowledgeJob(jobId, "done");
      // Clear BEFORE the state push: knowledgeState derives `generating` from
      // this field, and a stale true would re-lock the success UI forever.
      this.knowledgeJob = null;
      this.options.post({
        type: "toast",
        level: "info",
        message:
          usedMode === "incremental"
            ? vscode.l10n.t("项目知识已增量更新（{0} tokens）", tokens)
            : vscode.l10n.t("项目知识已生成（{0} tokens）", tokens),
      });
      this.options.log.info(`knowledge ${usedMode}: ${indexPath} (${tokens} tokens)`);
      await this.sendState();
    } catch (error) {
      if (this.disposed) return;
      const message = messageOf(error);
      this.options.log.warn(`knowledge generation failed: ${message}`);
      this.postKnowledgeJob(jobId, "error", message);
      this.options.post({
        type: "toast",
        level: "warning",
        message: vscode.l10n.t("项目知识生成失败：{0}", message),
      });
      this.knowledgeJob = null;
      await this.sendState();
    } finally {
      this.knowledgeJob = null;
    }
  }

  /**
   * Single write path for the managed knowledge block. Enumerates every
   * exists && editable project memory file the CLI loads (primary, ancestor
   * additional and recursive hierarchy — trap #30), applies the import change
   * idempotently, writes atomically and returns what changed. Callers keep
   * ownership of toasts / manifest sync so write timing stays unchanged.
   */
  private async applyKnowledgeBlockToAllMemoryFiles(
    root: string,
    operation: KnowledgeBlockOperation,
  ): Promise<KnowledgeBlockWriteResult> {
    const memoryFiles = await this.projectMemoryFiles(root);
    if (operation.kind === "ensure") {
      for (const memoryFile of memoryFiles) {
        const content = (await readIfExists(memoryFile)) ?? "";
        const imports = new Set(
          readManagedKnowledgeImports(content).map((imp) => this.normalizeImport(imp)),
        );
        if (this.knowledgeImportMatches(memoryFile, operation.docPath, root, imports)) {
          return { changedPaths: [] };
        }
      }
      const memoryFile = await this.memoryFileForKnowledge(root);
      const current = (await readIfExists(memoryFile)) ?? "";
      const imports = readManagedKnowledgeImports(current);
      const target = this.importPathFor(memoryFile, operation.docPath);
      if (!imports.some((imp) => this.normalizeImport(imp) === this.normalizeImport(target))) {
        imports.push(target);
      }
      await writeAtomic(memoryFile, setManagedKnowledgeBlock(current, imports));
      return { changedPaths: [memoryFile] };
    }
    const changedPaths: string[] = [];
    for (const memoryFile of memoryFiles) {
      const current = (await readIfExists(memoryFile)) ?? "";
      const target = this.normalizeImport(this.importPathFor(memoryFile, operation.docPath));
      const imports = readManagedKnowledgeImports(current);
      const isRootMemory = this.pathKey(path.dirname(memoryFile)) === this.pathKey(root);
      const workspaceRelative = this.normalizeImport(path.relative(root, operation.docPath));
      const next = imports.filter((imp) => {
        const normalized = this.normalizeImport(imp);
        return normalized !== target && !(isRootMemory && normalized === workspaceRelative);
      });
      if (next.length !== imports.length) {
        await writeAtomic(memoryFile, setManagedKnowledgeBlock(current, next));
        changedPaths.push(memoryFile);
      }
    }
    return { changedPaths };
  }

  async setKnowledgeInjection(docPath: string, injected: boolean): Promise<void> {
    const root = this.projectRoot();
    if (!root) {
      await this.sendState();
      return;
    }
    const dir = path.join(root, KNOWLEDGE_DIR);
    const resolved = path.resolve(docPath);
    if (!isWithin(dir, resolved) || !resolved.endsWith(".md")) {
      this.options.post({
        type: "toast",
        level: "warning",
        message: vscode.l10n.t("该文件不在项目知识目录中"),
      });
      await this.sendState();
      return;
    }
    if (injected && (await readIfExists(resolved)) === null) {
      this.options.post({
        type: "toast",
        level: "warning",
        message: vscode.l10n.t("知识文件不存在，请先重新生成"),
      });
      await this.sendState();
      return;
    }
    await this.enqueue(async () => {
      try {
        const { changedPaths } = await this.applyKnowledgeBlockToAllMemoryFiles(
          root,
          injected
            ? { kind: "ensure", docPath: resolved }
            : { kind: "remove", docPath: resolved },
        );
        if (changedPaths.length === 0) {
          await this.sendState();
          return;
        }
        await this.syncManifestSources(root, changedPaths);
        this.invalidateDiscovery();
        await this.sendState();
        this.options.post({
          type: "toast",
          level: "info",
          message: injected
            ? vscode.l10n.t("已注入项目知识（新会话生效）")
            : vscode.l10n.t("已取消项目知识注入"),
        });
      } catch (error) {
        this.options.post({
          type: "toast",
          level: "warning",
          message: vscode.l10n.t("更新知识注入失败：{0}", messageOf(error)),
        });
        await this.sendState();
      }
    });
  }

  async openKnowledgeFile(file: string): Promise<void> {
    const root = this.projectRoot();
    if (!root) return;
    const dir = path.join(root, KNOWLEDGE_DIR);
    const resolved = path.resolve(file);
    if (!isWithin(dir, resolved)) return;
    this.options.openFile(resolved);
  }

  private async knowledgeState(): Promise<KnowledgeStateUi> {
    const root = this.projectRoot();
    if (!root) {
      return { dir: "", index: null, docs: [], managedBy: null, injectedTokens: 0 };
    }
    const dir = path.join(root, KNOWLEDGE_DIR);
    let names: string[] = [];
    try {
      names = (await readdir(dir)).filter((name) => name.endsWith(".md")).sort();
    } catch {
      /* no knowledge yet */
    }
    const manifest = parseKnowledgeManifest(
      await readIfExists(path.join(dir, "manifest.json")),
    );
    const memoryFiles = await this.projectMemoryFiles(root);
    const importSets = new Map<string, Set<string>>();
    for (const memoryFile of memoryFiles) {
      const content = (await readIfExists(memoryFile)) ?? "";
      importSets.set(
        this.pathKey(memoryFile),
        new Set(readManagedKnowledgeImports(content).map((imp) => this.normalizeImport(imp))),
      );
    }
    const primary = await this.findExistingPrimaryMemory(root);
    const docs: KnowledgeDocUi[] = [];
    for (const name of names) {
      const file = path.join(dir, name);
      const [content, info] = await Promise.all([readIfExists(file), statIfExists(file)]);
      if (content === null) continue;
      const relFromRoot = path.relative(root, file).replace(/\\/g, "/");
      const injected = memoryFiles.some((memoryFile) => {
        const imports = importSets.get(this.pathKey(memoryFile));
        if (!imports) return false;
        return this.knowledgeImportMatches(memoryFile, file, root, imports);
      });
      const heading = /^#\s+(.+)$/m.exec(content)?.[1]?.trim();
      docs.push({
        path: file,
        displayPath: relFromRoot,
        title: heading || name.replace(/\.md$/i, ""),
        injected,
        bytes: Buffer.byteLength(content, "utf8"),
        tokens: estimateTokens(content),
        updatedAt: info?.mtimeMs ?? null,
        hash: sha256(content),
      });
    }
    const isIndex = (doc: KnowledgeDocUi): boolean => path.basename(doc.path) === KNOWLEDGE_INDEX;
    docs.sort((a, b) => {
      const ai = isIndex(a) ? 0 : 1;
      const bi = isIndex(b) ? 0 : 1;
      return ai - bi || a.displayPath.localeCompare(b.displayPath);
    });
    const managedBy =
      memoryFiles.find((file) => (importSets.get(this.pathKey(file))?.size ?? 0) > 0) ?? primary ?? null;
    return {
      dir,
      index: docs.find(isIndex) ?? null,
      docs,
      managedBy,
      injectedTokens: docs.filter((doc) => doc.injected).reduce((sum, doc) => sum + doc.tokens, 0),
      generating: Boolean(this.knowledgeJob),
      ...(manifest
        ? {
            manifest: {
              generatedAt: manifest.generatedAt,
              mode: manifest.mode,
              sourceCount: manifest.sources.length,
              ...(manifest.truncated ? { truncated: true } : {}),
            },
          }
        : {}),
    };
  }

  /** Returns the memory file it wrote, or null when the import already exists. */
  private async ensureKnowledgeImport(root: string, docPath: string): Promise<string | null> {
    const { changedPaths } = await this.applyKnowledgeBlockToAllMemoryFiles(root, {
      kind: "ensure",
      docPath,
    });
    return changedPaths[0] ?? null;
  }

  /** Keep the manifest's source fingerprints in sync after our own writes to
   * project memory files: otherwise the next incremental refresh always sees
   * AGENTS.md/IFLOW.md as modified (self-trigger). */
  /** A source path is only trackable when the workspace scan actually sees it;
   * `.iflow/` is excluded from the scan, so a custom contextFileName inside it
   * must not be added (it would look deleted on every refresh). */
  private sourceRel(root: string, file: string): string | null {
    const rel = path.relative(root, file).replace(/\\/g, "/");
    if (!rel || rel.startsWith("../") || rel.startsWith(".iflow/")) return null;
    return rel;
  }

  private async syncManifestSources(root: string, paths: readonly string[]): Promise<void> {
    if (paths.length === 0) return;
    await this.enqueueManifest(async () => {
      const dir = path.join(root, KNOWLEDGE_DIR);
      const manifestPath = path.join(dir, "manifest.json");
      const manifest = parseKnowledgeManifest(await readIfExists(manifestPath));
      if (!manifest || manifest.version < 2) return;
      const byRel = new Map(manifest.sources.map((source) => [source.rel, source]));
      for (const file of paths) {
        const info = await statIfExists(file);
        const rel = this.sourceRel(root, file);
        if (!info || !rel) continue;
        byRel.set(rel, { rel, size: info.bytes, mtimeMs: info.mtimeMs });
      }
      manifest.sources = [...byRel.values()].sort((a, b) => a.rel.localeCompare(b.rel));
      await writeAtomic(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    });
  }

  private postKnowledgeJob(
    jobId: string,
    stage: "scanning" | "summarizing" | "writing" | "done" | "error",
    message?: string,
  ): void {
    this.options.post({
      type: "knowledgeJob",
      jobId,
      stage,
      ...(message ? { message } : {}),
    });
  }

  private async buildState(): Promise<MemoryStateUi> {
    const files = await this.discover();
    const ui = (
      await Promise.all(
        files.map(async (file) => {
          if (!file.exists) return this.placeholderUi(file);
          return (await this.buildFileUi(file)) ?? this.placeholderUi(file);
        }),
      )
    ).filter((file): file is MemoryFileUi => file !== null);
    const globalPrimary = ui.find((f) => f.scope === "global" && f.role === "primary")?.path ?? null;
    const projectPrimary = ui.find((f) => f.scope === "project" && f.role === "primary")?.path ?? null;
    return {
      home: this.home(),
      cwd: this.options.getCwd(),
      workspaceRoots: this.options.getWorkspaceRoots(),
      files: ui,
      globalPrimary,
      projectPrimary,
      knowledge: await this.knowledgeState(),
    };
  }

  private async discover(): Promise<DiscoveredMemoryFile[]> {
    if (this.discovered.length > 0) return this.discovered;
    this.discovered = await discoverMemoryFiles({
      cwd: this.options.getCwd(),
      workspaceRoots: this.options.getWorkspaceRoots(),
      contextFileName: this.options.getContextFileName(),
      ...(this.options.home ? { home: this.options.home } : {}),
    });
    return this.discovered;
  }

  private async buildFileUi(file: DiscoveredMemoryFile): Promise<MemoryFileUi | null> {
    if (!file.exists) return this.placeholderUi(file);
    const [content, info] = await Promise.all([readIfExists(file.path), statIfExists(file.path)]);
    if (content === null) return this.placeholderUi(file);
    const hash = sha256(content);
    const cached = this.tokenCache.get(file.path);
    const tokens = cached?.hash === hash ? cached.tokens : estimateTokens(content);
    if (cached?.hash !== hash) this.tokenCache.set(file.path, { hash, tokens });
    return {
      path: file.path,
      displayPath: file.displayPath,
      scope: file.scope,
      role: file.role,
      exists: true,
      editable: file.editable,
      injected: file.injected,
      bytes: Buffer.byteLength(content, "utf8"),
      tokens,
      updatedAt: info?.mtimeMs ?? null,
      hash,
      facts: parseFacts(content).map((fact) => ({ id: fact.id, text: fact.text })),
    };
  }

  private placeholderUi(file: DiscoveredMemoryFile): MemoryFileUi {
    return {
      path: file.path,
      displayPath: file.displayPath,
      scope: file.scope,
      role: file.role,
      exists: false,
      editable: file.editable,
      injected: false,
      bytes: 0,
      tokens: 0,
      updatedAt: null,
      hash: null,
      facts: [],
    };
  }

  private async resolveTarget(file: string): Promise<DiscoveredMemoryFile | null> {
    const resolved = path.resolve(file);
    const files = await this.discover();
    const key = process.platform === "win32" ? resolved.toLowerCase() : resolved;
    return (
      files.find((entry) => {
        const p = process.platform === "win32" ? entry.path.toLowerCase() : entry.path;
        return p === key;
      }) ?? null
    );
  }

  /**
   * New facts go to the dedicated `memories.md` file for the requested scope,
   * never to AGENTS.md / IFLOW.md. Those remain project context files whose
   * marker sections are still read for compatibility (deprecated), but new
   * writes must land in `~/.iflow/memories.md` or `<root>/.iflow/memories.md`.
   * Discovery always exposes both files, so there is deliberately no fallback
   * to the `contextFileName` primary here.
   */
  private async primaryTarget(scope: MemoryScope): Promise<DiscoveredMemoryFile | null> {
    const files = await this.discover();
    return (
      files.find(
        (f) =>
          f.scope === scope &&
          path.basename(f.path) === GLOBAL_MEMORIES_FILE_NAME &&
          f.editable,
      ) ?? null
    );
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.writeChain.then(task, task);
    // Keep the chain alive regardless of this task's outcome while letting the
    // caller observe the task's own result/rejection.
    this.writeChain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private enqueueManifest<T>(task: () => Promise<T>): Promise<T> {
    const run = this.manifestChain.then(task, task);
    this.manifestChain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private postSaveError(file: string, error: string, requestId?: number): void {
    this.options.post({
      type: "memorySaved",
      path: file,
      ok: false,
      error,
      ...(requestId !== undefined ? { requestId } : {}),
    });
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
