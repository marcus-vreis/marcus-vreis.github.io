// Capturas da cena do VisionForge em três pontos da rolagem (entrada, meio,
// fim), em desktop e celular, nos modos claro e escuro.
//
// Rode contra o site BUILDADO:
//
//   npm run build
//   npm run preview            (em outra aba; serve em http://localhost:4321)
//   node scripts/scene-shots.mjs
//
// O ponto da rolagem é dado em `p`, o mesmo progresso que o CSS usa
// (`animation-range: entry 40% contain 100%` no trilho da cena).
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = process.env.SHOTS_BASE ?? 'http://localhost:4321';
const OUT = process.env.SHOTS_OUT ?? 'docs/images/cena-visionforge';
const PATH = process.env.SHOTS_PATH ?? '/';

const POINTS = [
  { name: 'entrada', p: 0.24 },
  { name: 'meio', p: 0.6 },
  { name: 'fim', p: 0.84 },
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
const browser = await chromium.launch();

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
      await page.evaluate((p) => {
        const track = document.querySelector('[data-scene] .scene-track');
        const top = track.getBoundingClientRect().top + window.scrollY;
        const v = window.innerHeight;
        const start = top - 0.6 * v;
        const end = top + track.offsetHeight - v;
        document.documentElement.style.scrollBehavior = 'auto';
        window.scrollTo(0, start + p * (end - start));
      }, point.p);
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      );
      await page.waitForTimeout(150);
      const file = `${OUT}/${vp.name}-${scheme}-${point.name}.png`;
      await page.screenshot({ path: file });
      console.log('ok', file);
    }
    await context.close();
  }
}

await browser.close();
