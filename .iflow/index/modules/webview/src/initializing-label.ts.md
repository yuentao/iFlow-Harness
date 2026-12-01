## Responsibility
把 initializing 忙信号的原因映射为对应的本地化提示文案。

## Coupled files
webview/src/i18n.ts

## Contract
导出 initializingLabel(reason)；deleteSession、deleteMessage、rollback、restore 各有专属文案，其余回退「正在创建新会话…」。

## Invariants
映射独立于 App.tsx，供转录区浮动提示复用同一份文案。
