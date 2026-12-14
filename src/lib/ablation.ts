/**
 * Ablação por princípio do custody-watch, desenhada na cena da seção de
 * projetos. Os números vêm de `src/data/custody-watch-ablation.json`, extraído
 * por `scripts/extract-custody-watch-ablation.mjs` sem arredondar; aqui só se
 * escolhe o recorte e se formata com 3 casas, como a tabela do README.
 */

export type Noise = 'sem_ruido' | 'leve' | 'moderado' | 'forte';

export interface AblationCell {
  /** Balde de cenários: o do princípio desligado (`P1`…) ou `total`. */
  bucket: string;
  noise: string;
  /** Taxa de acerto do sistema completo. */
  system: number;
  /** Taxa de acerto da variante com o princípio desligado. */
  variant: number;
  /** Queda média pareada (sistema menos variante). */
  drop: number;
  /** IC 95 % da queda; `null` quando há uma execução só (sem ruído). */
  ciLow: number | null;
  ciHigh: number | null;
  nSeeds: number;
}

export interface AblationVariant {
  variant: string;
  principle: string;
  cells: AblationCell[];
}

export interface AblationData {
  benchmark: { scenarios: number; buckets: Record<string, number>; seeds: number; fps: number };
  noise: string[];
  variants: AblationVariant[];
}

export interface AblationRow extends AblationCell {
  variantName: string;
  principle: string;
}

export interface AblationGroup {
  variant: string;
  principle: string;
  /** Cenários do balde do princípio. */
  scenarios: number;
  rows: AblationRow[];
}

/**
 * O recorte da cena: para cada variante, as células do balde do próprio
 * princípio, na ordem dos níveis de ruído do arquivo.
 */
export function principleGroups(data: AblationData): AblationGroup[] {
  return data.variants.map(({ variant, principle, cells }) => {
    const rows = data.noise.map((noise) => {
      const cell = cells.find((c) => c.bucket === principle && c.noise === noise);
      if (!cell) throw new Error(`${variant}: sem célula ${principle}/${noise}`);
      return { ...cell, variantName: variant, principle };
    });
    const scenarios = data.benchmark.buckets[principle];
    if (!scenarios) throw new Error(`${principle}: balde sem cenários`);
    return { variant, principle, scenarios, rows };
  });
}

/**
 * Cenários nos baldes dos princípios desligados (P1 a P3). Cada cenário do
 * benchmark tem um só balde, então a soma não conta nenhum duas vezes; os
 * demais (base e P4) só entram no total.
 */
export function bucketedScenarios(data: AblationData): number {
  return principleGroups(data).reduce((sum, g) => sum + g.scenarios, 0);
}

/** Formatadores com 3 casas e arredondamento meio-para-par, como o `:.3f` do Python. */
export function formatters(tag: string) {
  const base = {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
    roundingMode: 'halfEven',
  } as const;
  const rate = new Intl.NumberFormat(tag, base);
  const signed = new Intl.NumberFormat(tag, { ...base, signDisplay: 'always' });
  return { rate: (x: number) => rate.format(x), signed: (x: number) => signed.format(x) };
}

/** IC da queda como `[+0,410; +0,656]`, ou `null` sem intervalo. */
export function formatCi(cell: AblationCell, signed: (x: number) => string, sep: string): string | null {
  if (cell.ciLow === null || cell.ciHigh === null) return null;
  return `[${signed(cell.ciLow)}${sep} ${signed(cell.ciHigh)}]`;
}

/**
 * A linha da tabela do README do custody-watch para uma célula (a mesma conta
 * de `linha_tabela` em `tests/test_readme_ablacao.py`). Só o teste usa: é o
 * que prova que o número exibido é o número publicado.
 */
export function readmeLine(variant: string, cell: AblationCell): string {
  const { rate, signed } = formatters('en-US');
  const ci = formatCi(cell, signed, ',');
  const drop = ci === null ? `${signed(cell.drop)} no CI (1 run)` : `${signed(cell.drop)} ${ci}`;
  return `| \`${variant}\` | ${cell.bucket} | ${cell.noise} | ${rate(cell.system)} | ${rate(cell.variant)} | ${drop} |`;
}
