import { describe, expect, it } from 'vitest';
import {
  PIN_AT,
  REST,
  SCROLL,
  SCROLL_SVH,
  cascade,
  ease,
  phaseStyle,
  visibility,
  type Phase,
} from '../../src/lib/scene-timeline';
import {
  AXIS_FULL,
  AXIS_PLATEAU,
  PHASES,
  SCENE_LAYERS,
  ZOOM_BASE,
  axisMinAt,
  seedPhase,
  topOf,
} from '../../src/lib/scenes/visionforge';
import * as cw from '../../src/lib/scenes/custody-watch';

const ROWS = 12;

/** Todas as camadas de cada cena, inclusive as da cascata. */
const SCENES: Record<string, () => Phase[]> = {
  visionforge: () => [
    ...SCENE_LAYERS.map((layer) => PHASES[layer]),
    ...Array.from({ length: 10 }, (_, i) => seedPhase(i, 10)),
  ],
  'custody-watch': () => [
    ...cw.SCENE_LAYERS.map((layer) => cw.PHASES[layer]),
    ...Array.from({ length: ROWS }, (_, i) => cw.dropPhase(i, ROWS)),
  ],
};

for (const [scene, phasesOf] of Object.entries(SCENES)) {
  describe(`regras comuns a toda cena: ${scene}`, () => {
    it('no ponto de repouso toda camada está montada (estado estático = estado final)', () => {
      for (const phase of phasesOf()) expect(visibility(phase, REST)).toBe(1);
    });

    it('no começo nada está visível', () => {
      for (const phase of phasesOf()) expect(visibility(phase, 0)).toBe(0);
    });

    it('cada intervalo é crescente e a entrada termina antes do repouso', () => {
      for (const { enter } of phasesOf()) {
        expect(enter[0]).toBeLessThan(enter[1]);
        expect(enter[1]).toBeLessThanOrEqual(REST);
      }
    });

    it('a cena não se desfaz: depois de entrar, nenhuma camada perde visibilidade', () => {
      for (const phase of phasesOf()) {
        let previous = 0;
        for (let k = 0; k <= 200; k++) {
          const v = visibility(phase, k / 200);
          expect(v).toBeGreaterThanOrEqual(previous);
          previous = v;
        }
        expect(previous).toBe(1);
      }
    });

    it('sem salto: entre dois pontos próximos da rolagem nenhuma camada muda mais que a rampa permite', () => {
      // A maior inclinação do smoothstep é 1,5 / largura do intervalo.
      const dp = 1e-3;
      for (const phase of phasesOf()) {
        const width = phase.enter[1] - phase.enter[0];
        for (let p = 0; p < 1; p += dp) {
          const jump = Math.abs(visibility(phase, p + dp) - visibility(phase, p));
          expect(jump).toBeLessThanOrEqual((1.5 * dp) / width + 1e-9);
        }
      }
    });
  });
}

describe('roteiro da cena', () => {
  it('o repouso é o fim do trilho', () => {
    expect(REST).toBe(1);
  });

  it('as seeds se desenham em cascata dentro da janela das seeds', () => {
    const phases = Array.from({ length: 10 }, (_, i) => seedPhase(i, 10));
    expect(phases[0].enter[0]).toBe(PHASES.seeds.enter[0]);
    expect(phases[9].enter[1]).toBeCloseTo(PHASES.seeds.enter[1], 10);
    for (let i = 1; i < phases.length; i++) {
      expect(phases[i].enter[0]).toBeGreaterThan(phases[i - 1].enter[0]);
    }
  });

  it('emite as duas custom properties da rampa', () => {
    expect(phaseStyle(PHASES.title)).toBe('--a:0;--b:0.1');
  });

  it('a cascata genérica reproduz a das seeds e aceita um item só', () => {
    expect(cascade(PHASES.seeds.enter, 3, 10)).toEqual(seedPhase(3, 10));
    expect(cascade([0.2, 0.6], 0, 1)).toEqual({ enter: [0.2, 0.36] });
  });
});

describe('avanço suave', () => {
  it('a rampa suavizada vai de 0 a 1, cresce e tem velocidade zero nas pontas', () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.5)).toBeCloseTo(0.5, 12);
    const h = 1e-4;
    expect((ease(h) - ease(0)) / h).toBeLessThan(1e-3);
    expect((ease(1) - ease(1 - h)) / h).toBeLessThan(1e-3);
    for (let k = 1; k <= 100; k++) expect(ease(k / 100)).toBeGreaterThan(ease((k - 1) / 100));
  });

  it('os atos se emendam sem intervalo morto entre a média, o zoom e as seeds', () => {
    expect(PHASES.zoom.enter[0]).toBe(PHASES.mean.enter[1]);
    expect(PHASES.seeds.enter[0]).toBe(PHASES.zoom.enter[1]);
  });
});

describe('orçamento de rolagem', () => {
  it('a cena consome 140svh do começo ao fim (era 460svh, com a desmontagem)', () => {
    expect(SCROLL.trackSvh).toBe(200);
    expect(SCROLL_SVH).toBeCloseTo(140, 10);
  });

  it('a média só começa a se desenhar com a cena presa na tela', () => {
    expect(PIN_AT).toBeCloseTo(40 / 140, 10);
    expect(PHASES.mean.enter[0]).toBeGreaterThanOrEqual(PIN_AT);
  });

  it('título e eixos entram enquanto a cena sobe para a tela', () => {
    expect(PHASES.title.enter[0]).toBe(0);
    expect(PHASES.axes.enter[1]).toBeLessThan(PIN_AT);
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

describe('cena do custody-watch: a queda linha a linha', () => {
  const drops = Array.from({ length: ROWS }, (_, i) => cw.dropPhase(i, ROWS));

  it('título e eixos entram enquanto a cena sobe; as quedas só começam com a cena presa', () => {
    expect(cw.PHASES.title.enter[0]).toBe(0);
    expect(cw.PHASES.axes.enter[1]).toBeLessThan(PIN_AT);
    expect(cw.PHASES.drops.enter[0]).toBeGreaterThanOrEqual(PIN_AT);
  });

  it('o sistema completo aparece inteiro antes da primeira queda', () => {
    expect(cw.PHASES.system.enter[1]).toBeLessThanOrEqual(drops[0].enter[0]);
    for (const d of drops) expect(visibility(d, cw.PHASES.system.enter[1])).toBe(0);
  });

  it('as linhas caem de cima para baixo e ocupam a janela inteira, sem intervalo morto', () => {
    expect(drops[0].enter[0]).toBe(cw.PHASES.drops.enter[0]);
    expect(drops[ROWS - 1].enter[1]).toBeCloseTo(cw.PHASES.drops.enter[1], 10);
    for (let i = 1; i < ROWS; i++) {
      expect(drops[i].enter[0]).toBeGreaterThan(drops[i - 1].enter[0]);
      // A próxima começa antes de a anterior terminar: o movimento não para.
      expect(drops[i].enter[0]).toBeLessThan(drops[i - 1].enter[1]);
    }
    expect(cw.PHASES.legend.enter[0]).toBe(cw.PHASES.drops.enter[1]);
  });

  it('o ponto da variante sai do sistema e para na taxa da variante', () => {
    expect(cw.variantAt(1, 1 / 3, 0)).toBe(1);
    expect(cw.variantAt(1, 1 / 3, 1)).toBeCloseTo(1 / 3, 12);
    expect(cw.variantAt(0.65, 0.65, 0.5)).toBe(0.65);
  });

  it('o eixo x vai de 0 a 1', () => {
    expect(cw.X_TICKS[0]).toBe(0);
    expect(cw.X_TICKS.at(-1)).toBe(1);
  });
});
