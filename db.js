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
    const [overridesArr, customItemsArr, checksObj, passcodeObj, ghConfigObj, lastSyncObj, itemOrdersObj, viewPwHashObj] = await Promise.all([
      txGetAll(STORE_OVERRIDES),
      txGetAll(STORE_CUSTOM_ITEMS),
      txGet(STORE_STATE, 'checks'),
      txGet(STORE_STATE, 'passcode'),
      txGet(STORE_STATE, 'githubConfig'),
      txGet(STORE_STATE, 'lastSharedSyncAt'),
      txGet(STORE_STATE, 'itemOrders'),
      txGet(STORE_STATE, 'viewPasswordHash')
    ]);
    const overrides = {};
    overridesArr.forEach((o) => {
      overrides[o.itemId] = o;
    });
    return {
      overrides,
      customItems: customItemsArr,
      checks: checksObj ? checksObj.value : {},
      passcode: passcodeObj ? passcodeObj.value : '1800',
      githubConfig: ghConfigObj
        ? ghConfigObj.value
        : { repo: 'geru4te/ramen-ace-manual', branch: 'main', token: '' },
      lastSharedSyncAt: lastSyncObj ? lastSyncObj.value : null,
      itemOrders: itemOrdersObj ? itemOrdersObj.value : {},
      viewPasswordHash: viewPwHashObj ? viewPwHashObj.value : null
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

  async function saveGitHubConfig(config) {
    return txPut(STORE_STATE, { key: 'githubConfig', value: config });
  }

  async function saveLastSharedSyncAt(ts) {
    return txPut(STORE_STATE, { key: 'lastSharedSyncAt', value: ts });
  }

  async function saveItemOrders(ordersMap) {
    return txPut(STORE_STATE, { key: 'itemOrders', value: ordersMap || {} });
  }

  async function saveViewPasswordHash(hashStr) {
    return txPut(STORE_STATE, { key: 'viewPasswordHash', value: hashStr || null });
  }

  // SHA-256 ハッシュ計算（file:// など非HTTPS環境向けフォールバック付き）
  async function hashText(text) {
    const input = 'ramen-ace-v1:' + String(text || '');
    if (window.crypto && window.crypto.subtle) {
      const buf = new TextEncoder().encode(input);
      const digest = await window.crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    let h = 2166136261;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'fnv_' + (h >>> 0).toString(16);
  }

  // 日本語・大容量画像でも安全に UTF-8 → Base64 変換
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  // 公開中の shared-data.json を取得してローカルへ反映
  async function syncFromSharedJson(force = false) {
    const res = await fetch(`./shared-data.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return { synced: false };
    const remote = await res.json();
    if (!remote || remote.app !== 'ramen-ace-manual' || !remote.updatedAt) {
      return { synced: false };
    }
    const lastSyncObj = await txGet(STORE_STATE, 'lastSharedSyncAt');
    const lastSyncAt = lastSyncObj ? lastSyncObj.value : null;
    if (!force && lastSyncAt && lastSyncAt >= remote.updatedAt) {
      return { synced: false };
    }
    await txClear(STORE_OVERRIDES);
    await txClear(STORE_CUSTOM_ITEMS);
    if (remote.overrides && typeof remote.overrides === 'object') {
      for (const itemId of Object.keys(remote.overrides)) {
        await txPut(STORE_OVERRIDES, remote.overrides[itemId]);
      }
    }
    if (Array.isArray(remote.customItems)) {
      for (const ci of remote.customItems) {
        await txPut(STORE_CUSTOM_ITEMS, ci);
      }
    }
    if (remote.itemOrders && typeof remote.itemOrders === 'object') {
      await saveItemOrders(remote.itemOrders);
    }
    if (remote.viewPasswordHash) {
      await saveViewPasswordHash(remote.viewPasswordHash);
    }
    await saveLastSharedSyncAt(remote.updatedAt);
    const data = await loadAllData();
    return { synced: true, updatedAt: remote.updatedAt, data };
  }

  // 現在のローカル編集内容（本文編集・写真・補足メモ・追加手順・並び順・閲覧パスワードハッシュ）を GitHub の shared-data.json へ直接公開
  async function publishToGitHub(config, overrides, customItems, itemOrders, viewPasswordHash) {
    const repo = (config && config.repo ? config.repo : '').trim();
    const branch = (config && config.branch ? config.branch : 'main').trim() || 'main';
    const token = (config && config.token ? config.token : '').trim();
    if (!repo || !token) {
      throw new Error('設定画面（⚙️）から GitHub トークンを登録してください。');
    }

    const apiBase = `https://api.github.com/repos/${repo}/contents/shared-data.json`;
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28'
    };

    // 既存ファイルの sha を取得（なければ新規作成）
    let sha = null;
    const getRes = await fetch(`${apiBase}?ref=${encodeURIComponent(branch)}&t=${Date.now()}`, {
      method: 'GET',
      headers
    });
    if (getRes.ok) {
      const getJson = await getRes.json();
      sha = getJson.sha || null;
    } else if (getRes.status === 401 || getRes.status === 403) {
      throw new Error('GitHub トークンの認証または権限（Contents: Read and write）を確認してください。');
    } else if (getRes.status !== 404) {
      throw new Error(`GitHub からの取得に失敗しました (HTTP ${getRes.status})`);
    }

    const nowIso = new Date().toISOString();
    const payloadObj = {
      app: 'ramen-ace-manual',
      version: 1,
      updatedAt: nowIso,
      overrides: overrides || {},
      customItems: customItems || [],
      itemOrders: itemOrders || {},
      viewPasswordHash: viewPasswordHash || null
    };
    const jsonString = JSON.stringify(payloadObj, null, 2);
    const body = {
      message: `スマホからマニュアル内容を更新 (${nowIso.slice(0, 16).replace('T', ' ')})`,
      content: utf8ToBase64(jsonString),
      branch
    };
    if (sha) body.sha = sha;

    const putRes = await fetch(apiBase, {
      method: 'PUT',
      headers: {
        ...headers,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    if (!putRes.ok) {
      let detail = `HTTP ${putRes.status}`;
      try {
        const errJson = await putRes.json();
        if (errJson && errJson.message) detail = errJson.message;
      } catch (_) {}
      throw new Error(`GitHub への反映に失敗しました：${detail}`);
    }

    const result = await putRes.json();
    await saveLastSharedSyncAt(nowIso);
    return {
      updatedAt: nowIso,
      commitUrl: result && result.commit ? result.commit.html_url : ''
    };
  }

  async function exportBackupJSON() {
    const all = await loadAllData();
    const payload = {
      app: 'ramen-ace-manual',
      version: 1,
      exportedAt: new Date().toISOString(),
      overrides: all.overrides,
      customItems: all.customItems,
      itemOrders: all.itemOrders,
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
          if (incoming.editedToppings !== undefined) merged.editedToppings = incoming.editedToppings;
          if (incoming.editedSeasonings !== undefined) merged.editedSeasonings = incoming.editedSeasonings;
          if (incoming.editedYasaiTimer !== undefined) merged.editedYasaiTimer = incoming.editedYasaiTimer;
          if (incoming.editedCallOrder !== undefined) merged.editedCallOrder = incoming.editedCallOrder;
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
    if (data.itemOrders && typeof data.itemOrders === 'object') {
      await saveItemOrders(data.itemOrders);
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
    saveGitHubConfig,
    saveItemOrders,
    saveViewPasswordHash,
    hashText,
    syncFromSharedJson,
    publishToGitHub,
    exportBackupJSON,
    importBackupJSON
  };
})();
