// Size model. Pure functions, no DOM. Weight = 4 x base bytes + witness bytes; vB = weight / 4.
const VERSION = '0.6';
const DRAFT = { ecdsa: 72, schnorr: 64, flag: 1, p521Sig: 131, p521Key: 66, shrKey: 48, shrCompact: 548, shrFallback: 5777,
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
  if (w.maxElement > ELEMENT_LIMIT) flags.push('A ' + w.maxElement.toLocaleString('en-US') + '-byte element is over the 6,000-byte limit of the 0xC2 draft');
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

// Waystone key types. A key is one prefix byte followed by its parts joined together;
// its signature is the parts' signatures joined. Every part must verify.
function join(s, parts) {
  return { key: s.flag + parts.reduce((t, x) => t + x.key, 0), sig: parts.reduce((t, x) => t + x.sig, 0) };
}
function waystoneKeys(s) {
  const P = { key: s.p521Key, sig: s.p521Sig }, K = { key: 32, sig: s.schnorr }, S = { key: s.shrKey, sig: s.shrCompact };
  return { k1: join(s, [K]), p521: join(s, [P]), p521k1: join(s, [P, K]), shr: join(s, [S]),
    shrFb: join(s, [{ key: s.shrKey, sig: s.shrFallback }]), shrk1: join(s, [S, K]), hybrid: join(s, [S, P]), triple: join(s, [S, P, K]) };
}
const NOTE = {
  p2mr: 'Today\'s curve alone in a script tree, as Hashcover proposes. Waystone does not allow it.',
  p521Backup: 'Everyday leaf, in an address that also holds a SHRINCS backup leaf.',
  p521Alone: 'Everyday leaf alone. The address has no hash-based backup.',
  p521k1: 'One key and one signature that join both curves. Both parts must verify.',
  shrk1: 'One key and one signature that join SHRINCS and today\'s curve.',
  hybrid: 'One key and one signature that join SHRINCS and P-521.',
  triple: 'One key and one signature that join all three schemes.'
};

function computeSingle(p) {
  const s = p.s, q = Object.assign({}, p, { m: 1, n: 1 }), k = waystoneKeys(s);
  const backup = p.backup !== false;
  const tree = (key, pp) => witnessTree(pp || q, [[key]], 1, 0, null, 0);
  // An elliptic-curve leaf that sits beside a SHRINCS backup leaf is one tree level deep.
  const qe = backup ? Object.assign({}, q, { depth: Math.max(q.depth, 1) }) : q;
  const rows = [
    finish(q, 'p2wpkh', 'P2WPKH (bc1q)', 'today', witnessP2wpkh(q), 'ECDSA, one key. The common single-signature address today.', 31),
    finish(q, 'p2trkey', 'Taproot key path (bc1p)', 'today', witnessP2trKey(q), 'Schnorr, one key. The address shows the key on-chain.'),
    finish(q, 'p2mr', 'P2MR, secp256k1 key', 'earlier', tree(k.k1), NOTE.p2mr),
    finish(q, 'p521', 'Waystone, P-521', 'design', tree(k.p521, qe), backup ? NOTE.p521Backup : NOTE.p521Alone),
    finish(q, 'p521k1', 'Waystone, P-521 + secp256k1', 'design', tree(k.p521k1, qe), NOTE.p521k1),
    finish(q, 'shr', 'Waystone, SHRINCS compact', 'design', tree(k.shr), 'Compact stateful signature.'),
    finish(q, 'shrfb', 'Waystone, SHRINCS fallback', 'design', tree(k.shrFb), 'The signer lost state, for example after a seed restore.'),
    finish(q, 'shrk1', 'Waystone, SHRINCS + secp256k1', 'design', tree(k.shrk1), NOTE.shrk1),
    finish(q, 'hybrid', 'Waystone, SHRINCS + P-521', 'design', tree(k.hybrid), NOTE.hybrid),
    finish(q, 'triple', 'Waystone, SHRINCS + P-521 + secp256k1', 'design', tree(k.triple), NOTE.triple),
  ];
  if (p.others) {
    rows.push(finish(q, 'slh', 'P2MR, SLH-DSA-128s', 'other', tree({ key: s.flag + s.slhKey, sig: s.slhSig }), 'NIST standard hash-based scheme, for comparison.'));
    rows.push(finish(q, 'mldsa', 'P2MR, ML-DSA-44', 'other', tree({ key: s.flag + s.mldsaKey, sig: s.mldsaSig }), 'NIST standard lattice scheme, for comparison.'));
  }
  const baseVsize = rows[0].vsize;
  rows.forEach(r => { r.multiple = r.vsize / baseVsize; });
  return rows;
}

function computeAll(p) {
  if (p.mode === 'single') return computeSingle(p);
  const s = p.s, f = Math.min(p.fallback, p.m), k = waystoneKeys(s);
  const backup = p.backup !== false;
  const rep = key => Array.from({ length: p.n }, () => [key]);
  const schnorrTr = { key: 32, sig: s.schnorr };
  const fb = i => i < f ? s.shrFallback : s.shrCompact;
  const pe = backup ? Object.assign({}, p, { depth: Math.max(p.depth, 1) }) : p;
  const rows = [
    finish(p, 'p2wsh', 'P2WSH multisig', 'today', witnessP2wsh(p), 'ECDSA with OP_CHECKMULTISIG. The common multisig today.'),
    finish(p, 'p2tr', 'Taproot script path', 'today', witnessTree(p, rep(schnorrTr), 33, 0), 'Schnorr with OP_CHECKSIGADD. The address shows a key on-chain.'),
    finish(p, 'p2mr', 'P2MR, secp256k1 keys', 'earlier', witnessTree(p, rep(k.k1), 1, 0), NOTE.p2mr),
    finish(p, 'p521', 'Waystone, P-521', 'design', witnessTree(pe, rep(k.p521), 1, 0), backup ? NOTE.p521Backup : NOTE.p521Alone),
    finish(p, 'p521k1', 'Waystone, P-521 + secp256k1', 'design', witnessTree(pe, rep(k.p521k1), 1, 0), NOTE.p521k1),
    finish(p, 'shr', 'Waystone, SHRINCS compact', 'design', witnessTree(p, rep(k.shr), 1, 0), 'Every signer uses the compact stateful path.'),
    finish(p, 'shrfb', 'Waystone, SHRINCS with ' + f + ' on fallback', 'design', witnessTree(p, rep(k.shr), 1, 0, fb), f + ' of the ' + p.m + ' signers lost state, for example after a seed restore.'),
    finish(p, 'shrk1', 'Waystone, SHRINCS + secp256k1', 'design', witnessTree(p, rep(k.shrk1), 1, 0), NOTE.shrk1),
    finish(p, 'hybrid', 'Waystone, SHRINCS + P-521', 'design', witnessTree(p, rep(k.hybrid), 1, 0), NOTE.hybrid),
    finish(p, 'triple', 'Waystone, SHRINCS + P-521 + secp256k1', 'design', witnessTree(p, rep(k.triple), 1, 0), NOTE.triple),
  ];
  if (p.others) {
    rows.push(finish(p, 'slh', 'P2MR, SLH-DSA-128s', 'other', witnessTree(p, rep({ key: s.flag + s.slhKey, sig: s.slhSig }), 1, 0), 'NIST standard hash-based scheme, for comparison.'));
    rows.push(finish(p, 'mldsa', 'P2MR, ML-DSA-44', 'other', witnessTree(p, rep({ key: s.flag + s.mldsaKey, sig: s.mldsaSig }), 1, 0), 'NIST standard lattice scheme, for comparison.'));
  }
  const baseVsize = rows[0].vsize;
  rows.forEach(r => { r.multiple = r.vsize / baseVsize; });
  return rows;
}
if (typeof module !== 'undefined') module.exports = { computeAll, DRAFT };
