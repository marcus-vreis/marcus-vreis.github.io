/**
 * Roteiro das cenas da seção de projetos.
 *
 * A rolagem dentro do trilho da cena vira um número `--p` de 0 a 1 (CSS,
 * `animation-timeline: view()`). Cada camada entra no intervalo `enter` e se
 * recolhe no intervalo `leave`; a visibilidade dela é
 * `min(rampa de entrada, rampa de saída)`, calculada no próprio CSS.
 *
 * A cena tem dois atos. No primeiro o eixo y vai de 0 a 1 e a média atravessa
 * a moldura enquanto se desenha. No segundo (`zoom`) o eixo aproxima do platô
 * e só então as seeds e a faixa do IC 95 % aparecem.
 *
 * `REST` é o ponto em que tudo está montado: é o valor de `--p` quando não há
 * animação (sem suporte a timeline de rolagem, ou sob movimento reduzido).
 */

export type Range = readonly [number, number];

export interface Phase {
  enter: Range;
  leave: Range;
}

export const REST = 0.62;

/**
 * Campo de cor acima da curva: fração do acento misturada ao fundo, e a das
 * linhas da trama milimetrada (menor e maior) por cima dele. Todo texto sobre
 * o campo precisa passar AA contra as três cores; `scene-strings.test.ts`
 * confere com os acentos reais.
 */
export const FIELD_MIX = 0.12;
export const GRID_MIX = { minor: 0.15, major: 0.17 } as const;

/** Eixo y do primeiro ato (todas as épocas) e do segundo (o platô). */
export const AXIS_FULL = { min: 0, max: 1 } as const;
export const AXIS_PLATEAU = { min: 0.8, max: 1 } as const;

export const SCENE_LAYERS = [
  'frame',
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

/** A ordem de saída é a inversa da de entrada. */
export const PHASES: Record<SceneLayer, Phase> = {
  frame: { enter: [0, 0.02], leave: [0.98, 1] },
  title: { enter: [0.01, 0.05], leave: [0.96, 0.99] },
  axes: { enter: [0.04, 0.08], leave: [0.94, 0.97] },
  // Rótulo do primeiro ponto: só vive no primeiro ato (o CSS multiplica por 1 - zoom).
  start: { enter: [0.07, 0.09], leave: [0.92, 0.94] },
  // A média se desenha; o campo de cor e o número acompanham a ponta.
  mean: { enter: [0.08, 0.26], leave: [0.88, 0.94] },
  zoom: { enter: [0.27, 0.38], leave: [0.83, 0.88] },
  // As seeds aparecem em cascata: ver `seedPhase`.
  seeds: { enter: [0.38, 0.45], leave: [0.8, 0.83] },
  band: { enter: [0.44, 0.48], leave: [0.78, 0.8] },
  notes: { enter: [0.47, 0.51], leave: [0.76, 0.78] },
  content: { enter: [0.5, 0.55], leave: [0.72, 0.76] },
};

/** Intervalo de entrada da seed `i` de `count`, dentro da janela `seeds`. */
export function seedPhase(i: number, count: number): Phase {
  const [start, end] = PHASES.seeds.enter;
  const span = end - start;
  const duration = span * 0.4;
  const step = count > 1 ? (span - duration) / (count - 1) : 0;
  const a = start + i * step;
  return { enter: [round(a), round(a + duration)], leave: PHASES.seeds.leave };
}

const round = (x: number) => Math.round(x * 1e4) / 1e4;

/** Custom properties que o CSS da cena lê para a rampa de uma camada. */
export function phaseStyle({ enter, leave }: Phase): string {
  return `--a:${enter[0]};--b:${enter[1]};--c:${leave[0]};--d:${leave[1]}`;
}

/** A mesma conta do CSS, para teste: visibilidade da camada em `p`. */
export function visibility({ enter, leave }: Phase, p: number): number {
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  return Math.min(
    clamp((p - enter[0]) / (enter[1] - enter[0])),
    clamp((leave[1] - p) / (leave[1] - leave[0])),
  );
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
