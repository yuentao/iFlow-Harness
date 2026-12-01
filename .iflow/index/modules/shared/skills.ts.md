## Responsibility
组装 `/skill` 调用文本并重导出技能扫描/解析接口。

## Coupled files
`shared/skill-scan.ts` 是解析与可见性逻辑来源。

## Contract
导出 `buildSkillPrompt`，并重导出 `SKILL_COMMAND`、`parseSkillInvocation`、`SkillInvocation`。

## Invariants
prompt 依次拼接 baseDirectory、skill body、args；body 原样传递。