## Responsibility
验证 Super Agent 默认工作区解析：配置无效时回退、预热缓存、并发解析复用等。

## Coupled files
`src/panel/super-agent.ts`

## Contract
使用真实临时目录与 `SuperAgentManager`/host harness；`fakeEnsure` 模拟 `SuperWorkspaceEnsure` 结果；断言 toast 级别与消息文本。

## Invariants
配置无效时回退到内建工作区并出 warning toast。文件路径不当作工作区目录。**预热失败的并发派发仍需可用工作区。**