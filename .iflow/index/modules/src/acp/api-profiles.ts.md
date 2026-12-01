## Responsibility
Kernel 侧 API profile 持久化权威，读写用户 settings 的 apiProfiles。
## Coupled files
src/acp/auth.ts, src/acp/models-query.ts, src/acp/cli-tokens-limit.ts
## Contract
导出 read/write/deleteKernelApiProfile、setKernelActiveProfile、migrateKernelApiProfiles。
## Invariants
写入只改 apiProfiles/currentApiProfile；已有但不可解析文件不覆盖。