## Responsibility
验证委派成功后的飞入看板动效。覆盖触发信号、合批、起终点、reduced-motion 与清理。
## Coupled files
依赖 SuperSessionUi 类型、SuperAgentBoard、SuperDelegationFly 与 webview/src/styles.css。
## Contract
从委派卡取起点，从看板控件取终点。飞入体带徽标与 aria-hidden。
## Invariants
同一批 N 个只合成一个飞入体。飞行中不叠第二个。reduced-motion 跳过。定时器卸载清理。