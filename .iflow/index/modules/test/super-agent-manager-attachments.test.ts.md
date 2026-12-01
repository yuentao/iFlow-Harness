## Responsibility
覆盖 SuperAgentManager 附件复制与提示词映射。覆盖 capTail 与 transcriptBlocks 上限。

## Coupled files

## Contract
验证附件落到 worktree。验证图片块进入 transcript。验证长文本截断与块数上限。

## Invariants
附件路径来自提示词映射。图片块保留 base64 内容。transcript 只保留最近块。