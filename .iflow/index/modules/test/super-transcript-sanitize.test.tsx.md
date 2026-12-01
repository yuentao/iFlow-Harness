## Responsibility
回归「查看实时进度」白屏；验证 sanitizeTranscriptBlocks 修补/丢弃畸形转录块，并测 store 入站与 App 渲染。

## Coupled files
messages 模块、webview store、App、ErrorBoundary、react、vitest。

## Contract
合法块 identity 稳定且幂等；缺 text 的 text/user/thought 补空串；缺 entries/items 的 plan/subagent/injected 补空数组。

## Invariants
规范化后渲染不抛错；page 级 ErrorBoundary 不触发白屏；store 入站统一做块级规范化。