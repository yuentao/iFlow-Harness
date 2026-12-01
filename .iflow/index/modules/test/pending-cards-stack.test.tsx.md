## Responsibility
验证 PendingCards 堆叠渲染：审批与提问同时到达时只显示一个顶层槽位，计数器折叠展开，多个同类卡片按 order 排序。

## Coupled files
- webview/src/components/PendingCards.tsx
- shared/messages.ts
- webview/src/store.ts
- webview/src/i18n.ts
- test/helpers/store-mock.ts

## Contract
jsdom 环境加 react createRoot 渲染；vi.mock 掉 store 与 i18n；断言 data-pending-slot、data-pending-overlay 与计数按钮。

## Invariants
同时到达时仅一个槽位可见；计数器只在折叠态出现。
