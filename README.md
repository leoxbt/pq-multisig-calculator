# PQ Multisig Cost Calculator

How much block space and fee does a Bitcoin spend take today, single-signature
or multisig, and what would the same spend take with the hash-based signatures
now being drafted?

**Live page:** https://leoxbt.github.io/pq-multisig-calculator/

It compares, for any m-of-n policy:

| Setup | Status |
|---|---|
| P2WSH multisig (ECDSA, OP_CHECKMULTISIG) | Works today |
| Taproot script path (Schnorr, OP_CHECKSIGADD) | Works today |
| P2MR with Schnorr keys | Draft (BIP-360) |
| P2MR with compact SHRINCS signatures | Draft |
| P2MR with some signers on the SHRINCS fallback path | Draft |
| P2MR hybrid, Schnorr and SHRINCS from each signer | Draft, script layout estimated |

For a 2-of-3 with one input and two outputs it gives 201 vB for P2WSH, 453 vB
for compact SHRINCS, and 1,761 vB when one signer has to use the fallback
signature (for example after restoring from a seed).

The single-signature mode compares P2WPKH and the Taproot key path with the
same P2MR setups. For one input and two outputs it gives 141 vB for P2WPKH,
164 vB for P2MR with a Schnorr key, 289 vB for compact SHRINCS and 1,597 vB
for the fallback signature. Add `#single` to the address to open that view.

## Status: estimates from drafts

The P2MR and SHRINCS numbers come from draft documents as read on
4 December 2026:

- [BIP-360](https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki), version 0.12.1
- [SHRINCS draft](https://github.com/SHRINCS/shrincs-bip/blob/main/SHRINCS.md)
- [Tapscript leaf version 0xC2 draft](https://github.com/SHRINCS/shrincs-bip/blob/main/leaf-version-0xC2.mediawiki)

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
- SHRINCS: 48-byte public key, 548-byte compact signature (growing to 4,619
  as a key signs more), 5,777-byte fallback signature.
- Flags: a witness element over 6,000 bytes (the draft limit) and a
  transaction over 400,000 weight units (today's relay limit).

## Known limits

- The hybrid script layout is an estimate. No draft defines it.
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
