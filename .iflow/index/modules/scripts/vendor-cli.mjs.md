## Responsibility
把 iFlow CLI（`@yuentao/iflow-cli`）从 npm 或本地 fork 复制到 `vendor/iflow-cli`，并裁剪无关目录、应用加载器补丁。

## Coupled files
- `CHANGELOG.md`

## Contract
CLI 参数：`--version`、`--from`、`--from-dir`、`--force`；环境变量 `IFLOW_VENDOR_FORK_DIR`、`IFLOW_HOME`。同步 `scripts/iflow-defaults` 到 `vendor/iflow-defaults`，裁剪 `scripts`、`reverse` 等目录，chmod ripgrep 二进制。

## Invariants