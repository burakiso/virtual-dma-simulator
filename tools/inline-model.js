/*
 * Copies model.js into index.html so the page is one self-contained file
 * (it then works when opened from a phone, a download folder or an e-mail
 * attachment, where neighbouring files cannot be loaded).
 *
 * Run after every change to model.js:   node tools/inline-model.js
 * tests/verify.js fails if the two copies differ.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const model = fs.readFileSync(path.join(root, 'model.js'), 'utf8').trim();
const htmlPath = path.join(root, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

const re = /<script id="dma-model">[\s\S]*?<\/script>/;
if (!re.test(html)) throw new Error('index.html has no <script id="dma-model"> block');
fs.writeFileSync(htmlPath, html.replace(re, () => '<script id="dma-model">\n' + model + '\n</script>'));
console.log('model.js inlined into index.html');
