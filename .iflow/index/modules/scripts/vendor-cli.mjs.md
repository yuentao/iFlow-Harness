## Responsibility
将 @yuentao/iflow-cli 打包到 vendor/iflow-cli，并同步默认配置、应用补丁与裁剪。

## Coupled files
scripts/iflow-defaults/multimodal-models.json
scripts/iflow-defaults/output-token-limits.json
scripts/iflow-defaults/stream-toolcall-repair.json
scripts/iflow-defaults/thinking-models.json
scripts/iflow-defaults/web-search.json
src/acp/cli-locator.ts
package.json

## Contract
支持 --version、--from、--from-dir、--force；读取 IFLOW_VENDOR_FORK_DIR、IFLOW_HOME；同步默认配置；应用 PATCH_LOADERS；裁剪并 chmod ripgrep。

## Invariants
运行时由 src/acp/cli-locator.ts 硬解析 vendor/iflow-cli/bundle/entry.js；NPM 包为 @yuentao/iflow-cli；裁剪项曾用 CLI 0.5.19 验证。