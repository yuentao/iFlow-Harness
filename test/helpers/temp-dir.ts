/**
 * 测试用临时目录清理：有界重试 + 只读位兜底，最终失败照常抛错。
 *
 * 背景（Windows）：`afterAll` 删 `mkdtemp` 临时根时常撞 `EPERM` —— 临时树里的
 * worktree/`.git` 可能刚被 `git` 子进程退出、句柄尚未释放（全量并发下更明显），
 * 且 git 会把 `.git/objects` 下的对象写成只读文件，删除前必须清掉只读位。
 * `fs.rm` 自带的 `maxRetries` 只重试有限的错误码、且不做「删后复核」，不稳。
 *
 * 口径与产品代码 `src/panel/worktree.ts` 的 `removeDirectoryWithRetry` 对齐：
 * - 每次删完用 `lstat` 复核路径真的消失（Windows 上「没抛错」≠「删干净了」，
 *   部分删除非常常见）；还在就继续重试。
 * - 只对瞬时错误码（`EPERM` / `EBUSY` / `ENOTEMPTY`）退避重试；非瞬时错误
 *   （权限被永久拒绝等）重试没有意义，立即失败。
 * - 退避次数与总时间预算都有界，绝不无限重试。
 * - **重试耗尽仍失败则把真实错误抛出去**，让 `afterAll` 如实变红 —— 清理失败
 *   是真问题，不得静默吞掉（本辅助函数刻意不提供 swallow 选项）。
 */
import { chmod, lstat, readdir, rm } from "node:fs/promises";
import path from "node:path";

/** 退避序列（毫秒），与 `src/panel/worktree.ts` 的 `REMOVE_RETRY_DELAYS_MS` 一致。 */
const RETRY_DELAYS_MS = [50, 150, 400, 800, 1200] as const;
/** 重试总时间预算（毫秒）。 */
const RETRY_BUDGET_MS = 5_000;
/** 值得重试的瞬时错误码。 */
const TRANSIENT_CODES = new Set(["EPERM", "EBUSY", "ENOTEMPTY"]);

function isTransient(error: unknown): boolean {
  const code =
    typeof error === "object" && error !== null
      ? (error as { code?: unknown }).code
      : undefined;
  return typeof code === "string" && TRANSIENT_CODES.has(code);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 路径是否还在。`ENOENT` 视为「已删掉」；其它错误（如权限）照常抛出。 */
async function pathExists(target: string): Promise<boolean> {
  try {
    await lstat(target);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw error;
  }
}

/**
 * 递归清掉目录树内的只读位（Windows 上删只读文件会 `EPERM`）。
 * 遇到符号链接不跟随（与产品代码的删除约定一致）；`lstat`/`chmod` 失败不在这里
 * 吞 —— 但清理竞态下条目可能刚被删掉，那种 `ENOENT` 视为正常。
 */
async function clearReadOnly(target: string): Promise<void> {
  const stat = await lstat(target).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (stat === null || stat.isSymbolicLink()) return;
  if ((stat.mode & 0o222) === 0) {
    await chmod(target, stat.mode | 0o200);
  }
  if (stat.isDirectory()) {
    for (const name of await readdir(target)) {
      await clearReadOnly(path.join(target, name));
    }
  }
}

/**
 * 删除一个测试临时目录（递归 + force），带退避重试与只读位兜底。
 * 目录本来就不存在时直接返回；重试耗尽仍失败则抛出最后一次的真实错误。
 */
export async function removeTempDir(target: string): Promise<void> {
  if (!(await pathExists(target))) return;
  const startedAt = Date.now();
  let lastError: unknown = null;
  for (let attempt = 0; ; attempt += 1) {
    try {
      await rm(target, { recursive: true, force: true });
      lastError = null;
    } catch (error) {
      lastError = error;
    }
    // 删后复核：路径没了才算成功（抗 Windows 的部分删除）。
    if (!(await pathExists(target))) return;
    const delay = RETRY_DELAYS_MS[attempt];
    if (delay === undefined) break;
    if (lastError !== null && !isTransient(lastError)) break;
    if (Date.now() - startedAt + delay >= RETRY_BUDGET_MS) break;
    await sleep(delay);
    // 重试前先清只读位：git 对象文件默认只读，Windows 上不chmod 删不掉。
    await clearReadOnly(target);
  }
  // 重试耗尽：保留真实错误类型（EPERM/EBUSY/ENOTEMPTY），让调用方如实失败。
  if (lastError !== null) throw lastError;
  throw new Error(`临时目录清理失败（重试 ${RETRY_DELAYS_MS.length} 次后仍残留）：${target}`);
}
