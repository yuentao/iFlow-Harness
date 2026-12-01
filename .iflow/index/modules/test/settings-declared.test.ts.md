## Responsibility
校验 package.json 设置声明与中英文 nls 键集合、源码引用可达性。

## Coupled files
`package.json`、`package.nls.json`、`package.nls.zh-cn.json`。

## Contract
只读磁盘清单，不依赖 VSCode 运行时；ALL_KEYS 快照锁新增设置项。

## Invariants
新增 iflow.* 设置必须同步两份 nls 与 ALL_KEYS；否则测试失败。