## Responsibility
oauth-strip-loader.cjs 的回归锁：校验锚点唯一、哨兵往返与 kill switch 语义。

## Coupled files
vendor/iflow-fork/bundle/oauth-strip-loader.cjs、vendor/iflow-fork/bundle/iflow.js、scripts/vendor-cli.mjs。

## Contract
createRequire 加载 loader；对 PATCHES 每条断言 anchor 唯一、sentinel 前置为 0、替换后 sentinel 与 replacement 各 1。

## Invariants
committed snapshot 磁盘上保持未打补丁；IFLOW_OAUTH_STRIP=0|false 时决策函数恢复上游语义。