## Responsibility
构建 title/nextSteps/memory 后续任务提示词并解析响应。
## Coupled files
无确认的仓库内依赖。
## Contract
导出 TitleLocale、FollowupTaskKind、FollowupInput/Result、buildFollowupPrompt、resolveFollowupTitle、parseFollowupResponse。
## Invariants
标题语言按 locale 校验；CJK 标题 8-20 字符，其他 6-10 词。