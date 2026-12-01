## Responsibility
实测探针：用本地 mock OpenAI 端点抓取模型请求的 tools 数组，验证 disallowed_tools 门控。
## Coupled files
src/panel/panel.ts
## Contract
读取 panel.ts 门控清单；启动 mock /v1 端点；覆盖 A session/new+settings、B 无 settings、C session/load+settings。
## Invariants
MUST_BE_BLOCKED 含 run_shell_command、read_file、write_file、task；A/C 的 tools 不得含被禁项；B 必须含全部否则 INCONCLUSIVE。