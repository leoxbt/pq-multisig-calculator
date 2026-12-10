const { computeAll, DRAFT } = require('./model.js');
const p = { m: 2, n: 3, inputs: 1, outputs: 2, rate: 10, price: 50000, fallback: 1, depth: 0, others: true, s: { ...DRAFT } };
const rows = computeAll(p);
for (const r of rows) console.log(r.id.padEnd(7), 'witness', String(r.witness).padStart(6), 'vB', String(r.vsize).padStart(6), 'x', r.multiple.toFixed(2), 'perBlock', r.perBlock, r.flags.join(' | '));
const get = id => rows.find(r => r.id === id);
const expect = (name, got, want) => { console.log((got === want ? 'PASS ' : 'FAIL ') + name + ': ' + got + (got === want ? '' : ' (want ' + want + ')')); if (got !== want) process.exitCode = 1; };
expect('P2WSH 2-of-3 witness', get('p2wsh').witness, 254);      // 1 + 1 + 2*73 + 106
expect('P2WSH 2-of-3 tx vB (known ~201)', get('p2wsh').vsize, 201);
expect('P2TR script path witness', get('p2tr').witness, 271);    // 1 + 130 + 1 + 105 + 34
expect('SHRINCS compact witness', get('shr').witness, 1262);     // hand calc
expect('SHRINCS compact tx vB', get('shr').vsize, 453);
expect('SHRINCS 1 fallback witness', get('shrfb').witness, 6491);
expect('SHRINCS 1 fallback tx vB', get('shrfb').vsize, 1761);
// single-sig sanity: 1-of-1 P2WSH-like not meaningful; check 2 inputs scale
const p2 = { ...p, inputs: 2 }; const r2 = computeAll(p2).find(r => r.id === 'p2wsh');
expect('P2WSH 2 inputs vB', r2.vsize, Math.ceil((4 * (10 + 82 + 86) + 2 + 2 * 254) / 4));

// Single-signature mode
const ps = { ...p, mode: 'single' };
const single = computeAll(ps);
const gs = id => single.find(r => r.id === id);
for (const r of single) console.log(r.id.padEnd(7), 'witness', String(r.witness).padStart(6), 'vB', String(r.vsize).padStart(6), 'x', r.multiple.toFixed(2));
expect('P2WPKH witness', gs('p2wpkh').witness, 108);             // 1 + 73 + 34
expect('P2WPKH 1-in 2-out vB (known 141)', gs('p2wpkh').vsize, 141);
expect('Taproot key path witness', gs('p2trkey').witness, 66);   // 1 + 65
expect('Taproot key path 1-in 2-out vB (known 154)', gs('p2trkey').vsize, 154);
expect('P2MR Schnorr single witness', gs('p2mr').witness, 104);  // 1 + 65 + (1 + 35) + 2
expect('SHRINCS compact single witness', gs('shr').witness, 606); // 1 + 551 + (1 + 51) + 2
expect('SHRINCS compact single vB', gs('shr').vsize, 289);
expect('SHRINCS fallback single vB', gs('shrfb').vsize, 1597);   // (548 + 2 + 5835) / 4
// Multisig results must be unchanged by the single-signature work
expect('Multisig unchanged: SHRINCS compact', computeAll(p).find(r => r.id === 'shr').vsize, 453);

// 7 December design: P-521 rows and SHRINCS + P-521 hybrid
const multi = computeAll(p);
const gm = id => multi.find(r => r.id === id);
// 2-of-3 P-521, depth forced to 1: 1 + 2*(1+132) + 1 + (1 + (3*(1+68+1) + 2)) + (1 + 1 + 32) = 515
expect('P-521 2-of-3 witness', gm('p521').witness, 515);
expect('P-521 2-of-3 vB', gm('p521').vsize, 267);                 // (548 + 2 + 515) / 4 = 266.25
// hybrid 2-of-3: 1 + 2*(133 + 551) + 2 + (3 + (3*((1+68+1) + (1+49+1) + 2) + 2)) + 2 = 1747
expect('Hybrid SHRINCS + P-521 2-of-3 witness', gm('hybrid').witness, 1747);
expect('Hybrid SHRINCS + P-521 2-of-3 vB', gm('hybrid').vsize, 575);
// single P-521: 1 + 133 + (1 + 70) + 34 = 239
expect('P-521 single witness', gs('p521').witness, 239);
expect('P-521 single vB', gs('p521').vsize, 198);                  // (548 + 2 + 239) / 4 = 197.25
// single hybrid: 1 + 133 + 551 + (1 + 70 + 51) + 2 = 809
expect('Hybrid single witness', gs('hybrid').witness, 809);
expect('Hybrid single vB', gs('hybrid').vsize, 340);               // (548 + 2 + 809) / 4 = 339.75
// SHRINCS rows unchanged by the redesign
expect('SHRINCS compact 2-of-3 still 453', gm('shr').vsize, 453);
expect('SHRINCS 1 fallback still 1761', gm('shrfb').vsize, 1761);

// 8 December revision: secp256k1 allowed inside hybrids only
// single P-521 + secp256k1, depth forced to 1: 1 + (133 + 65) + (1 + 70 + 35) + (1 + 1 + 32) = 339
expect('P-521 + secp256k1 single witness', gs('p521k1').witness, 339);
expect('P-521 + secp256k1 single vB', gs('p521k1').vsize, 223);             // (548 + 2 + 339) / 4 = 222.25
// single triple: 1 + (133 + 65 + 551) + (1 + 70 + 35 + 51) + 2 = 909
expect('Triple hybrid single witness', gs('triple').witness, 909);
expect('Triple hybrid single vB', gs('triple').vsize, 365);                 // (548 + 2 + 909) / 4 = 364.75
// 2-of-3 P-521 + secp256k1, depth 1: 1 + 2 + 2*(133 + 65) + (3 + (3*(70 + 35 + 2) + 2)) + 34 = 759
expect('P-521 + secp256k1 2-of-3 witness', gm('p521k1').witness, 759);
expect('P-521 + secp256k1 2-of-3 vB', gm('p521k1').vsize, 328);             // (548 + 2 + 759) / 4 = 327.25
// 2-of-3 triple: 1 + 3 + 2*(133 + 65 + 551) + (3 + (3*(70 + 35 + 51 + 3) + 2)) + 2 = 1986
expect('Triple hybrid 2-of-3 witness', gm('triple').witness, 1986);
expect('Triple hybrid 2-of-3 vB', gm('triple').vsize, 634);                 // (548 + 2 + 1986) / 4 = 634
// The secp256k1 part costs the same whether it joins P-521 alone or the SHRINCS + P-521 hybrid
expect('secp256k1 adds 100 witness bytes, single', gs('triple').witness - gs('hybrid').witness, 100);
expect('secp256k1 adds 100 witness bytes, single ECC leaf', gs('p521k1').witness - gs('p521').witness, 100);
// Earlier rows unchanged by this release
expect('P-521 2-of-3 still 267', gm('p521').vsize, 267);
expect('Hybrid 2-of-3 still 575', gm('hybrid').vsize, 575);
expect('Row order, multisig', multi.map(r => r.id).join(','), 'p2wsh,p2tr,p2mr,p521,p521k1,shr,shrfb,hybrid,triple,slh,mldsa');
expect('Row order, single', single.map(r => r.id).join(','), 'p2wpkh,p2trkey,p2mr,p521,p521k1,shr,shrfb,hybrid,triple,slh,mldsa');
