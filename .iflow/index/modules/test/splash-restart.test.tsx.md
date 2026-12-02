## Responsibility
Checks splash restart click dispatch and `connectEpoch` re-anchoring of the patience timer.

## Coupled files
`test/splash-restart.test.tsx`, `../webview/src/App`, `../webview/src/store`, `../shared/messages`.

## Contract
Mocks store and i18n; renders `App`; verifies 30s button visibility and `restartCli` send.

## Invariants
Epoch bump clears elapsed seconds and patience hint; hint relabels as restarting the kernel.