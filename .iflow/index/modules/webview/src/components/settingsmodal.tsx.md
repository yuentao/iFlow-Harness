## Responsibility
设置模态框：分组标签页、QQ 设置区、Super Agent 配置、聊天/外观/运行时等设置行。
## Coupled files
使用 `webview/src/store` 的 `useChat`；读取 `shared/messages` 的设置类型。
## Contract
导出 `SettingsModal`、`SettingsTab`；标签页含 `api`、`chat`、`appearance`、`mcp`、`memory`、`assets`、`super`、`qq`、`runtime`。
## Invariants
标签键盘导航由 `tabRefs` 管理；QQ 区读取 `qqSettings`/`qqStatus`/`qqLoginQr`；Super Agent 依赖 `superAgentProfile`/`superAgentModel`。