## Responsibility
telemetry-strip-loader.cjs 的回归锁：锚点唯一、补丁往返与 kill switch 关闭守卫。

## Coupled files
vendor/iflow-fork/bundle/telemetry-strip-loader.cjs、vendor/iflow-fork/bundle/iflow.js、scripts/vendor-cli.mjs。

## Contract
createRequire 加载 loader；逐条断言 PATCHES 的 anchor 唯一、sentinel 前置为 0、替换后各出现 1 次。

## Invariants
快照保持未打补丁；六处遥测汇聚点被守卫；IFLOW_TELEMETRY_STRIP=0|false 时 strip() 为假。