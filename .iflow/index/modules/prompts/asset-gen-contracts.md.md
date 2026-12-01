## Responsibility
定义 command、agent、skill 三类资产的前置元数据字段契约。

## Coupled files
prompts/asset-gen-nouns.md

## Contract
command 用 description；agent 用 name、description、allowed-tools；skill 用 name、description；正文为提示词，参数用 {{args}}。

## Invariants
agent 与 skill 的 name 必须与给定名称完全一致。