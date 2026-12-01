## Responsibility
M0 测试桩脚本：通过 ACP 协议驱动真实 iFlow CLI 完成握手、会话与提示词探测。

## Coupled files
导入 AcpClient、buildAcpCommand、resolveVendoredEntry、redactWireValue（摘要有截断）。

## Contract
CLI 支持 --record、--probe、--prompt、--credentials 及 IFLOW_HARNESS_* 环境变量。

## Invariants
拒绝权限请求不修改工作区；错误信息经 redactSecrets 脱敏；--record 写入 test/ 下线日志。