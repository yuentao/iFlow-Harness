## Responsibility
Builds and runs OS notification commands for macOS and Windows.
## Coupled files
No coupled changed files confirmed in bounded outline.
## Contract
Exports notification URI, text sanitizer, platform notifier paths, argument builders, runQuiet.
## Invariants
Notification text is ANSI-stripped, whitespace-collapsed, and length-capped.