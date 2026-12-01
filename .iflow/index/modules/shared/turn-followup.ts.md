## Responsibility
构建 followup/title/memory 提示并解析模型响应。
## Coupled files
未提供仓库内导入依赖。
## Contract
导出 `TitleLocale`、`FollowupInput`、`buildFollowupPrompt`、`resolveFollowupTitle`、`parseFollowupResponse`。
## Invariants
标题语言按 locale 脚本校验；结果可为 accept、retry-accepted 或 fallback。