/**
 * Roteiro das cenas da seção de projetos.
 *
 * A rolagem dentro do trilho da cena vira um número `--scene-p` de 0 a 1 (CSS,
 * `animation-timeline: view()`). Cada camada entra no intervalo `enter`, numa
 * rampa suavizada (`ease`, calculada no próprio CSS), e fica montada dali em
 * diante: a cena não se desfaz ao sair. Chegando ao fim, a rolagem segue direto
 * para o próximo conteúdo, e a cena sai rolando no estado final. Rolando para
 * cima, a mesma rampa volta (o progresso é a posição da rolagem).
 *
 * A cena tem dois atos. No primeiro o eixo y vai de 0 a 1 e a média atravessa
 * a tela enquanto se desenha. No segundo (`zoom`) o eixo aproxima do platô e
 * só então as seeds e a faixa do IC 95 % aparecem.
 *
 * `REST` é o ponto em que tudo está montado: é o valor de `--scene-p` quando
 * não há animação (sem suporte a timeline de rolagem, ou sob movimento
 * reduzido), e é também o fim do trilho.
 */

export type Range = readonly [number, number];

export interface Phase {
  enter: Range;
}

export const REST = 1;

/**
 * Orçamento de rolagem da cena (decisão do dono em 2026-12-04: "tive que
 * escrolar muito"). O trilho tem `trackSvh` de altura e fica preso por
 * `trackSvh - 100`; o progresso começa quando o topo do trilho passa de
 * `entryStart` da faixa de entrada (`animation-range-start: entry 60%`, ou
 * seja, com o topo a 40 % da altura da tela). `scripts/scene-scroll.mjs` faz a
 * mesma conta.
 */
export const SCROLL = { trackSvh: 200, entryStart: 0.6 } as const;

/** Distância de rolagem, em svh, do progresso 0 ao 1. */
export const SCROLL_SVH = (1 - SCROLL.entryStart) * 100 + (SCROLL.trackSvh - 100);

/** Progresso em que o trilho encosta no topo da tela e a cena fica presa. */
export const PIN_AT = ((1 - SCROLL.entryStart) * 100) / SCROLL_SVH;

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
  const [start, end] = PHASES.seeds.enter;
  const span = end - start;
  const duration = span * 0.4;
  const step = count > 1 ? (span - duration) / (count - 1) : 0;
  const a = start + i * step;
  return { enter: [round(a), round(a + duration)] };
}

const round = (x: number) => Math.round(x * 1e4) / 1e4;

/** Custom properties que o CSS da cena lê para a rampa de uma camada. */
export function phaseStyle({ enter }: Phase): string {
  return `--a:${enter[0]};--b:${enter[1]}`;
}

/**
 * Suavização das rampas (smoothstep): começa e termina com velocidade zero,
 * então um ato desacelera até parar em vez de travar de repente. O CSS faz a
 * mesma conta (`--v` a partir de `--ramp`).
 */
export function ease(x: number): number {
  return x * x * (3 - 2 * x);
}

/** A mesma conta do CSS, para teste: visibilidade da camada em `p`. */
export function visibility({ enter }: Phase, p: number): number {
  const ramp = Math.min(1, Math.max(0, (p - enter[0]) / (enter[1] - enter[0])));
  return ease(ramp);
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
