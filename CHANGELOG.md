# Changelog

## 0.5 — 2026-12-11

- Two new rows, following the 8 December revision of the developers' design
  sketch, which allows today's curve (secp256k1) inside hybrids:
  P-521 + secp256k1, and SHRINCS + P-521 + secp256k1.
- For a 2-of-3 with one input and two outputs these come to 328 vB and
  634 vB; for a single signature, 223 vB and 365 vB.
- Adding secp256k1 to a spend costs 100 witness bytes (25 vB) per
  single-signature input.
- The design still has no secp256k1-only path, so none is modelled.
- All earlier rows are unchanged.

## 0.4 — 2026-12-08

- Rebuilt the draft rows around the developers' design sketch of 7 December
  2026 ("Design for a Bitcoin cryptography upgrade", Delving Bitcoin): P-521
  keys for daily use, SHRINCS as the backup, and a hybrid of both.
- The hybrid row is now SHRINCS + P-521. The earlier Schnorr + SHRINCS hybrid
  is removed, because the design has no path for today's curve.
- P2MR with Schnorr keys stays as an "earlier draft" row for comparison.
- P-521 sizes are assumptions (67-byte key, 132-byte signature) and are
  editable; the sketch does not give an encoding.
- SHRINCS results are unchanged.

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
