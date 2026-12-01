## Responsibility
覆盖 /skill 语法、技能提示构造、Composer 斜杠弹窗与会话技能元数据。

## Coupled files
`shared/skills`、`shared/session-state`、`shared/messages`、`src/skills/service`、`webview/src/components/Composer`。

## Contract
断言 parseSkillInvocation、buildSkillPrompt、setMeta 与 Composer 渲染。

## Invariants
技能正文原样传输；基础目录只定位技能自带文件。