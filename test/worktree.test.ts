import { describe, it, expect, afterAll, beforeAll, vi } from "vitest";

// 本文件跑真实 git（建仓 / worktree / 分支删除），在 CI runner 与全量并发下
// 单个用例可能跑十几秒。按文件放宽超时，不动全局 testTimeout。
vi.setConfig({ testTimeout: 60000, hookTimeout: 60000 });
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  rmdirSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { removeTempDir } from "./helpers/temp-dir";
import {
  branchHasUnmergedCommits,
  commitWorktree,
  comparisonPathKey,
  createWorktree,
  currentBranch,
  detectInProgress,
  ensureSuperIsolationIgnored,
  externalSuperWorktreeRoot,
  findManagedBlockOnlyPaths,
  ghAvailable,
  GH_PROBE_FAILURE_TTL_MS,
  homeSuperWorktreeRoot,
  inspectWorktreeState,
  inspectWorkingTree,
  isBranchMerged,
  MAX_MERGE_BACKUPS,
  listUntrackedPaths,
  listWorktrees,
  mergeBranch,
  mergeBranchWithDirtyBackups,
  mergeBranchWithManagedBlock,
  previewMerge,
  probeGitRepo,
  remoteOriginUrl,
  removeWorktree,
  resetGhProbeForTests,
  resolveSuperWorktreeRoot,
  sanitizeWorktreeName,
  setMergeBackupRootForTests,
  setSuperWorktreeRootForTests,
  superBranchName,
  superIsolationDir,
  superRepoKey,
  superWorktreeRoot,
  superWorktreeRoots,
  worktreeHasUncommittedChanges,
  worktreePathFor,
} from "../src/panel/worktree.js";
import { normalizePathKey as sharedNormalizePathKey } from "../shared/path-key.js";
import {
  IFLOW_GIT_AUTHOR_EMAIL,
  IFLOW_GIT_AUTHOR_NAME,
} from "../shared/super-git-identity.js";
import {
  INDEX_MANAGED_START,
  INDEX_POINTER,
  setManagedIndexBlock,
} from "../src/memory/init-index.js";

const roots: string[] = [];
/** 装着 symlink/junction 的临时父目录（清理时先拆链接，再删目录）。 */
const linkParents: string[] = [];

/**
 * 测试专用 worktree 根（mkdtemp 临时目录）。
 *
 * 不注入时，仓库子目录场景下的 `worktreePathFor` 会回退到真实的
 * `~/.iflow/super/worktrees/<repoKey>` —— 每跑一次测试就在用户 homedir 下
 * 留一组目录（本机已积累 500+ 条）。这里统一把落点改到临时根，生产默认
 * 行为不变；`afterAll` 里恢复钩子并删掉整棵临时树。
 */
const testWorktreeRoot = mkdtempSync(path.join(tmpdir(), "iflow-wt-root-"));

beforeAll(() => {
  setSuperWorktreeRootForTests((repo) => path.join(testWorktreeRoot, superRepoKey(repo)));
});

function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", args, {
    cwd,
    windowsHide: true,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/** 用户全局 git 身份快照（未设置时为空），用于证明宿主没有写用户 config。 */
function globalGitIdentity(): string {
  const read = (key: string): string => {
    try {
      return git(process.cwd(), "config", "--global", "--get", key).trim();
    } catch {
      return "";
    }
  };
  return `${read("user.name")}|${read("user.email")}`;
}

/** A real git repo with one commit — worktrees need actual git. */
function makeRepo(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "iflow-wt-"));
  roots.push(dir);
  git(dir, "init");
  git(dir, "-c", "user.name=test", "-c", "user.email=test@example.com", "config", "user.name", "test");
  git(dir, "-c", "user.name=test", "-c", "user.email=test@example.com", "config", "user.email", "test@example.com");
  // No CRLF translation: the assertions compare file CONTENT, and Windows'
  // default core.autocrlf would rewrite "\n" as "\r\n" on checkout.
  git(dir, "config", "core.autocrlf", "false");
  writeFileSync(path.join(dir, "a.txt"), "one\n", "utf8");
  git(dir, "add", "-A");
  git(dir, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "init");
  return dir;
}

/** A fresh, never-existing worktree target path (git requires it to be absent). */
function targetPath(name: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), "iflow-wt-target-"));
  roots.push(dir);
  return path.join(dir, name);
}

/**
 * 造一个「链接形态的仓库根」：真实仓库在 `repo`，另一个路径通过 symlink /
 * junction 指向它。
 *
 * 这是在复刻 macOS CI 的真实形态：`os.tmpdir()` 给的是 `/var/folders/...`，
 * 而 git 的 `rev-parse --show-toplevel` / `worktree list` 输出的是 realpath
 * 形式 `/private/var/folders/...`。Windows 上的目录联接（junction）同样会被
 * git 解析成目标路径，因此这个坑在 Windows 上也能 1:1 复现（不需要管理员
 * 权限），macOS / Linux 用普通目录符号链接。
 *
 * 建立失败时返回真实仓库路径 —— 调用方据此 `ctx.skip()`，绝不静默假装跑过。
 */
function makeLinkedRepo(repo: string): string {
  const parent = mkdtempSync(path.join(tmpdir(), "iflow-wt-link-"));
  const link = path.join(parent, "link");
  try {
    symlinkSync(repo, link, process.platform === "win32" ? "junction" : "dir");
  } catch {
    rmSync(parent, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    return repo;
  }
  linkParents.push(parent);
  return link;
}

/** 拆掉 makeLinkedRepo 建的链接（Windows junction 要用 rmdir，POSIX 用 unlink）。 */
function removeLinkedRoot(parent: string): void {
  const link = path.join(parent, "link");
  try {
    unlinkSync(link);
  } catch {
    try {
      rmdirSync(link);
    } catch {
      // 已经不在 / 不是链接：下面的递归删除会兜底。
    }
  }
  rmSync(parent, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
}

/** Read a file with CRLF normalized (checkout may translate line endings). */
function readText(file: string): string {
  return readFileSync(file, "utf8").replace(/\r\n/g, "\n");
}

afterAll(async () => {
  setSuperWorktreeRootForTests(null);
  for (const parent of linkParents) removeLinkedRoot(parent);
  // 临时树里的 git 子进程可能刚退出、句柄尚未释放（Windows 上 EPERM），
  // 统一走有界重试 + 只读位兜底；重试耗尽仍失败会如实抛错，不静默吞。
  for (const root of roots) await removeTempDir(root);
  await removeTempDir(testWorktreeRoot);
});

describe("worktree · 测试根隔离（守卫）", () => {
  it("测试进程内 worktree 根落在 mkdtemp 临时根下，不落在真实 homedir 落点", () => {
    // Windows 上 os.tmpdir() 本身在 os.homedir() 之下，所以不能断言「不以
    // homedir 开头」；要挡的是生产落点 `~/.iflow/super/worktrees`。
    const syntheticRepo = path.join(tmpdir(), "iflow-wt-guard", "repo");
    const root = superWorktreeRoot(syntheticRepo);
    const realHomeRoot = path.resolve(path.join(homedir(), ".iflow", "super", "worktrees"));

    expect(root.startsWith(testWorktreeRoot + path.sep)).toBe(true);
    expect(path.resolve(root).startsWith(realHomeRoot + path.sep)).toBe(false);
    // worktreePathFor 与残留扫描集合也必须走临时根，不回头碰 homedir。
    expect(worktreePathFor(syntheticRepo, "guard", "x").startsWith(root + path.sep)).toBe(true);
    expect(superWorktreeRoots(syntheticRepo).some((candidate) =>
      path.resolve(candidate).startsWith(realHomeRoot + path.sep),
    )).toBe(false);
  });
});

describe("worktree · 命名（纯函数）", () => {
  it("中文标题折叠成安全的 slug", () => {
    expect(sanitizeWorktreeName("修复登录跳转")).toBe("修复登录跳转");
    expect(sanitizeWorktreeName("Fix Login")).toBe("fix-login");
    expect(sanitizeWorktreeName("fix  the__login")).toBe("fix-the-login");
    expect(sanitizeWorktreeName("")).toBe("task");
    expect(sanitizeWorktreeName("!!!")).toBe("task");
  });

  it("slug 不含路径分隔符", () => {
    const slug = sanitizeWorktreeName("../../etc/passwd");
    expect(slug).not.toContain("/");
    expect(slug).not.toContain("\\");
    expect(slug).not.toContain("..");
  });

  it("分支名落在专属命名空间下", () => {
    expect(superBranchName("fix-login")).toBe("iflow/super/fix-login");
  });
});

describe("worktree · 新根位置策略（纯函数）", () => {
  /**
   * 平台无关的绝对仓库路径。旧写法 `path.join("C:", "work", "api")` 在 POSIX
   * 上会得到相对路径 `C:/work/api`，`path.resolve` 后祖先链一直走到仓库根，
   * 撞上仓库自己的 AGENTS.md，于是被误判为「不安全 → 回退主仓内」。
   */
  const repo = path.resolve(tmpdir(), "work", "api");

  it("祖先链安全时，worktree 根落在主仓外的兄弟目录（避免祖先 AGENTS.md 重复注入）", () => {
    // 注入「任何位置都不存在」的探针：把「安全检查通过」与真实磁盘隔离，
    // 断言只针对路径策略本身，不受运行机器的临时目录内容影响。
    const resolved = resolveSuperWorktreeRoot(repo, { exists: () => false });
    expect(resolved).toEqual({
      root: path.join(path.dirname(repo), "api-super-worktrees"),
      external: true,
    });
    expect(externalSuperWorktreeRoot(repo)).toBe(resolved.root);
  });

  it("祖先链含 .git / AGENTS.md / IFLOW.md 时回退到 CLI 全局目录（避免主仓 AGENTS.md 双份注入）", () => {
    const ancestor = path.dirname(externalSuperWorktreeRoot(repo));
    const globalDir = path.resolve(tmpdir(), "iflow-fake-global", ".iflow");
    for (const marker of [".git", "AGENTS.md", "IFLOW.md"]) {
      const probe = { exists: (candidate: string) => candidate === path.join(ancestor, marker) };
      const resolved = resolveSuperWorktreeRoot(repo, probe, { globalDir });
      expect(resolved.external, marker).toBe(true);
      expect(resolved.root, marker).toBe(homeSuperWorktreeRoot(repo, globalDir));
      expect(resolved.root.startsWith(repo), marker).toBe(false);
    }
  });
});

describe("worktree · 真实 git 仓库", () => {
  it("识别 git 仓库并取 HEAD", async () => {
    const repo = makeRepo();
    const probe = await probeGitRepo(repo);
    expect(probe.isRepo).toBe(true);
    expect(probe.head).toMatch(/^[0-9a-f]{7,40}$/);
  }, 30000);

  it("非 git 目录被如实识别", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "iflow-nogit-"));
    roots.push(dir);
    const probe = await probeGitRepo(dir);
    expect(probe.isRepo).toBe(false);
    expect(probe.head).toBeNull();
  }, 30000);

  it("创建 worktree：独立目录 + 独立分支 + 同一份内容", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-child");
    const probe = await probeGitRepo(repo);
    const created = await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("child"),
      baseRef: probe.head!,
    });
    expect(created.branch).toBe("iflow/super/child");
    expect(existsSync(path.join(target, "a.txt"))).toBe(true);
    expect(readText(path.join(target, "a.txt"))).toBe("one\n");
    expect(git(target, "branch", "--show-current").trim()).toBe("iflow/super/child");

    const list = await listWorktrees(repo);
    expect(list.some((w) => w.branch === "iflow/super/child")).toBe(true);
  }, 30000);

  it("worktree 建在项目内，且被本地 exclude 排除（主工作区保持干净）", async () => {
    const repo = makeRepo();
    await ensureSuperIsolationIgnored(repo);
    const probe = await probeGitRepo(repo);
    const target = path.join(superIsolationDir(repo, "worktrees"), "in-repo-abc");
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("in-repo-abc"),
      baseRef: probe.head!,
    });
    expect(target.startsWith(repo)).toBe(true);
    expect(readText(path.join(target, "a.txt"))).toBe("one\n");
    // 关键：隔离子树不出现在主仓库的 status 里 —— 否则自动合并会永远被
    // inspectWorkingTree 判成「工作区不干净」。
    expect(git(repo, "status", "--porcelain").trim()).toBe("");
    // 幂等：重复调用不会重复写 exclude。
    await ensureSuperIsolationIgnored(repo);
    const exclude = readFileSync(path.join(repo, ".git", "info", "exclude"), "utf8");
    expect(
      exclude.split(/\r?\n/).filter((line) => line.trim() === ".iflow/super/"),
    ).toHaveLength(1);
  }, 30000);

  it("工作区是仓库子目录时，exclude 按仓库根写相对路径", async () => {
    const repo = makeRepo();
    const sub = path.join(repo, "pkg");
    mkdirSync(sub, { recursive: true });
    writeFileSync(path.join(sub, "b.txt"), "x\n", "utf8");
    git(repo, "add", "-A");
    git(repo, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "sub");

    await ensureSuperIsolationIgnored(sub);
    const exclude = readFileSync(path.join(repo, ".git", "info", "exclude"), "utf8");
    expect(exclude).toContain("pkg/.iflow/super/");

    const probe = await probeGitRepo(sub);
    await createWorktree({
      repoRoot: sub,
      targetPath: worktreePathFor(sub, "sub", "x"),
      branch: superBranchName("sub-x"),
      baseRef: probe.head!,
    });
    expect(git(sub, "status", "--porcelain").trim()).toBe("");
  }, 30000);

  /**
   * macOS CI 回归（2026-11-16）：`os.tmpdir()` 在 macOS 上是
   * `/var/folders/...`，而 git 的 `rev-parse --show-toplevel` 输出 realpath
   * 形式 `/private/var/folders/...`。旧实现直接拿两者做 `path.relative`，
   * 相对路径「逃出」仓库根（以 `..` 开头）就静默 return —— exclude 一个字
   * 都没写，主工作区于是被 `.iflow/` 弄脏（CI 实测）。
   *
   * Windows 的目录联接（junction）会被 git 同样解析成目标路径，因此同一
   * 形态在 Windows 上也能真实复现，不需要管理员权限。
   */
  it("链接形态的仓库根（macOS /var → /private/var）：exclude 仍按仓库根写入", async (ctx) => {
    const realRepo = makeRepo();
    const repo = makeLinkedRepo(realRepo);
    if (repo === realRepo) ctx.skip();

    const sub = path.join(repo, "pkg");
    mkdirSync(sub, { recursive: true });
    writeFileSync(path.join(sub, "b.txt"), "x\n", "utf8");
    git(realRepo, "add", "-A");
    git(realRepo, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "sub");

    // 先证明夹具真的构造出了「同一目录两种写法」：git 给的是链接目标。
    // 个别平台/文件系统上 git 可能原样返回链接路径 —— 那样就没有回归场景，
    // 明确跳过而不是制造一条假失败。
    const toplevel = path.resolve(git(repo, "rev-parse", "--show-toplevel").trim());
    if (toplevel.toLowerCase() === path.resolve(repo).toLowerCase()) ctx.skip();

    await ensureSuperIsolationIgnored(sub);
    const excludeFile = path.join(realRepo, ".git", "info", "exclude");
    const exclude = readFileSync(excludeFile, "utf8");
    expect(exclude).toContain("pkg/.iflow/super/");

    // 幂等：重复调用不会重复写。
    await ensureSuperIsolationIgnored(sub);
    expect(
      readFileSync(excludeFile, "utf8")
        .split(/\r?\n/)
        .filter((line) => line.trim() === "pkg/.iflow/super/"),
    ).toHaveLength(1);

    const probe = await probeGitRepo(sub);
    const target = worktreePathFor(sub, "linked", "x");
    await createWorktree({
      repoRoot: sub,
      targetPath: target,
      branch: superBranchName("linked-x"),
      baseRef: probe.head!,
    });
    expect(readText(path.join(target, "a.txt"))).toBe("one\n");
    // 关键：隔离子树在两种路径写法下都不出现在 status 里。
    expect(git(sub, "status", "--porcelain").trim()).toBe("");
    expect(git(repo, "status", "--porcelain").trim()).toBe("");
  }, 30000);

  it("worktree 里改文件不影响主工作区", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-isolated");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("isolated"),
      baseRef: probe.head!,
    });
    writeFileSync(path.join(target, "a.txt"), "two\n", "utf8");
    expect(readText(path.join(repo, "a.txt"))).toBe("one\n");
    expect(readText(path.join(target, "a.txt"))).toBe("two\n");
  }, 30000);

  it("worktreeHasUncommittedChanges：干净的 worktree 返回 false", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-clean-check");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("clean-check"),
      baseRef: probe.head!,
    });
    expect(await worktreeHasUncommittedChanges(target)).toBe(false);
  }, 30000);

  it("worktreeHasUncommittedChanges：有未提交改动 / 目录不可读都按有改动处理", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-dirty-check");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("dirty-check"),
      baseRef: probe.head!,
    });
    writeFileSync(path.join(target, "scratch.txt"), "not committed\n", "utf8");
    expect(await worktreeHasUncommittedChanges(target)).toBe(true);
    // 连 status 都拿不到时绝不能报「干净」—— 那会让自动清理删掉未知内容。
    expect(await worktreeHasUncommittedChanges(path.join(target, "does-not-exist"))).toBe(true);
  }, 30000);

  it("有未合并提交时保留分支（不静默吞掉工作）", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-dirty");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("dirty"),
      baseRef: probe.head!,
    });
    writeFileSync(path.join(target, "b.txt"), "work\n", "utf8");
    git(target, "add", "-A");
    git(target, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child work");

    expect(await branchHasUnmergedCommits({ repoRoot: repo, branch: "iflow/super/dirty", baseRef: probe.head! })).toBe(true);

    const result = await removeWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: "iflow/super/dirty",
      baseRef: probe.head!,
    });
    expect(result.removed).toBe(true);
    expect(result.branchKept).toBe(true);
    expect(result.reason).toContain("未合并");
    // 分支还在，工作没丢。
    expect(git(repo, "branch", "--list", "iflow/super/dirty")).toContain("iflow/super/dirty");
  }, 30000);

  it("没有未合并提交时删分支", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-clean");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("clean"),
      baseRef: probe.head!,
    });
    const result = await removeWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: "iflow/super/clean",
      baseRef: probe.head!,
    });
    expect(result.removed).toBe(true);
    expect(result.branchKept).toBe(false);
    expect(git(repo, "branch", "--list", "iflow/super/clean")).not.toContain("iflow/super/clean");
  }, 30000);

  it("合并超流体分支回主分支", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-merge");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("merge"),
      baseRef: probe.head!,
    });
    writeFileSync(path.join(target, "c.txt"), "merged\n", "utf8");
    git(target, "add", "-A");
    git(target, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child commit");

    const result = await mergeBranch({ repoRoot: repo, branch: "iflow/super/merge" });
    expect(result.ok).toBe(true);
    expect(readText(path.join(repo, "c.txt"))).toBe("merged\n");
  }, 30000);

  it("合并冲突 → 失败并撤销，不把仓库留在冲突状态", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-conflict");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("conflict"),
      baseRef: probe.head!,
    });
    // 两边改同一行 → 必然冲突。
    writeFileSync(path.join(target, "a.txt"), "child\n", "utf8");
    git(target, "add", "-A");
    git(target, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child side");
    writeFileSync(path.join(repo, "a.txt"), "main\n", "utf8");
    git(repo, "add", "-A");
    git(repo, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "main side");

    const result = await mergeBranch({ repoRoot: repo, branch: "iflow/super/conflict" });
    expect(result.ok).toBe(false);
    // 仓库没有被留在 MERGING 状态。
    expect(git(repo, "status", "--porcelain")).not.toContain("UU");
    expect(existsSync(path.join(repo, ".git", "MERGE_HEAD"))).toBe(false);
  }, 30000);
});

describe("worktree · 只撤销自己的合并", () => {
  /**
   * 造一个「用户正在合并、且合并冲突了」的现场：MERGE_HEAD 在，冲突标记在
   * 文件里 —— 这正是用户在终端里 `git merge` 之后的状态。
   */
  function makeUserMergeInProgress(repo: string): void {
    writeFileSync(path.join(repo, "a.txt"), "main\n", "utf8");
    git(repo, "add", "-A");
    git(repo, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "main side");
    try {
      git(repo, "merge", "--no-ff", "--no-edit", "iflow/super/user-merge");
    } catch {
      // 冲突是预期的。
    }
  }

  it("用户自己的合并进行中：本次合并失败也绝不 abort 掉用户的合并", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-user-merge");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("user-merge"),
      baseRef: probe.head!,
    });
    writeFileSync(path.join(target, "a.txt"), "child\n", "utf8");
    git(target, "add", "-A");
    git(target, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child side");

    // 用户在自己的终端里合并，并且卡在冲突上。
    makeUserMergeInProgress(repo);
    expect(existsSync(path.join(repo, ".git", "MERGE_HEAD"))).toBe(true);
    const conflictedBefore = readText(path.join(repo, "a.txt"));

    // 宿主这时也要合并同一个分支 → 必须让路，绝不能把用户的合并撤掉。
    const result = await mergeBranch({ repoRoot: repo, branch: "iflow/super/user-merge" });
    expect(result.ok).toBe(false);
    expect((result as { error?: string }).error).toContain("merge");

    // 用户的合并**原封不动**：MERGE_HEAD 还在，冲突内容还在。
    expect(existsSync(path.join(repo, ".git", "MERGE_HEAD"))).toBe(true);
    expect(readText(path.join(repo, "a.txt"))).toBe(conflictedBefore);
    expect(git(repo, "status", "--porcelain")).toContain("UU");
  }, 30000);

  it("用户自己的拣选进行中：本次合并失败不碰他的中间态", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-user-cherry-pick");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("user-cherry-pick"),
      baseRef: probe.head!,
    });
    writeFileSync(path.join(target, "a.txt"), "child\n", "utf8");
    git(target, "add", "-A");
    git(target, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child side");
    writeFileSync(path.join(repo, "a.txt"), "main\n", "utf8");
    git(repo, "add", "-A");
    git(repo, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "main side");

    // 用户正在拣选（且卡在冲突上）→ CHERRY_PICK_HEAD 存在。
    try {
      git(repo, "cherry-pick", "iflow/super/user-cherry-pick");
    } catch {
      // 冲突是预期的。
    }
    expect(await detectInProgress(repo)).toBe("cherry-pick");

    const result = await mergeBranch({ repoRoot: repo, branch: "iflow/super/user-cherry-pick" });
    expect(result.ok).toBe(false);
    // 拣选中间态还在：我们既没启动合并，也没有 abort 任何东西。
    expect(await detectInProgress(repo)).toBe("cherry-pick");
    git(repo, "cherry-pick", "--abort");
  }, 30000);
});

describe("worktree · 自动合并的前置检查", () => {
  it("干净的已提交仓库判定为可合并", async () => {
    const repo = makeRepo();
    const state = await inspectWorkingTree(repo);
    expect(state.clean).toBe(true);
    expect(state.dirtyCount).toBe(0);
    expect(state.inProgress).toBeNull();
    expect(await currentBranch(repo)).toBeTruthy();
  }, 30000);

  it("未跟踪文件只单独计数，不算「会被合并覆盖」的已跟踪改动", async () => {
    const repo = makeRepo();
    writeFileSync(path.join(repo, "untracked.txt"), "x\n", "utf8");
    const state = await inspectWorkingTree(repo);
    expect(state.available).toBe(true);
    expect(state.clean).toBe(false);
    expect(state.dirtyCount).toBe(1);
    expect(state.dirtyCount).toBe(state.untrackedCount);
    // 未跟踪文件不在 trackedPaths 里：合并不会因为它们而必须让路。
    expect(state.trackedPaths).toEqual([]);
  }, 30000);

  it("宿主生成的 .iflow/index/ 未跟踪文件不让工作区判脏", async () => {
    const repo = makeRepo();
    mkdirSync(path.join(repo, ".iflow", "index"), { recursive: true });
    writeFileSync(path.join(repo, ".iflow", "index", "code.json"), "{}\n", "utf8");
    writeFileSync(path.join(repo, ".iflow", "index", "symbols.json"), "[]\n", "utf8");

    const state = await inspectWorkingTree(repo);
    expect(state.available).toBe(true);
    expect(state.clean).toBe(true);
    expect(state.dirtyCount).toBe(0);
    expect(state.untrackedCount).toBe(0);
    expect(state.trackedPaths).toEqual([]);
  }, 30000);

  it(".iflow/index/ 之外还有未跟踪文件时工作区仍判脏", async () => {
    const repo = makeRepo();
    mkdirSync(path.join(repo, ".iflow", "index"), { recursive: true });
    writeFileSync(path.join(repo, ".iflow", "index", "code.json"), "{}\n", "utf8");
    mkdirSync(path.join(repo, "src"), { recursive: true });
    writeFileSync(path.join(repo, "src", "foo.ts"), "export const x = 1;\n", "utf8");

    const state = await inspectWorkingTree(repo);
    expect(state.available).toBe(true);
    expect(state.clean).toBe(false);
    expect(state.dirtyCount).toBe(1);
    expect(state.untrackedCount).toBe(1);
    expect(state.trackedPaths).toEqual([]);
  }, 30000);

  it("排除只限 .iflow/index/ 前缀，.iflow/knowledge/ 等仍算未跟踪", async () => {
    const repo = makeRepo();
    mkdirSync(path.join(repo, ".iflow", "knowledge"), { recursive: true });
    writeFileSync(path.join(repo, ".iflow", "knowledge", "note.md"), "# note\n", "utf8");

    const state = await inspectWorkingTree(repo);
    expect(state.available).toBe(true);
    expect(state.clean).toBe(false);
    expect(state.untrackedCount).toBe(1);
    expect(state.dirtyCount).toBe(1);
  }, 30000);

  it("已跟踪文件改动仍判脏（不受索引产物影响）", async () => {
    const repo = makeRepo();
    mkdirSync(path.join(repo, ".iflow", "index"), { recursive: true });
    writeFileSync(path.join(repo, ".iflow", "index", "code.json"), "{}\n", "utf8");
    writeFileSync(path.join(repo, "a.txt"), "edited\n", "utf8");

    const state = await inspectWorkingTree(repo);
    expect(state.available).toBe(true);
    expect(state.clean).toBe(false);
    expect(state.dirtyCount).toBe(1);
    expect(state.trackedPaths).toContain("a.txt");
    expect(state.untrackedCount).toBe(0);
  }, 30000);

  it("已跟踪改动按路径列出（供与合并路径求交）", async () => {
    const repo = makeRepo();
    writeFileSync(path.join(repo, "a.txt"), "edited\n", "utf8");
    writeFileSync(path.join(repo, "staged-new.txt"), "n\n", "utf8");
    git(repo, "add", "staged-new.txt");
    writeFileSync(path.join(repo, "loose-untracked.txt"), "u\n", "utf8");

    const state = await inspectWorkingTree(repo);
    expect(state.trackedPaths).toContain("a.txt");
    // 已暂存的新增文件同样算「已跟踪改动」——合并若碰它就会覆盖索引内容。
    expect(state.trackedPaths).toContain("staged-new.txt");
    expect(state.trackedPaths).not.toContain("loose-untracked.txt");
    expect(state.untrackedCount).toBe(1);
  }, 30000);

  it("合并预演：干净的合并给出会改动的路径", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-preview-clean");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("preview-clean"),
      baseRef: probe.head!,
    });
    writeFileSync(path.join(target, "c.txt"), "merged\n", "utf8");
    git(target, "add", "-A");
    git(target, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child");

    const preview = await previewMerge({ repoRoot: repo, branch: "iflow/super/preview-clean" });
    expect(preview.available).toBe(true);
    expect(preview.clean).toBe(true);
    expect(preview.paths).toContain("c.txt");
  }, 30000);

  it("合并预演：冲突在动手之前就被识别，工作区与仓库状态都不变", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-preview-conflict");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("preview-conflict"),
      baseRef: probe.head!,
    });
    writeFileSync(path.join(target, "a.txt"), "child\n", "utf8");
    git(target, "add", "-A");
    git(target, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child");
    writeFileSync(path.join(repo, "a.txt"), "main\n", "utf8");
    git(repo, "add", "-A");
    git(repo, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "main");

    const preview = await previewMerge({ repoRoot: repo, branch: "iflow/super/preview-conflict" });
    expect(preview.available).toBe(true);
    expect(preview.clean).toBe(false);
    // 两侧都改过 a.txt，它必然在「合并会改动」的路径集合里。
    expect(preview.paths).toContain("a.txt");

    // 关键：预演只写对象库，索引 / 工作区 / 中间态一概没动。
    expect(readText(path.join(repo, "a.txt"))).toBe("main\n");
    expect(git(repo, "status", "--porcelain").trim()).toBe("");
    expect(existsSync(path.join(repo, ".git", "MERGE_HEAD"))).toBe(false);
  }, 30000);

  it("合并预演：分支不可达时如实返回不可用（调用方退回保守策略）", async () => {
    const repo = makeRepo();
    const preview = await previewMerge({ repoRoot: repo, branch: "iflow/super/does-not-exist" });
    expect(preview.available).toBe(false);
  }, 30000);

  it("isBranchMerged：合并前后如实反映分支是否已并入 HEAD", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-merged-check");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("merged-check"),
      baseRef: probe.head!,
    });
    writeFileSync(path.join(target, "m.txt"), "merged\n", "utf8");
    git(target, "add", "-A");
    git(target, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child");

    expect(await isBranchMerged({ repoRoot: repo, branch: "iflow/super/merged-check" })).toBe(
      false,
    );
    const merged = await mergeBranch({ repoRoot: repo, branch: "iflow/super/merged-check" });
    expect(merged.ok).toBe(true);
    expect(await isBranchMerged({ repoRoot: repo, branch: "iflow/super/merged-check" })).toBe(
      true,
    );
    // 分支不存在时如实返回 false —— 绝不谎报成功。
    expect(await isBranchMerged({ repoRoot: repo, branch: "iflow/super/nope" })).toBe(false);
  }, 30000);

  it("进行中的合并被识别出来（不叠加第二次合并）", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-merge-state");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("state"),
      baseRef: probe.head!,
    });
    writeFileSync(path.join(target, "a.txt"), "child\n", "utf8");
    git(target, "add", "-A");
    git(target, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child");
    writeFileSync(path.join(repo, "a.txt"), "main\n", "utf8");
    git(repo, "add", "-A");
    git(repo, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "main");

    // 制造一个停在冲突里的合并（模拟用户终端里的中间态）。
    try {
      git(repo, "merge", "--no-ff", "--no-edit", "iflow/super/state");
    } catch {
      // 冲突是预期的。
    }
    const state = await inspectWorkingTree(repo);
    expect(state.inProgress).toBe("merge");
    expect(state.clean).toBe(false);
    git(repo, "merge", "--abort");
  }, 30000);

  it("没有 origin 时返回 null，配置后返回 URL", async () => {
    const repo = makeRepo();
    expect(await remoteOriginUrl(repo)).toBeNull();
    git(repo, "remote", "add", "origin", "https://example.com/a.git");
    expect(await remoteOriginUrl(repo)).toBe("https://example.com/a.git");
  }, 30000);
});

describe("worktree · 宿主代超流体提交", () => {
  it("把已跟踪改动与未跟踪文件一起提交，提交后工作区干净", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-commit");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("commit"),
      baseRef: probe.head!,
    });
    writeFileSync(path.join(target, "a.txt"), "changed\n", "utf8");
    writeFileSync(path.join(target, "new.txt"), "new\n", "utf8");

    const before = git(target, "rev-list", "--count", "HEAD").trim();
    const globalBefore = globalGitIdentity();
    const result = await commitWorktree({
      repoRoot: repo,
      worktreePath: target,
      message: "super-agent: commit test",
    });

    expect(result.error).toBeUndefined();
    expect(result.committed).toBe(true);
    expect(result.files).toBe(2);
    // 分支上多了一个提交，提交信息来自宿主，且工作区不再有未提交改动。
    const after = git(target, "rev-list", "--count", "HEAD").trim();
    expect(Number(after)).toBe(Number(before) + 1);
    expect(git(target, "log", "-1", "--format=%s")).toContain("super-agent: commit test");
    expect(git(target, "status", "--porcelain").trim()).toBe("");
    // 提交身份由宿主通过子进程 env 显式提供，不依赖用户 git 配置。
    const identity = `${IFLOW_GIT_AUTHOR_NAME} <${IFLOW_GIT_AUTHOR_EMAIL}>`;
    expect(git(target, "log", "-1", "--format=%an <%ae>").trim()).toBe(identity);
    expect(git(target, "log", "-1", "--format=%cn <%ce>").trim()).toBe(identity);
    // 只覆盖子进程 env：仓库 config 仍是夹具里的 test 身份，全局 config 不变。
    expect(git(repo, "config", "--local", "user.name").trim()).toBe("test");
    expect(git(repo, "config", "--local", "user.email").trim()).toBe("test@example.com");
    expect(globalGitIdentity()).toBe(globalBefore);
  }, 30000);

  it("工作区本来就干净时不产生空提交", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-commit-clean");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("commit-clean"),
      baseRef: probe.head!,
    });

    const before = git(target, "rev-list", "--count", "HEAD").trim();
    const result = await commitWorktree({
      repoRoot: repo,
      worktreePath: target,
      message: "super-agent: nothing to do",
    });

    expect(result.committed).toBe(false);
    expect(result.files).toBe(0);
    expect(git(target, "rev-list", "--count", "HEAD").trim()).toBe(before);
  }, 30000);
});

describe("worktree · 合并/提交的 bot 身份", () => {
  it("真正的合并提交用产品 bot 身份，且不写用户 config", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-merge-identity");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("merge-identity"),
      baseRef: probe.head!,
    });
    writeFileSync(path.join(target, "identity.txt"), "bot\n", "utf8");
    git(target, "add", "-A");
    git(target, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child work");

    const globalBefore = globalGitIdentity();
    const result = await mergeBranch({ repoRoot: repo, branch: "iflow/super/merge-identity" });
    expect(result.ok).toBe(true);

    const identity = `${IFLOW_GIT_AUTHOR_NAME} <${IFLOW_GIT_AUTHOR_EMAIL}>`;
    expect(git(repo, "log", "-1", "--format=%an <%ae>").trim()).toBe(identity);
    expect(git(repo, "log", "-1", "--format=%cn <%ce>").trim()).toBe(identity);
    // 仓库 config 仍是夹具里的 test 身份，全局 config 也没被宿主改写。
    expect(git(repo, "config", "--local", "user.name").trim()).toBe("test");
    expect(git(repo, "config", "--local", "user.email").trim()).toBe("test@example.com");
    expect(globalGitIdentity()).toBe(globalBefore);
  }, 30000);

  it("mergeBranch 把 identity 选项传给注入的 git runner（调用点不遗漏）", async () => {
    const calls: Array<{ args: string[]; options?: { identity?: boolean } }> = [];
    const result = await mergeBranch({
      repoRoot: "/fake",
      branch: "iflow/super/injected",
      deps: {
        marker: async () => false,
        run: async (_cwd, args, _timeoutMs, options) => {
          calls.push({ args, options });
          return { stdout: "", stderr: "" };
        },
      },
    });
    expect(result.ok).toBe(true);
    const merge = calls.find((c) => c.args[0] === "merge" && c.args[1] === "--no-ff");
    expect(merge?.options).toEqual({ identity: true });
    // merge --abort 不产生提交，不应带身份选项。
    expect(calls.some((c) => c.args[0] === "merge" && c.args[1] === "--abort")).toBe(false);
  });
});

describe("worktree · 删除可靠性与状态判定", () => {
  it("删除失败（注入 fs 接缝）时如实报 removed=false 并保留分支", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-remove-fail");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("remove-fail"),
      baseRef: probe.head!,
    });

    let calls = 0;
    const result = await removeWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: "iflow/super/remove-fail",
      baseRef: probe.head!,
      removeDir: async () => {
        calls += 1;
        throw Object.assign(new Error("EBUSY: resource busy or locked"), { code: "EBUSY" });
      },
      retryDelaysMs: [1, 1],
    });

    // 删不掉就是删不掉 —— 绝不能因为「fs.rm 没抛错」就报成功。
    expect(result.removed).toBe(false);
    // 目录没删净 → 分支必须保留（不能靠 git branch -D 恰好失败来兜底）。
    expect(result.branchKept).toBe(true);
    expect(result.reason).toContain("EBUSY");
    expect(git(repo, "branch", "--list", "iflow/super/remove-fail")).toContain(
      "iflow/super/remove-fail",
    );
    // 目录确实还在。
    expect(existsSync(target)).toBe(true);
    // 瞬时错误值得重试（EBUSY）。
    expect(calls).toBeGreaterThan(1);
  }, 30000);

  it("部分删除（目录残留）判定为失败并保留分支", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-remove-partial");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("remove-partial"),
      baseRef: probe.head!,
    });

    // 模拟 Windows 上的部分删除：删掉一部分内容就失败，目录仍在。
    const result = await removeWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: "iflow/super/remove-partial",
      baseRef: probe.head!,
      removeDir: async (p) => {
        rmSync(path.join(p, "a.txt"), { force: true });
      },
      retryDelaysMs: [1, 1],
    });

    expect(result.removed).toBe(false);
    expect(result.branchKept).toBe(true);
    expect(result.reason).toContain("残留目录");
    expect(existsSync(target)).toBe(true);
    expect(git(repo, "branch", "--list", "iflow/super/remove-partial")).toContain(
      "iflow/super/remove-partial",
    );
  }, 30000);

  it("目录删净后照常删分支（回归：重试逻辑不误伤正常路径）", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-remove-ok");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("remove-ok"),
      baseRef: probe.head!,
    });

    const result = await removeWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: "iflow/super/remove-ok",
      baseRef: probe.head!,
    });

    expect(result.removed).toBe(true);
    expect(result.branchKept).toBe(false);
    expect(existsSync(target)).toBe(false);
    expect(git(repo, "branch", "--list", "iflow/super/remove-ok")).not.toContain(
      "iflow/super/remove-ok",
    );
  }, 30000);

  it("inspectWorktreeState：正常 worktree 报告自身状态与分支", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-state");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("state"),
      baseRef: probe.head!,
    });

    const clean = await inspectWorktreeState(target);
    expect(clean.kind).toBe("worktree");
    expect(clean.clean).toBe(true);
    expect(clean.branch).toBe("iflow/super/state");

    writeFileSync(path.join(target, "scratch.txt"), "x\n", "utf8");
    const dirty = await inspectWorktreeState(target);
    expect(dirty.kind).toBe("worktree");
    expect(dirty.clean).toBe(false);
    expect(dirty.branch).toBe("iflow/super/state");
  }, 30000);

  it("inspectWorktreeState：半删残留（.git 没了）判为 not-a-worktree", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-half-deleted");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("half-deleted"),
      baseRef: probe.head!,
    });

    // 半删现场：.git 被删、其余文件还在。
    rmSync(path.join(target, ".git"), { force: true, recursive: true, maxRetries: 5, retryDelay: 50 });
    expect(existsSync(target)).toBe(true);

    const state = await inspectWorktreeState(target);
    expect(state.kind).toBe("not-a-worktree");
    // 证明不了干净 → 不能报干净。
    expect(state.clean).toBe(false);
    expect(state.branch).toBeNull();
  }, 30000);

  it("inspectWorktreeState：目录不存在判为 missing", async () => {
    const state = await inspectWorktreeState(
      path.join(tmpdir(), "iflow-wt-missing-does-not-exist"),
    );
    expect(state.kind).toBe("missing");
    expect(state.clean).toBe(false);
    expect(state.branch).toBeNull();
  }, 30000);

  // worktree 私有 normalizePathKey 与 shared/path-key.ts 的同名 helper 故意
  // 语义不同，禁止顺手「统一」。私有函数未导出，这里经导出的
  // comparisonPathKey（内部 realpath 归一时调用私有实现）断言其公开行为。
  it("路径键差异钉子：私有版去盘符根尾斜杠 + 无条件小写，shared 版不去尾 + 仅 win32 小写", async () => {
    const isWin = process.platform === "win32";
    // win32：盘符根 `J:\` → 私有 `j:`、shared `j:/`。
    // 非 win32：不存在的混合大小写路径 → 私有全小写、shared 保留原样。
    const probe = isWin
      ? path.parse(process.cwd()).root
      : "/IfLoW-PathKey-Divergence-Probe/MiXeD";
    const privateKey = await comparisonPathKey(probe);
    const sharedKey = sharedNormalizePathKey(probe);

    expect(privateKey).not.toBe(sharedKey);
    if (isWin) {
      const root = probe.replace(/\\/g, "/").toLowerCase();
      expect(privateKey).toBe(root.replace(/\/+$/, ""));
      expect(sharedKey).toBe(root);
    } else {
      expect(privateKey).toBe(probe.toLowerCase());
      expect(sharedKey).toBe(probe);
    }
  });

  it("worktreeHasUncommittedChanges：普通子目录不继承父仓库的「干净」结论", async () => {
    const repo = makeRepo();
    // 主仓是干净的 —— 旧实现在这里会报 false（当成干净，可以删），
    // 新实现必须报 true（拿不到状态 ≠ 干净）。
    expect(git(repo, "status", "--porcelain").trim()).toBe("");

    const plain = path.join(repo, "plain-dir");
    mkdirSync(plain, { recursive: true });
    expect(await worktreeHasUncommittedChanges(plain)).toBe(true);

    const state = await inspectWorktreeState(plain);
    expect(state.kind).toBe("not-a-worktree");
    expect(state.clean).toBe(false);
  }, 30000);

  it("worktreeHasUncommittedChanges：半删残留目录不返回主仓的状态", async () => {
    const repo = makeRepo();
    const probe = await probeGitRepo(repo);
    const target = targetPath("wt-residual-in-repo");
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("residual-in-repo"),
      baseRef: probe.head!,
    });
    // 残留目录搬进主仓内部（真实现场就是这样：worktree 树在仓库里）。
    const residual = path.join(repo, "residual");
    mkdirSync(residual, { recursive: true });
    writeFileSync(path.join(residual, "leftover.txt"), "x\n", "utf8");
    // 主仓此刻是脏的 —— 旧实现会把主仓的脏算到这个目录头上。
    writeFileSync(path.join(repo, "a.txt"), "dirty in main\n", "utf8");
    expect(git(repo, "status", "--porcelain")).toContain("a.txt");

    expect(await worktreeHasUncommittedChanges(residual)).toBe(true);
    const state = await inspectWorktreeState(residual);
    expect(state.kind).toBe("not-a-worktree");
    expect(state.clean).toBe(false);
  }, 30000);

  it("worktreeHasUncommittedChanges：worktree 自身的状态不受父仓库影响", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-independent");
    const probe = await probeGitRepo(repo);
    await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("independent"),
      baseRef: probe.head!,
    });
    // 主仓脏，worktree 干净 —— 两者必须各看各的。
    writeFileSync(path.join(repo, "a.txt"), "dirty in main\n", "utf8");

    expect(await worktreeHasUncommittedChanges(target)).toBe(false);
    const state = await inspectWorktreeState(target);
    expect(state.kind).toBe("worktree");
    expect(state.clean).toBe(true);
  }, 30000);
});

describe("worktree · 创建可靠性（重试 / 串行 / 超时 / 清理）", () => {
  /** 注入用的 runner：转发到真实 git，让目标目录真的被建出来。 */
  function realGitRunner(cwd: string, args: string[]) {
    const stdout = execFileSync("git", args, {
      cwd,
      windowsHide: true,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return Promise.resolve({ stdout, stderr: "" });
  }

  const isWorktreeAdd = (args: string[]): boolean =>
    args.includes("worktree") && args.includes("add");

  it("首次 git 调用失败、第二次成功 → attempts=2，目标目录真的建出来", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-retry-once");
    const probe = await probeGitRepo(repo);
    let addCalls = 0;
    const runner = async (cwd: string, args: string[], timeoutMs: number) => {
      if (isWorktreeAdd(args)) {
        addCalls += 1;
        if (addCalls === 1) {
          throw new Error("Command failed: git worktree add\nfatal: simulated transient failure");
        }
      }
      return realGitRunner(cwd, args);
    };

    const created = await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("retry-once"),
      baseRef: probe.head!,
      deps: { gitRunner: runner, retryDelaysMs: [] },
    });

    expect(created.attempts).toBe(2);
    expect(addCalls).toBe(2);
    expect(existsSync(path.join(target, "a.txt"))).toBe(true);
    expect(readText(path.join(target, "a.txt"))).toBe("one\n");
    expect(git(target, "branch", "--show-current").trim()).toBe("iflow/super/retry-once");
  }, 30000);

  it("目标目录预先存在导致首次失败 → 重试前被清掉，第二次成功", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-preexisting");
    const probe = await probeGitRepo(repo);
    // 非空目录：git worktree add 会直接 fatal（空目录反而是允许的）。
    mkdirSync(target, { recursive: true });
    writeFileSync(path.join(target, "stale.txt"), "leftover\n", "utf8");

    const created = await createWorktree({
      repoRoot: repo,
      targetPath: target,
      branch: superBranchName("preexisting"),
      baseRef: probe.head!,
      deps: { retryDelaysMs: [] },
    });

    expect(created.attempts).toBe(2);
    // 残留文件被清掉，换来的是真正的 checkout 结果。
    expect(existsSync(path.join(target, "stale.txt"))).toBe(false);
    expect(readText(path.join(target, "a.txt"))).toBe("one\n");
  }, 30000);

  it("并发创建被串行化：任意时刻最多一个创建在跑", async () => {
    const repo = makeRepo();
    const probe = await probeGitRepo(repo);
    let active = 0;
    let maxActive = 0;
    const runner = async (cwd: string, args: string[]) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      try {
        // 放大窗口：并发时这里会看到 active > 1。
        await new Promise((resolve) => setTimeout(resolve, 5));
        return await realGitRunner(cwd, args);
      } finally {
        active -= 1;
      }
    };

    const [first, second] = await Promise.all([
      createWorktree({
        repoRoot: repo,
        targetPath: targetPath("wt-serial-a"),
        branch: superBranchName("serial-a"),
        baseRef: probe.head!,
        deps: { gitRunner: runner, retryDelaysMs: [] },
      }),
      createWorktree({
        repoRoot: repo,
        targetPath: targetPath("wt-serial-b"),
        branch: superBranchName("serial-b"),
        baseRef: probe.head!,
        deps: { gitRunner: runner, retryDelaysMs: [] },
      }),
    ]);

    expect(first.attempts).toBe(1);
    expect(second.attempts).toBe(1);
    expect(maxActive).toBe(1);
    expect(existsSync(path.join(first.path, "a.txt"))).toBe(true);
    expect(existsSync(path.join(second.path, "a.txt"))).toBe(true);
  }, 30000);

  it("win32 的 worktree add 带 -c core.longpaths=true，非 win32 不带", async () => {
    const repo = makeRepo();
    const probe = await probeGitRepo(repo);
    const seen: string[][] = [];
    const runner = async (cwd: string, args: string[]) => {
      if (isWorktreeAdd(args)) seen.push(args);
      return realGitRunner(cwd, args);
    };

    await createWorktree({
      repoRoot: repo,
      targetPath: targetPath("wt-longpaths-win"),
      branch: superBranchName("longpaths-win"),
      baseRef: probe.head!,
      deps: { gitRunner: runner, platform: "win32" },
    });
    await createWorktree({
      repoRoot: repo,
      targetPath: targetPath("wt-longpaths-linux"),
      branch: superBranchName("longpaths-linux"),
      baseRef: probe.head!,
      deps: { gitRunner: runner, platform: "linux" },
    });

    expect(seen).toHaveLength(2);
    const winArgs = seen[0]!;
    // 全局选项必须在子命令之前，否则 git 会当成 worktree 的参数拒绝。
    expect(winArgs.slice(0, 2)).toEqual(["-c", "core.longpaths=true"]);
    expect(winArgs.indexOf("-c")).toBeLessThan(winArgs.indexOf("worktree"));
    expect(seen[1]).not.toContain("core.longpaths=true");
  }, 30000);

  it("三次全失败 → 抛出的错误包含最后一次的真实 stderr", async () => {
    const repo = makeRepo();
    const target = targetPath("wt-always-fails");
    const probe = await probeGitRepo(repo);
    let calls = 0;
    const runner = async (_cwd: string, args: string[]) => {
      // 清理步骤（prune / rev-parse）也会走这个 runner —— 只数真正的 add。
      if (isWorktreeAdd(args)) {
        calls += 1;
        throw new Error(
          `Command failed: git worktree add\nfatal: could not create work tree dir (attempt ${calls})`,
        );
      }
      throw new Error("Command failed: git\nfatal: cleanup probe failed");
    };

    await expect(
      createWorktree({
        repoRoot: repo,
        targetPath: target,
        branch: superBranchName("always-fails"),
        baseRef: probe.head!,
        deps: { gitRunner: runner, retryDelaysMs: [] },
      }),
    ).rejects.toThrow(/fatal: could not create work tree dir \(attempt 3\)/);

    expect(calls).toBe(3);
    expect(existsSync(target)).toBe(false);
    // 一次都没真正建出分支 —— 不该留下占着名字的空分支。
    expect(() => git(repo, "rev-parse", "--verify", "refs/heads/iflow/super/always-fails")).toThrow();
  }, 30000);

  it("不同仓库的创建互不阻塞：一个仓库卡在 worktree add 时另一个照常进行", async () => {
    const repoA = makeRepo();
    const repoB = makeRepo();
    const probeA = await probeGitRepo(repoA);
    const probeB = await probeGitRepo(repoB);

    // 可控闸门：注入 runner 进入 worktree add 才放行。旧代码的全进程全局锁会让
    // 第二个仓库排在第一个后面，第一个不放闸门时它永远进不到自己的 add。
    let releaseA!: () => void;
    let releaseB!: () => void;
    const gateA = new Promise<void>((resolve) => {
      releaseA = resolve;
    });
    const gateB = new Promise<void>((resolve) => {
      releaseB = resolve;
    });
    const started: string[] = [];
    let bothStarted!: () => void;
    const both = new Promise<void>((resolve) => {
      bothStarted = resolve;
    });
    const runner = async (cwd: string, args: string[]) => {
      if (isWorktreeAdd(args)) {
        started.push(cwd);
        if (started.length === 2) bothStarted();
        await (cwd === repoA ? gateA : gateB);
      }
      return realGitRunner(cwd, args);
    };

    const taskA = createWorktree({
      repoRoot: repoA,
      targetPath: targetPath("wt-per-repo-a"),
      branch: superBranchName("per-repo-a"),
      baseRef: probeA.head!,
      deps: { gitRunner: runner, retryDelaysMs: [] },
    });
    const taskB = createWorktree({
      repoRoot: repoB,
      targetPath: targetPath("wt-per-repo-b"),
      branch: superBranchName("per-repo-b"),
      baseRef: probeB.head!,
      deps: { gitRunner: runner, retryDelaysMs: [] },
    });

    // A 的闸门还没放开就要求两个 add 都已进入 —— 这正是「不串行」的证据。
    const timedOut = await Promise.race([
      both.then(() => false),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 3000)),
    ]);
    releaseA();
    releaseB();
    expect(timedOut).toBe(false);
    expect(started).toHaveLength(2);

    const [a, b] = await Promise.all([taskA, taskB]);
    expect(a.attempts).toBe(1);
    expect(b.attempts).toBe(1);
    expect(existsSync(path.join(a.path, "a.txt"))).toBe(true);
    expect(existsSync(path.join(b.path, "a.txt"))).toBe(true);
  }, 30000);
});

describe("worktree · gh 探测缓存（陷阱 #18：失败不永久缓存）", () => {
  it("失败在 TTL 内复用、到期后重试；成功永久缓存", async () => {
    resetGhProbeForTests();
    let now = 1_000;
    let calls = 0;
    let fail = true;
    const deps = {
      now: () => now,
      exec: () => {
        calls += 1;
        return fail
          ? Promise.reject(new Error("gh not found"))
          : Promise.resolve({ stdout: "gh version 2.0.0\n", stderr: "" });
      },
    };

    expect(await ghAvailable(deps)).toBe(false);
    now += GH_PROBE_FAILURE_TTL_MS - 1;
    expect(await ghAvailable(deps)).toBe(false);
    expect(calls).toBe(1); // TTL 内不重试

    now += 1; // 刚好到期
    fail = false;
    expect(await ghAvailable(deps)).toBe(true);
    expect(calls).toBe(2);

    now += GH_PROBE_FAILURE_TTL_MS * 3;
    expect(await ghAvailable(deps)).toBe(true);
    expect(calls).toBe(2); // 成功永久缓存
  });

  it("并发探测共享同一个 promise，只 spawn 一次", async () => {
    resetGhProbeForTests();
    let calls = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const deps = {
      now: () => 0,
      exec: () => {
        calls += 1;
        return gate.then(() => ({ stdout: "gh version 2.0.0\n", stderr: "" }));
      },
    };
    const first = ghAvailable(deps);
    const second = ghAvailable(deps);
    expect(second).toBe(first);
    release();
    expect(await Promise.all([first, second])).toEqual([true, true]);
    expect(calls).toBe(1);
  });
});

describe("worktree · 自动 abort 失败必须可观测", () => {
  it("merge --abort 抛错时，错误原文与手动恢复指引一并返回", async () => {
    const branch = "iflow/super/abort-fails";
    const head = "aaaaaaa\n";
    const tip = "bbbbbbb\n";
    let mergeAttempted = false;
    const abortCalls: string[][] = [];
    const run = async (_cwd: string, args: string[]) => {
      if (args[0] === "rev-parse") {
        if (args.includes("MERGE_HEAD")) {
          // 合并前没有 MERGE_HEAD → null；合并失败后指向本次分支 tip。
          if (!mergeAttempted) throw new Error("Command failed: git\nfatal: no MERGE_HEAD");
          return { stdout: tip, stderr: "" };
        }
        if (args.includes(branch)) return { stdout: tip, stderr: "" };
        return { stdout: head, stderr: "" };
      }
      if (args[0] === "merge" && args[1] === "--abort") {
        abortCalls.push(args);
        throw new Error("Command failed: git merge --abort\nfatal: abort failed unexpectedly");
      }
      if (args[0] === "merge") {
        mergeAttempted = true;
        throw new Error("Command failed: git merge\nAutomatic merge failed; fix conflicts");
      }
      throw new Error(`unexpected git args: ${args.join(" ")}`);
    };

    const result = await mergeBranch({
      repoRoot: "/fake/repo",
      branch,
      deps: { run, marker: async () => false },
    });

    expect(result.ok).toBe(false);
    const error = (result as { error?: string }).error ?? "";
    expect(error).toContain("Automatic merge failed; fix conflicts");
    expect(error).toContain("fatal: abort failed unexpectedly");
    expect(error).toContain("automatic abort failed");
    expect(error).toMatch(/git merge --abort/);
    expect(abortCalls).toHaveLength(1);
  });
});

describe("worktree · 托管块仅差异不再阻断合并", () => {
  /** 带一份已提交 AGENTS.md 的真实 git 仓库；core.autocrlf 关闭避免跨平台换行干扰。 */
  function makeManagedRepo(): string {
    const dir = mkdtempSync(path.join(tmpdir(), "iflow-managed-merge-"));
    roots.push(dir);
    git(dir, "init");
    git(dir, "config", "user.name", "test");
    git(dir, "config", "user.email", "test@example.com");
    git(dir, "config", "core.autocrlf", "false");
    writeFileSync(path.join(dir, "AGENTS.md"), "base line\n", "utf8");
    git(dir, "add", "-A");
    git(dir, "commit", "-m", "init");
    return dir;
  }

  it("① AGENTS.md 仅有托管块差异 + 分支改同一文件：合并成功，内容完整，托管块仍在", async () => {
    const repo = makeManagedRepo();
    const agents = path.join(repo, "AGENTS.md");
    const branch = "iflow/super/managed-only";

    git(repo, "checkout", "-b", branch);
    writeFileSync(agents, "base line\nbranch addition\n", "utf8");
    git(repo, "add", "AGENTS.md");
    git(repo, "commit", "-m", "child change");
    git(repo, "checkout", "-");

    // 宿主写入托管块后不 stage / commit —— 正是形成自阻断的那份脏改动。
    const injected = setManagedIndexBlock("base line\n", [INDEX_POINTER]);
    writeFileSync(agents, injected, "utf8");

    expect(await findManagedBlockOnlyPaths(repo, ["AGENTS.md"])).toEqual(["AGENTS.md"]);
    const result = await mergeBranchWithManagedBlock({
      repoRoot: repo,
      branch,
      managedOnlyPaths: ["AGENTS.md"],
    });
    expect(result.ok).toBe(true);

    // 合并真的发生了：HEAD 与工作区都带上了分支内容。
    expect(git(repo, "show", "HEAD:AGENTS.md")).toContain("branch addition");
    const working = readFileSync(agents, "utf8");
    expect(working).toContain("branch addition");
    expect(working).toContain(INDEX_MANAGED_START);
    expect(working).toContain(INDEX_POINTER);
    // 回注后仍然只剩托管块差异（幂等，没有把托管块提交进分支）。
    expect(await findManagedBlockOnlyPaths(repo, ["AGENTS.md"])).toEqual(["AGENTS.md"]);
  });

  it("② AGENTS.md 有用户手写改动 + 分支改同一文件：判定不收录，合并仍被拒绝", async () => {
    const repo = makeManagedRepo();
    const agents = path.join(repo, "AGENTS.md");
    const branch = "iflow/super/user-edit";

    git(repo, "checkout", "-b", branch);
    writeFileSync(agents, "base line\nbranch addition\n", "utf8");
    git(repo, "add", "AGENTS.md");
    git(repo, "commit", "-m", "child change");
    git(repo, "checkout", "-");

    const withUserEdit = setManagedIndexBlock("base line\nuser handwritten\n", [INDEX_POINTER]);
    writeFileSync(agents, withUserEdit, "utf8");

    // 剥离托管块后仍与 HEAD 不同 → 用户改动，绝不特殊对待。
    expect(await findManagedBlockOnlyPaths(repo, ["AGENTS.md"])).toEqual([]);
    const result = await mergeBranchWithManagedBlock({
      repoRoot: repo,
      branch,
      managedOnlyPaths: [],
    });
    expect(result.ok).toBe(false);
    // 用户原文（含手写行与托管块）逐字节保留。
    expect(readFileSync(agents, "utf8")).toBe(withUserEdit);
  });

  it("③ 合并失败时原内容完整恢复，且不残留合并中间态", async () => {
    const repo = makeManagedRepo();
    const agents = path.join(repo, "AGENTS.md");
    const branch = "iflow/super/conflict";

    git(repo, "checkout", "-b", branch);
    writeFileSync(agents, "branch version\n", "utf8");
    git(repo, "add", "AGENTS.md");
    git(repo, "commit", "-m", "child conflict");
    git(repo, "checkout", "-");
    writeFileSync(agents, "main version\n", "utf8");
    git(repo, "add", "AGENTS.md");
    git(repo, "commit", "-m", "main conflict");

    const original = setManagedIndexBlock("main version\n", [INDEX_POINTER]);
    writeFileSync(agents, original, "utf8");
    expect(await findManagedBlockOnlyPaths(repo, ["AGENTS.md"])).toEqual(["AGENTS.md"]);

    const result = await mergeBranchWithManagedBlock({
      repoRoot: repo,
      branch,
      managedOnlyPaths: ["AGENTS.md"],
    });
    expect(result.ok).toBe(false);

    // 合并已 abort，但托管块原文也一字不改地写回来了。
    expect(readFileSync(agents, "utf8")).toBe(original);
    expect(existsSync(path.join(repo, ".git", "MERGE_HEAD"))).toBe(false);
  });
});

describe("worktree · slash 回合任务的脏路径备份合并（真实 git）", () => {
  let sharedBackupRoot: string;

  beforeAll(() => {
    sharedBackupRoot = mkdtempSync(path.join(tmpdir(), "iflow-merge-backup-"));
    roots.push(sharedBackupRoot);
    setMergeBackupRootForTests(() => sharedBackupRoot);
  });

  afterAll(() => {
    setMergeBackupRootForTests(null);
  });

  /** 造一个「子分支改 a.txt，主工作区又手写了 a.txt」的仓库。 */
  function makeOverlapRepo(conflictOnB = false): { repo: string; branch: string } {
    const repo = makeRepo();
    const branch = superBranchName("slash-overlap");
    git(repo, "checkout", "-b", branch);
    writeFileSync(path.join(repo, "a.txt"), "child version\n", "utf8");
    git(repo, "add", "a.txt");
    git(repo, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child edits a");
    if (conflictOnB) {
      writeFileSync(path.join(repo, "b.txt"), "child b\n", "utf8");
      git(repo, "add", "b.txt");
      git(repo, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child edits b");
    }
    git(repo, "checkout", "-");
    if (conflictOnB) {
      writeFileSync(path.join(repo, "b.txt"), "main b\n", "utf8");
      git(repo, "add", "b.txt");
      git(repo, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "main edits b");
    }
    // 用户手写、未提交的改动，与子分支改动重叠。
    writeFileSync(path.join(repo, "a.txt"), "user handwritten\n", "utf8");
    return { repo, branch };
  }

  it("① slash 标记 + 主工作区重叠改动：备份后合并成功，用户改动可从备份找回", async () => {
    const { repo, branch } = makeOverlapRepo();
    const result = await mergeBranchWithDirtyBackups({
      repoRoot: repo,
      branch,
      trackedPaths: ["a.txt"],
      untrackedPaths: [],
      managedOnlyPaths: [],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.backedUp).toContain("a.txt");
    expect(existsSync(result.backupDir)).toBe(true);
    expect(existsSync(path.join(result.backupDir, "iflow-merge-backup.json"))).toBe(true);
    // 备份逐字节等于用户的手写原文。
    expect(readFileSync(path.join(result.backupDir, "a.txt"))).toEqual(
      Buffer.from("user handwritten\n"),
    );
    // 子分支的改动合进工作区；备份在仓库外，主工作区不留脏状态。
    expect(readText(path.join(repo, "a.txt"))).toBe("child version\n");
    expect(git(repo, "status", "--porcelain").trim()).toBe("");
  });

  it("② 合并失败：原内容逐字节恢复，仓库不留 MERGE_HEAD", async () => {
    const { repo, branch } = makeOverlapRepo(true);
    const result = await mergeBranchWithDirtyBackups({
      repoRoot: repo,
      branch,
      trackedPaths: ["a.txt"],
      untrackedPaths: [],
      managedOnlyPaths: [],
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.restoreFailures).toEqual([]);
    expect(readFileSync(path.join(repo, "a.txt"))).toEqual(Buffer.from("user handwritten\n"));
    expect(existsSync(path.join(repo, ".git", "MERGE_HEAD"))).toBe(false);
    // 备份保留下来供排查（失败也要能找回）。
    expect(existsSync(path.join(result.backupDir, "a.txt"))).toBe(true);
  });

  it("③ 未跟踪同名文件也备份：分支新增同名文件不再被 git 拒绝", async () => {
    const repo = makeRepo();
    const branch = superBranchName("slash-add");
    git(repo, "checkout", "-b", branch);
    writeFileSync(path.join(repo, "new.txt"), "child new\n", "utf8");
    git(repo, "add", "new.txt");
    git(repo, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "-m", "child adds new.txt");
    git(repo, "checkout", "-");
    writeFileSync(path.join(repo, "new.txt"), "user untracked\n", "utf8");
    expect(await listUntrackedPaths(repo)).toContain("new.txt");

    const result = await mergeBranchWithDirtyBackups({
      repoRoot: repo,
      branch,
      trackedPaths: [],
      untrackedPaths: ["new.txt"],
      managedOnlyPaths: [],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(readFileSync(path.join(result.backupDir, "new.txt"))).toEqual(
      Buffer.from("user untracked\n"),
    );
    expect(readText(path.join(repo, "new.txt"))).toBe("child new\n");
  });

  it("④ 备份命名确定、清单完整，最多保留 MAX_MERGE_BACKUPS 份", async () => {
    const repo = makeRepo();
    const branch = superBranchName("backup-prune");
    const localRoot = mkdtempSync(path.join(tmpdir(), "iflow-merge-prune-"));
    roots.push(localRoot);
    let seq = 0;
    const deps = {
      now: () => 1_700_000_000_000 + seq,
      suffix: () => "fixed",
      // 不跑真实 merge：只验证备份目录的命名 / 清单 / 清理。
      merge: async () => ({ ok: true as const }),
    };
    for (let i = 0; i < MAX_MERGE_BACKUPS + 2; i++) {
      seq = i;
      writeFileSync(path.join(repo, "a.txt"), `user ${i}\n`, "utf8");
      const result = await mergeBranchWithDirtyBackups({
        repoRoot: repo,
        branch,
        trackedPaths: ["a.txt"],
        untrackedPaths: [],
        managedOnlyPaths: [],
        backupRoot: localRoot,
        deps,
      });
      expect(result.ok).toBe(true);
      if (i === 0 && result.ok) {
        expect(result.backupDir).toBe(
          path.join(
            localRoot,
            `${(1_700_000_000_000).toString(36)}-${sanitizeWorktreeName(branch)}-fixed`,
          ),
        );
      }
    }
    const kept = readdirSync(localRoot, { withFileTypes: true }).filter(
      (entry) => entry.isDirectory() && entry.name.includes("backup-prune"),
    );
    expect(kept).toHaveLength(MAX_MERGE_BACKUPS);
  });
});
