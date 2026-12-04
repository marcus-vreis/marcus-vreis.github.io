/**
 * Geometria da abertura de um projeto (spec §7.1): o detalhe cresce a partir
 * de um ponto da cena e encolhe de volta para ele. Puro, para teste; a
 * animação em si é Web Animations API no componente.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  left: number;
  top: number;
}

/**
 * `transform-origin` que mantém `point` (coordenadas da janela) parado
 * enquanto a caixa escala: quem amplia e quem encolhe gira em torno dele.
 */
export function originAt(point: Point, box: Box): string {
  return `${round(point.x - box.left)}px ${round(point.y - box.top)}px`;
}

/** Onde `point` vai parar depois de escalar `box` por `scale` em torno de `origin`. */
export function scaleAbout(point: Point, origin: Point, scale: number): Point {
  return {
    x: origin.x + (point.x - origin.x) * scale,
    y: origin.y + (point.y - origin.y) * scale,
  };
}

const round = (v: number) => Math.round(v * 100) / 100;
