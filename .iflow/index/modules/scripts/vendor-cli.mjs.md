## Responsibility
把 iFlow CLI 及其默认配置 vendoring 到仓库，供未全局安装 CLI 的机器直接使用。

## Coupled files
- scripts/iflow-defaults 为其默认配置来源；src/acp/cli-locator.ts 负责运行时定位。

## Contract
命令行参数：--version、--from、--from-dir、--force；用 npm pack/install 获取 @yuentao/iflow-cli；同步默认配置到 vendor/iflow-defaults。

## Invariants
运行时硬解析 vendor/iflow-cli/bundle/entry.js，无外部 CLI 探测回退；裁剪项已用 CLI 0.5.19 跑通完整 ACP 流程验证。