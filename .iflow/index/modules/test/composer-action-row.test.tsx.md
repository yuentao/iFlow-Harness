## Responsibility
回归锁定 Composer 底部操作行的 hover 裁切问题。

## Coupled files
依赖 vitest、react、react-dom/client；覆盖 Composer、store、i18n 与 ui。

## Contract
检查底部行控件标签与祖先 overflow 类；禁止垂直裁剪，保留水平 clip。

## Invariants
底部行控件祖先不得声明垂直裁剪 overflow 工具类；折叠区保留水平 clip。