# test/init-index-card-lifecycle.test.tsx

## Responsibility
jsdom 测试 InitIndexCard 生命周期：完成态与失败态常驻，不再定时消失。

## Coupled files

## Contract
通过 window message 投递 initIndexProgress 驱动渲染，断言 data-testid=init-index-card 与文案。

## Invariants
新会话按状态重置逻辑消失；afterEach 执行 root.unmount 与 vi.useRealTimers。
