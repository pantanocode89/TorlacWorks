const test = require('node:test');
const assert = require('node:assert/strict');
const { normPhone, validateBackup } = require('../logic.js');

test('normPhone: isti broj u različitim zapisima', () => {
  const a = normPhone('064 123-4567'), b = normPhone('+381 64 123 4567'), c = normPhone('00381641234567');
  assert.equal(a, '0641234567'); assert.equal(b, a); assert.equal(c, a);
});
test('normPhone: prekratak ili prazan broj se ne poredi', () => {
  assert.equal(normPhone(''), ''); assert.equal(normPhone(null), ''); assert.equal(normPhone('12'), '');
});
const base = () => ({ jobs: [], clients: [], sites: [], expenses: [], settings: { currency: 'EUR' } });
test('backup: nacrti su opcioni i validni', () => {
  assert.ok(validateBackup(base()).ok);
  assert.ok(validateBackup({ ...base(), drafts: [{ id: 'd1', savedAt: 1, data: { cn: 'A' } }] }).ok);
});
test('backup: nacrt sa lošim id-jem se odbija', () => {
  assert.equal(validateBackup({ ...base(), drafts: [{ id: "x');alert(1);//", data: {} }] }).ok, false);
  assert.equal(validateBackup({ ...base(), drafts: 'x' }).ok, false);
});

const { materialEstimate, materialKind } = require('../logic.js');
test('materijal: moleraj, litri sa slojevima i rezervom', () => {
  const r = materialEstimate('moleraj', { area: 60, coats: 2, coverage: 10 });
  assert.equal(r[0].qty, 13.2); assert.equal(r[0].unit, 'l');
});
test('materijal: keramika zaokružuje pakovanja i komade naviše', () => {
  const r = materialEstimate('keramika', { area: 10, tw: 30, th: 60, pack: 1.44, waste: 10 });
  assert.equal(r[0].qty, 8); assert.equal(r[0].note, '62 kom'); assert.equal(r[1].qty, 2); assert.equal(r[2].qty, 5);
});
test('materijal: gips ploče, slojevi i strane', () => {
  const r = materialEstimate('gips', { area: 20, layers: 2, sides: 1, board: 3, waste: 10 });
  assert.equal(r[0].qty, 15);
});
test('materijal: bez površine nema procene, vrsta radova se prepoznaje', () => {
  assert.deepEqual(materialEstimate('moleraj', { area: 0 }), []);
  assert.equal(materialKind('Keramika'), 'keramika'); assert.equal(materialKind('Gipsarski radovi'), 'gips');
  assert.equal(materialKind('Krov'), 'krov'); // v24: krov ima procenu (crep, folija, letve)
});
