## Responsibility
锁定 `iflow.efficiencyMode` 与 `iflow.memoryMaintenanceEnabled` 两个面板设置写入的回归行为。
## Coupled files
使用 `src/panel/panel.ts` 的 ChatPanel、`test/vscode-stub.js` 的配置键辅助函数，并读取 `package.json` 的配置 schema。
## Contract
断言面板写出的每个键都在 `package.json` 声明；两个键写入用户设置成功且不走失败分支。
## Invariants
未注册键的 `update()` 应完全不调用；环境侧失败只弹失败提示。