'use strict';
const assert = require('node:assert/strict');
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
    await staticContext.close();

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
    console.log('UI regression passed: source toggle, dark/light listboxes and four counts, KDocs persistence, favorites, desktop StarBorder, static high-contrast mobile effects, larger static title, reduced motion and 390/320px overflow.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
