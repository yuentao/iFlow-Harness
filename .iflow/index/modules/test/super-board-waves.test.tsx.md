## Responsibility
jsdom 回归：看板「按波次 / 诊断」视图。
## Coupled files
shared/super-board.ts；webview/src/components/SuperAgentBoard
## Contract
切换视图见运行组、组级汇总、波次分层、跨子会话诊断；行显示波次、尝试次数、失败分类。
## Invariants
旧数据无 runId/wave/attempts/lastError/diagnostics 不崩溃；无 undefined/NaN/第 0 波/尝试 1/1。