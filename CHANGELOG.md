# Changelog

## 0.3 — 2026-12-05

- Single-signature mode: P2WPKH and Taproot key path today, against P2MR with
  a Schnorr key, SHRINCS compact, SHRINCS fallback and a hybrid.
- Open the single-signature view directly with `#single` at the end of the
  address.
- Multisig results are unchanged.

## 0.2 — 2026-12-05

First public release.

- Compares P2WSH, Taproot script path, P2MR with Schnorr keys, SHRINCS compact,
  SHRINCS with fallback signers, and a hybrid policy. Optional SLH-DSA and
  ML-DSA rows.
- Shows the full calculation for the selected row, line by line.
- Makes no network requests and stores nothing.
