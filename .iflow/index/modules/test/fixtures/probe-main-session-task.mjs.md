## Responsibility
实测探针：验证主会话 session/new 与 session/load 带 disallowed_tools:[task] 时拿不到 task 工具。
## Coupled files
无仓库内耦合；依赖外部 CLI bundle。
## Contract
导入 AcpClient 与 buildAcpCommand；支持 --load 与 --profile；A/B 会话统计 task 工具帧；超时 300s。
## Invariants
A 的 task 调用必须为 0；B 必须 >0 否则 inconclusive；--load 加载后 task 调用必须为 0；session/load 报错即 FAIL。