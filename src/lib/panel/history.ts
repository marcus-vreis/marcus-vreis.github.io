/**
 * Os painéis de projeto da home no navegador (spec §7.1–7.3): abrir pela linha
 * do índice sem carregar outro documento, `pushState`/`popstate`, Esc e link de
 * volta, foco, e o FLIP a partir da linha. Carregado só pela `Home`; a parte
 * pura (estado do histórico, geometria) mora em `address.ts` e `flip.ts`.
 */
import {
  arrivedState,
  isPanelState,
  leaveBy,
  panelSlugOf,
  panelState,
  returnLinkSelectors,
} from './address';
import { flipFrom } from './flip';
import { syncTitle } from './title';

const EASE = 'cubic-bezier(0.2, 0.7, 0.1, 1)';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

interface Panel {
  /** Para onde o foco volta e de onde o painel cresce: a linha do índice. */
  target(): HTMLElement | null;
  open(from?: Element | null): void;
  close(): Promise<void>;
}

const panels = new Map<string, Panel>();
// Um `history.back()` pedido e ainda sem `popstate`: não pede outro.
let goingBack = false;

const quoted = (v: string) => `"${CSS.escape(v)}"`;

function setup(dialog: HTMLDialogElement): Panel {
  const slug = dialog.dataset.projectPanel ?? '';
  const home = dialog.dataset.home ?? '/';
  const path = dialog.dataset.path ?? location.pathname;
  const title = dialog.querySelector<HTMLElement>('[tabindex="-1"]');
  let anim: Animation | undefined;
  let closing = false;
  let generation = 0;

  const target = () => {
    for (const selector of returnLinkSelectors(slug, path)) {
      const link = document.querySelector<HTMLElement>(selector);
      if (link) return link;
    }
    return null;
  };

  const returnFocus = () => {
    // Outro painel já abriu por cima (voltar várias entradas de uma vez).
    if (document.querySelector('dialog[data-project-panel][open]')) return;
    target()?.focus();
  };

  // FLIP a partir do retângulo de `from` (a linha), ida ou volta.
  const animate = async (forward: boolean, from: Element | null | undefined) => {
    anim?.cancel();
    anim = undefined;
    if (reduced.matches || !from) return;
    const first = flipFrom(from.getBoundingClientRect(), dialog.getBoundingClientRect());
    if (!first) return;
    const frames: Keyframe[] = [
      { transformOrigin: '0 0', transform: first, opacity: 0 },
      { opacity: 1, offset: 0.3 },
      { transformOrigin: '0 0', transform: 'none', opacity: 1 },
    ];
    if (!forward) frames.reverse();
    const current = dialog.animate(frames, { duration: forward ? 560 : 420, easing: EASE, fill: 'forwards' });
    anim = current;
    await current.finished.catch(() => undefined);
    if (forward && anim === current) {
      current.cancel();
      anim = undefined;
    }
  };

  const open = (from?: Element | null) => {
    generation++;
    if (dialog.open) {
      // Estava encolhendo (voltar e avançar rápidos): fica aberto.
      if (closing) {
        anim?.cancel();
        anim = undefined;
      }
      return;
    }
    dialog.scrollTop = 0;
    dialog.showModal();
    title?.focus({ preventScroll: true });
    void animate(true, from);
  };

  const close = async () => {
    if (!dialog.open || closing) return;
    closing = true;
    const mine = ++generation;
    await animate(false, target());
    closing = false;
    if (mine !== generation) return;
    anim?.cancel();
    anim = undefined;
    dialog.close();
    returnFocus();
  };

  // Sai do endereço do projeto, sem recarregar. Aberto por clique, volta uma
  // entrada e quem fecha é o `popstate`; pelo endereço direto, empilha a home.
  const requestClose = () => {
    const state: unknown = history.state;
    if (isPanelState(state, slug) && leaveBy(state) === 'back') {
      if (!goingBack) {
        goingBack = true;
        history.back();
      }
      return;
    }
    if (isPanelState(state, slug)) {
      history.pushState(null, '', home);
      syncTitle();
    }
    void close();
  };

  dialog.querySelector('[data-panel-close]')?.addEventListener('click', (event) => {
    const e = event as MouseEvent;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    event.preventDefault();
    requestClose();
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    requestClose();
  });
  // O navegador pode fechar o modal sem `cancel` (Esc repetido): sincroniza o
  // histórico. O `close` da troca para modal, no início, chega com o painel já
  // aberto e é ignorado.
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (isPanelState(history.state, slug)) requestClose();
    returnFocus();
  });

  return { target, open, close };
}

/** O painel de `slug`, tirando-o do <template> na primeira vez. */
function panelFor(slug: string): Panel | undefined {
  const known = panels.get(slug);
  if (known) return known;
  const selector = `dialog[data-project-panel=${quoted(slug)}]`;
  if (!document.querySelector(selector)) {
    const template = document.querySelector<HTMLTemplateElement>(
      `template[data-project-panel-template=${quoted(slug)}]`,
    );
    template?.replaceWith(template.content);
  }
  const dialog = document.querySelector<HTMLDialogElement>(selector);
  if (!dialog) return undefined;
  const panel = setup(dialog);
  panels.set(slug, panel);
  return panel;
}

// Chegou aberto pelo endereço, no fluxo (sem JS seria o estado final): vira modal.
const arrived = document.querySelector<HTMLDialogElement>('dialog[data-project-panel][open]');
if (arrived) {
  const slug = arrived.dataset.projectPanel ?? '';
  history.replaceState(arrivedState(history.state, slug), '', location.href);
  arrived.close();
  panelFor(slug)?.open();
}

// As linhas do índice continuam links; com JavaScript o clique abre o painel.
for (const row of document.querySelectorAll<HTMLAnchorElement>('#projetos a[data-slug]')) {
  row.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const slug = row.dataset.slug ?? '';
    const panel = panelFor(slug);
    if (!panel) return;
    event.preventDefault();
    history.pushState(panelState(slug, true), '', row.href);
    syncTitle();
    panel.open(row);
  });
}

addEventListener('popstate', () => {
  goingBack = false;
  const slug = panelSlugOf(history.state);
  for (const [other, panel] of panels) if (other !== slug) void panel.close();
  // O painel sai do <template> antes: é nele que está o título.
  const panel = slug ? panelFor(slug) : undefined;
  syncTitle();
  panel?.open(panel.target());
});
