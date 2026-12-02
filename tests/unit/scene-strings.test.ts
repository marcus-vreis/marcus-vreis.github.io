import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { contrastRatio } from '../../src/lib/contrast';
import { FILL_MIX } from '../../src/lib/scene-timeline';
import { PALETTE } from '../../src/lib/tokens';
import { UI } from '../../src/lib/ui-strings';

describe('textos das cenas', () => {
  it('PT e EN têm as mesmas cenas e os mesmos campos, todos preenchidos', () => {
    expect(Object.keys(UI.en.scenes).sort()).toEqual(Object.keys(UI.pt.scenes).sort());
    for (const slug of Object.keys(UI.pt.scenes) as (keyof typeof UI.pt.scenes)[]) {
      const pt = UI.pt.scenes[slug];
      const en = UI.en.scenes[slug];
      expect(Object.keys(en).sort()).toEqual(Object.keys(pt).sort());
      expect(pt.body).toHaveLength(2);
      expect(en.body).toHaveLength(2);
      for (const value of [...Object.values(pt), ...Object.values(en)].flat()) {
        expect(String(value).trim()).not.toBe('');
      }
      expect(en.docsHref).toBe(pt.docsHref);
    }
  });

  it('cada cena pertence a um projeto que existe nos dois idiomas', () => {
    for (const slug of Object.keys(UI.pt.scenes)) {
      for (const locale of ['pt', 'en']) {
        const file = join(process.cwd(), 'src/content/projects', locale, `${slug}.mdx`);
        expect(() => readFileSync(file)).not.toThrow();
      }
    }
  });
});

/** `color-mix(in srgb, a t, b)`: média dos canais gama, como o navegador faz. */
function mix(a: string, b: string, t: number): string {
  const ch = (hex: string, i: number) => Number.parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2]
    .map((i) => Math.round(ch(a, i) * t + ch(b, i) * (1 - t)))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

function accentsOf(slug: string) {
  const raw = readFileSync(join(process.cwd(), 'src/content/projects/pt', `${slug}.mdx`), 'utf-8');
  const get = (key: string) => new RegExp(`^${key}:\\s*'(#[0-9A-Fa-f]{6})'`, 'm').exec(raw)![1];
  return { dark: get('accent'), light: get('accentLight') };
}

describe('contraste sobre o preenchimento da cena', () => {
  for (const slug of Object.keys(UI.pt.scenes)) {
    const accents = accentsOf(slug);
    for (const mode of ['dark', 'light'] as const) {
      const p = PALETTE[mode];
      const accent = accents[mode];
      const fill = mix(accent, p.bg, FILL_MIX);

      it(`${slug} (${mode}): texto e legenda passam AA sobre o fundo da cena`, () => {
        expect(contrastRatio(p.fg, fill)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(p.muted, fill)).toBeGreaterThanOrEqual(4.5);
      });

      it(`${slug} (${mode}): o número em acento passa AA de texto grande`, () => {
        expect(contrastRatio(accent, fill)).toBeGreaterThanOrEqual(3);
      });
    }
  }
});
