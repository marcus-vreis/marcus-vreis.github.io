/**
 * Endereço do painel de projeto (spec §7.2): `/projeto/<slug>` é a mesma home
 * com o painel daquele projeto aberto. O estado do histórico diz se o painel
 * está aberto; `popstate` abre e fecha a partir dele. Puro, para teste.
 */

const KEY = 'projectPanel';
const PUSHED = 'pushed';

export type PanelState = { [KEY]: string; [PUSHED]?: true };

/**
 * Estado gravado no histórico enquanto o painel de `slug` está aberto.
 * `pushed`: o painel foi aberto por um clique nesta página, então a entrada
 * anterior do histórico é a home e fechar é voltar uma entrada.
 */
export function panelState(slug: string, pushed = false): PanelState {
  return pushed ? { [KEY]: slug, [PUSHED]: true } : { [KEY]: slug };
}

/** O projeto cujo painel `state` (o `history.state` atual) diz estar aberto. */
export function panelSlugOf(state: unknown): string | undefined {
  if (typeof state !== 'object' || state === null) return undefined;
  const slug = (state as Record<string, unknown>)[KEY];
  return typeof slug === 'string' ? slug : undefined;
}

/** Se `state` (o `history.state` atual) é o do painel de `slug` aberto. */
export function isPanelState(state: unknown, slug: string): boolean {
  return panelSlugOf(state) === slug;
}

/**
 * Como sair do endereço do projeto ao fechar: se o painel foi aberto por
 * clique, a entrada anterior é a home e basta voltar (o avançar reabre); se
 * chegou pelo endereço direto, não há home antes dele, então empilha a home.
 */
export function leaveBy(state: unknown): 'back' | 'push' {
  return panelSlugOf(state) !== undefined && (state as Record<string, unknown>)[PUSHED] === true
    ? 'back'
    : 'push';
}

/**
 * Estado a gravar quando a página já chega com o painel de `slug` aberto. Ao
 * recarregar um painel aberto por clique, `state` ainda traz a marca `pushed`:
 * a home continua sendo a entrada anterior.
 */
export function arrivedState(state: unknown, slug: string): PanelState {
  return panelState(slug, isPanelState(state, slug) && leaveBy(state) === 'back');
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
