/**
 * 路径比较键（只用于比较，不要拿返回值访问文件系统）。
 *
 * 两个宿主文件曾各写一份：一处做 `path.resolve` + 正斜杠归一，另一处只做
 * `path.resolve`。Windows 下 git 给出正斜杠、Node 给出反斜杠，同一目录会被
 * 判成两个，残留清扫 / worktree 匹配因此出错。统一在这里：绝对路径 → 分隔符
 * 统一为 `/` → Windows 上大小写也归一（文件系统大小写不敏感）。
 */
import path from "node:path";

export function normalizePathKey(target: string): string {
  const resolved = path.resolve(target).replace(/\\/g, "/");
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}
