## Responsibility
Encodes text into a QR PNG data URL using a local QR encoder and `node:zlib` deflate.

## Coupled files
Imports `node:zlib`.

## Contract
Exports `encodeQrPng`; internal helpers build Reed-Solomon codewords, QR matrices and PNG chunks.

## Invariants
Uses error correction level L, version up to 20, pixel scale 4, quiet zone 4 and mask 0.