## Responsibility
Guards UI kit controls, theme tokens, CSS variables, modal/menu layout, and accessible form behavior.
## Coupled files
Reads `webview/src/styles.css` and kit/component sources such as `ui.tsx`, `Composer.tsx`, and `SettingsModal.tsx`.
## Contract
Asserts native input/textarea/select limits, Tailwind color tokens, modal/menu layout, and password reveal behavior.
## Invariants
Kit-owned controls stay centralized; CSS custom properties stay consistent; code-only scanning ignores comments.