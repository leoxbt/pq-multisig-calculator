# Changelog

## 0.7 — 2026-12-18

- New page design. The numbers and the model are unchanged from 0.6.
- One chart measured in multiples of today's size: the grey part of each bar
  is the same payment today, the coloured part is the extra.
- Options are grouped: works today, Hashcover, Waystone with elliptic curves
  only, Waystone with SHRINCS. Colour names the kind of signature.
- Four headline figures at the top, and the lost-counter case shown apart on
  its own scale so it no longer flattens the other bars.
- Settings moved into one bar, with the less common ones under "More
  settings". Details, the line-by-line calculation and the full table are
  shown for the selected option.

## 0.6 — 2026-12-18

- Rebuilt the draft rows around Waystone, the developers' revised proposal
  of 17 December 2026.
- P-521 now uses the sizes given in the post: a 66-byte key and a 131-byte
  signature (was an assumed 67 and 132).
- Combined key types are counted as one key and one signature, each the
  parts joined together, as the post describes. Earlier versions estimated a
  separate key and opcode per scheme.
- New row: SHRINCS + secp256k1, which Waystone allows.
- New option: whether a P-521 address also holds a SHRINCS backup leaf.
  Waystone makes the backup optional; the box is ticked by default.
- The secp256k1-only script-tree row is kept and labelled Hashcover, which
  proposes it. Waystone does not allow it.
- 2-of-3, one input, two outputs: P-521 265 vB (was 267), P-521 + secp256k1
  323 (was 328), SHRINCS + secp256k1 511 (new), SHRINCS + P-521 570 (was
  575), all three 626 (was 634). SHRINCS-only rows are unchanged at 453 and
  1,761 vB.
- Single signature: 197, 221, 314, 339 and 363 vB; SHRINCS-only rows are
  unchanged at 289 and 1,597 vB.
- The largest compact SHRINCS signature is now 4,615 bytes (was 4,619).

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
