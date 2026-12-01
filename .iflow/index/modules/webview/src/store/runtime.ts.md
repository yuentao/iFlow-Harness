## Responsibility
提供 WebView 运行时共享状态 rt、默认宿主设置、UI 缩放与声音提示。

## Coupled files
- webview/src/store/handlers/toast.ts
- webview/src/store/slices/settings.ts

## Contract
导出 applyUiScale、DEFAULT_HOST_SETTINGS、rt、superProfilePointerCleared、unlockAudio、playCue 及超时常量。

## Invariants
applyUiScale 设置 --ui-font-scale 与 --ui-density；默认设置作为宿主首次推送前镜像；playCue 复用 AudioContext。