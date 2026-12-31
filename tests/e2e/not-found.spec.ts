import { expect, test } from '@playwright/test';
import { UI } from '../../src/lib/ui-strings';

// O GitHub Pages responde `/404.html`, com status 404, em todo endereço que não
// existe; o `astro preview` faz o mesmo.
for (const path of ['/nao-existe', '/en/project/nao-existe']) {
  test(`${path} mostra a 404 do site nos dois idiomas`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response!.status()).toBe(404);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText(UI.pt.notFound.title);
    await expect(page.getByText(UI.pt.notFound.body)).toBeVisible();

    const en = page.locator('main [lang="en"]');
    await expect(en.getByRole('heading', { level: 2 })).toHaveText(UI.en.notFound.title);
    await expect(en.getByText(UI.en.notFound.body)).toBeVisible();
    await expect(en.getByRole('link', { name: UI.en.backLabel })).toHaveAttribute('href', '/en/');
  });
}

test('a 404 tem uma ação primária, que volta à home', async ({ page }) => {
  await page.goto('/nao-existe');
  const primary = page.locator('.cr-btn:not(.cr-btn--ghost)');
  await expect(primary).toHaveCount(1);
  await expect(primary).toHaveText(UI.pt.backLabel);
  await primary.click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.locator('header.hero h1')).toBeVisible();
});

test('a 404 fica fora dos buscadores: noindex, sem canonical nem hreflang', async ({ page }) => {
  await page.goto('/nao-existe');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('link[rel="canonical"], link[rel="alternate"]')).toHaveCount(0);
  await page.goto('/');
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
});

test('no celular a 404 não abre rolagem lateral', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/nao-existe');
  const { scroll, client } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(scroll).toBeLessThanOrEqual(client);
});
