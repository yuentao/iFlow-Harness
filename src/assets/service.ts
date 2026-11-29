import { Dirent } from "node:fs";
import { readdir, rm } from "node:fs/promises";
import path from "node:path";
import * as vscode from "vscode";
import type {
  AssetKind,
  AssetScope,
  AssetUi,
  AssetsStateUi,
  HostToWebview,
} from "../../shared/messages.js";
import { parseCommandToml } from "../../shared/asset-toml.js";
import {
  frontmatterValue as firstScalar,
  isSkillRelativePath,
  parseFrontmatter,
  readSkillDescriptor,
  skillFilePath,
  skillRoots,
  withSkillVisibility,
} from "../../shared/skill-scan.js";
import {
  displayPathFor,
  isWithin,
  memoryHome,
  readIfExists,
  sha256,
  statIfExists,
  writeAtomic,
} from "../memory/files.js";

/**
 * F4 host-side manager for the CLI's user-level assets (custom slash
 * commands, subagent definitions, skills). Directory/scan semantics mirror the
 * bundle-probed loaders (CLI 0.5.19, see shared/messages.ts#AssetUi contract
 * comment): commands recursive `** /*.{md,toml}` (name = rel path minus ext,
 * ":"-joined), agents TOP-LEVEL *.md, skills one-level `<dir>/SKILL.md` with
 * global winning over project by name.
 *
 * Write discipline (same as MemoryService): every write goes through one
 * promise chain; saves echo the sha256 the card read and refuse on mismatch;
 * only paths that resolve inside the six asset roots AND match the per-kind
 * file structure are writable — the WebView never gets an arbitrary
 * absolute path accepted, and neither does createAsset (the host builds the
 * path from validated kind/scope/name).
 */

export interface AssetsServiceOptions {
  log: { info(message: string): void; warn(message: string): void };
  /** Test hook: override the hardcoded `~/.iflow` home. */
  home?: string;
  getCwd: () => string | null;
  getWorkspaceRoots: () => string[];
  post: (message: HostToWebview) => void;
}

/** createAsset name rule: kebab/underscore/digit safe, no path chars. */
const ASSET_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const COMMAND_SCAN_CAP = 200;
const COMMAND_MAX_DEPTH = 8;

/** Frontmatter parsing, scalar lookup and all skill scan/visibility semantics
 * are single-sourced in `shared/skill-scan.ts` (imported above). The CLI's zod
 * validation stays authoritative; a misread only decorates a card. */

/** allowed-tools/tools: comma string or YAML list; `["*"]` passes through. */
function toolsList(meta: Record<string, string[]>): string[] | null {
  for (const key of ["allowed-tools", "tools", "allowedTools"]) {
    const values = meta[key];
    if (!values) continue;
    const items = values.flatMap((v) => v.split(","))
      .map((v) => v.trim())
      .filter((v) => v !== "");
    if (items.length > 0) return items;
  }
  return null;
}

/** Command .md fallback: first `#` heading as description (CLI's l2u rule). */
function headingDescription(body: string): string | null {
  for (const line of body.split("\n")) {
    const match = /^#+\s+(.*\S)\s*$/.exec(line);
    if (match) return match[1]!.trim();
  }
  return null;
}

export class AssetsService {
  private disposed = false;
  private writeChain: Promise<void> = Promise.resolve();

  constructor(private readonly options: AssetsServiceOptions) {}

  private home(): string {
    return this.options.home ?? memoryHome();
  }

  dispose(): void {
    this.disposed = true;
  }

  /** The six roots the CLI scans (probed bundle joins): global per kind +
   * project per kind hung off the session cwd (CLI projectRoot). */
  private assetRoots(): Array<{ kind: AssetKind; scope: AssetScope; dir: string }> {
    const home = this.home();
    const cwd = this.options.getCwd();
    // Skill roots come from the shared descriptor table — never rebuilt here.
    const skillDirs = new Map(skillRoots(home, cwd).map((root) => [root.scope, root.dir]));
    const roots: Array<{ kind: AssetKind; scope: AssetScope; dir: string }> = [
      { kind: "command", scope: "global", dir: path.join(home, "commands") },
      { kind: "agent", scope: "global", dir: path.join(home, "agents") },
      { kind: "skill", scope: "global", dir: skillDirs.get("global")! },
    ];
    if (cwd) {
      const dot = path.join(cwd, ".iflow");
      roots.push(
        { kind: "command", scope: "project", dir: path.join(dot, "commands") },
        { kind: "agent", scope: "project", dir: path.join(dot, "agents") },
        { kind: "skill", scope: "project", dir: skillDirs.get("project")! },
      );
    }
    return roots;
  }

  private enqueue(action: () => Promise<void>): Promise<void> {
    const run = this.writeChain.then(action, action);
    // Keep the chain alive regardless of this task's outcome while letting
    // the caller observe the task's own result/rejection.
    this.writeChain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private postError(message: string): void {
    this.options.log.warn(message);
  }

  // -------------------------------------------------------------------------
  // Scanning
  // -------------------------------------------------------------------------

  private listDir(dir: string): Promise<Dirent[]> {
    return readdir(dir, { withFileTypes: true }).catch((error) => {
      if ((error as unknown as { code?: string }).code === "ENOENT") return [];
      throw error;
    });
  }

  private async buildItem(
    kind: AssetKind,
    scope: AssetScope,
    file: string,
    name: string,
  ): Promise<AssetUi> {
    const content = await readIfExists(file);
    const info = await statIfExists(file);
    const text = content ?? "";
    const { meta, body } = parseFrontmatter(text);
    const description =
      kind === "command"
        ? path.extname(file).toLowerCase() === ".toml"
          ? parseCommandToml(text).description
          : firstScalar(meta, ["description"]) ?? headingDescription(body)
        : firstScalar(meta, ["description"]);
    return {
      kind,
      scope,
      name,
      path: file,
      displayPath: displayPathFor(file, this.options.getWorkspaceRoots(), this.home()),
      description,
      tools: kind === "agent" ? toolsList(meta) : null,
      bytes: info?.bytes ?? Buffer.byteLength(text, "utf8"),
      updatedAt: info?.mtimeMs ?? null,
      hash: content === null ? null : sha256(content),
      editable: true,
    };
  }

  /** Commands: recursive walk, cap-bounded; name = rel path minus extension
   * with segments ":"-joined (CLI FileCommandLoader rule). Symlinked
   * directories are NOT followed (the CLI glob uses follow:true — a cyclic
   * symlink chain would loop the scan, so we stay conservative). */
  private async scanCommands(root: { kind: AssetKind; scope: AssetScope; dir: string }): Promise<AssetUi[]> {
    const items: AssetUi[] = [];
    const stack: Array<{ dir: string; rel: string; depth: number }> = [{ dir: root.dir, rel: "", depth: 0 }];
    while (stack.length > 0 && items.length < COMMAND_SCAN_CAP) {
      const current = stack.pop()!;
      let entries: Dirent[];
      try {
        entries = await this.listDir(current.dir);
      } catch (error) {
        this.postError(`assets scan: ${current.dir}: ${(error as Error).message}`);
        continue;
      }
      for (const entry of entries) {
        const child = path.join(current.dir, entry.name);
        if (entry.isDirectory()) {
          if (current.depth + 1 <= COMMAND_MAX_DEPTH) {
            stack.push({ dir: child, rel: path.join(current.rel, entry.name), depth: current.depth + 1 });
          }
          continue;
        }
        if (!entry.isFile()) continue;
        const ext = path.extname(entry.name).toLowerCase();
        if (ext !== ".md" && ext !== ".toml") continue;
        const relName = path.join(current.rel, entry.name);
        const withoutExt = relName.slice(0, relName.length - ext.length);
        const name = withoutExt
          .split(path.sep)
          .map((segment) => segment.replaceAll(":", "_"))
          .join(":");
        items.push(await this.buildItem(root.kind, root.scope, child, name));
        if (items.length >= COMMAND_SCAN_CAP) break;
      }
    }
    return items.sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Agents: TOP-LEVEL *.md only (AgentScanner scanDirectory, non-recursive).
   * CLI skips files missing agent-type/name frontmatter — mirrored. */
  private async scanAgents(root: { kind: AssetKind; scope: AssetScope; dir: string }): Promise<AssetUi[]> {
    const entries = await this.listDir(root.dir);
    const items: AssetUi[] = [];
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      if (!entry.name.endsWith(".md")) continue;
      const file = path.join(root.dir, entry.name);
      const content = await readIfExists(file);
      if (content === null) continue;
      const { meta } = parseFrontmatter(content);
      const agentName = firstScalar(meta, ["agent-type", "name", "agentType", "Name"]);
      if (!agentName) continue; // CLI: `missing agent-type or name …` → skipped
      items.push(await this.buildItem(root.kind, root.scope, file, entry.name.slice(0, -3)));
    }
    return items.sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Skills: one level deep `<dir>/SKILL.md` across all skill roots. The CLI
   * requires a frontmatter `name` (missing → skipped), and a project copy
   * whose FRONTMATTER name matches a loaded global one is NOT loaded. Both
   * rules come from `shared/skill-scan.ts` — the same function `/skill`
   * resolution uses — so a card and a `/skill` call can never disagree about
   * whether a given SKILL.md is visible. */
  private async scanSkills(roots: readonly { kind: AssetKind; scope: AssetScope; dir: string }[]): Promise<AssetUi[]> {
    const discovered: Array<{ item: AssetUi; name: string | null }> = [];
    for (const root of roots) {
      const entries = await this.listDir(root.dir);
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const skillFile = skillFilePath(root.dir, entry.name);
        const content = await readIfExists(skillFile);
        if (content === null) continue;
        const descriptor = readSkillDescriptor(content);
        if (!descriptor.enabled) continue; // CLI: missing 'name' → not loaded
        const item = await this.buildItem(root.kind, root.scope, skillFile, entry.name);
        discovered.push({ item, name: descriptor.name });
      }
    }
    const candidates = discovered.map(({ item, name }) => ({ item, scope: item.scope, name }));
    return withSkillVisibility(candidates)
      .map((decision) => ({
        ...decision.item.item,
        ...(decision.visibility === "shadowed" ? { shadowed: true } : {}),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private async scanAll(): Promise<AssetsStateUi> {
    const roots = this.assetRoots();
    const commands: AssetUi[] = [];
    const agents: AssetUi[] = [];
    for (const root of roots) {
      if (root.kind === "command") commands.push(...(await this.scanCommands(root)));
      else if (root.kind === "agent") agents.push(...(await this.scanAgents(root)));
    }
    const skills = await this.scanSkills(roots.filter((root) => root.kind === "skill"));
    return {
      home: this.home(),
      cwd: this.options.getCwd(),
      workspaceRoots: this.options.getWorkspaceRoots(),
      commands,
      agents,
      skills,
    };
  }

  async sendState(requestId?: number): Promise<void> {
    try {
      const state = await this.scanAll();
      if (this.disposed) return;
      this.options.post({ type: "assetsState", ...(requestId !== undefined ? { requestId } : {}), state });
    } catch (error) {
      if (this.disposed) return;
      this.options.post({
        type: "assetsState",
        ...(requestId !== undefined ? { requestId } : {}),
        state: {
          home: this.home(),
          cwd: this.options.getCwd(),
          workspaceRoots: this.options.getWorkspaceRoots(),
          commands: [],
          agents: [],
          skills: [],
          error: messageOf(error),
        },
      });
    }
  }

  // -------------------------------------------------------------------------
  // Path resolution (the write/read boundary)
  // -------------------------------------------------------------------------

  /** Resolve a WebView-supplied path to a writable asset target: it must sit
   * inside one of the six roots AND match that kind's file structure
   * (command .md/.toml at any depth; agent top-level .md; skill one-level
   * `<dir>/SKILL.md`). Anything else is refused — the WebView
   * never gets an arbitrary absolute path accepted. */
  private async resolveTarget(file: string): Promise<
    { kind: AssetKind; scope: AssetScope; path: string } | null
  > {
    for (const root of this.assetRoots()) {
      if (!isWithin(root.dir, file)) continue;
      const rel = path.relative(root.dir, file);
      if (!rel || rel === ".") continue;
      const ext = path.extname(file).toLowerCase();
      switch (root.kind) {
        case "command":
          if (ext === ".md" || ext === ".toml") return { kind: "command", scope: root.scope, path: file };
          continue;
        case "agent":
          if (ext === ".md" && !path.dirname(rel)) return { kind: "agent", scope: root.scope, path: file };
          continue;
        case "skill": {
          if (isSkillRelativePath(rel)) return { kind: "skill", scope: root.scope, path: file };
          continue;
        }
      }
    }
    return null;
  }

  // -------------------------------------------------------------------------
  // Read / write / delete
  // -------------------------------------------------------------------------

  async readFile(file: string, requestId?: number): Promise<void> {
    const target = await this.resolveTarget(file);
    if (!target) {
      this.options.post({
        type: "assetContent",
        path: file,
        content: "",
        hash: null,
        error: vscode.l10n.t("这个位置的文件不能在这里编辑（只支持命令、子代理、技能文件）"),
        ...(requestId !== undefined ? { requestId } : {}),
      });
      return;
    }
    try {
      const content = await readIfExists(target.path);
      this.options.post({
        type: "assetContent",
        path: target.path,
        content: content ?? "",
        hash: content === null ? null : sha256(content),
        // Only .toml commands have a structured view. Absent on .md / agents /
        // skills so the webview honestly falls back to the raw body.
        ...(target.kind === "command" && target.path.toLowerCase().endsWith(".toml")
          ? { fields: parseCommandToml(content ?? "") }
          : {}),
        ...(requestId !== undefined ? { requestId } : {}),
      });
    } catch (error) {
      this.options.post({
        type: "assetContent",
        path: file,
        content: "",
        hash: null,
        error: messageOf(error),
        ...(requestId !== undefined ? { requestId } : {}),
      });
    }
  }

  async saveFile(input: {
    path: string;
    content: string;
    expectedHash?: string | null;
    requestId?: number;
  }): Promise<void> {
    const target = await this.resolveTarget(input.path);
    if (!target) {
      this.options.post({
        type: "assetSaved",
        path: input.path,
        ok: false,
        error: vscode.l10n.t("这个位置的文件不能在这里编辑（只支持命令、子代理、技能文件）"),
        ...(input.requestId !== undefined ? { requestId: input.requestId } : {}),
      });
      return;
    }
    await this.enqueue(async () => {
      const current = await readIfExists(target.path);
      const currentHash = current === null ? null : sha256(current);
      if (input.expectedHash !== undefined && input.expectedHash !== currentHash) {
        this.options.post({
          type: "assetSaved",
          path: target.path,
          ok: false,
          conflict: true,
          error: vscode.l10n.t("文件已被其他程序改动，请重新打开后再保存"),
          ...(input.requestId !== undefined ? { requestId: input.requestId } : {}),
        });
        return;
      }
      try {
        await writeAtomic(target.path, input.content);
        this.options.log.info(`asset saved: ${target.path} (${input.content.length} chars)`);
        this.options.post({
          type: "assetSaved",
          path: target.path,
          ok: true,
          ...(input.requestId !== undefined ? { requestId: input.requestId } : {}),
        });
      } catch (error) {
        this.options.post({
          type: "assetSaved",
          path: target.path,
          ok: false,
          error: messageOf(error),
          ...(input.requestId !== undefined ? { requestId: input.requestId } : {}),
        });
      }
    });
  }

  /** Create a new asset file. The HOST builds the path from validated
   * kind/scope/name — a client-supplied new path is never trusted. An
   * existing target returns conflict (never silently overwrites). */
  async createFile(input: {
    kind: AssetKind;
    scope: AssetScope;
    name: string;
    content: string;
    requestId?: number;
  }): Promise<void> {
    const reply = (ok: boolean, extra: Record<string, unknown>) =>
      this.options.post({
        type: "assetSaved",
        path: String(extra.path ?? ""),
        ok,
        ...(extra.error !== undefined ? { error: String(extra.error) } : {}),
        ...(extra.conflict !== undefined ? { conflict: true } : {}),
        ...(input.requestId !== undefined ? { requestId: input.requestId } : {}),
      });
    if (!ASSET_NAME_RE.test(input.name)) {
      reply(false, { error: vscode.l10n.t("名称只能用字母、数字、- 和 _，并且要以字母或数字开头") });
      return;
    }
    const root = this.assetRoots().find(
      (candidate) => candidate.kind === input.kind && candidate.scope === input.scope,
    );
    if (!root) {
      reply(false, { error: vscode.l10n.t("没有打开的项目会话，无法创建项目级资产") });
      return;
    }
    const file =
      input.kind === "skill"
        ? skillFilePath(root.dir, input.name)
        : path.join(root.dir, `${input.name}.md`);
    await this.enqueue(async () => {
      const current = await readIfExists(file);
      if (current !== null) {
        reply(false, { path: file, conflict: true, error: vscode.l10n.t("已有同名资产，请直接编辑已有的那个") });
        return;
      }
      try {
        await writeAtomic(file, input.content);
        this.options.log.info(`asset created: ${file} (${input.content.length} chars)`);
        reply(true, { path: file });
      } catch (error) {
        reply(false, { path: file, error: messageOf(error) });
      }
    });
  }

  async deleteFile(file: string, requestId?: number): Promise<void> {
    const target = await this.resolveTarget(file);
    if (!target) {
      this.options.post({
        type: "assetDeleted",
        path: file,
        ok: false,
        error: vscode.l10n.t("这个位置的文件不能在这里编辑（只支持命令、子代理、技能文件）"),
        ...(requestId !== undefined ? { requestId } : {}),
      });
      return;
    }
    await this.enqueue(async () => {
      try {
        await rm(target.path);
        // Skills: drop the skill directory when it ends up empty (SKILL.md
        // was its only entry). A non-empty dir (scripts/references) stays.
        if (target.kind === "skill") {
          // Drop the skill directory only when it has become empty — a skill
          // carrying scripts/references must keep its siblings (never recurse
          // into a non-empty skill dir).
          const parent = path.dirname(target.path);
          const remaining = await readdir(parent, { withFileTypes: true }).catch(() => null);
          if (remaining && remaining.length === 0) await rm(parent, { recursive: true });
        }
        this.options.log.info(`asset deleted: ${target.path}`);
        this.options.post({
          type: "assetDeleted",
          path: target.path,
          ok: true,
          ...(requestId !== undefined ? { requestId } : {}),
        });
      } catch (error) {
        this.options.post({
          type: "assetDeleted",
          path: file,
          ok: false,
          error: messageOf(error),
          ...(requestId !== undefined ? { requestId } : {}),
        });
      }
    });
  }
}

function messageOf(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return vscode.l10n.t("错误：{0}", text);
}
