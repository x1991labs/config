const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const local = pathToFileURL(path.resolve(__dirname, '../public/index.html')).href;
const url = process.argv[2] || local;
const file = (name, text) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
    args: process.env.RESOLVE_IP
      ? ['--host-resolver-rules=MAP config.x1991.app ' + process.env.RESOLVE_IP]
      : [],
  });
  try {
    const page = await browser.newPage();
    const errors = [],
      requests = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('request', (r) => requests.push(r.url()));
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            window.lastReport = text;
          },
        },
      }),
    );
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('tbody tr').count(), 9);
    for (const width of [320, 375, 390, 720, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () =>
            document.body.scrollWidth <= innerWidth &&
            document.querySelector('.tabs').scrollWidth <=
              document.querySelector('.tabs').clientWidth,
        ),
        String(width),
      );
    }
    await page.click('#guide');
    await page.keyboard.press('Escape');
    await page.click('#theme');
    await page.click('#theme');
    assert.equal(await page.getAttribute('html', 'data-theme'), 'dark');
    console.log(
      'Initial assets:',
      requests.map((u) => u.split('/').pop()),
    );
    requests.length = 0;
    await page.setInputFiles('#both', [file('.env.unchanged', 'SAMPLE=1'), file('.env.bad', '\0')]);
    await page.waitForSelector('#errors:not(:empty)');
    assert.equal(await page.locator('tbody tr').count(), 9);
    const canary = 'SYNTHETIC_297';
    await page.setInputFiles('#both', [
      file('.env.a', 'LEFT=only\nBOTH=old\nEQUAL=yes\nEMPTY='),
      file('.env.b', 'BOTH=' + canary + '\nRIGHT=<img src=x>\nEQUAL=yes\nEMPTY=1'),
    ]);
    await page.waitForSelector('td.masked');
    assert.equal(await page.locator('tbody tr').count(), 5);
    assert.equal(await page.getAttribute('#reveal', 'aria-checked'), 'false');
    assert.ok(!(await page.content()).includes(canary));
    await page.click('#reveal');
    assert.ok((await page.innerText('tbody')).includes(canary));
    assert.equal(await page.locator('tbody img').count(), 0);
    await page.click('#reveal');
    await page.click('.tabs button:nth-child(3)');
    assert.equal(await page.locator('tbody tr').count(), 2);
    await page.fill('#query', 'both');
    assert.equal(await page.locator('tbody tr').count(), 1);
    await page.click('#copy');
    const text = await page.evaluate(() => window.lastReport);
    assert.match(text, /Missing: LEFT/);
    assert.doesNotMatch(text, /SYNTHETIC|<img|old|only|EQUAL/);
    await page.click('#swap');
    assert.equal(await page.innerText('tbody tr:first-child th'), 'RIGHT');
    await page.click('#clear');
    assert.equal(await page.locator('tbody tr').count(), 0);
    assert.equal(await page.inputValue('#query'), '');
    const paste = async (id, input) => {
      await page.click(id + ' .paste');
      await page.fill('#content', input);
      await page.click('#apply');
    };
    await paste('#a', 'X=old\nX=again\nbad line');
    await paste('#b', 'X=new');
    assert.equal(await page.locator('.Changed').count(), 1);
    assert.match(await page.innerText('#warnings'), /2 parser/);
    await page.evaluate(() => {
      const dt = new DataTransfer();
      dt.items.add(new File(['Y=1'], '.env.saved'));
      document
        .querySelector('#b')
        .dispatchEvent(
          new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }),
        );
    });
    await page.waitForSelector('.Missing');
    assert.equal(await page.locator('.Extra').count(), 1);
    const large = Array.from({ length: 91 }, (_, i) => 'K' + i + '=' + i).join('\n');
    await paste('#a', large);
    await page.click('#next');
    assert.equal(await page.locator('tbody tr').count(), 12);
    await page.click('#clear');
    assert.equal(await page.locator('tbody tr').count(), 0);
    await page.waitForTimeout(300);
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    if (url.startsWith('http'))
      assert.deepEqual(
        await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]),
        [0, 0, ''],
      );
    console.log(
      'Comparison, file drop, paste, swap, filters, report, paging and clearing passed. No requests during use.',
    );
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
