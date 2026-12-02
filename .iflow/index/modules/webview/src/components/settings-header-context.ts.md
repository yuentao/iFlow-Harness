## Responsibility
Shell 与各 section 之间的上下文头部 setter 通道。

## Coupled files
依赖 `react` 的 createContext/useContext 与 `./settings-types` 的 SectionHeaderSetter。

## Contract
导出 `SettingsHeaderContext`（默认 no-op）与 `useSettingsHeader(override?)`。

## Invariants
默认 no-op 让 section 可独立渲染；显式 override 优先于 context；shell 无需逐层下钻 onHeader。