/**
 * Roteiro da cena do custody-watch (ablação por princípio). O motor comum
 * (rolagem, rampa, cascata) está em `src/lib/scene-timeline.ts`.
 *
 * Um gráfico de halteres: uma linha por princípio e nível de ruído, com a taxa
 * de acerto no eixo x. Primeiro aparece o sistema completo em cada linha;
 * depois, linha a linha, de cima para baixo, o princípio é desligado e o ponto
 * da variante desliza do sistema até a taxa dela, deixando a queda desenhada.
 */
import { cascade, type Phase } from '../scene-timeline';

export const SCENE_LAYERS = ['title', 'axes', 'system', 'drops', 'legend', 'content'] as const;
export type SceneLayer = (typeof SCENE_LAYERS)[number];

/**
 * Título e eixos entram enquanto a cena sobe; o sistema completo aparece
 * encostando na tela presa; as quedas só começam com a cena presa (`PIN_AT`,
 * cerca de 0,29) e se emendam sem intervalo morto com a legenda e o texto.
 */
export const PHASES: Record<SceneLayer, Phase> = {
  title: { enter: [0, 0.1] },
  axes: { enter: [0.06, 0.2] },
  system: { enter: [0.18, 0.29] },
  // Uma linha por vez: ver `dropPhase`.
  drops: { enter: [0.29, 0.8] },
  legend: { enter: [0.8, 0.88] },
  content: { enter: [0.86, 0.94] },
};

/** Fração da janela das quedas que cada linha leva para deslizar. */
export const DROP_SHARE = 0.25;

/** Intervalo da queda da linha `i` de `count`, de cima para baixo. */
export function dropPhase(i: number, count: number): Phase {
  return cascade(PHASES.drops.enter, i, count, DROP_SHARE);
}

/** Posição (0 a 1) do ponto da variante quando a queda da linha está em `v`. */
export function variantAt(system: number, variant: number, v: number): number {
  return system + (variant - system) * v;
}

/** Marcas do eixo x (taxa de acerto). */
export const X_TICKS = [0, 0.25, 0.5, 0.75, 1] as const;
