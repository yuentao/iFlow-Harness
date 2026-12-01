## Responsibility
MCP 设置分区；编辑、校验、发现 MCP 条目并浏览目录。
## Coupled files
- webview/src/components/SettingsModal.tsx
## Contract
导出 `McpSection`；接收 `busy` 与可选 `onHeader`。
## Invariants
条目 JSON 只保留已知表单键；传输类型限于 stdio、sse、streamable-http。