import { expect, test, type Page } from '@playwright/test';
import data from '../../src/data/custody-watch-ablation.json' with { type: 'json' };
import { contrastRatio } from '../../src/lib/contrast';
import { formatCi, formatters, principleGroups, type AblationData } from '../../src/lib/ablation';
import { REST } from '../../src/lib/scene-timeline';
import { PHASES, dropPhase } from '../../src/lib/scenes/custody-watch';
import { scrollToProgress as scrollTo } from '../../scripts/scene-scroll.mjs';
import {
  expectFullScreen as fullScreen,
  expectHistoryCloses,
  expectKeyboardDetail,
  opacityOf,
  requireScrollTimeline,
  scriptedCount,
  supportsScrollTimeline,
  toHex,
} from './scene-helpers';

const SLUG = 'custody-watch';
const SCENE = `#projetos [data-scene="${SLUG}"]`;
const DETAIL = `dialog[data-scene-detail="${SLUG}"]`;
const LINKS = [
  'https://github.com/marcus-vreis/custody-watch#ablation-by-principle',
  'https://github.com/marcus-vreis/custody-watch',
];

const rows = principleGroups(data as AblationData).flatMap((g) => g.rows);
const ROWS = rows.length;

/** O texto da coluna de queda como a cena o escreve: queda e IC (ou "sem IC"). */
function valueText(locale: 'pt' | 'en', row: (typeof rows)[number]) {
  const { signed } = formatters(locale === 'pt' ? 'pt-BR' : 'en-US');
  const ci = formatCi(row, signed, locale === 'pt' ? ';' : ',');
  return `${signed(row.drop)} ${ci ?? (locale === 'pt' ? 'sem IC (1 execução)' : 'no CI (1 run)')}`;
}

const scrollToProgress = (page: Page, p: number) => scrollTo(page, p, SLUG);

/** Posição de cada ponto (anel do sistema, ponto da variante) como fração da largura da pista. */
const positions = (page: Page) =>
  page.locator(`${SCENE} .track`).evaluateAll((tracks) =>
    tracks.map((track) => {
      const box = track.getBoundingClientRect();
      const at = (sel: string) => {
        const r = track.querySelector(sel)!.getBoundingClientRect();
        return (r.left + r.width / 2 - box.left) / box.width;
      };
      return { sys: at('.sys'), var: at('.var') };
    }),
  );

/** Opacidade da coluna de valores, linha a linha. */
const valueOpacities = (page: Page) =>
  page
    .locator(`${SCENE} .value`)
    .evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));

/** Os textos das linhas e dos valores não se sobrepõem (cada linha tem a altura dela). */
async function expectNoOverlap(page: Page) {
  const boxes = await page.locator(`${SCENE} .value, ${SCENE} .group`).evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    }),
  );
  const sorted = boxes.sort((a, b) => a.top - b.top);
  for (let i = 1; i < sorted.length; i++) {
    const [a, b] = [sorted[i - 1], sorted[i]];
    const horizontal = a.left < b.right && b.left < a.right;
    if (horizontal) expect(b.top, `linha ${i}`).toBeGreaterThanOrEqual(a.bottom - 0.5);
  }
  // E a coluna de valores cabe na tela.
  const right = Math.max(...boxes.map((b) => b.right));
  expect(right).toBeLessThanOrEqual(await page.evaluate(() => document.documentElement.clientWidth));
}

/** A cena ocupa a largura toda da tela e pelo menos a altura dela, sem rolagem lateral. */
const expectFullScreen = (page: Page) => fullScreen(page, SCENE);

/** No estado final, cada ponto está na taxa do dado: o sistema e a variante. */
async function expectFinalState(page: Page) {
  const pos = await positions(page);
  expect(pos).toHaveLength(ROWS);
  pos.forEach((p, i) => {
    expect(p.sys, `sistema, linha ${i}`).toBeCloseTo(rows[i].system, 2);
    expect(p.var, `variante, linha ${i}`).toBeCloseTo(rows[i].variant, 2);
  });
  expect(await valueOpacities(page)).toEqual(Array(ROWS).fill(1));
  expect(await opacityOf(page, `${SCENE} .copy`)).toBe(1);
}

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a cena do custody-watch é HTML real, com título, texto, links e a tabela dos números', async ({ page }) => {
    await page.goto('/');
    const scene = page.locator(SCENE);
    await expect(scene.getByRole('heading', { level: 3, name: 'custody-watch' })).toBeVisible();
    await expect(scene.locator('.copy p')).toHaveCount(2);
    const hrefs = await scene.locator('.links a').evaluateAll((els) => els.map((el) => el.getAttribute('href')));
    expect(hrefs).toEqual(LINKS);
    await expect(scene.locator('.chart')).toHaveAttribute('aria-hidden', 'true');
    await expect(scene.locator('.row')).toHaveCount(ROWS);
    // Para leitor de tela: uma linha da tabela por célula do gráfico, com os números do dado.
    const cells = scene.locator('table tbody tr');
    await expect(cells).toHaveCount(ROWS);
    const { rate } = formatters('pt-BR');
    for (const [i, row] of rows.entries()) {
      await expect(cells.nth(i).locator('td')).toHaveText([
        /.+/,
        rate(row.system),
        rate(row.variant),
        valueText('pt', row),
      ]);
    }
    await expect(scene.locator('.value')).toHaveText(rows.map((r) => valueText('pt', r)));
    await expect(scene.locator('.source a')).toHaveText(`marcus-vreis/custody-watch@${data.source.commit.slice(0, 7)}`);
    await expect(scene.locator('.source a')).toHaveAttribute(
      'href',
      `https://github.com/marcus-vreis/custody-watch/blob/${data.source.commit}/${data.source.file}`,
    );
    await expect(page.locator(DETAIL)).toBeHidden();
    await expectFullScreen(page);
  });

  test('"Saber mais" é um link comum para a página do projeto', async ({ page }) => {
    await page.goto('/');
    const more = page.locator(`${SCENE} [data-scene-more]`);
    await expect(more).toHaveAttribute('href', '/projeto/custody-watch');
    await expect(more).toHaveAccessibleName(/Saber mais sobre o custody-watch/);
    await more.click();
    await expect(page).toHaveURL(/\/projeto\/custody-watch$/);
    await expect(
      page.locator('dialog[data-project-panel="custody-watch"]').getByRole('heading', { level: 2, name: 'custody-watch' }),
    ).toBeVisible();
  });
});

test.describe('movimento reduzido', () => {
  test('a cena fica parada no estado final, sem prender a rolagem', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const track = page.locator(`${SCENE} .scene-track`);
    expect(await track.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
    expect(await page.locator(`${SCENE} .scene-pin`).evaluate((el) => getComputedStyle(el).position)).toBe('static');
    for (const p of [0, 0.5, 1]) {
      await scrollToProgress(page, p);
      await expectFinalState(page);
    }
    await expectFullScreen(page);
  });

  test('o detalhe abre e fecha sem animação', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator(`${SCENE} [data-scene-more]`).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator(DETAIL)).toBeVisible();
    expect(await scriptedCount(page)).toBe(0);
    await page.keyboard.press('Escape');
    await expect(page.locator(DETAIL)).toBeHidden();
    expect(await scriptedCount(page)).toBe(0);
  });
});

test.describe('sem animation-timeline', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('a cena fica parada no estado final, legível, e o detalhe abre', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    test.skip(await supportsScrollTimeline(page), 'o navegador anima a cena; vale o bloco "com movimento"');
    for (const p of [0, 0.5, 1]) {
      await scrollToProgress(page, p);
      await expectFinalState(page);
    }
    await expectFullScreen(page);
    await expectNoOverlap(page);
    await page.locator(`${SCENE} [data-scene-more]`).click();
    await expect(page.locator(DETAIL)).toBeVisible();
  });
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 390, height: 800 },
]) {
  test.describe(`celular ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test('a cena ocupa a tela inteira, e no fim nenhum número encosta no da linha vizinha', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.goto('/');
      await scrollToProgress(page, 0.6);
      await expectFullScreen(page);
      await scrollToProgress(page, REST);
      await expectFinalState(page);
      await expectNoOverlap(page);
      // O conteúdo inteiro cabe na tela presa: o "Saber mais" está à vista.
      const more = await page.locator(`${SCENE} [data-scene-more]`).boundingBox();
      expect(more!.y + more!.height).toBeLessThanOrEqual(viewport.height);
    });
  });
}

test.describe('com movimento', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });

  test('a rolagem monta a cena, e ela sai da tela montada, sem se desfazer', async ({ page }) => {
    await page.goto('/');
    await requireScrollTimeline(page);
    await scrollToProgress(page, 0.02);
    expect(await opacityOf(page, `${SCENE} .copy`)).toBe(0);
    expect(await opacityOf(page, `${SCENE} .sys`)).toBe(0);

    await scrollToProgress(page, REST);
    await expectFinalState(page);
    await expectNoOverlap(page);

    const pinTop = () => page.locator(`${SCENE} .scene-pin`).evaluate((el) => el.getBoundingClientRect().top);
    expect(await pinTop()).toBeCloseTo(0, 0);
    await page.evaluate(() => window.scrollBy(0, window.innerHeight / 2));
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    expect(await pinTop()).toBeLessThan(-400);
    await expectFinalState(page);
  });

  test('orçamento de rolagem: o trilho tem duas telas, e a cena presa cobre a tela', async ({ page }) => {
    await page.goto('/');
    await requireScrollTimeline(page);
    const [track, viewport] = await Promise.all([
      page.locator(`${SCENE} .scene-track`).evaluate((el) => el.getBoundingClientRect().height),
      page.evaluate(() => window.innerHeight),
    ]);
    expect(track).toBeCloseTo(2 * viewport, 0);
    await scrollToProgress(page, 0.6);
    const frame = await page.locator(`${SCENE} .scene-frame`).boundingBox();
    expect(frame!.y).toBeCloseTo(0, 0);
    expect(frame!.height).toBeCloseTo(viewport, 0);
    await expectFullScreen(page);
  });

  test('primeiro o sistema completo; depois, linha a linha, o ponto da variante cai até a taxa dela', async ({ page }) => {
    await page.goto('/');
    await requireScrollTimeline(page);

    // Sistema montado, a primeira queda mal começou: a variante está sobre o sistema.
    // (Um pouco depois da emenda, para o arredondamento da timeline não cair antes dela.)
    await scrollToProgress(page, PHASES.drops.enter[0] + 0.003);
    let pos = await positions(page);
    pos.forEach((p, i) => {
      expect(p.sys).toBeCloseTo(rows[i].system, 2);
      expect(p.var).toBeCloseTo(rows[i].system, 2);
    });
    expect(await opacityOf(page, `${SCENE} .sys`)).toBe(1);
    expect(await valueOpacities(page)).toEqual(Array(ROWS).fill(0));

    // No meio da cascata: as primeiras linhas já caíram, as últimas ainda não.
    const mid = dropPhase(5, ROWS).enter[1];
    await scrollToProgress(page, mid + 0.005);
    pos = await positions(page);
    expect(pos[0].var).toBeCloseTo(rows[0].variant, 2);
    expect(pos[ROWS - 1].var).toBeCloseTo(rows[ROWS - 1].system, 2);
    const opacities = await valueOpacities(page);
    expect(opacities[0]).toBe(1);
    expect(opacities[ROWS - 1]).toBe(0);

    await scrollToProgress(page, REST);
    await expectFinalState(page);
  });

  test('o título e os rótulos sobre o campo de cor passam AA (cores medidas na página)', async ({ page }) => {
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'no-preference' });
      await page.goto('/');
      await scrollToProgress(page, REST);
      const field = toHex(
        await page.locator(`${SCENE} .field`).evaluate((el) => getComputedStyle(el).backgroundColor),
      );
      for (const selector of ['h3', '.row-label', '.value .drop', '.value .ci', '.group-meta']) {
        const color = await page.locator(`${SCENE} ${selector}`).first().evaluate((el) => getComputedStyle(el).color);
        expect(contrastRatio(toHex(color), field), `${scheme} ${selector}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(await opacityOf(page, `${SCENE} .field`)).toBe(1);
    }
  });

  test('foco de teclado dentro da cena mostra o estado final em qualquer ponto da rolagem', async ({ page }) => {
    await page.goto('/');
    await scrollToProgress(page, 0.02);
    await page.locator(`${SCENE} .links a`).first().focus();
    await expectFinalState(page);
  });

  test('"Saber mais" abre o detalhe por teclado e Esc fecha devolvendo o foco', async ({ page }) => {
    await page.goto('/');
    await scrollToProgress(page, REST);
    const { more, detail } = await expectKeyboardDetail(page, SLUG, 'custody-watch', /\/projeto\/custody-watch$/);

    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();
    await expect(page).toHaveURL(/\/$/);
    await expect(more).toBeFocused();
  });

  test('o voltar do navegador e o botão de fechar desfazem o detalhe', async ({ page }) => {
    await page.goto('/');
    await scrollToProgress(page, REST);
    await expectHistoryCloses(page, SLUG);
  });
});

test('a cena em inglês usa os textos e o formato numérico em inglês', async ({ page }) => {
  await page.goto('/en/');
  const scene = page.locator(SCENE);
  await expect(scene.locator('.value')).toHaveText(rows.map((r) => valueText('en', r)));
  await expect(scene.locator('.value').nth(1)).toHaveText('+0.533 [+0.410, +0.656]');
  await expect(scene.locator('.row-label').first()).toHaveText('none');
  await expect(scene.locator('.links a').first()).toHaveText('Ablation in the README ↗');
  await expect(scene.locator('[data-scene-more]')).toHaveAttribute('href', '/en/project/custody-watch');
});
