/* Torlac Works premium foundation: safe local-first persistence helpers.
   Legacy data stays in localStorage until a later verified cutover. */
(() => {
  'use strict';
  const DB_NAME = 'torlacworks-premium';
  const DB_VERSION = 1;
  const STORES = ['meta', 'snapshots', 'photos', 'documents'];
  let databasePromise;

  const open = () => databasePromise || (databasePromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB nije podržan.'));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      STORES.forEach(name => {
        if (!database.objectStoreNames.contains(name)) database.createObjectStore(name);
      });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Nije moguće otvoriti lokalnu bazu.'));
  }));

  const transaction = async (store, mode, work) => {
    const database = await open();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(store, mode);
      let result;
      try { result = work(tx.objectStore(store)); } catch (error) { reject(error); return; }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error('Lokalno čuvanje nije uspelo.'));
      tx.onabort = () => reject(tx.error || new Error('Lokalno čuvanje je prekinuto.'));
    });
  };

  const readLegacy = () => {
    try {
      const value = JSON.parse(localStorage.getItem('twdb') || 'null');
      if (!value || typeof value !== 'object') return null;
      for (const key of ['jobs', 'clients', 'sites', 'expenses', 'measurements']) {
        if (!Array.isArray(value[key])) value[key] = [];
      }
      value.settings = value.settings && typeof value.settings === 'object' ? value.settings : {};
      return value;
    } catch { return null; }
  };

  const fingerprint = value => JSON.stringify(value).length + ':' +
    (value.jobs || []).length + ':' + (value.clients || []).length + ':' + (value.measurements || []).length;

  const migrateLegacy = async () => {
    const legacy = readLegacy();
    if (!legacy) return { migrated: false, reason: 'Nema postojećih podataka.' };
    const signature = fingerprint(legacy);
    const existing = await transaction('meta', 'readonly', store => store.get('legacy-signature'));
    // The source data is deliberately retained in localStorage as an immediate recovery copy.
    if (existing === signature) return { migrated: false, reason: 'Podaci su već provereno sačuvani.' };
    await transaction('snapshots', 'readwrite', store => store.put({
      version: 1,
      createdAt: new Date().toISOString(),
      source: 'localStorage.twdb',
      data: legacy
    }, 'legacy-twdb'));
    await transaction('meta', 'readwrite', store => {
      store.put(signature, 'legacy-signature');
      store.put({ version: 1, migratedAt: new Date().toISOString() }, 'migration');
    });
    return { migrated: true };
  };
  const mirrorSnapshot = async data => {
    if (!data || typeof data !== 'object') return;
    await transaction('snapshots', 'readwrite', store => store.put({
      version: 2,
      createdAt: new Date().toISOString(),
      source: 'active-application',
      data
    }, 'active-twdb'));
  };

  const storePhoto = async (photo) => {
    if (!(photo?.blob instanceof Blob)) throw new Error('Fotografija nije ispravna.');
    if (!photo.jobId) throw new Error('Fotografija mora pripadati poslu.');
    if (photo.blob.size > 12 * 1024 * 1024) throw new Error('Fotografija je prevelika.');
    const id = photo.id || crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const record = { ...photo, id, createdAt: photo.createdAt || new Date().toISOString() };
    await transaction('photos', 'readwrite', store => store.put(record, id));
    return { ...record, blob: undefined };
  };

  const photosForJob = async jobId => transaction('photos', 'readonly', store => store.getAll()).then(records =>
    records.filter(record => record.jobId === jobId).map(record => ({ ...record, url: URL.createObjectURL(record.blob), blob: undefined }))
  );
  const removePhoto = async id => transaction('photos', 'readwrite', store => store.delete(id));

  const legacyGroup = group => ({ pre: 'Pre radova', posle: 'Posle radova', during: 'Tokom radova', other: 'Ostalo' }[group] || group || 'Ostalo');
  const migrateHistoricalPhotos = async () => {
    const torlac = window.TorlacApp;
    if (!torlac?.db) throw new Error('Podaci aplikacije nisu spremni.');
    const changed = [], sourceBackup = [];
    for (const job of torlac.db.jobs || []) {
      if (!Array.isArray(job.photos)) continue;
      for (let index = 0; index < job.photos.length; index += 1) {
        const photo = job.photos[index];
        const source = typeof photo === 'string' ? photo : photo?.src;
        if (!source || !source.startsWith('data:image/')) continue;
        try {
          const blob = await fetch(source).then(response => response.blob());
          const saved = await storePhoto({ jobId: job.id, blob, group: legacyGroup(photo?.group), caption: photo?.caption || '', migrated: true });
          sourceBackup.push({ jobId: job.id, index, photo });
          job.photos[index] = { id: saved.id, group: saved.group, caption: photo?.caption || '', migrated: true };
          changed.push(saved.id);
        } catch (error) { console.warn('Fotografija nije prebačena.', error); }
      }
    }
    if (!changed.length) return { migrated: 0 };
    await transaction('snapshots', 'readwrite', store => store.put({ createdAt: new Date().toISOString(), source: 'legacy-photo-migration', photos: sourceBackup }, `legacy-photos-${Date.now()}`));
    torlac.save();
    return { migrated: changed.length };
  };

  const safeDialog = ({ title, message, confirmText = 'Potvrdi', cancelText = 'Otkaži', danger = false }) => new Promise(resolve => {
    const modal = document.getElementById('modal');
    if (!modal) return resolve(false);
    modal.innerHTML = `<section class="app-dialog" role="document"><h2></h2><p></p><div class="dialog-actions"><button type="button" data-cancel></button><button type="button" data-confirm></button></div></section>`;
    modal.querySelector('h2').textContent = title;
    modal.querySelector('p').textContent = message;
    const confirm = modal.querySelector('[data-confirm]');
    confirm.textContent = confirmText;
    if (danger) confirm.classList.add('danger');
    modal.querySelector('[data-cancel]').textContent = cancelText;
    const finish = value => { modal.close(); resolve(value); };
    modal.querySelector('[data-cancel]').onclick = () => finish(false);
    confirm.onclick = () => finish(true);
    modal.oncancel = event => { event.preventDefault(); finish(false); };
    modal.showModal();
    confirm.focus();
  });

  window.TorlacStore = { open, migrateLegacy, mirrorSnapshot, migrateHistoricalPhotos, storePhoto, photosForJob, removePhoto, readLegacy };
  window.TorlacUI = { confirm: safeDialog };
  navigator.storage?.persist?.().catch(() => undefined);
  migrateLegacy().catch(error => console.warn('Torlac Works: bezbedna migracija nije uspela.', error));
})();
