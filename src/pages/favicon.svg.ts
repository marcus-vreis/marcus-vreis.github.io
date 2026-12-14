import type { APIRoute } from 'astro';
import { faviconSvg } from '../lib/brand';

// Gerado no build a partir de tokens.ts: o favicon é a marca do Corrente.
export const GET: APIRoute = () =>
  new Response(faviconSvg(), { headers: { 'Content-Type': 'image/svg+xml' } });
