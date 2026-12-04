/**
 * Endereço do painel de projeto (spec §7.2): `/projeto/<slug>` é a mesma home
 * com o painel daquele projeto aberto. O estado do histórico diz se o painel
 * está aberto; `popstate` abre e fecha a partir dele. Puro, para teste.
 */

const KEY = 'projectPanel';

export type PanelState = { [KEY]: string };

/** Estado gravado no histórico enquanto o painel de `slug` está aberto. */
export function panelState(slug: string): PanelState {
  return { [KEY]: slug };
}

/** Se `state` (o `history.state` atual) é o do painel de `slug` aberto. */
export function isPanelState(state: unknown, slug: string): boolean {
  return typeof state === 'object' && state !== null && (state as Record<string, unknown>)[KEY] === slug;
}

/**
 * Seletores, em ordem de preferência, do link da home para onde o foco volta
 * quando o painel fecha: a linha do índice; sem ela (pesquisa), o primeiro
 * link da página principal que leva ao projeto.
 */
export function returnLinkSelectors(slug: string, projectPath: string): string[] {
  const quote = (v: string) => `"${v.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
  return [`#projetos a[data-slug=${quote(slug)}]`, `main a[href=${quote(projectPath)}]`];
}
