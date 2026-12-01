## Responsibility
MCP 设置卡片。列出、编辑、删除 MCP 条目。处理传输、作用域、参数与环境变量。

## Coupled files
摘录未显示同批文件引用。

## Contract
导出 `McpSection`。接收 `busy` 与可选 `onHeader`。通过 `useChat().send` 与 host 通信。支持 `stdio`、`sse`、`streamable-http`。

## Invariants
编辑前校验 JSON 配置。作用域仅 `global` 与 `project`。删除需确认。保存后显示闪烁提示。