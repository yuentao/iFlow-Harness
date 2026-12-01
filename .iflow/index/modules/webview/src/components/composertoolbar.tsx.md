## Responsibility
Composer toolbar UI for model menu, thinking level, send/stop, attachments, efficiency mode, takeover and enhance controls.

## Coupled files
Uses shared message types, i18n, ComposerUsageChip, ui primitives, React and lucide-react icons.

## Contract
Exports ComposerToolbar and ComposerToolbarProps. Reads ModelInfoUi and ThinkLevel. Emits WebviewToHost through send.

## Invariants
Model search appears only past MODEL_SEARCH_MIN models. Non-auto think levels are blocked when thinkUnsupported is true.