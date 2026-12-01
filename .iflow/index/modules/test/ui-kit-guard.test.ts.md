## Responsibility
Node/jsdom guard tests scan webview source for native controls, theme classes, modal and textarea invariants.

## Coupled files
webview/src/components/ui.tsx, webview/src/components/Composer.tsx, webview/src/styles.css

## Contract
Builds violations from code-only lines; allows native controls only in ui.tsx and Composer.tsx; checks SettingsModal nav.

## Invariants
Kit owns controls; stage textarea count is bounded; theme color names resolve; modal and confirm constraints hold.