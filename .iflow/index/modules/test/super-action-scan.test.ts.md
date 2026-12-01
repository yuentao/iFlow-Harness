## Responsibility
流式扫描 ```super-agent-actions 围栏的回归测试，覆盖每个字符位置的分片。

## Coupled files
- shared/super-agent.ts

## Contract
`extractSuperActions(text, offset)` 返回 `actions`、`invalidBlocks` 与 `end`；累积方式与 panel 的 `scanSuperActions` 一致。

## Invariants
`end` 不越过尚未解析的合法围栏；同一动作不会执行两次。