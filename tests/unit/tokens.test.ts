import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../../src/lib/contrast';
import { MODES, PALETTE, paletteToCss, themeCss } from '../../src/lib/tokens';

const SURFACES = ['bg', 'surface', 'surface-raised'] as const;

describe('paleta do Corrente', () => {
  for (const mode of MODES) {
    const p = PALETTE[mode];

    it(`${mode}: texto principal atinge 7:1 sobre bg`, () => {
      expect(contrastRatio(p.ink, p.bg)).toBeGreaterThanOrEqual(7);
    });

    for (const fg of ['ink', 'ink-muted', 'accent', 'success', 'warning', 'danger'] as const) {
      for (const surface of SURFACES) {
        it(`${mode}: ${fg} atinge AA (4.5:1) sobre ${surface}`, () => {
          const ratio = contrastRatio(p[fg], p[surface]);
          expect(ratio, `${fg} ${p[fg]} sobre ${surface} ${p[surface]} = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
        });
      }
    }

    for (const fill of ['accent', 'accent-strong'] as const) {
      it(`${mode}: on-accent atinge AA sobre ${fill}`, () => {
        expect(contrastRatio(p['on-accent'], p[fill])).toBeGreaterThanOrEqual(4.5);
      });
    }

    it(`${mode}: o texto da Tag (accent) atinge AA sobre accent-soft`, () => {
      expect(contrastRatio(p.accent, p['accent-soft'])).toBeGreaterThanOrEqual(4.5);
    });

    it(`${mode}: bg atinge AA sobre ink (Recorte, Tag sólida, papel do Link)`, () => {
      expect(contrastRatio(p.bg, p.ink)).toBeGreaterThanOrEqual(4.5);
    });

    for (const surface of ['bg', 'surface'] as const) {
      it(`${mode}: borda de controle (line-strong) atinge 3:1 sobre ${surface}`, () => {
        expect(contrastRatio(p['line-strong'], p[surface])).toBeGreaterThanOrEqual(3);
      });
    }

    for (const surface of SURFACES) {
      it(`${mode}: anel de foco atinge 3:1 sobre ${surface}`, () => {
        expect(contrastRatio(p.focus, p[surface])).toBeGreaterThanOrEqual(3);
      });
    }
  }

  it('o acento do modo escuro reprovaria no modo claro', () => {
    // Documenta por que o acento é definido por tema em vez de ser único.
    expect(contrastRatio(PALETTE.dark.accent, PALETTE.light.bg)).toBeLessThan(4.5);
  });

  it('os dois temas declaram os mesmos tokens', () => {
    expect(Object.keys(PALETTE.light).sort()).toEqual(Object.keys(PALETTE.dark).sort());
  });
});

describe('CSS de tema', () => {
  it('emite cada token como custom property com o nome que o Corrente lê', () => {
    const css = paletteToCss('light');
    for (const [key, value] of Object.entries(PALETTE.light)) {
      expect(css).toContain(`--${key}: ${value};`);
    }
  });

  it('marca o tema com data-theme e cai na preferência do sistema sem ele', () => {
    const css = themeCss();
    expect(css).toContain(':root[data-theme="dark"]');
    expect(css).toContain(':root[data-theme="light"]');
    expect(css).toContain('@media (prefers-color-scheme: light) { :root:not([data-theme="dark"])');
    expect(css).toContain('--font-display:');
    expect(css).toContain('--cut-lg: 18px;');
  });
});
