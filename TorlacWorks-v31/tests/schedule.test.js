const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../logic.js');
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} !== ${b}`);

test('radni dani (v24): dani se broje kako su upisani, sreda + 4 = subota', () => {
  assert.equal(L.addWorkdays('2026-12-09', 4), '2026-12-12');
});
test('radni dani: 1 dan je isti dan; nedelja se ne preskače sama', () => {
  assert.equal(L.addWorkdays('2026-12-09', 1), '2026-12-09');
  assert.equal(L.addWorkdays('2026-12-12', 1), '2026-12-12');
  assert.equal(L.addWorkdays('2026-12-13', 2), '2026-12-14');
});
test('radni dani: neispravan unos daje null', () => {
  assert.equal(L.addWorkdays('', 3), null);
  assert.equal(L.addWorkdays('2026-02-31', 3), null);
  assert.equal(L.addWorkdays('2026-12-09', 0), null);
  assert.equal(L.addWorkdays('2026-12-09', 'x'), null);
});
test('preko kraja meseca i godine', () => {
  assert.equal(L.addWorkdays('2026-12-30', 3), '2027-01-01'); // praznike određuje majstor
});
test('parseNum prihvata zarez i odbacuje besmislice', () => {
  close(L.parseNum('3,2'), 3.2); close(L.parseNum(' 5 '), 5);
  for (const v of ['', 'abc', -4, NaN, Infinity, null, undefined]) assert.equal(L.parseNum(v), 0);
});
const base = { len: 5, wid: 3.2, deduct: 0, waste: 10, matPrice: 24, output: 4, rate: 38, fixed: 600, day: 150, minDay: 0, start: '2026-12-09' };
test('cena: po m² (primer iz dizajna 16 m², 4 dana, 1.030,40)', () => {
  const r = L.priceJob({ ...base, mode: 'm2' });
  close(r.area, 16); close(r.material, 422.4); close(r.labor, 608); close(r.total, 1030.4);
  assert.equal(r.days, 4); close(r.perM2, 64.4); close(r.perDay, 152);
  assert.equal(r.startISO, '2026-12-09'); assert.equal(r.endISO, '2026-12-12');
});
test('cena: đuture i po danu', () => {
  close(L.priceJob({ ...base, mode: 'fixed' }).labor, 600);
  close(L.priceJob({ ...base, mode: 'day' }).labor, 600); // 4 dana × 150
});
test('cena: upozorenje kad je rad po danu ispod minimuma, i nikad kad je minimum 0', () => {
  assert.equal(L.priceJob({ ...base, mode: 'fixed', minDay: 200 }).lowDay, true);
  assert.equal(L.priceJob({ ...base, mode: 'fixed', minDay: 0 }).lowDay, false);
  assert.equal(L.priceJob({ ...base, mode: 'm2', minDay: 100 }).lowDay, false);
});
test('cena: prazne mere ne prave NaN ni deljenje nulom', () => {
  const r = L.priceJob({ mode: 'm2', len: '', wid: 'x', start: '' });
  for (const k of ['area', 'material', 'labor', 'total', 'perM2', 'perDay', 'days']) assert.equal(r[k], 0, k);
  assert.equal(r.endISO, null); assert.equal(r.lowDay, false);
});
test('cena: otvori se oduzimaju od površine', () => {
  close(L.priceJob({ ...base, mode: 'm2', deduct: 6 }).area, 10);
});
test('raspored: preklapanje i "slobodan od"', () => {
  assert.equal(L.overlaps({ s: '2026-12-09', e: '2026-12-14' }, { s: '2026-12-14', e: '2026-12-16' }), true);
  assert.equal(L.overlaps({ s: '2026-12-09', e: '2026-12-11' }, { s: '2026-12-14', e: '2026-12-16' }), false);
  const spans = [{ s: '2026-12-09', e: '2026-12-14' }, { s: '2026-12-16', e: '2026-12-22' }];
  assert.equal(L.freeFrom(spans, '2026-12-07'), '2026-12-23');
  assert.equal(L.freeFrom([], '2026-12-13'), '2026-12-13');
  assert.equal(L.freeFrom(spans, '2026-12-30'), '2026-12-30'); // sve je završeno
});

test('praznici: pravoslavni Vaskrs i crvena slova', () => {
  assert.equal(L.toISO(L.orthodoxEaster(2026)), '2026-04-12');
  assert.equal(L.toISO(L.orthodoxEaster(2027)), '2027-05-02');
  assert.equal(L.toISO(L.orthodoxEaster(2025)), '2025-04-20');
  assert.equal(L.holidayInfo('2026-11-08').name, 'Mitrovdan');
  assert.equal(L.holidayInfo('2026-04-10').name, 'Veliki petak'); assert.ok(L.holidayInfo('2026-04-13').state);
  assert.ok(L.holidayInfo('2026-02-17'), 'Sretenje u nedelju → 17. feb neradan');
  assert.equal(L.holidayInfo('2026-12-01'), null);
  assert.match(L.holidayInfo('2026-01-07').name, /Božić/);
});
test('praznici: podrazumevano se ne preskaču; mogu se uključiti', () => {
  assert.equal(L.addWorkdays('2026-11-20', 2), '2026-11-21'); // podrazumevano ništa se ne preskače
  L.setWorkRules({ skipHolidays: true, skipSundays: true });
  assert.equal(L.addWorkdays('2026-11-20', 2), '2026-11-23'); // 21. nov Aranđelovdan, 22. nedelja
  L.setWorkRules({ skipHolidays: false, skipSundays: false });
});
