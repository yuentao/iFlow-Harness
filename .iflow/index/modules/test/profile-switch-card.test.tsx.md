## Responsibility
Renders ProfileSwitchCard in jsdom and checks profile-switch responses.
## Coupled files
## Contract
Cancel clears the pending lock; re-auth and new-session choices keep it.
## Invariants
`clearPending` runs only on cancel; `respondProfileSwitch` sends null/true/false.