/**
 * Texto da barra do esquemático. Uma versão escrita à mão envelhece a cada
 * release; por isso o texto pede `{version}` e a versão vem da tag do
 * instantâneo do GitHub (`latestTag`), lida no build, sem rede.
 */
export function schematicMetric(metric: string, version: string | null | undefined): string {
  if (!metric.includes('{version}')) return metric;
  if (!version) {
    throw new Error(
      `O esquemático pede {version} ("${metric}"), mas o repositório não tem tag no instantâneo do GitHub.`,
    );
  }
  return metric.replaceAll('{version}', version);
}
