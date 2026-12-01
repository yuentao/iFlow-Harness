## Responsibility
Phase 0 探针：验证 CLI 全局/项目记忆加载、@relative/path 导入与 legacy memory.md 行为。
## Coupled files
test/fixtures/probe-memory-context.txt
## Contract
导入 AcpClient 与 buildAcpCommand；创建临时 IFLOW_HOME 与项目；session/new 后读取 context report。
## Invariants
使用临时 home 复制 settings.json；不发送 prompt；记录 reportWritten、systemPromptChars、sessionId；dump 到 test/fixtures/probe-memory-context.txt。