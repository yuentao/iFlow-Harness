## Responsibility
测试用 TypeScript 配置，继承 tsconfig.json 并禁用输出。

## Coupled files
继承 tsconfig.json；包含 src、test、scripts、prompts。

## Contract
使用 ESNext/Bundler、DOM 库与 react-jsx，types 为 vite/client 和 node。

## Invariants
noEmit 为 true；outDir 置空；rootDir 为 .。