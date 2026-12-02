/**
 * 超流体（Super Agent）代表产品执行 git commit / merge 时使用的独立提交身份。
 *
 * 为什么要独立：这些提交是产品动作，不能借用用户的个人 git 身份——既避免把
 * 产品行为伪装成用户手工提交，也避免用户机器没配 git 身份时直接失败。实现只在
 * 子进程 env 上覆盖 GIT_AUTHOR_* / GIT_COMMITTER_*：不写全局 config，不写仓库
 * config，也不影响用户在终端里自己执行的任何 git 命令。
 *
 * 头像说明：Git 提交对象里没有「头像」字段，托管平台（GitHub / GitLab 等）按
 * 提交者邮箱解析头像。下面的固定 bot 邮箱就是预留给这个机器人身份的邮箱；
 * 只有在托管平台把这个邮箱绑定产品 Logo 头像后，提交记录里才会显示 Logo。
 * 这里不伪造任何 Git 本身不存在的头像字段。
 */

/** 作者名取产品名（`package.nls.json` 的 `iflow.displayName`）。 */
export const IFLOW_GIT_AUTHOR_NAME = "iFlow Harness";

/** 固定 bot 邮箱：托管平台按此邮箱解析头像，需在该平台绑定产品 Logo。 */
export const IFLOW_GIT_AUTHOR_EMAIL = "iflow-harness[bot]@users.noreply.github.com";

/** 传给 spawn / execFile 的身份环境变量；作者与提交者都用同一个 bot 身份。 */
export const IFLOW_GIT_IDENTITY_ENV = {
  GIT_AUTHOR_NAME: IFLOW_GIT_AUTHOR_NAME,
  GIT_AUTHOR_EMAIL: IFLOW_GIT_AUTHOR_EMAIL,
  GIT_COMMITTER_NAME: IFLOW_GIT_AUTHOR_NAME,
  GIT_COMMITTER_EMAIL: IFLOW_GIT_AUTHOR_EMAIL,
} as const;
