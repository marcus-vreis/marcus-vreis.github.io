import { describe, expect, it } from 'vitest';
import { faviconSvg, faviconVersion, MARK } from '../../src/lib/brand';
import { PALETTE } from '../../src/lib/tokens';

describe('favicon do Corrente', () => {
  const svg = faviconSvg();

  it('desenha a marca com a geometria do componente Logo', () => {
    expect(svg).toContain(`points="${MARK.tile}"`);
    expect(svg).toContain(`d="${MARK.metade}"`);
    expect(svg).toContain(`points="${MARK.corte}"`);
  });

  it('usa as cores dos tokens nos dois temas', () => {
    for (const mode of ['light', 'dark'] as const) {
      const p = PALETTE[mode];
      expect(svg).toContain(`fill="${p.ink}"`);
      expect(svg).toContain(`fill="${p.accent}"`);
      expect(svg).toContain(`fill="${p.bg}"`);
    }
    expect(svg).toContain('@media (prefers-color-scheme: dark)');
  });

  it('tem uma versão curta e estável, derivada do próprio SVG', () => {
    expect(faviconVersion()).toMatch(/^[0-9a-f]{8}$/);
    expect(faviconVersion()).toBe(faviconVersion());
  });
});
