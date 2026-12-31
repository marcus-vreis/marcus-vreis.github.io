/**
 * O título da aba segue o endereço: aberto o projeto (pelo painel da home ou
 * pelo detalhe da cena), o dele; fechado, o da home. Os dois vêm do build, nos
 * atributos do <dialog> (`ProjectPanel.astro`). Chamar depois de cada mudança
 * no histórico.
 */
import { panelSlugOf } from './address';

export function syncTitle(): void {
  const state: unknown = history.state;
  const scene = (state as { sceneDetail?: unknown } | null)?.sceneDetail;
  const [attr, slug] =
    typeof scene === 'string' ? ['data-scene-detail', scene] : ['data-project-panel', panelSlugOf(state)];
  const title = slug
    ? document.querySelector<HTMLElement>(`dialog[${attr}="${CSS.escape(slug)}"]`)?.dataset.documentTitle
    : document.querySelector<HTMLElement>('dialog[data-home-title]')?.dataset.homeTitle;
  if (title) document.title = title;
}
