import { describe, expect, it } from 'vitest';
import {
  AXIS_FULL,
  AXIS_PLATEAU,
  PHASES,
  REST,
  SCENE_LAYERS,
  ZOOM_BASE,
  axisMinAt,
  phaseStyle,
  seedPhase,
  topOf,
  visibility,
} from '../../src/lib/scene-timeline';

describe('roteiro da cena', () => {
  it('no ponto de repouso toda camada está montada (estado estático = estado final)', () => {
    for (const layer of SCENE_LAYERS) expect(visibility(PHASES[layer], REST)).toBe(1);
    for (let i = 0; i < 10; i++) expect(visibility(seedPhase(i, 10), REST)).toBe(1);
  });

  it('nas pontas nada está visível', () => {
    for (const layer of SCENE_LAYERS) {
      expect(visibility(PHASES[layer], 0)).toBe(0);
      expect(visibility(PHASES[layer], 1)).toBe(0);
    }
  });

  it('cada intervalo é crescente e a entrada termina antes do repouso, a saída começa depois', () => {
    for (const layer of SCENE_LAYERS) {
      const { enter, leave } = PHASES[layer];
      expect(enter[0]).toBeLessThan(enter[1]);
      expect(leave[0]).toBeLessThan(leave[1]);
      expect(enter[1]).toBeLessThanOrEqual(REST);
      expect(leave[0]).toBeGreaterThanOrEqual(REST);
    }
  });

  it('a cena se recolhe na ordem inversa da entrada', () => {
    const byEnter = [...SCENE_LAYERS].sort((x, y) => PHASES[x].enter[0] - PHASES[y].enter[0]);
    const byLeave = [...SCENE_LAYERS].sort((x, y) => PHASES[y].leave[0] - PHASES[x].leave[0]);
    expect(byLeave).toEqual(byEnter);
  });

  it('as seeds se desenham em cascata dentro da janela das seeds', () => {
    const phases = Array.from({ length: 10 }, (_, i) => seedPhase(i, 10));
    expect(phases[0].enter[0]).toBe(PHASES.seeds.enter[0]);
    expect(phases[9].enter[1]).toBeCloseTo(PHASES.seeds.enter[1], 10);
    for (let i = 1; i < phases.length; i++) {
      expect(phases[i].enter[0]).toBeGreaterThan(phases[i - 1].enter[0]);
    }
  });

  it('emite as quatro custom properties da rampa', () => {
    expect(phaseStyle(PHASES.frame)).toBe('--a:0;--b:0.02;--c:0.98;--d:1');
  });
});

describe('dois atos', () => {
  it('o título entra antes da curva', () => {
    expect(PHASES.title.enter[1]).toBeLessThanOrEqual(PHASES.mean.enter[0]);
  });

  it('a média termina de se desenhar antes do zoom, e o zoom termina antes das seeds e do IC', () => {
    expect(PHASES.mean.enter[1]).toBeLessThanOrEqual(PHASES.zoom.enter[0]);
    expect(PHASES.zoom.enter[1]).toBeLessThanOrEqual(PHASES.seeds.enter[0]);
    expect(PHASES.zoom.enter[1]).toBeLessThanOrEqual(PHASES.band.enter[0]);
    // Na volta, seeds e IC somem antes de o eixo abrir de novo.
    expect(PHASES.seeds.leave[1]).toBeLessThanOrEqual(PHASES.zoom.leave[0]);
    expect(PHASES.band.leave[1]).toBeLessThanOrEqual(PHASES.zoom.leave[0]);
  });

  it('no primeiro ato nenhuma seed nem o IC aparece', () => {
    const act1 = PHASES.zoom.enter[0];
    for (let i = 0; i < 10; i++) expect(visibility(seedPhase(i, 10), act1)).toBe(0);
    expect(visibility(PHASES.band, act1)).toBe(0);
    expect(visibility(PHASES.notes, act1)).toBe(0);
  });

  it('o eixo vai de 0–1 a 0,80–1,00 numa escala geométrica', () => {
    expect(axisMinAt(0)).toBe(AXIS_FULL.min);
    expect(axisMinAt(1)).toBeCloseTo(AXIS_PLATEAU.min, 12);
    // Escala vertical k = 1 / (1 - min): k(½)² = k(1).
    const k = (z: number) => 1 / (1 - axisMinAt(z));
    expect(k(0.5) ** 2).toBeCloseTo(k(1), 10);
    expect(ZOOM_BASE).toBeCloseTo(0.2, 12);
  });

  it('no repouso o zoom está completo, então o estado estático é o do segundo ato', () => {
    expect(visibility(PHASES.zoom, REST)).toBe(1);
  });

  it('topOf põe 1,00 no topo e a base do eixo no pé, em qualquer instante do zoom', () => {
    for (const z of [0, 0.3, 0.7, 1]) {
      const min = axisMinAt(z);
      expect(topOf(1, min)).toBe(0);
      expect(topOf(min, min)).toBeCloseTo(1, 12);
    }
    expect(topOf(0.9, 0.8)).toBeCloseTo(0.5, 12);
  });
});
