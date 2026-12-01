## Responsibility
扫描与解析 Skill；处理根目录、frontmatter、可见性与 `/skill` 调用解析。

## Coupled files
无（摘录未显示文件依赖）。

## Contract
导出 `SKILL_ROOTS`、`skillRoots`、`parseFrontmatter`、`readSkillDescriptor`、`withSkillVisibility`、`parseSkillInvocation`。

## Invariants
全局技能优先于项目同名技能；可见性含 `loaded`/`shadowed`/`disabled`；`SKILL_COMMAND` 为 `skill`。