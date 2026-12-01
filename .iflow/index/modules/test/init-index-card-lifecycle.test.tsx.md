## Responsibility
测试 InitIndexCard 生命周期：完成/失败态常驻，新会话重置，新一轮 init 出现。
## Coupled files
test/helpers/store-mock；webview/src/components/InitIndexCard；webview/src/store。
## Contract
用 jsdom 渲染卡片并投递 initIndexProgress；断言完成/失败不自动消失，新会话清空。
## Invariants
测试依赖 store mock 与假定时器；状态由 initIndexProgress 驱动。