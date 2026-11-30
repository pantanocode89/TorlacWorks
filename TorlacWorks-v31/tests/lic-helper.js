// Pravi aktivacione kodove za testove. Tajni ključ NIJE u projektu: traži se u
// TW_LICENSE_KEY (putanja do .json ili licenca-generator.html), ../licenca-generator.html ili ../keys/priv.json.
// Upotreba iz komandne linije: node tests/lic-helper.js ABCD-EFGH "Firma" [2027-12-31]
const fs = require('fs'), path = require('path');
const { webcrypto } = require('crypto');
function findKey() {
  const cands = [process.env.TW_LICENSE_KEY, path.join(__dirname, '..', '..', 'licenca-generator.html'), path.join(__dirname, '..', '..', 'keys', 'priv.json')].filter(Boolean);
  for (const f of cands) {
    if (!fs.existsSync(f)) continue;
    const t = fs.readFileSync(f, 'utf8');
    const m = t.match(/PRIVATE_KEY = (\{[^;]+\});/);
    return JSON.parse(m ? m[1] : t);
  }
  return null;
}
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function sign(payload, jwk) {
  const key = await webcrypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const raw = new TextEncoder().encode(JSON.stringify(payload));
  return b64u(raw) + '.' + b64u(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, raw));
}
async function makeCode(device, firm, exp, jwk) {
  const k = jwk || findKey(); if (!k) throw new Error('Nema tajnog ključa za testove (vidi tests/lic-helper.js).');
  return sign({ v: 1, d: device, f: firm || '', e: exp || '', i: '2026-11-30' }, k);
}
module.exports = { findKey, makeCode, sign };
if (require.main === module) makeCode(process.argv[2], process.argv[3], process.argv[4]).then(c => console.log(c)).catch(e => { console.error(e.message); process.exit(1); });
