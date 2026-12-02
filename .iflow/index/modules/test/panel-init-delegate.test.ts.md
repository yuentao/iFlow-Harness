## Responsibility
覆盖 ChatPanel 的 /init 索引委托，验证进度事件、跳过计时器与重复入口。

## Coupled files
`src/panel/panel.ts`、`src/memory/init-index.ts`、`test/vscode-stub.ts`、`test/rm-temp-dir.ts`

## Contract
用 runIndexGeneration mock 驱动分批进度、成功与失败；断言 initIndexProgress 的 active、canSkip、skipped 状态。

## Invariants
initIndexRunId 关联同一轮进度；initIndexSkipTimer 控制跳过窗口；AGENTS.md 注入在重复执行后保持一致。