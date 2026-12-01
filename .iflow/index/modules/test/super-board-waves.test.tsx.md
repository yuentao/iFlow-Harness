## Responsibility
jsdom 回归：看板「按波次」与「诊断」视图的运行组、组级汇总、波次分层与诊断事件渲染。

## Coupled files
webview/src/components/SuperAgentBoard.tsx；shared/super-board.ts；test/super-board-ux.test.tsx

## Contract
与 super-board-ux.test.tsx 共用 mock 与 render/expand 工具；断言范围显式限定到面板与当前视图。

## Invariants
旧数据（无 runId/wave/attempts/lastError/diagnostics）不崩溃；不出现 undefined、NaN、「第 0 波」文案。