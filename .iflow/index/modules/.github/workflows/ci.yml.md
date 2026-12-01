## Responsibility
在 release 分支运行质量门禁。
## Coupled files
package.json, vitest.config.ts
## Contract
npm ci 后执行 l10n:check、typecheck、lint:deps、audit、test:coverage、build。
## Invariants
仅 release 分支 push/PR 触发；三平台矩阵，覆盖率用例超时 20000ms。