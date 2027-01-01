// IndexedDB データ管理層（スマホ写真の自動圧縮・永続保存・JSONエクスポート/インポート）

(function () {
  const DB_NAME = 'RamenAceManualDB';
  const DB_VERSION = 1;
  const STORE_OVERRIDES = 'itemOverrides';
  const STORE_CUSTOM_ITEMS = 'customItems';
  const STORE_STATE = 'appState';

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_OVERRIDES)) {
          db.createObjectStore(STORE_OVERRIDES, { keyPath: 'itemId' });
        }
        if (!db.objectStoreNames.contains(STORE_CUSTOM_ITEMS)) {
          db.createObjectStore(STORE_CUSTOM_ITEMS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_STATE)) {
          db.createObjectStore(STORE_STATE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function txGetAll(storeName) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function txGet(storeName, key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function txPut(storeName, value) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function txDelete(storeName, key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function txClear(storeName) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // スマホ写真を長辺1200px・JPEG品質0.82へ自動圧縮（容量節約＆高速表示）
  function compressImageFile(file, maxSide = 1200, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('画像の読み込みに失敗しました'));
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => reject(new Error('画像形式のデコードに失敗しました'));
        img.onload = () => {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxSide || h > maxSide) {
            const scale = Math.min(maxSide / w, maxSide / h);
            w = Math.round(w * scale);
            h = Math.round(h * scale);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve({
            dataUrl,
            width: w,
            height: h,
            approxKB: Math.round((dataUrl.length * 3) / 4 / 1024)
          });
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function loadAllData() {
    const [overridesArr, customItemsArr, checksObj, passcodeObj] = await Promise.all([
      txGetAll(STORE_OVERRIDES),
      txGetAll(STORE_CUSTOM_ITEMS),
      txGet(STORE_STATE, 'checks'),
      txGet(STORE_STATE, 'passcode')
    ]);
    const overrides = {};
    overridesArr.forEach((o) => {
      overrides[o.itemId] = o;
    });
    return {
      overrides,
      customItems: customItemsArr,
      checks: checksObj ? checksObj.value : {},
      passcode: passcodeObj ? passcodeObj.value : '1800'
    };
  }

  async function saveItemOverride(overrideObj) {
    return txPut(STORE_OVERRIDES, overrideObj);
  }

  async function saveCustomItem(itemObj) {
    return txPut(STORE_CUSTOM_ITEMS, itemObj);
  }

  async function deleteCustomItem(itemId) {
    await txDelete(STORE_CUSTOM_ITEMS, itemId);
    await txDelete(STORE_OVERRIDES, itemId);
  }

  async function saveChecks(checksMap) {
    return txPut(STORE_STATE, { key: 'checks', value: checksMap });
  }

  async function savePasscode(code) {
    return txPut(STORE_STATE, { key: 'passcode', value: code });
  }

  async function exportBackupJSON() {
    const all = await loadAllData();
    const payload = {
      app: 'ramen-ace-manual',
      version: 1,
      exportedAt: new Date().toISOString(),
      overrides: all.overrides,
      customItems: all.customItems,
      passcode: all.passcode
    };
    return JSON.stringify(payload, null, 2);
  }

  async function importBackupJSON(jsonText, mode = 'merge') {
    const data = JSON.parse(jsonText);
    if (!data || data.app !== 'ramen-ace-manual') {
      throw new Error('ラーメンエース マニュアルのバックアップファイルではありません。');
    }
    if (mode === 'replace') {
      await txClear(STORE_OVERRIDES);
      await txClear(STORE_CUSTOM_ITEMS);
    }
    if (data.overrides && typeof data.overrides === 'object') {
      for (const itemId of Object.keys(data.overrides)) {
        const incoming = data.overrides[itemId];
        if (mode === 'merge') {
          const existing = (await txGet(STORE_OVERRIDES, itemId)) || {
            itemId,
            photos: [],
            notes: []
          };
          const photoIds = new Set((existing.photos || []).map((p) => p.id));
          const mergedPhotos = [...(existing.photos || [])];
          (incoming.photos || []).forEach((p) => {
            if (!photoIds.has(p.id)) mergedPhotos.push(p);
          });
          const noteIds = new Set((existing.notes || []).map((n) => n.id));
          const mergedNotes = [...(existing.notes || [])];
          (incoming.notes || []).forEach((n) => {
            if (!noteIds.has(n.id)) mergedNotes.push(n);
          });
          const merged = {
            ...existing,
            itemId,
            photos: mergedPhotos,
            notes: mergedNotes
          };
          if (incoming.editedTitle !== undefined) merged.editedTitle = incoming.editedTitle;
          if (incoming.editedSummary !== undefined) merged.editedSummary = incoming.editedSummary;
          if (incoming.editedDetails !== undefined) merged.editedDetails = incoming.editedDetails;
          await txPut(STORE_OVERRIDES, merged);
        } else {
          await txPut(STORE_OVERRIDES, incoming);
        }
      }
    }
    if (Array.isArray(data.customItems)) {
      for (const ci of data.customItems) {
        await txPut(STORE_CUSTOM_ITEMS, ci);
      }
    }
    if (data.passcode && mode === 'replace') {
      await savePasscode(String(data.passcode));
    }
    return loadAllData();
  }

  window.ManualDB = {
    compressImageFile,
    loadAllData,
    saveItemOverride,
    saveCustomItem,
    deleteCustomItem,
    saveChecks,
    savePasscode,
    exportBackupJSON,
    importBackupJSON
  };
})();
