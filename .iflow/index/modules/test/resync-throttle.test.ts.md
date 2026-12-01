## Responsibility
验证 webview resync 节流补发：首次立即 ready，窗口内二次失配在边界补发。

## Coupled files

## Contract
使用 fake timers、resetModules 与 postMessage spy；断言 ready 次数。

## Invariants
整窗突发只补一次；窗口内不立即发；窗口边界补发。