## Responsibility
jsdom 可访问性契约：看板待回答提问与六种状态语义。

## Coupled files
依赖 `shared/super-agent` 与 `webview/src/components/SuperAgentBoard`；mock store 与 i18n。

## Contract
校验单选 radiogroup、多选 checkbox、选项描述、自定义回答、倒计时与状态编码。

## Invariants
子会话免确认常驻可见；合并禁用原因可读；六种状态不依赖颜色或 hover。