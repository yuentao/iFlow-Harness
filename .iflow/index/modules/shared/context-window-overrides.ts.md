## Responsibility
iflow.contextWindowOverrides 覆写行的解析、格式化、草稿校验与归一化纯逻辑，零 VSCode 依赖。

## Coupled files
`shared/context-window.ts`

## Contract
导出 ContextWindowRow、parseContextWindowRow、formatContextWindowRow、validateContextWindowDraft 等。

## Invariants
模型名经 normalizeModelId 归一化；parseContextWindowRow 仅接受有限正数并向下取整；草稿校验要求正整数。