## Responsibility
校验技能根目录、SKILL.md 发现、frontmatter 与 /skill 调用解析。

## Coupled files
`shared/skill-scan.js`、`src/skills/service.js`、`src/assets/service.js`、`shared/messages.js`。

## Contract
覆盖 skillRoots、isSkillRelativePath、readSkillDescriptor、resolveSkill、scanSkills、AssetsService 状态。

## Invariants
仅识别一级 SKILL.md；全局根在前，项目根需 cwd。