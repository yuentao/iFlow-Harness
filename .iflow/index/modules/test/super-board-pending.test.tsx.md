## Responsibility
jsdom 可访问性契约：看板提问区与主会话提问卡渲染一致，关键事实不依赖颜色或 hover。

## Coupled files
webview/src/components/SuperAgentBoard.tsx；shared/super-agent.ts

## Contract
断言单选 radiogroup、多选 checkbox 语义、选项 description 副文案、自由文本入口、宿主真实截止时间倒计时。

## Invariants
「子会话免确认」常驻可见；状态用颜色+文案+形状三重编码；合并按钮禁用原因可被 aria-label/title 读出。