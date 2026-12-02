import { describe, expect, it } from 'vitest';
import {
  PHASES,
  REST,
  SCENE_LAYERS,
  phaseStyle,
  seedPhase,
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
    expect(phaseStyle(PHASES.frame)).toBe('--a:0;--b:0.03;--c:0.97;--d:1');
  });
});
