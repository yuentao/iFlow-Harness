## Responsibility
验证 Composer 的提示增强流程：点击魔棒发送 enhancePrompt，回包后替换输入文本。

## Coupled files
webview/src/components/Composer、shared/messages、webview/src/components/ui。

## Contract
mock store 的 send/notify 与 useChat；断言 enhancePrompt 的 requestId 和回复处理。

## Invariants
每个 requestId 唯一；增强回包只更新当前会话输入。