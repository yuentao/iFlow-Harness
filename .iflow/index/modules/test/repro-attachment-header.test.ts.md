## Responsibility
复现附件头中英文不一致：生产方写英文文案，消费方仍匹配中文正则。

## Coupled files
- `shared/session-state.ts`
- `src/panel/panel.ts`

## Contract
导入 `findCliHistoryCut`。用例断言英文头不被识别（`truncate` index 0），中文头被识别。

## Invariants
