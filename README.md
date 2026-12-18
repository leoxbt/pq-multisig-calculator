# PQ Multisig Cost Calculator

How much block space and fee does a Bitcoin spend take today, single-signature
or multisig, and what would the same spend take with the hash-based signatures
now being drafted?

**Live page:** https://leoxbt.github.io/pq-multisig-calculator/

It compares, for any m-of-n policy and for single-signature spends:

| Setup | Status |
|---|---|
| P2WSH multisig, P2WPKH | Works today |
| Taproot script path, Taproot key path | Works today |
| P2MR with secp256k1 keys | Proposed by Hashcover; not allowed in Waystone |
| Waystone, P-521 | Waystone proposal, 17 December 2026 |
| Waystone, P-521 + secp256k1 | Waystone proposal |
| Waystone, SHRINCS compact | Waystone proposal |
| Waystone, SHRINCS with signers on the fallback path | Waystone proposal |
| Waystone, SHRINCS + secp256k1 | Waystone proposal |
| Waystone, SHRINCS + P-521 | Waystone proposal |
| Waystone, SHRINCS + P-521 + secp256k1 | Waystone proposal |

For one input and two outputs:

| Setup | Single signature | 2-of-3 |
|---|---|---|
| Today (P2WPKH / P2WSH) | 141 vB | 201 vB |
| P2MR with secp256k1 | 164 vB | 198 vB |
| Waystone, P-521 | 197 vB | 265 vB |
| Waystone, P-521 + secp256k1 | 221 vB | 323 vB |
| Waystone, SHRINCS compact | 289 vB | 453 vB |
| Waystone, SHRINCS + secp256k1 | 314 vB | 511 vB |
| Waystone, SHRINCS + P-521 | 339 vB | 570 vB |
| Waystone, SHRINCS + P-521 + secp256k1 | 363 vB | 626 vB |
| SHRINCS, one signer on the fallback path | 1,597 vB | 1,761 vB |

The two P-521 rows assume the address also holds a SHRINCS backup leaf.
Without one they are 189 and 257 vB, and 213 and 315 vB with secp256k1.
Add `#single` to the address to open the single-signature view.

## Status: estimates from drafts

The "Waystone" rows follow the Bitcoin developers' revised proposal of
17 December 2026. Key and signature sizes are the ones given in that post:
66 and 131 bytes for P-521, 48 bytes and 548 to 4,615 bytes (compact) or
5,777 bytes (fallback) for SHRINCS. The post says combined keys and
signatures are joined together but gives no exact layout, prefix values or
multisig rules; those parts are this tool's reading and may change.

- [Waystone: Bitcoin cryptography upgrade proposal](https://delvingbitcoin.org/t/waystone-bitcoin-cryptography-upgrade-proposal/3789), Delving Bitcoin, 17 December 2026
- [Design for a Bitcoin cryptography upgrade](https://delvingbitcoin.org/t/design-for-a-bitcoin-cryptography-upgrade/3338), the earlier design it replaces
- [Hashcover](https://hashcover.org/), which proposes P2MR and SHRINCS with today's curve kept
- [SHRINCS draft](https://github.com/SHRINCS/shrincs-bip/blob/main/SHRINCS.md), submitted as [bitcoin/bips #2407](https://github.com/bitcoin/bips/pull/2407)
- [Tapscript leaf version 0xC2 draft](https://github.com/SHRINCS/shrincs-bip/blob/main/leaf-version-0xC2.mediawiki)
- [BIP-360](https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki)

None of this is active on Bitcoin and the numbers will change. This is a
planning aid, not financial advice, and it makes no claim that anything is
"quantum-safe".

## What the page does not do

It runs entirely in your browser. It makes no network requests, asks for no
addresses or keys, and stores nothing. It is one HTML file with no
dependencies.

## Check the numbers

Select a row on the page to see its calculation line by line. To run the
checks yourself:

```sh
node test.js     # every line should say PASS
node build.js    # rebuilds index.html from template.html and model.js
```

| File | Purpose |
|---|---|
| `index.html` | The built page. Open it in a browser; no server needed. |
| `model.js` | The size model. Pure functions, no dependencies. |
| `test.js` | Checks the model against hand calculations. |
| `template.html` | Markup, styles and UI code. |
| `build.js` | Inlines `model.js` into `template.html`. |

## Model

- vB = (4 x non-witness bytes + witness bytes) / 4, rounded up.
- Non-witness bytes: 10 overhead, 41 per input, 43 per output.
- P2WPKH: 72-byte ECDSA signature, 33-byte key, 31-byte outputs.
- Taproot key path: one 64-byte Schnorr signature.
- P2WSH: 72-byte ECDSA signatures, 33-byte keys.
- Single-signature script-tree rows: one script, a key followed by
  OP_CHECKSIG.
- Script-tree multisig: one key per signer with OP_CHECKSIGADD, as in BIP-342.
  A signer who does not sign adds one empty byte.
- Every script-tree public key carries a 1-byte prefix naming its type.
- Control block: 33 + 32 per tree level for Taproot, 1 + 32 per level for P2MR.
- P-521: 66-byte public key, 131-byte signature (Waystone post).
- SHRINCS: 48-byte public key, 548-byte compact signature (growing to 4,615
  as a key signs more), 5,777-byte fallback signature.
- secp256k1 inside a combined key: 32-byte key, 64-byte signature. It adds 96
  or 97 witness bytes (about 24 vB) to a single-signature input.
- Combined key types: one key element and one signature element, each the
  parts joined together. Every part must verify.
- Backup leaf: with the box ticked, the two P-521 rows sit one tree level
  deep, beside a SHRINCS backup leaf. Rows that already contain SHRINCS
  assume an address with that single leaf.
- Flags: a witness element over 6,000 bytes (the 0xC2 draft limit) and a
  transaction over 400,000 weight units (today's relay limit).

## Known limits

- The layout of combined keys and signatures is this tool's reading of the
  word "concatenation" in the Waystone post. Prefix values, any extra
  signature bytes and multisig rules are not yet specified.
- Combined rows use compact SHRINCS signatures. A signer on the fallback
  path is modelled only in the SHRINCS-only row.
- Waystone says stack limits will change for some opcodes without giving
  numbers.
- All signers use the same key type. Mixed policies are not modelled yet.
- Compact signature growth is one editable number, not a curve.

## Corrections

Corrections are the most useful contribution. See
[CONTRIBUTING.md](CONTRIBUTING.md) or
[open an issue](https://github.com/leoxbt/pq-multisig-calculator/issues/new).

## Licence

MIT. See [LICENSE](LICENSE).
