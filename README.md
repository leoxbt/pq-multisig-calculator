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
| P2MR with Schnorr keys | Earlier draft (BIP-360) |
| New output with P-521 keys | 7 December 2026 design sketch |
| New output with compact SHRINCS signatures | 7 December 2026 design sketch |
| New output with signers on the SHRINCS fallback path | 7 December 2026 design sketch |
| New output, hybrid SHRINCS + P-521 | 7 December 2026 design sketch, script layout estimated |

For a 2-of-3 with one input and two outputs:

| Setup | Size |
|---|---|
| P2WSH today | 201 vB |
| P-521 keys | 267 vB |
| Compact SHRINCS | 453 vB |
| Hybrid SHRINCS + P-521 | 575 vB |
| One signer on the SHRINCS fallback | 1,761 vB |

For a single-signature spend the same rows give 141 vB (P2WPKH), 198 vB,
289 vB, 340 vB and 1,597 vB. Add `#single` to the address to open that view.

## Status: estimates from drafts

The "new output" rows follow the Bitcoin developers' design sketch of
7 December 2026. SHRINCS sizes come from the SHRINCS draft. The sketch does
not say how P-521 keys and signatures are encoded, so this tool assumes a
67-byte compressed key and a 132-byte signature; both are editable.

- [Design for a Bitcoin cryptography upgrade](https://delvingbitcoin.org/t/design-for-a-bitcoin-cryptography-upgrade/3338), Delving Bitcoin, 7 December 2026
- [SHRINCS draft](https://github.com/SHRINCS/shrincs-bip/blob/main/SHRINCS.md)
- [Tapscript leaf version 0xC2 draft](https://github.com/SHRINCS/shrincs-bip/blob/main/leaf-version-0xC2.mediawiki)
- [BIP-360](https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki), version 0.12.1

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
- Single-signature P2MR: one script, a key followed by OP_CHECKSIG.
- Script-tree multisig: one key per signer with OP_CHECKSIGADD, as in BIP-342.
  A signer who does not sign adds one empty byte.
- Leaf version 0xC2 draft: each public key carries a 1-byte algorithm flag.
- Control block: 33 + 32 per tree level for Taproot, 1 + 32 per level for P2MR.
- P-521 (assumed): 67-byte public key, 132-byte signature. A P-521 script
  always sits beside a SHRINCS backup script, so its spend reveals at least
  one tree level.
- SHRINCS: 48-byte public key, 548-byte compact signature (growing to 4,619
  as a key signs more), 5,777-byte fallback signature.
- Flags: a witness element over 6,000 bytes (the draft limit) and a
  transaction over 400,000 weight units (today's relay limit).

## Known limits

- The hybrid script layout is an estimate. The design says both signatures
  must verify but defines no script.
- P-521 key and signature sizes are assumptions until the BIP drafts appear.
- The signature encoding in the 0xC2 draft may add bytes; that draft still
  has open TODOs.
- All signers use the same key type. Mixed policies are not modelled yet.
- Compact signature growth is one editable number, not a curve.

## Corrections

Corrections are the most useful contribution. See
[CONTRIBUTING.md](CONTRIBUTING.md) or
[open an issue](https://github.com/leoxbt/pq-multisig-calculator/issues/new).

## Licence

MIT. See [LICENSE](LICENSE).
