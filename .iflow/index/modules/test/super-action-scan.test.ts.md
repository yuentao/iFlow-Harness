## Responsibility
回归流式扫描 `super-agent-actions` 围栏，确保动作不随分片大小漂移且不重复执行。

## Coupled files
导入 `shared/super-agent` 与 `vitest`；使用 `extractSuperActions`、`extractSuperDirectives`。

## Contract
覆盖二段/三段切分、非法块、合法围栏、委托指令与动作块。

## Invariants
`end` 不越过未解析合法围栏；每个合法动作只执行一次。