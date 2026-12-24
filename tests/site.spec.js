// What the site has to do in every browser. These tests look at behaviour and
// not at pixels, because everything on the page moves.

import { expect, test } from '@playwright/test';

const PAGES = ['/', '/privacy/', '/a/page/that/is/missing'];
const PROJECTS = [
  'lucid-chain', 'shoal', 'alma', 'cta-catalogue', 'lunar-lander',
  'lhcb-cooling', 'sla-wizard', 'collector-events', 'leia-runner', 'uvlhub',
];

// Opens a page and waits until its text has its final size, because the font
// moves everything a little when it arrives.
async function open(page, path) {
  await page.goto(path);
  await expect(page.locator('html')).toHaveClass(/js/);
  await page.evaluate(() => document.fonts.ready.then(() => null));
  if (path.startsWith('/#') || path === '/') await expect(page.locator('.stage__path')).not.toBeEmpty();
}

// Collects everything that goes wrong on a page, blocked resources included.
function watch(page) {
  const problems = [];
  page.on('pageerror', (error) => problems.push(`error: ${error.message}`));
  page.on('console', (message) => {
    // Browsers log the 404 of the missing page itself, which is the point.
    const expected = message.location().url.endsWith('/is/missing') && message.text().includes('404');
    if (message.type() === 'error' && !expected) problems.push(`console: ${message.text()}`);
  });
  page.on('requestfailed', (request) => problems.push(`not loaded: ${request.url()}`));
  page.on('response', (response) => {
    const missing = response.status() >= 400 && !response.request().isNavigationRequest();
    if (missing) problems.push(`${response.status()}: ${response.url()}`);
  });
  return problems;
}

// How many different colours a canvas shows, and a number that changes when
// the drawing does.
const look = (canvas) => canvas.evaluate((element) => {
  const { data } = element.getContext('2d').getImageData(0, 0, element.width, element.height);
  const colours = new Set();
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const colour = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    colours.add(colour);
    sum = (Math.imul(sum, 31) + colour) | 0;
  }
  return { colours: colours.size, sum };
});

const drawn = (canvas) => expect.poll(async () => (await look(canvas)).colours, 'the canvas is empty').toBeGreaterThan(3);

async function moving(canvas) {
  const { sum } = await look(canvas);
  await expect.poll(async () => (await look(canvas)).sum, 'the canvas stands still').not.toBe(sum);
}

// Kept in the report, to see how the page looks in each browser. In WebKit it
// makes the console complain about a style that Playwright adds, so the tests
// that read the console take none.
async function photo(page, testInfo, name) {
  await testInfo.attach(name, { body: await page.screenshot(), contentType: 'image/png' });
}

const centre = (page, id) => page.locator(`#${id}`).evaluate((element) => element.scrollIntoView({ block: 'center' }));

for (const path of PAGES) {
  test(`${path} loads without problems and fits the screen`, async ({ page }) => {
    const problems = watch(page);
    await open(page, path);
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForTimeout(1000); // a few frames of everything
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, 'the page scrolls sideways').toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });
}

test('the portrait and the greeting are drawn and move', async ({ page }, testInfo) => {
  await open(page, '/');
  const portrait = page.locator('.portrait canvas');
  await drawn(portrait);
  await moving(portrait);
  await page.waitForTimeout(1500); // the portrait takes a moment to appear
  await photo(page, testInfo, 'home');

  await page.locator('#contact').evaluate((element) => element.scrollIntoView());
  const banner = page.locator('.banner');
  await drawn(banner);
  await moving(banner);
  await photo(page, testInfo, 'contact');
});

for (const id of PROJECTS) {
  test(`${id} has its animation`, async ({ page }, testInfo) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await open(page, '/');
    await expect(page.locator('.project')).toHaveCount(PROJECTS.length);
    await centre(page, id);
    await expect(page.locator('.stage__path')).toHaveText(`work/${id}`);
    await expect(page.locator(`#${id}`)).toHaveClass(/is-current/);
    await page.waitForTimeout(500); // past the noise between projects
    const screen = page.locator('.stage__screen');
    await drawn(screen);
    await moving(screen);
    await photo(page, testInfo, id);
    expect(errors).toEqual([]);
  });
}

test('the lander can be flown', async ({ page }) => {
  await open(page, '/');
  await centre(page, 'lunar-lander');
  await page.getByRole('button', { name: 'Fly it' }).click();
  const burn = page.getByRole('button', { name: 'Burn' });
  await expect(burn).toBeVisible();
  await expect(page.locator('.stage__note')).toContainText('Land on the lime');

  // It has to go on when the screen changes size.
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: width - 60, height });
  await page.waitForTimeout(300);
  await expect(burn).toBeVisible();
  await expect(page.getByRole('button', { name: 'Stop' })).toBeFocused();

  const before = await page.evaluate(() => window.scrollY);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowUp');
  expect(await page.evaluate(() => window.scrollY), 'the arrow keys scroll the page').toBe(before);

  await page.keyboard.press('Escape');
  await expect(burn).toBeHidden();
  await expect(page.getByRole('button', { name: 'Fly it' })).toBeVisible();
  await expect(page.locator('.stage__note')).toContainText('autopilot');
});

test('the pause button stops and resumes the motion', async ({ page }) => {
  await open(page, '/');
  const portrait = page.locator('.portrait canvas');
  await drawn(portrait);
  await page.getByRole('button', { name: 'Pause animations' }).click();
  await expect(page.locator('html')).toHaveClass(/still/);
  await page.waitForTimeout(200);
  const { sum } = await look(portrait);
  await page.waitForTimeout(600);
  expect((await look(portrait)).sum, 'the portrait still moves').toBe(sum);

  await page.getByRole('button', { name: 'Play animations' }).click();
  await moving(portrait);
});

test('the shell reads the page', async ({ page }) => {
  await open(page, '/');
  const opener = page.getByRole('button', { name: 'Shell' });
  await opener.click();
  const input = page.getByRole('textbox', { name: 'Command' });
  const output = page.getByRole('log');
  await expect(input).toBeFocused();

  const run = async (command) => {
    await input.fill(command);
    await input.press('Enter');
  };
  await run('ls work');
  await expect(output).toContainText(PROJECTS.join('  '));

  await input.fill('cat sho');
  await input.press('Tab');
  await expect(input).toHaveValue('cat shoal ');
  await input.press('Enter');
  await expect(output.getByRole('link', { name: 'https://shoal.dangalcan.com' })).toBeVisible();

  await run('clear');
  await run('cat education.txt');
  await expect(output).toContainText('PhD in Computer Engineering');
  await expect(output).not.toContainText('Debate');
  await run('cat beyond.txt');
  await expect(output).toContainText('Debate');

  await run('<b>hi</b>');
  await expect(output).toContainText('command not found: <b>hi</b>');

  await run('cd about');
  await expect(page.locator('.bar a[aria-current]')).toContainText('about');

  await input.press('Escape');
  await expect(page.locator('#shell')).toBeHidden();
  await expect(opener).toBeFocused();

  await opener.click();
  await run('exit');
  await expect(page.locator('#shell')).toBeHidden();
});

test('links lead to their section', async ({ page }) => {
  const top = (id) => page.locator(`#${id}`).evaluate((element) => Math.abs(Math.round(element.getBoundingClientRect().top)));
  await open(page, '/#contact');
  await expect.poll(() => top('contact')).toBeLessThanOrEqual(2);
  await open(page, '/privacy/');
  await page.getByRole('link', { name: 'work' }).click();
  await expect.poll(() => top('work')).toBeLessThanOrEqual(2);
  await expect(page.locator('.bar a[aria-current]')).toContainText('work');
});

// Phones set to large text give the page fewer pixels than any phone has.
test.describe('on a narrow page', () => {
  test.use({ viewport: { width: 280, height: 560 } });

  test('everything fits', async ({ page }) => {
    await open(page, '/');
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, 'the page scrolls sideways').toBeLessThanOrEqual(0);
    const hidden = await page.locator('.bar__windows').evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(hidden, 'the status bar cuts a section').toBeLessThanOrEqual(0);
  });
});

// Real touches and forced dark mode can only be asked for in Chromium.
test.describe('Chrome on a phone', () => {
  test.skip(({ browserName, isMobile }) => browserName !== 'chromium' || !isMobile);

  test('the name gets its weight back after a touch', async ({ page, context }) => {
    await open(page, '/');
    const letter = page.locator('.name__line').nth(1).locator('span').nth(2);
    const weight = () => letter.evaluate((element) => Number(getComputedStyle(element).fontWeight));
    const { x, y, height } = await letter.boundingBox();
    const devtools = await context.newCDPSession(page);
    const finger = (type, ...touchPoints) => devtools.send('Input.dispatchTouchEvent', { type, touchPoints });
    await finger('touchStart', { x, y: y + height / 2 });
    for (let i = 1; i < 5; i++) await finger('touchMove', { x: x + i * 6, y: y + height / 2 });
    await finger('touchEnd');
    await page.waitForTimeout(500);
    await expect.poll(weight, 'the letter stays thin').toBe(800);
  });

  test('the colours stay as they are when Chrome darkens pages', async ({ page, context }) => {
    await open(page, '/');
    // The colours only change when they are painted, so this looks at a point
    // of the status bar and another of the page.
    const { width, height } = page.viewportSize();
    const points = async () => Promise.all([height - 40, 4].map(async (y) => {
      const shot = await page.screenshot({ clip: { x: width - 4, y, width: 1, height: 1 } });
      return shot.toString('base64');
    }));
    const before = await points();
    const devtools = await context.newCDPSession(page);
    await devtools.send('Emulation.setAutoDarkModeOverride', { enabled: true });
    await page.waitForTimeout(300);
    expect(await points()).toEqual(before);
  });
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('everything is there and nothing moves', async ({ page }) => {
    await open(page, '/');
    await expect(page.getByRole('button', { name: 'Play animations' })).toBeVisible();
    const portrait = page.locator('.portrait canvas');
    await drawn(portrait);
    const { sum } = await look(portrait);
    await page.waitForTimeout(600);
    expect((await look(portrait)).sum).toBe(sum);
    await centre(page, 'shoal');
    await drawn(page.locator('.stage__screen'));
    await expect(page.locator('.lede')).toHaveCSS('clip-path', 'none');
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the page reads in full', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.portrait img')).toBeVisible();
    await expect(page.locator('.stage')).toBeHidden();
    for (const id of PROJECTS) await expect(page.locator(`#${id} p`)).toBeVisible();
    await expect(page.locator('.lede')).toHaveCSS('clip-path', 'none');
  });
});
