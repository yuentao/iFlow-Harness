## Responsibility
jsdom 测试「整理记忆」两个主动入口（记忆页按钮与 Composer `/memory-curate`）及移除多余按钮的回归锁。

## Coupled files
`webview/src/components/Composer.tsx`
`webview/src/components/MemoryCard.tsx`
`shared/messages.ts`
`webview/src/store.ts`
`webview/src/i18n.ts`

## Contract
断言两条入口复用同一 host 通道 `curateMemoryNow`。断言回包 `memoryCurated` 携带 requestId、旧回包不结束新一轮 loading。

## Invariants
`/memory-curated`、`/mem` 等前缀不得触发整理。测试读 `MemoryCard.tsx` 与 `i18n.ts` 源码做断言。