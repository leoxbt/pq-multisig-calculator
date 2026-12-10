// Size model. Pure functions, no DOM. Weight = 4 x base bytes + witness bytes; vB = weight / 4.
const VERSION = '0.5';
const DRAFT = { ecdsa: 72, schnorr: 64, flag: 1, p521Sig: 132, p521Key: 67, shrKey: 48, shrCompact: 548, shrFallback: 5777,
  slhSig: 7856, slhKey: 32, mldsaSig: 2420, mldsaKey: 1312 };
const TX_OVERHEAD = 10, IN_BASE = 41, OUT_BASE = 43, SEGWIT_FLAG = 2;
const ELEMENT_LIMIT = 6000, STD_WEIGHT = 400000, BLOCK_WEIGHT = 4000000;

function varint(n) { return n < 253 ? 1 : n <= 65535 ? 3 : 5; }
function push(n) { return n <= 75 ? 1 : n <= 255 ? 2 : 3; }
function item(n) { return varint(n) + n; }

// One input's witness for classic P2WSH OP_CHECKMULTISIG.
function witnessP2wsh(p) {
  const scriptLen = 3 + 34 * p.n, sig = p.m * item(p.s.ecdsa);
  const lines = [
    'Signatures: ' + p.m + ' x (1 + ' + p.s.ecdsa + ') = ' + sig,
    'Script: ' + varint(scriptLen) + ' + (3 + 34 x ' + p.n + ') = ' + item(scriptLen),
    'Item count and the empty element OP_CHECKMULTISIG needs: 1 + 1 = 2'
  ];
  return { signatures: sig, script: item(scriptLen), control: 0, other: 2, maxElement: scriptLen, lines };
}

// One input's witness for a script-tree spend with OP_CHECKSIGADD.
// signers: n signers, each an array of keys {key, sig}. sigFor overrides the signature size per signing signer.
function witnessTree(p, signers, controlPrefix, glue, sigFor, tail) {
  if (tail === undefined) tail = 2;
  let script = tail, signatures = 0, empties = 0, items = 2, maxElement = 0;
  const sigTerms = {};
  signers.forEach((keys, i) => {
    keys.forEach((k, j) => {
      script += push(k.key) + k.key + 1;
      items += 1;
      if (i < p.m) {
        const s = sigFor ? sigFor(i, j, k) : k.sig;
        signatures += item(s); maxElement = Math.max(maxElement, s);
        sigTerms[s] = (sigTerms[s] || 0) + 1;
      } else empties += 1;
      maxElement = Math.max(maxElement, k.key);
    });
    script += glue;
  });
  const per = signers[0].map(k => '(' + push(k.key) + ' + ' + k.key + ' + 1)').join(' + ') + (glue ? ' + ' + glue : '');
  const ctl = controlPrefix + 32 * p.depth;
  const control = item(ctl);
  const lines = [
    'Signatures: ' + Object.keys(sigTerms).map(Number).sort((a, b) => a - b).map(s => sigTerms[s] + ' x (' + varint(s) + ' + ' + s + ')').join(' + ') + ' = ' + signatures,
    'Script: ' + varint(script) + ' + (' + p.n + ' x [' + per + ']' + (tail ? ' + ' + tail : '') + ') = ' + item(script),
    'Control block: ' + varint(ctl) + ' + (' + controlPrefix + ' + 32 x ' + p.depth + ') = ' + control,
    'Item count and empty signatures: ' + varint(items) + ' + ' + empties + ' = ' + (varint(items) + empties)
  ];
  return { signatures, script: item(script), control, other: varint(items) + empties, maxElement: Math.max(maxElement, script), lines };
}

// One input's witness for single-signature P2WPKH.
function witnessP2wpkh(p) {
  const sig = item(p.s.ecdsa);
  return { signatures: sig, script: item(33), control: 0, other: 1, maxElement: p.s.ecdsa, lines: [
    'Signature: 1 + ' + p.s.ecdsa + ' = ' + sig,
    'Public key: 1 + 33 = 34',
    'Item count: 1'
  ] };
}

// One input's witness for a Taproot key-path spend.
function witnessP2trKey(p) {
  const sig = item(p.s.schnorr);
  return { signatures: sig, script: 0, control: 0, other: 1, maxElement: p.s.schnorr, lines: [
    'Signature: 1 + ' + p.s.schnorr + ' = ' + sig,
    'Item count: 1'
  ] };
}

function finish(p, id, label, group, w, note, outSize) {
  if (outSize === undefined) outSize = OUT_BASE;
  const witness = w.signatures + w.script + w.control + w.other;
  const base = TX_OVERHEAD + IN_BASE * p.inputs + outSize * p.outputs;
  const weight = 4 * base + SEGWIT_FLAG + p.inputs * witness;
  const vsize = Math.ceil(weight / 4);
  const fee = vsize * p.rate;
  const flags = [];
  if (w.maxElement > ELEMENT_LIMIT) flags.push('A ' + w.maxElement.toLocaleString('en-US') + '-byte element is over the draft limit of 6,000 bytes');
  if (weight > STD_WEIGHT) flags.push('Over the 100,000 vB size that nodes relay today');
  const lines = w.lines.concat([
    'Witness per input: ' + [w.signatures, w.script, w.control, w.other].filter(x => x > 0).join(' + ') + ' = ' + witness,
    'Non-witness bytes: 10 + 41 x ' + p.inputs + ' + ' + outSize + ' x ' + p.outputs + ' = ' + base,
    'Weight: 4 x ' + base + ' + 2 + ' + p.inputs + ' x ' + witness + ' = ' + weight,
    'Size: ' + weight + ' / 4 = ' + vsize + ' vB, rounded up',
    'Fee: ' + vsize + ' x ' + p.rate + ' sat/vB = ' + Math.round(fee) + ' sats'
  ]);
  return { id, label, group, note, parts: w, witness, base, weight, vsize, fee, usd: fee * p.price / 1e8,
    perBlock: Math.floor(BLOCK_WEIGHT / weight), flags, lines };
}

function computeSingle(p) {
  const s = p.s, q = Object.assign({}, p, { m: 1, n: 1 });
  const one = k => [k];
  const schnorrMr = [{ key: s.flag + 32, sig: s.schnorr }];
  const shr = [{ key: s.flag + s.shrKey, sig: s.shrCompact }];
  const shrFb = [{ key: s.flag + s.shrKey, sig: s.shrFallback }];
  const p521 = [{ key: s.flag + s.p521Key, sig: s.p521Sig }];
  const k1 = { key: s.flag + 32, sig: s.schnorr };
  const hybrid = [p521[0], shr[0]];
  const p521k1 = [p521[0], k1];
  const triple = [p521[0], k1, shr[0]];
  const tree = keys => witnessTree(q, one(keys), 1, 0, null, 0);
  // A P-521 script always sits beside a SHRINCS backup script, so its tree is at least one level deep.
  const q1 = Object.assign({}, q, { depth: Math.max(q.depth, 1) });
  const rows = [
    finish(q, 'p2wpkh', 'P2WPKH (bc1q)', 'today', witnessP2wpkh(q), 'ECDSA, one key. The common single-signature address today.', 31),
    finish(q, 'p2trkey', 'Taproot key path (bc1p)', 'today', witnessP2trKey(q), 'Schnorr, one key. The address shows the key on-chain.'),
    finish(q, 'p2mr', 'P2MR, Schnorr key', 'earlier', tree(schnorrMr), 'BIP-360 as drafted. The current design allows today\'s curve only together with P-521.'),
    finish(q, 'p521', 'New output, P-521 key', 'design', witnessTree(q1, one(p521), 1, 0, null, 0), 'Day-to-day path. The address must also hold a SHRINCS backup script.'),
    finish(q, 'p521k1', 'New output, P-521 + secp256k1', 'design', witnessTree(q1, one(p521k1), 1, 0, null, 0), 'Both elliptic-curve signatures must verify. Added to the design on 8 December. Script layout is our estimate.'),
    finish(q, 'shr', 'New output, SHRINCS compact', 'design', tree(shr), 'Compact stateful signature.'),
    finish(q, 'shrfb', 'New output, SHRINCS fallback', 'design', tree(shrFb), 'The signer lost state, for example after a seed restore.'),
    finish(q, 'hybrid', 'New output, hybrid SHRINCS + P-521', 'design', tree(hybrid), 'Both signatures must verify. Script layout is our estimate.'),
    finish(q, 'triple', 'New output, SHRINCS + P-521 + secp256k1', 'design', tree(triple), 'All three signatures must verify. Added to the design on 8 December. Script layout is our estimate.'),
  ];
  if (p.others) {
    rows.push(finish(q, 'slh', 'New output, SLH-DSA-128s', 'other', tree([{ key: s.flag + s.slhKey, sig: s.slhSig }]), 'NIST standard hash-based scheme, for comparison.'));
    rows.push(finish(q, 'mldsa', 'New output, ML-DSA-44', 'other', tree([{ key: s.flag + s.mldsaKey, sig: s.mldsaSig }]), 'NIST standard lattice scheme, for comparison.'));
  }
  const baseVsize = rows[0].vsize;
  rows.forEach(r => { r.multiple = r.vsize / baseVsize; });
  return rows;
}

function computeAll(p) {
  if (p.mode === 'single') return computeSingle(p);
  const s = p.s, f = Math.min(p.fallback, p.m);
  const rep = k => Array.from({ length: p.n }, () => k);
  const schnorrTr = [{ key: 32, sig: s.schnorr }];
  const schnorrMr = [{ key: s.flag + 32, sig: s.schnorr }];
  const shr = [{ key: s.flag + s.shrKey, sig: s.shrCompact }];
  const p521 = [{ key: s.flag + s.p521Key, sig: s.p521Sig }];
  const k1 = { key: s.flag + 32, sig: s.schnorr };
  const hybrid = [p521[0], shr[0]];
  const p521k1 = [p521[0], k1];
  const triple = [p521[0], k1, shr[0]];
  const fb = (i, j, k) => (k.key === s.flag + s.shrKey && i < f) ? s.shrFallback : k.sig;
  // A P-521 script always sits beside a SHRINCS backup script, so its tree is at least one level deep.
  const p1 = Object.assign({}, p, { depth: Math.max(p.depth, 1) });
  const rows = [
    finish(p, 'p2wsh', 'P2WSH multisig', 'today', witnessP2wsh(p), 'ECDSA with OP_CHECKMULTISIG. The common multisig today.'),
    finish(p, 'p2tr', 'Taproot script path', 'today', witnessTree(p, rep(schnorrTr), 33, 0), 'Schnorr with OP_CHECKSIGADD. The address shows a key on-chain.'),
    finish(p, 'p2mr', 'P2MR, Schnorr keys', 'earlier', witnessTree(p, rep(schnorrMr), 1, 0), 'BIP-360 as drafted. The current design allows today\'s curve only together with P-521.'),
    finish(p, 'p521', 'New output, P-521 keys', 'design', witnessTree(p1, rep(p521), 1, 0), 'Day-to-day path. The address must also hold a SHRINCS backup script.'),
    finish(p, 'p521k1', 'New output, P-521 + secp256k1', 'design', witnessTree(p1, rep(p521k1), 1, 2), 'Each signer gives both elliptic-curve signatures. Added to the design on 8 December. Script layout is our estimate.'),
    finish(p, 'shr', 'New output, SHRINCS compact', 'design', witnessTree(p, rep(shr), 1, 0), 'Every signer uses the compact stateful path.'),
    finish(p, 'shrfb', 'New output, SHRINCS with ' + f + ' on fallback', 'design', witnessTree(p, rep(shr), 1, 0, fb), f + ' of the ' + p.m + ' signers lost state, for example after a seed restore.'),
    finish(p, 'hybrid', 'New output, hybrid SHRINCS + P-521', 'design', witnessTree(p, rep(hybrid), 1, 2), 'Each signer gives both signatures. Script layout is our estimate.'),
    finish(p, 'triple', 'New output, SHRINCS + P-521 + secp256k1', 'design', witnessTree(p, rep(triple), 1, 3), 'Each signer gives all three signatures. Added to the design on 8 December. Script layout is our estimate.'),
  ];
  if (p.others) {
    rows.push(finish(p, 'slh', 'New output, SLH-DSA-128s', 'other', witnessTree(p, rep([{ key: s.flag + s.slhKey, sig: s.slhSig }]), 1, 0), 'NIST standard hash-based scheme, for comparison.'));
    rows.push(finish(p, 'mldsa', 'New output, ML-DSA-44', 'other', witnessTree(p, rep([{ key: s.flag + s.mldsaKey, sig: s.mldsaSig }]), 1, 0), 'NIST standard lattice scheme, for comparison.'));
  }
  const baseVsize = rows[0].vsize;
  rows.forEach(r => { r.multiple = r.vsize / baseVsize; });
  return rows;
}
if (typeof module !== 'undefined') module.exports = { computeAll, DRAFT };
