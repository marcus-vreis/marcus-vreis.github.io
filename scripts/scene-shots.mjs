// Capturas de uma cena de projeto em quatro pontos da rolagem (entrada, ato 1,
// ato 2, fim) e com o detalhe aberto, em desktop e celular, claro e escuro.
// SHOTS_SCENE escolhe a cena pelo slug (padrão: visionforge).
//
// Rode contra o site BUILDADO:
//
//   npm run build
//   npm run preview            (em outra aba; serve em http://localhost:4321)
//   node scripts/scene-shots.mjs
//
// O ponto da rolagem é dado em `p`, o mesmo progresso que o CSS usa
// (`animation-range: entry 60% contain 100%` no trilho da cena).
// SHOTS_BROWSER=firefox ou webkit troca o motor (padrão: chromium).
import { chromium, firefox, webkit } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { scrollToProgress } from './scene-scroll.mjs';

const BASE = process.env.SHOTS_BASE ?? 'http://localhost:4321';
const SCENE = process.env.SHOTS_SCENE ?? 'visionforge';
const OUT = process.env.SHOTS_OUT ?? `docs/images/cena-${SCENE}`;
const PATH = process.env.SHOTS_PATH ?? '/';

// Pontos do roteiro (src/lib/scenes/<slug>.ts): entrando na tela, primeiro ato,
// segundo ato e o fim (estado montado, igual ao estático).
const POINTS = [
  { name: 'entrada', p: 0.1 },
  { name: 'ato1', p: 0.42 },
  { name: 'ato2', p: 0.62 },
  { name: 'fim', p: 1 },
];
// SHOTS_VIEWPORT=1280x720 troca os dois tamanhos padrão por um só.
const custom = process.env.SHOTS_VIEWPORT?.split('x').map(Number);
const VIEWPORTS = custom
  ? [{ name: process.env.SHOTS_VIEWPORT, width: custom[0], height: custom[1] }]
  : [
      { name: 'desktop', width: 1440, height: 900 },
      { name: 'mobile', width: 390, height: 844 },
    ];
const SCHEMES = ['dark', 'light'];

mkdirSync(OUT, { recursive: true });
const engine = { chromium, firefox, webkit }[process.env.SHOTS_BROWSER ?? 'chromium'];
const browser = await engine.launch();

for (const vp of VIEWPORTS) {
  for (const scheme of SCHEMES) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      colorScheme: scheme,
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    await page.goto(BASE + PATH, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    for (const point of POINTS) {
      await scrollToProgress(page, point.p, SCENE);
      await page.waitForTimeout(150);
      const file = `${OUT}/${vp.name}-${scheme}-${point.name}.png`;
      await page.screenshot({ path: file });
      console.log('ok', file);
    }
    // Detalhe aberto: o controle "Saber mais" amplia a cena até a ficha.
    await page.locator(`[data-scene="${SCENE}"] [data-scene-more]`).click();
    await page.waitForTimeout(900);
    const file = `${OUT}/${vp.name}-${scheme}-detalhe.png`;
    await page.screenshot({ path: file });
    console.log('ok', file);
    await context.close();
  }
}

await browser.close();
