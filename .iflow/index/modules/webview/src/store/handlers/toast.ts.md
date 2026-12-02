## Responsibility
Host toast domain: handles `toast` and `dismissToast` messages for host and local notices.
## Coupled files
Uses `webview/src/store/runtime.ts`; imports `webview/src/store/handlers/context.ts`.
## Contract
Exports `handleToastMessage: HostMessageHandler`; appends toast records and dismisses host pills by `toastId`.
## Invariants
Local/host ids are separate. Persistent/sticky pills skip auto-dismiss. Lifetime 2-15s; countdown uses deadline.