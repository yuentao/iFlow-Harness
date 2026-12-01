## Responsibility
扫描技能根目录并解析技能条目。

## Coupled files
摘要仅确认文件系统与技能扫描依赖，未列出仓库相对路径。

## Contract
导出 `scanSkills`、`resolveSkill`、`skillRoots` 及 `SkillEntry`/`SkillRoot` 类型。

## Invariants
全局技能按 frontmatter name 遮蔽同名项目技能；根缺失视为无技能；单层目录扫描。