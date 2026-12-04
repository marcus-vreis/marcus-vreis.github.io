/**
 * Geometria da abertura de um projeto (spec §7.1): o detalhe cresce a partir
 * de um ponto da cena, ou o painel a partir da linha do índice, e encolhe de
 * volta para ele. Puro, para teste; a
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

export interface Rect extends Box {
  width: number;
  height: number;
}

/**
 * O "First" do FLIP: com `transform-origin: 0 0`, o `transform` que põe a
 * caixa `to` (o painel aberto) exatamente sobre `from` (a linha do índice).
 * Animar dele até `none` faz o painel crescer a partir da linha; o inverso o
 * encolhe de volta para ela. Sem área de partida ou de chegada, `undefined`:
 * não há de onde crescer (linha escondida pelo filtro, por exemplo).
 */
export function flipFrom(from: Rect, to: Rect): string | undefined {
  if (from.width <= 0 || from.height <= 0 || to.width <= 0 || to.height <= 0) return undefined;
  const dx = round(from.left - to.left);
  const dy = round(from.top - to.top);
  const sx = round4(from.width / to.width);
  const sy = round4(from.height / to.height);
  return `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
}

const round = (v: number) => Math.round(v * 100) / 100;
const round4 = (v: number) => Math.round(v * 10000) / 10000;
