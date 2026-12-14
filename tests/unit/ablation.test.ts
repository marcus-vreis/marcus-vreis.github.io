import { describe, expect, it } from 'vitest';
import data from '../../src/data/custody-watch-ablation.json';
import readme from '../fixtures/custody-watch-readme-ablation.json';
import {
  bucketedScenarios,
  formatCi,
  formatters,
  principleGroups,
  readmeLine,
  type AblationData,
} from '../../src/lib/ablation';
import { UI } from '../../src/lib/ui-strings';

const ablation = data as AblationData;

describe('formatação com 3 casas', () => {
  it('arredonda meio-para-par, como o `:.3f` do Python', () => {
    const { rate, signed } = formatters('en-US');
    // 0,0625 e 0,1875 são exatos em binário: o empate decide.
    expect(rate(0.0625)).toBe('0.062');
    expect(rate(0.1875)).toBe('0.188');
    expect(signed(0)).toBe('+0.000');
    expect(signed(-0.0679)).toBe('-0.068');
  });

  it('usa vírgula decimal e ponto e vírgula no IC em português', () => {
    const { signed } = formatters('pt-BR');
    const cell = { ...ablation.variants[0].cells[1] };
    expect(formatCi(cell, signed, ';')).toBe('[+0,410; +0,656]');
    expect(formatCi(ablation.variants[0].cells[0], signed, ';')).toBeNull();
  });
});

describe('dado real da ablação do custody-watch', () => {
  it('aponta a origem exata', () => {
    expect(data.source.repository).toBe('https://github.com/marcus-vreis/custody-watch');
    expect(data.source.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(data.source.file).toBe('validation/cenarios-ablacao-2026-12-03.json');
    expect(readme.source.commit).toMatch(/^[0-9a-f]{40}$/);
  });

  it('o recorte é o da tabela do README: 10 fps, três variantes, quatro níveis de ruído', () => {
    expect(ablation.benchmark.fps).toBe(10);
    expect(ablation.benchmark.scenarios).toBe(11);
    expect(ablation.benchmark.seeds).toBe(10);
    expect(ablation.noise).toEqual(['sem_ruido', 'leve', 'moderado', 'forte']);
    expect(ablation.variants.map((v) => [v.variant, v.principle])).toEqual([
      ['sem_p1', 'P1'],
      ['sem_p2', 'P2'],
      ['sem_p3_no_raio', 'P3'],
    ]);
    expect(ablation.benchmark.buckets).toEqual({ P1: 3, P2: 2, P3: 2 });
  });

  it('os baldes dos princípios cobrem 7 dos 11 cenários, e a cena diz isso', () => {
    // No arquivo de origem cada cenário tem um só `invariant`: 3 base, 3 P1,
    // 2 P2, 2 P3 e 1 P4. Os baldes desenhados são os de P1 a P3.
    expect(bucketedScenarios(ablation)).toBe(7);
    expect(bucketedScenarios(ablation)).toBeLessThan(ablation.benchmark.scenarios);
    for (const locale of ['pt', 'en'] as const) {
      expect(UI[locale].scenes['custody-watch'].setup).toContain('{bucketed}');
    }
  });

  it('cada número bate com a linha publicada no README (copiada pelo extrator)', () => {
    const lines = ablation.variants.flatMap((v) => v.cells.map((c) => readmeLine(v.variant, c)));
    expect(lines).toEqual(readme.lines);
    expect(lines).toHaveLength(24);
  });

  it('a queda é a taxa do sistema menos a da variante, e cai dentro do IC', () => {
    for (const v of ablation.variants) {
      for (const c of v.cells) {
        expect(c.drop).toBeCloseTo(c.system - c.variant, 12);
        for (const x of [c.system, c.variant]) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(1);
        }
        if (c.noise === 'sem_ruido') {
          expect(c.nSeeds).toBe(1);
          expect(c.ciLow).toBeNull();
        } else {
          expect(c.nSeeds).toBe(10);
          expect(c.ciLow!).toBeLessThanOrEqual(c.drop + 1e-12);
          expect(c.drop).toBeLessThanOrEqual(c.ciHigh! + 1e-12);
        }
      }
    }
  });
});

describe('grupos da cena', () => {
  it('um grupo por princípio, com as quatro células do próprio balde', () => {
    const groups = principleGroups(ablation);
    expect(groups.map((g) => [g.principle, g.scenarios, g.rows.length])).toEqual([
      ['P1', 3, 4],
      ['P2', 2, 4],
      ['P3', 2, 4],
    ]);
    for (const g of groups) {
      expect(g.rows.map((r) => r.noise)).toEqual(ablation.noise);
      for (const r of g.rows) expect(r.bucket).toBe(g.principle);
    }
  });

  it('todo nível de ruído e todo princípio do dado tem texto nos dois idiomas', () => {
    for (const locale of ['pt', 'en'] as const) {
      const s = UI[locale].scenes['custody-watch'];
      for (const noise of ablation.noise) expect(s.noise, `${locale}/${noise}`).toHaveProperty(noise);
      for (const v of ablation.variants) expect(s.principles, `${locale}/${v.principle}`).toHaveProperty(v.principle);
    }
  });

  it('recusa dado incompleto', () => {
    const broken = structuredClone(ablation);
    broken.variants[1].cells = broken.variants[1].cells.filter((c) => c.noise !== 'forte');
    expect(() => principleGroups(broken)).toThrow(/sem célula P2\/forte/);
  });
});
