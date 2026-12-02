# shared/super-git-identity.ts

## Responsibility
定义超流体代表产品执行 git commit / merge 时使用的独立提交身份常量。

## Coupled files
无内部 import。由需要覆盖子进程 GIT_AUTHOR_* / GIT_COMMITTER_* 的 spawn 调用方使用。

## Contract
导出 IFLOW_GIT_AUTHOR_NAME、IFLOW_GIT_AUTHOR_EMAIL、IFLOW_GIT_IDENTITY_ENV 三个常量。

## Invariants
只在子进程 env 上覆盖身份：不写全局 config，不写仓库 config，不影响用户终端 git 命令。不伪造 Git 不存在的头像字段。
