## Responsibility
锁定 fetchPageText 与 searchWeb 的超时路径：即使 socket 不抛 error，promise 也必须结束。

## Coupled files
src/acp/web-search.js。

## Contract
vi.mock node:http 与 node:https 捕获 setTimeout 回调与 request 状态；统计 Promise resolve 次数。

## Invariants
destroy() 不触发 error 时 promise 仍 resolve；resolve 只发生一次，不挂起。