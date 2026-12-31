import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { contrastRatio } from '../../src/lib/contrast';
import { FIELD_MIX, GRID_MIX } from '../../src/lib/scene-timeline';
import { PALETTE } from '../../src/lib/tokens';
import { UI } from '../../src/lib/ui-strings';

/** Todas as folhas de texto de um objeto de textos, inclusive listas e registros aninhados. */
const leaves = (value: unknown): string[] =>
  typeof value === 'object' && value !== null ? Object.values(value).flatMap(leaves) : [String(value)];

describe('textos das cenas', () => {
  it('PT e EN têm as mesmas cenas e os mesmos campos, todos preenchidos', () => {
    expect(Object.keys(UI.en.scenes).sort()).toEqual(Object.keys(UI.pt.scenes).sort());
    for (const slug of Object.keys(UI.pt.scenes) as (keyof typeof UI.pt.scenes)[]) {
      const pt = UI.pt.scenes[slug];
      const en = UI.en.scenes[slug];
      expect(Object.keys(en).sort()).toEqual(Object.keys(pt).sort());
      expect(pt.body).toHaveLength(2);
      expect(en.body).toHaveLength(2);
      for (const value of [...leaves(pt), ...leaves(en)]) {
        expect(value.trim()).not.toBe('');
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

describe('contraste sobre o campo de cor da cena', () => {
  for (const slug of Object.keys(UI.pt.scenes)) {
    const accents = accentsOf(slug);
    for (const mode of ['dark', 'light'] as const) {
      const p = PALETTE[mode];
      const accent = accents[mode];
      // O texto sobre o campo (título, rótulo da figura, ticks, anotações) pode
      // cair sobre a tinta ou sobre uma linha da trama milimetrada.
      const surfaces = {
        campo: mix(accent, p.bg, FIELD_MIX),
        tramaMenor: mix(accent, p.bg, GRID_MIX.minor),
        tramaMaior: mix(accent, p.bg, GRID_MIX.major),
      };

      for (const [name, surface] of Object.entries(surfaces)) {
        it(`${slug} (${mode}): título e legendas passam AA sobre ${name}`, () => {
          expect(contrastRatio(p.ink, surface)).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(p['ink-muted'], surface)).toBeGreaterThanOrEqual(4.5);
        });
      }

      it(`${slug} (${mode}): a curva em acento se destaca do campo (≥ 3:1, elemento gráfico)`, () => {
        expect(contrastRatio(accent, surfaces.campo)).toBeGreaterThanOrEqual(3);
      });

      it(`${slug} (${mode}): o número em acento, sob a curva, passa AA sobre o fundo`, () => {
        expect(contrastRatio(accent, p.bg)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

describe('anotações e controles da cena', () => {
  it('os placeholders são os mesmos nos dois idiomas', () => {
    const holes = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const slug of Object.keys(UI.pt.scenes) as (keyof typeof UI.pt.scenes)[]) {
      const pt = UI.pt.scenes[slug];
      const en = UI.en.scenes[slug];
      for (const key of Object.keys(pt) as (keyof typeof pt)[]) {
        if (typeof pt[key] !== 'string') continue;
        expect(holes(en[key] as string), key).toEqual(holes(pt[key] as string));
      }
    }
    const vf = UI.pt.scenes.visionforge;
    expect(holes(vf.noteStart)).toEqual(['epoch', 'value']);
    expect(holes(vf.noteTest)).toEqual(['value']);
    expect(holes(vf.metricEpoch)).toEqual(['epoch', 'epochs']);
    const cw = UI.pt.scenes['custody-watch'];
    expect(holes(cw.code)).toEqual(['fps']);
    expect(holes(cw.setup)).toEqual(['bucketed', 'scenarios', 'seeds']);
    expect(holes(cw.caption)).toEqual(['fps', 'p1', 'p2', 'p3', 'seeds']);
    expect(holes(cw.bucketLabel)).toEqual(['n']);
  });

  it('os textos aninhados da cena da ablação têm as mesmas chaves nos dois idiomas', () => {
    const pt = UI.pt.scenes['custody-watch'];
    const en = UI.en.scenes['custody-watch'];
    expect(Object.keys(en.noise)).toEqual(Object.keys(pt.noise));
    expect(Object.keys(en.principles)).toEqual(Object.keys(pt.principles));
    expect(Object.keys(pt.noise)).toEqual(['sem_ruido', 'leve', 'moderado', 'forte']);
    // As chaves são as do bench; os nomes exibidos em inglês são em inglês.
    expect(leaves(en).join(' ')).not.toMatch(/\b(leve|moderado|forte)\b/);
    // O mesmo vale para a variante: "sem P1" no PT, nunca o id `sem_p1` na prosa.
    expect(leaves(pt).join(' ')).not.toMatch(/\bsem_/);
    expect(leaves(en).join(' ')).not.toMatch(/\bsem(_|\b)/);
    expect(pt.body[1]).toContain('sem P1');
    expect(en.body[1]).toContain('without P1');
    expect(Object.keys(pt.principles)).toEqual(['P1', 'P2', 'P3']);
  });
});
