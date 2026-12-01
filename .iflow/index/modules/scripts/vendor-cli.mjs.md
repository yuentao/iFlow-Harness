## Responsibility
将 iFlow CLI 及默认配置 vendoring 到仓库，供 VSIX 开箱使用。

## Coupled files
src/acp/cli-locator.ts 解析 vendor/iflow-cli/bundle/entry.js。

## Contract
支持 --version、--from、--from-dir、--force；执行 npm pack/install、裁剪与补丁。

## Invariants
运行时硬解析 vendored entry，不回退外部 CLI；裁剪项需经 ACP 流程验证。