## Responsibility
构建标题、下一步、记忆三类 followup 提示词，解析模型响应并按语言校验标题。

## Coupled files
摘录未给出 import 边；正文引用 `MemoryExistingFact` 类型。

## Contract
导出 `buildFollowupPrompt`、`buildTitleRetryPrompt`、`resolveFollowupTitle`、`parseFollowupResponse` 及 `TitleLocale`、`FollowupTaskKind`、`Followup*Input` 类型。

## Invariants
标题语言由 locale 决定，CJK 用 8–20 字符，其它 6–10 词。语言不符先重试再回退。解析按括号深度扫描，容忍非严格 JSON。
