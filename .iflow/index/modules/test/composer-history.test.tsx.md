## Responsibility
验证 Composer 的输入历史导航：上下键在会话 prompts 间移动并回填 textarea。

## Coupled files
webview/src/components/Composer、shared/messages、webview/src/components/ui。

## Contract
mock store 的 send/notify 与 useChat；makeState 注入 prompts 序列。

## Invariants
历史索引限制在 prompts 范围；切换会话后重置游标；输入内容与当前历史项一致。