## Responsibility
技能扫描/解析：根目录、frontmatter、描述、可见性与 `/skill` 调用解析。

## Coupled files
`shared/skills.ts` 重导出其调用解析与常量。

## Contract
导出 `skillRoots`、`parseFrontmatter`、`readSkillDescriptor`、`skillVisibility`、`parseSkillInvocation`。

## Invariants
作用域为 `global`/`project`；可见性为 `loaded`/`shadowed`/`disabled`；frontmatter 兼容 `name`/`Name`。