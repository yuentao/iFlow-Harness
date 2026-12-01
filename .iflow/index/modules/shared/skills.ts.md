## Responsibility
构建技能调用提示词；复用 skill-scan 的调用语法与解析。

## Coupled files
依赖 `shared/skill-scan.ts`；重新导出 `SKILL_COMMAND`、`parseSkillInvocation`、`SkillInvocation`。

## Contract
导出 `buildSkillPrompt`；输入 `baseDirectory`、`content`、`args`。

## Invariants
提示词依次包含技能基目录、技能正文、用户指令；正文原样传递；项目文件按当前工作目录解析。