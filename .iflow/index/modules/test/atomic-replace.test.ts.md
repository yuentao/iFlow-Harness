# test/atomic-replace.test.ts

## Responsibility
测试 writeAtomic 的原子写、临时文件清理、EPERM 重试退避与并发写入行为。

## Coupled files
依赖 src/ 下 writeAtomic 与 ATOMIC_REPLACE_RETRY_DELAYS_MS、node:fs/promises mock。

## Contract
通过子进程占用文件触发 Windows EPERM，并监听 iflow-harness-tmp 临时路径。

## Invariants
写入后不得遗留临时文件；文件锁用例在非 Windows 平台通过 skipIf 跳过。