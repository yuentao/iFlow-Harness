## Responsibility
E2E 探针：验证 session/new 写入 IFLOW_HARNESS_CONTEXT_FILE，并检查 systemPrompt 与 IFLOW_ACP_CONTEXT_REPORT=0 行为。
## Coupled files
无仓库内耦合；依赖外部 CLI bundle。
## Contract
启动 --experimental-acp --stream；initialize 后 session/new；读取 JSON 报告；IFLOW_ACP_CONTEXT_REPORT=0 抑制文件。
## Invariants
报告含完整 systemPrompt；session/new 触发 startChat；不发送 prompt；硬超时 120s 后 kill 子进程。