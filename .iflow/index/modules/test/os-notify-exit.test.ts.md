## Responsibility
验证 runQuiet 对子进程 exit 参数的映射。

## Coupled files
无直接耦合文件；模拟 child_process.spawn。

## Contract
覆盖 runQuiet；exit code 为 0/1 时返回同值，signal 终止时返回 -1。

## Invariants
监听器在 Promise 执行器内同步注册；测试后清理 mock。