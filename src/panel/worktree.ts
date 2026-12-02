/**
 * Super Agent — git worktree 隔离（Extension Host only）。worktree 操作本身零 vscode
 * 依赖；唯一的例外是托管块「仅差异」判定复用了 `src/memory/init-index.ts` 的写块原语
 * （该模块经 vscode.l10n 做本地化），保证判定与宿主写块共用同一套标记。
 *
 * 每个子会话一个独立的 git worktree：分支独立、目录独立，因此多个子会话同时
 * 改同一批文件时不会互相踩踏（这正是用户要求的「防止会话之间操作文件导致
 * 冲突」）。
 *
 * 取自 Orca 的 worktree 模型（https://www.onorca.dev/docs/model/worktrees），
 * 但按本项目的边界做了四处调整：
 *  1. worktree **不放在主仓内**：CLI 的层级记忆加载器从子会话 cwd 向上收集
 *     AGENTS.md / IFLOW.md，worktree 落在主仓内时，主仓根那份会被当成「祖先
 *     记忆」再注入一次（与 worktree 自己 checkout 出来的那份重复，实测每次
 *     请求多付 3.6 万 token）。落点按优先级挑：① 主仓外的兄弟目录
 *     `<repo>-super-worktrees/`；② CLI 全局目录下的 per-repo 子树
 *     `~/.iflow/super/worktrees/<repoKey>/`（CLI 的记忆遍历在全局目录处停止，
 *     祖先链上不可能再有记忆文件）；③ 主仓内旧位置（最后兜底，会重复注入，
 *     生产路径为此记明确 warning）。详见 `resolveSuperWorktreeRoot`。
 *     主仓内那棵子树（`dirs` / `attachments` / 遗留 worktree）仍通过仓库本地
 *     `.git/info/exclude` 排除（见 `ensureSuperIsolationIgnored`），因此主仓库
 *     的 `git status` 不会被它弄脏，也不会被 `git add -A` 带进提交。
 *  2. 清理时**不静默删分支**：分支上还有未合并的提交时，删除 worktree 但保留
 *     分支，并把「有 N 个分支待审」交回用户（Orca 的 “Review N Branches”）。
 *  3. 非 git 仓库降级为一个独立空目录 —— 隔离强度只有「目录隔离」，看板与
 *     汇报都会如实标注，不谎称有版本隔离。
 *  4. worktree 建好后立刻预置自己的依赖目录（按项目清单探测 node_modules /
 *     .venv / vendor 等，硬链接树，见 `presetWorktreeDependencies`）—— 子会话
 *     在其中用项目自己的工具链装依赖只会重装自己这份，顺链接清空主工作区
 *     依赖的事故从结构上不可能再发生。
 *
 * 已知限制（诚实声明）：worktree 只包含**已提交**的内容。主仓库里未提交的
 * 改动与未跟踪文件对子会话不可见。
 *
 * 所有 git 调用都是异步 execFile + 超时（AGENTS.md 陷阱 #18：绝不在扩展宿主
 * 里同步阻塞）。
 */

import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { execFile as execFileCb } from "node:child_process";
import { promisify } from "node:util";
import { existsSync } from "node:fs";
import type { Dirent, Stats } from "node:fs";
import {
  appendFile,
  chmod,
  link,
  lstat,
  mkdir,
  readFile,
  readdir,
  readlink,
  realpath,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
// 托管块的唯一事实来源在 init-index.ts（宿主写块就走 setManagedIndexBlock）。
// 这里直接复用同一套标记与读写原语，避免另起一套常量导致两边判定漂移。
import {
  INDEX_MANAGED_START,
  readManagedIndexPointers,
  setManagedIndexBlock,
} from "../memory/init-index.js";
import { IFLOW_GIT_IDENTITY_ENV } from "../../shared/super-git-identity.js";

const execFileAsync = promisify(execFileCb);

/** 单条 git 命令的默认超时（只读探测、提交、合并等，都是秒级操作）。 */
const GIT_TIMEOUT_MS = 30_000;
const GIT_MAX_BUFFER = 16 * 1024 * 1024;

/**
 * `git worktree add` 单独的超时。
 *
 * 它是唯一会把整棵工作树写进磁盘的命令：大仓库 + 并发 checkout + 杀软扫描，
 * 30s 是**能跑完**的常见耗时而不是天花板，共用 30s 会把「慢」误判成「坏」。
 * 更长的超时只影响卡死场景的报错延迟，不影响正常路径。
 */
export const WORKTREE_CREATE_TIMEOUT_MS = 120_000;

/**
 * worktree 创建失败后的重试退避（毫秒），共 3 次尝试 = 首次 + 2 次重试。
 *
 * 首次失败多半是瞬时冲突（并发 checkout / 杀软刚锁住刚建的目录 / 索引写
 * 竞争），隔一点时间再试通常就过去了。
 */
const WORKTREE_CREATE_RETRY_DELAYS_MS = [300, 1_000];

/** worktree 创建的最大尝试次数（首次 + 两次重试）。 */
const WORKTREE_CREATE_MAX_ATTEMPTS = 3;

/** worktree 分支的命名空间（与用户的分支隔开，清理时可整体识别）。 */
export const SUPER_BRANCH_PREFIX = "iflow/super/";

// ---------------------------------------------------------------------------
// 纯函数：命名
// ---------------------------------------------------------------------------

/**
 * 把任务标题转成适合当目录名 / 分支名的一段 slug。
 *
 * 保留 Unicode 字母数字与 `-`；其余（空格、标点、路径分隔符）折叠成 `-`；
 * 连续的 `-` 合并；首尾的 `-` 去掉。中文标题原样保留（git 分支名支持
 * UTF-8，目录名在 NTFS / APFS 上也安全），空结果回退为 `task` —— 目录名
 * 另有随机后缀，重名不会真的撞上。
 *
 * 截断到 24 字符：worktree 目录名会出现在它内部每个文件的路径前缀里，
 * Windows 的 260 字符上限（git 默认不开 core.longpaths）很容易被长标题 +
 * 深层源文件撞上，checkout 中途失败会让整个 worktree 建不起来。
 */
export function sanitizeWorktreeName(raw: string): string {
  const slug = raw
    .normalize("NFKD")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return slug.length > 0 ? slug.slice(0, 24) : "task";
}

/** 分支全名。 */
export function superBranchName(slug: string): string {
  return `${SUPER_BRANCH_PREFIX}${slug}`;
}

/** Super Agent 的隔离子树（相对仓库根）。整棵子树都是扩展的临时工作区。 */
const SUPER_ISOLATION_ROOT = path.join(".iflow", "super");

/** 隔离目录：worktree / 非 git 降级目录 / 子会话附件都在项目内的同一棵子树下。 */
export function superIsolationDir(
  repoRoot: string,
  kind: "worktrees" | "dirs" | "attachments",
): string {
  return path.join(repoRoot, SUPER_ISOLATION_ROOT, kind);
}

// ---------------------------------------------------------------------------
// worktree 根位置：默认移到主仓之外的兄弟目录，避免祖先 AGENTS.md 重复注入
// ---------------------------------------------------------------------------

/**
 * CLI 的全局目录（`os.homedir()/.iflow`）。
 *
 * 硬编码 homedir 是**实测**的：CLI 的记忆加载器用 `os.homedir()` 拼全局目录，
 * **不认 IFLOW_HOME**（认 IFLOW_HOME 的是 `Tn()`，那是 `save_memory` 走的另一条
 * 路径）。扩展侧必须跟它对齐，否则两边说的不是同一个目录。
 */
export function superGlobalDir(): string {
  return path.join(os.homedir(), ".iflow");
}

/**
 * 新的 worktree 根（主仓之外的兄弟目录）。
 *
 * 机制（bundle 静态实测 CLI 0.5.19）：子会话 cwd 落在 worktree 里时，CLI 记忆
 * 加载器从 cwd 向上收集 AGENTS.md / IFLOW.md。旧实现把 worktree 放进主仓的
 * `.iflow/super/worktrees/`，于是主仓根的 AGENTS.md（祖先 additional）与
 * worktree 自带那份（内容相同、相对路径标签不同）被去重逻辑当成两份都注入，
 * 白白多耗数万 tokens。挪到主仓外的兄弟目录后，祖先链上没有主仓那份，只注入
 * worktree 自己那份。
 */
export function externalSuperWorktreeRoot(repoRoot: string): string {
  return path.join(path.dirname(repoRoot), `${path.basename(repoRoot)}-super-worktrees`);
}

/**
 * per-repo 的键：仓库 basename 的 slug + 绝对路径的短哈希。
 *
 * 必须**按仓库再分一层**：全局目录是所有仓库共用的。共用一个根的话，残留清扫
 * / 残留统计（`superWorktreeRoots` → `listResidueItems`）会把别的仓库的 worktree
 * 当成自己的残留，甚至允许用户把它当残留丢弃 —— 那是别的仓库未合并的工作。
 * 哈希让同名仓库（`a/api` 与 `b/api`）也彻底分开。
 */
export function superRepoKey(repoRoot: string): string {
  const resolved = path.resolve(repoRoot);
  const base = sanitizeWorktreeName(path.basename(resolved));
  const hash = createHash("sha1").update(resolved).digest("hex").slice(0, 8);
  return `${base}-${hash}`;
}

/**
 * 回退落点：CLI 全局目录下的 per-repo 子树（`~/.iflow/super/worktrees/<repoKey>`）。
 *
 * 为什么落在全局目录里（而不是主仓内）：CLI 的层级记忆遍历**在全局目录处停止**
 * —— bundle 实证 CLI 0.5.19：遍历条件是 `p !== join(homedir, ".iflow")`。于是
 * 这条链上不可能再命中任何祖先记忆文件，主仓那份 AGENTS.md 也就不会被第二次
 * 注入（全局那份 `~/.iflow/AGENTS.md` 是被单独读入的，只读一次）。
 *
 * 为什么不用系统临时目录：那里会被系统的「临时文件清理」扫掉，子会话未合并的
 * 工作可能凭空消失。全局目录不会。
 */
export function homeSuperWorktreeRoot(
  repoRoot: string,
  globalDir: string = superGlobalDir(),
): string {
  return path.join(globalDir, "super", "worktrees", superRepoKey(repoRoot));
}

/** fs 探测注入口（单测注入假实现，生产走 existsSync）。 */
export interface SuperWorktreeRootProbe {
  exists: (candidate: string) => boolean;
}

const DEFAULT_SUPER_WORKTREE_PROBE: SuperWorktreeRootProbe = {
  exists: (candidate) => existsSync(candidate),
};

/** 安全检查的可调参数。 */
export interface SuperWorktreeRootSafetyOptions {
  /**
   * CLI 的层级记忆遍历在此目录**停止**（该目录本身与它的祖先都不再检查）。
   *
   * bundle 实证（CLI 0.5.19）：遍历条件是 `p !== join(homedir, ".iflow")` ——
   * 全局目录是记忆遍历的终点；里面的 AGENTS.md 作为「全局记忆」被单独读入，
   * 不会被祖先遍历再读一遍。
   */
  memoryStopAt?: string;
}

/**
 * 纯函数：从新根的父目录一路向上走到盘根，检查每一层是否会让 CLI 记忆加载器
 * 多注入一份祖先记忆 —— AGENTS.md / IFLOW.md 文件，或 .git 目录（会让项目根
 * 判定再扩一层）。任一层命中即判为不安全。
 *
 * `memoryStopAt` 到达后**终止记忆文件探测**（bundle 实证 CLI `jva` 的循环条件
 * `p !== join(homedir, ".iflow")`：到达全局目录就退出循环，不是「跳过这一层、
 * 继续检查祖先」）。停止点上方的记忆文件不在 CLI 遍历范围内；`.git` 的探测
 * 则始终走到盘根，因为项目根判定走的是另一条路径，不受记忆遍历停止点约束。
 */
export function isSuperWorktreeRootSafeAt(
  root: string,
  probe: SuperWorktreeRootProbe,
  options: SuperWorktreeRootSafetyOptions = {},
): boolean {
  let dir = path.dirname(root);
  const drive = path.parse(dir).root;
  const stopAt = options.memoryStopAt ? path.resolve(options.memoryStopAt) : null;
  // 一旦走到停止点，其后所有祖先的记忆文件都不在 CLI 的遍历范围内 —— 必须
  // 一次性关掉，不能只跳过停止点那一层（否则停止点父层的 AGENTS.md 会被误判
  // 为不安全，回退主仓内，双份注入的 bug 又回来了）。
  let memoryCheckActive = true;
  for (;;) {
    if (
      memoryCheckActive &&
      (probe.exists(path.join(dir, "AGENTS.md")) ||
        probe.exists(path.join(dir, "IFLOW.md")))
    ) {
      return false;
    }
    if (probe.exists(path.join(dir, ".git"))) return false;
    if (dir === drive) return true;
    const parent = path.dirname(dir);
    if (parent === dir) return true; // POSIX 根目录兜底
    dir = parent;
    if (stopAt !== null && path.resolve(dir) === stopAt) memoryCheckActive = false;
  }
}

/**
 * 纯函数：主仓外兄弟目录的安全检查（祖先链上不能有记忆文件 / `.git` 目录）。
 *
 * 保留这个独立入口是为了不改动既有调用契约；真正的判定逻辑在
 * `isSuperWorktreeRootSafeAt`。
 */
export function isSuperWorktreeRootSafe(
  repoRoot: string,
  probe: SuperWorktreeRootProbe,
): boolean {
  return isSuperWorktreeRootSafeAt(externalSuperWorktreeRoot(repoRoot), probe);
}

/** 落点解析结果。 */
export interface SuperWorktreeRootResolution {
  /** worktree 根目录（子会话 worktree 建在它下面）。 */
  root: string;
  /**
   * 落点是否在**主仓之外**。
   *
   * 主仓内 = 祖先链上必然有主仓根那份 AGENTS.md → CLI 会把它连同 worktree 自己
   * checkout 出来的那份**注入两次**（实测每次请求多付 3.6 万 token）。
   */
  external: boolean;
}

/** 落点解析的可调参数。 */
export interface SuperWorktreeRootOptions extends SuperWorktreeRootSafetyOptions {
  /** CLI 全局目录（默认 `os.homedir()/.iflow`）；单测可注入临时目录。 */
  globalDir?: string;
}

/**
 * 纯函数：按优先级挑一个 worktree 根。
 *
 * ① 主仓外的兄弟目录（首选）：离主仓近、用户找得到，祖先链干净时最理想。
 * ② CLI 全局目录下的 per-repo 子树：外部不安全时的回退。CLI 的层级记忆遍历
 *    在全局目录处停止 → 祖先链上不可能再有记忆文件 → 主仓那份不会被重复注入。
 * ③ 主仓内的旧位置：①②都不成立时的最后兜底。**会重复注入祖先记忆**，所以
 *    生产路径必须为此记一条明确 warning（不静默）。
 */
export function resolveSuperWorktreeRoot(
  repoRoot: string,
  probe: SuperWorktreeRootProbe = DEFAULT_SUPER_WORKTREE_PROBE,
  options: SuperWorktreeRootOptions = {},
): SuperWorktreeRootResolution {
  const globalDir = options.globalDir ?? superGlobalDir();
  const external = externalSuperWorktreeRoot(repoRoot);
  if (isSuperWorktreeRootSafeAt(external, probe, options)) {
    return { root: external, external: true };
  }
  const home = homeSuperWorktreeRoot(repoRoot, globalDir);
  if (
    isSuperWorktreeRootSafeAt(home, probe, {
      ...options,
      memoryStopAt: options.memoryStopAt ?? globalDir,
    })
  ) {
    return { root: home, external: true };
  }
  return { root: superIsolationDir(repoRoot, "worktrees"), external: false };
}

const warnedSuperWorktreeRoots = new Set<string>();

/**
 * 仅测试用：覆盖 `superWorktreeRoot` 的解析结果（生产代码永不调用）。
 *
 * 测试仓库常建在 `os.tmpdir()` 的子目录里，其祖先（工作区里的 `.git`、
 * `~/.iflow/AGENTS.md` 等）会让 `resolveSuperWorktreeRoot` 回退到真实的
 * `~/.iflow/super/worktrees/<repoKey>` —— 每跑一次测试就在用户 homedir 下
 * 留一组无界增长的目录。注入把落点改到 `mkdtempSync` 临时根，测试结束由
 * `afterAll` 传 `null` 恢复，生产默认行为完全不变。
 *
 * 用函数而不是固定路径：不同测试仓库可映射到临时根下的不同子目录，避免
 * 同一轮测试里 slug / unique 撞名；个别用例也可按 repoRoot 决定是否覆盖。
 */
export type SuperWorktreeRootTestOverride = (repoRoot: string) => string;
let testSuperWorktreeRootOverride: SuperWorktreeRootTestOverride | null = null;

/** 仅供测试：安装 / 恢复（`null`）worktree 根覆盖。 */
export function setSuperWorktreeRootForTests(
  override: SuperWorktreeRootTestOverride | null,
): void {
  testSuperWorktreeRootOverride = override;
}

/** 生产用：解析 worktree 根；回退到主仓内时记一条清晰 warning（不静默）。 */
export function superWorktreeRoot(repoRoot: string): string {
  const override = testSuperWorktreeRootOverride?.(repoRoot);
  if (override !== undefined) return override;
  const { root, external } = resolveSuperWorktreeRoot(repoRoot);
  if (!external && !warnedSuperWorktreeRoots.has(repoRoot)) {
    warnedSuperWorktreeRoots.add(repoRoot);
    console.warn(
      `super agent: worktree 根回退到主仓内 ${root}（` +
        `主仓外兄弟目录与全局目录都不安全：祖先链含 AGENTS.md / IFLOW.md 或 .git 目录；` +
        `子会话会重复注入主仓那份 AGENTS.md，每次模型请求多付数万 token）`,
    );
  }
  return root;
}

/**
 * 需要扫描的 worktree 根集合：当前根 + 其它可能残留 worktree 的落点。
 *
 * 迁移期主仓内可能还留着旧位置建的 worktree；清扫 / 统计 / 全量清空必须同时
 * 覆盖各处，否则旧 worktree 变成无人认领的孤儿。各落点之间按路径去重
 * （回退场景下两者相同，只扫一次）。
 */
export function superWorktreeRoots(repoRoot: string): string[] {
  const current = superWorktreeRoot(repoRoot);
  // 测试注入生效时，homedir 根已被替换成临时根 —— 扫描集合里不能再保留真实
  // homedir 落点，否则残留清扫 / 统计仍会去读用户的 `~/.iflow/super/worktrees`。
  const home = testSuperWorktreeRootOverride?.(repoRoot) === undefined
    ? [homeSuperWorktreeRoot(repoRoot)]
    : [];
  const roots = [
    current,
    externalSuperWorktreeRoot(repoRoot),
    ...home,
    superIsolationDir(repoRoot, "worktrees"),
  ];
  return [...new Set(roots)];
}

/**
 * 把隔离子树写进仓库的本地 exclude（`.git/info/exclude`）。
 *
 * 不写 `.gitignore`：那会改动用户受版本控制的文件。exclude 是纯本地元数据，
 * 效果相同且可逆 —— 隔离子树绝不能出现在 `git status` 里（自动合并只在干净
 * 工作区上执行，见 `inspectWorkingTree`），也不能被 `git add -A` 带进提交。
 *
 * exclude 的匹配基准是**仓库根**而不是调用方的 cwd：工作区是仓库子目录时，
 * 条目必须是 `pkg/.iflow/super/` 这种相对仓库根的写法。
 *
 * 非 git 仓库 / git 不可用时静默跳过：目录隔离本来就没有版本语义。
 */
export async function ensureSuperIsolationIgnored(repoRoot: string): Promise<void> {
  let excludePath: string;
  let pattern: string;
  try {
    const [exclude, top] = await Promise.all([
      git(repoRoot, ["rev-parse", "--git-path", "info/exclude"]),
      git(repoRoot, ["rev-parse", "--show-toplevel"]),
    ]);
    const relativeExclude = exclude.stdout.trim();
    const topLevel = top.stdout.trim();
    if (!relativeExclude || !topLevel) return;
    excludePath = path.resolve(repoRoot, relativeExclude);
    // git 给的是 **realpath** 形式（macOS 的 `/var` → `/private/var`、Windows
    // 目录联接会被解析成目标路径），而 repoRoot 可能还是链接形式。两侧都先
    // 归一，否则 path.relative 会返回一条以 `..` 开头的「逃出仓库根」的路径，
    // 下面的守卫直接 return —— exclude 一个字都没写，主工作区被弄脏。
    const topLevelReal = await realPathOrLexical(topLevel);
    const isolationReal = await realPathOrLexical(path.join(repoRoot, SUPER_ISOLATION_ROOT));
    const relativeRoot = path.relative(topLevelReal, isolationReal);
    if (
      !relativeRoot ||
      relativeRoot.startsWith("..") ||
      path.isAbsolute(relativeRoot)
    ) {
      return;
    }
    pattern = `${relativeRoot.replace(/\\/g, "/")}/`;
  } catch {
    return;
  }
  const key = `${excludePath}\n${pattern}`;
  const previous = pendingSuperIgnore.get(key) ?? Promise.resolve();
  const next = previous.then(() => appendSuperIgnoreOnce(excludePath, pattern, key));
  pendingSuperIgnore.set(key, next.then(() => undefined, () => undefined));
  await next;
}

/** 一次幂等的 exclude 追加；同一目标在进程内只做一次读 / 写。 */
async function appendSuperIgnoreOnce(excludePath: string, pattern: string, key: string): Promise<void> {
  if (superIgnoreWritten.has(key)) return;
  try {
    const current = await readFile(excludePath, "utf8").catch(() => "");
    const lines = current.split(/\r?\n/).map((line) => line.trim());
    if (lines.includes(pattern)) {
      superIgnoreWritten.add(key);
      return;
    }
    const separator = current.length > 0 && !current.endsWith("\n") ? "\n" : "";
    await mkdir(path.dirname(excludePath), { recursive: true });
    await appendFile(excludePath, `${separator}${pattern}\n`, "utf8");
    superIgnoreWritten.add(key);
  } catch {
    // 只读仓库 / 权限问题不阻断委派：工作区变脏只会让自动合并跳过。
  }
}

/** 已经确认写入过 exclude 行的目标（键 = 绝对路径 + pattern）。 */
const superIgnoreWritten = new Set<string>();

/** 同一目标的 exclude 追加串行链（并发 prepare 时不重复读 / 写）。 */
const pendingSuperIgnore = new Map<string, Promise<void>>();

/** worktree 的落盘路径：`<worktreeRoot>/<slug>-<unique>`（根默认在主仓外，见 resolveSuperWorktreeRoot）。 */
export function worktreePathFor(repoRoot: string, slug: string, unique: string): string {
  return path.join(superWorktreeRoot(repoRoot), `${slug}-${unique}`);
}

/** git 在 Windows 上更稳地接受正斜杠路径。 */
function gitPath(p: string): string {
  return path.resolve(p).replace(/\\/g, "/");
}

// ---------------------------------------------------------------------------
// git 操作
// ---------------------------------------------------------------------------

export interface GitRepoProbe {
  isRepo: boolean;
  /** HEAD 的 commit sha（非仓库时为 null）。 */
  head: string | null;
}

/** 判断目录是否在 git 仓库内，并取当前 HEAD。 */
export async function probeGitRepo(repoRoot: string): Promise<GitRepoProbe> {
  try {
    const { stdout } = await git(repoRoot, ["rev-parse", "--is-inside-work-tree"]);
    if (stdout.trim() !== "true") return { isRepo: false, head: null };
  } catch {
    return { isRepo: false, head: null };
  }
  try {
    const { stdout } = await git(repoRoot, ["rev-parse", "HEAD"]);
    return { isRepo: true, head: stdout.trim() || null };
  } catch {
    // 空仓库（还没有任何提交）——仍是仓库，但没有可用起点。
    return { isRepo: true, head: null };
  }
}

// ---------------------------------------------------------------------------
// 依赖预置：让 worktree 自带一份项目依赖目录
// ---------------------------------------------------------------------------
//
// 事故背景：worktree 里没有依赖时，子会话会自己建一个指向主仓 node_modules
// 的目录联接，然后跑 `npm ci` —— `npm ci` 的第一步是删 node_modules，顺着
// 联接把**用户主工作区的依赖**清空了。所以不能靠子会话自觉：让 worktree
// 里本来就有一份独立依赖，它就没有理由去联接主工作区。
//
// 用**硬链接**（同卷零额外占用，删除只是 unlink，不影响主仓文件），不是
// 联接、不是符号链接、更不是整目录拷贝（几 GB × 并发子会话不可接受）。
// 目录名按项目清单保守探测（见 detectDependencyDirs）；Node 项目固定命中
// node_modules，行为与引入多语言支持前完全一致。

/** 默认（Node）依赖目录名；保留为公开常量，多语言目录由探测函数决定。 */
export const DEPENDENCIES_DIR = "node_modules";

/** 并行建硬链接的并发度：目录遍历串行，只有 link 这一步值得并行。 */
const LINK_CONCURRENCY = 16;

/**
 * 预置依赖树时用到的 FS 表面。
 *
 * 抽成接口只为单测注入（模拟跨卷 `EXDEV` / 权限失败）；生产代码一律使用
 * `defaultDependencyFs`，不做路径改写。
 */
export interface DependencyPresetFs {
  lstat(p: string): Promise<Stats>;
  stat(p: string): Promise<Stats>;
  readdir(p: string): Promise<Dirent[]>;
  mkdir(p: string): Promise<void>;
  link(src: string, dest: string): Promise<void>;
  readlink(p: string): Promise<string>;
  symlink(target: string, dest: string, type?: "file" | "dir" | "junction"): Promise<void>;
  rm(p: string): Promise<void>;
}

const defaultDependencyFs: DependencyPresetFs = {
  lstat: (p) => lstat(p),
  stat: (p) => stat(p),
  readdir: (p) => readdir(p, { withFileTypes: true }),
  mkdir: async (p) => {
    await mkdir(p, { recursive: true });
  },
  link: async (src, dest) => {
    await link(src, dest);
  },
  readlink: (p) => readlink(p),
  symlink: async (target, dest, type) => {
    await symlink(target, dest, type);
  },
  rm: async (p) => {
    await rm(p, { recursive: true, force: true });
  },
};

/**
 * 依赖目录探测白名单：项目根的 manifest → 候选依赖目录名。
 *
 * 保守、不递归：只认这几个已知清单文件、只认根下这几个已知目录名。没有
 * manifest 就不预置对应目录（宁可让子会话自己装，也不猜测工具链）。
 */
const MANIFEST_DEPENDENCY_DIRS: ReadonlyArray<{
  manifest: string;
  dirs: readonly string[];
}> = [
  { manifest: "package.json", dirs: [DEPENDENCIES_DIR] },
  { manifest: "pyproject.toml", dirs: [".venv", "venv"] },
  { manifest: "requirements.txt", dirs: [".venv", "venv"] },
  { manifest: "Pipfile", dirs: [".venv", "venv"] },
  { manifest: "composer.json", dirs: ["vendor"] },
  { manifest: "go.mod", dirs: ["vendor"] },
];

/**
 * 探测项目实际存在的依赖目录名（按白名单顺序，去重）。
 *
 * 只有 manifest 是真实文件、且对应目录真实存在并且是目录（不是链接、不是
 * 普通文件）时才返回；多个 manifest 指向同一目录（如 composer.json 与
 * go.mod 的 vendor）只返回一次。探测只看项目根，不递归、不读目录内部。
 */
export async function detectDependencyDirs(
  repoRoot: string,
  fs: Pick<DependencyPresetFs, "lstat"> = defaultDependencyFs,
): Promise<string[]> {
  const found: string[] = [];
  const seen = new Set<string>();
  for (const { manifest, dirs } of MANIFEST_DEPENDENCY_DIRS) {
    let manifestInfo: Stats;
    try {
      manifestInfo = await fs.lstat(path.join(repoRoot, manifest));
    } catch {
      continue;
    }
    if (!manifestInfo.isFile()) continue;
    for (const dir of dirs) {
      if (seen.has(dir)) continue;
      let dirInfo: Stats;
      try {
        dirInfo = await fs.lstat(path.join(repoRoot, dir));
      } catch {
        continue;
      }
      if (!dirInfo.isDirectory()) continue;
      seen.add(dir);
      found.push(dir);
    }
  }
  return found;
}

/** 预置被跳过的原因（都是「结构上不该做」，不是错误）。 */
export type DependencyPresetSkip = "no-source" | "already-present" | "not-ignored";

export interface DependencyPresetResult {
  /** 是否真的建出了依赖树。 */
  ok: boolean;
  /** 建出的硬链接文件数。 */
  files: number;
  /** 建出的目录数（含各依赖目录本身）。 */
  dirs: number;
  /** 按链接复制（未跟随）的符号链接 / junction 数。 */
  symlinks: number;
  /** 跳过原因（`ok` 为 true 时不填）。 */
  skip?: DependencyPresetSkip;
  /** 失败原因（跨卷 / 权限 / 路径过长等，`ok` 为 true 时不填）。 */
  error?: string;
  durationMs: number;
}

export interface LinkTreeStats {
  files: number;
  dirs: number;
  symlinks: number;
}

/**
 * 把 `source` 目录树以**硬链接**复刻到 `target`。
 *
 * - 目录真实创建（`mkdir -p`），文件 `link`，因此零额外磁盘占用；
 * - 源里的符号链接 / junction **按链接复制**（`readlink` + `symlink`），
 *   绝不跟随 —— 跟随会把链接目标的内容也做成硬链接，越界到树外；
 * - 目标已存在则跳过该项（幂等）；
 * - 任何失败都向上抛，由调用方整体回退（不退化成拷贝）。
 *
 * 导出给单测与耗时实测用；生产路径经 `presetWorktreeDependencies` 走到这里。
 */
export async function linkDependencyTree(
  source: string,
  target: string,
  overrides?: Partial<DependencyPresetFs>,
): Promise<LinkTreeStats> {
  const fs = { ...defaultDependencyFs, ...overrides };
  const plan = await collectTree(fs, source, target);
  for (const rel of plan.dirs) {
    await fs.mkdir(rel === "" ? target : path.join(target, rel));
  }
  let files = 0;
  const fileFailure = await runPool(plan.files, LINK_CONCURRENCY, async (item) => {
    try {
      await fs.link(item.src, item.dest);
      files += 1;
    } catch (error) {
      // 目标已存在 → 幂等跳过。其余错误（EXDEV / EPERM / ENAMETOOLONG）上抛。
      if (!isErrno(error, "EEXIST")) throw error;
    }
  });
  if (fileFailure) throw fileFailure;
  let symlinks = 0;
  for (const item of plan.links) {
    if (item.dir && item.external) {
      // 指向 source 之外的目录链接（典型是 junction 指回主仓 packages/ 等）：
      // 绝不建 junction —— 子代理经它的写操作会穿透回主仓。改成 worktree 内的
      // 真实空目录，读写都落在这个子会话自己的副本里，主仓不受影响。
      try {
        await fs.mkdir(item.dest);
      } catch (error) {
        if (!isErrno(error, "EEXIST")) throw error;
      }
      continue;
    }
    try {
      await replicateLink(fs, item);
      symlinks += 1;
    } catch (error) {
      if (!isErrno(error, "EEXIST")) throw error;
    }
  }
  return { files, dirs: plan.dirs.length, symlinks };
}

interface TreePlan {
  /** 要创建的目录（相对 target，`""` 为根）。 */
  dirs: string[];
  files: { src: string; dest: string }[];
  /**
   * 要按链接复刻的项。`external` = 解析后的目标在 source（依赖目录）之外 ——
   * 这类目录链接若照建 junction，子代理经它的写操作会穿透回主仓，必须在
   * worktree 内改成真实空目录（见 `linkDependencyTree`）。
   */
  links: { src: string; dest: string; dir: boolean; target: string; external: boolean }[];
}

/** 先完整遍历再动手：遍历失败时目标树还是空的，回退成本最低。 */
async function collectTree(
  fs: DependencyPresetFs,
  source: string,
  target: string,
): Promise<TreePlan> {
  const plan: TreePlan = { dirs: [""], files: [], links: [] };
  const stack: string[] = [""];
  while (stack.length > 0) {
    const rel = stack.pop() ?? "";
    const dir = rel === "" ? source : path.join(source, rel);
    for (const entry of await fs.readdir(dir)) {
      const childRel = rel === "" ? entry.name : path.join(rel, entry.name);
      const src = path.join(dir, entry.name);
      const dest = path.join(target, childRel);
      let isLink = entry.isSymbolicLink();
      let isDirectory = entry.isDirectory() && !isLink;
      // 目录要 lstat 复核：Windows 上普通目录与 junction 都可能被 dirent
      // 报成目录，跟进去就会把链接目标的内容硬链接进树里（越界）。普通文件
      // 不需要（它是 reparse point 时 dirent 会标成链接），省掉三万多次 lstat。
      if (isDirectory) {
        const info = await fs.lstat(src);
        if (info.isSymbolicLink()) {
          isLink = true;
          isDirectory = false;
        }
      }
      if (isLink) {
        const target = await fs.readlink(src);
        plan.links.push({
          src,
          dest,
          dir: await isDirectoryLink(fs, src),
          target,
          external: linksOutside(source, src, target),
        });
      } else if (isDirectory) {
        plan.dirs.push(childRel);
        stack.push(childRel);
      } else {
        plan.files.push({ src, dest });
      }
    }
  }
  return plan;
}

/** 链接目标是否为目录（跟随失败时按文件处理，不阻塞）。 */
async function isDirectoryLink(fs: DependencyPresetFs, src: string): Promise<boolean> {
  try {
    return (await fs.stat(src)).isDirectory();
  } catch {
    return false;
  }
}

/**
 * 链接目标解析后是否落在 source（node_modules）之外。
 *
 * 指向树外的目录链接若照建 junction，子代理经它的写操作会穿透回主仓 ——
 * 这类链接必须在 worktree 内改成真实空目录（见 `linkDependencyTree`）。
 * Windows junction 的 readlink 带扩展长度前缀且为绝对路径，POSIX 相对链接
 * 以 src 所在目录为基准解析。失败时保守当作「在树内」，避免误伤包内链接。
 */
function linksOutside(source: string, src: string, target: string): boolean {
  try {
    const winPrefix = String.fromCharCode(92, 92, 63, 92); // Windows 扩展长度前缀
    const stripped = target.startsWith(winPrefix) ? target.slice(4) : target;
    const resolved = path.isAbsolute(stripped)
      ? stripped
      : path.resolve(path.dirname(src), stripped);
    const rel = path.relative(path.resolve(source), path.resolve(resolved));
    return rel === ".." || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel);
  } catch {
    return false;
  }
}

/** 复刻一个符号链接（不跟随其目标）。 */
async function replicateLink(
  fs: DependencyPresetFs,
  item: { src: string; dest: string; dir: boolean; target: string },
): Promise<void> {
  let linkTarget = item.target;
  if (process.platform !== "win32") {
    await fs.symlink(linkTarget, item.dest, item.dir ? "dir" : "file");
    return;
  }
  if (!item.dir) {
    await fs.symlink(linkTarget, item.dest, "file");
    return;
  }
  // Windows：目录用 junction（无需管理员权限）。junction 要求绝对路径，且
  // Node 对 junction 的 readlink 会带 `\\?\` 前缀 —— 建链接前去掉。
  if (linkTarget.startsWith("\\\\?\\")) linkTarget = linkTarget.slice(4);
  if (!path.isAbsolute(linkTarget)) {
    linkTarget = path.resolve(path.dirname(item.src), linkTarget);
  }
  await fs.symlink(linkTarget, item.dest, "junction");
}

/**
 * 给 worktree 预置一份自己的依赖目录（硬链接树）。
 *
 * 目录名单来自 {@link detectDependencyDirs}：Node 项目仍只预置 node_modules，
 * Python 项目预置实际存在的 .venv / venv，PHP / Go 项目预置 vendor。
 *
 * 每道目录各过三道安全闸，任一不满足就**静默跳过该目录**（不报错、不阻塞
 * spawn）：
 *  1. 主仓根的该目录不存在 / 不是真实目录（链接也不算）；
 *  2. 该目录没有被 git 忽略（否则子会话 `git add -A` 会把它提交进分支）
 *     —— 用 `git check-ignore` 在 worktree 里判定；
 *  3. 中途任何链接失败（跨卷 `EXDEV`、权限、路径过长）：删除本次建出的所有
 *     目标树，如实记原因，**绝不退化成拷贝**。
 */
export async function presetWorktreeDependencies(options: {
  repoRoot: string;
  worktreePath: string;
  /** 单测注入（模拟 EXDEV 等）；生产代码不传。 */
  fs?: Partial<DependencyPresetFs>;
}): Promise<DependencyPresetResult> {
  const startedAt = Date.now();
  const fs = { ...defaultDependencyFs, ...options.fs };
  const skipped = { ok: false, files: 0, dirs: 0, symlinks: 0 } as const;
  const finish = (
    extra: Omit<DependencyPresetResult, "durationMs">,
  ): DependencyPresetResult => ({ ...extra, durationMs: Date.now() - startedAt });

  const dependencyDirs = await detectDependencyDirs(options.repoRoot, fs);
  if (dependencyDirs.length === 0) return finish({ ...skipped, skip: "no-source" });

  const stats: LinkTreeStats = { files: 0, dirs: 0, symlinks: 0 };
  /** 已开始预置的目标树（含失败那一刻的半成品）——失败时统一回退。 */
  const createdTargets: string[] = [];
  let sawAlreadyPresent = false;
  let sawNotIgnored = false;

  try {
    for (const dir of dependencyDirs) {
      const source = path.join(options.repoRoot, dir);
      const target = path.join(options.worktreePath, dir);

      // 闸 1：探测之后目录可能已被改动，这里再确认它是真实（非链接）目录。
      let sourceInfo: Stats;
      try {
        sourceInfo = await fs.lstat(source);
      } catch {
        continue;
      }
      if (!sourceInfo.isDirectory()) continue;

      // 幂等：目标已存在的目录整个跳过（不覆盖子会话自己的改动）。
      if (await pathExists(fs, target)) {
        sawAlreadyPresent = true;
        continue;
      }

      // 闸 2：必须被 git 忽略。尾斜杠不能省 —— git 把 `node_modules`（无斜杠）
      // 当文件判定，匹配不上 `.gitignore` 里的 `node_modules/`（实测如此）。
      const ignore = await gitRaw(options.worktreePath, ["check-ignore", "-q", `${dir}/`]);
      if (ignore.code !== 0) {
        sawNotIgnored = true;
        continue;
      }

      // 闸 3：失败整体回退。先登记目标再动手，链接中途失败时连半成品一起删。
      // `rm` 不跟随链接（unlink 语义），删掉的只是链接名，主仓文件仍被源目录
      // 那一侧引用。
      createdTargets.push(target);
      const linked = await linkDependencyTree(source, target, fs);
      stats.files += linked.files;
      stats.dirs += linked.dirs;
      stats.symlinks += linked.symlinks;
    }
  } catch (error) {
    for (const target of createdTargets) await fs.rm(target).catch(() => undefined);
    return finish({ ...skipped, error: errorMessage(error) });
  }

  if (createdTargets.length === 0) {
    // 没有任何目录被预置：单目录时的跳过原因与原先完全一致；多目录时优先
    // 报「未被忽略」（需要用户处理），其次「已存在」。
    if (sawNotIgnored) return finish({ ...skipped, skip: "not-ignored" });
    if (sawAlreadyPresent) return finish({ ...skipped, skip: "already-present" });
    return finish({ ...skipped, skip: "no-source" });
  }
  return finish({ ok: true, ...stats });
}

async function pathExists(fs: DependencyPresetFs, p: string): Promise<boolean> {
  try {
    await fs.lstat(p);
    return true;
  } catch {
    return false;
  }
}

/** 并发跑一组任务；任一项失败即停止派发并返回该错误（其余在飞任务先收尾）。 */
async function runPool<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<unknown | null> {
  let cursor = 0;
  let failure: unknown = null;
  const run = async (): Promise<void> => {
    while (failure === null) {
      const item = items[cursor++];
      if (item === undefined) return;
      try {
        await worker(item);
      } catch (error) {
        if (failure === null) failure = error;
        return;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return failure;
}

function isErrno(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === code
  );
}

export interface WorktreeCreateResult {
  path: string;
  branch: string;
  baseRef: string;
  /** 建出 worktree 用掉的尝试次数（1 = 一次成功；重试成功时 > 1）。 */
  attempts: number;
  /** worktree 内依赖预置的结果（最好努力；跳过 / 失败都不影响 worktree 可用）。 */
  dependencies?: DependencyPresetResult;
}

/** 跑一条 git 命令（单测注入用；生产代码走真实 git）。 */
export type WorktreeGitRunner = (
  cwd: string,
  args: string[],
  timeoutMs: number,
  /** 为扩展自己发起的提交/合并注入 bot 身份 env（不写任何 git config）。 */
  options?: { identity?: boolean },
) => Promise<{ stdout: string; stderr: string }>;

const defaultGitRunner: WorktreeGitRunner = (cwd, args, timeoutMs, options) =>
  git(cwd, args, { timeoutMs, identity: options?.identity });

/**
 * 合并 / 预演的可注入 git 接缝（仅供单测；生产代码一律不传）。
 *
 * 中间态判定、abort 归属判定、merge base 计数都依赖精确的 git 调用时序 ——
 * 真实仓库里「两次探测之间用户启动了自己的 merge」无法稳定复现，注入让测试
 * 能精确制造这个竞态，而不必起真实 CLI / 网络。
 */
export interface WorktreeMergeDeps {
  /** 抛错式 git（默认真实 git）。 */
  run?: WorktreeGitRunner;
  /** 退出码式 git（默认真实 git）。 */
  runRaw?: (
    cwd: string,
    args: string[],
  ) => Promise<{ code: number; stdout: string; stderr: string }>;
  /** 某个中间态标记是否存在（默认查 git 目录里的标记文件）。 */
  marker?: (repoRoot: string, name: string) => Promise<boolean>;
}

function mergeDeps(deps?: WorktreeMergeDeps): Required<WorktreeMergeDeps> {
  const run = deps?.run ?? defaultGitRunner;
  return {
    run,
    runRaw: deps?.runRaw ?? gitRaw,
    marker: deps?.marker ?? ((repoRoot, name) => gitMarkerExists(run, repoRoot, name)),
  };
}

/** git 目录里的中间态标记（文件 / 目录）是否存在。 */
async function gitMarkerExists(
  run: WorktreeGitRunner,
  repoRoot: string,
  name: string,
): Promise<boolean> {
  try {
    const { stdout } = await run(repoRoot, ["rev-parse", "--git-path", name], GIT_TIMEOUT_MS);
    const marker = stdout.trim();
    if (!marker) return false;
    await lstat(path.resolve(repoRoot, marker));
    return true;
  } catch {
    return false;
  }
}

/** merge 失败后读当前 MERGE_HEAD（不存在返回 null）。 */
async function currentMergeHead(
  run: WorktreeGitRunner,
  repoRoot: string,
): Promise<string | null> {
  try {
    const { stdout } = await run(
      repoRoot,
      ["rev-parse", "-q", "--verify", "MERGE_HEAD"],
      GIT_TIMEOUT_MS,
    );
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

/**
 * `createWorktree` 的可注入依赖（**仅供单测**；生产代码一律不传）。
 *
 * 抽成注入而不是 mock 整个模块：重试、清理、串行化都是**本模块内部**的行为，
 * 注入让测试能精确制造「第一次 git 失败」这种真实世界里偶发、但没法稳定
 * 复现的场景。
 */
export interface WorktreeCreateDeps {
  gitRunner?: WorktreeGitRunner;
  /** 删除目录（默认 `fs.rm` 递归，不跟随链接）。 */
  removeDir?: (targetPath: string) => Promise<void>;
  /** 平台判定（默认 `process.platform`）：决定是否带 `-c core.longpaths=true`。 */
  platform?: NodeJS.Platform;
  /** 重试退避序列（默认 300ms / 1000ms；测试注入空数组免等待）。 */
  retryDelaysMs?: number[];
}

/**
 * 按仓库根分锁的创建串行化表。
 *
 * 多个子会话同时 prepare 时会并发走到这里：并发 `git worktree add` 会在同一个
 * 仓库里争 index / 锁目录（实测同一瞬间三个任务失败，unique 后缀只差几毫秒），
 * 紧随其后的依赖预置还会并发建三万级硬链接。串起来以后每个 worktree 都是
 * 「建目录 → checkout → 预置依赖」完整跑完，下一个才开始。
 *
 * **按仓库根分锁**：慢仓库 120s 超时不该阻塞其它仓库的创建。key 走
 * `normalizePathKey`（`path.resolve` + 分隔符 / 大小写归一），win32 下同一目录的
 * 不同写法不会被拆成两把锁。
 *
 * 链在失败后必须继续可用：表里的 tail 是**吞掉错误**的 promise，某次创建失败
 * 不会让后续调用永久挂起（调用方拿到的 `run` 仍然如实 reject）。tail 结束（含
 * 失败）后在 `finally` 里删掉对应 key，Map 不会无界增长；仅当自己仍是队尾时才
 * 删，避免误删后来者的锁。只读探测（`probeGitRepo` 等）不进这条链 —— 它们不写仓库。
 */
const createLocks = new Map<string, Promise<unknown>>();

function withCreateLock<T>(repoRoot: string, task: () => Promise<T>): Promise<T> {
  const key = normalizePathKey(repoRoot);
  const previous = createLocks.get(key) ?? Promise.resolve();
  const run = previous.then(task, task);
  const tail = run.then(
    () => undefined,
    () => undefined,
  );
  createLocks.set(key, tail);
  // 成功 / 失败都清理；若后来者已入队，key 指向它的 tail，本次不得误删。
  void tail.finally(() => {
    if (createLocks.get(key) === tail) createLocks.delete(key);
  });
  return run;
}

/**
 * `git worktree add` 的参数。
 *
 * `-c core.longpaths=true` 是**全局**选项，必须排在 `worktree` 子命令之前；
 * 只在 Windows 上加 —— 深层路径（node_modules 里的链接树之类）很容易超过
 * 260 字符，git 默认按短路径处理，checkout 中途就会失败。
 */
function worktreeAddArgs(
  options: { targetPath: string; branch: string; baseRef: string },
  platform: NodeJS.Platform,
): string[] {
  const args: string[] = [];
  if (platform === "win32") args.push("-c", "core.longpaths=true");
  args.push(
    "worktree",
    "add",
    "-b",
    options.branch,
    gitPath(options.targetPath),
    options.baseRef,
  );
  return args;
}

/**
 * 清掉一次失败尝试的现场：残留目录、worktree 元数据、以及**空**分支。
 *
 * `git worktree add` 失败时可能已经建了一半目录，也可能已经建出分支却没能
 * 登记 worktree —— 不清理的话下一次尝试会撞上「目录已存在」，或者留下一个
 * 指向 baseRef 的空分支占着名字。
 *
 * 分支只在**它的 sha 与 baseRef 完全相同**时才删：那说明它是本次失败尝试刚
 * 建出来的空分支；一旦有独有提交（子会话的工作）就绝不删。
 */
async function cleanupFailedWorktree(options: {
  repoRoot: string;
  targetPath: string;
  branch: string;
  baseRef: string;
  runGit: WorktreeGitRunner;
  removeDir: (targetPath: string) => Promise<void>;
}): Promise<void> {
  await options.removeDir(options.targetPath).catch(() => undefined);
  await options
    .runGit(options.repoRoot, ["worktree", "prune"], GIT_TIMEOUT_MS)
    .catch(() => undefined);
  try {
    const branchSha = (
      await options.runGit(
        options.repoRoot,
        ["rev-parse", "--verify", `refs/heads/${options.branch}`],
        GIT_TIMEOUT_MS,
      )
    ).stdout.trim();
    if (!branchSha) return;
    const baseSha = (
      await options.runGit(
        options.repoRoot,
        ["rev-parse", "--verify", options.baseRef],
        GIT_TIMEOUT_MS,
      )
    ).stdout.trim();
    // 分支上有独有提交 → 那是工作，不是残留，绝不删。
    if (!baseSha || branchSha !== baseSha) return;
    await options.runGit(
      options.repoRoot,
      ["branch", "-D", options.branch],
      GIT_TIMEOUT_MS,
    );
  } catch {
    // 分支不存在（首次尝试就没建出来）/ 删除失败：下一次尝试自己会处理。
  }
}

/**
 * 丢弃一个建失败的 worktree 现场（目录 + 元数据 + 空分支）。
 *
 * 给 `createWorktree` 的内部重试与 `super-agent` 的降级兜底共用：即使
 * `createWorktree` 已经清理过，降级前再确认一次也是幂等的（目录不存在时
 * `rm -f` 直接返回，`prune` 对干净仓库是空操作）。
 */
export async function discardFailedWorktree(options: {
  repoRoot: string;
  targetPath: string;
  branch?: string;
  baseRef?: string;
  /** 单测注入。 */
  removeDir?: (targetPath: string) => Promise<void>;
}): Promise<void> {
  const removeDir = options.removeDir ?? defaultRemoveDir;
  if (!options.branch) {
    await removeDir(options.targetPath).catch(() => undefined);
    await defaultGitRunner(options.repoRoot, ["worktree", "prune"], GIT_TIMEOUT_MS).catch(
      () => undefined,
    );
    return;
  }
  await cleanupFailedWorktree({
    repoRoot: options.repoRoot,
    targetPath: options.targetPath,
    branch: options.branch,
    baseRef: options.baseRef ?? "HEAD",
    runGit: defaultGitRunner,
    removeDir,
  });
}

/**
 * 建一个 worktree：`<repoRoot>` 的 `baseRef` 上拉一条新分支并 checkout 到
 * `targetPath`。
 *
 * `targetPath` 必须**不存在**（git 的硬要求），因此调用方只建父目录。
 *
 * 三段纪律（都来自 2026-11 的实测事故：同一瞬间并发派发的三个子会话全部
 * 建 worktree 失败，只能重派任务）：
 *  1. **串行**：整段（mkdir + `worktree add` + 依赖预置）过模块级互斥链，
 *     并发派发变成排队，不再并发 checkout / 并发建硬链接树；
 *  2. **重试**：首次 + 2 次重试（300ms / 1000ms），每次失败先清现场（残留
 *     目录、worktree 元数据、空分支）再重来；
 *  3. **专用超时**：`worktree add` 用 120s，其余 git 命令仍是 30s。
 *
 * 建完立刻预置独立的依赖目录（硬链接树，目录名按项目清单探测），并在
 * **返回前** await 完成 —— 调用方拿到 worktree 就会 spawn 子会话，晚于这
 * 一步就来不及了。预置是最好努力：跳过或失败都照常返回可用的 worktree
 * （结果记在 `dependencies`）。
 */
export async function createWorktree(options: {
  repoRoot: string;
  targetPath: string;
  branch: string;
  baseRef: string;
  /** 单测注入（生产代码不传）。 */
  deps?: WorktreeCreateDeps;
}): Promise<WorktreeCreateResult> {
  const runGit = options.deps?.gitRunner ?? defaultGitRunner;
  const removeDir = options.deps?.removeDir ?? defaultRemoveDir;
  const platform = options.deps?.platform ?? process.platform;
  const retryDelays = options.deps?.retryDelaysMs ?? WORKTREE_CREATE_RETRY_DELAYS_MS;
  const args = worktreeAddArgs(options, platform);

  return withCreateLock(options.repoRoot, async () => {
    await mkdir(path.dirname(options.targetPath), { recursive: true });
    let lastError: unknown = null;
    for (let attempt = 1; attempt <= WORKTREE_CREATE_MAX_ATTEMPTS; attempt += 1) {
      try {
        await runGit(options.repoRoot, args, WORKTREE_CREATE_TIMEOUT_MS);
        const dependencies = await presetWorktreeDependencies({
          repoRoot: options.repoRoot,
          worktreePath: options.targetPath,
        });
        return {
          path: options.targetPath,
          branch: options.branch,
          baseRef: options.baseRef,
          attempts: attempt,
          dependencies,
        };
      } catch (error) {
        lastError = error;
        await cleanupFailedWorktree({
          repoRoot: options.repoRoot,
          targetPath: options.targetPath,
          branch: options.branch,
          baseRef: options.baseRef,
          runGit,
          removeDir,
        });
        const delay = retryDelays[attempt - 1];
        if (delay !== undefined) await sleep(delay);
      }
    }
    throw new Error(
      `worktree creation failed after ${WORKTREE_CREATE_MAX_ATTEMPTS} attempts: ${errorMessage(lastError)}`,
    );
  });
}

/** worktree 是否还有未合并到 baseRef 的提交。 */
export async function branchHasUnmergedCommits(options: {
  repoRoot: string;
  branch: string;
  baseRef: string;
}): Promise<boolean> {
  try {
    const { stdout } = await git(options.repoRoot, [
      "rev-list",
      "--count",
      `${options.baseRef}..${options.branch}`,
    ]);
    return Number.parseInt(stdout.trim(), 10) > 0;
  } catch {
    // 分支已被删除或 baseRef 不可达 —— 保守当作「有未合并提交」，宁可让用户
    // 多点一次，也不要静默丢掉工作。
    return true;
  }
}

/**
 * 分支是否已经完全并进当前 HEAD（`git merge-base --is-ancestor`）。
 *
 * 给「让智能体合并」收尾用：智能体在会话里跑完 git 之后，宿主用它确认分支
 * 真的落了地，再补记集成结果。分支不可达 / git 不可用时返回 false —— 宁可
 * 让看板继续显示未合并，也不谎报成功。
 */
export async function isBranchMerged(options: {
  repoRoot: string;
  branch: string;
}): Promise<boolean> {
  const probe = await gitRaw(options.repoRoot, [
    "merge-base",
    "--is-ancestor",
    options.branch,
    "HEAD",
  ]);
  return probe.code === 0;
}

export interface WorktreeCommitResult {
  /** 是否产生了新提交（工作区本来就干净时为 false）。 */
  committed: boolean;
  /** 提交的改动条目数（`git status --porcelain` 非空行数）。 */
  files: number;
  /** 提交失败的原因（失败时工作区保持原样，绝不回滚用户工作）。 */
  error?: string;
}

/**
 * 把子会话 worktree 里未提交的改动固化成一个提交。
 *
 * 自动合并 / PR 只认**提交**，而子会话不一定自己 commit（系统提示禁止未经
 * 明示的提交）。宿主因此在子会话正常结束后补这一刀：只在它自己的 worktree
 * 内执行（主工作区完全不受影响），不推送、不切换分支、不 --no-verify ——
 * 钩子失败就如实上报并保留分支，绝不绕过项目检查。
 */
export async function commitWorktree(options: {
  repoRoot: string;
  worktreePath: string;
  message: string;
}): Promise<WorktreeCommitResult> {
  let files = 0;
  try {
    const { stdout } = await git(options.worktreePath, ["status", "--porcelain"]);
    files = stdout.split(/\r?\n/).filter((line) => line.trim().length > 0).length;
  } catch (error) {
    return { committed: false, files: 0, error: errorMessage(error) };
  }
  if (files === 0) return { committed: false, files: 0 };
  try {
    await git(options.worktreePath, ["add", "-A"]);
    // 显式身份：只在子进程 env 上覆盖，不写用户全局/仓库 config（详见
    // shared/super-git-identity.ts 的说明）。
    await git(options.worktreePath, ["commit", "-m", options.message], {
      identity: true,
    });
    return { committed: true, files };
  } catch (error) {
    return { committed: false, files, error: errorMessage(error) };
  }
}

/**
 * 一个 worktree 目录的当前状态。
 *
 * 关键在 `kind`：**目录存在不等于它是 worktree 根**。worktree 被半删
 * （`.git` 没了、其余文件还在）时，git 会向上找到父仓库，把**主仓的状态**
 * 当成这个目录的状态 —— 于是「子会话工作目录有未提交改动」这种结论可能
 * 完全是主仓的脏文件造成的，清理流程据此做出的判断也就全错了。
 */
export interface WorktreeState {
  kind: "worktree" | "not-a-worktree" | "missing";
  /** 仅 kind === "worktree" 时有意义：该 worktree 自身是否干净。 */
  clean: boolean;
  /** 该 worktree 当前签出的分支（detached 或读不到时为 null）。 */
  branch: string | null;
}

/**
 * 路径归一化（只用于比较）：分隔符统一为 /、大小写不敏感、去掉尾部 /。
 *
 * Windows 上 git 的 `--show-toplevel` 用正斜杠并保留盘符原样大小写，而
 * `path.resolve` 给的是反斜杠 —— 不归一化就会把同一个目录判成两个。
 *
 * 【与 shared/path-key.ts 的同名 helper 故意不同，勿直接替换】
 * 本函数：① 长度 > 1 时剥掉尾部 `/`（盘符根 `J:\` → `j:`）；② **无条件**
 * `toLowerCase()`（非 win32 也小写）。shared 版：① 保留尾部 `/`（`J:\` →
 * `j:/`）；② 只有 `process.platform === "win32"` 才小写。两处 key 不等价：
 * `withCreateLock` 的分锁 key、`comparisonPathKey` / `inspectWorktreeState`
 * 的 realpath 比对都吃这版语义，直接换成 shared 会让根路径两种写法分裂成
 * 两把锁 / 残留清扫漏判。要统一必须先改这三个调用点，并复核依赖旧行为的
 * 测试（如 `test/worktree.test.ts`、`test/panel-super-residue-cleanup.test.ts`、
 * `test/super-agent.test.ts` 等约 50 处），确认等价后再动实现。差异由
 * `test/worktree.test.ts` 的钉子用例守住。
 */
function normalizePathKey(p: string): string {
  const resolved = path.resolve(p).replace(/\\/g, "/");
  const trimmed = resolved.length > 1 ? resolved.replace(/\/+$/, "") : resolved;
  return trimmed.toLowerCase();
}

/**
 * realpath 归一（不存在时退回**最近已存在祖先**的 realpath + 余下片段）。
 *
 * 为什么要一路走到祖先：`.iflow/super` 在第一次委派时还不存在，若直接对整条
 * 路径 realpath，失败就退回词法形式 —— 调用方手里的 `/var/...` 与 git 给的
 * `/private/var/...` 依旧是两种写法（2026-11-16 macOS CI 的失败形态）。先解析
 * 已存在的那一段、剩下的按词法拼回去，两种写法才会归到一起。
 *
 * 去掉 Windows 的 `\\?\` 前缀；任何异常都不抛出。
 */
async function realPathOrLexical(p: string): Promise<string> {
  const resolved = path.resolve(p);
  try {
    return stripWindowsPrefix(await realpath(resolved));
  } catch {
    const parent = path.dirname(resolved);
    if (parent === resolved) return resolved;
    try {
      return path.join(
        stripWindowsPrefix(await realPathOrLexical(parent)),
        path.basename(resolved),
      );
    } catch {
      return resolved;
    }
  }
}

/** 去掉 Windows 扩展长度前缀（`\\?\C:\…` → `C:\…`）。 */
function stripWindowsPrefix(p: string): string {
  return p.startsWith("\\\\?\\") ? p.slice(4) : p;
}

/**
 * 路径比较键（异步：realpath 归一之后再比较）。
 *
 * git 的 `rev-parse --show-toplevel` 与 `worktree list --porcelain` 输出的是
 * **realpath** 形式 —— macOS 上 `os.tmpdir()` 的 `/var/folders/...` 会变成
 * `/private/var/folders/...`，Windows 上目录联接（junction）会被解析成目标
 * 路径。而调用方手里的 repoRoot / 目录枚举结果常常还是链接形式：直接比较会
 * 把同一个目录判成两个（2026-11-16 macOS CI 实测：exclude 一个字没写、残留
 * 清扫恒 0 回收）。
 */
export async function comparisonPathKey(p: string): Promise<string> {
  return normalizePathKey(await realPathOrLexical(p));
}

/** 路径是否存在（用 lstat：不跟随链接，链接本身存在就算存在）。 */
async function pathExistsOnDisk(p: string): Promise<boolean> {
  try {
    await lstat(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * 检查一个路径的 worktree 状态。
 *
 * 判定顺序：
 *  - 目录不存在 → `missing`；
 *  - 目录存在，但 `git rev-parse --show-toplevel` 的输出**不是它自己**
 *    （不是 worktree 根 / `.git` 已丢 / git 报错）→ `not-a-worktree`，此时
 *    `clean` 恒为 false —— **证明不了干净就不是干净**；
 *  - 是 worktree 根 → `clean` 来自**它自己**的 `git status --porcelain`，
 *    `branch` 来自 `rev-parse --abbrev-ref HEAD`（detached 时为 null）。
 */
export async function inspectWorktreeState(worktreePath: string): Promise<WorktreeState> {
  if (!(await pathExistsOnDisk(worktreePath))) {
    return { kind: "missing", clean: false, branch: null };
  }
  const top = await gitRaw(worktreePath, ["rev-parse", "--show-toplevel"]);
  if (top.code !== 0) {
    return { kind: "not-a-worktree", clean: false, branch: null };
  }
  const topLevel = top.stdout.trim();
  const self = normalizePathKey(await realPathOrLexical(worktreePath));
  if (!topLevel || normalizePathKey(topLevel) !== self) {
    // 路径落在某个仓库里，但不是那个仓库的工作树根 —— 典型是半删残留：
    // `.git` 没了，git 向上找到主仓。不比对就会把主仓状态当成本目录状态。
    return { kind: "not-a-worktree", clean: false, branch: null };
  }
  const status = await gitRaw(worktreePath, ["status", "--porcelain"]);
  const branch = await currentBranch(worktreePath);
  if (status.code !== 0) {
    // 是 worktree，但状态读不到（索引损坏等）—— 不能证明干净。
    return { kind: "worktree", clean: false, branch };
  }
  const clean = !status.stdout.split(/\r?\n/).some((line) => line.trim().length > 0);
  return { kind: "worktree", clean, branch };
}

/**
 * worktree 里是否还有未提交的改动。
 *
 * 自动清理只在「合并成功」之后发生，但合并成功不代表 worktree 干净 —— 子会话
 * 代提交之后它可能又写了文件，用户也可能在里面手动改过。删目录是不可逆的，
 * 因此这里**只回答「能不能确定它是干净的」**：
 *  - 拿不到状态（目录不存在 / 不是 worktree 根 / git 报错）→ 一律 true，
 *    宁可留下一个目录让用户自己删，也不静默丢掉未提交的工作；
 *  - 是 worktree → 只看**它自己**的 status，绝不把父仓库的状态算进来
 *    （半删残留目录里 git 会向上找到主仓，那是主仓的脏，不是这个目录的）。
 */
export async function worktreeHasUncommittedChanges(worktreePath: string): Promise<boolean> {
  const state = await inspectWorktreeState(worktreePath);
  if (state.kind !== "worktree") return true;
  return !state.clean;
}

// ---------------------------------------------------------------------------
// 删除：重试 + 复核
// ---------------------------------------------------------------------------

/**
 * 删除失败时的退避序列（毫秒）。
 *
 * Windows 上 `fs.rm` 失败多半是**瞬时**占用：子进程刚退出、句柄还没释放、
 * 杀软在扫、文件索引器在读。这类失败稍后重试往往就成功了。但删除发生在
 * 扩展宿主里，总预算必须小 —— 宁可如实报「没删掉」，也不能把面板卡住。
 */
const REMOVE_RETRY_DELAYS_MS = [50, 150, 400, 800, 1200];

/** 删除重试的总时间预算（毫秒）。 */
const REMOVE_RETRY_BUDGET_MS = 5_000;

/** 值得重试的瞬时错误码（其余错误重试也没有意义）。 */
const TRANSIENT_REMOVE_CODES = new Set([
  "EBUSY",
  "EPERM",
  "ENOTEMPTY",
  "EMFILE",
  "ENFILE",
]);

/**
 * 默认的删除动作：Node 的递归删除。
 *
 * 必须由 Node 递归删除，**不能**交给 `git worktree remove --force`：
 * Windows 上 git 会把 junction 当目录递归进去，删掉链接目标。预置的依赖树
 * 里复刻了源中的 junction（指向主仓 packages/ 等位置），实测（2026-11-11，
 * test/worktree-dependencies.test.ts 的清理用例）git 的删除会把主仓那一侧的
 * 文件一起删掉。`fs.rm` 按 lstat 判定，链接只 unlink、不跟随目标；硬链接
 * 文件也只是摘掉本目录里的名字。
 */
const defaultRemoveDir = async (targetPath: string): Promise<void> => {
  await rm(targetPath, { recursive: true, force: true, maxRetries: 3 });
};

function isTransientRemoveError(error: unknown): boolean {
  const code =
    typeof error === "object" && error !== null
      ? (error as { code?: unknown }).code
      : undefined;
  return typeof code === "string" && TRANSIENT_REMOVE_CODES.has(code);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

interface RemovalOutcome {
  removed: boolean;
  /** 失败原因（removed 为 false 时有值）：残留目录 / 错误信息。 */
  error?: string;
}

/**
 * 删目录：**重试 + 复核**。
 *
 * 「`fs.rm` 没抛错」不等于「目录已删」—— Windows 上部分删除（删掉一部分
 * 内容就失败）非常常见，旧实现只看不抛错，于是把没删净的目录当成删掉了
 * （现场：worktree 残留目录还在，归档里却写着 released=true）。
 *
 * 因此每次删除动作之后都用 lstat 复核路径真的没了；还在就继续重试（瞬时
 * 错误按退避、部分删除直接再删一次），最终仍未删净则如实报失败。
 */
async function removeDirectoryWithRetry(
  targetPath: string,
  removeDir: (p: string) => Promise<void>,
  retryDelaysMs: number[],
): Promise<RemovalOutcome> {
  const startedAt = Date.now();
  let lastError: unknown = null;
  for (let attempt = 0; ; attempt += 1) {
    try {
      await removeDir(targetPath);
      lastError = null;
    } catch (error) {
      lastError = error;
    }
    // 复核：不管删除动作报没报错，路径还在就是没删掉。
    if (!(await pathExistsOnDisk(targetPath))) return { removed: true };
    const delay = retryDelaysMs[attempt];
    if (delay === undefined) break;
    // 非瞬时错误（权限被永久拒绝之类）重试没有意义。
    if (lastError !== null && !isTransientRemoveError(lastError)) break;
    if (Date.now() - startedAt + delay >= REMOVE_RETRY_BUDGET_MS) break;
    await sleep(delay);
  }
  return {
    removed: false,
    error: lastError === null ? "残留目录" : errorMessage(lastError),
  };
}

export interface WorktreeRemoveOptions {
  repoRoot: string;
  targetPath: string;
  branch?: string;
  baseRef?: string;
  keepBranch?: boolean;
  /**
   * 调用方**已自行核验**过这条分支可以删除（已并入 HEAD / 没有任何独有提交）。
   *
   * 缺 `baseRef` 时删分支需要这个显式授权：合并之后分支起点已不是 HEAD 的
   * 祖先，`baseRef..branch` 的计数不再适用，调用方因此在合并/空分支路径上
   * 刻意不传 `baseRef` —— 但它必须给出「我核过了」的信号，而不是让
   * `removeWorktree` 把「不知道」当成「安全」。
   */
  branchDeletionVerified?: boolean;
  /**
   * 删除目录的动作（单测注入）。默认是 `fs.rm` 递归删除（不跟随链接）。
   */
  removeDir?: (targetPath: string) => Promise<void>;
  /** 重试退避序列（单测注入更短的序列）。 */
  retryDelaysMs?: number[];
}

export interface WorktreeRemoveResult {
  /** worktree 目录是否已被**真正**删除（复核过路径不存在）。 */
  removed: boolean;
  /**
   * 分支是否被保留。
   *
   * 目录没删净、有未合并提交、用户显式要求或分支删除失败时都必须保留。
   */
  branchKept: boolean;
  /** 原因（branchKept 为 true 或 removed 为 false 时有值）。 */
  reason?: string;
}

/**
 * 移除 worktree。
 *
 * 删除走「重试 + 复核」：目录没真的删掉就算失败（`removed=false`），并给出
 * 可读原因；此时**显式保留分支** —— 旧实现是「碰巧」因为 `git branch -D`
 * 对仍被签出的分支失败才保住分支，那是偶然行为，不是保证。
 *
 * 删分支需要**证据**，三条路各一份：用户显式要求（`keepBranch` 反过来由
 * 调用点决定）、`baseRef` 上确认没有独有提交，或调用方自行核验后给出的
 * `branchDeletionVerified`。缺 `baseRef` 又没有核验信号时一律保留分支 ——
 * 旧实现此时会直接 `git branch -D`，等于把「不知道」当成「安全」，删掉
 * 未合并分支就是丢提交。
 */
export async function removeWorktree(
  options: WorktreeRemoveOptions,
): Promise<WorktreeRemoveResult> {
  const outcome = await removeDirectoryWithRetry(
    options.targetPath,
    options.removeDir ?? defaultRemoveDir,
    options.retryDelaysMs ?? REMOVE_RETRY_DELAYS_MS,
  );
  const removed = outcome.removed;
  // 目录删净与否都要清掉 git 的 worktree 元数据（对已不存在的记账幂等）；
  // 目录未被删净时如实返回 removed=false，交由调用方保留记录并上报。
  await git(options.repoRoot, ["worktree", "prune"]).catch(() => undefined);

  const branch = options.branch;
  if (!removed) {
    // 目录还在 —— 分支仍被这个 worktree 签出（git 也会拒绝删它），但不能
    // 依赖那个偶然行为：显式保留，并把删除失败的原因如实带上。
    const detail = outcome.error ?? "未知原因";
    return {
      removed,
      branchKept: Boolean(branch),
      reason: `目录未删净（${detail}）${branch ? "，分支已保留" : ""}`,
    };
  }
  if (!branch) return { removed, branchKept: false };
  if (options.keepBranch) {
    return { removed, branchKept: true, reason: "用户选择保留分支" };
  }
  if (!options.branchDeletionVerified) {
    if (!options.baseRef) {
      // 没有基准点就无从判断分支上有没有未合并的提交 —— 保守保留。
      return {
        removed,
        branchKept: true,
        reason: "缺少基准分支（baseRef），无法确认分支已合并，已保留分支",
      };
    }
    if (
      await branchHasUnmergedCommits({
        repoRoot: options.repoRoot,
        branch,
        baseRef: options.baseRef,
      })
    ) {
      return { removed, branchKept: true, reason: "分支上还有未合并的提交，已保留待你审阅" };
    }
  }
  try {
    await git(options.repoRoot, ["branch", "-D", branch]);
    return { removed, branchKept: false };
  } catch {
    return { removed, branchKept: true, reason: "分支删除失败，已保留" };
  }
}

/**
 * 列出本地所有 `iflow/super/` 命名空间下的分支（含未合并的）。
 *
 * 供「清空并新建」的全量清空使用：用户已明确授权连未合并 worktree 一并清掉，
 * 因此不能只依赖 `git worktree list` —— 目录被手工删掉、worktree 元数据已
 * prune、但分支还留着的孤儿也要清。只读操作，失败时返回空数组。
 */
export async function listSuperBranches(repoRoot: string): Promise<string[]> {
  try {
    const { stdout } = await git(repoRoot, [
      "for-each-ref",
      "--format=%(refname:short)",
      `refs/heads/${SUPER_BRANCH_PREFIX}`,
    ]);
    return stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith(SUPER_BRANCH_PREFIX));
  } catch {
    return [];
  }
}

/**
 * 强制删除一条本地分支（`-D`，不要求已合并）。返回是否删掉。
 */
export async function deleteSuperBranch(repoRoot: string, branch: string): Promise<boolean> {
  if (!branch.startsWith(SUPER_BRANCH_PREFIX)) return false;
  try {
    await git(repoRoot, ["branch", "-D", branch]);
    return true;
  } catch {
    return false;
  }
}

/** `git worktree prune`：让 worktree 记账与磁盘现状一致（全量清空收尾用）。 */
export async function pruneWorktrees(repoRoot: string): Promise<void> {
  await git(repoRoot, ["worktree", "prune"]).catch(() => undefined);
}

/**
 * 把子会话的分支合并回当前分支。
 *
 * **只撤销我们自己的合并。** `git merge --abort` 撤销的是「当前仓库里进行中
 * 的那次合并」—— 如果用户此刻正在他自己的终端里合并，我们这次合并失败后
 * 无条件 abort 就会把**用户的那次合并**一起撤销掉：用户解决到一半的冲突、
 * 已暂存的改动、暂存区的状态，全没了。那是替用户毁掉工作。
 *
 * 所以这里有两道闸：
 *  1. 合并**之前**先探测中间态：仓库已经停在 merge / rebase / cherry-pick
 *     里（那是用户的操作）就根本**不启动**合并，直接如实报错；
 *  2. 合并**失败之后**只有当「我们启动前没有 MERGE_HEAD、现在有」时才
 *     abort —— 那说明这个中间态确实是本次合并留下的，撤销它才是清理我们的
 *     烂摊子，而不是动用户的东西。
 *
 * 预演冲突的路径压根不会走到这里（`previewMerge` 发现冲突时连 merge 都不
 * 启动），仓库从头到尾没被碰过。
 */
export async function mergeBranch(options: {
  repoRoot: string;
  branch: string;
  /** 单测注入（生产代码不传）。 */
  deps?: WorktreeMergeDeps;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const d = mergeDeps(options.deps);
  // 闸 1：用户正在合并/变基/拣选/还原/序列操作 → 绝不叠加第二次合并，更不碰他的中间态。
  const before = await detectInProgress(options.repoRoot, d);
  if (before) {
    return {
      ok: false,
      error: `the repository is already in the middle of a ${before}; the merge was not started`,
    };
  }
  // 记录本次合并前的 HEAD / MERGE_HEAD 与分支 tip：失败后据此判断中间态归属，
  // 杜绝两次探测之间用户启动自己的 merge 时被我们误 abort（TOCTOU）。
  const beforeHead = await d
    .run(options.repoRoot, ["rev-parse", "HEAD"], GIT_TIMEOUT_MS)
    .then((r) => r.stdout.trim())
    .catch(() => "");
  const beforeMergeHead = await currentMergeHead(d.run, options.repoRoot);
  const branchTip = await d
    .run(options.repoRoot, ["rev-parse", "--verify", options.branch], GIT_TIMEOUT_MS)
    .then((r) => r.stdout.trim())
    .catch(() => "");
  try {
    // 合并会产生提交：作者与提交者都必须是产品 bot，而不是用户个人身份。
    await d.run(
      options.repoRoot,
      ["merge", "--no-ff", "--no-edit", options.branch],
      GIT_TIMEOUT_MS,
      { identity: true },
    );
    return { ok: true };
  } catch (error) {
    const afterMergeHead = await currentMergeHead(d.run, options.repoRoot);
    const afterHead = await d
      .run(options.repoRoot, ["rev-parse", "HEAD"], GIT_TIMEOUT_MS)
      .then((r) => r.stdout.trim())
      .catch(() => beforeHead);
    // 闸 2：只有 MERGE_HEAD 确实是本次合并留下的（此前没有、现在指向本分支 tip、
    // HEAD 未变）才 abort。否则那是用户自己的中间态，绝不碰 —— 如实报错让他处理。
    const ours =
      beforeMergeHead === null && afterMergeHead === branchTip && afterHead === beforeHead;
    if (ours) {
      // 自动 abort 失败绝不能静默吞掉：仓库会停在合并中间态，用户必须知情并亲自收尾。
      // 沿用本模块 `{ ok: false, error }` 的上抛约定，把 abort 的原文一起带回去。
      try {
        await d.run(options.repoRoot, ["merge", "--abort"], GIT_TIMEOUT_MS);
      } catch (abortError) {
        return {
          ok: false,
          error:
            `${errorMessage(error)}; automatic abort failed (${errorMessage(abortError)}); ` +
            "please run git merge --abort manually to clean up the in-progress merge",
        };
      }
      return { ok: false, error: errorMessage(error) };
    }
    return {
      ok: false,
      error: `${errorMessage(error)}; a merge is in progress but was not started by this operation, refusing to abort it`,
    };
  }
}

// ---------------------------------------------------------------------------
// 托管块「仅差异」合并：宿主写入的 init-index 托管块不算用户改动
// ---------------------------------------------------------------------------
//
// 事故：宿主在 /init 开头 fire-and-forget 把托管块写进 AGENTS.md（applyIndexPointers
// 写后不 stage/commit），工作区立刻变脏；子会话改了同一个文件时，重叠判定
// `trackedPaths ∩ preview.paths` 命中，合并永远被跳过 —— 宿主自己把自己挡住了。
//
// 修复口径刻意保守：只有「剥离托管块后与 HEAD blob 逐字节相等」的路径才算宿主
// 产物；多一个空格、换一行、多一个指针都按用户改动处理，行为完全不变。

/** 合并托管块时可注入的接缝（单测用来制造失败 / 假文件系统；生产用默认实现）。 */
export interface ManagedBlockMergeDeps extends WorktreeMergeDeps {
  readFile?: (absPath: string) => Promise<string | null>;
  writeFile?: (absPath: string, content: string) => Promise<void>;
  /** 剥离托管块 —— 生产是 setManagedIndexBlock(content, [])。 */
  strip?: (content: string) => string;
  /** 注入托管块 —— 生产是 setManagedIndexBlock(content, pointers)。 */
  inject?: (content: string, pointers: readonly string[]) => string;
  /** 读出托管块里的指针列表 —— 生产是 readManagedIndexPointers。 */
  pointers?: (content: string) => string[];
}

interface ManagedBlockFs {
  read: (absPath: string) => Promise<string | null>;
  write: (absPath: string, content: string) => Promise<void>;
  strip: (content: string) => string;
  inject: (content: string, pointers: readonly string[]) => string;
  pointers: (content: string) => string[];
}

const defaultManagedBlockFs: ManagedBlockFs = {
  read: async (absPath) => {
    try {
      return await readFile(absPath, "utf8");
    } catch {
      return null;
    }
  },
  write: (absPath, content) => writeFile(absPath, content, "utf8"),
  strip: (content) => setManagedIndexBlock(content, []),
  inject: (content, pointers) => setManagedIndexBlock(content, pointers),
  pointers: (content) => readManagedIndexPointers(content),
};

function managedBlockFs(deps?: ManagedBlockMergeDeps): ManagedBlockFs {
  return {
    read: deps?.readFile ?? defaultManagedBlockFs.read,
    write: deps?.writeFile ?? defaultManagedBlockFs.write,
    strip: deps?.strip ?? defaultManagedBlockFs.strip,
    inject: deps?.inject ?? defaultManagedBlockFs.inject,
    pointers: deps?.pointers ?? defaultManagedBlockFs.pointers,
  };
}

/** CRLF / LF 归一：git blob 恒为 LF，autocrlf 仓库的工作区可能是 CRLF。 */
function normalizeNewlines(text: string): string {
  return text.replace(/\r\n/g, "\n");
}

/** git 输出的是仓库相对路径；挡掉绝对路径与 `..` 逃逸。 */
function isRepoRelativePath(rel: string): boolean {
  return (
    rel.length > 0 &&
    !path.isAbsolute(rel) &&
    !rel.startsWith("..") &&
    !rel.includes("\0")
  );
}

/**
 * 判定哪些已跟踪脏路径「只有 init-index 托管块差异」。
 *
 * 对每个路径：读工作区原文 → setManagedIndexBlock(content, []) 剥离托管块 →
 * 与 `git show HEAD:<path>` 的 blob 比对（换行归一后逐字节相等）。读不到文件 /
 * 读不到 blob / 没有成块标记 / 有任何其它差异，一律不收录 —— 用户改动绝不特殊对待。
 */
export async function findManagedBlockOnlyPaths(
  repoRoot: string,
  trackedPaths: readonly string[],
  deps?: ManagedBlockMergeDeps,
): Promise<string[]> {
  const fsx = managedBlockFs(deps);
  const run = deps?.run ?? defaultGitRunner;
  const out: string[] = [];
  for (const rel of trackedPaths) {
    if (!isRepoRelativePath(rel)) continue;
    const current = await fsx.read(path.join(repoRoot, rel));
    if (current === null || !current.includes(INDEX_MANAGED_START)) continue;
    const stripped = fsx.strip(current);
    if (normalizeNewlines(stripped) === normalizeNewlines(current)) continue;
    let head: string;
    try {
      head = (await run(repoRoot, ["show", `HEAD:${rel}`], GIT_TIMEOUT_MS)).stdout;
    } catch {
      continue;
    }
    if (normalizeNewlines(stripped) === normalizeNewlines(head)) out.push(rel);
  }
  return [...new Set(out)];
}

/** 合并成功但托管块回注失败的统计（返回给调用方如实告知，不阻断合并结果）。 */
export interface ManagedBlockMergeSuccess {
  ok: true;
  reinjectFailed?: string[];
}

/**
 * 带着「仅托管块差异」路径合并：临时恢复 HEAD 版本 → 合并 → 幂等重新注入托管块。
 *
 * 任何异常都先把原始内容写回去再返回失败 —— 绝不丢用户内容、绝不自动提交、
 * 绝不删分支。合并失败沿用 mergeBranch 原有的中间态归属判定与 abort 逻辑。
 */
export async function mergeBranchWithManagedBlock(options: {
  repoRoot: string;
  branch: string;
  managedOnlyPaths: readonly string[];
  deps?: ManagedBlockMergeDeps;
}): Promise<ManagedBlockMergeSuccess | { ok: false; error: string }> {
  const fsx = managedBlockFs(options.deps);
  const rels = [...new Set(options.managedOnlyPaths)].filter(isRepoRelativePath);
  if (rels.length === 0) {
    return mergeBranch({ repoRoot: options.repoRoot, branch: options.branch, deps: options.deps });
  }

  interface Backup {
    rel: string;
    abs: string;
    original: string;
    pointers: string[];
  }
  const backups: Backup[] = [];
  const restoreAll = async (): Promise<string[]> => {
    const failures: string[] = [];
    for (const backup of backups) {
      try {
        await fsx.write(backup.abs, backup.original);
      } catch (error) {
        failures.push(`${backup.rel}: ${errorMessage(error)}`);
      }
    }
    return failures;
  };

  const run = options.deps?.run ?? defaultGitRunner;
  try {
    for (const rel of rels) {
      const abs = path.join(options.repoRoot, rel);
      const original = await fsx.read(abs);
      if (original === null) continue; // 文件已不在 —— 没什么可恢复
      const head = (await run(options.repoRoot, ["show", `HEAD:${rel}`], GIT_TIMEOUT_MS)).stdout;
      backups.push({ rel, abs, original, pointers: fsx.pointers(original) });
      await fsx.write(abs, head);
    }
  } catch (error) {
    const failures = await restoreAll();
    const suffix = failures.length > 0 ? `; failed to restore original content: ${failures.join(", ")}` : "";
    return {
      ok: false,
      error: `failed to prepare managed-block paths for merge: ${errorMessage(error)}${suffix}`,
    };
  }

  let result: Awaited<ReturnType<typeof mergeBranch>>;
  try {
    result = await mergeBranch({
      repoRoot: options.repoRoot,
      branch: options.branch,
      deps: options.deps,
    });
  } catch (error) {
    const failures = await restoreAll();
    const suffix = failures.length > 0 ? `; failed to restore original content: ${failures.join(", ")}` : "";
    return { ok: false, error: `${errorMessage(error)}${suffix}` };
  }

  if (!result.ok) {
    const failures = await restoreAll();
    return failures.length > 0
      ? { ok: false, error: `${result.error}; failed to restore original content: ${failures.join(", ")}` }
      : result;
  }

  const reinjectFailed: string[] = [];
  for (const backup of backups) {
    try {
      const merged = await fsx.read(backup.abs);
      if (merged === null) continue; // 分支删掉了这个文件 —— 绝不复活宿主产物
      const next = fsx.inject(merged, backup.pointers);
      if (next !== merged) await fsx.write(backup.abs, next);
    } catch (error) {
      reinjectFailed.push(`${backup.rel}: ${errorMessage(error)}`);
    }
  }
  return reinjectFailed.length > 0 ? { ok: true, reinjectFailed } : { ok: true };
}

// ---------------------------------------------------------------------------
// slash 回合任务：备份用户脏文件后越过重叠守卫合并
// ---------------------------------------------------------------------------
//
// 由 slash 命令回合派发的子会话，用户明确要求「直接放行」。但 git merge 会拒绝
// 覆盖工作区里未提交的改动 —— 所以放行不能是「忽略重叠硬合」，必须先把这些
// 文件**逐字节**备份到仓库外，清掉工作区冲突路径，再合；成功时备份留给用户
// 取回，失败 / 异常时原样还原（含索引），仓库不留下半截 MERGE_HEAD。
//
// 仅托管块差异的路径优先级更高：它不进备份清单，继续走
// mergeBranchWithManagedBlock 的「临时恢复 HEAD → 合并 → 幂等回注」，能不动
// 用户文件就不动。

/** 备份根目录测试覆盖钩子（与 worktree 根覆盖同款；生产恒为 null）。 */
export type MergeBackupRootTestOverride = (repoRoot: string) => string;
let testMergeBackupRootOverride: MergeBackupRootTestOverride | null = null;

/** 仅供测试：安装 / 恢复（`null`）备份根覆盖。 */
export function setMergeBackupRootForTests(
  override: MergeBackupRootTestOverride | null,
): void {
  testMergeBackupRootOverride = override;
}

/**
 * 合并备份的根目录（**仓库外**，CLI 全局目录 `~/.iflow/super/...`）。
 *
 * 不用系统临时目录：临时清理会扫掉它，用户还没取回的改动会凭空消失。按
 * `superRepoKey` 分仓，跨仓库清理不会互相误伤。每份备份一个子目录，名字 =
 * `<时间戳36>-<分支slug>-<随机后缀>`，确定性可通过注入 now/suffix 测试。
 */
export function mergeBackupRoot(
  repoRoot: string,
  globalDir: string = superGlobalDir(),
): string {
  const override = testMergeBackupRootOverride?.(repoRoot);
  if (override !== undefined) return override;
  return path.join(globalDir, "super", "merge-backups", superRepoKey(repoRoot));
}

/** 每个仓库最多保留多少份备份；超出按清单 createdAt 从旧到新删（防无限堆积）。 */
export const MAX_MERGE_BACKUPS = 10;

/** 备份清单文件名；prune 只认带这份清单的子目录，绝不误删用户数据。 */
const MERGE_BACKUP_MANIFEST = "iflow-merge-backup.json";

export interface DirtyBackupMergeDeps extends ManagedBlockMergeDeps {
  /** 时钟（单测注入固定值，让目录名确定）。 */
  now?: () => number;
  /** 目录名随机后缀（单测注入固定值）。 */
  suffix?: () => string;
  /** 单测注入：替换真正的合并调用，用来制造失败 / 抛错路径。 */
  merge?: (options: {
    repoRoot: string;
    branch: string;
    managedOnlyPaths: readonly string[];
  }) => Promise<ManagedBlockMergeSuccess | { ok: false; error: string }>;
}

export interface DirtyBackupMergeSuccess {
  ok: true;
  /** 备份目录（仓库外）：合并成功后保留，并把位置如实告诉用户。 */
  backupDir: string;
  /** 实际备份的相对路径。 */
  backedUp: string[];
  reinjectFailed?: string[];
}

export interface DirtyBackupMergeFailure {
  ok: false;
  error: string;
  backupDir: string;
  /** 逐字节恢复失败的路径（正常为空）。 */
  restoreFailures: string[];
}

export type DirtyBackupMergeResult = DirtyBackupMergeSuccess | DirtyBackupMergeFailure;

interface DirtyBackupFile {
  rel: string;
  abs: string;
  /** 原始字节（备份与恢复都走 Buffer，绝不经过 utf8 解码）。 */
  data: Buffer | null;
  mode: number;
  tracked: boolean;
}

/**
 * 列出未跟踪文件（相对仓库根、正斜杠；排除宿主生成的索引产物）。
 *
 * `inspectWorkingTree` 只暴露未跟踪文件**数量**，备份必须知道具体路径 ——
 * 分支新增文件与用户未跟踪文件同名时 git 会在动手前拒绝合并，这类冲突也要
 * 备份。查询失败一律按空处理（保守：少备份一个，绝不因此误报）。
 */
export async function listUntrackedPaths(repoRoot: string): Promise<string[]> {
  try {
    const { stdout } = await git(repoRoot, [
      "ls-files",
      "--others",
      "--exclude-standard",
      "-z",
    ]);
    return splitNul(stdout).filter(
      (file) =>
        isRepoRelativePath(file) && !file.startsWith(GENERATED_INDEX_PATH_PREFIX),
    );
  } catch {
    return [];
  }
}

/**
 * 清理过旧备份：只回收带 `iflow-merge-backup.json` 的目录，按 mtime 保留最近
 * `keep` 份。清理是 best-effort（失败静默），绝不因此挡住合并。
 */
async function pruneMergeBackups(root: string, keep: number): Promise<void> {
  if (keep <= 0) return;
  let entries: Dirent[];
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return;
  }
  const candidates: { name: string; created: number }[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const abs = path.join(root, entry.name);
    try {
      const manifest = path.join(abs, MERGE_BACKUP_MANIFEST);
      await lstat(manifest);
      let created = (await stat(abs)).mtimeMs;
      try {
        const parsed = JSON.parse(await readFile(manifest, "utf8")) as { createdAt?: number };
        if (typeof parsed.createdAt === "number" && Number.isFinite(parsed.createdAt)) {
          created = parsed.createdAt;
        }
      } catch {
        // 清单损坏：回退到 mtime，仍然只认带清单的目录。
      }
      candidates.push({ name: entry.name, created });
    } catch {
      // 不是我们的备份目录 —— 一个字节都不碰。
    }
  }
  candidates.sort((a, b) => b.created - a.created || (a.name < b.name ? 1 : -1));
  for (const old of candidates.slice(keep)) {
    try {
      await rm(path.join(root, old.name), { recursive: true, force: true });
    } catch {
      // 清理由下一次再试；备份本身绝不能因为清理失败而被删。
    }
  }
}

/**
 * 备份用户脏文件 → 清掉冲突路径 → 合并分支。
 *
 * 契约：
 *  - 成功：`backupDir` 永久保留，用户从那里取回被让路的改动；
 *  - 失败 / 异常：所有文件逐字节写回原路径（含权限位），git 索引原件写回，
 *    本次合并留下的 MERGE_HEAD 一律 abort；`restoreFailures` 如实回报。
 *  - 全程不 `git add` / `git commit`、不删分支；仅托管块差异路径不进备份。
 */
export async function mergeBranchWithDirtyBackups(options: {
  repoRoot: string;
  branch: string;
  /** 与 preview.paths 求交后的用户脏**已跟踪**路径（已排除 managedOnly）。 */
  trackedPaths: readonly string[];
  /** 与 preview.paths 同名的未跟踪文件。 */
  untrackedPaths: readonly string[];
  /** 仅托管块差异路径（优先级更高，不备份，交给合并函数原样处理）。 */
  managedOnlyPaths: readonly string[];
  /** 备份根目录（单测注入；生产走 mergeBackupRoot）。 */
  backupRoot?: string;
  deps?: DirtyBackupMergeDeps;
}): Promise<DirtyBackupMergeResult> {
  const d = mergeDeps(options.deps);
  const now = options.deps?.now ?? Date.now;
  const createdAt = now();
  const suffix =
    options.deps?.suffix ??
    (() => createHash("sha1").update(`${createdAt}-${Math.random()}`).digest("hex").slice(0, 6));
  const root = options.backupRoot ?? mergeBackupRoot(options.repoRoot);
  const dir = path.join(
    root,
    `${createdAt.toString(36)}-${sanitizeWorktreeName(options.branch)}-${suffix()}`,
  );

  // 入口再确认一次：仓库已经停在别人的 merge/rebase 上时，既不叠加也不 abort。
  if (await detectInProgress(options.repoRoot, d)) {
    return {
      ok: false,
      error: "a git operation is already in progress; the merge was not started",
      backupDir: dir,
      restoreFailures: [],
    };
  }

  // 备份索引原件：合并失败时把「暂存了什么」也逐字节还原。
  const indexAbs = await d
    .run(options.repoRoot, ["rev-parse", "--git-path", "index"], GIT_TIMEOUT_MS)
    .then((r) => path.resolve(options.repoRoot, r.stdout.trim()))
    .catch(() => "");
  let indexData: Buffer | null = null;
  if (indexAbs) {
    try {
      indexData = await readFile(indexAbs);
    } catch {
      indexData = null;
    }
  }

  const files: DirtyBackupFile[] = [];
  const restoreAll = async (): Promise<string[]> => {
    const failures: string[] = [];
    for (const file of files) {
      try {
        if (file.data === null) {
          await rm(file.abs, { force: true });
        } else {
          await mkdir(path.dirname(file.abs), { recursive: true });
          await writeFile(file.abs, file.data);
          await chmod(file.abs, file.mode);
        }
      } catch (error) {
        failures.push(`${file.rel}: ${errorMessage(error)}`);
      }
    }
    if (indexAbs && indexData) {
      try {
        await writeFile(indexAbs, indexData);
      } catch (error) {
        failures.push(`(git index): ${errorMessage(error)}`);
      }
    }
    return failures;
  };
  /** 只 abort 本次合并留下的中间态（进入函数时已确认仓库没有中间态）。 */
  const abortOurs = async (): Promise<string> => {
    if ((await detectInProgress(options.repoRoot, d)) !== "merge") return "";
    try {
      await d.run(options.repoRoot, ["merge", "--abort"], GIT_TIMEOUT_MS);
      return "";
    } catch (error) {
      return `; automatic merge --abort failed (${errorMessage(error)}); please run git merge --abort manually`;
    }
  };

  try {
    await mkdir(dir, { recursive: true });
    const managed = new Set(options.managedOnlyPaths);
    const rels = [
      ...new Set([
        ...options.trackedPaths.filter((rel) => isRepoRelativePath(rel) && !managed.has(rel)),
        ...options.untrackedPaths.filter((rel) => isRepoRelativePath(rel) && !managed.has(rel)),
      ]),
    ];
    const trackedSet = new Set(options.trackedPaths);
    for (const rel of rels) {
      const abs = path.join(options.repoRoot, rel);
      let info: Stats | null = null;
      try {
        info = await lstat(abs);
      } catch {
        // 已跟踪但工作区里被删掉了：没有字节可备份，恢复时再删一次。
      }
      if (info && !info.isFile()) {
        throw new Error(`refusing to back up non-regular path ${rel} (symlink or directory)`);
      }
      const data = info ? await readFile(abs) : null;
      files.push({ rel, abs, data, mode: info?.mode ?? 0o644, tracked: trackedSet.has(rel) });
      const backupAbs = path.join(dir, rel);
      await mkdir(path.dirname(backupAbs), { recursive: true });
      // 被删文件留一个空占位，清单里 deleted=true，恢复时删掉原路径。
      await writeFile(backupAbs, data ?? Buffer.alloc(0));
    }
    await writeFile(
      path.join(dir, MERGE_BACKUP_MANIFEST),
      JSON.stringify(
        {
          kind: "iflow-merge-backup",
          version: 1,
          repoRoot: options.repoRoot,
          branch: options.branch,
          createdAt,
          files: files.map((file) => ({
            rel: file.rel,
            tracked: file.tracked,
            deleted: file.data === null,
            bytes: file.data?.length ?? 0,
            mode: file.mode.toString(8),
          })),
        },
        null,
        2,
      ) + "\n",
      "utf8",
    );
    await pruneMergeBackups(root, MAX_MERGE_BACKUPS);
  } catch (error) {
    const restoreFailures = await restoreAll();
    return {
      ok: false,
      error: `failed to back up local changes: ${errorMessage(error)}`,
      backupDir: dir,
      restoreFailures,
    };
  }

  // 把冲突路径恢复成 HEAD：已跟踪的索引+工作区一起恢复；未跟踪的（会被分支
  // 新增的同名文件挡住）直接删掉 —— 字节都在备份里。
  try {
    const headPaths: string[] = [];
    const addedPaths: string[] = [];
    for (const file of files) {
      if (!file.tracked) continue;
      const probe = await d.runRaw(options.repoRoot, ["cat-file", "-e", `HEAD:${file.rel}`]);
      (probe.code === 0 ? headPaths : addedPaths).push(file.rel);
    }
    if (headPaths.length > 0) {
      await d.run(options.repoRoot, ["checkout", "HEAD", "--", ...headPaths], GIT_TIMEOUT_MS);
    }
    if (addedPaths.length > 0) {
      await d.run(
        options.repoRoot,
        ["rm", "-f", "--cached", "--ignore-unmatch", "--", ...addedPaths],
        GIT_TIMEOUT_MS,
      );
      for (const rel of addedPaths) await rm(path.join(options.repoRoot, rel), { force: true });
    }
    for (const file of files) {
      if (!file.tracked && file.data !== null) await rm(file.abs, { force: true });
    }
  } catch (error) {
    const restoreFailures = await restoreAll();
    return {
      ok: false,
      error: `failed to clear local changes before merge: ${errorMessage(error)}`,
      backupDir: dir,
      restoreFailures,
    };
  }

  const doMerge =
    options.deps?.merge ??
    ((o: {
      repoRoot: string;
      branch: string;
      managedOnlyPaths: readonly string[];
    }) => mergeBranchWithManagedBlock({ ...o, deps: options.deps }));
  let result: Awaited<ReturnType<typeof doMerge>>;
  try {
    result = await doMerge({
      repoRoot: options.repoRoot,
      branch: options.branch,
      managedOnlyPaths: options.managedOnlyPaths,
    });
  } catch (error) {
    const abortNote = await abortOurs();
    const restoreFailures = await restoreAll();
    return {
      ok: false,
      error: `merge threw: ${errorMessage(error)}${abortNote}`,
      backupDir: dir,
      restoreFailures,
    };
  }

  if (result.ok) {
    return {
      ok: true,
      backupDir: dir,
      backedUp: files.map((file) => file.rel),
      ...(result.reinjectFailed ? { reinjectFailed: result.reinjectFailed } : {}),
    };
  }

  const abortNote = await abortOurs();
  const restoreFailures = await restoreAll();
  const restoreNote =
    restoreFailures.length > 0
      ? `; failed to restore original content: ${restoreFailures.join(", ")}`
      : "; original local content was restored byte-for-byte";
  return {
    ok: false,
    error: `${result.error}${abortNote}${restoreNote}`,
    backupDir: dir,
    restoreFailures,
  };
}

export interface MergePreview {
  /** 能否预演（git 太旧 / 多个 merge base / 分支不可达时为 false → 调用方必须保守）。 */
  available: boolean;
  /** HEAD 与分支能否无冲突自动合并（available 为 false 时无意义）。 */
  clean: boolean;
  /**
   * 这次合并可能写入 / 删除的路径：两侧相对 merge-base 的改动并集（保守超集，
   * 正斜杠、相对仓库根）。调用方拿它与本地未提交的**已跟踪**改动求交。
   */
  paths: string[];
}

/**
 * 非破坏性合并预演。
 *
 * `git merge-tree --write-tree` 只操作对象库：写出的 tree 对象留在 loose
 * objects 里（无害、可 GC），**索引与工作区一律不动**，也不会留下 MERGE_HEAD。
 * 因此「会不会冲突」可以在真正 merge 之前问清楚 —— 冲突时连 `merge --abort`
 * 都不需要，仓库从头到尾没被碰过。
 *
 * 旧版 git（< 2.38，不认 `--write-tree`）与多个 merge base 的场景返回
 * `available: false`，调用方退回「要求工作区干净」的保守策略。
 */
export async function previewMerge(options: {
  repoRoot: string;
  branch: string;
  /** 单测注入（生产代码不传）。 */
  deps?: WorktreeMergeDeps;
}): Promise<MergePreview> {
  const d = mergeDeps(options.deps);
  const unavailable: MergePreview = { available: false, clean: false, paths: [] };
  let base: string;
  let childPaths: string[];
  let mainPaths: string[];
  try {
    // criss-cross 历史下不带 --all 的 merge-base 只返回一个 base 且不报错，
    // 基于它的冲突预演结论不可信 —— 多于一个 base 就退回保守策略。
    const bases = (
      await d.run(
        options.repoRoot,
        ["merge-base", "--all", "HEAD", options.branch],
        GIT_TIMEOUT_MS,
      )
    ).stdout
      .trim()
      .split(/\r?\n/)
      .filter((line) => line.length > 0);
    if (bases.length !== 1) return unavailable;
    base = bases[0]!;
    childPaths = await changedPaths(d.run, options.repoRoot, base, options.branch);
    mainPaths = await changedPaths(d.run, options.repoRoot, base, "HEAD");
  } catch {
    return unavailable;
  }
  const paths = [...new Set([...childPaths, ...mainPaths])];
  const probe = await d.runRaw(options.repoRoot, [
    "merge-tree",
    "--write-tree",
    "HEAD",
    options.branch,
  ]);
  if (probe.code === 0) return { available: true, clean: true, paths };
  // exit code 1 = 合并有冲突；>1 或进程级失败 = 命令不可用（旧版 git 等）。
  if (probe.code === 1) return { available: true, clean: false, paths };
  return unavailable;
}

/** 两个提交之间改动过的路径（`--no-renames`：重命名拆成删除 + 新增）。 */
async function changedPaths(
  run: WorktreeGitRunner,
  repoRoot: string,
  from: string,
  to: string,
): Promise<string[]> {
  const { stdout } = await run(
    repoRoot,
    ["diff", "--no-renames", "--name-only", "-z", from, to],
    GIT_TIMEOUT_MS,
  );
  return splitNul(stdout);
}

/** `-z` 输出的 NUL 分隔列表（路径里可能含空格 / 换行，不能按行拆）。 */
function splitNul(text: string): string[] {
  return text.split("\0").filter((entry) => entry.length > 0);
}

// ---------------------------------------------------------------------------
// 集成：把子会话的改动带回主工作区（自动合并 / PR）
// ---------------------------------------------------------------------------

/**
 * 主工作区的状态。
 *
 * `clean === false` 本身**不是**拒绝合并的理由：git 能安全地把未提交改动带着
 * 一起合并，只要这次合并不碰那些文件。真正必须让路的只有两种情况 ——
 * 仓库停在 merge / rebase / cherry-pick 中间态（不能再叠一次合并），以及
 * 合并会改动的路径与「已跟踪文件的未提交改动」有交集（`trackedPaths`，调用方
 * 与 `previewMerge().paths` 求交后判断）。未跟踪文件单独计（`untrackedCount`）：
 * git 只在合并要创建同名文件时才拒绝，而且拒绝发生在动手之前、工作区不变。
 */
/** 仓库可能停住的所有 git 操作中间态。 */
export type MergeInProgress = "merge" | "rebase" | "cherry-pick" | "revert" | "sequencer";

export interface WorkingTreeState {
  /** 状态是否真的读到了（false = git 不可用 / 仓库损坏，调用方必须保守处理）。 */
  available: boolean;
  clean: boolean;
  /** 未提交的条目数（已跟踪改动路径数 + 未跟踪文件数）。 */
  dirtyCount: number;
  /** 仓库是否停在任何 git 操作中间态（含 revert / sequencer）。 */
  inProgress: MergeInProgress | null;
  /** 已跟踪文件的未提交改动路径（含删除与重命名两侧；相对仓库根、正斜杠）。 */
  trackedPaths: string[];
  /** 未跟踪文件数。 */
  untrackedCount: number;
}

/**
 * 仓库是否停在任何 git 操作中间态（只读探测）。
 *
 * 判据是 git 自己的中间态标记文件 / 目录：MERGE_HEAD / REBASE_HEAD /
 * CHERRY_PICK_HEAD / REVERT_HEAD 以及 rebase-merge、rebase-apply、sequencer
 * 目录。任一存在就说明有人（用户或我们）正在这个仓库里做一次 git 操作 ——
 * 自动合并必须让路，abort 也必须区分「我们这次留下的」与「用户先前就在做的」。
 * 撤销用户的中间态等于替用户毁掉工作。
 */
export async function detectInProgress(
  repoRoot: string,
  deps?: WorktreeMergeDeps,
): Promise<MergeInProgress | null> {
  const d = mergeDeps(deps);
  const has = (name: string): Promise<boolean> => d.marker(repoRoot, name);
  if (await has("MERGE_HEAD")) return "merge";
  if (await has("REBASE_HEAD")) return "rebase";
  if (await has("rebase-merge")) return "rebase";
  if (await has("rebase-apply")) return "rebase";
  if (await has("CHERRY_PICK_HEAD")) return "cherry-pick";
  if (await has("REVERT_HEAD")) return "revert";
  if (await has("sequencer")) return "sequencer";
  return null;
}

/**
 * 宿主生成的代码索引前缀（相对仓库根；git 的路径输出恒为正斜杠）。
 *
 * `.iflow/index/` 是扩展宿主写出的索引产物，不代表用户的未提交工作，不该让
 * 工作区被判脏、进而阻断子会话分支的自动合并。判定刻意只认这一个前缀：
 * `.iflow/knowledge/` 等其它条目依然是未跟踪文件，行为不变。
 */
const GENERATED_INDEX_PATH_PREFIX = ".iflow/index/";

export async function inspectWorkingTree(repoRoot: string): Promise<WorkingTreeState> {
  // `git diff HEAD` 覆盖已暂存 + 未暂存的已跟踪改动（不含未跟踪文件）；
  // `--no-renames` 让重命名拆成删除 + 新增两侧，两边路径都进集合（保守）。
  // `-z` 用 NUL 分隔，路径里即便有空格 / 换行也不会被转义或拆错。
  let trackedPaths: string[];
  let untrackedCount: number;
  try {
    const tracked = await git(repoRoot, ["diff", "--no-renames", "--name-only", "-z", "HEAD"]);
    trackedPaths = splitNul(tracked.stdout);
    const untracked = await git(repoRoot, ["ls-files", "--others", "--exclude-standard", "-z"]);
    // 只把宿主生成的索引产物从「脏」计数里摘掉；前缀带尾斜杠，避免误伤
    // `.iflow/index.ts` 之类同名的用户文件。
    untrackedCount = splitNul(untracked.stdout).filter(
      (file) => !file.startsWith(GENERATED_INDEX_PATH_PREFIX),
    ).length;
  } catch {
    // 连状态都拿不到 —— 保守当作不可合并。
    return {
      available: false,
      clean: false,
      dirtyCount: 0,
      inProgress: null,
      trackedPaths: [],
      untrackedCount: 0,
    };
  }
  const inProgress = await detectInProgress(repoRoot);
  const dirtyCount = trackedPaths.length + untrackedCount;
  return {
    available: true,
    clean: dirtyCount === 0 && inProgress === null,
    dirtyCount,
    inProgress,
    trackedPaths,
    untrackedCount,
  };
}

/** 工作区的当前分支（detached HEAD 时为 null）。 */
export async function currentBranch(repoRoot: string): Promise<string | null> {
  try {
    const { stdout } = await git(repoRoot, ["rev-parse", "--abbrev-ref", "HEAD"]);
    const name = stdout.trim();
    return name && name !== "HEAD" ? name : null;
  } catch {
    return null;
  }
}

/** origin 的 URL；没有配置 origin 时为 null。 */
export async function remoteOriginUrl(repoRoot: string): Promise<string | null> {
  try {
    const { stdout } = await git(repoRoot, ["remote", "get-url", "origin"]);
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

/**
 * gh 探测失败后的缓存有效期（毫秒）。
 *
 * 成功结果永久缓存（gh 一旦可用就不会中途消失）；失败只缓存 TTL —— gh 可能是
 * 会话途中才装上 / 才完成登录 / PATH 才刷新，永久缓存会让整个进程永远以为它
 * 不存在（AGENTS.md 陷阱 #18 的纪律是「异步探测、失败不缓存」，这里给失败
 * 一个短 TTL 兼顾不重复 spawn）。TTL 内仍复用上一次结果，并发去重保留。
 */
export const GH_PROBE_FAILURE_TTL_MS = 60_000;

/** gh 探测的可注入依赖（**仅供单测**；生产代码一律不传）。 */
export interface GhProbeDeps {
  /** 执行 `gh --version`；默认走异步 execFile（不阻塞扩展宿主）。 */
  exec?: () => Promise<unknown>;
  /** 时钟（毫秒）；默认 `Date.now`，单测注入可控时钟验证 TTL。 */
  now?: () => number;
}

let ghProbe: Promise<boolean> | null = null;
/** 最近一次**失败**的时间戳；成功永久缓存时保持 null。 */
let ghProbeFailedAt: number | null = null;

/** 仅供单测：清空 gh 探测缓存（生产代码不调用）。 */
export function resetGhProbeForTests(): void {
  ghProbe = null;
  ghProbeFailedAt = null;
}

export function ghAvailable(deps?: GhProbeDeps): Promise<boolean> {
  const now = deps?.now ?? Date.now;
  // 成功（failedAt === null）永久缓存；失败只在 TTL 内复用。
  if (
    ghProbe !== null &&
    (ghProbeFailedAt === null || now() - ghProbeFailedAt < GH_PROBE_FAILURE_TTL_MS)
  ) {
    return ghProbe;
  }
  // TTL 到期 → 允许重试；并发调用共享同一个 probe，不会各自 spawn 一个 gh。
  const exec =
    deps?.exec ??
    (() =>
      execFileAsync("gh", ["--version"], {
        timeout: GIT_TIMEOUT_MS,
        windowsHide: true,
        encoding: "utf8",
      }));
  ghProbeFailedAt = null;
  const probe = exec().then(
    () => true,
    () => false,
  );
  ghProbe = probe;
  void probe.then((available) => {
    // 只有本次 probe 仍是缓存中的那一个才打失败时间戳，避免旧探测的迟到回包
    // 污染后来重试的时间窗口。
    if (!available && ghProbe === probe) ghProbeFailedAt = now();
  });
  return probe;
}

/** 推送分支到远程（不做 force push）。 */
export async function pushBranch(options: {
  repoRoot: string;
  branch: string;
  remote?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await git(options.repoRoot, [
      "push",
      options.remote ?? "origin",
      `${options.branch}:${options.branch}`,
    ]);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

/**
 * 用 gh 创建 PR。gh 缺失 / 未登录 / 无远程时返回错误原文 —— 调用方据此
 * 如实标注「PR 未创建」并保留分支，绝不假装成功。
 */
export async function createPullRequest(options: {
  repoRoot: string;
  branch: string;
  base: string;
  title: string;
  body: string;
}): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  try {
    const { stdout } = await execFileAsync(
      "gh",
      [
        "pr",
        "create",
        "--head",
        options.branch,
        "--base",
        options.base,
        "--title",
        options.title,
        "--body",
        options.body,
      ],
      {
        cwd: options.repoRoot,
        timeout: GIT_TIMEOUT_MS,
        windowsHide: true,
        maxBuffer: GIT_MAX_BUFFER,
        encoding: "utf8",
      },
    );
    const match = /(https?:\/\/\S+)/.exec(stdout ?? "");
    return { ok: true, url: match?.[1] ?? "" };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

/** worktree 列表（porcelain 输出；路径已做 realpath 归一）。 */
export async function listWorktrees(repoRoot: string): Promise<{ path: string; branch: string | null }[]> {
  try {
    const { stdout } = await git(repoRoot, ["worktree", "list", "--porcelain"]);
    const result: { path: string; branch: string | null }[] = [];
    let currentPath: string | null = null;
    for (const line of stdout.split(/\r?\n/)) {
      if (line.startsWith("worktree ")) {
        currentPath = line.slice("worktree ".length).trim();
      } else if (line.startsWith("branch ") && currentPath) {
        // porcelain prints the FULL ref ("refs/heads/iflow/super/x"); the
        // callers compare against short branch names.
        result.push({
          path: currentPath,
          branch: line.slice("branch ".length).trim().replace(/^refs\/heads\//, ""),
        });
        currentPath = null;
      } else if (line === "detached" && currentPath) {
        result.push({ path: currentPath, branch: null });
        currentPath = null;
      }
    }
    // git 打印的是 realpath 形式，而调用方手里的路径常常还是链接形式
    // （macOS `/var` → `/private/var`、Windows 目录联接）。统一归一到真实
    // 路径，残留清扫才能把它与自己的目录枚举结果对上。
    return await Promise.all(
      result.map(async (item) => ({
        ...item,
        path: await realPathOrLexical(
          path.isAbsolute(item.path) ? item.path : path.resolve(repoRoot, item.path),
        ),
      })),
    );
  } catch {
    return [];
  }
}

async function git(
  cwd: string,
  args: string[],
  options?: { timeoutMs?: number; identity?: boolean },
): Promise<{ stdout: string; stderr: string }> {
  const result = await execFileAsync("git", args, {
    cwd,
    timeout: options?.timeoutMs ?? GIT_TIMEOUT_MS,
    windowsHide: true,
    maxBuffer: GIT_MAX_BUFFER,
    encoding: "utf8",
    // 只影响本次子进程：spawn 的 env 覆盖用户级 GIT_* 变量，但不碰 git config，
    // 也不影响用户手动执行的 git 命令。
    ...(options?.identity
      ? { env: { ...process.env, ...IFLOW_GIT_IDENTITY_ENV } }
      : {}),
  });
  return { stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

/**
 * 与 `git()` 同源，但把子进程退出码原样返回而不是抛错。
 *
 * `git merge-tree --write-tree` 用退出码表达语义（0 = 干净、1 = 冲突、
 * >1 = 命令失败），三个结果必须分开处理：把冲突当成「命令不可用」会让调用方
 * 退到保守策略多绕一圈，反过来把不可用当成冲突则会误报。
 */
async function gitRaw(
  cwd: string,
  args: string[],
): Promise<{ code: number; stdout: string; stderr: string }> {
  try {
    const result = await execFileAsync("git", args, {
      cwd,
      timeout: GIT_TIMEOUT_MS,
      windowsHide: true,
      maxBuffer: GIT_MAX_BUFFER,
      encoding: "utf8",
    });
    return { code: 0, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
  } catch (error) {
    const failure = error as { code?: unknown; stdout?: unknown; stderr?: unknown };
    return {
      code: typeof failure.code === "number" ? failure.code : -1,
      stdout: typeof failure.stdout === "string" ? failure.stdout : "",
      stderr: typeof failure.stderr === "string" ? failure.stderr : "",
    };
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    // execFile 的 message 形如 "Command failed: git …\n<stderr>"，取 stderr 那段更有用。
    const text = error.message;
    const nl = text.indexOf("\n");
    return nl >= 0 ? text.slice(nl + 1).trim() || text : text;
  }
  return String(error);
}
