// ラーメンエース バイトマニュアル メインロジック

(function () {
  const DEFAULT_VIEW_PASSWORD = 'ace1800';
  const VIEW_AUTH_STORAGE_KEY = 'ramenAceViewAuthHash';

  const DEFAULT_SEASONINGS = [
    '爪楊枝', 'お酢', '一味', '醤油',
    '箸', 'コショウ', 'カレー粉', '青のり'
  ];

  const DEFAULT_YASAI_TIMER = [
    { time: '2:00', desc: '残り2:00から\n茹で始め' },
    { time: '0:30', desc: '余りヤサイ投入\n2〜3秒温め湯切り' },
    { time: '0:00', desc: '青いかごへ\n移して完了！' }
  ];

  const DEFAULT_CALL_ORDER = {
    steps: ['① 普通ラーメン（1〜4順）', '② 汁なし', '③ つけめん'],
    sub: '次のコール合図：店長が最後のトッピングを入れている時（目安順：ヤサイ → チャーシュー → ニンニク → アブラ → カラメ）'
  };

  const DEFAULT_TOPPING_BOXES = [
    { k: '🥚 生たまご', v: '割らずに深皿2個重ねの中へ' },
    { k: '🌶 生唐辛子・生姜', v: '小皿（唐辛子＝匙1／生姜＝レンゲ3/4）' },
    { k: '🧀 魚粉・粉チーズ', v: '深皿でグラム計量（汁なし時は要確認）' },
    { k: '🍜 汁なし黄身', v: '黄身分離→ガスバーナーへ（2個〜は小皿分け）' },
    { k: '🧊 つけめん', v: '専用丼を冷水へ＋ごま・ゆず果汁を水切りへ' },
    { k: '📍 置き場所', v: '店長がチャーシュー切った後の容器の上' }
  ];

  const state = {
    activeSectionId: 'open',
    searchQuery: '',
    editMode: false,
    passcode: '1800',
    checks: {},
    overrides: {},
    customItems: [],
    itemOrders: {},
    viewPasswordHash: null,
    githubConfig: { repo: 'geru4te/ramen-ace-manual', branch: 'main', token: '' },
    isPublishing: false,
    // モーダル用の一時状態
    photoTargetItemId: null,
    pendingPhotoDataUrl: null,
    noteTargetItemId: null,
    editingNoteId: null,
    editTextTargetItemId: null,
    visualTarget: null,
    customItemTarget: null
  };

  // DOM 参照
  const el = {
    main: document.getElementById('mainContent'),
    bottomNav: document.getElementById('bottomNav'),
    searchInput: document.getElementById('searchInput'),
    btnClearSearch: document.getElementById('btnClearSearch'),
    btnEditToggle: document.getElementById('btnEditToggle'),
    editModeBanner: document.getElementById('editModeBanner'),
    btnQuickPublish: document.getElementById('btnQuickPublish'),
    btnLockNow: document.getElementById('btnLockNow'),
    btnSettings: document.getElementById('btnSettings'),
    // Modals
    lightboxModal: document.getElementById('lightboxModal'),
    lightboxImg: document.getElementById('lightboxImg'),
    lightboxCaption: document.getElementById('lightboxCaption'),
    passcodeModal: document.getElementById('passcodeModal'),
    passcodeForm: document.getElementById('passcodeForm'),
    passcodeInput: document.getElementById('passcodeInput'),
    passcodeError: document.getElementById('passcodeError'),
    photoModal: document.getElementById('photoModal'),
    photoTargetTitle: document.getElementById('photoTargetTitle'),
    photoForm: document.getElementById('photoForm'),
    photoFileInput: document.getElementById('photoFileInput'),
    photoPreviewWrap: document.getElementById('photoPreviewWrap'),
    photoPreviewImg: document.getElementById('photoPreviewImg'),
    photoSizeInfo: document.getElementById('photoSizeInfo'),
    photoCaptionInput: document.getElementById('photoCaptionInput'),
    btnSavePhoto: document.getElementById('btnSavePhoto'),
    noteModal: document.getElementById('noteModal'),
    noteModalTitle: document.getElementById('noteModalTitle'),
    noteTargetTitle: document.getElementById('noteTargetTitle'),
    noteForm: document.getElementById('noteForm'),
    noteTextInput: document.getElementById('noteTextInput'),
    editItemModal: document.getElementById('editItemModal'),
    editItemForm: document.getElementById('editItemForm'),
    editItemTitleInput: document.getElementById('editItemTitleInput'),
    editItemSummaryInput: document.getElementById('editItemSummaryInput'),
    editItemDetailsInput: document.getElementById('editItemDetailsInput'),
    btnResetItemText: document.getElementById('btnResetItemText'),
    visualModal: document.getElementById('visualModal'),
    visualModalTitle: document.getElementById('visualModalTitle'),
    visualModalDesc: document.getElementById('visualModalDesc'),
    visualForm: document.getElementById('visualForm'),
    visualEditorBody: document.getElementById('visualEditorBody'),
    btnAddVisualRow: document.getElementById('btnAddVisualRow'),
    btnResetVisual: document.getElementById('btnResetVisual'),
    customItemModal: document.getElementById('customItemModal'),
    customItemGroupTitle: document.getElementById('customItemGroupTitle'),
    customItemForm: document.getElementById('customItemForm'),
    customTitleInput: document.getElementById('customTitleInput'),
    customSummaryInput: document.getElementById('customSummaryInput'),
    customDetailsInput: document.getElementById('customDetailsInput'),
    settingsModal: document.getElementById('settingsModal'),
    githubConfigForm: document.getElementById('githubConfigForm'),
    ghRepoInput: document.getElementById('ghRepoInput'),
    ghBranchInput: document.getElementById('ghBranchInput'),
    ghTokenInput: document.getElementById('ghTokenInput'),
    ghTokenStatus: document.getElementById('ghTokenStatus'),
    btnClearGhToken: document.getElementById('btnClearGhToken'),
    btnPublishGitHub: document.getElementById('btnPublishGitHub'),
    btnForceSyncShared: document.getElementById('btnForceSyncShared'),
    btnExportJson: document.getElementById('btnExportJson'),
    importMergeInput: document.getElementById('importMergeInput'),
    importReplaceInput: document.getElementById('importReplaceInput'),
    changePasscodeForm: document.getElementById('changePasscodeForm'),
    newPasscodeInput: document.getElementById('newPasscodeInput'),
    toast: document.getElementById('toast'),
    viewLockScreen: document.getElementById('viewLockScreen'),
    viewLockForm: document.getElementById('viewLockForm'),
    viewLockInput: document.getElementById('viewLockInput'),
    viewLockError: document.getElementById('viewLockError'),
    changeViewPasswordForm: document.getElementById('changeViewPasswordForm'),
    newViewPasswordInput: document.getElementById('newViewPasswordInput'),
    btnViewLogout: document.getElementById('btnViewLogout')
  };

  let toastTimer = null;

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 2600);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function openModal(modalEl) {
    modalEl.classList.remove('hidden');
  }

  function closeModal(modalEl) {
    modalEl.classList.add('hidden');
  }

  function getGroupItems(sectionId, group) {
    const extras = state.customItems.filter(
      (ci) => ci.sectionId === sectionId && ci.groupId === group.id
    );
    const combined = [...group.items, ...extras];
    const orderKey = `${sectionId}:${group.id}`;
    const order = state.itemOrders && state.itemOrders[orderKey];
    if (!Array.isArray(order) || !order.length) return combined;
    const rank = new Map();
    order.forEach((id, idx) => rank.set(id, idx));
    return combined
      .map((item, idx) => ({ item, idx, r: rank.has(item.id) ? rank.get(item.id) : 10000 + idx }))
      .sort((a, b) => a.r - b.r)
      .map((x) => x.item);
  }

  function findRawItemById(itemId) {
    const custom = state.customItems.find((ci) => ci.id === itemId);
    if (custom) return custom;
    for (const sec of window.MANUAL_SECTIONS) {
      for (const g of sec.groups) {
        const found = g.items.find((it) => it.id === itemId);
        if (found) return found;
      }
    }
    return null;
  }

  function getEffectiveItem(item) {
    if (item.isCustom) return item;
    const ov = state.overrides[item.id];
    if (!ov) return item;
    const hasEdit =
      ov.editedTitle !== undefined ||
      ov.editedSummary !== undefined ||
      ov.editedDetails !== undefined;
    if (!hasEdit) return item;
    return {
      ...item,
      title: ov.editedTitle !== undefined ? ov.editedTitle : item.title,
      summary: ov.editedSummary !== undefined ? ov.editedSummary : item.summary,
      details: ov.editedDetails !== undefined ? ov.editedDetails : item.details,
      isTextEdited: true
    };
  }

  function getSectionChecklistStats(section) {
    if (!section.hasChecklist) return null;
    let total = 0;
    let done = 0;
    section.groups.forEach((g) => {
      const items = getGroupItems(section.id, g);
      items.forEach((item) => {
        total += 1;
        if (state.checks[item.id]) done += 1;
      });
    });
    return { total, done };
  }

  function getSeasoningsList(itemId) {
    const ov = state.overrides[itemId];
    return ov && Array.isArray(ov.editedSeasonings) ? ov.editedSeasonings : DEFAULT_SEASONINGS;
  }

  function getYasaiTimerSteps(itemId) {
    const ov = state.overrides[itemId];
    return ov && Array.isArray(ov.editedYasaiTimer) ? ov.editedYasaiTimer : DEFAULT_YASAI_TIMER;
  }

  function getCallOrderData(itemId) {
    const ov = state.overrides[itemId];
    return ov && ov.editedCallOrder ? ov.editedCallOrder : DEFAULT_CALL_ORDER;
  }

  function getToppingBoxes(itemId) {
    const ov = state.overrides[itemId];
    if (ov && Array.isArray(ov.editedToppings)) {
      return ov.editedToppings;
    }
    return DEFAULT_TOPPING_BOXES;
  }

  function renderVisualEditBtn(type, itemId) {
    if (!state.editMode) return '';
    return `<button class="mini-link-btn" type="button" data-action="edit-visual" data-visual-type="${escapeHtml(type)}" data-item-id="${escapeHtml(itemId)}" style="background:#fff; border:1px solid var(--accent-border); border-radius:6px; padding:2px 8px; color:#7c5200; white-space:nowrap;">✏️ 図解を編集</button>`;
  }

  function renderVisualCard(type, itemId) {
    if (type === 'seasonings') {
      const list = getSeasoningsList(itemId);
      return `
        <div class="visual-card">
          <div class="visual-card-title" style="justify-content: space-between;">
            <span>📊 調味料の並び順（左 → 右）</span>
            ${renderVisualEditBtn('seasonings', itemId)}
          </div>
          <div class="seasoning-strip">
            ${list
              .map(
                (name, i) => `
              <div class="seasoning-slot">
                <span class="seasoning-num">${i + 1}</span>
                <span class="seasoning-name">${escapeHtml(name)}</span>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
    }
    if (type === 'yasai-timer') {
      const steps = getYasaiTimerSteps(itemId);
      return `
        <div class="visual-card">
          <div class="visual-card-title" style="justify-content: space-between;">
            <span>⏱ ヤサイ茹でタイムライン（麺タイマー基準）</span>
            ${renderVisualEditBtn('yasai-timer', itemId)}
          </div>
          <div class="timeline-grid" style="grid-template-columns: repeat(${Math.min(Math.max(steps.length, 1), 4)}, 1fr);">
            ${steps
              .map(
                (s) => `
              <div class="timeline-step">
                <div class="timeline-time">${escapeHtml(s.time)}</div>
                <div class="timeline-desc">${escapeHtml(s.desc).replace(/\n/g, '<br>')}</div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
    }
    if (type === 'toppings') {
      const boxes = getToppingBoxes(itemId);
      return `
        <div class="visual-card">
          <div class="visual-card-title" style="justify-content: space-between;">
            <span>🥣 トッピング・サイド準備 早見表（ヤサイが先！）</span>
            ${renderVisualEditBtn('toppings', itemId)}
          </div>
          <div class="topping-grid">
            ${boxes
              .map(
                (b) => `
              <div class="topping-box">
                <strong>${escapeHtml(b.k)}</strong>
                <span>${escapeHtml(b.v)}</span>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
    }
    if (type === 'call-order') {
      const co = getCallOrderData(itemId);
      const steps = Array.isArray(co.steps) ? co.steps : [];
      return `
        <div class="visual-card">
          <div class="visual-card-title" style="justify-content: space-between;">
            <span>📣 コール順＆盛り付けタイミング</span>
            ${renderVisualEditBtn('call-order', itemId)}
          </div>
          <div class="flow-row">
            ${steps
              .map(
                (step, idx) =>
                  `${idx > 0 ? '<span class="flow-arrow">→</span>' : ''}<span class="flow-pill ${idx > 0 ? 'highlight' : ''}">${escapeHtml(step)}</span>`
              )
              .join('')}
          </div>
          ${co.sub ? `<p class="flow-sub">${escapeHtml(co.sub)}</p>` : ''}
        </div>
      `;
    }
    return '';
  }

  function renderItemCard(rawItem, hasChecklist, sectionBadgeText, orderCtx) {
    const item = getEffectiveItem(rawItem);
    const ov = state.overrides[item.id] || { photos: [], notes: [] };
    const isChecked = hasChecklist && !!state.checks[item.id];
    const builtInPhotos = item.builtInPhotos || [];
    const userPhotos = ov.photos || [];
    const notes = ov.notes || [];

    const allPhotosHtml =
      builtInPhotos.length || userPhotos.length
        ? `
      <div class="photo-section">
        <div class="photo-grid">
          ${builtInPhotos
            .map(
              (p) => `
            <div class="photo-card">
              <span class="photo-badge">公式図</span>
              <img
                src="${escapeHtml(p.src)}"
                alt="${escapeHtml(p.caption)}"
                data-action="zoom-photo"
                data-src="${escapeHtml(p.src)}"
                data-caption="${escapeHtml(p.caption)}"
                loading="lazy"
              />
              <div class="photo-caption">${escapeHtml(p.caption)}</div>
            </div>
          `
            )
            .join('')}
          ${userPhotos
            .map(
              (p) => `
            <div class="photo-card">
              <span class="photo-badge user-badge">現場写真</span>
              ${
                state.editMode
                  ? `<button class="photo-del-btn" type="button" data-action="delete-photo" data-item-id="${escapeHtml(item.id)}" data-photo-id="${escapeHtml(p.id)}" aria-label="写真を削除">✕</button>`
                  : ''
              }
              <img
                src="${p.dataUrl}"
                alt="${escapeHtml(p.caption || '現場写真')}"
                data-action="zoom-photo"
                data-src="${p.dataUrl}"
                data-caption="${escapeHtml(p.caption || '現場から追加された写真')}"
                loading="lazy"
              />
              ${p.caption ? `<div class="photo-caption">${escapeHtml(p.caption)}</div>` : ''}
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `
        : '';

    const notesHtml = notes.length
      ? `
      <div class="notes-section">
        ${notes
          .map(
            (n) => `
          <div class="note-box">
            <div class="note-header">
              <span>📌 補足メモ</span>
              ${
                state.editMode
                  ? `<div class="note-actions">
                      <button class="mini-link-btn" type="button" data-action="edit-note" data-item-id="${escapeHtml(item.id)}" data-note-id="${escapeHtml(n.id)}">編集</button>
                      <button class="mini-link-btn danger" type="button" data-action="delete-note" data-item-id="${escapeHtml(item.id)}" data-note-id="${escapeHtml(n.id)}">削除</button>
                    </div>`
                  : ''
              }
            </div>
            <div class="note-text">${escapeHtml(n.text)}</div>
          </div>
        `
          )
          .join('')}
      </div>
    `
      : '';

    const moveBtnsHtml =
      state.editMode && orderCtx
        ? `
        <button class="edit-action-btn" type="button" data-action="move-item" data-dir="-1" data-section-id="${escapeHtml(orderCtx.sectionId)}" data-group-id="${escapeHtml(orderCtx.groupId)}" data-item-id="${escapeHtml(item.id)}" ${orderCtx.index === 0 ? 'disabled' : ''}>
          ↑ 上へ
        </button>
        <button class="edit-action-btn" type="button" data-action="move-item" data-dir="1" data-section-id="${escapeHtml(orderCtx.sectionId)}" data-group-id="${escapeHtml(orderCtx.groupId)}" data-item-id="${escapeHtml(item.id)}" ${orderCtx.index >= orderCtx.total - 1 ? 'disabled' : ''}>
          ↓ 下へ
        </button>
      `
        : '';

    const editBarHtml = state.editMode
      ? `
      <div class="item-edit-bar">
        <button class="edit-action-btn primary" type="button" data-action="edit-item-text" data-item-id="${escapeHtml(item.id)}">
          ✏️ 本文を編集
        </button>
        <button class="edit-action-btn primary" type="button" data-action="add-photo" data-item-id="${escapeHtml(item.id)}" data-item-title="${escapeHtml(item.title)}">
          📷 写真を追加
        </button>
        <button class="edit-action-btn" type="button" data-action="add-note" data-item-id="${escapeHtml(item.id)}" data-item-title="${escapeHtml(item.title)}">
          📝 補足メモを追加
        </button>
        ${moveBtnsHtml}
        ${
          item.isCustom
            ? `<button class="edit-action-btn danger" type="button" data-action="delete-custom-item" data-item-id="${escapeHtml(item.id)}">🗑 この手順を削除</button>`
            : ''
        }
      </div>
    `
      : '';

    return `
      <article class="item-card ${isChecked ? 'checked' : ''}" data-item-id="${escapeHtml(item.id)}">
        <div class="item-head">
          ${
            hasChecklist
              ? `<button class="check-btn" type="button" data-action="toggle-check" data-item-id="${escapeHtml(item.id)}" aria-label="完了チェック">${isChecked ? '✓' : ''}</button>`
              : ''
          }
          ${item.stepNo ? `<span class="step-chip">${escapeHtml(item.stepNo)}</span>` : ''}
          <div class="item-head-text">
            <h4 class="item-title">${escapeHtml(item.title)}</h4>
            <p class="item-summary">${escapeHtml(item.summary)}</p>
          </div>
        </div>
        ${
          item.details && item.details.length
            ? `<ul class="item-details">${item.details.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>`
            : ''
        }
        ${item.visualCard ? renderVisualCard(item.visualCard, item.id) : ''}
        ${allPhotosHtml}
        ${notesHtml}
        ${
          (item.tags && item.tags.length) || sectionBadgeText
            ? `<div class="tag-row">
                ${sectionBadgeText ? `<span class="tag">${escapeHtml(sectionBadgeText)}</span>` : ''}
                ${(item.tags || [])
                  .map(
                    (t) =>
                      `<span class="tag ${t === '重要' || t === '緊急' ? 'tag-important' : ''}">${escapeHtml(t)}</span>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        ${editBarHtml}
      </article>
    `;
  }

  function renderBottomNav() {
    el.bottomNav.innerHTML = window.MANUAL_SECTIONS.map((sec) => {
      const stats = getSectionChecklistStats(sec);
      const isActive = !state.searchQuery && state.activeSectionId === sec.id;
      let badgeHtml = '';
      if (stats && stats.total > 0) {
        const allDone = stats.done === stats.total;
        badgeHtml = `<span class="nav-badge ${allDone ? 'done' : ''}">${stats.done}/${stats.total}</span>`;
      }
      return `
        <button class="nav-tab ${isActive ? 'active' : ''}" type="button" data-section-id="${sec.id}">
          ${badgeHtml}
          <span class="nav-icon">${sec.icon}</span>
          <span>${escapeHtml(sec.shortTitle)}</span>
        </button>
      `;
    }).join('');
  }

  function renderHeaderState() {
    const lockIcon = el.btnEditToggle.querySelector('.lock-icon');
    const lockLabel = el.btnEditToggle.querySelector('.lock-label');
    const hasToken = !!(state.githubConfig && state.githubConfig.token);
    if (state.editMode) {
      el.btnEditToggle.classList.add('unlocked');
      lockIcon.textContent = '🔓';
      lockLabel.textContent = '編集中';
      el.editModeBanner.classList.remove('hidden');
      el.btnQuickPublish.classList.toggle('hidden', !hasToken);
      el.btnQuickPublish.disabled = state.isPublishing;
      el.btnQuickPublish.textContent = state.isPublishing ? '反映中...' : '☁️ GitHub反映';
    } else {
      el.btnEditToggle.classList.remove('unlocked');
      lockIcon.textContent = '🔒';
      lockLabel.textContent = '閲覧中';
      el.editModeBanner.classList.add('hidden');
    }
  }

  function refreshGitHubSettingsUI() {
    const cfg = state.githubConfig || { repo: 'geru4te/ramen-ace-manual', branch: 'main', token: '' };
    el.ghRepoInput.value = cfg.repo || 'geru4te/ramen-ace-manual';
    el.ghBranchInput.value = cfg.branch || 'main';
    el.ghTokenInput.value = '';
    if (cfg.token) {
      el.ghTokenStatus.textContent = `✅ トークン登録済み（末尾: ...${cfg.token.slice(-4)}）`;
      el.btnPublishGitHub.disabled = state.isPublishing;
    } else {
      el.ghTokenStatus.textContent = '未登録（登録するとスマホから直接 GitHub へ反映できます）';
      el.btnPublishGitHub.disabled = true;
    }
    el.btnPublishGitHub.textContent = state.isPublishing
      ? '⏳ GitHub へ反映中...'
      : '🚀 今の編集内容を GitHub へ公開反映する';
  }

  async function runPublishToGitHub() {
    if (state.isPublishing) return;
    if (!state.githubConfig || !state.githubConfig.token) {
      showToast('⚙️ 設定から GitHub トークンを登録してください');
      refreshGitHubSettingsUI();
      openModal(el.settingsModal);
      return;
    }
    if (!confirm('現在このスマホで編集した本文・写真・補足メモを GitHub（全員のURL）へ公開反映しますか？')) {
      return;
    }
    state.isPublishing = true;
    renderHeaderState();
    refreshGitHubSettingsUI();
    try {
      await window.ManualDB.publishToGitHub(
        state.githubConfig,
        state.overrides,
        state.customItems,
        state.itemOrders,
        state.viewPasswordHash
      );
      showToast('✅ GitHubへ公開反映しました！（約1分で全員に反映）');
      closeModal(el.settingsModal);
    } catch (err) {
      alert(err.message || 'GitHub への反映に失敗しました');
    } finally {
      state.isPublishing = false;
      renderHeaderState();
      refreshGitHubSettingsUI();
    }
  }

  function renderMain() {
    const q = state.searchQuery.trim().toLowerCase();
    if (q) {
      const results = [];
      window.MANUAL_SECTIONS.forEach((sec) => {
        sec.groups.forEach((g) => {
          getGroupItems(sec.id, g).forEach((rawItem) => {
            const item = getEffectiveItem(rawItem);
            const ov = state.overrides[item.id] || { photos: [], notes: [] };
            const haystack = [
              sec.title,
              g.title,
              item.title,
              item.summary,
              ...(item.details || []),
              ...(item.tags || []),
              ...(item.visualCard === 'toppings'
                ? getToppingBoxes(item.id).flatMap((b) => [b.k, b.v])
                : []),
              ...(item.visualCard === 'seasonings' ? getSeasoningsList(item.id) : []),
              ...(item.visualCard === 'yasai-timer'
                ? getYasaiTimerSteps(item.id).flatMap((s) => [s.time, s.desc])
                : []),
              ...(item.visualCard === 'call-order'
                ? [...(getCallOrderData(item.id).steps || []), getCallOrderData(item.id).sub || '']
                : []),
              ...(ov.notes || []).map((n) => n.text),
              ...(ov.photos || []).map((p) => p.caption || '')
            ]
              .join(' ')
              .toLowerCase();
            if (haystack.includes(q)) {
              results.push({ item: rawItem, sec });
            }
          });
        });
      });

      if (!results.length) {
        el.main.innerHTML = `
          <div class="empty-state">
            <p>「${escapeHtml(state.searchQuery)}」に一致する項目が見つかりませんでした。</p>
          </div>
        `;
        return;
      }

      el.main.innerHTML = `
        <div class="section-hero">
          <h2>🔍 検索結果（${results.length}件）</h2>
          <p>「${escapeHtml(state.searchQuery)}」を含む手順・補足メモ</p>
        </div>
        ${results.map((r) => renderItemCard(r.item, r.sec.hasChecklist, `${r.sec.icon} ${r.sec.shortTitle}`)).join('')}
      `;
      return;
    }

    const sec = window.MANUAL_SECTIONS.find((s) => s.id === state.activeSectionId) || window.MANUAL_SECTIONS[0];
    const stats = getSectionChecklistStats(sec);
    const pct = stats && stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;

    const progressHtml = stats
      ? `
      <div class="progress-box">
        <div class="progress-row">
          <span>チェック進捗：${stats.done} / ${stats.total} 完了（${pct}%）</span>
          <button class="reset-check-btn" type="button" data-action="reset-section-checks" data-section-id="${sec.id}">すべてリセット</button>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${stats.done === stats.total && stats.total > 0 ? 'done' : ''}" style="width: ${pct}%"></div>
        </div>
      </div>
    `
      : '';

    const groupsHtml = sec.groups
      .map((g) => {
        const items = getGroupItems(sec.id, g);
        return `
          <section class="group-block">
            <div class="group-header">
              <h3 class="group-title">
                <span>${escapeHtml(g.title)}</span>
                ${g.badge ? `<span class="group-badge">${escapeHtml(g.badge)}</span>` : ''}
              </h3>
            </div>
            ${items
              .map((item, idx) =>
                renderItemCard(item, sec.hasChecklist, '', {
                  sectionId: sec.id,
                  groupId: g.id,
                  index: idx,
                  total: items.length
                })
              )
              .join('')}
            ${
              state.editMode
                ? `<button class="add-custom-item-btn" type="button" data-action="open-custom-item" data-section-id="${sec.id}" data-group-id="${g.id}" data-group-title="${escapeHtml(g.title)}">＋ このグループに新しい手順を追加</button>`
                : ''
            }
          </section>
        `;
      })
      .join('');

    el.main.innerHTML = `
      <div class="section-hero">
        <div class="section-hero-top">
          <div>
            <h2>${sec.icon} ${escapeHtml(sec.title)}</h2>
            <p>${escapeHtml(sec.subtitle)}</p>
          </div>
        </div>
        ${progressHtml}
      </div>
      ${groupsHtml}
    `;
  }

  function renderAll() {
    renderHeaderState();
    renderBottomNav();
    renderMain();
  }

  // イベント設定
  function bindEvents() {
    // タブ切替
    el.bottomNav.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-section-id]');
      if (!btn) return;
      state.activeSectionId = btn.dataset.sectionId;
      state.searchQuery = '';
      el.searchInput.value = '';
      el.btnClearSearch.classList.add('hidden');
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // 検索
    el.searchInput.addEventListener('input', () => {
      state.searchQuery = el.searchInput.value;
      el.btnClearSearch.classList.toggle('hidden', !state.searchQuery);
      renderAll();
    });

    el.btnClearSearch.addEventListener('click', () => {
      state.searchQuery = '';
      el.searchInput.value = '';
      el.btnClearSearch.classList.add('hidden');
      renderAll();
    });

    // 編集モードロック切替
    el.btnEditToggle.addEventListener('click', () => {
      if (state.editMode) {
        state.editMode = false;
        renderAll();
        showToast('🔒 閲覧モードに戻しました');
      } else {
        el.passcodeInput.value = '';
        el.passcodeError.classList.add('hidden');
        openModal(el.passcodeModal);
        setTimeout(() => el.passcodeInput.focus(), 100);
      }
    });

    el.btnLockNow.addEventListener('click', () => {
      state.editMode = false;
      renderAll();
      showToast('🔒 編集モードをロックしました');
    });

    el.passcodeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (el.passcodeInput.value.trim() === state.passcode) {
        state.editMode = true;
        closeModal(el.passcodeModal);
        renderAll();
        showToast('🔓 編集モードを解除しました');
      } else {
        el.passcodeError.classList.remove('hidden');
        el.passcodeInput.select();
      }
    });

    // 設定モーダル
    el.btnSettings.addEventListener('click', () => {
      el.newPasscodeInput.value = '';
      refreshGitHubSettingsUI();
      openModal(el.settingsModal);
    });

    // GitHub 公開設定の保存
    el.githubConfigForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const repo = el.ghRepoInput.value.trim();
      const branch = el.ghBranchInput.value.trim() || 'main';
      const enteredToken = el.ghTokenInput.value.trim();
      const token = enteredToken || (state.githubConfig ? state.githubConfig.token : '');
      state.githubConfig = { repo, branch, token };
      await window.ManualDB.saveGitHubConfig(state.githubConfig);
      refreshGitHubSettingsUI();
      renderHeaderState();
      showToast('☁️ GitHub 設定を保存しました');
    });

    // GitHub トークン削除
    el.btnClearGhToken.addEventListener('click', async () => {
      if (!confirm('このスマホに保存されている GitHub トークンを削除しますか？')) return;
      state.githubConfig = {
        ...(state.githubConfig || { repo: 'geru4te/ramen-ace-manual', branch: 'main' }),
        token: ''
      };
      await window.ManualDB.saveGitHubConfig(state.githubConfig);
      refreshGitHubSettingsUI();
      renderHeaderState();
      showToast('トークンを削除しました');
    });

    // GitHub へ直接公開反映
    el.btnPublishGitHub.addEventListener('click', runPublishToGitHub);
    el.btnQuickPublish.addEventListener('click', runPublishToGitHub);

    // GitHub の最新 shared-data.json を強制再読み込み
    el.btnForceSyncShared.addEventListener('click', async () => {
      if (!confirm('GitHub 上の最新公開データを読み込みますか？（未反映のローカル編集は上書きされます）')) return;
      try {
        const res = await window.ManualDB.syncFromSharedJson(true);
        if (res.synced && res.data) {
          state.overrides = res.data.overrides;
          state.customItems = res.data.customItems;
          state.itemOrders = res.data.itemOrders || {};
          renderAll();
          closeModal(el.settingsModal);
          showToast('🔄 最新データを読み込みました');
        } else {
          showToast('まだ公開データがありません');
        }
      } catch (err) {
        alert('最新データの読み込みに失敗しました（通信環境を確認してください）');
      }
    });

    // モーダル閉じる共通
    document.addEventListener('click', (e) => {
      const closeTarget = e.target.closest('[data-close]');
      if (!closeTarget) return;
      const modalId = closeTarget.dataset.close;
      const modalEl = document.getElementById(modalId);
      if (modalEl) closeModal(modalEl);
    });

    // メイン領域の委譲イベント
    el.main.addEventListener('click', async (e) => {
      const target = e.target.closest('[data-action]');
      if (!target) return;
      const action = target.dataset.action;

      if (action === 'toggle-check') {
        const itemId = target.dataset.itemId;
        state.checks[itemId] = !state.checks[itemId];
        await window.ManualDB.saveChecks(state.checks);
        renderAll();
        return;
      }

      if (action === 'reset-section-checks') {
        const secId = target.dataset.sectionId;
        const sec = window.MANUAL_SECTIONS.find((s) => s.id === secId);
        if (!sec) return;
        if (!confirm(`「${sec.shortTitle}」のチェックをすべてリセットしますか？`)) return;
        sec.groups.forEach((g) => {
          getGroupItems(sec.id, g).forEach((item) => {
            delete state.checks[item.id];
          });
        });
        await window.ManualDB.saveChecks(state.checks);
        renderAll();
        showToast('チェックをリセットしました');
        return;
      }

      if (action === 'zoom-photo') {
        el.lightboxImg.src = target.dataset.src;
        el.lightboxCaption.textContent = target.dataset.caption || '';
        openModal(el.lightboxModal);
        return;
      }

      if (action === 'move-item') {
        const secId = target.dataset.sectionId;
        const groupId = target.dataset.groupId;
        const itemId = target.dataset.itemId;
        const dir = parseInt(target.dataset.dir, 10);
        const sec = window.MANUAL_SECTIONS.find((s) => s.id === secId);
        const grp = sec && sec.groups.find((g) => g.id === groupId);
        if (!grp) return;
        const items = getGroupItems(secId, grp);
        const ids = items.map((it) => it.id);
        const idx = ids.indexOf(itemId);
        const nextIdx = idx + dir;
        if (idx < 0 || nextIdx < 0 || nextIdx >= ids.length) return;
        [ids[idx], ids[nextIdx]] = [ids[nextIdx], ids[idx]];
        state.itemOrders[`${secId}:${groupId}`] = ids;
        await window.ManualDB.saveItemOrders(state.itemOrders);
        renderAll();
        return;
      }

      if (action === 'edit-visual') {
        const itemId = target.dataset.itemId;
        const type = target.dataset.visualType;
        openVisualEditor(type, itemId);
        return;
      }

      if (action === 'edit-item-text') {
        const itemId = target.dataset.itemId;
        const raw = findRawItemById(itemId);
        if (!raw) return;
        const eff = getEffectiveItem(raw);
        state.editTextTargetItemId = itemId;
        el.editItemTitleInput.value = eff.title || '';
        el.editItemSummaryInput.value = eff.summary || '';
        el.editItemDetailsInput.value = (eff.details || []).join('\n');
        el.btnResetItemText.classList.toggle('hidden', raw.isCustom || !eff.isTextEdited);
        openModal(el.editItemModal);
        setTimeout(() => el.editItemTitleInput.focus(), 100);
        return;
      }

      if (action === 'add-photo') {
        state.photoTargetItemId = target.dataset.itemId;
        state.pendingPhotoDataUrl = null;
        el.photoTargetTitle.textContent = target.dataset.itemTitle;
        el.photoFileInput.value = '';
        el.photoCaptionInput.value = '';
        el.photoPreviewWrap.classList.add('hidden');
        el.btnSavePhoto.disabled = true;
        openModal(el.photoModal);
        return;
      }

      if (action === 'delete-photo') {
        const itemId = target.dataset.itemId;
        const photoId = target.dataset.photoId;
        if (!confirm('この写真を削除しますか？')) return;
        const ov = state.overrides[itemId] || { itemId, photos: [], notes: [] };
        ov.photos = (ov.photos || []).filter((p) => p.id !== photoId);
        state.overrides[itemId] = ov;
        await window.ManualDB.saveItemOverride(ov);
        renderAll();
        showToast('写真を削除しました');
        return;
      }

      if (action === 'add-note') {
        state.noteTargetItemId = target.dataset.itemId;
        state.editingNoteId = null;
        el.noteModalTitle.textContent = '📝 補足メモを追加';
        el.noteTargetTitle.textContent = target.dataset.itemTitle;
        el.noteTextInput.value = '';
        openModal(el.noteModal);
        setTimeout(() => el.noteTextInput.focus(), 100);
        return;
      }

      if (action === 'edit-note') {
        const itemId = target.dataset.itemId;
        const noteId = target.dataset.noteId;
        const ov = state.overrides[itemId];
        const note = ov && (ov.notes || []).find((n) => n.id === noteId);
        if (!note) return;
        state.noteTargetItemId = itemId;
        state.editingNoteId = noteId;
        el.noteModalTitle.textContent = '📝 補足メモを編集';
        el.noteTargetTitle.textContent = '補足メモの内容を編集します';
        el.noteTextInput.value = note.text;
        openModal(el.noteModal);
        setTimeout(() => el.noteTextInput.focus(), 100);
        return;
      }

      if (action === 'delete-note') {
        const itemId = target.dataset.itemId;
        const noteId = target.dataset.noteId;
        if (!confirm('この補足メモを削除しますか？')) return;
        const ov = state.overrides[itemId];
        if (!ov) return;
        ov.notes = (ov.notes || []).filter((n) => n.id !== noteId);
        await window.ManualDB.saveItemOverride(ov);
        renderAll();
        showToast('補足メモを削除しました');
        return;
      }

      if (action === 'open-custom-item') {
        state.customItemTarget = {
          sectionId: target.dataset.sectionId,
          groupId: target.dataset.groupId
        };
        el.customItemGroupTitle.textContent = `追加先：${target.dataset.groupTitle}`;
        el.customTitleInput.value = '';
        el.customSummaryInput.value = '';
        el.customDetailsInput.value = '';
        openModal(el.customItemModal);
        return;
      }

      if (action === 'delete-custom-item') {
        const itemId = target.dataset.itemId;
        if (!confirm('この追加手順を削除しますか？')) return;
        await window.ManualDB.deleteCustomItem(itemId);
        state.customItems = state.customItems.filter((ci) => ci.id !== itemId);
        delete state.overrides[itemId];
        delete state.checks[itemId];
        renderAll();
        showToast('手順を削除しました');
      }
    });

    // 写真選択 → 自動リサイズ＆プレビュー
    el.photoFileInput.addEventListener('change', async () => {
      const file = el.photoFileInput.files && el.photoFileInput.files[0];
      if (!file) return;
      try {
        el.photoSizeInfo.textContent = '画像を最適化中...';
        el.photoPreviewWrap.classList.remove('hidden');
        const compressed = await window.ManualDB.compressImageFile(file, 1200, 0.82);
        state.pendingPhotoDataUrl = compressed.dataUrl;
        el.photoPreviewImg.src = compressed.dataUrl;
        el.photoSizeInfo.textContent = `最適化完了（${compressed.width}×${compressed.height} / 約${compressed.approxKB}KB）`;
        el.btnSavePhoto.disabled = false;
      } catch (err) {
        alert(err.message || '画像の処理に失敗しました');
        el.photoPreviewWrap.classList.add('hidden');
        el.btnSavePhoto.disabled = true;
      }
    });

    // 写真保存
    el.photoForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.photoTargetItemId || !state.pendingPhotoDataUrl) return;
      const itemId = state.photoTargetItemId;
      const ov = state.overrides[itemId] || { itemId, photos: [], notes: [] };
      ov.photos = ov.photos || [];
      ov.photos.push({
        id: 'photo_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        dataUrl: state.pendingPhotoDataUrl,
        caption: el.photoCaptionInput.value.trim(),
        createdAt: new Date().toISOString()
      });
      state.overrides[itemId] = ov;
      await window.ManualDB.saveItemOverride(ov);
      closeModal(el.photoModal);
      renderAll();
      showToast('📷 写真を保存しました！');
    });

    // 補足メモ保存
    el.noteForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = el.noteTextInput.value.trim();
      if (!text || !state.noteTargetItemId) return;
      const itemId = state.noteTargetItemId;
      const ov = state.overrides[itemId] || { itemId, photos: [], notes: [] };
      ov.notes = ov.notes || [];
      if (state.editingNoteId) {
        const idx = ov.notes.findIndex((n) => n.id === state.editingNoteId);
        if (idx >= 0) {
          ov.notes[idx].text = text;
          ov.notes[idx].updatedAt = new Date().toISOString();
        }
      } else {
        ov.notes.push({
          id: 'note_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          text,
          createdAt: new Date().toISOString()
        });
      }
      state.overrides[itemId] = ov;
      await window.ManualDB.saveItemOverride(ov);
      closeModal(el.noteModal);
      renderAll();
      showToast('📝 補足メモを保存しました');
    });

    // 図解カード共通エディタ
    function makeVisualRowHtml(type, data) {
      if (type === 'toppings') {
        return `
          <div class="visual-edit-row" style="background: var(--surface-soft); border: 1px solid var(--border); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 6px;">
            <div style="display: flex; gap: 6px; align-items: center;">
              <input type="text" class="ve-k" value="${escapeHtml(data.k || '')}" placeholder="項目名（例: 🥚 生たまご）" required style="flex: 1;" />
              <button type="button" class="mini-link-btn danger ve-remove" aria-label="削除" style="font-size: 14px; padding: 4px 8px;">✕</button>
            </div>
            <input type="text" class="ve-v" value="${escapeHtml(data.v || '')}" placeholder="準備内容・皿・グラム数など" required />
          </div>
        `;
      }
      if (type === 'seasonings') {
        return `
          <div class="visual-edit-row" style="background: var(--surface-soft); border: 1px solid var(--border); border-radius: 10px; padding: 8px 10px; display: flex; gap: 6px; align-items: center;">
            <input type="text" class="ve-name" value="${escapeHtml(data || '')}" placeholder="調味料名（例: 爪楊枝）" required style="flex: 1;" />
            <button type="button" class="mini-link-btn ve-up" aria-label="上へ" style="font-size: 13px; padding: 4px 6px;">↑</button>
            <button type="button" class="mini-link-btn ve-down" aria-label="下へ" style="font-size: 13px; padding: 4px 6px;">↓</button>
            <button type="button" class="mini-link-btn danger ve-remove" aria-label="削除" style="font-size: 14px; padding: 4px 6px;">✕</button>
          </div>
        `;
      }
      if (type === 'yasai-timer') {
        return `
          <div class="visual-edit-row" style="background: var(--surface-soft); border: 1px solid var(--border); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 6px;">
            <div style="display: flex; gap: 6px; align-items: center;">
              <input type="text" class="ve-time" value="${escapeHtml(data.time || '')}" placeholder="時間（例: 2:00）" required style="flex: 1;" />
              <button type="button" class="mini-link-btn danger ve-remove" aria-label="削除" style="font-size: 14px; padding: 4px 8px;">✕</button>
            </div>
            <textarea class="ve-desc" rows="2" placeholder="やること（改行可）" required>${escapeHtml(data.desc || '')}</textarea>
          </div>
        `;
      }
      return '';
    }

    function openVisualEditor(type, itemId) {
      state.visualTarget = { type, itemId };
      const ov = state.overrides[itemId] || {};
      if (type === 'toppings') {
        el.visualModalTitle.textContent = '🥣 トッピング早見表を編集';
        el.visualModalDesc.textContent = '各トッピングの名前・準備内容を書き換えたり、新しい項目を追加できます。';
        el.visualEditorBody.innerHTML = getToppingBoxes(itemId)
          .map((b) => makeVisualRowHtml('toppings', b))
          .join('');
        el.btnAddVisualRow.textContent = '＋ トッピング項目を追加';
        el.btnAddVisualRow.classList.remove('hidden');
        el.btnResetVisual.classList.toggle('hidden', !Array.isArray(ov.editedToppings));
      } else if (type === 'seasonings') {
        el.visualModalTitle.textContent = '📊 調味料の並び順を編集';
        el.visualModalDesc.textContent = '左から右への並び順を編集できます（↑↓で順番変更、項目追加・削除も可能）。';
        el.visualEditorBody.innerHTML = getSeasoningsList(itemId)
          .map((name) => makeVisualRowHtml('seasonings', name))
          .join('');
        el.btnAddVisualRow.textContent = '＋ 調味料を追加';
        el.btnAddVisualRow.classList.remove('hidden');
        el.btnResetVisual.classList.toggle('hidden', !Array.isArray(ov.editedSeasonings));
      } else if (type === 'yasai-timer') {
        el.visualModalTitle.textContent = '⏱ ヤサイ茹でタイムラインを編集';
        el.visualModalDesc.textContent = '各ステップの残り時間と作業内容を編集できます。';
        el.visualEditorBody.innerHTML = getYasaiTimerSteps(itemId)
          .map((s) => makeVisualRowHtml('yasai-timer', s))
          .join('');
        el.btnAddVisualRow.textContent = '＋ タイミングを追加';
        el.btnAddVisualRow.classList.remove('hidden');
        el.btnResetVisual.classList.toggle('hidden', !Array.isArray(ov.editedYasaiTimer));
      } else if (type === 'call-order') {
        const co = getCallOrderData(itemId);
        el.visualModalTitle.textContent = '📣 コール順＆タイミングを編集';
        el.visualModalDesc.textContent = 'コール順（1行＝1ステップ）と下の補足テキストを編集できます。';
        el.visualEditorBody.innerHTML = `
          <div>
            <label class="field-label" for="veCallSteps">コール順（1行ごとに矢印で繋がります）</label>
            <textarea id="veCallSteps" rows="4" required>${escapeHtml((co.steps || []).join('\n'))}</textarea>
          </div>
          <div>
            <label class="field-label" for="veCallSub">次のコール合図・補足説明</label>
            <textarea id="veCallSub" rows="3">${escapeHtml(co.sub || '')}</textarea>
          </div>
        `;
        el.btnAddVisualRow.classList.add('hidden');
        el.btnResetVisual.classList.toggle('hidden', !ov.editedCallOrder);
      }
      openModal(el.visualModal);
    }

    el.visualEditorBody.addEventListener('click', (e) => {
      const row = e.target.closest('.visual-edit-row');
      if (!row) return;
      if (e.target.closest('.ve-remove')) {
        row.remove();
      } else if (e.target.closest('.ve-up') && row.previousElementSibling) {
        row.parentNode.insertBefore(row, row.previousElementSibling);
      } else if (e.target.closest('.ve-down') && row.nextElementSibling) {
        row.parentNode.insertBefore(row.nextElementSibling, row);
      }
    });

    el.btnAddVisualRow.addEventListener('click', () => {
      if (!state.visualTarget) return;
      const type = state.visualTarget.type;
      const empty = type === 'seasonings' ? '' : {};
      el.visualEditorBody.insertAdjacentHTML('beforeend', makeVisualRowHtml(type, empty));
      const last = el.visualEditorBody.lastElementChild;
      const firstInput = last && last.querySelector('input, textarea');
      if (firstInput) firstInput.focus();
    });

    el.visualForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.visualTarget) return;
      const { type, itemId } = state.visualTarget;
      const ov = state.overrides[itemId] || { itemId, photos: [], notes: [] };

      if (type === 'toppings') {
        const rows = Array.from(el.visualEditorBody.querySelectorAll('.visual-edit-row'));
        ov.editedToppings = rows
          .map((r) => ({
            k: r.querySelector('.ve-k').value.trim(),
            v: r.querySelector('.ve-v').value.trim()
          }))
          .filter((b) => b.k || b.v);
      } else if (type === 'seasonings') {
        const rows = Array.from(el.visualEditorBody.querySelectorAll('.visual-edit-row'));
        ov.editedSeasonings = rows
          .map((r) => r.querySelector('.ve-name').value.trim())
          .filter(Boolean);
      } else if (type === 'yasai-timer') {
        const rows = Array.from(el.visualEditorBody.querySelectorAll('.visual-edit-row'));
        ov.editedYasaiTimer = rows
          .map((r) => ({
            time: r.querySelector('.ve-time').value.trim(),
            desc: r.querySelector('.ve-desc').value.trim()
          }))
          .filter((s) => s.time || s.desc);
      } else if (type === 'call-order') {
        const stepsEl = document.getElementById('veCallSteps');
        const subEl = document.getElementById('veCallSub');
        ov.editedCallOrder = {
          steps: stepsEl.value
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          sub: subEl.value.trim()
        };
      }

      state.overrides[itemId] = ov;
      await window.ManualDB.saveItemOverride(ov);
      closeModal(el.visualModal);
      renderAll();
      showToast('✏️ 図解カードを保存しました');
    });

    el.btnResetVisual.addEventListener('click', async () => {
      if (!state.visualTarget) return;
      const { type, itemId } = state.visualTarget;
      if (!confirm('この図解カードを初期状態に戻しますか？')) return;
      const ov = state.overrides[itemId];
      if (ov) {
        if (type === 'toppings') delete ov.editedToppings;
        if (type === 'seasonings') delete ov.editedSeasonings;
        if (type === 'yasai-timer') delete ov.editedYasaiTimer;
        if (type === 'call-order') delete ov.editedCallOrder;
        await window.ManualDB.saveItemOverride(ov);
      }
      closeModal(el.visualModal);
      renderAll();
      showToast('図解カードを初期状態に戻しました');
    });

    // 本文テキスト編集保存
    el.editItemForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const itemId = state.editTextTargetItemId;
      if (!itemId) return;
      const title = el.editItemTitleInput.value.trim();
      const summary = el.editItemSummaryInput.value.trim();
      if (!title || !summary) return;
      const details = el.editItemDetailsInput.value
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const raw = findRawItemById(itemId);
      if (!raw) return;

      if (raw.isCustom) {
        raw.title = title;
        raw.summary = summary;
        raw.details = details;
        await window.ManualDB.saveCustomItem(raw);
      } else {
        const ov = state.overrides[itemId] || { itemId, photos: [], notes: [] };
        ov.editedTitle = title;
        ov.editedSummary = summary;
        ov.editedDetails = details;
        state.overrides[itemId] = ov;
        await window.ManualDB.saveItemOverride(ov);
      }
      closeModal(el.editItemModal);
      renderAll();
      showToast('✏️ 本文を保存しました');
    });

    // 本文テキストを初期状態に戻す
    el.btnResetItemText.addEventListener('click', async () => {
      const itemId = state.editTextTargetItemId;
      if (!itemId) return;
      if (!confirm('この項目の本文を元の文章に戻しますか？（追加した写真・補足メモは残ります）')) return;
      const ov = state.overrides[itemId];
      if (ov) {
        delete ov.editedTitle;
        delete ov.editedSummary;
        delete ov.editedDetails;
        await window.ManualDB.saveItemOverride(ov);
      }
      closeModal(el.editItemModal);
      renderAll();
      showToast('元の文章に戻しました');
    });

    // 新しい手順追加
    el.customItemForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.customItemTarget) return;
      const title = el.customTitleInput.value.trim();
      const summary = el.customSummaryInput.value.trim();
      if (!title || !summary) return;
      const details = el.customDetailsInput.value
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const newItem = {
        id: 'custom_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        sectionId: state.customItemTarget.sectionId,
        groupId: state.customItemTarget.groupId,
        title,
        summary,
        details,
        tags: ['現場追加'],
        builtInPhotos: [],
        isCustom: true
      };
      await window.ManualDB.saveCustomItem(newItem);
      state.customItems.push(newItem);
      closeModal(el.customItemModal);
      renderAll();
      showToast('➕ 新しい手順を追加しました');
    });

    // JSONエクスポート
    el.btnExportJson.addEventListener('click', async () => {
      const jsonText = await window.ManualDB.exportBackupJSON();
      const blob = new Blob([jsonText], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const d = new Date();
      const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
      a.href = url;
      a.download = `ramen-ace-manual-backup-${ymd}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('📤 バックアップJSONを書き出しました');
    });

    // JSONインポート（統合 / 上書き）
    async function handleImport(fileInput, mode) {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (mode === 'replace' && !confirm('現在の写真・補足メモを上書きして読み込みますか？')) {
        fileInput.value = '';
        return;
      }
      try {
        const text = await file.text();
        const reloaded = await window.ManualDB.importBackupJSON(text, mode);
        state.overrides = reloaded.overrides;
        state.customItems = reloaded.customItems;
        state.itemOrders = reloaded.itemOrders || {};
        state.passcode = reloaded.passcode;
        closeModal(el.settingsModal);
        renderAll();
        showToast('📥 共有データを読み込みました！');
      } catch (err) {
        alert(err.message || 'JSONの読み込みに失敗しました');
      } finally {
        fileInput.value = '';
      }
    }

    el.importMergeInput.addEventListener('change', () => handleImport(el.importMergeInput, 'merge'));
    el.importReplaceInput.addEventListener('change', () => handleImport(el.importReplaceInput, 'replace'));

    // 閲覧ロック解除フォーム
    el.viewLockForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const entered = el.viewLockInput.value.trim();
      const enteredHash = await window.ManualDB.hashText(entered);
      if (enteredHash === state.viewPasswordHash) {
        try {
          localStorage.setItem(VIEW_AUTH_STORAGE_KEY, state.viewPasswordHash);
        } catch (_) {}
        el.viewLockError.classList.add('hidden');
        el.viewLockInput.value = '';
        unlockViewScreen();
      } else {
        el.viewLockError.classList.remove('hidden');
        el.viewLockInput.select();
      }
    });

    // 閲覧パスワード変更
    el.changeViewPasswordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nextPw = el.newViewPasswordInput.value.trim();
      if (nextPw.length < 4) return;
      const nextHash = await window.ManualDB.hashText(nextPw);
      state.viewPasswordHash = nextHash;
      await window.ManualDB.saveViewPasswordHash(nextHash);
      try {
        localStorage.setItem(VIEW_AUTH_STORAGE_KEY, nextHash);
      } catch (_) {}
      el.newViewPasswordInput.value = '';
      showToast('🔐 閲覧パスワードを変更しました（全員へ適用するにはGitHub反映を押してください）');
    });

    // 閲覧ロックへ戻す
    el.btnViewLogout.addEventListener('click', () => {
      try {
        localStorage.removeItem(VIEW_AUTH_STORAGE_KEY);
      } catch (_) {}
      state.editMode = false;
      closeModal(el.settingsModal);
      lockViewScreen();
      renderHeaderState();
    });

    // パスコード変更
    el.changePasscodeForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const nextCode = el.newPasscodeInput.value.trim();
      if (nextCode.length < 4) return;
      state.passcode = nextCode;
      await window.ManualDB.savePasscode(nextCode);
      el.newPasscodeInput.value = '';
      showToast('🔑 パスコードを変更しました');
    });
  }

  function lockViewScreen() {
    document.body.classList.add('view-locked');
    el.viewLockScreen.classList.remove('hidden');
    el.viewLockError.classList.add('hidden');
    setTimeout(() => el.viewLockInput && el.viewLockInput.focus(), 100);
  }

  function unlockViewScreen() {
    document.body.classList.remove('view-locked');
    el.viewLockScreen.classList.add('hidden');
  }

  function checkViewAuth() {
    let savedHash = null;
    try {
      savedHash = localStorage.getItem(VIEW_AUTH_STORAGE_KEY);
    } catch (_) {}
    if (savedHash && savedHash === state.viewPasswordHash) {
      unlockViewScreen();
    } else {
      lockViewScreen();
    }
  }

  // 初期化
  async function init() {
    try {
      const data = await window.ManualDB.loadAllData();
      state.overrides = data.overrides;
      state.customItems = data.customItems;
      state.itemOrders = data.itemOrders || {};
      state.checks = data.checks;
      state.passcode = data.passcode;
      state.githubConfig = data.githubConfig;
      state.viewPasswordHash = data.viewPasswordHash || (await window.ManualDB.hashText(DEFAULT_VIEW_PASSWORD));
    } catch (err) {
      console.warn('IndexedDB初期化エラー（メモリのみで続行）:', err);
      state.viewPasswordHash = await window.ManualDB.hashText(DEFAULT_VIEW_PASSWORD);
    }
    bindEvents();
    checkViewAuth();
    renderAll();

    // バックグラウンドで GitHub 上の最新 shared-data.json を確認・自動同期
    try {
      const syncRes = await window.ManualDB.syncFromSharedJson(false);
      if (syncRes.synced && syncRes.data) {
        state.overrides = syncRes.data.overrides;
        state.customItems = syncRes.data.customItems;
        state.itemOrders = syncRes.data.itemOrders || {};
        if (syncRes.data.viewPasswordHash) {
          state.viewPasswordHash = syncRes.data.viewPasswordHash;
          checkViewAuth();
        }
        renderAll();
        showToast('🔄 最新のマニュアル内容に更新しました');
      }
    } catch (err) {
      // オフライン時やローカル直開き時は静かに無視
    }
  }

  init();
})();
