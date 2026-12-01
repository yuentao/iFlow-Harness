## Responsibility
VS Code tasks for building and watching the extension/webview.
## Coupled files
package.json.
## Contract
Defines npm: build as shell task npm run build; npm: watch runs npm run webview:dev in background.
## Invariants
Build task uses problemMatcher $tsc and is not background; watch task has no problemMatcher.