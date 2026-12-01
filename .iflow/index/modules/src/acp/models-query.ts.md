## Responsibility
读取 iFlow CLI 设置与活动 endpoint，查询模型列表，并维护 thinking 规则及 OAuth/session 文件路径。
## Coupled files
src/acp/complete.ts, src/acp/internal-completion.ts
## Contract
导出 settingsFilePath、readActiveEndpoint、queryModelIds、applyThinkingRules 及 ActiveEndpoint/ThinkingRuleEntry。
## Invariants
设置更新使用原子替换重试；过期 OAuth 凭据归档为 .bak；thinking 规则按模型合并。