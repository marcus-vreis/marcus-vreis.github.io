/**
 * Roteiro das cenas da seção de projetos.
 *
 * A rolagem dentro do trilho da cena vira um número `--p` de 0 a 1 (CSS,
 * `animation-timeline: view()`). Cada camada entra no intervalo `enter` e se
 * recolhe no intervalo `leave`; a visibilidade dela é
 * `min(rampa de entrada, rampa de saída)`, calculada no próprio CSS.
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

/** Fração do acento misturada ao fundo no preenchimento da cena (sólido). */
export const FILL_MIX = 0.09;

export const SCENE_LAYERS = [
  'frame',
  'axes',
  'seeds',
  'mean',
  'band',
  'area',
  'fill',
  'content',
] as const;
export type SceneLayer = (typeof SCENE_LAYERS)[number];

/** A ordem de saída é a inversa da de entrada. */
export const PHASES: Record<SceneLayer, Phase> = {
  frame: { enter: [0, 0.03], leave: [0.97, 1] },
  axes: { enter: [0.02, 0.08], leave: [0.93, 0.98] },
  // As seeds se desenham em cascata: ver `seedPhase`.
  seeds: { enter: [0.06, 0.32], leave: [0.87, 0.94] },
  mean: { enter: [0.3, 0.35], leave: [0.85, 0.88] },
  band: { enter: [0.33, 0.39], leave: [0.82, 0.86] },
  area: { enter: [0.38, 0.42], leave: [0.8, 0.83] },
  fill: { enter: [0.41, 0.45], leave: [0.77, 0.81] },
  content: { enter: [0.44, 0.5], leave: [0.74, 0.78] },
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
