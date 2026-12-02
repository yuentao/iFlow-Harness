## Responsibility
将扩展宿主入口打包为 CJS 产物，并复制系统通知二进制文件。

## Coupled files
打包入口 src/extension.ts；注释关联 package.json、.vscodeignore 与 src/acp/os-notify.ts。

## Contract
使用 esbuild 生成 bundle 与 sourcemap，并将 .md 作为 text 内联。

## Invariants
保持函数类名与 vscode 外部依赖；缺少通知二进制源目录则抛错中止。