## Responsibility
Single webview ingress for Host-to-Webview messages with per-type subscriptions.
## Coupled files
Imports `../../shared/messages`.
## Contract
Exports HostMessageHandler, isKnownHostMessageType, subscribeHostMessage, installHostMessageSink.
## Invariants
Store sink runs before subscribers; listener is removed when idle; thrown handlers are logged.