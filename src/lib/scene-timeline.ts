/**
 * Motor das cenas da seção de projetos, comum a todas elas.
 *
 * A rolagem dentro do trilho da cena vira um número `--scene-p` de 0 a 1 (CSS,
 * `animation-timeline: view()`). Cada camada entra no intervalo `enter`, numa
 * rampa suavizada (`ease`, calculada no próprio CSS), e fica montada dali em
 * diante: a cena não se desfaz ao sair. Chegando ao fim, a rolagem segue direto
 * para o próximo conteúdo, e a cena sai rolando no estado final. Rolando para
 * cima, a mesma rampa volta (o progresso é a posição da rolagem).
 *
 * O roteiro de cada cena (as camadas e seus intervalos) mora em
 * `src/lib/scenes/<slug>.ts`; aqui ficam o orçamento de rolagem, a rampa, a
 * cascata e as cores do campo, que valem para todas.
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
 * Campo de cor da cena: fração do acento misturada ao fundo, e a das linhas da
 * trama milimetrada (menor e maior) por cima dele. Todo texto sobre o campo
 * precisa passar AA contra as três cores; `scene-strings.test.ts` confere com
 * os acentos reais de cada cena.
 */
export const FIELD_MIX = 0.12;
export const GRID_MIX = { minor: 0.15, major: 0.17 } as const;

/**
 * Intervalo de entrada do item `i` de `count` numa cascata dentro de `window`:
 * cada item dura `share` da janela, e os começos se espaçam por igual, de modo
 * que o primeiro começa no início da janela e o último termina no fim.
 */
export function cascade(window: Range, i: number, count: number, share = 0.4): Phase {
  const [start, end] = window;
  const span = end - start;
  const duration = span * share;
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
