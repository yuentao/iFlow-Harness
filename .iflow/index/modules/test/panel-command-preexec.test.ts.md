## Responsibility
Tests slash-command pre-exec lookup and panel integration.

## Coupled files
src/panel/panel.js, shared/command-preexec.js, test/vscode-stub.js.

## Contract
Writes global and project command files. Calls findCommandPreexec and panel prompt paths.

## Invariants
Global and project roots resolve. Missing and unclosed commands are handled.