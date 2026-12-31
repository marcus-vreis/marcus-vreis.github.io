import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MARK } from '../../src/lib/brand';
import { githubFieldOf } from '../../src/lib/github/content-repos';
import { parseSnapshot } from '../../src/lib/github/snapshot';
import { latestRelease } from '../../src/lib/index-rows';
import { PALETTE } from '../../src/lib/tokens';
import { UI } from '../../src/lib/ui-strings';

const PROJECTS = [
  'visionforge',
  'custody-watch',
  'airwatch',
  'imagelab',
  'coffeebean',
  'cv-knn',
  'sorting-hub',
  'ritmo',
];
const MOODS = ['formado', 'a-todo-vapor', 'ativo', 'bocejando', 'cochilando', 'dormindo'];

function hexToRgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

test('o índice lista os oito projetos públicos na ordem do conteúdo', async ({ page }) => {
  await page.goto('/');
  const slugs = await page
    .locator('#projetos a[data-slug]')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-slug')));
  expect(slugs).toEqual(PROJECTS);
});

// O humor exato muda com os dados de cada dia; o teste verifica a forma,
// e a regra fica coberta pelos testes de unidade de mood.ts.
test('cada ficha diz o humor em palavras, o dado que o justifica e traz esquemático', async ({ page }) => {
  await page.goto('/');
  for (const row of await page.locator('#projetos a[data-slug]').all()) {
    expect(MOODS).toContain(await row.getAttribute('data-mood'));
    await expect(row.locator('.mood')).not.toBeEmpty();
    await expect(row.locator('.detail')).not.toBeEmpty();
    await expect(row.locator('.detail')).toContainText('último commit');
    await expect(row.locator('.schematic svg')).toHaveCount(1);
  }
});

test('a pesquisa de mestrado e as publicações ficam no Sobre, com links diretos para os artigos', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#projetos a[data-slug="uda-ovd"]')).toHaveCount(0);
  await expect(page.locator('#pesquisa a.research-card[href="/projeto/uda-ovd"]')).toHaveCount(1);
  await expect(page.locator('#publicacoes .pub-card')).toHaveCount(4);
  await expect(page.locator('#publicacoes .pub-title-link')).toHaveCount(4);
  await expect(page.locator('.topbar-icons .icon-btn')).toHaveCount(6);
});

// O projeto muda com os dados de cada dia: vale a tag mais nova do instantâneo.
test('a última release publicada é a tag mais recente do instantâneo', async ({ page }) => {
  const snapshot = parseSnapshot(
    JSON.parse(readFileSync(join(process.cwd(), 'src/data/github-snapshot.json'), 'utf-8')),
  );
  const release = latestRelease(Object.values(snapshot.repos))!;
  // O título da ficha é livre e pode não ser o nome do repositório: quem liga
  // os dois é o campo `github` do MDX, e o nome exibido é o da linha do índice.
  const slug = PROJECTS.find(
    (s) =>
      githubFieldOf(readFileSync(join(process.cwd(), `src/content/projects/pt/${s}.mdx`), 'utf-8')) ===
      release.repo,
  );
  expect(slug, `nenhum projeto do índice tem github: ${release.repo}`).toBeDefined();
  await page.goto('/');
  const row = page.locator(`#projetos a[data-slug="${slug}"]`);
  await expect(row.locator('.detail')).toContainText(release.latestTag!);
  await expect(page.locator('.stat-release-link')).toHaveAttribute('href', (await row.getAttribute('href'))!);
  await expect(page.locator('.stat-release-project')).toHaveText((await row.locator('.title').innerText()).trim());
  await expect(page.locator('.stat-release .cr-tag')).toHaveText(release.latestTag!);
});

// O endereço do projeto é a home com o painel aberto (spec §7.2).
test('uma ficha do índice leva à especificação técnica do projeto', async ({ page }) => {
  await page.goto('/');
  await page.locator('#projetos a[data-slug="custody-watch"]').click();
  await expect(page).toHaveURL(/\/projeto\/custody-watch\/?$/);
  const panel = page.locator('dialog[data-project-panel="custody-watch"]');
  await expect(panel.getByRole('heading', { level: 2 })).toHaveText('custody-watch');
  await expect(panel.locator('.schematic svg')).toHaveCount(1);
});

test('o seletor de idioma preserva o projeto aberto', async ({ page }) => {
  await page.goto('/projeto/uda-ovd');
  await page.locator('dialog[open]').getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/project\/uda-ovd\/?$/);
  await page.locator('dialog[open]').getByRole('link', { name: 'Português' }).click();
  await expect(page).toHaveURL(/\/projeto\/uda-ovd\/?$/);
});

// No Safari/WebKit o Tab só pára em controles de formulário e botões; links entram
// com Option+Tab (ou ajuste do sistema). O teste vale para Chromium e Firefox.
test('o índice é percorrível por teclado', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Tab não foca links no WebKit por padrão');
  await page.goto('/');
  const rows = page.locator('#projetos a[data-slug]');
  await rows.first().focus();
  await expect(rows.first()).toBeFocused();
  // A segunda ficha tem uma cena antes dela, no mesmo item: o Tab passa pelos
  // links e pelo "Saber mais" da cena, na ordem, e chega à ficha.
  const sceneControls = page.locator('#projetos [data-scene="custody-watch"] a');
  const count = await sceneControls.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    await page.keyboard.press('Tab');
    await expect(sceneControls.nth(i)).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(rows.nth(1)).toBeFocused();
});

test('a home em inglês aponta para as rotas em inglês', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#projetos a[data-slug="visionforge"]')).toHaveAttribute(
    'href',
    '/en/project/visionforge',
  );
});

/** Ids que aparecem mais de uma vez no documento. */
const repeatedIds = (page: Page) =>
  page.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
    return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  });

// HTML válido: cada id aparece uma vez. O endereço do VisionForge tem a ficha
// duas vezes (o painel aberto e o detalhe da cena), cada uma com seu esquemático.
for (const path of ['/', '/projeto/visionforge', '/en/project/visionforge']) {
  test(`nenhum id se repete em ${path}`, async ({ page }) => {
    await page.goto(path);
    expect(await repeatedIds(page)).toEqual([]);
  });
}

test('abrir o painel do VisionForge pela linha não repete id com o detalhe da cena', async ({ page }) => {
  await page.goto('/');
  await page.locator('#projetos a[data-slug="visionforge"]').click();
  await expect(page.locator('dialog[data-project-panel="visionforge"]')).toBeVisible();
  expect(await repeatedIds(page)).toEqual([]);
});

// O Corrente não mistura temas na mesma tela: o hero segue o tema da página,
// marcado em data-theme a partir da preferência do sistema.
for (const scheme of ['light', 'dark'] as const) {
  test(`no tema ${scheme}, a página e o hero usam o fundo do tema`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
    const [pageBg, heroColor] = await page.evaluate(() => [
      getComputedStyle(document.body).backgroundColor,
      getComputedStyle(document.querySelector('header.hero h1')!).color,
    ]);
    expect(pageBg).toBe(hexToRgb(PALETTE[scheme].bg));
    expect(heroColor).toBe(hexToRgb(PALETTE[scheme].ink));
  });
}

test('sem JavaScript, o tema segue prefers-color-scheme', async ({ browser }) => {
  for (const scheme of ['light', 'dark'] as const) {
    const context = await browser.newContext({ javaScriptEnabled: false, colorScheme: scheme });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/);
    const pageBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(pageBg).toBe(hexToRgb(PALETTE[scheme].bg));
    await context.close();
  }
});

test('a aba mostra o nome curto e o ícone da marca, com versão no endereço', async ({ page, request }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(UI.pt.siteTitle);
  expect(UI.pt.siteTitle).not.toContain(UI.pt.fullName);
  const href = await page.locator('link[rel="icon"]').getAttribute('href');
  expect(href).toMatch(/^\/favicon\.svg\?v=[0-9a-f]{8}$/);
  const icon = await request.get(href!);
  expect(icon.headers()['content-type']).toContain('image/svg+xml');
  expect(await icon.text()).toContain(`points="${MARK.tile}"`);

  await page.goto('/en/');
  await expect(page).toHaveTitle(UI.en.siteTitle);
  await page.goto('/projeto/visionforge/');
  await expect(page).toHaveTitle(new RegExp(`^VisionForge — ${UI.pt.siteTitle}$`));
});

// O sumário do leitor de tela: a pesquisa e as publicações são seções próprias,
// não itens dentro de "Projetos", e nenhum nível é pulado.
for (const path of ['/', '/en/']) {
  test(`os títulos de ${path} formam um sumário sem saltos`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('#pesquisa h2')).toHaveCount(1);
    await expect(page.locator('#publicacoes h2')).toHaveCount(1);
    const levels = await page
      .locator('h1, h2, h3, h4, h5, h6')
      .evaluateAll((els) =>
        els.filter((el) => el.checkVisibility()).map((el) => Number(el.tagName.slice(1))),
      );
    levels.forEach((level, i) => {
      if (i > 0) expect(level, `título ${i + 1}`).toBeLessThanOrEqual(levels[i - 1] + 1);
    });
  });
}

// O GitHub Pages redireciona o endereço sem a barra final: canonical e
// alternates apontam para o que responde direto.
test('cada página declara o endereço canônico e as versões PT e EN', async ({ page }) => {
  const SITE = 'https://marcus-vreis.github.io';
  const pages: [string, string, string, string][] = [
    ['/', '/', '/', '/en/'],
    ['/en/', '/en/', '/', '/en/'],
    ['/projeto/uda-ovd/', '/projeto/uda-ovd/', '/projeto/uda-ovd/', '/en/project/uda-ovd/'],
    ['/en/project/uda-ovd/', '/en/project/uda-ovd/', '/projeto/uda-ovd/', '/en/project/uda-ovd/'],
  ];
  for (const [path, canonical, pt, en] of pages) {
    await page.goto(path);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', SITE + canonical);
    const alternates = await page
      .locator('link[rel="alternate"][hreflang]')
      .evaluateAll((els) => els.map((el) => [el.getAttribute('hreflang'), el.getAttribute('href')]));
    expect(alternates, path).toEqual([
      ['pt', SITE + pt],
      ['en', SITE + en],
      ['x-default', SITE + pt],
    ]);
  }
});
