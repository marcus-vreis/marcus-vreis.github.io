import { expect, test, type Page } from '@playwright/test';

// Acabamento do Corrente que a revisão visual cobrou: medidas de layout que
// uma captura mostra, mas que só um teste impede de voltar.

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

/** Sobreposição vertical, em px, entre o Recorte de cada título e as linhas
 *  de texto vizinhas (a caixa de conteúdo da fonte, que inclui acentos e
 *  descendentes). Zero quando a tinta do Recorte não toca outra linha. */
async function recorteOverlaps(page: Page): Promise<{ heading: string; overlap: number }[]> {
  return page.evaluate(() => {
    const out: { heading: string; overlap: number }[] = [];
    for (const rec of document.querySelectorAll<HTMLElement>(':is(h1, h2, h3) .cr-recorte')) {
      const heading = rec.closest('h1, h2, h3')!;
      const box = rec.getBoundingClientRect();
      let overlap = 0;
      const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (rec.contains(node)) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const line of range.getClientRects()) {
          const horizontal = line.right > box.left && line.left < box.right;
          if (!horizontal) continue;
          // Linha na mesma altura do Recorte é a própria linha dele.
          const sameLine = Math.abs(line.top + line.height / 2 - (box.top + box.height / 2)) < box.height / 2;
          if (sameLine) continue;
          const v = Math.min(line.bottom, box.bottom) - Math.max(line.top, box.top);
          overlap = Math.max(overlap, v);
        }
      }
      out.push({ heading: heading.textContent!.trim().slice(0, 40), overlap: Math.round(overlap * 10) / 10 });
    }
    return out;
  });
}

for (const [name, viewport] of [['desktop', DESKTOP], ['estreito', MOBILE]] as const) {
  for (const path of ['/', '/en/']) {
    test(`${name} ${path}: o Recorte de um título não invade as linhas vizinhas`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const overlaps = await recorteOverlaps(page);
      expect(overlaps.length).toBeGreaterThan(0);
      for (const o of overlaps) {
        expect(o.overlap, `Recorte em "${o.heading}" cobre ${o.overlap}px de outra linha`).toBeLessThanOrEqual(0);
      }
    });
  }
}

test('nos cartões do índice, a única Tag é o estado; tecnologias e competências são texto', async ({ page }) => {
  await page.goto('/');
  const cards = page.locator('#projetos a[data-slug]');
  for (const card of await cards.all()) {
    await expect(card.locator('.cr-tag')).toHaveCount(1);
    await expect(card.locator('.cr-tag')).toHaveClass(/\bmood\b/);
    await expect(card.locator('.tech-list li').first()).toBeVisible();
  }
  await expect(page.locator('#pesquisa .cr-tag')).toHaveCount(0);
  await expect(page.locator('#sobre .skill-group .cr-tag')).toHaveCount(0);
  await expect(page.locator('header.hero .area-list li').first()).toBeVisible();
  await expect(page.locator('header.hero li.cr-tag')).toHaveCount(0);

  // Na ficha também: a Tag marca estado e versão, a stack é texto.
  await page.goto('/projeto/visionforge');
  await expect(page.locator('.meta-stack .tech-list li').first()).toBeVisible();
  await expect(page.locator('.meta-stack .cr-tag')).toHaveCount(0);
});

test('desktop: as legendas das etapas do esquemático não são cortadas', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/');
  const clipped = await page.locator('.schematic-stages span').evaluateAll((els) =>
    els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent),
  );
  expect(clipped).toEqual([]);
});

test('desktop: o cartão de contato só quebra entre palavras ou antes do @', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/');
  const badBreaks = await page.locator('.contact-value').evaluateAll((els) => {
    const bad: string[] = [];
    for (const el of els) {
      const text = el.textContent ?? '';
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const chars: { ch: string; top: number }[] = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (let i = 0; i < node.textContent!.length; i++) {
          const r = document.createRange();
          r.setStart(node, i);
          r.setEnd(node, i + 1);
          const rect = r.getBoundingClientRect();
          if (rect.width > 0) chars.push({ ch: node.textContent![i], top: Math.round(rect.top) });
        }
      }
      for (let i = 1; i < chars.length; i++) {
        if (chars[i].top <= chars[i - 1].top) continue;
        const ok = chars[i].ch === '@' || [' ', '-', '/'].includes(chars[i - 1].ch) || chars[i].ch === ' ';
        if (!ok) bad.push(`${text} quebra entre "${chars[i - 1].ch}" e "${chars[i].ch}"`);
      }
    }
    return bad;
  });
  expect(badBreaks).toEqual([]);
});

test('desktop: a chamada da ficha fica no mesmo lugar em todos os cartões do índice', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/');
  const spots = await page.locator('#projetos a[data-slug]').evaluateAll((cards) =>
    cards.map((card) => {
      const c = card.getBoundingClientRect();
      const cta = card.querySelector('.inspect-cta')!.getBoundingClientRect();
      return { left: Math.round(cta.left - c.left), bottom: Math.round(c.bottom - cta.bottom) };
    }),
  );
  for (const spot of spots) expect(spot).toEqual(spots[0]);
});

test('o esquemático dentro de um cartão não desenha uma caixa própria', async ({ page }) => {
  await page.goto('/');
  const frames = await page.locator('.cr-card .schematic').evaluateAll((els) =>
    els.map((el) => {
      const cs = getComputedStyle(el);
      return { left: cs.borderLeftWidth, right: cs.borderRightWidth, bg: cs.backgroundColor };
    }),
  );
  expect(frames.length).toBeGreaterThan(0);
  for (const f of frames) expect(f).toEqual({ left: '0px', right: '0px', bg: 'rgba(0, 0, 0, 0)' });
});

/** Textos dos `.t-display` que o documento renderiza (fora de <template> e de
 *  <dialog> fechado, que não têm caixa). */
const renderedDisplays = (page: Page) =>
  page
    .locator('.t-display')
    .evaluateAll((els) =>
      els.filter((el) => el.getClientRects().length > 0).map((el) => el.textContent!.trim().slice(0, 40)),
    );

test('display uma vez por página: home e endereço de projeto, sem JavaScript', async ({ browser }) => {
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const page = await noJs.newPage();
  for (const path of ['/', '/projeto/visionforge', '/en/project/custody-watch']) {
    await page.goto(path);
    const displays = await renderedDisplays(page);
    expect(displays, `${path}: ${displays.join(' | ')}`).toHaveLength(1);
  }
  await noJs.close();
});

test('display uma vez por página: com JavaScript, também com o painel aberto', async ({ page }) => {
  await page.goto('/projeto/visionforge');
  await expect(page.locator('dialog[data-project-panel="visionforge"]')).toBeVisible();
  let displays = await renderedDisplays(page);
  expect(displays, displays.join(' | ')).toHaveLength(1);

  await page.goto('/');
  await page.locator('#projetos a[data-slug="custody-watch"]').click();
  await expect(page.locator('dialog[data-project-panel="custody-watch"]')).toBeVisible();
  displays = await renderedDisplays(page);
  expect(displays, displays.join(' | ')).toHaveLength(1);
});

test('caixa alta só em rótulo: período, regime, métrica e localização ficam em caixa normal', async ({ page }) => {
  await page.goto('/');
  const transforms = await page
    .locator('.timeline-period, .timeline-regime, .language-level, .proj-code, .schematic-metric, .location-line')
    .evaluateAll((els) => [...new Set(els.map((el) => getComputedStyle(el).textTransform))]);
  expect(transforms).toEqual(['none']);
});

test('sem JavaScript, os filtros do índice não aparecem; com ele, filtram', async ({ browser }) => {
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const page = await noJs.newPage();
  await page.goto('/');
  await expect(page.locator('#projetos .filter-btn')).toHaveCount(3);
  for (const btn of await page.locator('#projetos .filter-btn').all()) await expect(btn).toBeHidden();
  await expect(page.locator('#projetos a[data-slug]')).toHaveCount(8);
  await noJs.close();

  const withJs = await browser.newContext();
  const page2 = await withJs.newPage();
  await page2.goto('/');
  const graduated = page2.locator('#projetos .filter-btn[data-filter="graduated"]');
  await expect(graduated).toBeVisible();
  await graduated.click();
  await expect(graduated).toHaveAttribute('aria-pressed', 'true');
  const visible = await page2.locator('#projetos .dossier-item:not([hidden])').count();
  expect(visible).toBeLessThan(8);
  await withJs.close();
});
