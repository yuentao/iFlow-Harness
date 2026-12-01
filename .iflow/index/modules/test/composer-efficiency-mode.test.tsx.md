## Responsibility
Covers the composer prompt-tier segmented control: default steady selection, turbo dispatch and the tier tooltip.

## Coupled files
- webview/src/components/Composer.tsx (Composer under test)
- shared/messages.ts (initialSessionState, SessionState)
- test/helpers/store-mock.ts (store mock factory)

## Contract
Asserts the radiogroup stays visible with no models and turbo writes efficiencyMode via updateHostSetting.

## Invariants
Steady triggers no extra prompt injection; injection is host-side. ResizeObserver and scrollIntoView are polyfilled.
