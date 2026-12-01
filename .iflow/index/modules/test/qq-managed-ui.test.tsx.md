## Responsibility
Tests webview wiring for QQ managed login QR and managed status in settings modal.
## Coupled files
Imports webview store, SettingsModal, shared/messages; uses React and Vitest jsdom.
## Contract
Asserts qqLoginQr and qqManagedStatus receipts survive snapshots; buttons post correct messages; QR image guarded.
## Invariants
Only isQrDataUrl-approved PNG data URLs reach img src; forbidden SVG data URL never renders.