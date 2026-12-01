## Responsibility
验证 Composer 的提示词增强交互：点击魔杖发送 enhancePrompt，回包后回填文本。

## Coupled files

## Contract
使用 jsdom 渲染 Composer；mock store、i18n 与 ui；断言 send/notify 消息。

## Invariants
enhancePrompt 携带 requestId；回包按 requestId 回填；不修改 send/notify 的既有调用。