import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Spec §9: a meta de acessibilidade é 100. O axe é a mesma engine do Lighthouse, mas roda
// aqui, no e2e, sem serviço externo. Qualquer violação reprova.
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function violations(page: Page) {
  const { violations: found } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return found.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(' ')) }));
}

const PAGES = [
  { name: 'home pt', path: '/' },
  { name: 'home en', path: '/en/' },
  { name: 'página de projeto pt', path: '/projeto/visionforge' },
  { name: 'página de projeto en', path: '/en/project/visionforge' },
];

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`esquema ${scheme}`, () => {
    test.use({ colorScheme: scheme });

    for (const { name, path } of PAGES) {
      test(`${name} não tem violações de acessibilidade`, async ({ page }) => {
        await page.goto(path);
        expect(await violations(page)).toEqual([]);
      });
    }

    test('painel aberto pela linha do índice não tem violações de acessibilidade', async ({ page }) => {
      await page.goto('/');
      await page.locator('#projetos a[data-slug="custody-watch"]').click();
      await expect(page.locator('dialog[data-project-panel="custody-watch"]')).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });
  });
}
