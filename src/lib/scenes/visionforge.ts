/**
 * Roteiro da cena do VisionForge (curvas de validação de 10 seeds). O motor
 * comum (rolagem, rampa, cascata) está em `src/lib/scene-timeline.ts`.
 *
 * A cena tem dois atos. No primeiro o eixo y vai de 0 a 1 e a média atravessa
 * a tela enquanto se desenha. No segundo (`zoom`) o eixo aproxima do platô e
 * só então as seeds e a faixa do IC 95 % aparecem.
 */
import { cascade, type Phase } from '../scene-timeline';

/** Eixo y do primeiro ato (todas as épocas) e do segundo (o platô). */
export const AXIS_FULL = { min: 0, max: 1 } as const;
export const AXIS_PLATEAU = { min: 0.8, max: 1 } as const;

export const SCENE_LAYERS = [
  'title',
  'axes',
  'start',
  'mean',
  'zoom',
  'seeds',
  'band',
  'notes',
  'content',
] as const;
export type SceneLayer = (typeof SCENE_LAYERS)[number];

/**
 * Título e eixos entram enquanto a cena sobe para a tela; a média só começa a
 * se desenhar com a cena presa (`PIN_AT`, cerca de 0,29). Os atos se emendam
 * sem intervalo morto, e a rampa suavizada desacelera cada um até parar antes
 * do seguinte, sem salto.
 */
export const PHASES: Record<SceneLayer, Phase> = {
  title: { enter: [0, 0.1] },
  axes: { enter: [0.06, 0.2] },
  // Rótulo do primeiro ponto: só vive no primeiro ato (o CSS multiplica por 1 - zoom).
  start: { enter: [0.18, 0.27] },
  // A média se desenha; o campo de cor e o número acompanham a ponta.
  mean: { enter: [0.29, 0.54] },
  zoom: { enter: [0.54, 0.7] },
  // As seeds aparecem em cascata: ver `seedPhase`.
  seeds: { enter: [0.7, 0.82] },
  band: { enter: [0.8, 0.86] },
  notes: { enter: [0.84, 0.9] },
  content: { enter: [0.88, 0.95] },
};

/** Intervalo de entrada da seed `i` de `count`, dentro da janela `seeds`. */
export function seedPhase(i: number, count: number): Phase {
  return cascade(PHASES.seeds.enter, i, count);
}

/**
 * Base do eixo y para o progresso `z` (0 a 1) do zoom. A escala vertical
 * `1 / (1 - min)` cresce em progressão geométrica, então a aproximação tem
 * velocidade constante para o olho. O CSS faz a mesma conta com `pow()`.
 */
export function axisMinAt(z: number): number {
  const from = 1 - AXIS_FULL.min;
  const to = 1 - AXIS_PLATEAU.min;
  return 1 - from * (to / from) ** z;
}

/** Razão da progressão geométrica usada pelo CSS: `1 - pow(ZOOM_BASE, z)`. */
export const ZOOM_BASE = (1 - AXIS_PLATEAU.min) / (1 - AXIS_FULL.min);

/** Distância do topo do gráfico ao valor `v`, como fração da altura, com base `min`. */
export function topOf(v: number, min: number): number {
  return (1 - v) / (1 - min);
}
