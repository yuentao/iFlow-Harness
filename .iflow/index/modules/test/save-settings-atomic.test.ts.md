## Responsibility
守卫 vendored CLI 的 saveSettings 原子写：bundle 接线与 helper 行为。

## Coupled files

## Contract
检查 bundle 中 function BMi 委托 helper 且旧 writeFileSync 消失；验证 helper 唯一 tmp、rename 替换与失败清理。

## Invariants
目标文件不被 unlink；tmp 位于目标目录；仅 EPERM/EACCES/EBUSY 重试并抛原错。