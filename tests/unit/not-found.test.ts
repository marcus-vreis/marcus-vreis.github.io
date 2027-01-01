// A 404 renderizada de verdade: o que importa nela tem de chegar ao HTML, com
// os textos de `ui-strings`. `ui-strings.test.ts` cobre o contrário (nenhum
// texto fixo no arquivo da página).
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';
import config from '../../astro.config.mjs';
import NotFound from '../../src/pages/404.astro';
import { UI } from '../../src/lib/ui-strings';

let html = '';

beforeAll(async () => {
  const container = await AstroContainer.create({ astroConfig: { site: config.site } });
  html = await container.renderToString(NotFound, {
    partial: false,
    request: new Request(new URL('/404', config.site)),
  });
});

/** O conteúdo de cada elemento `tag`, na ordem da página. */
const inside = (tag: string, source = html) =>
  [...source.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g'))].map((m) => m[1].trim());

/** Os links de um trecho: destino e texto. */
const links = (source: string) =>
  [...source.matchAll(/<a\s[^>]*?href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], m[2].trim()]);

describe('página 404', () => {
  it('tem título e descrição do documento, em português', () => {
    expect(html).toMatch(/<html[^>]*\slang="pt"/);
    expect(inside('title')).toEqual([`${UI.pt.notFound.title} — ${UI.pt.siteTitle}`]);
    expect(html).toContain(`<meta name="description" content="${UI.pt.notFound.body}"`);
  });

  it('fica fora dos buscadores: noindex, sem canonical nem hreflang em <link>', () => {
    expect(html).toContain('<meta name="robots" content="noindex"');
    expect(html).not.toMatch(/<link[^>]*(rel="canonical"|hreflang=)/);
  });

  it('mostra o português com o link de volta à home', () => {
    const [pt] = inside('section', inside('main')[0]);
    expect(inside('h1', pt)).toEqual([UI.pt.notFound.title]);
    expect(inside('p', pt)[0]).toBe(UI.pt.notFound.body);
    expect(links(pt)).toEqual([['/', UI.pt.backLabel]]);
  });

  it('mostra o inglês, marcado como inglês, com o link de volta a /en/', () => {
    expect(html).toMatch(/<section[^>]*\slang="en"/);
    const [, en] = inside('section', inside('main')[0]);
    expect(inside('h2', en)).toEqual([UI.en.notFound.title]);
    expect(inside('p', en)[0]).toBe(UI.en.notFound.body);
    expect(links(en)).toEqual([['/en/', UI.en.backLabel]]);
  });
});
