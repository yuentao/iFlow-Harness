## Responsibility
在 release 分支运行质量闸门：i18n 校验、类型检查、依赖 lint 与审计、覆盖率测试、构建。

## Coupled files
.github/workflows/release.yml, package.json, vitest.config.ts

## Contract
触发为 push 与 pull_request 到 release；矩阵 ubuntu/windows/macos；node 22；超时 30 分钟。

## Invariants
覆盖率步骤追加 `--testTimeout=20000`；vitest.config.ts 保持 10000ms。