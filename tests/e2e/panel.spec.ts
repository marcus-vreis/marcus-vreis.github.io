import { expect, test, type Page } from '@playwright/test';

// Spec §7.1 e §7.3: as linhas do índice são links para `/projeto/<slug>`; com
// JavaScript o clique abre o painel na própria home, sem carregar outro documento.
const panelOf = (slug: string) => `dialog[data-project-panel="${slug}"]`;
const rowOf = (slug: string) => `#projetos a[data-slug="${slug}"]`;
const HOME = /:\d+\/$/;

/** Marca a janela; se a página recarregar, a marca some. */
const markPage = (page: Page) => page.evaluate(() => Object.assign(window, { __samePage: true }));
const samePage = (page: Page) =>
  page.evaluate(() => (window as unknown as { __samePage?: boolean }).__samePage === true);

/** Quantas animações criadas por script existem, fora as de CSS da página. */
const scriptedCount = (page: Page) =>
  page.evaluate(
    () =>
      document.getAnimations().filter((a) => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition))
        .length,
  );

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a linha do índice é um link comum: leva ao endereço com o painel aberto no fluxo', async ({ page }) => {
    await page.goto('/');
    await page.locator(rowOf('custody-watch')).click();
    await expect(page).toHaveURL(/\/projeto\/custody-watch$/);
    const panel = page.locator(panelOf('custody-watch'));
    await expect(panel.getByRole('heading', { level: 2, name: 'custody-watch' })).toBeVisible();
    expect(await panel.evaluate((el) => getComputedStyle(el).position)).toBe('static');
    await expect(panel.locator('[data-panel-close]')).toHaveAttribute('href', '/');
  });
});

test('clicar na linha abre o painel como modal, sem recarregar, e muda o endereço', async ({ page }) => {
  await page.goto('/');
  await markPage(page);
  const row = page.locator(rowOf('custody-watch'));
  await row.click();

  const panel = page.locator(panelOf('custody-watch'));
  await expect(panel).toBeVisible();
  await expect(page).toHaveURL(/\/projeto\/custody-watch$/);
  expect(await samePage(page)).toBe(true);
  expect(await panel.evaluate((el) => el.matches(':modal'))).toBe(true);

  // Diálogo nomeado pelo título, e o foco vai para ele.
  const heading = panel.getByRole('heading', { level: 2, name: 'custody-watch' });
  await expect(heading).toBeFocused();
  await expect(page.getByRole('dialog', { name: 'custody-watch' })).toBeVisible();
  await expect(panel).toHaveAttribute('aria-labelledby', 'panel-custody-watch-title');

  // Foco preso: o resto da página fica inerte e não recebe foco.
  expect(
    await row.evaluate((el) => {
      (el as HTMLElement).focus();
      return document.activeElement === el;
    }),
  ).toBe(false);
  await expect(heading).toBeFocused();
});

test('Esc fecha, volta ao endereço da home e devolve o foco à linha', async ({ page }) => {
  await page.goto('/');
  await markPage(page);
  await page.locator(rowOf('airwatch')).click();
  const panel = page.locator(panelOf('airwatch'));
  await expect(panel).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(HOME);
  await expect(page.locator(rowOf('airwatch'))).toBeFocused();
  expect(await samePage(page)).toBe(true);

  // Fechar voltou uma entrada: o avançar reabre.
  await page.goForward();
  await expect(panel).toBeVisible();
  await expect(page).toHaveURL(/\/projeto\/airwatch$/);
  await expect(panel.getByRole('heading', { level: 2 })).toBeFocused();
});

test('o voltar do navegador fecha o painel e o avançar reabre', async ({ page }) => {
  await page.goto('/');
  await markPage(page);
  await page.locator(rowOf('imagelab')).click();
  const panel = page.locator(panelOf('imagelab'));
  await expect(panel).toBeVisible();

  await page.goBack();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(HOME);
  await expect(page.locator(rowOf('imagelab'))).toBeFocused();

  await page.goForward();
  await expect(panel).toBeVisible();
  await expect(page).toHaveURL(/\/projeto\/imagelab$/);

  await page.goBack();
  await expect(panel).toBeHidden();
  expect(await samePage(page)).toBe(true);
});

test('o link de volta do painel fecha sem recarregar', async ({ page }) => {
  await page.goto('/');
  await markPage(page);
  await page.locator(rowOf('imagelab')).click();
  const panel = page.locator(panelOf('imagelab'));
  await expect(panel).toBeVisible();

  await panel.locator('[data-panel-close]').click();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(HOME);
  await expect(page.locator(rowOf('imagelab'))).toBeFocused();
  expect(await samePage(page)).toBe(true);
});

test('o painel cresce a partir do retângulo da linha (FLIP)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  // Clique e leitura no mesmo passo: o primeiro quadro é o da linha.
  const first = await page.evaluate((selector) => {
    const row = document.querySelector<HTMLAnchorElement>(selector)!;
    row.click();
    const dialog = document.querySelector('dialog[data-project-panel="custody-watch"]')!;
    const [anim] = dialog.getAnimations();
    return anim ? String(anim.effect && (anim.effect as KeyframeEffect).getKeyframes()[0].transform) : null;
  }, rowOf('custody-watch'));
  expect(first).toMatch(/^translate\(/);

  const panel = page.locator(panelOf('custody-watch'));
  await expect(panel).toBeVisible();
  // Terminada a abertura, nada fica preso ao painel.
  await expect.poll(() => panel.evaluate((el) => el.getAnimations().length)).toBe(0);
  expect(await panel.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
});

test('sob movimento reduzido abre e fecha pela linha sem animação', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator(rowOf('coffeebean')).click();
  const panel = page.locator(panelOf('coffeebean'));
  await expect(panel).toBeVisible();
  expect(await scriptedCount(page)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  expect(await scriptedCount(page)).toBe(0);
  await expect(page.locator(rowOf('coffeebean'))).toBeFocused();
});

test('o endereço direto continua abrindo o painel, e dali outra linha abre sem recarregar', async ({ page }) => {
  await page.goto('/projeto/custody-watch');
  const first = page.locator(panelOf('custody-watch'));
  await expect(first).toBeVisible();
  await markPage(page);

  await page.keyboard.press('Escape');
  await expect(first).toBeHidden();
  await expect(page).toHaveURL(HOME);

  await page.locator(rowOf('sorting-hub')).click();
  const second = page.locator(panelOf('sorting-hub'));
  await expect(second).toBeVisible();
  await expect(page).toHaveURL(/\/projeto\/sorting-hub$/);

  await page.keyboard.press('Escape');
  await expect(second).toBeHidden();
  await expect(page).toHaveURL(HOME);

  // O voltar percorre o histórico de volta ao primeiro painel, na mesma página.
  await page.goBack();
  await expect(first).toBeVisible();
  await expect(page).toHaveURL(/\/projeto\/custody-watch$/);
  await expect(second).toBeHidden();
  expect(await samePage(page)).toBe(true);
});

test('em inglês a linha abre o painel em /en/project/<slug>, com o seletor de idioma no projeto', async ({
  page,
}) => {
  await page.goto('/en/');
  await page.locator(rowOf('visionforge')).click();
  const panel = page.locator(panelOf('visionforge'));
  await expect(panel).toBeVisible();
  await expect(page).toHaveURL(/\/en\/project\/visionforge$/);
  await expect(panel.getByRole('heading', { level: 2, name: 'VisionForge' })).toBeFocused();
  await expect(panel.getByRole('link', { name: 'Português' })).toHaveAttribute('href', '/projeto/visionforge');
  await expect(panel.locator('[data-panel-close]')).toHaveAttribute('href', '/en/');
  // O detalhe da cena é outro diálogo e continua fechado.
  await expect(page.locator('dialog[data-scene-detail="visionforge"]')).toBeHidden();
});

test('o título da aba acompanha o painel: abrir, fechar, voltar e avançar', async ({ page }) => {
  await page.goto('/projeto/visionforge');
  const projectTitle = await page.title();
  await page.goto('/');
  const homeTitle = await page.title();
  expect(projectTitle).not.toBe(homeTitle);

  const panel = page.locator(panelOf('visionforge'));
  await page.locator(rowOf('visionforge')).click();
  await expect(panel).toBeVisible();
  await expect(page).toHaveTitle(projectTitle);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page).toHaveTitle(homeTitle);
  await page.goForward();
  await expect(page).toHaveTitle(projectTitle);
  await page.goBack();
  await expect(page).toHaveTitle(homeTitle);
});

test('no endereço direto, fechar o painel devolve o título da home', async ({ page }) => {
  await page.goto('/');
  const homeTitle = await page.title();
  await page.goto('/projeto/uda-ovd');
  await expect(page.locator(panelOf('uda-ovd'))).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(HOME);
  await expect(page).toHaveTitle(homeTitle);
});

test('o detalhe aberto de dentro da cena também leva o título do projeto', async ({ page }) => {
  await page.goto('/');
  const homeTitle = await page.title();
  await page.locator('[data-scene="visionforge"] [data-scene-more]').click();
  await expect(page.locator('dialog[data-scene-detail="visionforge"]')).toBeVisible();
  await expect(page).toHaveTitle(`VisionForge — ${homeTitle}`);
  await page.goBack();
  await expect(page).toHaveTitle(homeTitle);
  await page.goForward();
  await expect(page).toHaveTitle(`VisionForge — ${homeTitle}`);
});

test('recarregar com o painel aberto pela linha: fechar ainda volta à home, sem empilhar outra', async ({ page }) => {
  await page.goto('/');
  await page.locator(rowOf('airwatch')).click();
  const panel = page.locator(panelOf('airwatch'));
  await expect(panel).toBeVisible();
  await page.reload();
  await expect(panel).toBeVisible();

  const entries = await page.evaluate(() => history.length);
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(HOME);
  await expect(panel).toBeHidden();
  expect(await page.evaluate(() => history.length)).toBe(entries);
  // Voltou uma entrada: o avançar reabre.
  await page.goForward();
  await expect(page).toHaveURL(/\/projeto\/airwatch$/);
  await expect(panel).toBeVisible();
});
