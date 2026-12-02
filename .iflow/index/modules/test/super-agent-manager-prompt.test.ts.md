## Responsibility
覆盖 `buildTaskPrompt` 生成的任务 brief 文案，以及 monorepo（turbo）与普通仓库场景下 prompt 的差异。

## Coupled files
`test/helpers/temp-dir.ts`
`src/panel/super-agent.ts`
`src/panel/worktree.ts`
`shared/super-agent.ts`
`prompts/index.ts`
`src/acp/client.js`
`src/acp/protocol.js`
`shared/messages.js`

## Contract
`buildTaskPrompt(title, task, attachment)` 支持 directory 附件；`loadPrompt` 来自 `prompts/index.ts`；prompt 从 `clients[0].prompts[0]` 读取。

## Invariants
两个场景各建独立临时仓库，prompt 断言不依赖共享状态；worktree 根经测试钩子重定向。