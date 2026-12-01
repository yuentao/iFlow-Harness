## Responsibility
UI tests for SettingsModal tabs, auth rows, context-window overrides, and memory maintenance controls.

## Coupled files
webview/src/components/SettingsModal.tsx, shared/messages.ts

## Contract
Renders tabs with mocked host settings; asserts aria-selected, settings-panel, switches, radios, inputs, and overflow menu.

## Invariants
Active tab stays selected; auth rows open external links; overrides send setContextWindowOverrides; labels remain stable.