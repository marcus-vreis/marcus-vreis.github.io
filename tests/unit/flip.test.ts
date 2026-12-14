import { describe, expect, it } from 'vitest';
import { flipFrom, originAt, scaleAbout, type Rect } from '../../src/lib/panel/flip';

/** Aplica `translate(dx, dy) scale(sx, sy)` com origem 0 0 a um ponto local da caixa `to`. */
function apply(transform: string, to: Rect, local: { x: number; y: number }) {
  const [dx, dy, sx, sy] = transform.match(/-?\d+(\.\d+)?/g)!.map(Number);
  return { x: to.left + dx + local.x * sx, y: to.top + dy + local.y * sy };
}

describe('painel crescendo a partir da linha do índice (FLIP)', () => {
  const viewport: Rect = { left: 0, top: 0, width: 1280, height: 720 };
  const row: Rect = { left: 40, top: 300, width: 1200, height: 240 };

  it('o primeiro quadro põe os cantos do painel sobre os cantos da linha', () => {
    const t = flipFrom(row, viewport)!;
    expect(t).toBe('translate(40px, 300px) scale(0.9375, 0.3333)');
    const topLeft = apply(t, viewport, { x: 0, y: 0 });
    const bottomRight = apply(t, viewport, { x: viewport.width, y: viewport.height });
    expect(topLeft).toEqual({ x: row.left, y: row.top });
    expect(bottomRight.x).toBeCloseTo(row.left + row.width, 6);
    expect(bottomRight.y).toBeCloseTo(row.top + row.height, 0);
  });

  it('a mesma caixa não se move nem escala', () => {
    expect(flipFrom(viewport, viewport)).toBe('translate(0px, 0px) scale(1, 1)');
  });

  it('linha acima da tela (rolada para fora) dá deslocamento negativo', () => {
    expect(flipFrom({ ...row, top: -500 }, viewport)).toBe('translate(40px, -500px) scale(0.9375, 0.3333)');
  });

  it('sem área (linha escondida pelo filtro) não há de onde crescer', () => {
    expect(flipFrom({ left: 0, top: 0, width: 0, height: 0 }, viewport)).toBeUndefined();
    expect(flipFrom(row, { ...viewport, height: 0 })).toBeUndefined();
  });
});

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
