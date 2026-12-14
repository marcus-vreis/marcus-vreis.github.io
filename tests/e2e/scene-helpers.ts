// Utilidades comuns aos e2e das cenas (scene.spec.ts, scene-custody-watch.spec.ts).
import { expect, test, type Page } from '@playwright/test';

export const opacityOf = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => Number(getComputedStyle(el).opacity));

/** A cena ocupa a largura toda da tela e pelo menos a altura dela, sem rolagem lateral. */
export async function expectFullScreen(page: Page, scene: string) {
  const [frame, view] = await Promise.all([
    page.locator(`${scene} .scene-frame`).boundingBox(),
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
export const scriptedCount = (page: Page) =>
  page.evaluate(
    () =>
      document.getAnimations().filter((a) => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition))
        .length,
  );

/** Espera as animações do detalhe (Web Animations) terminarem. */
export const settled = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition))
        .map((a) => a.finished.catch(() => null)),
    ),
  );

/** O navegador entende `animation-timeline: view()`? (Firefox ainda não, por padrão.) */
export const supportsScrollTimeline = (page: Page) =>
  page.evaluate(() => CSS.supports('animation-timeline: view()'));

/** Pula o teste onde não há animação por rolagem; o bloco "sem animation-timeline" cobre esse caso. */
export async function requireScrollTimeline(page: Page) {
  test.skip(!(await supportsScrollTimeline(page)), 'depende de animation-timeline: view(), ausente neste navegador');
}

/** `rgb(...)` ou `color(srgb ...)` do getComputedStyle para hex. */
export function toHex(css: string): string {
  const srgb = /color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/.exec(css);
  const rgb = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(css);
  const channels = srgb ? srgb.slice(1, 4).map((v) => Math.round(Number(v) * 255)) : rgb!.slice(1, 4).map(Number);
  return `#${channels.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * "Saber mais" abre o detalhe da cena por teclado, com o título focado, e Esc
 * fecha devolvendo o foco e o endereço. Devolve o detalhe para mais asserts.
 */
export async function expectKeyboardDetail(page: Page, slug: string, title: string, projectPath: RegExp) {
  const more = page.locator(`#projetos [data-scene="${slug}"] [data-scene-more]`);
  await more.focus();
  await page.keyboard.press('Enter');
  const detail = page.locator(`dialog[data-scene-detail="${slug}"]`);
  await expect(detail).toBeVisible();
  await expect(page).toHaveURL(projectPath);
  await expect(detail.getByRole('heading', { level: 2, name: title })).toBeFocused();
  // Com movimento, a abertura é animada (o caso sem animação está em "movimento reduzido").
  expect(await scriptedCount(page)).toBeGreaterThan(0);
  await settled(page);
  return { more, detail };
}

/** O voltar do navegador e o botão de fechar desfazem o detalhe e devolvem o foco. */
export async function expectHistoryCloses(page: Page, slug: string) {
  const more = page.locator(`#projetos [data-scene="${slug}"] [data-scene-more]`);
  const detail = page.locator(`dialog[data-scene-detail="${slug}"]`);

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
}
