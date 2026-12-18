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

// Waystone (17 December): P-521 is a 66-byte key and 131-byte signature; every key has one prefix byte;
// a combined key type is one key element and one signature element, each the parts joined.
const multi = computeAll(p);
const gm = id => multi.find(r => r.id === id);
// single P-521 beside a backup leaf (depth 1): 1 + (1 + 131) + (1 + (1 + 67 + 1)) + (1 + 1 + 32) = 237
expect('P-521 single witness', gs('p521').witness, 237);
expect('P-521 single vB', gs('p521').vsize, 197);                     // (548 + 2 + 237) / 4 = 196.75
// 2-of-3 P-521, depth 1: (1 + 1) + 2*132 + (1 + (3*69 + 2)) + 34 = 510
expect('P-521 2-of-3 witness', gm('p521').witness, 510);
expect('P-521 2-of-3 vB', gm('p521').vsize, 265);                     // (548 + 2 + 510) / 4 = 265
// single P-521 + secp256k1, key 1 + 66 + 32 = 99, signature 131 + 64 = 195, depth 1: 1 + 196 + (1 + (2 + 99 + 1)) + 34 = 334
expect('P-521 + secp256k1 single witness', gs('p521k1').witness, 334);
expect('P-521 + secp256k1 single vB', gs('p521k1').vsize, 221);       // 884 / 4
// 2-of-3: 2 + 2*196 + (3 + (3*102 + 2)) + 34 = 739
expect('P-521 + secp256k1 2-of-3 witness', gm('p521k1').witness, 739);
expect('P-521 + secp256k1 2-of-3 vB', gm('p521k1').vsize, 323);       // 1289 / 4 = 322.25
// single SHRINCS + secp256k1, key 1 + 48 + 32 = 81, signature 548 + 64 = 612: 1 + 615 + (1 + (2 + 81 + 1)) + 2 = 703
expect('SHRINCS + secp256k1 single witness', gs('shrk1').witness, 703);
expect('SHRINCS + secp256k1 single vB', gs('shrk1').vsize, 314);      // 1253 / 4 = 313.25
// 2-of-3: 2 + 2*615 + (3 + (3*84 + 2)) + 2 = 1491
expect('SHRINCS + secp256k1 2-of-3 witness', gm('shrk1').witness, 1491);
expect('SHRINCS + secp256k1 2-of-3 vB', gm('shrk1').vsize, 511);      // 2041 / 4 = 510.25
// single SHRINCS + P-521, key 1 + 48 + 66 = 115, signature 548 + 131 = 679: 1 + 682 + (1 + (2 + 115 + 1)) + 2 = 804
expect('SHRINCS + P-521 single witness', gs('hybrid').witness, 804);
expect('SHRINCS + P-521 single vB', gs('hybrid').vsize, 339);         // 1354 / 4 = 338.5
// 2-of-3: 2 + 2*682 + (3 + (3*118 + 2)) + 2 = 1727
expect('SHRINCS + P-521 2-of-3 witness', gm('hybrid').witness, 1727);
expect('SHRINCS + P-521 2-of-3 vB', gm('hybrid').vsize, 570);         // 2277 / 4 = 569.25
// single triple, key 1 + 48 + 66 + 32 = 147, signature 743: 1 + 746 + (1 + (2 + 147 + 1)) + 2 = 900
expect('Triple single witness', gs('triple').witness, 900);
expect('Triple single vB', gs('triple').vsize, 363);                  // 1450 / 4 = 362.5
// 2-of-3: 2 + 2*746 + (3 + (3*150 + 2)) + 2 = 1951
expect('Triple 2-of-3 witness', gm('triple').witness, 1951);
expect('Triple 2-of-3 vB', gm('triple').vsize, 626);                  // 2501 / 4 = 625.25
// Joined into one key, secp256k1 adds 32 + 64 = 96 bytes, plus one push byte where the key passes 75 bytes
expect('secp256k1 adds 96 bytes to SHRINCS + P-521', gs('triple').witness - gs('hybrid').witness, 96);
expect('secp256k1 adds 97 bytes to P-521', gs('p521k1').witness - gs('p521').witness, 97);
// Without the backup leaf an elliptic-curve spend reveals no tree level: 32 bytes less
const noBackupS = computeAll({ ...ps, backup: false }), noBackupM = computeAll({ ...p, backup: false });
expect('P-521 single, no backup leaf', noBackupS.find(r => r.id === 'p521').vsize, 189);   // (550 + 205) / 4 = 188.75
expect('P-521 2-of-3, no backup leaf', noBackupM.find(r => r.id === 'p521').vsize, 257);   // (550 + 478) / 4
expect('Backup leaf costs 32 witness bytes', gs('p521').witness - noBackupS.find(r => r.id === 'p521').witness, 32);
expect('Backup box leaves SHRINCS rows alone', noBackupM.find(r => r.id === 'shr').vsize, 453);
// Rows that do not depend on the new encodings are unchanged
expect('SHRINCS compact 2-of-3 still 453', gm('shr').vsize, 453);
expect('SHRINCS 1 fallback still 1761', gm('shrfb').vsize, 1761);
expect('SHRINCS compact single still 289', gs('shr').vsize, 289);
expect('SHRINCS fallback single still 1597', gs('shrfb').vsize, 1597);
expect('P2MR secp256k1 single still 164', gs('p2mr').vsize, 164);
expect('P2MR secp256k1 2-of-3 still 198', gm('p2mr').vsize, 198);
// Compact signature at its largest, 4,615 bytes, single: (550 + 58 + 4615) / 4 = 1305.75
expect('SHRINCS compact at 4,615 bytes', computeAll({ ...ps, s: { ...DRAFT, shrCompact: 4615 } }).find(r => r.id === 'shr').vsize, 1306);
expect('Row order, multisig', multi.map(r => r.id).join(','), 'p2wsh,p2tr,p2mr,p521,p521k1,shr,shrfb,shrk1,hybrid,triple,slh,mldsa');
expect('Row order, single', single.map(r => r.id).join(','), 'p2wpkh,p2trkey,p2mr,p521,p521k1,shr,shrfb,shrk1,hybrid,triple,slh,mldsa');
