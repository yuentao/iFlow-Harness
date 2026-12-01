## Responsibility
Node 侧 vscode 模块替身兼 ESM 解析钩子，提供 l10n.t 恒等翻译与 {0} 索引替换。

## Coupled files
test/vscode-stub.ts
test/fixtures/probe-super-agent.mjs

## Contract
register(new URL("./vscode-stub-loader.mjs", import.meta.url)) 注册；resolve 把裸标识符 vscode 指向本文件并 shortCircuit。

## Invariants
翻译为恒等映射；缺失的参数保留原 {n} 占位符。
