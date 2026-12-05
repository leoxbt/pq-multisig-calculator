// Builds index.html by inlining model.js into template.html. Run: node build.js
const fs = require('fs');
const t = fs.readFileSync('template.html', 'utf8');
const m = fs.readFileSync('model.js', 'utf8');
if (!t.includes('/*MODEL*/')) throw new Error('template.html has no /*MODEL*/ placeholder');
fs.writeFileSync('index.html', t.replace('/*MODEL*/', () => m));
console.log('built index.html', fs.statSync('index.html').size, 'bytes');
