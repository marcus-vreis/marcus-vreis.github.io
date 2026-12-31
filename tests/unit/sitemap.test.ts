import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { robotsTxt, sitemapXml } from '../../src/lib/sitemap';

const SITE = new URL('https://exemplo.test');
const ROOT = join(process.cwd(), 'src/content/projects');

/** Os slugs dos MDX de verdade: cada arquivo vira uma página no idioma da pasta. */
const slugsIn = (locale: string) =>
  readdirSync(join(ROOT, locale))
    .filter((f) => f.endsWith('.mdx'))
    .map((f) => f.replace(/\.mdx$/, ''));

const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

describe('sitemapXml', () => {
  it('lista toda página do site nos dois idiomas, e nenhuma a mais', () => {
    const expected = [
      'https://exemplo.test/',
      'https://exemplo.test/en/',
      ...slugsIn('pt').map((s) => `https://exemplo.test/projeto/${s}/`),
      ...slugsIn('en').map((s) => `https://exemplo.test/en/project/${s}/`),
    ];
    const listed = locs(sitemapXml(slugsIn('pt'), SITE));
    expect([...listed].sort()).toEqual(expected.sort());
    expect(listed.join(' ')).not.toContain('404');
  });

  it('escreve o documento esperado, com os alternates em cada endereço', () => {
    const alternates = [
      '    <xhtml:link rel="alternate" hreflang="pt" href="https://exemplo.test/projeto/ritmo/"/>',
      '    <xhtml:link rel="alternate" hreflang="en" href="https://exemplo.test/en/project/ritmo/"/>',
      '    <xhtml:link rel="alternate" hreflang="x-default" href="https://exemplo.test/projeto/ritmo/"/>',
    ];
    const xml = sitemapXml(['ritmo'], SITE);
    expect(xml.split('\n').slice(0, 2)).toEqual([
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ]);
    for (const loc of ['https://exemplo.test/projeto/ritmo/', 'https://exemplo.test/en/project/ritmo/']) {
      expect(xml).toContain(['  <url>', `    <loc>${loc}</loc>`, ...alternates, '  </url>'].join('\n'));
    }
  });
});

describe('robotsTxt', () => {
  it('libera o site e aponta para o sitemap em URL absoluta', () => {
    expect(robotsTxt(SITE)).toBe(
      'User-agent: *\nAllow: /\n\nSitemap: https://exemplo.test/sitemap.xml\n',
    );
  });
});
