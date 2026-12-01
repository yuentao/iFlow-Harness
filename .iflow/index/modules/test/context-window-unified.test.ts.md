## Responsibility
回归测试占用条与 CLI 使用同一上下文窗口 resolver。
## Coupled files
`src/panel/panel.js`、`src/acp/cli-tokens-limit.js`、`shared/context-window.js`。
## Contract
覆盖 resolveUsageContext、resolveCliTokensLimit、tokensLimitEnvFromSettings 的一致性。
## Invariants
同一输入下占用条与 CLI 输出相等；IFLOW_HOME 指向临时目录。