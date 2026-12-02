# test/profile-switch-card.test.tsx

## Responsibility
React/jsdom 测试 `ProfileSwitchCard` 的三种响应：取消切换、停留当前会话、开启新会话。

## Coupled files
`webview/src/components/ProfileSwitchCard.tsx`
`webview/src/store`
`webview/src/i18n`
`test/helpers/store-mock.ts`

## Contract
mock 掉 `store` 与 `i18n`。断言 `send({ type: "respondProfileSwitch", id, keepSession })` 与 `clearPending` 调用次数。

## Invariants
取消切换调用 `clearPending` 一次且 `keepSession: null`。停留当前会话传 `true`。开启新会话传 `false`。
