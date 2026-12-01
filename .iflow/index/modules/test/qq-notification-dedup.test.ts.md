## Responsibility
回归「系统通知回合重复转发到 QQ」；钉住面板来源判别与服务短窗相似去重。

## Coupled files

## Contract
覆盖 normalizeQqOutboundText、qqOutboundSimilarity、QQ_OUTBOUND_SIMILAR_THRESHOLD；断言非汇总宿主通知正文不转发。

## Invariants
近似转述不重复投递；真实用户消息的合法回复保留；不改入站/回填/双通道/占位升级语义。