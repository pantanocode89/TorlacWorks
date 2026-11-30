// TorlacWorks storage: IndexedDB first (no 5 MB limit), localStorage as fallback.
// Migrates the old localStorage.twdb copy once, then removes it after the write is confirmed.
(function (root) {
  const DB_NAME = 'torlacworks', STORE = 'kv', KEY = 'db', LEGACY = 'twdb';

  function createStore({ idb, ls }) {
    let handle = null, mode = 'idb', chain = Promise.resolve();

    const openIdb = () => new Promise((resolve, reject) => {
      if (!idb) return reject(new Error('IndexedDB nije dostupan'));
      const req = idb.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('IndexedDB je blokiran'));
    });

    const idbRead = () => new Promise((resolve, reject) => {
      const r = handle.transaction(STORE, 'readonly').objectStore(STORE).get(KEY);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });

    // Resolves only after the transaction has really committed.
    const idbWrite = data => new Promise((resolve, reject) => {
      const tx = handle.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(data, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Upis je prekinut'));
    });

    const lsRead = () => {
      try { const raw = ls && ls.getItem(LEGACY); return raw ? JSON.parse(raw) : null; }
      catch { return null; }
    };
    const isDb = d => d && typeof d === 'object' && !Array.isArray(d);

    async function load() {
      try {
        handle = await openIdb();
        const stored = await idbRead();
        if (isDb(stored)) return stored;
        const legacy = lsRead();
        if (isDb(legacy)) {            // one-time migration
          await idbWrite(legacy);       // only after commit do we drop the old copy
          try { ls.removeItem(LEGACY); } catch {}
          return legacy;
        }
        return null;
      } catch {
        mode = 'ls';                    // IndexedDB unusable: keep working through localStorage
        handle = null;
        const legacy = lsRead();
        return isDb(legacy) ? legacy : null;
      }
    }

    function write(data) {
      if (mode === 'idb' && handle) return idbWrite(data);
      return new Promise((resolve, reject) => {
        try { ls.setItem(LEGACY, JSON.stringify(data)); resolve(); } catch (e) { reject(e); }
      });
    }

    // Writes are serialised so an older save can never land after a newer one.
    function save(data) {
      const job = chain.then(() => write(data));
      chain = job.catch(() => {});
      return job;
    }

    return { load, save, get mode() { return mode; } };
  }

  const api = { createStore };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.TorlacStore = createStore({ idb: root.indexedDB, ls: (() => { try { return root.localStorage; } catch { return null; } })() });
    root.TorlacStoreFactory = createStore;
  }
})(typeof window !== 'undefined' ? window : globalThis);
