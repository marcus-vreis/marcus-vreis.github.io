// Rolagem até um progresso `p` do trilho da cena. Usado pelas capturas
// (scripts/scene-shots.mjs) e pelo e2e (tests/e2e/scene.spec.ts), que precisam
// da mesma conta do `animation-range: entry 40% contain 100%` do CSS.

/**
 * @param {import('@playwright/test').Page} page
 * @param {number} p progresso de 0 a 1 no trilho
 */
export async function scrollToProgress(page, p) {
  await page.evaluate((progress) => {
    const track = document.querySelector('[data-scene] .scene-track');
    const top = track.getBoundingClientRect().top + window.scrollY;
    const v = window.innerHeight;
    const start = top - 0.6 * v;
    const end = top + track.offsetHeight - v;
    document.documentElement.style.scrollBehavior = 'auto';
    window.scrollTo(0, start + progress * (end - start));
  }, p);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}
