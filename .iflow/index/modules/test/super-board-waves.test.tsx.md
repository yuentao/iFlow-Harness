## Responsibility
jsdom 按波次/诊断视图回归：运行组与组级汇总 chip、波次分层、跨子会话诊断事件、行上波次标记/尝试次数/失败分类；旧数据不崩溃。

## Coupled files
`webview/src/components/SuperAgentBoard.tsx`
`shared/super-board.ts`

## Contract
render/expand 工具函数；面板与浮层 portal 到 document.body，断言限定在 #super-board-panel 内。

## Invariants
旧数据无 runId/wave/attempts 时不得出现 undefined/NaN/「第 0 波」/「尝试 1/1」。