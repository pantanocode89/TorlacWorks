const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../logic.js');

test('uplate: zbir, povraćaj umanjuje', () => {
  assert.equal(L.paidTotal([{ amount: 100 }, { amount: 50.5, type: 'Avans' }, { amount: 20, type: 'Povraćaj' }]), 130.5);
  assert.equal(L.paidTotal([]), 0); assert.equal(L.paidTotal(undefined), 0);
});
test('uplate: migracija starog "paid" bez gubitka', () => {
  const r = L.migratePayments({ id: 'a', paid: 250 });
  assert.equal(r.length, 1); assert.equal(r[0].amount, 250); assert.equal(r[0].date, ''); assert.equal(r[0].type, 'Ranije evidentirano');
  assert.equal(L.paidTotal(r), 250);
  assert.deepEqual(L.migratePayments({ id: 'b', paid: 0 }), []);
  const own = [{ id: 'x', amount: 5 }];
  assert.equal(L.migratePayments({ id: 'c', paid: 999, payments: own }), own); // postojeća lista se ne dira
});
test('mesečni pregled: poslednjih 6 meseci zaključno sa tekućim', () => {
  const jobs = [{ id: 'j', currency: 'EUR', payments: [
    { id: '1', amount: 100, date: '2026-11-03' }, { id: '2', amount: 40, date: '2026-09-20' },
    { id: '3', amount: 10, date: '2026-11-04', type: 'Povraćaj' }, { id: '4', amount: 70, date: '' }, { id: '5', amount: 5, date: '2025-01-01' }] },
    { id: 'k', currency: 'RSD', payments: [{ id: '1', amount: 9000, date: '2026-11-01' }] }];
  const exp = [{ id: 'e', amount: 30, date: '2026-11-10', currency: 'EUR' }, { id: 'f', amount: 1, date: '' }];
  const r = L.monthSeries(jobs, exp, 'EUR', '2026-11-29', 6);
  assert.deepEqual(r.months.map(m => m.key), ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
  const nov = r.months[5];
  assert.equal(nov.label, 'nov'); assert.equal(nov.paid, 90); assert.equal(nov.cost, 30); assert.equal(nov.net, 60);
  assert.equal(r.months[3].paid, 40); assert.equal(r.undated, 70);
});
test('mesečni pregled: prelaz godine', () => {
  const r = L.monthSeries([], [], 'EUR', '2027-02-10', 4);
  assert.deepEqual(r.months.map(m => m.key), ['2026-11', '2026-12', '2027-01', '2027-02']);
});
test('datumi: kratak zapis i brzi izbor', () => {
  assert.equal(L.shortDate('2026-12-07'), '7. dec');
  assert.equal(L.shortDate('2026-12-07', true), 'pon, 7. dec');
  assert.equal(L.shortDate('nije datum'), '');
  const p = L.datePresets('2026-11-29'); // nedelja
  assert.deepEqual(p.map(x => x.label), ['Danas', 'Sutra', 'Za 2 nedelje']); // ponedeljak je sutra, ne ponavlja se
  const q = L.datePresets('2026-12-02'); // sreda
  assert.equal(q[2].label, 'Ponedeljak'); assert.equal(q[2].iso, '2026-12-07');
  assert.equal(L.daysBetween('2026-11-01', '2026-11-29'), 28);
});
test('telefon: viber broj', () => {
  assert.equal(L.viberNumber('063 717 3781'), '+381637173781');
  assert.equal(L.viberNumber('+381 63 7173781'), '+381637173781');
  assert.equal(L.viberNumber('0043 664 1234567'), '+436641234567');
  assert.equal(L.viberNumber('12'), '');
  assert.equal(L.dialable('063/717-37+81'), '0637173781');
});
test('backup: uplate i profil firme se proveravaju', () => {
  const base = () => ({ jobs: [], clients: [], sites: [], expenses: [], settings: { currency: 'EUR' } });
  assert.ok(L.validateBackup({ ...base(), jobs: [{ id: 'j', payments: [{ id: 'p1', amount: 10, date: '2026-01-01' }] }] }).ok);
  assert.equal(L.validateBackup({ ...base(), jobs: [{ id: 'j', payments: [{ id: "');x", amount: 10 }] }] }).ok, false);
  assert.equal(L.validateBackup({ ...base(), jobs: [{ id: 'j', payments: [{ id: 'p', amount: '10' }] }] }).ok, false);
  assert.equal(L.validateBackup({ ...base(), settings: { currency: 'EUR', phone: 5 } }).ok, false);
  assert.ok(L.validateBackup({ ...base(), settings: { currency: 'EUR', phone: '063', person: 'A' } }).ok);
});

test('mere: profil po vrsti radova', () => {
  assert.equal(L.measureProfile('Moleraj'), 'room'); assert.equal(L.measureProfile('Gipsarski radovi'), 'gips');
  assert.equal(L.measureProfile('Keramika'), 'tile'); assert.equal(L.measureProfile('Podovi'), 'floor');
  assert.equal(L.measureProfile('Fasada'), 'facade'); assert.equal(L.measureProfile('Krov'), 'roof');
  assert.equal(L.measureProfile('Elektroinstalacije'), 'count-elektro'); assert.equal(L.measureProfile('Ostalo'), 'qty');
});
test('mere: moleraj = 4 zida + plafon − otvori', () => {
  const r = L.roomCalc('room', { l: 5.5, w: 3.2, h: 2.6, openings: [{ w: 1, h: 3 }] });
  assert.equal(r.total, 59.84); assert.equal(r.rows.length, 1); assert.equal(r.rows[0].unit, 'm²');
  const bez = L.roomCalc('room', { l: 4, w: 3, h: 2.5, ceil: false, walls: [true, false, true, false] });
  assert.equal(bez.total, 20); // samo dva duža zida, bez plafona
  const samoPlafon = L.roomCalc('room', { l: 4, w: 3, h: 2.5, walls: [false, false, false, false], openings: [{ w: 1, h: 2 }] });
  assert.equal(samoPlafon.total, 12); // otvori se ne oduzimaju od plafona
});
test('mere: keramika pod i zidovi do visine pločica', () => {
  const r = L.roomCalc('tile', { l: 2, w: 1.5, h: 2.6, tileH: 2, openings: [{ w: 0.8, h: 2.05 }] });
  assert.deepEqual(r.rows.map(x => [x.suffix, x.value]), [['', 3], [' (zidovi)', 12.4]]);
  const bezZidova = L.roomCalc('tile', { l: 4, w: 2.5 });
  assert.deepEqual(bezZidova.rows.map(x => x.value), [10]);
});
test('mere: pod sa lajsnama, krov, fasada', () => {
  const p = L.roomCalc('floor', { l: 4, w: 3, openings: [{ w: 0.9, h: 2.05 }] });
  assert.deepEqual(p.rows.map(x => [x.unit, x.value]), [['m²', 12], ['m', 13.1]]);
  assert.equal(L.roomCalc('roof', { l: 10, w: 5, planes: 2 }).total, 100);
  assert.equal(L.roomCalc('facade', { l: 10, w: 8, h: 6, openings: [{ w: 1.2, h: 1.4 }] }).total, 214.32);
});

test('mere v22: gips odvojeno plafon i zidovi, dodatne stavke', () => {
  assert.equal(L.measureProfile('Gipsarski radovi'), 'gips');
  const r = L.roomCalc('gips', { l: 4, w: 3, h: 2.5 });
  assert.deepEqual(r.rows.map(x => [x.suffix, x.value]), [[' – spušten plafon', 12], [' – obloga zidova', 35]]);
  const g = L.roomGeo('gips', { l: 4, w: 3, h: 2.5 });
  assert.deepEqual(L.optionRows('gips', g, { pregr: 1, ugao: 1 }, { pregr: 3 }).map(x => [x.unit, x.value]), [['m²', 7.5], ['m', 10]]);
  const f = L.roomGeo('facade', { l: 10, w: 8, h: 6, openings: [{ w: 1.2, h: 1.4 }, { w: 1, h: 2.1 }] });
  assert.deepEqual(L.optionRows('facade', f, { spal: 1, okap: 1, sokla: 1 }).map(x => x.value), [9.2, 35, 1.2]);
  const t = L.roomGeo('tile', { l: 4, w: 3, tileH: 0, openings: [{ w: 0.9, h: 2.05 }] });
  assert.deepEqual(L.optionRows('tile', t, { sokla: 1, lajs: 1 }).map(x => x.value), [13.1]); // bez zidnih pločica: sokla da, lajsne ne
  const k = L.roomGeo('roof', { l: 10, w: 5, planes: 2 });
  assert.deepEqual(L.optionRows('roof', k, { oluk: 1, sleme: 1, vert: 1 }, { vert: 12 }).map(x => x.value), [20, 12, 10]);
  const d = L.roomGeo('room', { direct: true, dA: 20, dB: 55 });
  assert.equal(L.optionRows('room', d, { glet: 1, ugao: 1 }).length, 1); // ugaone lajsne traže visinu
});

test('mere v23: svaka površina sa svojim merama', () => {
  const S = (fl, ws) => [{ kind: 'flat', name: 'Plafon', a: fl[0], b: fl[1] }, ...ws.map((w, i) => ({ kind: 'wall', name: 'Zid ' + 'ABCDE'[i], a: w[0], b: w[1], on: w[2] !== false }))];
  // nepravilna soba: zidovi različitih širina i visina (kosina)
  const r = L.roomCalc('room', { surfaces: S([4, 3], [[4, 2.6], [3, 2.6], [4, 2.2], [3, 2.6], [1.2, 2.6]]), openings: [{ w: 0.9, h: 2.05 }] });
  assert.equal(r.total, 48.08); // 12 + 37,92 − 1,845
  // isključen zid se ne računa, isključen plafon takođe
  const s = S([4, 3], [[4, 2.5], [3, 2.5, false]]); s[0].on = false;
  assert.equal(L.roomCalc('room', { surfaces: s }).total, 10);
  // gips odvojeno, keramika zidovi do visine pločica (otvor se seče na visinu zida)
  assert.deepEqual(L.roomCalc('gips', { surfaces: S([4, 3], [[4, 2.5]]) }).rows.map(x => x.value), [12, 10]);
  assert.deepEqual(L.roomCalc('tile', { surfaces: S([2, 1.5], [[2, 2], [1.5, 2]]), openings: [{ w: 0.8, h: 2.05 }] }).rows.map(x => x.value), [3, 5.4]);
  // geometrija za dodatne stavke: obim = zbir širina zidova, visina = najviši zid
  const g = L.roomGeo('room', { surfaces: S([4, 3], [[4, 2.6], [3, 2.6], [4, 2.6], [3, 2.6]]) });
  assert.equal(g.perim, 14); assert.equal(g.h, 2.6); assert.equal(g.floor, 12);
});

test('v24: kurs EUR/RSD i procena materijala za fasadu, krov, glet', () => {
  assert.equal(L.convert(11720, 'RSD', 'EUR', 117.2), 100);
  assert.equal(L.convert(100, 'EUR', 'RSD', 117.2), 11720);
  assert.equal(L.convert(5, 'EUR', 'EUR', 0), 5);
  assert.equal(L.convert(5, 'RSD', 'EUR', 0), null); // bez kursa nema preračuna
  assert.equal(L.materialKind('Fasada'), 'fasada'); assert.equal(L.materialKind('Moleraj – gletovanje'), 'glet');
  assert.ok(L.materialEstimate('fasada', { area: 100 }).length >= 4);
  assert.equal(L.materialEstimate('glet', { area: 100, waste: 0 })[0].qty, 5);
});

test('v26: prepoznavanje radova i skica → zidovi', () => {
  assert.equal(L.measureProfile('Lepak i mrežica'), 'facade');
  assert.equal(L.measureProfile('Bojenje zidova'), 'room');
  assert.equal(L.measureProfile('Estrih'), 'floor');
  assert.equal(L.measureProfile('Nešto potpuno novo'), 'qty');
  assert.equal(L.materialKind('Lepak i mrežica'), 'armiranje');
  assert.ok(L.materialEstimate('armiranje', { area: 100 }).find(x => x.key === 'mreza').qty >= 110);
  // L-oblik nacrtan linijama, upisane dve mere
  const P = [[0, 0], [400, 0], [400, 200], [200, 200], [200, 300], [0, 300]];
  const lines = P.map((p, i) => ({ a: p, b: P[(i + 1) % P.length] }));
  const r = L.sketchWalls(lines, [{ p: [200, -20], s: '4,00 m' }, { p: [-20, 150], s: '3 m' }]);
  assert.equal(r.walls.length, 6); assert.equal(r.walls[0].width, 4); assert.equal(r.walls[5].width, 3);
  assert.equal(r.walls[1].width, 2); assert.equal(r.walls[1].measured, false); // procena iz razmere 1 cm = 1 px
  assert.ok(r.closed); assert.equal(r.area, 10); // 4×3 − 2×1
});
