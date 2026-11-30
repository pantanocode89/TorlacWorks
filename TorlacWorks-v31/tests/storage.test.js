const test = require('node:test');
const assert = require('node:assert/strict');
const { createStore } = require('../storage.js');

// Minimal in-memory IndexedDB double: just the calls storage.js uses.
function fakeIdb({ failWrites = false, failOpen = false } = {}) {
  const data = new Map();
  const req = (fn) => { const r = {}; setTimeout(() => { try { r.result = fn(); r.onsuccess && r.onsuccess(); } catch (e) { r.error = e; r.onerror && r.onerror(); } }); return r; };
  return {
    data,
    open() {
      const r = {};
      setTimeout(() => {
        if (failOpen) { r.error = new Error('blocked'); return r.onerror && r.onerror(); }
        r.result = { createObjectStore() {}, transaction() {
          const tx = {};
          tx.objectStore = () => ({
            get: k => req(() => data.get(k)),
            put: (v, k) => { setTimeout(() => {
              if (failWrites) { tx.error = new Error('QuotaExceededError'); tx.onabort && tx.onabort(); }
              else { data.set(k, structuredClone(v)); tx.oncomplete && tx.oncomplete(); }
            }); }
          });
          return tx;
        } };
        r.onupgradeneeded && r.onupgradeneeded();
        r.onsuccess && r.onsuccess();
      });
      return r;
    }
  };
}
const fakeLs = (init = {}) => { const m = { ...init }; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, m }; };

const sample = { jobs: [{ id: 'a' }], clients: [], sites: [], expenses: [], settings: { currency: 'EUR' } };

test('prvi start bez podataka vraća null', async () => {
  const s = createStore({ idb: fakeIdb(), ls: fakeLs() });
  assert.equal(await s.load(), null);
});

test('snimljeni podaci se vraćaju pri sledećem pokretanju', async () => {
  const idb = fakeIdb(), ls = fakeLs();
  const a = createStore({ idb, ls }); await a.load(); await a.save(sample);
  assert.deepEqual(await createStore({ idb, ls }).load(), sample);
});

test('migracija: stara localStorage kopija prelazi u IndexedDB, pa se briše', async () => {
  const idb = fakeIdb(), ls = fakeLs({ twdb: JSON.stringify(sample) });
  const s = createStore({ idb, ls });
  assert.deepEqual(await s.load(), sample);
  assert.deepEqual(idb.data.get('db'), sample);
  assert.equal(ls.getItem('twdb'), null);
});

test('migracija: ako upis u IndexedDB ne uspe, stara kopija ostaje sačuvana', async () => {
  const idb = fakeIdb({ failWrites: true }), ls = fakeLs({ twdb: JSON.stringify(sample) });
  const s = createStore({ idb, ls });
  assert.deepEqual(await s.load(), sample);       // app still starts with the data
  assert.notEqual(ls.getItem('twdb'), null);       // and nothing was thrown away
});

test('kad IndexedDB nije dostupan, radi preko localStorage', async () => {
  const ls = fakeLs({ twdb: JSON.stringify(sample) });
  const s = createStore({ idb: fakeIdb({ failOpen: true }), ls });
  assert.deepEqual(await s.load(), sample);
  assert.equal(s.mode, 'ls');
  await s.save({ ...sample, jobs: [] });
  assert.deepEqual(JSON.parse(ls.getItem('twdb')).jobs, []);
});

test('neuspeo upis vraća grešku (aplikacija mora da je prikaže)', async () => {
  const s = createStore({ idb: fakeIdb({ failWrites: true }), ls: fakeLs() });
  await s.load();
  await assert.rejects(s.save(sample));
});

test('upisi idu redom: kasniji upis nikad ne pregazi noviji', async () => {
  const idb = fakeIdb(), s = createStore({ idb, ls: fakeLs() });
  await s.load();
  await Promise.all([s.save({ ...sample, n: 1 }), s.save({ ...sample, n: 2 }), s.save({ ...sample, n: 3 })]);
  assert.equal(idb.data.get('db').n, 3);
});

test('oštećena stara kopija ne ruši pokretanje', async () => {
  const s = createStore({ idb: fakeIdb(), ls: fakeLs({ twdb: '{pokvareno' }) });
  assert.equal(await s.load(), null);
});
