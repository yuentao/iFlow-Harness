## Responsibility
验证 `findCommandPreexec` / `parseSlashCommandName` 与 ChatPanel 的命令前置展开流程。

## Coupled files
`shared/command-preexec.ts`, `src/panel/panel.ts`, `test/vscode-stub.ts`

## Contract
构造 global 与 project 命令根，断言命中命令、未命中、重名与未闭合标记的结果。

## Invariants
project 根优先于 global；未闭合标记不展开。
