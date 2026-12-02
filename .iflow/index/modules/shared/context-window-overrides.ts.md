# shared/context-window-overrides.ts

## Responsibility
`iflow.contextWindowOverrides` 覆写行的纯逻辑：解析、格式化、校验、归一化，供 webview 与宿主共用。

## Coupled files

## Contract
- `parseContextWindowRow(row)`: 解析 `模型名=纯token数`，模型名经 `normalizeModelId` 归一化。
- `formatContextWindowRow(model, window)`: 拼回规范行。
- `validateContextWindowDraft`: 校验新增行输入，返回可写盘的规范行或错误码 `"model"`/`"window"`。
- `normalizeContextWindowRows(rows)`: 丢弃无效行并去重。

## Invariants
