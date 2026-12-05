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
