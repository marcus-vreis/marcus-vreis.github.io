import type { APIRoute } from 'astro';
import { robotsTxt } from '../lib/sitemap';

export const GET: APIRoute = ({ site }) => {
  if (!site) throw new Error('defina `site` no astro.config.mjs: o robots.txt depende dele');
  return new Response(robotsTxt(site), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
