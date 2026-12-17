'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright-core');
const base = process.env.IKIVIY_TEST_URL || 'http://127.0.0.1:4173/';

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark', reducedMotion: 'no-preference' });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(`${message.text()} @ ${JSON.stringify(message.location())}`); });
    await page.goto(base, { waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForSelector('.build-card', { timeout: 10000 });
    assert.equal(await page.locator('.build-card').count(), 67, 'default public table must remain selected');
    assert.equal(await page.locator('#mode-tabs .mode-tab').count(), 4);
    assert.equal(await page.locator('#stat-tables').count(), 0, 'remove the obsolete table-count label');

    const source = page.locator('#source-picker-trigger');
    await source.click();
    let menu = page.locator('#select-popover');
    assert.equal(await menu.isVisible(), true, 'source menu opens');
    const sourceColors = await menu.evaluate(el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]);
    assert.equal(sourceColors[0], 'rgb(29, 30, 36)');
    await source.click();
    assert.equal(await menu.isHidden(), true, 'source menu toggles closed');
    await source.focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await menu.isVisible(), true, 'keyboard opens source picker');
    const sourceOptions = menu.getByRole('option');
    assert.equal(await sourceOptions.count(), 3, 'default Tencent, imported Tencent and KDocs sources persist');
    await sourceOptions.filter({ hasText: '武器大师地板的改枪码合集' }).click();
    await page.waitForFunction(() => document.querySelector('#source-picker-label').textContent.includes('武器大师地板'));
    await page.waitForFunction(() => document.querySelector('#results-summary').innerText.includes('/ 222 套方案'));
    assert.equal(await page.locator('.build-card').count(), 63, 'KDocs imported while ambiguous records remain skipped');

    for (const [index, expected] of [[0, 222], [1, 84], [2, 35], [3, 70]]) {
      const tab = page.locator('#mode-tabs .mode-tab').nth(index);
      await tab.click();
      await page.waitForFunction(n => document.querySelector('#results-summary').innerText.includes(`/ ${n} 套方案`), expected);
      const colors = await page.locator('#mode-tabs .mode-tab').evaluateAll(tabs => tabs.map(tab => ({ count: getComputedStyle(tab.querySelector('small')).color, pressed: tab.getAttribute('aria-pressed') })));
      assert.ok(colors.every(item => item.count === 'rgb(255, 255, 255)'), `all dark-mode counts remain white in state ${index}`);
    }
    await page.locator('#mode-tabs .mode-tab').nth(0).click();
    await page.waitForFunction(() => document.querySelector('#results-summary').innerText.includes('/ 222 套方案'));

    for (const selector of ['#category-select-wrap .custom-select-trigger', '#tier-select-wrap .custom-select-trigger']) {
      const trigger = page.locator(selector);
      await trigger.click(); assert.equal(await menu.isVisible(), true, `${selector} opens`);
      assert.deepEqual(await menu.evaluate(el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]), ['rgb(29, 30, 36)', 'rgb(242, 242, 244)']);
      const selected = menu.locator('[aria-selected="true"]');
      assert.equal(await selected.count(), 1);
      await selected.focus();
      assert.ok((await selected.evaluate(el => getComputedStyle(el).color)) !== 'rgb(255, 255, 255)' || (await selected.evaluate(el => getComputedStyle(el).backgroundColor)) !== 'rgb(29, 30, 36)');
      await page.keyboard.press('Escape');
      assert.equal(await menu.isHidden(), true, 'Escape closes and returns focus');
    }
    const variant = page.locator('.variant-trigger').first();
    await variant.click();
    assert.ok(await menu.getByRole('option').count() > 1, 'card variant choices share the themed menu');
    await page.locator('.section-heading h2').click();
    assert.equal(await menu.isHidden(), true, 'outside press closes card menu');

    const copy = page.locator('.copy-button').first();
    assert.equal(await copy.evaluate(el => getComputedStyle(el).height), '38px', 'short copy action');
    await copy.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelectorAll('.copy-button canvas').length > 0, null, { timeout: 3000 });
    const canvasPixels = await copy.locator('canvas.star-border__light').evaluate(el => {
      const data = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
      let best = [0, 0, 0, 0];
      for (let i = 0; i < data.length; i += 4) if (data[i + 3] > best[3]) best = [...data.slice(i, i + 4)];
      return best;
    });
    assert.deepEqual(canvasPixels.slice(0, 3), [255, 255, 255], `StarBorder is white in dark mode: ${canvasPixels}`);
    await copy.hover();
    await page.waitForTimeout(350);
    assert.equal(await copy.locator('canvas.star-border__light').evaluate(el => {
      const pixels = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 3] > 235 && pixels[i] > 240) return true;
      return false;
    }), true, 'StarBorder renders a white star on hover');
    await copy.click({ position: { x: 4, y: 18 } });
    await page.waitForTimeout(100);
    assert.equal(await copy.evaluate(el => el.matches(':active')), false, 'copy pulse does not hold the button pressed');
    assert.equal(await copy.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(11, 11, 13)');
    const firstCard = page.locator('.build-card').first();
    const favorite = firstCard.locator('[data-favorite]');
    const cardHandle = await firstCard.elementHandle();
    await favorite.click();
    assert.equal(await firstCard.locator('[data-favorite]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.build-card').first().evaluate((el, before) => el === before, cardHandle), true, 'favorite click does not rebuild or flash the grid');
    await favorite.click();
    assert.equal(await firstCard.locator('[data-favorite]').getAttribute('aria-pressed'), 'false', 'second tap immediately cancels star');

    await page.locator('#favorites-filter').click();
    assert.equal(await page.locator('.build-card').count(), 0);
    await page.locator('#empty-reset').click();
    await page.waitForFunction(() => document.querySelectorAll('.build-card').length === 63);
    await page.locator('#theme-toggle').click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    await page.locator('#mode-tabs .mode-tab').first().click();
    const lightMenu = page.locator('#category-select-wrap .custom-select-trigger');
    await lightMenu.click();
    const lightColors = await menu.evaluate(el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]);
    assert.equal(lightColors[0], 'rgb(255, 255, 255)');
    assert.equal(lightColors[1], 'rgb(23, 23, 25)');
    await page.keyboard.press('Escape');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('.build-card').first().scrollIntoViewIfNeeded();
    assert.equal(await page.locator('.build-card').first().locator('.weapon-name').evaluate(el => getComputedStyle(el).color), 'rgb(23, 23, 26)');

    await page.locator('.build-card').first().scrollIntoViewIfNeeded();
    const lightCopy = page.locator('.copy-button').first();
    const lightPixels = await lightCopy.locator('canvas.star-border__light').evaluate(el => {
      const data = el.getContext('2d').getImageData(0, 0, el.width, el.height).data;
      let best = [0, 0, 0, 0];
      for (let i = 0; i < data.length; i += 4) if (data[i + 3] > best[3]) best = [...data.slice(i, i + 4)];
      return best;
    });
    assert.ok(lightPixels.slice(0, 3).every((channel, i) => Math.abs(channel - [23, 23, 25][i]) <= 2), `StarBorder is black in light mode: ${lightPixels}`);
    assert.equal(await lightCopy.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
    assert.equal(await page.locator('#theme-toggle svg circle').count(), 1, 'sun icon appears in light mode');

    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const metrics = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth, button: getComputedStyle(document.querySelector('.copy-button')).height, section: getComputedStyle(document.querySelector('.armory-section')).paddingTop }));
      assert.equal(metrics.scroll, metrics.width, `no horizontal overflow at ${width}px: ${JSON.stringify(metrics)}`);
      assert.equal(metrics.button, '38px');
      const sourceButton = page.locator('#source-picker-trigger');
      await sourceButton.click();
      assert.equal(await menu.isVisible(), true);
      await page.keyboard.press('Escape');
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    const titleStyle = await page.locator('.stage-tech-title').evaluate(el => ({ align: getComputedStyle(el).textAlign, canvas: Boolean(el.querySelector('canvas')), fontSize: parseFloat(getComputedStyle(el).fontSize), text: el.textContent.trim() }));
    assert.equal(titleStyle.align, 'left');
    assert.equal(titleStyle.canvas, false, 'the hero heading is static HTML text');
    assert.equal(titleStyle.text, '三角洲改枪码图鉴');
    assert.ok(titleStyle.fontSize >= 50, `desktop hero heading is enlarged: ${titleStyle.fontSize}px`);

    const staticContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' });
    await staticContext.route('**/api/**', route => route.abort());
    const staticPage = await staticContext.newPage();
    staticPage.on('pageerror', error => errors.push(error.message));
    await staticPage.goto(base, { waitUntil: 'networkidle', timeout: 20000 });
    await staticPage.waitForSelector('.build-card', { timeout: 10000 });
    await staticPage.locator('#source-picker-trigger').click();
    const staticSources = staticPage.locator('#select-popover [role="option"]');
    assert.equal(await staticSources.count(), 2, 'static Pages package the default table and preloaded KDocs snapshot without an API');
    await staticSources.filter({ hasText: '武器大师地板的改枪码合集' }).click();
    await staticPage.waitForFunction(() => document.querySelector('#results-summary').innerText.includes('/ 222 套方案'));
    assert.equal(await staticPage.locator('.build-card').count(), 63, 'preloaded KDocs snapshot loads directly from the static repository');
    await staticPage.locator('#advanced-filters > summary').click();
    await staticPage.locator('#budget-select-wrap .custom-select-trigger').click();
    await staticPage.locator('#select-popover [role="option"]').filter({ hasText: '仅有明确价格' }).click();
    assert.ok(await staticPage.locator('.build-card').count() > 0, 'KDocs known-price filter retains rows with explicit W prices');
    const kdocsPrices = await staticPage.locator('.price-value').allTextContents();
    assert.ok(kdocsPrices.every(text => /\d+(?:\.\d+)?\s*(?:W|万|k)/i.test(text)), 'ambiguous raw numbers are never inferred as budget values');
    await staticContext.close();

    const featureContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark', acceptDownloads: true });
    await featureContext.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
    await featureContext.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { configurable: true, value: async payload => { window.__sharedBuild = payload; } });
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async value => { window.__testClipboard = value; }, readText: async () => window.__testClipboard || '' } });
    });
    const featurePage = await featureContext.newPage();
    featurePage.on('pageerror', error => errors.push(error.message));
    await featurePage.goto(base, { waitUntil: 'networkidle', timeout: 20000 });
    await featurePage.waitForSelector('.build-card', { timeout: 10000 });
    const customMenu = featurePage.locator('#select-popover');
    await featurePage.locator('#advanced-filters > summary').click();
    await featurePage.locator('#budget-select-wrap .custom-select-trigger').click();
    await customMenu.getByRole('option').filter({ hasText: '不超过 20W' }).click();
    const budgetCards = featurePage.locator('.build-card');
    assert.ok(await budgetCards.count() > 0 && await budgetCards.count() < 67, '20W budget returns a reduced set of priced plans');
    const budgetPrices = await featurePage.locator('.price-value').allTextContents();
    assert.ok(budgetPrices.length > 0 && budgetPrices.every(text => Number(text.match(/[\d.]+/)?.[0]) <= 20), `budget excludes unknown and over-limit prices: ${budgetPrices.slice(0, 10)}`);
    await featurePage.locator('#sort-select-wrap .custom-select-trigger').click();
    await customMenu.getByRole('option').filter({ hasText: '参考价从低到高' }).click();
    const columnPrices = await featurePage.locator('.masonry-column').evaluateAll(columns => columns.map(column => [...column.querySelectorAll('.price-value')].map(el => {
      const match = el.textContent.match(/([\d.]+)\s*(W|万|k)/i);
      return Number(match[1]) * (match[2].toLowerCase() === 'k' ? 0.1 : 1);
    })));
    for (const values of columnPrices) assert.deepEqual(values, [...values].sort((a, b) => a - b), 'price sorting orders visible plans by normalized W units');
    await featurePage.locator('#sort-select-wrap .custom-select-trigger').click();
    await customMenu.getByRole('option').filter({ hasText: '枪名顺序' }).click();
    const sortedColumns = await featurePage.locator('.masonry-column').evaluateAll(columns => columns.map(column => {
      const names = [...column.querySelectorAll('.weapon-name')].map(node => node.textContent);
      const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' });
      return { names, expected: [...names].sort((a, b) => collator.compare(a, b)) };
    }));
    for (const column of sortedColumns) assert.deepEqual(column.names, column.expected, 'weapon-name sort follows the browser Chinese locale collator within each masonry column');
    await featurePage.locator('#reset-filters').click();
    await featurePage.locator('.build-card').first().locator('[data-favorite]').click();
    await featurePage.locator('.build-card').first().locator('.copy-button').click();
    await featurePage.waitForFunction(() => document.querySelector('#recent-count').textContent === '1');
    await featurePage.locator('#recent-filter').click();
    assert.equal(await featurePage.locator('.build-card').count(), 1, 'recent view shows only a successfully copied build');
    assert.match(await featurePage.locator('#results-summary').innerText(), /最近复制/);
    await featurePage.locator('#recent-filter').click();
    await featurePage.locator('#reset-filters').click();
    await featurePage.locator('.build-card').nth(0).locator('[data-compare]').click();
    await featurePage.locator('.build-card').nth(1).locator('[data-compare]').click();
    await featurePage.locator('.build-card').nth(2).locator('[data-compare]').click();
    assert.equal(await featurePage.locator('#compare-count').textContent(), '3');
    await featurePage.locator('.build-card').nth(3).locator('[data-compare]').click();
    assert.equal(await featurePage.locator('#compare-count').textContent(), '3', 'comparison refuses a fourth build');
    assert.match(await featurePage.locator('#toast').textContent(), /最多同时对比 3 套/);
    await featurePage.locator('#compare-open').click();
    assert.equal(await featurePage.locator('#compare-dialog').evaluate(el => el.open), true, 'comparison opens a native dialog');
    assert.equal(await featurePage.locator('.comparison-card').count(), 3);
    assert.ok(await featurePage.locator('.comparison-code').first().innerText().then(code => code.length > 15), 'comparison displays full build codes rather than fabricated performance stats');
    await featurePage.locator('.comparison-remove').first().click();
    assert.equal(await featurePage.locator('#compare-count').textContent(), '2', 'comparison removal updates the selected count');
    assert.equal(await featurePage.locator('.comparison-card').count(), 2, 'comparison removal updates the open dialog');
    await featurePage.locator('#compare-close').click();
    await featurePage.locator('#compare-clear').click();
    await featurePage.locator('#source-picker-trigger').click();
    await featurePage.locator('#select-popover [role="option"]').filter({ hasText: '武器大师地板的改枪码合集' }).click();
    await featurePage.waitForFunction(() => document.querySelector('#results-summary').innerText.includes('/ 222 套方案'));
    const clipboardBeforeShare = await featurePage.evaluate(() => window.__testClipboard || '');
    await featurePage.locator('.build-card').first().locator('[data-share]').click();
    const shared = await featurePage.evaluate(() => window.__sharedBuild);
    assert.ok(shared?.url?.includes('#build='), `share action creates a precise URL: ${JSON.stringify(shared)}`);
    assert.equal(await featurePage.evaluate(() => window.__testClipboard || ''), clipboardBeforeShare, 'native share is used when available');
    await featurePage.evaluate(() => { Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }); window.__sharedBuild = null; });
    await featurePage.locator('.build-card').first().locator('[data-share]').click();
    await featurePage.waitForFunction(() => window.__testClipboard?.includes('#build='));
    assert.ok((await featurePage.evaluate(() => window.__testClipboard)).includes('#build='), 'desktop fallback copies a shareable deep link when Web Share is unavailable');
    const restoredPage = await featureContext.newPage();
    restoredPage.on('pageerror', error => errors.push(error.message));
    await restoredPage.goto(shared.url, { waitUntil: 'networkidle', timeout: 20000 });
    await restoredPage.waitForSelector('.share-highlight', { timeout: 10000 });
    assert.ok((await restoredPage.locator('#source-picker-label').textContent()).includes('武器大师地板'), 'share restoration loads the selected source, not just the default table');
    assert.ok((await restoredPage.locator('.share-highlight .weapon-name').textContent()).length > 0, 'share restoration scrolls to the target weapon');
    const backupDownload = featurePage.waitForEvent('download');
    await featurePage.locator('.personal-tools > summary').click();
    await featurePage.locator('#export-personal-data').click();
    const download = await backupDownload;
    const backupPath = await download.path();
    const backup = JSON.parse(await fs.readFile(backupPath, 'utf8'));
    assert.equal(backup.type, 'ikiviy-personal-data');
    assert.equal(backup.version, 1);
    assert.ok(backup.favorites.length > 0 && backup.recents.length > 0, 'backup contains local favorites and recent-copy records');
    featurePage.once('dialog', dialog => dialog.accept());
    await featurePage.locator('#personal-data-file').setInputFiles({ name: 'ikiviy-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await featurePage.waitForFunction(() => document.querySelector('#toast').textContent.includes('已从备份恢复'));
    const restoredData = await featurePage.evaluate(() => ({ favorites: JSON.parse(localStorage.getItem('delta-build-favorites') || '[]'), recents: JSON.parse(localStorage.getItem('delta-recent-builds') || '[]') }));
    assert.ok(restoredData.favorites.length > 0 && restoredData.recents.length > 0, 'backup restore replaces both persisted personal-data collections across sources');
    for (const width of [390, 320]) {
      await featurePage.setViewportSize({ width, height: 844 });
      const dimensions = await featurePage.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth]);
      assert.deepEqual(dimensions, [width, width], `multifunction controls avoid horizontal overflow at ${width}px`);
    }
    await featureContext.close();

    const directMapContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'light' });
    const directMapRequests = [];
    directMapContext.on('request', request => directMapRequests.push(new URL(request.url()).pathname));
    await directMapContext.route('**/api/**', route => route.abort());
    const directMap = await directMapContext.newPage();
    await directMap.goto(`${base}?page=maps`, { waitUntil: 'networkidle', timeout: 20000 });
    assert.ok((await directMap.locator('#hub-title').textContent()).includes('地图情报'), 'direct category URLs render on cold load');
    assert.equal(await directMap.locator('.build-card').count(), 0, 'non-armory cold loads do not render hidden loadout cards');
    assert.equal(directMapRequests.some(path => path.endsWith('/data/builds.json') || path.endsWith('/data/tables.json') || path.endsWith('/data/weapon-assets.json')), false, 'non-armory routes do not fetch loadout datasets');
    await directMap.reload({ waitUntil: 'networkidle' });
    assert.ok((await directMap.locator('#hub-title').textContent()).includes('地图情报'), 'refresh preserves a direct category URL');
    await directMapContext.close();

    const hubContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' });
    await hubContext.route('**/api/**', route => route.abort());
    const hub = await hubContext.newPage();
    hub.on('pageerror', error => errors.push(error.message));
    await hub.goto(base, { waitUntil: 'networkidle', timeout: 20000 });
    await hub.waitForSelector('.build-card', { timeout: 10000 });
    assert.equal(await hub.locator('#tool-hub').isHidden(), true, 'opening the site still defaults to the armory');
    assert.equal(await hub.locator('.portal-nav-item').count(), 5, 'the homepage has exactly five top-level tool categories');
    await hub.locator('.portal-nav-item[data-page="maps"]').focus();
    await hub.keyboard.press('Enter');
    assert.equal(await hub.locator('#hub-title').evaluate(el => document.activeElement === el), true, 'keyboard category navigation moves focus to the new page heading');
    assert.equal(await hub.locator('#hub-title').evaluate(el => getComputedStyle(el).outlineColor), 'rgb(240, 74, 99)', 'keyboard heading focus uses the brand-red outline instead of browser blue');
    assert.equal(await hub.locator('#hub-title').evaluate(el => getComputedStyle(el).outlineWidth), '2px');
    assert.ok(await hub.locator('#hub-title').evaluate(el => el.getBoundingClientRect().width < el.parentElement.getBoundingClientRect().width), 'category title focus outline is constrained to the title, not the entire heading row');
    await hub.goto(base, { waitUntil: 'networkidle', timeout: 20000 });
    await hub.waitForSelector('.build-card');
    for (const [route, title, minCards] of [['maps', '地图情报', 10], ['market', '物资市场', 8], ['archive', '任务图鉴', 8], ['tactics', '战术工具', 8]]) {
      await hub.locator(`.portal-nav-item[data-page="${route}"]`).click();
      if (route === 'maps') assert.notEqual(await hub.locator('#hub-title').evaluate(el => document.activeElement === el), true, 'pointer navigation does not force keyboard focus onto the page title');
      assert.equal(await hub.locator('#tool-hub').isVisible(), true, `${route} route reveals the tools page`);
      assert.equal(await hub.locator('#armory').isHidden(), true, `${route} route keeps the armory section independent`);
      assert.ok((await hub.locator('#hub-title').textContent()).includes(title), `${route} route renders its own heading`);
      const heroCopy = await hub.locator('#hero-title').textContent();
      assert.equal(heroCopy, '三角洲行动工具站', `${route} route uses the shared tool-site banner title without repeating the category heading`);
      const expectedEdition = { maps: '地图情报与行动路线', market: '物资市场与制造参考', archive: '任务资料与收集图鉴', tactics: '战术规划与战斗资料' }[route];
      assert.equal(await hub.locator('.edition-label').textContent(), expectedEdition, 'header label follows the selected category');
      assert.ok(await hub.locator('.feature-card').count() >= minCards, `${route} page presents a useful catalogue rather than an empty placeholder`);
      assert.ok((await hub.locator('.sponsor-slot').textContent()).includes('未接入广告'), 'sponsor area is clearly a reservation, not an injected ad');
      if (route === 'maps') {
        assert.equal(await hub.locator('.feature-card-map').count(), 6, 'map intel includes six attributed map preview cards');
        const mapPreview = hub.locator('.feature-card-map img').first();
        assert.match(await mapPreview.evaluate(el => el.closest('a').href), /deltaforce\.th\.gl\/zh-CN\/maps\//, 'map links use a localized TH.GL map route');
        await mapPreview.scrollIntoViewIfNeeded();
        await hub.waitForFunction(() => { const image = document.querySelector('.feature-card-map img'); return image?.complete && image.naturalWidth > 0; }, null, { timeout: 10000 });
        assert.ok(await mapPreview.getAttribute('src'), 'map previews use the identified public map provider');
      }
      for (const width of [390, 320]) {
        await hub.setViewportSize({ width, height: 844 });
        const dimensions = await hub.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth]);
        assert.deepEqual(dimensions, [width, width], `${route} category has no horizontal overflow at ${width}px`);
        if (route !== 'armory') assert.ok(await hub.locator('.feature-card p').first().evaluate(el => parseFloat(getComputedStyle(el).fontSize)) >= 12, 'mobile card descriptions remain readable rather than shrinking to microtext');
      }
      await hub.setViewportSize({ width: 1280, height: 900 });
    }
    await hub.goBack();
    await hub.waitForFunction(() => document.querySelector('#hub-title')?.textContent.includes('任务图鉴'));
    await hub.goBack();
    await hub.waitForFunction(() => document.querySelector('#hub-title')?.textContent.includes('物资市场'));
    await hub.goBack();
    await hub.waitForFunction(() => document.querySelector('#hub-title')?.textContent.includes('地图情报'));
    await hub.goBack();
    await hub.waitForSelector('.build-card');
    assert.equal(await hub.locator('#tool-hub').isHidden(), true, 'browser back restores the default armory route');
    await hub.locator('.portal-nav-item[data-page="market"]').click();
    await hub.locator('[data-trade-field="sale"]').fill('12000');
    await hub.locator('[data-trade-field="cost"]').fill('8000');
    await hub.locator('[data-trade-field="fees"]').fill('500');
    assert.equal(await hub.locator('[data-trade-net]').textContent(), '3,500 哈夫币', 'local resale estimate subtracts user-entered cost and fees');
    assert.match(await hub.locator('[data-trade-margin]').textContent(), /净利率 29\.2%/);
    assert.equal(await hub.evaluate(() => JSON.parse(localStorage.getItem('ikiviy-trade-estimate-v1')).sale), '12000', 'trade estimate inputs persist locally');
    await hub.locator('.portal-nav-item[data-page="archive"]').click();
    const checklist = hub.locator('[data-checklist-list]');
    assert.equal(await checklist.locator('.checklist-row').count(), 6, 'archive has a six-step local checklist');
    await hub.locator('#checklist-new-item').fill('测试新增检查项');
    await hub.locator('[data-checklist-form] button[type="submit"]').click();
    assert.equal(await checklist.locator('.checklist-row').count(), 7, 'players can add a custom checklist row');
    await checklist.locator('.checklist-row').last().locator('input[type="checkbox"]').check();
    assert.equal(await hub.evaluate(() => JSON.parse(localStorage.getItem('ikiviy-personal-checklist-v1')).at(-1).done), true, 'checklist progress persists locally');
    await checklist.locator('.checklist-row').last().locator('[data-remove-check]').click();
    assert.equal(await checklist.locator('.checklist-row').count(), 6, 'players can remove a custom checklist row');
    await hub.locator('.portal-nav-item[data-page="tactics"]').click();
    const budgetPanel = hub.locator('.budget-panel');
    assert.equal(await budgetPanel.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(25, 26, 31)', 'dark theme budget panel uses the dark surface token');
    await hub.locator('#theme-toggle').click();
    assert.equal(await budgetPanel.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)', 'light theme budget panel switches to the light surface');
    assert.equal(await budgetPanel.evaluate(el => getComputedStyle(el).color), 'rgb(23, 23, 25)', 'light theme budget panel text switches to the dark ink token');
    await hub.locator('#theme-toggle').click();
    assert.equal(await budgetPanel.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(25, 26, 31)', 'budget panel returns to dark surface after switching back');
    await hub.locator('#kit-new-name').fill('测试枪械');
    await hub.locator('#kit-new-cost').fill('1000');
    await hub.locator('[data-kit-form] button[type="submit"]').click();
    await hub.locator('#kit-new-name').fill('测试护甲');
    await hub.locator('#kit-new-cost').fill('500');
    await hub.locator('[data-kit-form] button[type="submit"]').click();
    assert.equal(await hub.locator('[data-kit-total]').textContent(), '1,500', 'local budget planner totals user-entered costs');
    await hub.locator('#kit-budget').fill('1000');
    assert.match(await hub.locator('[data-kit-status]').textContent(), /超出预算 500/);
    assert.equal(await hub.evaluate(() => JSON.parse(localStorage.getItem('ikiviy-kit-plan-v1')).length), 2, 'loadout plan persists on this device only');
    assert.equal(await hub.evaluate(() => document.querySelector('.budget-status').dataset.state), 'over');
    await hub.goBack();
    await hub.waitForFunction(() => document.querySelector('#hub-title')?.textContent.includes('任务图鉴'));
    await hub.locator('.portal-nav-item[data-page="armory"]').click();
    await hub.waitForSelector('.build-card');
    assert.equal(await hub.locator('#tool-hub').isHidden(), true, 'the armory navigation returns to the default page');
    await hubContext.close();

    const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: 'no-preference' });
    const phone = await phoneContext.newPage();
    phone.on('pageerror', error => errors.push(error.message));
    await phone.addInitScript(() => { try { Object.defineProperty(AbortSignal, 'timeout', { configurable: true, value: undefined }); } catch (_) {} });
    await phone.goto(base, { waitUntil: 'networkidle', timeout: 20000 });
    await phone.waitForSelector('.build-card', { timeout: 10000 });
    const firstCaption = await phone.locator('#stage-caption').textContent();
    await phone.waitForTimeout(7400);
    assert.equal(await phone.locator('#stage-caption').textContent(), firstCaption, 'touch hero avoids frequent automatic image changes');
    const phoneTitleStyle = await phone.locator('.stage-tech-title').evaluate(el => ({ align: getComputedStyle(el).textAlign, canvas: Boolean(el.querySelector('canvas')), fontSize: parseFloat(getComputedStyle(el).fontSize) }));
    assert.deepEqual(phoneTitleStyle.align, 'left');
    assert.equal(phoneTitleStyle.canvas, false, 'touch heading has no animated canvas');
    assert.ok(phoneTitleStyle.fontSize >= 28, `touch heading uses readable enlarged text: ${phoneTitleStyle.fontSize}px`);
    const phoneCopy = phone.locator('.copy-button').first();
    await phoneCopy.scrollIntoViewIfNeeded();
    await phone.waitForTimeout(100);
    assert.equal(await phone.locator('.copy-button canvas.star-border__light').count(), 0, 'touch copy buttons use a static CSS border, no animated canvas');
    assert.equal(await phoneCopy.evaluate(el => getComputedStyle(el).borderTopStyle), 'solid');
    await phoneCopy.evaluate(el => { window.__copyTapped = false; el.addEventListener('click', () => { window.__copyTapped = true; }, { once: true }); });
    await phoneCopy.tap({ position: { x: 6, y: 18 } });
    assert.equal(await phone.evaluate(() => window.__copyTapped), true, 'static touch copy control remains operable');
    await phone.locator('.import-panel summary').click();
    await phone.locator('#import-url').fill('https://docs.qq.com/sheet/invalid');
    const importButton = phone.locator('#import-form button[type="submit"]');
    await importButton.click();
    await phone.waitForFunction(() => !document.querySelector('#import-form button[type="submit"]').disabled, null, { timeout: 10000 });
    const importStatus = await phone.locator('#import-status').textContent();
    assert.ok(importStatus.includes('公开表格链接') || importStatus.includes('公开访问权限'), `request reaches API without AbortSignal.timeout support: ${importStatus}`);
    assert.equal(importStatus.includes('连接读取服务失败'), false, 'unsupported AbortSignal.timeout does not become a false connection failure');
    const phoneAnimations = await phone.locator('.build-card').first().evaluate(el => ({
      name: getComputedStyle(el.querySelector('.weapon-name')).animationName,
      image: getComputedStyle(el.querySelector('.weapon-photo')).animationName,
      edge: getComputedStyle(el, '::before').animationName,
      scan: getComputedStyle(el.querySelector('.weapon-visual'), '::before').animationName
    }));
    assert.deepEqual(phoneAnimations, { name: 'none', image: 'none', edge: 'none', scan: 'none' }, 'touch cards do not run decorative loops');
    assert.equal(await phone.evaluate(() => [...document.getAnimations()].filter(animation => animation.playState === 'running' && animation.effect?.getComputedTiming().iterations === Infinity).length), 0, 'touch page has no infinite CSS animations after load settles');
    await phone.locator('.stage-tech-title').scrollIntoViewIfNeeded();
    await phone.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await phone.locator('.stage-tech-title').textContent(), '三角洲改枪码图鉴', 'static title remains readable with reduced motion');
    assert.deepEqual(errors, [], `browser should have no errors: ${errors.join('; ')}`);
    await phoneContext.close();
    console.log('UI regression passed: source toggle, dark/light listboxes, KDocs static/budget filters, source/mode counts, budget and price/name sorting, recent copy, three-build comparison, native/fallback share and deep-link restore, personal backup, favorites, desktop StarBorder, static mobile effects, reduced motion and 390/320px overflow.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
