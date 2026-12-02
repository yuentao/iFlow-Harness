# test/composer-history.test.tsx

## Responsibility
Composer 历史提示导航的 jsdom 测试：以 `blocks` 中 user 文本构造历史，按键上下翻阅。

## Coupled files
`webview/src/components/Composer.tsx`、`webview/src/components/ui.tsx`、`webview/src/store.ts`、`shared/messages.ts`、`test/helpers/store-mock.ts`

## Contract
`makeState(activeSessionId, prompts)` 生成含 user block 的会话；`change`/`key` 驱动 textarea 并断言取值。

## Invariants
`vi.mock` 覆写 store、i18n、ui；需 `// @vitest-environment jsdom`。
