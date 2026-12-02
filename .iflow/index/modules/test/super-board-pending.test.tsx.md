## Responsibility
jsdom 可访问性契约：看板提问区与主会话提问卡共用题目渲染（radiogroup/checkbox/description/自由文本/倒计时），子会话免确认常驻可见，状态颜色+文案+形状三重编码。

## Coupled files
`webview/src/components/SuperAgentBoard.tsx`
`shared/super-agent.ts`

## Contract
mock store/i18n 后渲染 SuperAgentBoard；断言 role=radiogroup/group/radio、自定义回答入口、aria-live 与禁用原因可读。

## Invariants
「准备中」与「等待你处理」不得靠颜色区分；合并按钮置灰时原因可由 aria-label/title 读到。