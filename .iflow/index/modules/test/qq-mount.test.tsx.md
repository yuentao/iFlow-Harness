## Responsibility
Tests webview mount of the QQ bot settings tab.
## Coupled files
Imports webview store, SettingsModal, shared/messages; uses React and Vitest jsdom.
## Contract
Covers qqSettings snapshot, qqStatus, qqPendingUsers and qqSettingsPatch for ordinary changes.
## Invariants
Credentials are written only by QR login; no credential input fields; store messages not overwritten by snapshot.