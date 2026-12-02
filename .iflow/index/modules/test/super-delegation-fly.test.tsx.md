## Responsibility
回归测试委派成功后飞入看板动效，覆盖触发、合批、起点终点、reduced-motion 与清理。
## Coupled files
依赖 react、react-dom/client、vitest、shared/super-agent、webview/src/components/SuperAgentBoard、webview/src/components/SuperDelegationFly 与 webview/src/styles.css。
## Contract
无导出；通过 jsdom 渲染 SuperAgentBoard，查询飞入体与看板按钮。
## Invariants
每批新增非 restored id 只生成一个飞入体；飞行中不叠加；抵达高亮定时器在卸载时清理。