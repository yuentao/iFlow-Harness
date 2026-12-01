## Responsibility
jsdom UI tests for SettingsModal tabs, toggles, auth rows, context-window overrides, memory maintenance, super-agent UI.
## Coupled files
Exercises webview/src/components/SettingsModal.tsx and related webview/src settings components.
## Contract
Covers tablist keyboard navigation, switches, auth inputs, context overrides, memory maintenance, super-agent status.
## Invariants
Uses jsdom, React act, ResizeObserver stub; resets root/container per test.