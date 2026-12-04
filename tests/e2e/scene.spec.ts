import { expect, test, type Page } from '@playwright/test';
import data from '../../src/data/visionforge-replicates.json' with { type: 'json' };
import { contrastRatio } from '../../src/lib/contrast';
import { summarizeReplicates } from '../../src/lib/replicates';
import { REST, topOf } from '../../src/lib/scene-timeline';
import { scrollToProgress } from '../../scripts/scene-scroll.mjs';

const SCENE = '#projetos [data-scene="visionforge"]';
const DETAIL = 'dialog[data-scene-detail="visionforge"]';
const LINKS = [
  'https://marcus-vreis.github.io/visionforge-site/',
  'https://pypi.org/project/visionforge-studio/',
  'https://doi.org/10.5281/zenodo.23425765',
  'https://github.com/marcus-vreis/VisionForge',
];

const summary = summarizeReplicates(data.seeds.map((s) => s.valAccuracy));
const last = summary.mean.length - 1;
const pctPt = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pctEn = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });

const opacityOf = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => Number(getComputedStyle(el).opacity));

const yminOf = (page: Page) =>
  page
    .locator(`${SCENE} .scene-frame`)
    .evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--ymin')));

/** Texto do passo visível de um contador (o número que acompanha a ponta da média). */
const visibleStep = (page: Page, selector: string) =>
  page.locator(`${SCENE} ${selector} .step`).evaluateAll((els) =>
    els.filter((el) => Number(getComputedStyle(el).opacity) > 0.5).map((el) => el.textContent!.trim()),
  );

/** A cena ocupa a largura toda da tela e pelo menos a altura dela, sem rolagem lateral. */
async function expectFullScreen(page: Page) {
  const [frame, view] = await Promise.all([
    page.locator(`${SCENE} .scene-frame`).boundingBox(),
    page.evaluate(() => ({
      w: document.documentElement.clientWidth,
      h: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
    })),
  ]);
  expect(frame!.x).toBeCloseTo(0, 0);
  expect(frame!.width).toBeCloseTo(view.w, 0);
  expect(frame!.height).toBeGreaterThanOrEqual(view.h - 1);
  expect(view.scrollW).toBeLessThanOrEqual(view.w);
}

/** Quantas animações criadas por script (as do detalhe) existem, fora as de CSS da página. */
const scriptedCount = (page: Page) =>
  page.evaluate(
    () =>
      document.getAnimations().filter((a) => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition))
        .length,
  );

/** Espera as animações do detalhe (Web Animations) terminarem. */
const settled = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition))
        .map((a) => a.finished.catch(() => null)),
    ),
  );

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a cena do VisionForge é HTML real, com título, texto, número e links', async ({ page }) => {
    await page.goto('/');
    const scene = page.locator(SCENE);
    await expect(scene.getByRole('heading', { level: 3, name: 'VisionForge' })).toBeVisible();
    await expect(scene.locator('.copy p')).toHaveCount(2);
    // O contador é CSS; o texto acessível é o valor final, e os passos são decoração.
    await expect(scene.locator('.metric-value .step:not([aria-hidden])')).toHaveText(pctPt.format(summary.mean[last]));
    await expect(scene.locator('.metric-value .step[aria-hidden="true"]')).toHaveCount(last);
    const hrefs = await scene
      .locator('.links a')
      .evaluateAll((els) => els.map((el) => el.getAttribute('href')));
    expect(hrefs).toEqual(LINKS);
    await expect(scene.locator('img')).toHaveCount(0);
    await expect(scene.locator('svg.seed')).toHaveCount(data.seeds.length);
    await expect(scene.locator('.plot')).toHaveAttribute('aria-hidden', 'true');
    await expect(scene.locator('.notes')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator(DETAIL)).toBeHidden();
    await expectFullScreen(page);
  });

  test('"Saber mais" é um link comum para a página do projeto', async ({ page }) => {
    await page.goto('/');
    const more = page.locator(`${SCENE} [data-scene-more]`);
    await expect(more).toHaveAttribute('href', '/projeto/visionforge');
    await expect(more).toHaveAccessibleName(/Saber mais sobre o VisionForge/);
    await more.click();
    await expect(page).toHaveURL(/\/projeto\/visionforge$/);
    // O endereço é a home com o painel do projeto aberto no fluxo (spec §7.2).
    await expect(
      page.locator('dialog[data-project-panel="visionforge"]').getByRole('heading', { level: 2, name: 'VisionForge' }),
    ).toBeVisible();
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
      expect(await yminOf(page)).toBeCloseTo(0.8, 6);
      expect(await opacityOf(page, `${SCENE} .copy`)).toBe(1);
      expect(await opacityOf(page, `${SCENE} svg.band`)).toBe(1);
      expect(await opacityOf(page, `${SCENE} .note-start`)).toBe(0);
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

/** O navegador entende `animation-timeline: view()`? (Firefox ainda não, por padrão.) */
const supportsScrollTimeline = (page: Page) =>
  page.evaluate(() => CSS.supports('animation-timeline: view()'));

/** Pula o teste onde não há animação por rolagem; o bloco "sem animation-timeline" cobre esse caso. */
async function requireScrollTimeline(page: Page) {
  test.skip(!(await supportsScrollTimeline(page)), 'depende de animation-timeline: view(), ausente neste navegador');
}

// Sem animation-timeline a cena não anima: aparece parada no estado final, com
// o mesmo conteúdo. Roda só onde falta o suporte; nos demais, o bloco abaixo
// cobre a animação.
test.describe('sem animation-timeline', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('a cena fica parada no estado final, legível, e o detalhe abre', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    test.skip(await supportsScrollTimeline(page), 'o navegador anima a cena; vale o bloco "com movimento"');
    for (const p of [0, 0.5, 1]) {
      await scrollToProgress(page, p);
      expect(await yminOf(page)).toBeCloseTo(0.8, 6);
      expect(await opacityOf(page, `${SCENE} .copy`)).toBe(1);
      expect(await opacityOf(page, `${SCENE} svg.band`)).toBe(1);
      expect(await opacityOf(page, `${SCENE} .note-start`)).toBe(0);
    }
    await expect(page.locator(`${SCENE} .metric-value .step:not([aria-hidden])`)).toHaveText(
      pctPt.format(summary.mean[last]),
    );
    await expectFullScreen(page);
    await page.locator(`${SCENE} [data-scene-more]`).click();
    await expect(page.locator(DETAIL)).toBeVisible();
  });
});

test.describe('celular', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a cena ocupa a tela inteira no celular, sem rolagem lateral', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await scrollToProgress(page, 0.6);
    await expectFullScreen(page);
    await scrollToProgress(page, REST);
    expect(await opacityOf(page, `${SCENE} .copy`)).toBe(1);
  });
});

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
    expect(await opacityOf(page, `${SCENE} svg.band`)).toBe(0);

    await scrollToProgress(page, REST);
    expect(await opacityOf(page, `${SCENE} .copy`)).toBe(1);
    expect(await opacityOf(page, `${SCENE} svg.band`)).toBe(1);

    // Depois do fim do trilho a rolagem segue: a cena sobe inteira, ainda montada.
    const pinTop = () => page.locator(`${SCENE} .scene-pin`).evaluate((el) => el.getBoundingClientRect().top);
    expect(await pinTop()).toBeCloseTo(0, 0);
    await page.evaluate(() => window.scrollBy(0, window.innerHeight / 2));
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    expect(await pinTop()).toBeLessThan(-400);
    expect(await opacityOf(page, `${SCENE} .copy`)).toBe(1);
    expect(await opacityOf(page, `${SCENE} svg.band`)).toBe(1);
    expect(await opacityOf(page, `${SCENE} .axis-line`)).toBe(1);
    expect(await yminOf(page)).toBeCloseTo(0.8, 6);
  });

  test('orçamento de rolagem: o trilho tem duas telas, e só uma fica presa', async ({ page }) => {
    await page.goto('/');
    await requireScrollTimeline(page);
    const [track, viewport] = await Promise.all([
      page.locator(`${SCENE} .scene-track`).evaluate((el) => el.getBoundingClientRect().height),
      page.evaluate(() => window.innerHeight),
    ]);
    expect(track).toBeCloseTo(2 * viewport, 0);
  });

  test('a cena ocupa a tela inteira, sem moldura, enquanto está presa', async ({ page }) => {
    await page.goto('/');
    await requireScrollTimeline(page);
    await scrollToProgress(page, 0.6);
    const [frame, view] = await Promise.all([
      page.locator(`${SCENE} .scene-frame`).boundingBox(),
      page.evaluate(() => ({ w: document.documentElement.clientWidth, h: window.innerHeight })),
    ]);
    expect(frame!.x).toBeCloseTo(0, 0);
    expect(frame!.y).toBeCloseTo(0, 0);
    expect(frame!.width).toBeCloseTo(view.w, 0);
    expect(frame!.height).toBeCloseTo(view.h, 0);
    expect(await page.locator(`${SCENE} .scene-border`).count()).toBe(0);
    // Sem rolagem lateral por causa da largura cheia.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(view.w);
  });

  test('primeiro ato: eixo de 0 a 1, só a média; segundo ato: platô, seeds e IC', async ({ page }) => {
    await page.goto('/');
    await requireScrollTimeline(page);
    await scrollToProgress(page, 0.4);
    expect(await yminOf(page)).toBeCloseTo(0, 6);
    expect(await opacityOf(page, `${SCENE} .tick[style="--t:0"]`)).toBe(1);
    expect(await opacityOf(page, `${SCENE} .tick.fine`)).toBe(0);
    expect(await opacityOf(page, `${SCENE} svg.seed`)).toBe(0);
    expect(await opacityOf(page, `${SCENE} svg.band`)).toBe(0);
    expect(await opacityOf(page, `${SCENE} .note-start`)).toBe(1);

    await scrollToProgress(page, REST);
    expect(await yminOf(page)).toBeCloseTo(0.8, 6);
    expect(await opacityOf(page, `${SCENE} .tick[style="--t:0"]`)).toBe(0);
    expect(await opacityOf(page, `${SCENE} .tick[style="--t:0.8"]`)).toBe(1);
    expect(await opacityOf(page, `${SCENE} .tick[style="--t:0.85"]`)).toBe(1);
    expect(await opacityOf(page, `${SCENE} svg.seed`)).toBe(1);
    expect(await opacityOf(page, `${SCENE} .note-start`)).toBe(0);
  });

  test('os ticks dizem a verdade durante o zoom: batem com a posição da curva', async ({ page }) => {
    await page.goto('/');
    for (const p of [0.4, 0.57, 0.62, 0.66, REST]) {
      await scrollToProgress(page, p);
      const ymin = await yminOf(page);
      const plot = await page.locator(`${SCENE} .plot`).boundingBox();
      // Cada tick visível está onde o eixo atual manda.
      const ticks = await page.locator(`${SCENE} .tick`).evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return {
            t: Number((el as HTMLElement).style.getPropertyValue('--t')),
            y: r.top + r.height / 2,
            on: Number(getComputedStyle(el).opacity) > 0,
          };
        }),
      );
      for (const tick of ticks.filter((k) => k.on)) {
        expect(tick.y).toBeCloseTo(plot!.y + topOf(tick.t, ymin) * plot!.height, 0);
      }
      // E a curva (geometria do SVG, medida pelo navegador) está no mesmo eixo.
      const meanTop = await page
        .locator(`${SCENE} svg.mean path`)
        .evaluate((el) => el.getBoundingClientRect().top);
      const expected = plot!.y + topOf(Math.max(...summary.mean), ymin) * plot!.height;
      expect(Math.abs(meanTop - expected)).toBeLessThan(2);
    }
  });

  test('o número acompanha a ponta da média e termina no valor final', async ({ page }) => {
    await page.goto('/');
    await requireScrollTimeline(page);
    await scrollToProgress(page, 0.38);
    const early = await visibleStep(page, '.metric-value');
    expect(early).toHaveLength(1);
    expect(early[0]).not.toBe(pctPt.format(summary.mean[last]));
    expect(summary.mean.map((m) => pctPt.format(m))).toContain(early[0]);

    await scrollToProgress(page, REST);
    expect(await visibleStep(page, '.metric-value')).toEqual([pctPt.format(summary.mean[last])]);
    expect(await visibleStep(page, '.metric-epoch')).toEqual([`época ${last + 1} de ${last + 1}`]);
  });

  test('a grade do gráfico não passa por trás do bloco de conteúdo', async ({ page }) => {
    await page.goto('/');
    await scrollToProgress(page, REST);
    const content = page.locator(`${SCENE} .scene-content`);
    const box = await content.boundingBox();
    expect(box).not.toBeNull();
    // Há linhas de grade na altura do bloco: sem o fundo, elas o atravessariam.
    const crossing = await page.locator(`${SCENE} .gridline`).evaluateAll(
      (lines, b) =>
        lines.filter((el) => {
          const r = el.getBoundingClientRect();
          return Number(getComputedStyle(el).opacity) > 0 && r.top > b.y && r.top < b.y + b.height;
        }).length,
      box!,
    );
    expect(crossing).toBeGreaterThan(0);
    // O fundo do bloco (pseudo-elemento) pinta o fundo da página, totalmente opaco.
    const [backing, page_bg] = await Promise.all([
      content.evaluate((el) => {
        const s = getComputedStyle(el, '::before');
        return { color: s.backgroundColor, opacity: Number(s.opacity), height: parseFloat(s.height) };
      }),
      page.evaluate(() => getComputedStyle(document.body).backgroundColor),
    ]);
    expect(backing.color).toBe(page_bg);
    expect(backing.opacity).toBe(1);
    expect(backing.height).toBeGreaterThanOrEqual(box!.height - 2);
  });

  test('o título sobre o campo de cor passa AA (cores medidas na página)', async ({ page }) => {
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'no-preference' });
      await page.goto('/');
      await scrollToProgress(page, REST);
      const [title, field] = await Promise.all([
        page.locator(`${SCENE} h3`).evaluate((el) => getComputedStyle(el).color),
        page.locator(`${SCENE} .field`).evaluate((el) => getComputedStyle(el).backgroundColor),
      ]);
      expect(contrastRatio(toHex(title), toHex(field))).toBeGreaterThanOrEqual(4.5);
      expect(await opacityOf(page, `${SCENE} .field`)).toBe(1);
    }
  });

  test('foco de teclado dentro da cena mostra o conteúdo em qualquer ponto da rolagem', async ({
    page,
  }) => {
    await page.goto('/');
    await scrollToProgress(page, 0.02);
    await page.locator(`${SCENE} .links a`).first().focus();
    expect(await opacityOf(page, `${SCENE} .copy`)).toBe(1);
    expect(await yminOf(page)).toBeCloseTo(0.8, 6);
  });

  test('"Saber mais" abre o detalhe por teclado e Esc fecha devolvendo o foco', async ({ page }) => {
    await page.goto('/');
    await scrollToProgress(page, REST);
    const more = page.locator(`${SCENE} [data-scene-more]`);
    await more.focus();
    await page.keyboard.press('Enter');
    const detail = page.locator(DETAIL);
    await expect(detail).toBeVisible();
    await expect(page).toHaveURL(/\/projeto\/visionforge$/);
    await expect(detail.getByRole('heading', { level: 2, name: 'VisionForge' })).toBeFocused();
    await expect(detail.locator('img').last()).toHaveAttribute('alt', /réplicas multi-seed/);
    // Com movimento, a abertura é animada (o caso sem animação está em "movimento reduzido").
    expect(await scriptedCount(page)).toBeGreaterThan(0);
    await settled(page);

    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();
    await expect(page).toHaveURL(/\/$/);
    await expect(more).toBeFocused();
  });

  test('o voltar do navegador e o botão de fechar desfazem o detalhe', async ({ page }) => {
    await page.goto('/');
    await scrollToProgress(page, REST);
    const more = page.locator(`${SCENE} [data-scene-more]`);
    const detail = page.locator(DETAIL);

    await more.click();
    await expect(detail).toBeVisible();
    await settled(page);
    await page.goBack();
    await expect(detail).toBeHidden();
    await expect(more).toBeFocused();

    await page.goForward();
    await expect(detail).toBeVisible();
    await settled(page);
    await detail.locator('[data-detail-close]').click();
    await expect(detail).toBeHidden();
    await expect(page).toHaveURL(/\/$/);
    await expect(more).toBeFocused();
  });
});

test('a cena em inglês usa os textos em inglês', async ({ page }) => {
  await page.goto('/en/');
  const scene = page.locator(SCENE);
  await expect(scene.locator('.metric-value .step:not([aria-hidden])')).toHaveText(pctEn.format(summary.mean[last]));
  await expect(scene.locator('.metric-label')).toHaveText('validation accuracy, mean of 10 seeds');
  await expect(scene.locator('.note-test')).toHaveText(`test · ${pctEn.format(data.test.mean)}`);
  await expect(scene.locator('.links a').first()).toHaveText('Documentation ↗');
  await expect(scene.locator('[data-scene-more]')).toHaveAttribute('href', '/en/project/visionforge');
});

/** `rgb(...)` ou `color(srgb ...)` do getComputedStyle para hex. */
function toHex(css: string): string {
  const srgb = /color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/.exec(css);
  const rgb = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(css);
  const channels = srgb
    ? srgb.slice(1, 4).map((v) => Math.round(Number(v) * 255))
    : rgb!.slice(1, 4).map(Number);
  return `#${channels.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
