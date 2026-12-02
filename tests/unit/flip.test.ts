import { describe, expect, it } from 'vitest';
import { originAt, scaleAbout } from '../../src/lib/panel/flip';

describe('abertura a partir de um ponto', () => {
  it('a origem é o ponto relativo à caixa', () => {
    expect(originAt({ x: 300, y: 200 }, { left: 100, top: 50 })).toBe('200px 150px');
    expect(originAt({ x: 10.123, y: 0 }, { left: 0, top: 0 })).toBe('10.12px 0px');
  });

  it('escalar em torno da origem deixa o ponto parado, em qualquer escala', () => {
    const point = { x: 1257, y: 275 };
    for (const scale of [0.03, 1, 4]) {
      expect(scaleAbout(point, point, scale)).toEqual(point);
    }
    // Um canto da tela vai em direção ao ponto quando a escala encolhe.
    const corner = scaleAbout({ x: 0, y: 0 }, point, 0.03);
    expect(corner.x).toBeCloseTo(1257 * 0.97, 10);
    expect(corner.y).toBeCloseTo(275 * 0.97, 10);
  });
});
