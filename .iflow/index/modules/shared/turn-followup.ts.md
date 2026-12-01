## Responsibility
构造回合后续任务提示词、校验标题语言重试并解析响应。

## Coupled files
无已索引耦合文件。

## Contract
导出 `buildFollowupPrompt`、`buildTitleRetryPrompt`、`resolveFollowupTitle`、`parseFollowupResponse` 及相关类型。

## Invariants
支持 `zh-cn`、`zh-tw`、`ja`、`ko`、`ru`、`ar`、`en` 标题语言脚本检查与重试；CJK 标题约束 8 到 20 字。