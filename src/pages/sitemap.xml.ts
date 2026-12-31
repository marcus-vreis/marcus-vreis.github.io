import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { DEFAULT_LOCALE } from '../lib/i18n';
import { entriesFor, slugOf } from '../lib/projects';
import { sitemapXml } from '../lib/sitemap';

// Gerado no build. A paridade PT/EN já é imposta por `assertParity` na home:
// os slugs de um idioma valem para os dois.
export const GET: APIRoute = async ({ site }) => {
  if (!site) throw new Error('defina `site` no astro.config.mjs: o sitemap depende dele');
  const slugs = entriesFor(await getCollection('projects'), DEFAULT_LOCALE).map((e) => slugOf(e.id));
  return new Response(sitemapXml(slugs, site), { headers: { 'Content-Type': 'application/xml' } });
};
