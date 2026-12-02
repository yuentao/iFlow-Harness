## Responsibility
回归测试：委派围栏与动作围栏收栏解析与分片无关。

## Coupled files
- `test/super-directive-scan.test.ts`
- `src/panel/panel.ts`

## Contract
用与 panel.ts SuperDirectiveScanner 相同的逐 chunk 累积方式驱动 extractSuperDirectives/extractSuperActions；在每一个字符位置切分输入。

## Invariants
