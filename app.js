(() => {
  'use strict';

  const DEFAULT_MODE_ORDER = ['烽火地带', '黑潮爆破', '高操控方案', '全面战场'];
  const categoryCorrections = {
    'SVD': '射手步枪', 'Marlin杠杆步枪': '射手步枪', '杠杆式步枪': '射手步枪', '杠杆': '射手步枪'
  };
  const modeDescriptions = {
    '烽火地带': '全枪械方案',
    '黑潮爆破': '黑潮爆破',
    '高操控方案': '猛攻 · 高操控',
    '全面战场': '全面战场'
  };
  const modeTotals = new Map();
  const grid = document.getElementById('build-grid');
  const tableFilter = document.getElementById('table-filter');
  const modeTabs = document.getElementById('mode-tabs');
  const sourcePicker = document.getElementById('source-picker-trigger');
  const searchInput = document.getElementById('search-input');
  const categoryFilter = document.getElementById('category-filter');
  const tierFilter = document.getElementById('tier-filter');
  const budgetFilter = document.getElementById('budget-filter');
  const sortFilter = document.getElementById('sort-filter');
  const favoriteFilter = document.getElementById('favorites-filter');
  const recentFilter = document.getElementById('recent-filter');
  const resultSummary = document.getElementById('results-summary');
  const compareBar = document.getElementById('compare-bar');
  const compareCount = document.getElementById('compare-count');
  const compareOpen = document.getElementById('compare-open');
  const compareClear = document.getElementById('compare-clear');
  const compareDialog = document.getElementById('compare-dialog');
  const compareContent = document.getElementById('compare-content');
  const emptyState = document.getElementById('empty-state');
  const toast = document.getElementById('toast');

  const configuredApiBase = document.querySelector('meta[name="ikiviy-api-base"]')?.content.trim();
  const API_BASE = configuredApiBase ? configuredApiBase.replace(/\/$/, '') : location.origin;
  const apiUrl = path => new URL(path, API_BASE).href;
  const initialPageParam = new URL(location.href).searchParams.get('page');
  const armoryRouteActive = !['maps', 'market', 'archive', 'tactics'].includes(initialPageParam) || new URLSearchParams(location.hash.slice(1)).has('build');
  let armoryActive = armoryRouteActive;
  let armoryInitialized = false;
  let armoryInitPromise = null;
  let armoryInitGeneration = 0;
  let featuredDisplayInitialized = false;
  async function fetchWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      window.clearTimeout(timer);
    }
  }
  const selectLabels = new Map([
    [tableFilter, document.getElementById('source-picker-label')],
    [categoryFilter, document.querySelector('#category-select-wrap [data-current]')],
    [tierFilter, document.querySelector('#tier-select-wrap [data-current]')],
    [budgetFilter, document.querySelector('#budget-select-wrap [data-current]')],
    [sortFilter, document.querySelector('#sort-select-wrap [data-current]')]
  ]);
  const selectTriggers = new Map([
    [tableFilter, sourcePicker],
    [categoryFilter, document.querySelector('#category-select-wrap .custom-select-trigger')],
    [tierFilter, document.querySelector('#tier-select-wrap .custom-select-trigger')],
    [budgetFilter, document.querySelector('#budget-select-wrap .custom-select-trigger')],
    [sortFilter, document.querySelector('#sort-select-wrap .custom-select-trigger')]
  ]);
  const importPanel = document.querySelector('.import-panel');
  const personalTools = document.querySelector('.personal-tools');
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointer = matchMedia('(pointer: coarse)');
  const syncPageMotion = () => document.documentElement.classList.toggle('page-hidden', document.hidden);
  syncPageMotion();
  document.addEventListener('visibilitychange', syncPageMotion);
  let themeChoice = readStored('ikiviy-theme-choice', 'system');

  function applyTheme(choice = themeChoice) {
    themeChoice = choice;
    document.documentElement.dataset.theme = choice === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : choice;
    const button = document.getElementById('theme-toggle');
    const dark = choice === 'dark' || (choice === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    button?.setAttribute('aria-pressed', String(dark));
    button?.setAttribute('aria-label', dark ? '切换至浅色主题' : '切换至深色主题');
    document.querySelector('meta[name="theme-color"]').content = dark ? '#101114' : '#f5f5f6';
    if (button) {
      button.querySelector('span').textContent = choice === 'system' ? '系统' : dark ? '深色' : '浅色';
      button.querySelector('svg').innerHTML = dark
        ? '<path d="M20.2 15.3A8.5 8.5 0 0 1 8.7 3.8 8.5 8.5 0 1 0 20.2 15.3Z"/>'
        : '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>';
    }
    try { localStorage.setItem('ikiviy-theme-choice', JSON.stringify(choice)); } catch (_) { /* storage may be unavailable */ }
  }

  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    applyTheme(themeChoice === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'light' : 'dark') : themeChoice === 'dark' ? 'light' : 'dark');
  });
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (themeChoice === 'system') applyTheme(); });

  const selectPopover = document.createElement('div');
  selectPopover.id = 'select-popover';
  selectPopover.className = 'custom-select-menu';
  selectPopover.setAttribute('role', 'listbox');
  selectPopover.hidden = true;
  document.body.appendChild(selectPopover);
  let activeSelect = null;
  let activeVariant = null;

  let allBuilds = [];
  let weaponImages = {};
  let showcaseAssets = [];
  let tables = [];
  let tableId = '';
  let mode = '';
  let searchQuery = '';
  let onlyFavorites = false;
  let onlyRecent = false;
  const storedFavorites = readStored('delta-build-favorites', []);
  let favoriteGroups = new Set(Array.isArray(storedFavorites) ? storedFavorites.filter(key => typeof key === 'string' && key.length <= 512) : []);
  const storedRecents = readStored('delta-recent-builds', []);
  let recentBuilds = Array.isArray(storedRecents) ? storedRecents.filter(item => item && typeof item.tableId === 'string' && typeof item.buildId === 'string').slice(0, 20).map(item => ({
    tableId: item.tableId.slice(0, 128), buildId: item.buildId.slice(0, 256),
    weapon: typeof item.weapon === 'string' ? item.weapon.slice(0, 128) : '',
    mode: typeof item.mode === 'string' ? item.mode.slice(0, 128) : '',
    copiedAt: Number.isFinite(item.copiedAt) ? item.copiedAt : 0
  })) : [];
  let selectedBuilds = new Map();
  const compareKeys = new Set();
  const buildCache = new Map();
  let visibleGroups = new Map();
  let toastTimer;
  let rotationTimer = null;
  let rotationPaused = false;
  let tableRequest = 0;
  const favoriteRemovalTimers = new Map();
  let tableLoaded = false;
  let showcaseAssetsPromise = null;
  let revealObserver;
  let cardMotionObserver;
  let heroObserver;

  const categoryLabels = {
    '突击步枪': '突击步枪', '冲锋枪': '冲锋枪', '战斗步枪': '战斗步枪', '射手步枪': '射手步枪',
    '机枪': '机枪', '狙击枪': '狙击枪', '霰弹枪': '霰弹枪', '手枪': '手枪', '弓弩': '弓弩', '其他': '其他', '步枪': '步枪'
  };

  function readStored(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (_) { return fallback; }
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function groupKey(item) { return `${tableId}::${item.mode}::${item.weapon}`; }
  function compareKey(build, sourceId = tableId) { return `${sourceId}::${build.id}`; }
  function parsePrice(value) {
    const match = String(value || '').trim().match(/(?:^|[^\da-z.])(\d+(?:\.\d+)?)\s*(w|万|k)(?:$|[^a-z])/i);
    if (!match) return null;
    const number = Number(match[1]);
    return Number.isFinite(number) ? number * (match[2].toLowerCase() === 'k' ? 0.1 : 1) : null;
  }
  function recentIdSet() { return new Set(recentBuilds.filter(item => item.tableId === tableId).map(item => item.buildId)); }

  function persistRecentBuilds() {
    try { localStorage.setItem('delta-recent-builds', JSON.stringify(recentBuilds)); } catch (_) { /* Storage may be unavailable. */ }
    document.getElementById('recent-count').textContent = String(recentBuilds.filter(item => item.tableId === tableId).length);
  }

  function recordRecentBuild(build) {
    recentBuilds = [{ tableId, buildId: build.id, weapon: build.weapon, mode: build.mode, copiedAt: Date.now() }, ...recentBuilds.filter(item => !(item.tableId === tableId && item.buildId === build.id))].slice(0, 20);
    persistRecentBuilds();
    if (onlyRecent) render();
  }

  function normalizeBuild(item) {
    return {
      ...item,
      category: categoryCorrections[item.weapon] || item.category,
      tier: /^T\d+$/i.test(item.tier) ? item.tier.toUpperCase() : ''
    };
  }

  function tierMatches(build, tier) {
    return tier === 'all' || (tier === 'unrated' ? !build.tier : build.tier === tier);
  }

  function buildLabel(build) {
    return [build.style || '基础方案', build.tier || '未评级', build.price].filter(Boolean).join(' · ');
  }

  function makeGroups(items) {
    const map = new Map();
    for (const item of items) {
      const key = groupKey(item);
      if (!map.has(key)) map.set(key, { key, mode: item.mode, weapon: item.weapon, category: item.category, builds: [] });
      map.get(key).builds.push(item);
    }
    return [...map.values()];
  }

  function weaponCount(items) { return new Set(items.map(item => item.weapon)).size; }

  function getModes() {
    const available = [...new Set(allBuilds.map(build => build.mode))];
    return [...DEFAULT_MODE_ORDER.filter(name => available.includes(name)), ...available.filter(name => !DEFAULT_MODE_ORDER.includes(name))];
  }

  function updateStats() {
    document.getElementById('stat-builds').textContent = String(allBuilds.length).padStart(3, '0');
    document.getElementById('stat-weapons').textContent = String(weaponCount(allBuilds)).padStart(2, '0');
  }

  function renderTables() {
    tableFilter.innerHTML = tables.map(table => `<option value="${escapeHtml(table.id)}">${escapeHtml(table.name)}</option>`).join('');
    tableFilter.value = tableId;
    syncSelectLabel(tableFilter);
  }

  function renderModes() {
    const modes = getModes();
    modeTabs.innerHTML = modes.map(name => {
      const count = modeTotals.get(name) || 0;
      return `<button class="mode-tab" type="button" data-mode="${escapeHtml(name)}" aria-pressed="${mode === name}" aria-controls="build-grid"><span>${escapeHtml(name)}</span><small>${count}</small></button>`;
    }).join('');
    modeTabs.hidden = onlyRecent || modes.length < 2;
  }

  async function loadTable(id) {
    const table = tables.find(item => item.id === id);
    if (!table) return;
    const request = ++tableRequest;
    tableId = table.id;
    tableFilter.value = table.id;
    syncSelectLabel(tableFilter);
    tableLoaded = false;
    closeSelect();
    allBuilds = [];
    visibleGroups.clear();
    modeTotals.clear();
    modeTabs.hidden = true;
    clearGrid();
    grid.hidden = true;
    emptyState.hidden = true;
    document.getElementById('search-form').inert = true;
    grid.setAttribute('aria-busy', 'true');
    resultSummary.textContent = '正在载入所选数据表…';
    try {
      const response = await fetch(table.dataUrl);
      if (!response.ok) throw new Error('改枪码表读取失败');
      const payload = await response.json();
      const data = Array.isArray(payload) ? payload : payload.builds;
      if (request !== tableRequest) return;
      if (!Array.isArray(data) || data.some(item => !item || ['id', 'weapon', 'code', 'mode'].some(key => typeof item[key] !== 'string' || !item[key].trim())) || new Set(data.map(item => item.id)).size !== data.length) throw new Error('数据表格式无效');
      allBuilds = data.map(normalizeBuild);
      allBuilds.forEach(build => buildCache.set(compareKey(build, table.id), { ...build, tableId: table.id }));
      tableLoaded = true;
      document.querySelectorAll('[data-source-link]').forEach(link => {
        link.href = table.sourceUrl || table.dataUrl;
      });
      const modes = getModes();
      for (const name of modes) modeTotals.set(name, allBuilds.filter(item => item.mode === name).length);
      mode = modes.includes(mode) ? mode : modes[0] || '';
      searchInput.value = '';
      searchQuery = '';
      onlyFavorites = false;
      categoryFilter.value = 'all';
      tierFilter.value = 'all';
      budgetFilter.value = 'all';
      sortFilter.value = 'default';
      onlyRecent = false;
      updateStats();
      renderModes();
      render();
    } catch (_) {
      if (request !== tableRequest) return;
      allBuilds = [];
      updateStats();
      grid.setAttribute('aria-busy', 'false');
      emptyState.hidden = false;
      resultSummary.textContent = '数据表载入失败';
      emptyState.querySelector('h3').textContent = '数据表暂时无法载入';
      emptyState.querySelector('p').textContent = '请重新选择数据表或刷新页面重试。';
      document.getElementById('empty-reset').hidden = true;
    } finally {
      if (request === tableRequest) document.getElementById('search-form').inert = false;
    }
  }

  function setupFeaturedDisplay() {
    const stage = document.querySelector('.hero-stage');
    const image = stage?.querySelector('.stage-weapon');
    const caption = document.getElementById('stage-caption');
    const progress = document.getElementById('stage-progress');
    if (!stage || !image || !caption || !progress) return;
    const fallback = [
      { name: 'K416', weapon: 'K416', collection: 'TACTICAL PROFILE', src: './assets/weapons/k416.webp', layout: 'render' },
      { name: 'RM277', weapon: 'RM277', collection: 'TACTICAL PROFILE', src: './assets/weapons/rm277.webp', layout: 'render' },
      { name: 'M82', weapon: 'M82', collection: 'TACTICAL PROFILE', src: './assets/weapons/m82.webp', layout: 'render' },
      { name: '复合弓', weapon: '复合弓', collection: 'TACTICAL PROFILE', src: './assets/weapons/compound-bow.webp', layout: 'render' }
    ];
    const items = showcaseAssets.length ? showcaseAssets : fallback;
    let index = 0;
    let changeTimer;
    let stageVisible = true;
    let armoryPageActive = document.body.dataset.portalPage === 'armory';
    const pause = document.getElementById('stage-pause');
    const pauseLabel = pause?.querySelector('span');
    const paintSource = item => {
      image.src = item.src;
      image.alt = `${item.name || item.weapon || '枪械'} 枪械皮肤展示`;
      image.dataset.layout = item.layout || 'render';
      stage.setAttribute('aria-label', `${item.name || item.weapon || '枪械'} 皮肤展示`);
      stage.dataset.layout = item.layout || 'render';
      if (!document.body.dataset.portalPage || document.body.dataset.portalPage === 'armory') caption.textContent = [item.name || item.weapon, item.collection].filter(Boolean).join(' · ');
      progress.querySelectorAll('button').forEach((dot, i) => dot.setAttribute('aria-current', i === index ? 'true' : 'false'));
      const source = document.getElementById('stage-source');
      if (source) {
        source.href = item.sourceUrl || item.sourcePage || '#';
        source.hidden = !(item.sourceUrl || item.sourcePage);
        source.textContent = item.id?.startsWith('official-') ? '官方皮肤素材 ↗' : '皮肤素材来源 ↗';
      }
    };
    const paint = next => {
      clearTimeout(changeTimer);
      index = (next + items.length) % items.length;
      if (motionPreference.matches) { paintSource(items[index]); stage.classList.remove('is-changing'); return; }
      const item = items[index];
      stage.classList.add('is-changing');
      changeTimer = window.setTimeout(() => {
        paintSource(item);
        stage.classList.remove('is-changing');
      }, 180);
    };
    progress.innerHTML = items.map((item, i) => `<button type="button" aria-label="展示 ${escapeHtml(item.name || item.weapon || `第 ${i + 1} 款`)}" aria-current="${i === 0 ? 'true' : 'false'}" data-showcase-index="${i}"></button>`).join('');
    stage.querySelectorAll('[data-showcase-step]').forEach(button => button.addEventListener('click', () => paint(index + Number(button.dataset.showcaseStep))));
    progress.addEventListener('click', event => {
      const button = event.target.closest('[data-showcase-index]');
      if (button) paint(Number(button.dataset.showcaseIndex));
    });
    paintSource(items[0]);
    const rotate = () => {
      clearInterval(rotationTimer);
      rotationTimer = null;
      const stopped = motionPreference.matches || coarsePointer.matches || rotationPaused || !stageVisible || document.hidden || !armoryPageActive;
      stage.classList.toggle('is-paused', stopped);
      if (pause) pause.hidden = motionPreference.matches || coarsePointer.matches || items.length < 2;
      if (!stopped && items.length > 1) rotationTimer = window.setInterval(() => paint(index + 1), 7200);
    };
    document.addEventListener('ikiviy:pagechange', event => {
      armoryPageActive = event.detail?.page === 'armory';
      rotate();
    });
    pause?.addEventListener('click', () => {
      rotationPaused = !rotationPaused;
      pause.setAttribute('aria-pressed', String(rotationPaused));
      pause.setAttribute('aria-label', rotationPaused ? '继续自动展示' : '暂停自动展示');
      pause.querySelector('svg').innerHTML = rotationPaused ? '<path d="M3 2v8l7-4z"/>' : '<path d="M3 2h2v8H3zm4 0h2v8H7z"/>';
      if (pauseLabel) pauseLabel.textContent = rotationPaused ? '继续展示' : '暂停展示';
      rotate();
    });
    heroObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      stageVisible = entries.some(entry => entry.isIntersecting);
      rotate();
    }, { threshold: 0.15 }) : null;
    heroObserver?.observe(stage);
    rotate();
    motionPreference.addEventListener?.('change', rotate);
    coarsePointer.addEventListener?.('change', rotate);
    document.addEventListener('visibilitychange', rotate);
    stage.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || motionPreference.matches || image.dataset.layout === 'poster') return;
      const rect = stage.getBoundingClientRect();
      stage.style.setProperty('--parallax-x', `${((event.clientX - rect.left) / rect.width - .5) * 14}px`);
      stage.style.setProperty('--parallax-y', `${((event.clientY - rect.top) / rect.height - .5) * 8}px`);
    });
    stage.addEventListener('pointerleave', () => { stage.style.setProperty('--parallax-x', '0px'); stage.style.setProperty('--parallax-y', '0px'); });
  }

  function fillSelects() {
    const recentIds = recentIdSet();
    const builds = onlyRecent ? allBuilds.filter(item => recentIds.has(item.id)) : allBuilds.filter(item => item.mode === mode);
    const categories = [...new Set(builds.map(item => item.category))].sort((a, b) => a.localeCompare(b, 'zh-CN'));
    const tiers = [...new Set(builds.map(item => item.tier).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true }));
    const prevCategory = categoryFilter.value || 'all';
    const prevTier = tierFilter.value || 'all';
    categoryFilter.innerHTML = '<option value="all">全部类型</option>' + categories.map(x => `<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join('');
    const hasUnrated = builds.some(item => !item.tier);
    tierFilter.innerHTML = '<option value="all">全部评级</option>' + tiers.map(x => `<option value="${escapeHtml(x)}">${escapeHtml(x)}</option>`).join('') + (hasUnrated ? '<option value="unrated">未评级</option>' : '');
    categoryFilter.value = categories.includes(prevCategory) ? prevCategory : 'all';
    tierFilter.value = tiers.includes(prevTier) || (prevTier === 'unrated' && hasUnrated) ? prevTier : 'all';
    syncSelectLabel(categoryFilter);
    syncSelectLabel(tierFilter);
    syncSelectLabel(budgetFilter);
    syncSelectLabel(sortFilter);
  }

  function syncSelectLabel(select) {
    if (select === tableFilter) {
      const label = document.getElementById('source-picker-label');
      if (label) label.textContent = select.selectedOptions[0]?.textContent || '方案来源';
      return;
    }
    const label = selectLabels.get(select);
    if (label) label.textContent = select.selectedOptions[0]?.textContent || '';
  }

  function currentTrigger() { return activeVariant?.trigger || selectTriggers.get(activeSelect); }

  function closeSelect() {
    currentTrigger()?.setAttribute('aria-expanded', 'false');
    selectPopover.hidden = true;
    activeSelect = null;
    activeVariant = null;
  }

  function placePopover(trigger) {
    const rect = trigger.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const viewportTop = window.visualViewport?.offsetTop || 0;
    const viewportHeight = window.visualViewport?.height || innerHeight;
    const width = Math.min(Math.max(rect.width, trigger === sourcePicker ? 254 : 176), viewportWidth - 24);
    selectPopover.style.width = `${width}px`;
    selectPopover.style.left = `${Math.max(12, Math.min(rect.left, viewportWidth - width - 12))}px`;
    const maxHeight = Math.min(320, viewportHeight - 24);
    selectPopover.style.maxHeight = `${maxHeight}px`;
    const menuHeight = Math.min(selectPopover.scrollHeight + 2, maxHeight);
    const below = viewportTop + viewportHeight - rect.bottom - 19;
    const headerBottom = document.querySelector('.topbar').getBoundingClientRect().bottom;
    const above = rect.top - Math.max(viewportTop, headerBottom) - 19;
    const openBelow = below >= menuHeight || below >= above;
    const height = Math.max(40, Math.min(menuHeight, openBelow ? below : above));
    selectPopover.style.maxHeight = `${height}px`;
    selectPopover.style.top = `${Math.max(viewportTop + 12, openBelow ? rect.bottom + 7 : rect.top - height - 7)}px`;
  }

  function openSelect(select, trigger) {
    if (activeSelect === select && !selectPopover.hidden) {
      closeSelect();
      return;
    }
    if (!select.options.length) return;
    importPanel.open = false;
    closeSelect();
    activeSelect = select;
    trigger.setAttribute('aria-expanded', 'true');
    selectPopover.setAttribute('aria-label', select === tableFilter ? '选择方案来源' : trigger.querySelector('.select-caption').textContent);
    selectPopover.innerHTML = [...select.options].map(option =>
      `<button class="custom-select-option" type="button" role="option" data-value="${escapeHtml(option.value)}" aria-selected="${option.value === select.value}"><span>${escapeHtml(option.textContent)}</span>${option.value === select.value ? '<span class="option-check" aria-hidden="true">✓</span>' : ''}</button>`
    ).join('');
    selectPopover.hidden = false;
    placePopover(trigger);
  }

  function openVariant(trigger) {
    const groupKey = trigger.dataset.group;
    if (activeVariant?.groupKey === groupKey) { closeSelect(); return; }
    importPanel.open = false;
    closeSelect();
    activeVariant = { groupKey, trigger, card: trigger.closest('.build-card') };
    trigger.setAttribute('aria-expanded', 'true');
    selectPopover.setAttribute('aria-label', `${activeVariant.card.querySelector('.weapon-name').textContent} 的改装方案`);
    const builds = visibleGroups.get(groupKey)?.builds || [];
    selectPopover.innerHTML = builds.map(build => {
      const label = buildLabel(build);
      return `<button class="custom-select-option" type="button" role="option" data-build="${escapeHtml(build.id)}" aria-selected="${build.id === trigger.dataset.selected}"><span>${escapeHtml(label)}</span>${build.id === trigger.dataset.selected ? '<span class="option-check" aria-hidden="true">✓</span>' : ''}</button>`;
    }).join('');
    selectPopover.hidden = false;
    placePopover(trigger);
  }

  function updateCardBuild(card, groupKey, build) {
    if (!card || !build || !visibleGroups.get(groupKey)?.builds.some(item => item.id === build.id)) return;
    selectedBuilds.set(groupKey, build.id);
    const trigger = card.querySelector('.variant-trigger');
    if (trigger) {
      trigger.dataset.selected = build.id;
      trigger.querySelector('.variant-current').textContent = buildLabel(build);
    }
    const copy = card.querySelector('.copy-button');
    copy.dataset.copy = build.id;
    const compare = card.querySelector('[data-compare]');
    if (compare) {
      compare.dataset.compare = build.id;
      const included = compareKeys.has(compareKey(build));
      compare.setAttribute('aria-pressed', String(included));
      compare.textContent = included ? '已加入对比' : '加入对比';
    }
    const share = card.querySelector('[data-share]');
    if (share) share.dataset.share = build.id;
    resetCopyFeedback(copy);
    const code = card.querySelector('[data-code-box]');
    code.textContent = build.code;
    code.title = build.code;
    card.querySelector('[data-style-name]').textContent = build.style || '基础方案';
    const tier = card.querySelector('.pill.tier');
    if (tier) {
      tier.textContent = build.tier || '未评级';
      tier.classList.toggle('is-unrated', !build.tier);
    }
    let price = card.querySelector('.price-value');
    if (build.price && !price) {
      card.querySelector('.detail-row').insertAdjacentHTML('beforeend', '<div class="price-value"></div>');
      price = card.querySelector('.price-value');
    }
    if (price) {
      price.innerHTML = build.price ? `${escapeHtml(build.price)}<span class="price-label">改装成本</span>` : '';
      price.hidden = !build.price;
    }
    selectPopover.querySelectorAll('[data-build]').forEach(option => {
      const selected = option.dataset.build === build.id;
      option.setAttribute('aria-selected', String(selected));
      option.querySelector('.option-check')?.remove();
      if (selected) option.insertAdjacentHTML('beforeend', '<span class="option-check" aria-hidden="true">✓</span>');
    });
  }

  function syncCompareBar() {
    compareCount.textContent = String(compareKeys.size);
    compareBar.hidden = compareKeys.size === 0;
    compareOpen.disabled = compareKeys.size < 2;
    compareOpen.textContent = compareKeys.size < 2 ? '至少选择 2 套' : '查看对比';
  }

  function renderComparison() {
    compareContent.innerHTML = [...compareKeys].map(key => {
      const build = buildCache.get(key);
      if (!build) return '';
      const source = tables.find(item => item.id === build.tableId);
      return `<article class="comparison-card" data-comparison-key="${escapeHtml(key)}"><button class="comparison-remove" type="button" data-remove-compare="${escapeHtml(key)}" aria-label="移除 ${escapeHtml(build.weapon)}">移除</button><p class="eyebrow">${escapeHtml(source?.name || '方案来源')} · ${escapeHtml(build.mode)}</p><h3>${escapeHtml(build.weapon)}</h3><dl><div><dt>改装风格</dt><dd>${escapeHtml(build.style || '基础方案')}</dd></div><div><dt>评级</dt><dd>${escapeHtml(build.tier || '未评级')}</dd></div><div><dt>原表参考价</dt><dd>${escapeHtml(build.price || '未提供')}</dd></div><div><dt>改枪码</dt><dd class="comparison-code" translate="no">${escapeHtml(build.code)}</dd></div></dl><button class="build-tool-button" type="button" data-share="${escapeHtml(build.id)}" data-share-table="${escapeHtml(build.tableId)}">分享这套</button></article>`;
    }).join('');
  }

  function toggleComparison(build) {
    const key = compareKey(build);
    if (compareKeys.has(key)) compareKeys.delete(key);
    else if (compareKeys.size >= 3) { toastMessage('最多同时对比 3 套方案'); return; }
    else {
      const cached = { ...build, tableId };
      buildCache.set(key, cached);
      compareKeys.add(key);
    }
    syncCompareBar();
    grid.querySelectorAll('[data-compare]').forEach(button => {
      const included = compareKeys.has(compareKey({ id: button.dataset.compare }));
      button.setAttribute('aria-pressed', String(included));
      button.textContent = included ? '已加入对比' : '加入对比';
    });
  }

  function removeComparison(key) {
    compareKeys.delete(key);
    syncCompareBar();
    renderComparison();
    if (!compareKeys.size) {
      compareDialog.close();
      document.getElementById('armory-title').focus({ preventScroll: true });
    } else {
      render();
      requestAnimationFrame(() => (compareContent.querySelector('.comparison-remove') || document.getElementById('compare-close')).focus({ preventScroll: true }));
    }
  }

  function buildShareUrl(build, sourceId = tableId) {
    const url = new URL(location.href);
    url.hash = new URLSearchParams({ build: JSON.stringify({ t: sourceId, m: build.mode, b: build.id }) }).toString();
    return url.href;
  }

  async function shareBuild(build, sourceId = tableId) {
    if (!build) return;
    const url = buildShareUrl(build, sourceId);
    const title = `${build.weapon} · ${build.style || '改枪方案'}`;
    if (navigator.share) {
      try { await navigator.share({ title, text: `${title}（${build.mode}）`, url }); return; }
      catch (error) { if (error?.name === 'AbortError') return; }
    }
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(url);
      else {
        const area = document.createElement('textarea'); area.value = url; area.style.position = 'fixed'; area.style.opacity = '0'; document.body.appendChild(area);
        try { area.select(); if (!document.execCommand('copy')) throw new Error('Clipboard unavailable'); } finally { area.remove(); }
      }
      toastMessage('方案分享链接已复制');
    } catch (_) { toastMessage('复制链接失败，请从地址栏复制分享地址'); }
  }

  async function restoreSharedBuild() {
    const encoded = new URLSearchParams(location.hash.slice(1)).get('build');
    if (!encoded) return;
    let target;
    try { target = JSON.parse(encoded); } catch (_) { toastMessage('分享链接格式无效'); return; }
    if (!target || typeof target.t !== 'string' || typeof target.m !== 'string' || typeof target.b !== 'string') { toastMessage('分享链接缺少方案信息'); return; }
    if (!tables.some(item => item.id === target.t)) { toastMessage('分享链接对应的数据来源不存在'); return; }
    if (target.t !== tableId) await loadTable(target.t);
    const build = allBuilds.find(item => item.id === target.b && item.mode === target.m);
    if (!build) { toastMessage('分享链接中的方案已不存在'); return; }
    mode = target.m;
    searchInput.value = ''; searchQuery = ''; onlyFavorites = false; onlyRecent = false;
    categoryFilter.value = 'all'; tierFilter.value = 'all'; budgetFilter.value = 'all';
    selectedBuilds.set(groupKey(build), build.id);
    renderModes(); render();
    requestAnimationFrame(() => {
      const card = [...grid.querySelectorAll('[data-group-card]')].find(item => item.dataset.groupCard === groupKey(build));
      card?.scrollIntoView({ behavior: motionPreference.matches ? 'auto' : 'smooth', block: 'center' });
      card?.classList.add('share-highlight');
      window.setTimeout(() => card?.classList.remove('share-highlight'), 1800);
    });
    toastMessage(`已定位分享方案：${build.weapon} · ${build.style || '基础方案'}`);
  }

  function validPersonalBackup(value) {
    return value && value.type === 'ikiviy-personal-data' && value.version === 1 && Array.isArray(value.favorites) && Array.isArray(value.recents) && value.favorites.length <= 5000 && value.recents.length <= 20 && value.favorites.every(key => typeof key === 'string' && key.length > 0 && key.length <= 512) && value.recents.every(item => item && typeof item.tableId === 'string' && item.tableId.length > 0 && item.tableId.length <= 128 && typeof item.buildId === 'string' && item.buildId.length > 0 && item.buildId.length <= 256 && (item.weapon === undefined || (typeof item.weapon === 'string' && item.weapon.length <= 128)) && (item.mode === undefined || (typeof item.mode === 'string' && item.mode.length <= 128)) && (item.copiedAt === undefined || Number.isFinite(item.copiedAt)));
  }

  function setupPersonalTools() {
    document.getElementById('export-personal-data').addEventListener('click', () => {
      const backup = { type: 'ikiviy-personal-data', version: 1, exportedAt: new Date().toISOString(), favorites: [...favoriteGroups], recents: recentBuilds };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `ikiviy-personal-data-${new Date().toISOString().slice(0, 10)}.json`; link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      toastMessage('个人数据备份已导出到下载目录');
    });
    const fileInput = document.getElementById('personal-data-file');
    document.getElementById('import-personal-data').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        if (file.size > 1024 * 1024) throw new Error('备份文件超过 1 MB');
        const backup = JSON.parse(await file.text());
        if (!validPersonalBackup(backup)) throw new Error('备份格式无效或版本不兼容');
        if (!window.confirm('导入备份会替换本设备已有的收藏与最近复制记录。继续吗？')) return;
        favoriteGroups = new Set(backup.favorites);
        recentBuilds = backup.recents.map(item => ({ tableId: item.tableId, buildId: item.buildId, weapon: typeof item.weapon === 'string' ? item.weapon : '', mode: typeof item.mode === 'string' ? item.mode : '', copiedAt: item.copiedAt || 0 }));
        persistFavorites(); persistRecentBuilds(); render(); toastMessage('收藏与最近复制已从备份恢复');
      } catch (error) { toastMessage(error.message || '无法读取备份文件'); }
      finally { fileInput.value = ''; }
    });
    document.getElementById('clear-recent-builds').addEventListener('click', () => {
      if (!recentBuilds.length) { toastMessage('最近复制列表已经为空'); return; }
      recentBuilds = []; onlyRecent = false; persistRecentBuilds(); recentFilter.setAttribute('aria-pressed', 'false'); render(); toastMessage('最近复制记录已清空');
    });
  }

  function buildCategories() {
    selectTriggers.forEach((trigger, select) => {
      trigger.addEventListener('click', event => {
        event.preventDefault();
        openSelect(select, trigger);
      });
    });
    selectPopover.addEventListener('click', event => {
      const option = event.target.closest('.custom-select-option');
      if (!option) return;
      if (activeVariant) {
        const build = allBuilds.find(item => item.id === option.dataset.build);
        const { card, groupKey, trigger } = activeVariant;
        updateCardBuild(card, groupKey, build);
        closeSelect();
        trigger.focus({ preventScroll: true });
        return;
      }
      if (!activeSelect) return;
      const trigger = currentTrigger();
      const selection = activeSelect;
      selection.value = option.dataset.value;
      syncSelectLabel(selection);
      closeSelect();
      if (selection === tableFilter) loadTable(selection.value);
      else render();
      trigger?.focus({ preventScroll: true });
    });
    document.addEventListener('pointerdown', event => {
      if (importPanel.open && !importPanel.contains(event.target)) importPanel.open = false;
      if (personalTools.open && !personalTools.contains(event.target)) personalTools.open = false;
      if (selectPopover.hidden || selectPopover.contains(event.target) || currentTrigger()?.contains(event.target)) return;
      closeSelect();
    });
    document.addEventListener('focusin', event => {
      if (!selectPopover.hidden && !selectPopover.contains(event.target) && !currentTrigger()?.contains(event.target)) closeSelect();
    });
    importPanel.addEventListener('toggle', () => { if (importPanel.open) closeSelect(); });
    window.addEventListener('resize', closeSelect, { passive: true });
    window.addEventListener('scroll', event => {
      const scrollTrigger = currentTrigger();
      if (!scrollTrigger || event.target === selectPopover) return;
      const rect = scrollTrigger.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight || (scrollTrigger !== sourcePicker && rect.bottom <= document.querySelector('.topbar').getBoundingClientRect().bottom)) { closeSelect(); return; }
      placePopover(scrollTrigger);
    }, { passive: true, capture: true });
  }

  function persistFavorites() {
    try { localStorage.setItem('delta-build-favorites', JSON.stringify([...favoriteGroups])); } catch (_) { /* Private browsing may disable storage. */ }
    document.getElementById('favorite-count').textContent = String([...favoriteGroups].filter(key => key.startsWith(`${tableId}::`)).length);
  }

  function updateSummary(groups, buildCount) {
    const filters = [onlyFavorites ? '收藏' : '', onlyRecent ? '最近复制' : ''].filter(Boolean).join(' · ');
    resultSummary.innerHTML = `显示 <strong class="result-number">${groups}</strong> 把枪械 <span class="result-muted">/ <strong class="result-number">${buildCount}</strong> 套方案${filters ? ` · ${filters}` : ''}</span>`;
  }

  function normalizeSearch(value) { return String(value || '').toLocaleLowerCase().trim(); }

  const weaponNameCollator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });

  function getVisibleGroups() {
    const query = normalizeSearch(searchQuery);
    const category = categoryFilter.value;
    const tier = tierFilter.value;
    const recentIds = recentIdSet();
    const modeGroups = makeGroups(allBuilds.filter(item => onlyRecent ? recentIds.has(item.id) : item.mode === mode));
    const groups = [];

    for (const group of modeGroups) {
      const weapon = normalizeSearch(group.weapon);
      const budget = budgetFilter.value;
      const allowedBuilds = group.builds.filter(item => {
        if (onlyFavorites && !favoriteGroups.has(group.key)) return false;
        if (onlyRecent && !recentIds.has(item.id)) return false;
        if (category !== 'all' && item.category !== category) return false;
        if (!tierMatches(item, tier)) return false;
        const price = parsePrice(item.price);
        if (budget === 'known' && price === null) return false;
        if (budget !== 'all' && budget !== 'known' && (price === null || price > Number(budget))) return false;
        return true;
      });
      if (!allowedBuilds.length) continue;

      if (query && !weapon.includes(query)) continue;
      if (sortFilter.value === 'price-asc' || sortFilter.value === 'price-desc') {
        const direction = sortFilter.value === 'price-asc' ? 1 : -1;
        allowedBuilds.sort((a, b) => {
          const pa = parsePrice(a.price); const pb = parsePrice(b.price);
          if (pa === null) return pb === null ? 0 : 1;
          if (pb === null) return -1;
          return (pa - pb) * direction;
        });
      }
      group.builds = allowedBuilds;
      groups.push(group);
    }

    const recentOrder = new Map(recentBuilds.filter(item => item.tableId === tableId).map((item, index) => [item.buildId, index]));
    groups.forEach((group, index) => {
      group.originalOrder = index;
      const prices = group.builds.map(item => parsePrice(item.price)).filter(price => price !== null);
      group.sortPrice = prices.length ? { low: Math.min(...prices), high: Math.max(...prices) } : null;
      group.recentOrder = Math.min(...group.builds.map(item => recentOrder.get(item.id) ?? Infinity));
      if (onlyRecent) group.builds.sort((a, b) => (recentOrder.get(a.id) ?? Infinity) - (recentOrder.get(b.id) ?? Infinity));
    });
    groups.sort((a, b) => {
      if (query) {
        const rank = group => {
          const weapon = normalizeSearch(group.weapon);
          if (weapon === query) return 0;
          if (weapon.startsWith(query)) return 1;
          if (weapon.includes(query)) return 2;
          return 3;
        };
        const matchOrder = rank(a) - rank(b);
        if (matchOrder) return matchOrder;
      }
      if (onlyRecent) return a.recentOrder - b.recentOrder || a.originalOrder - b.originalOrder;
      if (sortFilter.value === 'name') return weaponNameCollator.compare(a.weapon, b.weapon);
      if (sortFilter.value === 'price-asc' || sortFilter.value === 'price-desc') {
        const direction = sortFilter.value === 'price-asc' ? 1 : -1;
        if (!a.sortPrice) return b.sortPrice ? 1 : a.originalOrder - b.originalOrder;
        if (!b.sortPrice) return -1;
        return (a.sortPrice[sortFilter.value === 'price-asc' ? 'low' : 'high'] - b.sortPrice[sortFilter.value === 'price-asc' ? 'low' : 'high']) * direction || a.originalOrder - b.originalOrder;
      }
      return query ? weaponNameCollator.compare(a.weapon, b.weapon) : a.originalOrder - b.originalOrder;
    });
    return groups;
  }

  function weaponIllustration(category, weapon) {
    const forms = {
      '战斗步枪': '<path class="weapon-body" d="M31 41h35l23-11h80l20 9h49l20-6h49v9h31v8h-40l-17 7h-45l-20-7h-34l-13 7h-47l-16-10H68l-18 9H31z"/><path class="weapon-detail" d="m68 40-26-18-18 2 14 23 20 5 14-8zm54 9 5 26h11l10-26zm62 0 6 18h10l5-18zm-45-19V19h31v11m31 4 11 14m18-11h24"/><path class="weapon-line" d="M99 30V20h33m59 4h29v10m-113 16h42m75-2h25m-91 8v15m39-20v14m-71-43 10 8m66-3v10"/><circle class="weapon-accent" cx="174" cy="40" r="2.4"/>',
      '射手步枪': '<path class="weapon-body" d="M16 43h51l25-10h87l19 8h66l24-5h37v8h-22v7h-44l-28-6h-52l-14 6h-65l-20-8H48l-19 8H16z"/><path class="weapon-detail" d="m67 42-32-18-18 3 17 22 22 4 14-8zm77 8 3 22h10l10-22zm-45-17V18h49v14m14 2V22h38v10m-6 6h33"/><path class="weapon-line" d="M98 20h48m14 3h32m-93 29h51m65-2h31m-115-19-9 9m42 10v19m52-28v12m-11-8h19"/><circle class="weapon-accent" cx="140" cy="24" r="2.5"/>',
      '冲锋枪': '<path class="weapon-body" d="M53 39h30l18-9h55l13 8h31l17-6h46v8h23v8h-33l-13 5h-38l-14-5h-26l-9 5h-39l-10-8H82l-17 8H53z"/><path class="weapon-detail" d="m81 39-18-14-15 2 9 20 15 5 11-8zm53 8 3 19h9l8-19zm-28-18V20h18v9m70 4 8 14m33-9h21"/><path class="weapon-line" d="M103 31V22h28m51 2h21v9m-85 14h37m-30-19-8 8m64-3v11m-46 5v16m39-19v10h14"/><circle class="weapon-accent" cx="159" cy="39" r="2.2"/>',
      '狙击枪': '<path class="weapon-body" d="M19 41h47l29-10h83l17 8h72l22-5h34v8h-21v7h-47l-26-5h-52l-12 5H99l-19-8H49l-18 8H19z"/><path class="weapon-detail" d="m66 39-29-19-18 2 15 23 21 5 14-8zm73 8 3 23h10l9-23zm-42-17V17h46v13m14 1V23h37v9m-5 4h27"/><path class="weapon-line" d="M97 19h41m16 4h31m-92 24h48m64-2h26m-113-19-8 9m39 9v19m57-28v13m-8-9h17"/><circle class="weapon-accent" cx="139" cy="23" r="2.4"/>',
      '机枪': '<path class="weapon-body" d="M29 39h35l23-11h70l20 8h48l20-6h50v8h28v9h-35l-18 6h-44l-17-7h-33l-12 7h-50l-13-9H67l-17 8H29z"/><path class="weapon-detail" d="m65 39-26-17-18 3 14 23 20 5 14-9zm53 8v22h34V47zm69-19V16h37v11m-44 1v-9h-27v9m78 9 8 15"/><path class="weapon-line" d="M97 29v-9h33m27-1h44m-88 28h33m75-9h27m-115 9 2 22m18-22-1 22m-49-37-8 9m87-14v9m37-3v11"/><circle class="weapon-accent" cx="171" cy="39" r="2.4"/>',
      '霰弹枪': '<path class="weapon-body" d="M34 40h35l22-10h71l16 8h51l17-7h44v8h22v9h-32l-17 5h-47l-19-6h-33l-11 6h-43l-16-9H67l-17 8H34z"/><path class="weapon-detail" d="m68 39-25-17-17 2 13 23 20 5 14-8zm52 8 4 25h10l9-25zm-23-18V20h43v9m61 3 9 15m-8-16v-7h25v7"/><path class="weapon-line" d="M99 20h36m-50 28h46m65-4h24m-106 5v22m-47-34-9 9m93-26v8m37 0h19"/><circle class="weapon-accent" cx="147" cy="39" r="2.4"/>',
      '手枪': '<path class="weapon-body" d="M74 38h113l18 8h40v10h-42l-23-9h-70l-12 10H88l5-16H74z"/><path class="weapon-detail" d="m105 50 9 29h18l5-29zm72-12V27h23v11m-85 0V31h38v7"/><path class="weapon-line" d="M94 39h87m-58-8h37m-47 20-2 19m56-28v8m-31-8v8"/><circle class="weapon-accent" cx="175" cy="43" r="2.2"/>',
      '弓弩': '<path class="weapon-body" d="M37 45h117l31-6h32l38 6-38 6h-32l-31-6H37z"/><path class="weapon-detail" d="M37 45 16 17l8-7 29 35-29 35-8-7 21-28zm218 0 21-28-8-7-29 35 29 35 8-7-21-28z"/><path class="weapon-line" d="M24 14 263 76m0-62L24 76m130-31v21h26V45m-45-8h44"/><circle class="weapon-accent" cx="154" cy="45" r="2.3"/>'
    };
    const defaultForm = '<path class="weapon-body" d="M31 39h30l22-10h70l17 8h45l20-7h51v8h31v8h-38l-12 5h-48l-16-5h-34l-10 5h-47l-12-8H69l-18 8H31z"/><path class="weapon-detail" d="m61 38-25-18-17 2 14 25 20 5 12-8zm50 9 4 28h10l10-28zm61 0 6 17h9l5-17zm-44-18V20h19v9m37 7 13 12m29-8h22"/><path class="weapon-line" d="M87 29V20h31m48 3h28v11m-117 9h46m68-2h20m-100 7-1 18m36-18v19m-39-43 9 7m71-2v8m70-1h17"/><circle class="weapon-accent" cx="164" cy="39" r="2.4"/>';
    return `<svg class="weapon-art" viewBox="0 0 340 100" role="img" aria-label="${escapeHtml(weapon)} ${escapeHtml(category)} 枪械示意图" xmlns="http://www.w3.org/2000/svg"><title>${escapeHtml(weapon)} · ${escapeHtml(category)}</title>${forms[category] || defaultForm}</svg>`;
  }

  function weaponVisual(group) {
    const aliases = {
    'AS-VAL': 'AS Val', 'AS VAL': 'AS Val', 'ASH-12': 'ASh-12',
      'QBZ95': 'QBZ95-1', 'QBZ-95': 'QBZ95-1', 'SG-552': 'SG552',
      'SMG45': 'SMG-45', 'QSZ92G': 'QSZ-92G', 'MiNi-14': 'Mini-14',
      'AR57': 'AR-57', 'AR58突击步枪': 'AR-57', 'AR59突击步枪': 'AR-57',
      '汤姆逊': 'Thompson', 'MCX-LT': 'MCX LT', 'AN94': 'AN-94',
      'Marlin杠杆步枪': 'Lever Action Rifle', '杠杆式步枪': 'Lever Action Rifle', '杠杆': 'Lever Action Rifle',
      '巴雷特': 'M82', '725双管': '725 Double-Barrel', '.357左轮': '.357 Revolver', '复合弓': 'Compound Bow',
      '腾龙': 'CI-19', '野牛': 'Bizon', '勇士': 'Vityaz', '沙漠之鹰': 'Desert Eagle'
    };
    const imageName = aliases[group.weapon] ?? group.weapon;
    const asset = weaponImages[imageName];
    const src = typeof asset === 'string' ? asset : asset?.src;
    const image = src ? `<img class="weapon-photo" src="${escapeHtml(src)}" alt="${escapeHtml(group.weapon)} 枪械游戏图片" width="960" height="400" loading="lazy" decoding="async" onerror="this.hidden=true;this.nextElementSibling.hidden=false">` : '';
    const fallback = `<div class="weapon-fallback" ${src ? 'hidden' : ''}>${weaponIllustration(group.category, group.weapon)}</div>`;
    const source = src ? 'IN-GAME ASSET' : 'TYPE ILLUSTRATION';
    return `<div class="weapon-visual" data-type="${escapeHtml(group.category)}"><div class="weapon-visual-grid" aria-hidden="true"></div>${image}${fallback}<span class="visual-info">${escapeHtml(categoryLabels[group.category] || group.category)} <span>·</span> ${source}</span></div>`;
  }

  function getCardMarkup(group) {
    const remembered = sortFilter.value === 'price-asc' || sortFilter.value === 'price-desc' ? null : selectedBuilds.get(group.key);
    const selected = group.builds.find(build => build.id === remembered) || group.builds[0];
    if (!selected) return '';
    selectedBuilds.set(group.key, selected.id);
    const saved = favoriteGroups.has(group.key);
    const selectedForCompare = compareKeys.has(compareKey(selected));
    const hasMultiple = group.builds.length > 1;
    const optionSelect = hasMultiple
      ? `<label class="variant-label">选择改装配置 <span>· ${group.builds.length} 套</span></label><div class="variant-select-wrap"><button class="variant-select variant-trigger edge-control" type="button" data-group="${escapeHtml(group.key)}" data-selected="${escapeHtml(selected.id)}" aria-controls="select-popover" aria-haspopup="listbox" aria-expanded="false"><span class="variant-current">${escapeHtml(buildLabel(selected))}</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 6 4.5 4 4.5-4"/></svg></button></div>`
      : `<p class="variant-label">当前改装方案</p><div class="variant-select-wrap"><div class="variant-select single-variant">${escapeHtml(selected.style || '基础方案')}</div></div>`;
    const price = selected.price ? `<div class="price-value">${escapeHtml(selected.price)}<span class="price-label">改装成本</span></div>` : '';
    return `<article class="build-card${saved ? ' is-favorite' : ''}" data-group-card="${escapeHtml(group.key)}">
      ${weaponVisual(group)}
      <div class="card-top">
        <div><div class="weapon-overline">${escapeHtml(group.category)} <span>· ${escapeHtml(modeDescriptions[group.mode] || group.mode || '方案')}</span></div><div class="card-title-line"><h3 class="weapon-name">${escapeHtml(group.weapon)}</h3></div></div>
        <button class="favorite-button edge-control" type="button" data-favorite="${escapeHtml(group.key)}" aria-label="${saved ? '取消收藏' : '收藏'} ${escapeHtml(group.weapon)}" aria-pressed="${saved}" title="${saved ? '取消收藏' : '收藏'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/></svg></button>
      </div>
      <div class="card-body">
        <div class="card-meta"><span class="pill tier${selected.tier ? '' : ' is-unrated'}">${escapeHtml(selected.tier || '未评级')}</span><span class="pill category">${escapeHtml(group.category)}</span><span class="pill"><b class="card-total">${group.builds.length}</b> 个方案</span></div>
        ${optionSelect}
        <div class="detail-row"><div class="detail-info"><span class="detail-caption">改装风格</span><span class="detail-name" data-style-name>${escapeHtml(selected.style || '基础方案')}</span></div>${price}</div>
        <div class="code-wrap"><div class="code-heading"><span>改枪码 <span class="copy-hint">/ BUILD CODE</span></span><span class="copy-hint">完整代码</span></div><div class="code-box" translate="no" data-code-box title="${escapeHtml(selected.code)}">${escapeHtml(selected.code)}</div></div>
        <div class="build-tools"><button class="build-tool-button" type="button" data-compare="${escapeHtml(selected.id)}" aria-pressed="${selectedForCompare}" title="最多选择 3 套方案对比">${selectedForCompare ? '已加入对比' : '加入对比'}</button><button class="build-tool-button" type="button" data-share="${escapeHtml(selected.id)}">分享方案</button></div>
        <div class="card-actions"><button class="copy-button edge-control" type="button" data-copy="${escapeHtml(selected.id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/></svg><span>复制改枪码</span></button></div>
      </div></article>`;
  }

  function clearGrid() {
    favoriteRemovalTimers.forEach(timer => clearTimeout(timer));
    favoriteRemovalTimers.clear();
    revealObserver?.disconnect();
    cardMotionObserver?.disconnect();
    starBorder.reset();
    grid.replaceChildren();
  }

  function render() {
    if (!armoryActive) { clearGrid(); return; }
    closeSelect();
    if (!tableLoaded) return;
    emptyState.querySelector('h3').textContent = onlyRecent ? '还没有最近复制的方案' : onlyFavorites ? '还没有收藏方案' : '没有找到匹配方案';
    emptyState.querySelector('p').textContent = onlyRecent ? '复制任一改枪码后，这里会保留最近 20 套方案。' : onlyFavorites ? '点击枪械卡片上的星标即可加入收藏。' : '试试更短的枪械名称，或调整筛选条件。';
    document.getElementById('empty-reset').hidden = false;
    fillSelects();
    const groups = getVisibleGroups();
    visibleGroups = new Map(groups.map(group => [group.key, group]));
    const buildCount = groups.reduce((sum, group) => sum + group.builds.length, 0);
    updateSummary(groups.length, buildCount);
    clearGrid();
    const sortedView = sortFilter.value !== 'default';
    grid.classList.toggle('is-sorted', sortedView);
    const columns = sortedView ? [document.createElement('div')] : [document.createElement('div'), document.createElement('div')];
    columns.forEach((column, index) => {
      column.className = 'masonry-column';
      column.setAttribute('aria-label', `方案列 ${index + 1}`);
      grid.appendChild(column);
    });
      const estimatedHeights = [0, 0];
      groups.forEach((group, index) => {
        const template = document.createElement('template');
        template.innerHTML = getCardMarkup(group).trim();
        const columnIndex = sortedView ? 0 : estimatedHeights[0] <= estimatedHeights[1] ? 0 : 1;
        const card = template.content.firstElementChild;
        card.style.setProperty('--shine-delay', `${(index % 4) * -1.1}s`);
        card.style.setProperty('--reveal-delay', `${(index % 4) * 65}ms`);
        columns[columnIndex].appendChild(card);
        const build = group.builds[0];
        const styleLength = build?.style?.length || 0;
        const codeLength = build?.code?.length || 0;
        const codeLines = Math.ceil(codeLength / (innerWidth < 520 ? 34 : 64));
        estimatedHeights[columnIndex] += 430 + Math.min(32, group.weapon.length * 2) + Math.min(20, styleLength) + Math.min(16, group.builds.length * 1.5) + codeLines * 14;
      });
    revealObserver = 'IntersectionObserver' in window ? new IntersectionObserver((entries, observer) => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('in-view'); observer.unobserve(entry.target); }
    }), { rootMargin: '70px 0px' }) : null;
    cardMotionObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(entry => {
      entry.target.classList.toggle('is-visible', entry.isIntersecting);
    }), { rootMargin: '40px 0px' }) : null;
    grid.querySelectorAll('.build-card').forEach(card => {
      if (revealObserver) revealObserver.observe(card); else card.classList.add('in-view');
      if (cardMotionObserver) cardMotionObserver.observe(card); else card.classList.add('is-visible');
      starBorder.observe(card.querySelector('.copy-button'));
    });
    grid.hidden = groups.length === 0;
    emptyState.hidden = groups.length > 0;
    grid.setAttribute('aria-busy', 'false');
    favoriteFilter.setAttribute('aria-pressed', String(onlyFavorites));
    recentFilter.setAttribute('aria-pressed', String(onlyRecent));
    modeTabs.hidden = onlyRecent || getModes().length < 2;
    persistFavorites();
    persistRecentBuilds();
    syncCompareBar();
  }

  const copyTimers = new WeakMap();
  const copyIcon = '<rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>';

  function resetCopyFeedback(button) {
    clearTimeout(copyTimers.get(button));
    button.classList.remove('is-copied', 'copy-error');
    button.querySelector('span').textContent = '复制改枪码';
    button.querySelector('svg').innerHTML = copyIcon;
    button.closest('.build-card')?.classList.remove('copy-confirmed');
  }

  function copyFeedback(button) {
    button.classList.remove('copy-error');
    button.classList.add('is-copied');
    const label = button.querySelector('span');
    if (label) label.textContent = '已复制';
    button.querySelector('svg').innerHTML = '<path d="m5 12 4 4L19 6"/>';
    const card = button.closest('.build-card');
    card?.classList.add('copy-confirmed');
    clearTimeout(copyTimers.get(button));
    copyTimers.set(button, window.setTimeout(() => {
      if (!button.isConnected) return;
      resetCopyFeedback(button);
    }, 1500));
  }

  function toastMessage(text) {
    toast.textContent = text;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2400);
  }

  async function copyCode(build, button) {
    if (!build) return;
    try {
      let copied = false;
      if (navigator.clipboard && window.isSecureContext) {
        try { await navigator.clipboard.writeText(build.code); copied = true; } catch (_) { /* Try the browser's legacy copy path next. */ }
      }
      if (!copied) {
        const area = document.createElement('textarea');
        area.value = build.code;
        area.style.position = 'fixed'; area.style.opacity = '0';
        document.body.appendChild(area);
        try { area.select(); copied = document.execCommand('copy'); }
        finally { area.remove(); }
      }
      if (!copied) throw new Error('Clipboard unavailable');
      recordRecentBuild(build);
      toastMessage(`${build.weapon} · ${build.style || '改枪码'} 已复制`);
      const feedbackButton = onlyRecent ? [...grid.querySelectorAll('.copy-button')].find(item => item.dataset.copy === build.id) : button;
      if (feedbackButton?.isConnected && feedbackButton.dataset.copy === build.id) {
        if (onlyRecent) feedbackButton.focus({ preventScroll: true });
        copyFeedback(feedbackButton);
      }
    } catch (_) {
      button?.classList.add('copy-error');
      window.setTimeout(() => button?.classList.remove('copy-error'), 900);
      toastMessage('复制失败，请选中代码后手动复制');
    }
  }

  function toggleFavorite(button) {
    const key = button.dataset.favorite;
    const card = button.closest('.build-card');
    const nowFavorite = !favoriteGroups.has(key);
    if (nowFavorite) favoriteGroups.add(key); else favoriteGroups.delete(key);
    const pending = favoriteRemovalTimers.get(key);
    if (pending) { clearTimeout(pending); favoriteRemovalTimers.delete(key); }
    card.classList.remove('favorite-removing');
    card.classList.toggle('is-favorite', nowFavorite);
    button.setAttribute('aria-pressed', String(nowFavorite));
    button.title = nowFavorite ? '取消收藏' : '收藏';
    button.setAttribute('aria-label', `${button.title} ${card.querySelector('.weapon-name').textContent}`);
    persistFavorites();
    if (!onlyFavorites) return;
    if (!nowFavorite) {
      card.classList.add('favorite-removing');
      favoriteRemovalTimers.set(key, window.setTimeout(() => {
        favoriteRemovalTimers.delete(key);
        if (favoriteGroups.has(key)) { card.classList.remove('favorite-removing'); return; }
        if (!card.isConnected || !onlyFavorites) return;
        if (card.contains(document.activeElement)) favoriteFilter.focus({ preventScroll: true });
        revealObserver?.unobserve(card);
        cardMotionObserver?.unobserve(card);
        starBorder.remove(card.querySelector('.copy-button'));
        visibleGroups.delete(key);
        card.remove();
        const remaining = grid.querySelectorAll('.build-card').length;
        if (remaining && !grid.firstElementChild.childElementCount) grid.firstElementChild.append(...grid.lastElementChild.children);
        grid.hidden = remaining === 0;
        emptyState.hidden = remaining !== 0;
        const groups = getVisibleGroups();
        updateSummary(groups.length, groups.reduce((sum, group) => sum + group.builds.length, 0));
        if (!remaining) {
          emptyState.querySelector('h3').textContent = '还没有收藏方案';
          emptyState.querySelector('p').textContent = '点击枪械卡片上的星标即可加入收藏。';
          document.getElementById('empty-reset').hidden = false;
        }
        if (remaining) {
          const revealColumn = grid.querySelector('.masonry-column:empty');
          const otherColumn = [...grid.querySelectorAll('.masonry-column')].find(column => column !== revealColumn);
          if (revealColumn && otherColumn) {
            const target = [...otherColumn.children].pop();
            if (target) revealColumn.append(target);
          }
        }
      }, motionPreference.matches ? 0 : 190));
    }
  }

  function resetFilters() {
    searchInput.value = '';
    searchQuery = '';
    categoryFilter.value = 'all';
    tierFilter.value = 'all';
    budgetFilter.value = 'all';
    sortFilter.value = 'default';
    onlyFavorites = false;
    onlyRecent = false;
    syncSelectLabel(categoryFilter);
    syncSelectLabel(tierFilter);
    syncSelectLabel(budgetFilter);
    syncSelectLabel(sortFilter);
    closeSelect();
    render();
  }

  modeTabs.addEventListener('click', event => {
    const button = event.target.closest('[data-mode]');
    if (!button) return;
    mode = button.dataset.mode;
    onlyRecent = false;
    categoryFilter.value = 'all';
    tierFilter.value = 'all';
    syncSelectLabel(categoryFilter);
    syncSelectLabel(tierFilter);
    renderModes();
    render();
  });

  tableFilter.addEventListener('change', () => loadTable(tableFilter.value));

  document.getElementById('search-form').addEventListener('submit', event => {
    event.preventDefault();
    searchQuery = searchInput.value;
    closeSelect();
    render();
    searchInput.blur();
    document.getElementById('armory').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  searchInput.addEventListener('input', () => {
    if (searchInput.value === '') {
      searchQuery = '';
      render();
    }
  });
  categoryFilter.addEventListener('change', render);
  tierFilter.addEventListener('change', render);
  budgetFilter.addEventListener('change', render);
  sortFilter.addEventListener('change', render);
  document.getElementById('search-clear').addEventListener('click', () => {
    searchInput.value = ''; searchQuery = ''; render();
  });
  favoriteFilter.addEventListener('click', () => { onlyFavorites = !onlyFavorites; render(); });
  recentFilter.addEventListener('click', () => { onlyRecent = !onlyRecent; render(); });
  document.getElementById('reset-filters').addEventListener('click', resetFilters);
  document.getElementById('empty-reset').addEventListener('click', resetFilters);

  grid.addEventListener('click', event => {
    const variant = event.target.closest('.variant-trigger');
    if (variant) { openVariant(variant); return; }
    const compare = event.target.closest('[data-compare]');
    if (compare) { const build = allBuilds.find(item => item.id === compare.dataset.compare); if (build) toggleComparison(build); return; }
    const share = event.target.closest('[data-share]');
    if (share) { const build = allBuilds.find(item => item.id === share.dataset.share); if (build) shareBuild(build); return; }
    const favorite = event.target.closest('[data-favorite]');
    if (favorite) { toggleFavorite(favorite); return; }
    const copy = event.target.closest('[data-copy]');
    if (copy) { copyCode(allBuilds.find(item => item.id === copy.dataset.copy), copy); return; }
  });

  compareOpen.addEventListener('click', () => { renderComparison(); if (compareKeys.size >= 2) compareDialog.showModal(); });
  compareClear.addEventListener('click', () => { compareKeys.clear(); syncCompareBar(); compareContent.replaceChildren(); if (compareDialog.open) compareDialog.close(); render(); });
  document.getElementById('compare-close').addEventListener('click', () => compareDialog.close());
  compareContent.addEventListener('click', event => {
    const remove = event.target.closest('[data-remove-compare]');
    if (remove) { removeComparison(remove.dataset.removeCompare); return; }
    const share = event.target.closest('[data-share]');
    if (share) {
      const sourceId = share.dataset.shareTable || tableId;
      const build = buildCache.get(compareKey({ id: share.dataset.share }, sourceId));
      if (build) shareBuild(build, sourceId);
    }
  });
  compareDialog.addEventListener('click', event => { if (event.target === compareDialog) compareDialog.close(); });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (activeSelect || activeVariant)) {
      event.preventDefault();
      const opener = currentTrigger();
      closeSelect();
      opener?.focus({ preventScroll: true });
      return;
    }
    if (event.key === 'Escape' && importPanel.open) {
      event.preventDefault();
      importPanel.open = false;
      importPanel.querySelector('summary').focus({ preventScroll: true });
      return;
    }
    if (event.key === 'Escape' && personalTools.open) {
      event.preventDefault();
      personalTools.open = false;
      personalTools.querySelector(':scope > summary').focus({ preventScroll: true });
      return;
    }
    if (event.key === 'Tab' && !selectPopover.hidden) {
      const opener = currentTrigger();
      closeSelect();
      opener?.focus({ preventScroll: true });
      return;
    }
    const trigger = event.target.closest('.custom-select-trigger, .variant-trigger, #source-picker-trigger');
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && trigger) {
      event.preventDefault();
      if (selectPopover.hidden) {
        if (trigger === sourcePicker) openSelect(tableFilter, sourcePicker);
        else if (trigger.matches('.variant-trigger')) openVariant(trigger);
        else openSelect([...selectTriggers].find(([, button]) => button === trigger)?.[0] || categoryFilter, trigger);
      }
      const options = [...selectPopover.querySelectorAll('[role=option]')];
      const selected = options.find(option => option.getAttribute('aria-selected') === 'true');
      (selected || (event.key === 'ArrowUp' ? options.at(-1) : options[0]))?.focus();
    } else if (!selectPopover.hidden && selectPopover.contains(event.target)) {
      const options = [...selectPopover.querySelectorAll('[role=option]')];
      const index = options.indexOf(event.target.closest('[role=option]'));
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
        options[next]?.focus();
      }
    }
    if (event.key === 'Escape' && event.target.matches('.search-input')) {
      searchInput.value = ''; searchQuery = ''; render();
    }
    if (event.key === '/' && !event.metaKey && !event.ctrlKey && !['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
      event.preventDefault(); searchInput.focus({ preventScroll: true });
    }
  });

  async function initialize() {
    if (!armoryActive) return;
    if (armoryInitPromise) return armoryInitPromise;
    armoryInitialized = true;
    const generation = ++armoryInitGeneration;
    armoryInitPromise = (async () => {
      buildCategories();
      showcaseAssetsPromise ||= fetch('./data/showcase.json').then(response => response.ok ? response.json() : []).catch(() => []);
      try {
        [tables, weaponImages, showcaseAssets] = await Promise.all([
          fetch('./data/tables.json').then(response => { if (!response.ok) throw new Error('数据表目录读取失败'); return response.json(); }),
          fetch('./data/weapon-assets.json').then(response => response.ok ? response.json() : {}).catch(() => ({})),
          showcaseAssetsPromise
        ]);
        if (!armoryActive || generation !== armoryInitGeneration) return;
        const imported = await fetchWithTimeout(apiUrl('/api/tables'), {}, 4000).then(response => response.ok ? response.json() : []).catch(() => []);
        if (!armoryActive || generation !== armoryInitGeneration) return;
        const tablesById = new Map(tables.map(table => [table.id, table]));
        imported.forEach(table => tablesById.set(table.id, { ...table, dataUrl: apiUrl(table.dataUrl) }));
        tables = [...tablesById.values()];
        if (!tables.length) throw new Error('没有可用数据表');
        favoriteGroups = new Set([...favoriteGroups].map(key => DEFAULT_MODE_ORDER.some(name => key.startsWith(`${name}::`)) ? `${tables[0].id}::${key}` : key));
        renderTables();
        if (!featuredDisplayInitialized) {
          setupFeaturedDisplay();
          featuredDisplayInitialized = true;
        }
        if (!armoryActive || generation !== armoryInitGeneration) return;
        await loadTable(tables[0]?.id);
        if (generation !== armoryInitGeneration) return;
        if (!tableLoaded) { armoryInitialized = false; armoryInitPromise = null; return; }
        if (armoryActive) await restoreSharedBuild();
      } catch (_) {
        if (!armoryActive || generation !== armoryInitGeneration) return;
        armoryInitialized = false;
        armoryInitPromise = null;
        grid.setAttribute('aria-busy', 'false');
        emptyState.hidden = false;
        resultSummary.textContent = '数据表载入失败';
        emptyState.querySelector('h3').textContent = '暂时无法载入方案';
        emptyState.querySelector('p').textContent = '请刷新页面，或检查本地网页服务是否正常。';
      }
    })();
    return armoryInitPromise;
  }

  document.addEventListener('ikiviy:pagechange', event => {
    armoryActive = event.detail?.page === 'armory';
    if (!armoryActive) {
      if (!tableLoaded) {
        armoryInitGeneration++;
        armoryInitialized = false;
        armoryInitPromise = null;
        tableRequest++;
      }
      clearGrid();
      return;
    }
    if (tableLoaded) { armoryInitialized = true; render(); }
    else initialize();
  });

  document.getElementById('import-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    const input = document.getElementById('import-url');
    const status = document.getElementById('import-status');
    const button = event.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true; status.textContent = '正在读取公开表格…';
    try {
      const response = await fetchWithTimeout(apiUrl('/api/import-table'), { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({url:input.value.trim()}) }, 180000);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || '读取失败');
      const table = { ...payload.table, dataUrl:apiUrl(payload.table.dataUrl) };
      tables = [...tables.filter(item => item.id !== table.id), table]; renderTables(); input.value=''; status.textContent=`已添加「${table.name}」，共读取 ${payload.builds.length} 套方案。${(payload.warnings || []).join(' ')}`;
      await loadTable(table.id);
    } catch (error) { status.textContent = error instanceof TypeError ? '连接读取服务失败，请使用 python3 server.py 启动网页，或检查服务是否在线。' : error.message || '在线读取失败'; }
    finally { button.disabled = false; }
  });

  setupPersonalTools();
  initialize();
})();
