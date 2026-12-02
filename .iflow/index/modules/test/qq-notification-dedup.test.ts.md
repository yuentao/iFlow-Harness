## Responsibility
回归测试：验证面板来源判别与 QqService 短窗相似去重两道防线，防止系统通知回合重复转发到 QQ。

## Coupled files
`test/vscode-stub.ts`, `src/qq/service.ts`, `src/qq/store.ts`, `src/qq/config.ts`, `src/qq/adapter/types.ts`, `src/panel/panel.ts`, `shared/qq-task.ts`

## Contract
导出无；用例覆盖 `normalizeQqOutboundText`、`qqOutboundSimilarity`、`QQ_OUTBOUND_SIMILAR_THRESHOLD` 纯函数与 QqService 集成路径。

## Invariants
规范化去除 Markdown/标点/空白并保留中文。近似转述相似度达阈值、独立指令答复低于阈值。面板通知回合正文不转发；真实用户消息合法回复仍投递。
