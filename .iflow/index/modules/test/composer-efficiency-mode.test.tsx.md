## Responsibility
锁定 Composer 提示词档位分段控件的可见性与取值。

## Coupled files
依赖 vitest、react、react-dom/client；覆盖 Composer、store 与 messages。

## Contract
默认档位平稳被选中；无模型时控件仍可见；点速推调用 updateHostSetting 并传 efficiencyMode turbo。

## Invariants
平稳不触发额外 prompt 注入；断言只落在取值与设置调用。