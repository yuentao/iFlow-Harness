# test/composer-enhance.test.tsx

## Responsibility
Composer 增强提示（enhancePrompt）流程的 jsdom 渲染测试：触发魔棒按钮、断言发送体、回包后替换文本。

## Coupled files
`webview/src/components/Composer.tsx`、`webview/src/components/ui.tsx`、`webview/src/store.ts`、`shared/messages.ts`

## Contract
`vi.mock` 覆写 store 与 i18n；`send` 断言 `enhancePrompt` 的 `requestId`；宿主回包驱动输入框更新。

## Invariants
通过 `helpers/store-mock` 构造 ChatStore 全表面。仅需 `// @vitest-environment jsdom`。
