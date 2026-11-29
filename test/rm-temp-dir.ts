import { rm } from "node:fs/promises";

/**
 * Windows 上 git/node 子进程退出时会在临时目录里短暂保留文件锁（典型是
 * shadow-git 仓库的 `checkpoints/<session>/git/index.lock`），`fs.rm` 即便带
 * force 也会抛 EBUSY/EPERM/ENOTEMPTY。这里对这几类竞态错误做指数退避重试，
 * 等同于等子进程释放句柄后再删；超时后抛最后一个错误，绝不静默吞掉真实失败。
 */
const RETRYABLE = new Set(["EBUSY", "EPERM", "ENOTEMPTY", "EEXIST"]);

export async function rmTempDir(dir: string): Promise<void> {
  const deadline = Date.now() + 8_000;
  let delay = 50;
  for (;;) {
    try {
      await rm(dir, { recursive: true, force: true });
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (!code || !RETRYABLE.has(code) || Date.now() >= deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
      delay = Math.min(delay * 2, 500);
    }
  }
}
