# test/assets-card.test.tsx

## Responsibility
在 jsdom 环境中测试 AssetSection 组件渲染、表单输入、消息交互与剪贴板行为。

## Coupled files
依赖 webview/ 下 AssetCard、store、i18n（已 mock）及 react、vitest。

## Contract
模拟宿主 assetsState、assetContent、assetSaved、assetDeleted、assetGenerated 消息驱动测试。

## Invariants
创建表单区分等宽正文框与需求框；ConfirmDialog 挂载于 document.body。