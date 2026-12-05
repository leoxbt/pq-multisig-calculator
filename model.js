// Size model. Pure functions, no DOM. Weight = 4 x base bytes + witness bytes; vB = weight / 4.
const VERSION = '0.2';
const DRAFT = { ecdsa: 72, schnorr: 64, flag: 1, shrKey: 48, shrCompact: 548, shrFallback: 5777,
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
function witnessTree(p, signers, controlPrefix, glue, sigFor) {
  let script = 2, signatures = 0, empties = 0, items = 2, maxElement = 0;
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
    'Script: ' + varint(script) + ' + (' + p.n + ' x [' + per + '] + 2) = ' + item(script),
    'Control block: ' + varint(ctl) + ' + (' + controlPrefix + ' + 32 x ' + p.depth + ') = ' + control,
    'Item count and empty signatures: ' + varint(items) + ' + ' + empties + ' = ' + (varint(items) + empties)
  ];
  return { signatures, script: item(script), control, other: varint(items) + empties, maxElement: Math.max(maxElement, script), lines };
}

function finish(p, id, label, group, w, note) {
  const witness = w.signatures + w.script + w.control + w.other;
  const base = TX_OVERHEAD + IN_BASE * p.inputs + OUT_BASE * p.outputs;
  const weight = 4 * base + SEGWIT_FLAG + p.inputs * witness;
  const vsize = Math.ceil(weight / 4);
  const fee = vsize * p.rate;
  const flags = [];
  if (w.maxElement > ELEMENT_LIMIT) flags.push('A ' + w.maxElement.toLocaleString('en-US') + '-byte element is over the draft limit of 6,000 bytes');
  if (weight > STD_WEIGHT) flags.push('Over the 100,000 vB size that nodes relay today');
  const lines = w.lines.concat([
    'Witness per input: ' + [w.signatures, w.script, w.control, w.other].filter(x => x > 0).join(' + ') + ' = ' + witness,
    'Non-witness bytes: 10 + 41 x ' + p.inputs + ' + 43 x ' + p.outputs + ' = ' + base,
    'Weight: 4 x ' + base + ' + 2 + ' + p.inputs + ' x ' + witness + ' = ' + weight,
    'Size: ' + weight + ' / 4 = ' + vsize + ' vB, rounded up',
    'Fee: ' + vsize + ' x ' + p.rate + ' sat/vB = ' + Math.round(fee) + ' sats'
  ]);
  return { id, label, group, note, parts: w, witness, base, weight, vsize, fee, usd: fee * p.price / 1e8,
    perBlock: Math.floor(BLOCK_WEIGHT / weight), flags, lines };
}

function computeAll(p) {
  const s = p.s, f = Math.min(p.fallback, p.m);
  const rep = k => Array.from({ length: p.n }, () => k);
  const schnorrTr = [{ key: 32, sig: s.schnorr }];
  const schnorrMr = [{ key: s.flag + 32, sig: s.schnorr }];
  const shr = [{ key: s.flag + s.shrKey, sig: s.shrCompact }];
  const hybrid = [schnorrMr[0], shr[0]];
  const fb = (i, j, k) => (k.key === s.flag + s.shrKey && i < f) ? s.shrFallback : k.sig;
  const rows = [
    finish(p, 'p2wsh', 'P2WSH multisig', 'today', witnessP2wsh(p), 'ECDSA with OP_CHECKMULTISIG. The common multisig today.'),
    finish(p, 'p2tr', 'Taproot script path', 'today', witnessTree(p, rep(schnorrTr), 33, 0), 'Schnorr with OP_CHECKSIGADD. The address shows a key on-chain.'),
    finish(p, 'p2mr', 'P2MR, Schnorr keys', 'draft', witnessTree(p, rep(schnorrMr), 1, 0), 'BIP-360 output only. Hides keys at rest, signatures unchanged.'),
    finish(p, 'shr', 'P2MR, SHRINCS compact', 'draft', witnessTree(p, rep(shr), 1, 0), 'Every signer uses the compact stateful path.'),
    finish(p, 'shrfb', 'P2MR, SHRINCS with ' + f + ' on fallback', 'draft', witnessTree(p, rep(shr), 1, 0, fb), f + ' of the ' + p.m + ' signers lost state, for example after a seed restore.'),
    finish(p, 'hybrid', 'P2MR, hybrid Schnorr + SHRINCS', 'draft', witnessTree(p, rep(hybrid), 1, 2), 'Each signer gives both signatures. Script layout is our estimate.'),
  ];
  if (p.others) {
    rows.push(finish(p, 'slh', 'P2MR, SLH-DSA-128s', 'other', witnessTree(p, rep([{ key: s.flag + s.slhKey, sig: s.slhSig }]), 1, 0), 'NIST standard hash-based scheme, for comparison.'));
    rows.push(finish(p, 'mldsa', 'P2MR, ML-DSA-44', 'other', witnessTree(p, rep([{ key: s.flag + s.mldsaKey, sig: s.mldsaSig }]), 1, 0), 'NIST standard lattice scheme, for comparison.'));
  }
  const baseVsize = rows[0].vsize;
  rows.forEach(r => { r.multiple = r.vsize / baseVsize; });
  return rows;
}
if (typeof module !== 'undefined') module.exports = { computeAll, DRAFT };
