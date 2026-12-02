## Responsibility
构建并解析标题、下一步、记忆等 followup 任务提示，包含标题语言校验与重试解析。

## Coupled files
无

## Contract
`buildFollowupPrompt(input, options)` 按传入 kind 拼装 section。`buildTitleRetryPrompt(request, locale)` 生成重试提示。

## Invariants
标题语言校验仅对非 `en` 的 `TitleLocale` 生效，按字符脚本判定；解析器容忍被截断的 JSON 响应。
