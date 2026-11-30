const test = require('node:test'), assert = require('node:assert');
const { webcrypto } = require('crypto');
const L = require('../licenca.js');
const H = require('./lic-helper.js');

async function tempPair() {
  const k = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { priv: await webcrypto.subtle.exportKey('jwk', k.privateKey), pub: await webcrypto.subtle.exportKey('jwk', k.publicKey) };
}

test('ID uređaja: 8 čitljivih znakova', () => {
  const id = L.newDeviceId();
  assert.match(id, /^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  assert.notStrictEqual(L.newDeviceId(), id);
  assert.strictEqual(L.normId('abcd efgh'), 'ABCD-EFGH');
});

test('potpis: ispravan kod prolazi, izmenjen ne', async () => {
  const { priv, pub } = await tempPair();
  const code = await H.sign({ v: 1, d: 'ABCD-EFGH', f: 'Veluks gradnja', e: '' }, priv);
  const d = await L.verify(code, webcrypto.subtle, pub);
  assert.strictEqual(d.device, 'ABCD-EFGH'); assert.strictEqual(d.firm, 'Veluks gradnja');
  // promeni datum isteka u podacima, potpis ostaje stari
  const [, sig] = code.split('.');
  const forged = L.b64u.enc(new TextEncoder().encode(JSON.stringify({ v: 1, d: 'ABCD-EFGH', f: 'Veluks gradnja', e: '2099-01-01' }))) + '.' + sig;
  assert.strictEqual(await L.verify(forged, webcrypto.subtle, pub), null);
  // tuđi ključ
  const other = await tempPair();
  assert.strictEqual(await L.verify(code, webcrypto.subtle, other.pub), null);
  assert.strictEqual(await L.verify('smeće', webcrypto.subtle, pub), null);
});

test('stanje: uređaj, istek, trajna', () => {
  const data = { device: 'ABCD-EFGH', firm: 'X', exp: '2026-12-31' };
  assert.strictEqual(L.evaluate(data, 'ABCD-EFGH', '2026-12-31').state, 'ok');
  assert.strictEqual(L.evaluate(data, 'ABCD-EFGH', '2026-12-31').daysLeft, 0);
  assert.strictEqual(L.evaluate(data, 'ABCD-EFGH', '2026-12-20').daysLeft, 11);
  assert.strictEqual(L.evaluate(data, 'ABCD-EFGH', '2027-01-01').state, 'expired');
  assert.strictEqual(L.evaluate(data, 'ZZZZ-ZZZZ', '2026-12-01').state, 'other');
  assert.strictEqual(L.evaluate({ device: 'ABCD-EFGH', exp: '' }, 'abcd-efgh', '2099-01-01').state, 'ok');
  assert.strictEqual(L.evaluate(null, 'ABCD-EFGH', '2026-12-01').state, 'invalid');
});

test('vraćanje sata unazad ne produžava licencu', () => {
  assert.strictEqual(L.effectiveToday('2026-01-01T10:00:00', '2027-02-01'), '2027-02-01');
  assert.strictEqual(L.effectiveToday('2027-03-01T10:00:00', '2027-02-01'), '2027-03-01');
});

test('kod se vadi iz cele poruke ili linka', () => {
  const c = 'eyJ2IjoxLCJkIjoiQUJDRC1FRkdIIn0' + '.' + 'A'.repeat(86);
  assert.strictEqual(L.extractCode('Dodirni link:\nhttps://x.netlify.app/#aktiviraj=' + c), c);
  assert.strictEqual(L.extractCode('  ' + c + '  '), c);
  assert.strictEqual(L.extractCode('nema koda'), '');
});

test('pravi ključ iz generatora odgovara javnom ključu u aplikaciji', { skip: !H.findKey() && 'nema generatora' }, async () => {
  const code = await H.makeCode('ABCD-EFGH', 'Veluks gradnja', '');
  const d = await L.verify(code, webcrypto.subtle);
  assert.ok(d); assert.strictEqual(d.device, 'ABCD-EFGH');
});
