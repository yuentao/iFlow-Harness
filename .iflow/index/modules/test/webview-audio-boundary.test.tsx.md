## Responsibility
jsdom 回归：提示音上下文、错误边界自愈节流、主 snapshot 与 blockPatch 入站块规范化。

## Coupled files
shared/messages、webview/src/App、webview/src/components/ErrorBoundary、webview/src/store、webview/src/i18n。

## Contract
FakeAudioContext 记录 oscillator 与 gain；mock store 注入 SessionState；统计 render error 日志次数。

## Invariants
被拒绝的 AudioContext 不产生 unhandled rejection；错误边界按节流自愈；入站块经过规范化。