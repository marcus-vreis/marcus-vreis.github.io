import { expect, test } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://marcus-vreis.github.io';
const DIST = join(process.cwd(), 'dist');

/** Os endereços das páginas que o build escreveu: cada `index.html` de dist/. */
const builtPages = () =>
  readdirSync(DIST, { recursive: true, encoding: 'utf-8' })
    .map((f) => f.replaceAll('\\', '/'))
    .filter((f) => f === 'index.html' || f.endsWith('/index.html'))
    .map((f) => `${SITE}/${f.replace(/index\.html$/, '')}`);

test('o sitemap lista exatamente as páginas do build, com os alternates de cada uma', async ({
  page,
  request,
}) => {
  const response = await request.get('/sitemap.xml');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('xml');
  await page.goto('/');
  // O XML é lido pelo parser do navegador: um documento malformado reprova.
  const entries = await page.evaluate((xml) => {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error('sitemap.xml malformado');
    return [...doc.getElementsByTagName('url')].map((url) => ({
      loc: url.getElementsByTagName('loc')[0].textContent!,
      alternates: [...url.getElementsByTagNameNS('http://www.w3.org/1999/xhtml', 'link')].map((l) => [
        l.getAttribute('hreflang'),
        l.getAttribute('href'),
      ]),
    }));
  }, await response.text());

  const pages = builtPages();
  expect(pages.length).toBeGreaterThan(2);
  expect(existsSync(join(DIST, '404.html'))).toBe(true);
  expect(entries.map((e) => e.loc).sort()).toEqual(pages.sort());

  for (const { loc, alternates } of entries) {
    const html = await (await request.get(loc.replace(SITE, ''))).text();
    const declared = await page.evaluate((source) => {
      const doc = new DOMParser().parseFromString(source, 'text/html');
      return {
        canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute('href'),
        alternates: [...doc.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => [
          l.getAttribute('hreflang'),
          l.getAttribute('href'),
        ]),
      };
    }, html);
    expect(declared, loc).toEqual({ canonical: loc, alternates });
  }
});

test('o robots.txt aponta para o sitemap absoluto', async ({ request }) => {
  const response = await request.get('/robots.txt');
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain(`\nSitemap: ${SITE}/sitemap.xml\n`);
});
