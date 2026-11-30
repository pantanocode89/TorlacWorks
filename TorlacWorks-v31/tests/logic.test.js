const test = require('node:test');
const assert = require('node:assert/strict');
const { calcMaterial, validateBackup } = require('../logic.js');

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} !== ${b}`);

test('calc: površina bez dubine računa materijal po m²', () => {
  const r = calcMaterial({ len: 5, wid: 4, depth: 0, waste: 10, deduct: 0, mat: 12, labor: 8 });
  close(r.area, 20); close(r.q, 22); assert.equal(r.unit, 'm²');
  close(r.material, 264); close(r.labor, 160);
});

test('calc: sa debljinom računa zapreminu u m³', () => {
  const r = calcMaterial({ len: 5, wid: 4, depth: 10, waste: 0, deduct: 0, mat: 100, labor: 0 });
  close(r.vol, 2); close(r.q, 2); assert.equal(r.unit, 'm³'); close(r.material, 200);
});

test('calc: otvori se oduzimaju, a površina ne ide ispod nule', () => {
  close(calcMaterial({ len: 5, wid: 4, deduct: 3 }).area, 17);
  close(calcMaterial({ len: 2, wid: 2, deduct: 50 }).area, 0);
});

test('calc: prazni, negativni i neispravni unosi se ponašaju kao nula', () => {
  const r = calcMaterial({ len: -5, wid: 'abc', depth: undefined, waste: null, deduct: '', mat: NaN, labor: Infinity });
  assert.equal(r.area, 0); assert.equal(r.material, 0); assert.equal(r.labor, 0);
});

const good = () => ({
  jobs: [{ id: 'k1abc', client: 'c1', site: 's1', price: 1200, paid: 200, currency: 'EUR', tasks: [] }],
  clients: [{ id: 'c1', name: 'Pera' }], sites: [{ id: 's1', name: 'Stan', client: 'c1' }],
  expenses: [{ id: 'e1', job: 'k1abc', amount: 50, currency: 'RSD' }],
  measurements: [{ id: 'm1', job: 'k1abc', site: 's1', value: 12.5, unit: 'm²' }],
  settings: { name: 'Veluks', currency: 'EUR', person: 'Vecko' }
});

test('backup: ispravna kopija prolazi, i stara bez merenja', () => {
  assert.equal(validateBackup(good()).ok, true);
  const old = good(); delete old.measurements; assert.equal(validateBackup(old).ok, true);
});

test('backup: odbija ono što je stara provera propuštala', () => {
  const cases = {
    'id sa navodnikom (XSS u onclick)': d => { d.jobs[0].id = "x');alert(1);('"; },
    'veza sa navodnikom': d => { d.jobs[0].client = "x'+alert(1)+'"; },
    'nepoznata valuta u podešavanjima (Intl bi pao)': d => { d.settings.currency = 'XXXX!'; },
    'nepoznata valuta u poslu': d => { d.jobs[0].currency = 'ZZ'; },
    'iznos nije broj': d => { d.jobs[0].price = '1200'; },
    'merenje bez broja (toFixed bi pao)': d => { d.measurements[0].value = 'dosta'; },
    'zapis nije objekat': d => { d.clients.push('x'); },
    'nedostaje lista': d => { delete d.sites; },
    'podešavanja nisu objekat': d => { d.settings = 'x'; }
  };
  for (const [name, mutate] of Object.entries(cases)) {
    const d = good(); mutate(d);
    assert.equal(validateBackup(d).ok, false, name);
  }
});

test('backup: ne-objekti se odbijaju bez izuzetka', () => {
  for (const v of [null, undefined, 5, 'x', [], true]) assert.equal(validateBackup(v).ok, false);
});
