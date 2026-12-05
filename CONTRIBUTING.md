# Corrections and contributions

The goal of this tool is to be correct and checkable. Corrections are the most
useful contribution.

## Reporting a wrong number

Please say:

1. The inputs you used (policy, inputs, outputs, tree depth, sizes).
2. The row that is wrong and the number shown.
3. The number you expect, and the rule or document it comes from.

The page shows its calculation line by line, so point at the line if you can.

## Changing the model

- Rules and sizes live in `model.js`. It has no dependencies.
- Add or update a check in `test.js` for every rule you change, with the hand
  calculation in a comment.
- Run `node test.js`, then `node build.js`.
- Cite the document and version a size comes from (BIP number and version,
  draft commit, or FIPS number).

## Ground rules

- Draft values stay labelled as drafts.
- The page makes no network requests, takes no addresses or keys, and stores
  nothing. Changes must keep that true.
- No claims that anything is "quantum-safe". The page reports sizes and fees.
