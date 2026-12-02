/**
 * Estatística e geometria das curvas de réplicas multi-seed desenhadas na
 * cena do VisionForge. Tudo puro e calculado no build: o navegador recebe só
 * os caminhos SVG prontos.
 */

/** Quantil 0,975 da t de Student, graus de liberdade 1 a 30. */
const T975 = [
  12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145,
  2.131, 2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048,
  2.045, 2.042,
];

export function tQuantile975(df: number): number {
  const t = T975[df - 1];
  if (!Number.isInteger(df) || t === undefined) {
    throw new RangeError(`t tabelado só para 1 a 30 graus de liberdade (recebido ${df})`);
  }
  return t;
}

export interface ReplicateSummary {
  n: number;
  mean: number[];
  /** Limite inferior do IC 95 % da média (t de Student), por época. */
  low: number[];
  /** Limite superior do IC 95 % da média (t de Student), por época. */
  high: number[];
}

/** Média e IC 95 % da média entre seeds, época a época. */
export function summarizeReplicates(series: number[][]): ReplicateSummary {
  const n = series.length;
  if (n < 2) throw new RangeError('são precisas ao menos duas seeds');
  const epochs = series[0].length;
  if (series.some((s) => s.length !== epochs)) {
    throw new RangeError('todas as seeds precisam do mesmo número de épocas');
  }
  const t = tQuantile975(n - 1);
  const mean: number[] = [];
  const low: number[] = [];
  const high: number[] = [];
  for (let e = 0; e < epochs; e++) {
    const values = series.map((s) => s[e]);
    const m = values.reduce((a, b) => a + b, 0) / n;
    const variance = values.reduce((a, v) => a + (v - m) ** 2, 0) / (n - 1);
    const half = (t * Math.sqrt(variance)) / Math.sqrt(n);
    mean.push(m);
    low.push(m - half);
    high.push(m + half);
  }
  return { n, mean, low, high };
}

/** Lado do quadrado do viewBox dos traços (`0 0 SIZE SIZE`). */
export const VIEW = 1000;

export interface Axis {
  min: number;
  max: number;
}

const fmt = (v: number) => (Math.round(v * 10) / 10).toString();

/** Posição horizontal da época `i` (base 0) entre `count` épocas. */
export function xOf(i: number, count: number): number {
  return (i / (count - 1)) * VIEW;
}

/** Posição vertical do valor `v`; fora do eixo continua a escala (o SVG corta). */
export function yOf(v: number, axis: Axis): number {
  return VIEW - ((v - axis.min) / (axis.max - axis.min)) * VIEW;
}

export function linePath(values: number[], axis: Axis): string {
  return values
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${fmt(xOf(i, values.length))} ${fmt(yOf(v, axis))}`)
    .join('');
}

/** Área entre a curva e a base do gráfico. */
export function areaPath(values: number[], axis: Axis): string {
  const last = fmt(xOf(values.length - 1, values.length));
  return `${linePath(values, axis)}L${last} ${VIEW}L0 ${VIEW}Z`;
}

/** Faixa fechada entre `low` (ida) e `high` (volta). */
export function bandPath(low: number[], high: number[], axis: Axis): string {
  const top = high
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${fmt(xOf(i, high.length))} ${fmt(yOf(v, axis))}`)
    .join('');
  const bottom = low
    .map((v, i) => [fmt(xOf(i, low.length)), fmt(yOf(v, axis))] as const)
    .reverse()
    .map(([x, y]) => `L${x} ${y}`)
    .join('');
  return `${top}${bottom}Z`;
}

/** Fração (0 a 1) da posição de um valor no eixo, para posicionar rótulos. */
export function fractionOf(v: number, axis: Axis): number {
  return (v - axis.min) / (axis.max - axis.min);
}

/**
 * Região "sob" a curva, estendida para fora do gráfico: à esquerda na altura
 * do primeiro ponto, à direita na altura do último, e para baixo sem limite.
 * Pintada com o fundo do site, ela recorta o campo de cor, que fica só acima
 * e à esquerda da curva. `ext` é a extensão em unidades do viewBox.
 */
export function groundPath(values: number[], axis: Axis, ext = 20 * VIEW): string {
  const first = fmt(yOf(values[0], axis));
  const last = fmt(yOf(values[values.length - 1], axis));
  const far = VIEW + ext;
  return `M${-ext} ${first}L${linePath(values, axis).slice(1)}L${far} ${last}L${far} ${far}L${-ext} ${far}Z`;
}

/** Menor valor de todas as séries da época `from` (base 0) em diante. */
export function floorFrom(series: number[][], from: number): number {
  return Math.min(...series.flatMap((s) => s.slice(from)));
}

/** Maior valor entre as séries na época `i` (base 0). */
export function ceilAt(series: number[][], i: number): number {
  return Math.max(...series.map((s) => s[i]));
}
