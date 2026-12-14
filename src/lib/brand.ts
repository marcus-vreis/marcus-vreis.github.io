// A marca do Corrente: o planeta cortado. A geometria vem do componente Logo
// do sistema (components/Logo/preview.html) e não deve ser redesenhada.
// Logo.astro e o favicon leem daqui para não haver duas cópias dos pontos.
import { PALETTE, type Mode } from './tokens';

export const MARK = {
  /** Peça em ink com o corte de lado. */
  tile: '0,0 96,0 72,96 0,96',
  /** Metade esquerda do disco, na cor do fundo. */
  disco: 'M46.15 25.54A25 25 0 0 0 34.98 74.26Z',
  /** Metade solta, deslocada para cima, em accent. */
  metade: 'M54.24 20.77A25 25 0 0 1 43.2 68.94Z',
  /** A lua. */
  lua: { cx: 17.9, cy: 22.4, r: 3 },
  /** A tira do corte, afastada da peça, em accent. */
  corte: '104,0 116,0 92,96 80,96',
} as const;

function markGroup(mode: Mode): string {
  const p = PALETTE[mode];
  const { lua } = MARK;
  return (
    `<g class="${mode}">` +
    `<polygon points="${MARK.tile}" fill="${p.ink}"/>` +
    `<path d="${MARK.disco}" fill="${p.bg}"/>` +
    `<path d="${MARK.metade}" fill="${p.accent}"/>` +
    `<circle cx="${lua.cx}" cy="${lua.cy}" r="${lua.r}" fill="${p.bg}"/>` +
    `<polygon points="${MARK.corte}" fill="${p.accent}"/>` +
    `</g>`
  );
}

/**
 * O favicon: a marca com as cores dos tokens, a versão clara por padrão e a
 * escura quando o sistema prefere o escuro (equivale a marca-claro.svg e
 * marca-escuro.svg de assets/Logos, sem copiar hex para fora de tokens.ts).
 */
export function faviconSvg(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -10 116 116">` +
    `<style>.dark{display:none}@media (prefers-color-scheme: dark){.light{display:none}.dark{display:inline}}</style>` +
    markGroup('light') +
    markGroup('dark') +
    `</svg>`
  );
}

/**
 * Versão do favicon: um resumo curto do próprio SVG, para o endereço mudar
 * quando a marca ou os tokens mudarem. Navegadores guardam o ícone da aba por
 * muito tempo; sem isso, quem já visitou o site continua vendo o ícone antigo.
 */
export function faviconVersion(): string {
  let h = 0x811c9dc5;
  for (const ch of faviconSvg()) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
