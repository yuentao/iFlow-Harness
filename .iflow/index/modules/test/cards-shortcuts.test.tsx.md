# test/cards-shortcuts.test.tsx

## Responsibility
在 jsdom 中测试 ApprovalCard、QuestionCard、PendingCards 的键盘快捷键与布局约束。

## Coupled files
依赖 webview/ 卡片组件与 store/i18n mock、shared/ 消息类型及 test/ store mock。

## Contract
通过 KeyboardEvent 与 IME 事件驱动卡片，断言 send（如 respondApproval）及高度上限。

## Invariants
输入控件与 IME 组合态下不劫持快捷键；卡片正文受高度上限约束，data-autofocus 正确聚焦。