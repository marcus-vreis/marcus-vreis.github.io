import { describe, expect, it } from 'vitest';
import data from '../../src/data/visionforge-replicates.json';
import {
  areaPath,
  bandPath,
  ceilAt,
  floorFrom,
  groundPath,
  linePath,
  summarizeReplicates,
  tQuantile975,
  yOf,
} from '../../src/lib/replicates';

describe('summarizeReplicates', () => {
  it('usa o quantil t tabelado', () => {
    expect(tQuantile975(1)).toBe(12.706);
    expect(tQuantile975(9)).toBe(2.262);
    expect(() => tQuantile975(31)).toThrow(RangeError);
    expect(() => tQuantile975(0)).toThrow(RangeError);
  });

  it('calcula média e IC 95 % da média por época', () => {
    // Duas seeds: desvio amostral = √2 na época 0 e 0 na época 1.
    const s = summarizeReplicates([
      [1, 5],
      [3, 5],
    ]);
    expect(s.n).toBe(2);
    expect(s.mean).toEqual([2, 5]);
    expect(s.low[0]).toBeCloseTo(2 - 12.706, 10);
    expect(s.high[0]).toBeCloseTo(2 + 12.706, 10);
    expect(s.low[1]).toBe(5);
    expect(s.high[1]).toBe(5);
  });

  it('recusa entrada que não sustenta um intervalo', () => {
    expect(() => summarizeReplicates([[0.9]])).toThrow(RangeError);
    expect(() => summarizeReplicates([[0.9, 0.8], [0.9]])).toThrow(RangeError);
  });
});

describe('geometria das curvas', () => {
  const axis = { min: 0.8, max: 1 };

  it('mapeia o eixo para o viewBox, com y crescendo para baixo', () => {
    expect(yOf(1, axis)).toBe(0);
    expect(yOf(0.8, axis)).toBe(1000);
    expect(yOf(0.9, axis)).toBeCloseTo(500, 10);
  });

  it('gera linha, área fechada na base e faixa fechada', () => {
    expect(linePath([0.8, 1], axis)).toBe('M0 1000L1000 0');
    expect(areaPath([0.8, 1], axis)).toBe('M0 1000L1000 0L1000 1000L0 1000Z');
    expect(bandPath([0.8, 0.9], [0.9, 1], axis)).toBe('M0 500L1000 0L1000 500L0 1000Z');
  });

  it('o chão segue a curva e se estende para fora pelos lados e para baixo', () => {
    expect(groundPath([0.8, 1], axis, 100)).toBe(
      'M-100 1000L0 1000L1000 0L1100 0L1100 1100L-100 1100Z',
    );
  });

  it('acha o piso das séries a partir de uma época e o teto numa época', () => {
    const series = [
      [0.1, 0.5, 0.9],
      [0.2, 0.4, 0.95],
    ];
    expect(floorFrom(series, 1)).toBe(0.4);
    expect(floorFrom(series, 0)).toBe(0.1);
    expect(ceilAt(series, 2)).toBe(0.95);
  });
});

describe('dado real das réplicas do VisionForge', () => {
  it('aponta a origem exata', () => {
    expect(data.source.repository).toBe('https://github.com/marcus-vreis/VisionForge');
    expect(data.source.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(data.source.files).toHaveLength(data.seeds.length + 1);
    for (const file of data.source.files) expect(file).toMatch(/^research\/seed_variance\//);
  });

  it('tem dez seeds distintas com a mesma quantidade de épocas', () => {
    expect(data.seeds.map((s) => s.seed)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const epochs = data.seeds[0].valAccuracy.length;
    expect(epochs).toBeGreaterThan(1);
    for (const s of data.seeds) {
      expect(s.valAccuracy).toHaveLength(epochs);
      for (const v of s.valAccuracy) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });

  it('o agregado de teste é coerente: n bate com as seeds e a média cai no IC', () => {
    expect(data.test.n).toBe(data.seeds.length);
    expect(data.test.ci95Low).toBeLessThan(data.test.mean);
    expect(data.test.mean).toBeLessThan(data.test.ci95High);
  });
});
