// All documents and reusable records form one atomic workspace snapshot.
(() => {
  'use strict';
  // Keep different site paths from opening each other's workspaces by accident.
  const suffix = /^https?:$/.test(location.protocol) ? ':' + new URL('.', location.href).pathname : '';
  const key = 'TradeDocs.workspace.v1' + suffix;
  let connection, revision = null, queue = Promise.resolve();
  const error = (code, message) => Object.assign(new Error(message), {code});
  const conflict = () => error('conflict', '其他窗口已更改工作台。请先备份本页数据，再刷新读取最新内容。');
  function failure(e) {
    if (e?.code === 'conflict' || e?.code === 'storage') return e;
    if (e?.name === 'QuotaExceededError')
      return error('quota', '本地存储空间不足。请先备份，再压缩图片或清理不需要的文件。');
    return error('storage', '无法读写本地数据。请检查浏览器存储权限，并备份当前文件。');
  }
  function open() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(key, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('snapshots');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
    });
  }
  function check(record, writing) {
    if (record != null && (!record.revision || !record.data))
      throw error('storage', '本地记录不完整，已停止写入。请先检查备份。');
    if (writing && (record?.revision ?? null) !== revision) throw conflict();
  }
  function indexed(db, next) {
    return new Promise((resolve, reject) => {
      // Check and write in the same readwrite transaction to serialize other tabs.
      const tx = db.transaction('snapshots', next ? 'readwrite' : 'readonly');
      const store = tx.objectStore('snapshots');
      const get = store.get('current');
      tx.oncomplete = () => resolve(next || get.result);
      tx.onabort = () => reject(tx.error);
      get.onsuccess = () => {
        try {
          check(get.result, !!next);
          if (next) store.put(next, 'current');
        } catch (e) {
          reject(e);
          tx.abort();
        }
      };
    });
  }
  function fallback(next) {
    const run = () => {
      const record = JSON.parse(localStorage.getItem(key));
      check(record, !!next);
      if (next) localStorage.setItem(key, JSON.stringify(next));
      return next || record;
    };
    if (!navigator.locks) return run();
    return navigator.locks.request(key, async () => {
      // Allow the prior tab's storage event to reach this renderer.
      await new Promise(resolve => setTimeout(resolve, 0));
      return run();
    });
  }
  async function connect() {
    // Keep an existing fallback workspace accessible on subsequent launches.
    try { if (localStorage.getItem(key) !== null) return null; } catch {}
    try { return await open(); }
    catch (e) {
      if (e?.name === 'QuotaExceededError' || e?.name === 'VersionError') throw e;
      return null;
    }
  }
  function enqueue(next) {
    const task = queue.then(async () => {
      const db = await (connection ??= connect());
      const record = await (db ? indexed(db, next) : fallback(next));
      revision = record?.revision ?? null;
      if (!next) return record?.data ?? null;
    });
    queue = task.catch(() => {});
    return task.catch(e => { throw failure(e); });
  }
  window.tradeStore = {
    load() { return enqueue(); },
    async save(state) {
      const token = Date.now().toString(36) + Math.random().toString(36).slice(2);
      return enqueue({revision:token, data:structuredClone(state)});
    }
  };
})();
