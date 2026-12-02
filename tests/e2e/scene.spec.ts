import { expect, test, type Page } from '@playwright/test';
import data from '../../src/data/visionforge-replicates.json' with { type: 'json' };

const SCENE = '#projetos [data-scene="visionforge"]';
const LINKS = [
  'https://marcus-vreis.github.io/visionforge-site/',
  'https://pypi.org/project/visionforge-studio/',
  'https://doi.org/10.5281/zenodo.23425765',
  'https://github.com/marcus-vreis/VisionForge',
];

/** Rola até o progresso `p` do trilho (mesma conta do `animation-range`). */
async function scrollToProgress(page: Page, p: number) {
  await page.evaluate((p) => {
    const track = document.querySelector<HTMLElement>('[data-scene] .scene-track')!;
    const top = track.getBoundingClientRect().top + window.scrollY;
    const v = window.innerHeight;
    const start = top - 0.6 * v;
    const end = top + track.offsetHeight - v;
    document.documentElement.style.scrollBehavior = 'auto';
    window.scrollTo(0, start + p * (end - start));
  }, p);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

const opacityOf = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => Number(getComputedStyle(el).opacity));

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a cena do VisionForge é HTML real, com texto, número e links', async ({ page }) => {
    await page.goto('/');
    const scene = page.locator(SCENE);
    await expect(scene.getByRole('heading', { level: 3, name: 'VisionForge' })).toBeVisible();
    await expect(scene.locator('.copy p')).toHaveCount(2);
    await expect(scene.locator('.metric-value')).toHaveText('94,3%');
    const hrefs = await scene
      .locator('.links a')
      .evaluateAll((els) => els.map((el) => el.getAttribute('href')));
    expect(hrefs).toEqual(LINKS);
    await expect(scene.locator('img.shot')).toHaveAttribute('alt', /réplicas multi-seed/);
    await expect(scene.locator('svg.seed')).toHaveCount(data.seeds.length);
    await expect(scene.locator('.plot-grid')).toHaveAttribute('aria-hidden', 'true');
  });
});

// `test.use({ reducedMotion })` não chega à página nesta versão do runner;
// `emulateMedia` chega (como no teste do hero em navigation.spec.ts).
test.describe('movimento reduzido', () => {
  test('a cena fica parada no estado final, sem prender a rolagem', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
    const track = page.locator(`${SCENE} .scene-track`);
    expect(await track.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
    expect(
      await page.locator(`${SCENE} .scene-pin`).evaluate((el) => getComputedStyle(el).position),
    ).toBe('static');
    for (const p of [0, 0.5, 1]) {
      await scrollToProgress(page, p);
      expect(await opacityOf(page, `${SCENE} .scene-content`)).toBe(1);
      expect(await opacityOf(page, `${SCENE} svg.band`)).toBe(1);
    }
  });
});

test.describe('com movimento', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  test('a rolagem monta a cena e a desfaz na ordem inversa', async ({ page }) => {
    await page.goto('/');
    await scrollToProgress(page, 0.02);
    expect(await opacityOf(page, `${SCENE} .scene-content`)).toBe(0);
    expect(await opacityOf(page, `${SCENE} svg.band`)).toBe(0);

    await scrollToProgress(page, 0.6);
    expect(await opacityOf(page, `${SCENE} .scene-content`)).toBe(1);
    expect(await opacityOf(page, `${SCENE} svg.band`)).toBe(1);

    // Saindo: o conteúdo já foi, as curvas ainda estão.
    await scrollToProgress(page, 0.8);
    expect(await opacityOf(page, `${SCENE} .scene-content`)).toBe(0);
    expect(await opacityOf(page, `${SCENE} .axis-line`)).toBe(1);
  });

  test('foco de teclado dentro da cena mostra o conteúdo em qualquer ponto da rolagem', async ({
    page,
  }) => {
    await page.goto('/');
    await scrollToProgress(page, 0.02);
    await page.locator(`${SCENE} .links a`).first().focus();
    expect(await opacityOf(page, `${SCENE} .scene-content`)).toBe(1);
  });
});

test('a cena em inglês usa os textos em inglês', async ({ page }) => {
  await page.goto('/en/');
  const scene = page.locator(SCENE);
  await expect(scene.locator('.metric-value')).toHaveText('94.3%');
  await expect(scene.locator('.metric-label')).toHaveText('test accuracy, mean of 10 seeds');
  await expect(scene.locator('.links a').first()).toHaveText('Documentation ↗');
});
