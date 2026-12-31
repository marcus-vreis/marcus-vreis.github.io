import { buildPath, DEFAULT_LOCALE, LOCALES, pageUrls, type Route } from './i18n';

/**
 * O sitemap do site: a home e cada projeto, nos dois idiomas, com os mesmos
 * endereços e alternates que `Base.astro` declara no canonical e nos hreflang.
 * `slugs` vem da coleção, a mesma fonte de `getStaticPaths`. A 404 fica fora.
 */
export function sitemapXml(slugs: readonly string[], site: URL): string {
  const routes: Route[] = [{ kind: 'home' }, ...slugs.map((slug): Route => ({ kind: 'project', slug }))];
  const entries = routes.flatMap((route) => {
    const urls = pageUrls(buildPath(route, DEFAULT_LOCALE), site);
    const alternates = [...LOCALES.map((l) => [l, urls[l]]), ['x-default', urls[DEFAULT_LOCALE]]].map(
      ([lang, href]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${href}"/>`,
    );
    return LOCALES.map((l) => ['  <url>', `    <loc>${urls[l]}</loc>`, ...alternates, '  </url>'].join('\n'));
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

/** Tudo liberado, com o endereço absoluto do sitemap. */
export function robotsTxt(site: URL): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', site).href}\n`;
}
