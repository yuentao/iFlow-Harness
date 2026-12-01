# scripts/vendor-cli.mjs

## Responsibility
将 iFlow CLI 打包裁剪并同步默认配置到仓库 vendor 目录。

## Coupled files
同步 scripts/iflow-defaults 下配置；注释关联 src/acp/cli-locator.ts。

## Contract
无导出；CLI 入口支持 --version、--from、--from-dir、--force 参数。

## Invariants
节选有截断；硬编码包名 @yuentao/iflow-cli，应用 PATCH_LOADERS 补丁。