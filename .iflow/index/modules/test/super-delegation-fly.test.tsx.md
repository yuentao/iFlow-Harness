## Responsibility
回归委派成功后的飞入看板动效（SuperDelegationFly）。
## Coupled files
`webview/src/components/SuperDelegationFly`、`webview/src/components/SuperAgentBoard`、`shared/super-agent`
## Contract
jsdom 渲染看板；mock store/i18n；读取 `webview/src/styles.css` 断言动效。
## Invariants
同批 N 个只合成一个飞入体；飞行中不叠第二个；reduced-motion 跳过；卸载清理定时器。