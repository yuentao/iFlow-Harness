## Responsibility
会话 token 用量 chip：读取 usage 原始选择器，显示占用条、成本与来源提示。

## Coupled files
引用 `shared/messages`、`webview/src/format`、`webview/src/i18n`、`webview/src/store`。

## Contract
导出 `SessionUsageChip`；使用 `useChat` 原始选择器；`contextWindow > 0` 时计算百分比。

## Invariants
无 usage 字段时隐藏；非权威数据标注来源未知；postMessage 克隆不应重渲染整块 Composer。