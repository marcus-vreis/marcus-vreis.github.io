import { expect, test } from '@playwright/test';

// Spec §7.2: `/projeto/<slug>` é a mesma home, com o painel do projeto aberto.
const panelOf = (slug: string) => `dialog[data-project-panel="${slug}"]`;

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('o endereço do projeto entrega a home com o painel aberto no topo e link de volta', async ({
    page,
  }) => {
    await page.goto('/projeto/custody-watch');
    const panel = page.locator(panelOf('custody-watch'));
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('heading', { level: 2, name: 'custody-watch' })).toBeVisible();
    await expect(panel.locator('.schematic svg')).toHaveCount(1);
    await expect(panel.locator('[data-panel-close]')).toHaveAttribute('href', '/');
    // A mesma home: hero, índice e Sobre estão na página.
    await expect(page.locator('header.stage h1')).toHaveCount(1);
    await expect(page.locator('#projetos a[data-slug]')).toHaveCount(8);
    await expect(page.locator('#pesquisa')).toHaveCount(1);
    // No fluxo, antes do hero: é o que se vê ao chegar.
    const [p, h] = await Promise.all([panel.boundingBox(), page.locator('header.stage').boundingBox()]);
    expect(p!.y).toBeLessThan(h!.y);
    expect(await panel.evaluate((el) => getComputedStyle(el).position)).toBe('static');
  });

  test('a home sem endereço de projeto não traz painel aberto', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('dialog[data-project-panel]')).toHaveCount(0);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
  });
});

test('com JavaScript o painel vira modal; Esc leva ao início e o voltar reabre', async ({ page }) => {
  await page.goto('/projeto/custody-watch');
  const panel = page.locator(panelOf('custody-watch'));
  await expect(panel).toBeVisible();
  expect(await panel.evaluate((el) => el.matches(':modal'))).toBe(true);
  await expect(panel.getByRole('heading', { level: 2, name: 'custody-watch' })).toBeFocused();
  await expect(page).toHaveURL(/\/projeto\/custody-watch$/);

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.locator('#projetos a[data-slug="custody-watch"]')).toBeFocused();

  await page.goBack();
  await expect(panel).toBeVisible();
  await expect(page).toHaveURL(/\/projeto\/custody-watch$/);
  await page.goForward();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(/:\d+\/$/);
});

test('o link de volta fecha sem recarregar e devolve o foco ao cartão da pesquisa', async ({ page }) => {
  await page.goto('/projeto/uda-ovd');
  const panel = page.locator(panelOf('uda-ovd'));
  await expect(panel).toBeVisible();
  await page.evaluate(() => Object.assign(window, { __samePage: true }));

  await panel.locator('[data-panel-close]').click();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(/:\d+\/$/);
  expect(await page.evaluate(() => (window as unknown as { __samePage?: boolean }).__samePage)).toBe(true);
  await expect(page.locator('#pesquisa a.research-card[href="/projeto/uda-ovd"]')).toBeFocused();
});

test('sob movimento reduzido o painel abre e fecha do mesmo jeito', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/projeto/airwatch');
  const panel = page.locator(panelOf('airwatch'));
  await expect(panel).toBeVisible();
  // Nenhuma animação de script (Web Animations) na abertura.
  expect(
    await page.evaluate(
      () =>
        document.getAnimations().filter((a) => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition))
          .length,
    ),
  ).toBe(0);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page.locator('#projetos a[data-slug="airwatch"]')).toBeFocused();
});

test('em inglês, /en/project/<slug> é a home em inglês com o painel aberto', async ({ page }) => {
  await page.goto('/en/project/visionforge');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  const panel = page.locator(panelOf('visionforge'));
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('heading', { level: 2, name: 'VisionForge' })).toBeFocused();
  const back = panel.locator('[data-panel-close]');
  await expect(back).toHaveAttribute('href', '/en/');
  await expect(back).toContainText('Back to home');
  // O detalhe da cena continua fechado: um painel por vez.
  await expect(page.locator('dialog[data-scene-detail="visionforge"]')).toBeHidden();
});
