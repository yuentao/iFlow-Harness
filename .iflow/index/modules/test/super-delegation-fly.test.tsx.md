## Responsibility
回归测试：委派成功后 SuperDelegationFly 飞入看板的动效契约。

## Coupled files
- `test/super-delegation-fly.test.tsx`
- `webview/src/styles.css`

## Contract
jsdom 环境。mock `webview/src/store` 与 `webview/src/i18n`。断言新增非 restored id 触发、N 个合成一个飞入体、起点 DELEGATION_ORIGIN_ATTR、reduced-motion 跳过、卸载清理定时器。

## Invariants
