'use strict';
// Anonymous visitor, using the sheet tabs, name box and the site's normal Copy action.
// No user profile, login material, OS clipboard reads or hidden cell endpoints.
const { chromium } = require('playwright-core');
const link = process.argv[2];
const allowed = ['kdocs.cn', 'wps.cn', 'wpscdn.cn', 'wpscdn.com'];
const tabSelector = '.et-status-sheet-item .sheet-name';

function publicResource(url) {
  const { hostname, protocol, port } = new URL(url);
  return protocol === 'https:' && !port && !hostname.includes('wbridge.') &&
    allowed.some(domain => hostname === domain || hostname.endsWith('.' + domain));
}

async function copySheet(page, tab) {
  const name = (await tab.innerText()).trim();
  await tab.click();
  const current = page.locator('.et-status-sheet-item.selected .sheet-name');
  await page.waitForFunction(label => document.querySelector('.et-status-sheet-item.selected .sheet-name')?.textContent.trim() === label, name);
  const address = page.locator('input.edit-box').first();
  async function select(range) {
    await address.click();
    await address.fill(range);
    await address.press('Enter');
    await page.waitForFunction(() => document.querySelector('input.edit-box')?.value === 'A1' && !document.activeElement?.matches('input.edit-box'));
  }
  await select('A1');
  await page.keyboard.press('ControlOrMeta+End');
  await page.waitForFunction(() => /^[A-Z]+[1-9]\d*$/.test(document.querySelector('input.edit-box')?.value) && document.querySelector('input.edit-box').value !== 'A1');
  const end = await address.inputValue();
  const [, letters, row] = /^([A-Z]+)(\d+)$/.exec(end);
  const cols = [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
  if (cols > 128 || row > 3000 || row * cols > 60000) throw new Error('large');
  await select(`A1:${end}`);
  // Capture only the text provided by the page in this copy event.
  const text = page.evaluate(() => new Promise(resolve => {
    const timeout = setTimeout(() => resolve(''), 4000);
    window.addEventListener('copy', event => {
      clearTimeout(timeout);
      const data = event.clipboardData?.getData('text/plain') || '';
      resolve(data.length <= 1500000 ? data : '');
    }, { once: true });
  }));
  await page.keyboard.press('ControlOrMeta+c');
  const tsv = await text;
  if (!tsv || !tsv.includes('\t') || (await current.innerText()).trim() !== name) throw new Error('copy');
  return { name, tsv, rows: Number(row), cols };
}

async function read() {
  if (!/^https:\/\/www\.kdocs\.cn\/l\/[a-zA-Z0-9_-]{5,96}$/.test(link)) throw new Error('link');
  const launchOptions = {
    headless: true,
    chromiumSandbox: process.env.PLAYWRIGHT_NO_SANDBOX === '1' ? false : true,
    timeout: 15000
  };
  if (process.env.PLAYWRIGHT_EXECUTABLE_PATH) launchOptions.executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  else if (process.env.PLAYWRIGHT_USE_BUNDLED !== '1') launchOptions.channel = process.env.PLAYWRIGHT_CHANNEL || 'chrome';
  const browser = await chromium.launch(launchOptions);
  try {
    const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1680, height: 850 }, acceptDownloads: false, serviceWorkers: 'block' });
    page.setDefaultTimeout(6000);
    await page.route('**/*', route => {
      const req = route.request();
      const ok = publicResource(req.url()) && !['image', 'media'].includes(req.resourceType());
      return ok ? route.continue() : route.abort();
    });
    page.on('popup', popup => popup.close().catch(() => {}));
    await page.goto(link, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.locator('canvas.et_main_canvas').waitFor({ timeout: 18000 });
    const invitation = page.getByText('邀请你协作查看文档', { exact: true }).first();
    await invitation.waitFor({ timeout: 4500 }).catch(() => {});
    if (await invitation.isVisible()) {
      await page.keyboard.press('Escape');
      await invitation.waitFor({ state: 'hidden' });
    }
    if (new URL(page.url()).origin !== 'https://www.kdocs.cn') throw new Error('link');
    const tabs = page.locator(tabSelector);
    await tabs.first().waitFor();
    const count = await tabs.count();
    if (count > 20) throw new Error('large');
    const sheets = [];
    let bytes = 0;
    for (let index = 0; index < count; index++) {
      const tab = await copySheet(page, tabs.nth(index));
      bytes += Buffer.byteLength(tab.tsv);
      if (bytes > 8000000) throw new Error('large');
      sheets.push(tab);
    }
    if (count !== await tabs.count() || new Set(sheets.map(s => s.name)).size !== count) throw new Error('tabs');
    return { title: (await page.title()).trim().slice(0, 120), sheets };
  } finally { await browser.close(); }
}

read().then(data => process.stdout.write(JSON.stringify(data))).catch(error => {
  const reason = error.message === 'large' ? 'large' : /executable|distribution .*not found/i.test(error.message) ? 'chrome' : 'unavailable';
  process.stderr.write(reason);
  process.exitCode = 1;
});
