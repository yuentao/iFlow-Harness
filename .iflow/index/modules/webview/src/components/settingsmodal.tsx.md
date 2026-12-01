## Responsibility
设置模态框。按 api/chat/appearance/mcp/memory/assets/super/qq/runtime 分组；包含 QQ 与 Super Agent 设置。
## Coupled files
依赖 shared messages、i18n、ui、store；使用 SettingRow、ToggleRow、ChoiceRow 等行组件。
## Contract
导出 SettingsTab、SettingsModal；维护 sectionHeader、tabRefs、contentRef；提供上下文窗口覆盖、JSON 规则与范围行。
## Invariants
标签页由 TAB_GROUPS 定义；QQ 与 Super Agent 设置通过 useChat 读写；上下文窗口草稿需校验。