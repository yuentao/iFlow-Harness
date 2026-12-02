## Responsibility
Host-side QQ Bot support: managed status/QR messages, credentials, channel dispatch, bind runtime, QR rendering.

## Coupled files
No coupled file paths are given in the excerpt; imports reference QQ adapter and QR protocol types.

## Contract
Exports message builders, credential keys/IO, dispatch factory, bind runtime, QR helpers, and renderQrPng.

## Invariants
Redacts managed tokens; trims stored credentials; cleared QR messages include now.