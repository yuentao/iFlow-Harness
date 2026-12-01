## Responsibility
覆盖附件投递、图片块、超长文本截断与 transcript 缓冲。
## Coupled files
src/panel/super-agent.js；src/panel/worktree.js；shared/super-agent.js；shared/messages.js。
## Contract
以 FakeClient 与真实 git 临时仓库驱动 spawn、transcriptBlocks 和 cleanup，单文件超时 60 秒。
## Invariants
附件提示保留 `- note.txt → <path>`；图片进入 transcript；`capTail` 截断；`transcriptBlocks` 返回缓冲块。