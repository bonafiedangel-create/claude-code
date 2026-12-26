/* Device-local storage. Workspace JSON and image files live in IndexedDB,
   in this browser only. If IndexedDB is unavailable the studio still works
   in memory and says plainly that nothing is being kept. */
(function () {
  const DB = 'folio-studio';
  const mem = { kv: new Map(), assets: new Map() };
  let db = null;

  const Store = {
    persistent: false,
    failNext: false, // test hook: makes the next workspace write fail

    async open() {
      try {
        db = await new Promise((res, rej) => {
          const r = indexedDB.open(DB, 1);
          r.onupgradeneeded = () => {
            r.result.createObjectStore('kv');
            r.result.createObjectStore('assets', { keyPath: 'id' });
          };
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
          r.onblocked = () => rej(new Error('blocked'));
        });
        this.persistent = true;
      } catch (e) {
        db = null;
        this.persistent = false;
      }
      return this.persistent;
    },

    _tx(stores, mode, fn) {
      return new Promise((res, rej) => {
        let out;
        const tx = db.transaction(stores, mode);
        tx.oncomplete = () => res(out);
        tx.onerror = () => rej(tx.error || new Error('Storage error'));
        tx.onabort = () => rej(tx.error || new Error('Storage write was interrupted'));
        out = fn(tx);
      });
    },

    async getKV(key) {
      if (!db) return mem.kv.get(key);
      let req;
      await this._tx(['kv'], 'readonly', (tx) => { req = tx.objectStore('kv').get(key); });
      return req.result;
    },

    async setKV(key, value) {
      if (this.failNext) { this.failNext = false; throw new Error('Simulated storage failure'); }
      if (!db) { mem.kv.set(key, JSON.parse(JSON.stringify(value))); return; }
      await this._tx(['kv'], 'readwrite', (tx) => { tx.objectStore('kv').put(value, key); });
    },

    async putAsset(asset) {
      if (!db) { mem.assets.set(asset.id, asset); return; }
      await this._tx(['assets'], 'readwrite', (tx) => { tx.objectStore('assets').put(asset); });
    },

    async getAsset(id) {
      if (!db) return mem.assets.get(id);
      let req;
      await this._tx(['assets'], 'readonly', (tx) => { req = tx.objectStore('assets').get(id); });
      return req.result;
    },

    async deleteAsset(id) {
      if (!db) { mem.assets.delete(id); return; }
      await this._tx(['assets'], 'readwrite', (tx) => { tx.objectStore('assets').delete(id); });
    },

    async allAssets() {
      if (!db) return [...mem.assets.values()];
      let req;
      await this._tx(['assets'], 'readonly', (tx) => { req = tx.objectStore('assets').getAll(); });
      return req.result;
    },

    /* Replace the whole studio in ONE transaction: if anything fails or the
       page closes mid-way, the transaction aborts and the old studio stays. */
    async replaceAll(workspace, assets) {
      if (!db) {
        mem.kv.set('workspace', workspace);
        mem.assets.clear();
        assets.forEach((a) => mem.assets.set(a.id, a));
        return;
      }
      await this._tx(['kv', 'assets'], 'readwrite', (tx) => {
        const a = tx.objectStore('assets');
        a.clear();
        assets.forEach((x) => a.put(x));
        tx.objectStore('kv').put(workspace, 'workspace');
      });
    },

    async estimate() {
      try {
        const e = await navigator.storage.estimate();
        return { used: e.usage || 0, quota: e.quota || 0 };
      } catch (e) { return null; }
    }
  };

  window.FolioStore = Store;
})();
