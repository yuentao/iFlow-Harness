# test/init-index-skip-bar.test.tsx

## Responsibility
验证统一 /init 卡片在进行中、跳过、完成、失败各阶段的标题、进度条与计数摘要。

## Coupled files

## Contract
通过真实 host-message-bus 投递 initIndexProgress，并注入 systemKind=init-index 的宿主状态行。

## Invariants
任何阶段都不存在「最小化到后台」按钮；role=progressbar 元素按阶段渲染。
