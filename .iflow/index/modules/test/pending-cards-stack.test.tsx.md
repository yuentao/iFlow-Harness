## Responsibility
验证 `PendingCards` 组件在审批卡与提问卡同时到达时的堆叠、排序、覆盖与计数药丸交互。

## Coupled files
- `webview/src/components/PendingCards.tsx`
- `shared/messages.ts`
- `webview/src/store.ts`
- `webview/src/i18n.ts`
- `test/helpers/store-mock.ts`

## Contract
jsdom 环境；mock store 与 i18n；读取 `data-pending-slot`、`data-pending-overlay` 槽位并按 `style.order` 断言层级。

## Invariants
两卡同达时仅一张置顶可见；计数药丸展开后指向同一顶部槽位；`send` 桩被调用。