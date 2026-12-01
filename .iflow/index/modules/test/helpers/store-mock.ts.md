## Responsibility
共享 webview store mock 工厂；按真实 ChatStore 完整表面生成默认 mock。

## Coupled files
test/init-index-card-in-flow.test.tsx 使用该工厂。

## Contract
导出 createStoreMock、DEFAULT_HOST_SETTINGS 与相关类型；返回 useChat、getState、store、actions。

## Invariants
action 均为 vi.fn()；hostSettings/state 支持深合并；vi.mock 工厂须动态 import。