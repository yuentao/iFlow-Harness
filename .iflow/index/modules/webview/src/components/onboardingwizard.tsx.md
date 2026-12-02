## Responsibility

First-run wizard for connecting a model service and choosing a model.

## Coupled files

Imports shared messages and provider presets, `../store`, `../i18n`, `./ui`, and `./SettingsModal`.

## Contract

Exports `OnboardingWizard`; takes `auth`, `onClose`, and `onOpenSettings`; steps are connect, model, done.

## Invariants

Three steps; search appears only for long catalogs; credentials saved via `saveCredentials`; finish can open settings tab.