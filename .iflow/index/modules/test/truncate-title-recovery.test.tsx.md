# test/truncate-title-recovery.test.tsx

## Responsibility
钉住截断文本的 `title` 提示与工具输出恢复出口：Composer、ApprovalCard、MemoryCard 及子代理工具输出。

## Coupled files
- `webview/src/components/Composer.tsx`
- `webview/src/components/ApprovalCard.tsx`
- `webview/src/components/MemoryCard.tsx`
- `webview/src/components/MessageList.tsx`
- `shared/messages.ts`

## Contract
jsdom 环境挂载真实组件，桩 `webview/src/store` 与 `webview/src/i18n`，以文本查找元素并断言 `title` 属性与「复制全部」「查看完整输出」按钮。

## Invariants
`truncate` 与 `title` 成对出现在同一元素；只读子代理工具输出走 OutputDetails；载荷被释放的工具卡仍保留恢复出口。
