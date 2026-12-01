## Responsibility
复现脚本：内部提示词超时问题，绕过 CLI 直接用 streamChatCompletion 调用 OpenAI 兼容端点。

## Coupled files
无已验证的同批依赖。

## Contract
--plain 切换纯文本草稿；--profile=<名称> 选择 apiProfile；TIMEOUT_MS 180000、IDLE_MS 90000；缺 baseUrl/apiKey 时退出码 2。

## Invariants
复用 panel 的 stripFileMentions 语义；reason 为 complete/timeout/stalled 且文本非空即可挽救。
