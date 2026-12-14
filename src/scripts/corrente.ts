// Corrente — o acaso (components/bundle.js, versão 1), portado para módulo TS
// sem mudar o comportamento. Aprimoramento progressivo: sem este script tudo
// funciona com as formas padrão de corrente.css. Ele sorteia o papel de cada
// Button e Link a cada clique e a rede de sinapses de cada Card (a cada
// hover) e de cada seção cr-sinapse. Só escreve variáveis CSS nos elementos.

type Point = [number, number];

function r(a: number, b: number): number {
  return a + Math.random() * (b - a);
}
function f(n: number): number {
  return Math.round(n * 10) / 10;
}
function poly(pts: Point[]): string {
  return 'polygon(' + pts.map((p) => f(p[0]) + '% ' + f(p[1]) + '%').join(', ') + ')';
}

/* Papel: dez pontos em volta da peça. As quatro etapas (--cr-paper-0..3) partem
   da folha inteira e cortam um lado por vez: topo, direita, base, esquerda. */
function paper(el: HTMLElement): void {
  const nx = r(24, 46), mx = r(58, 78), bx = r(52, 76), ry = r(16, 34), ly = r(44, 70);
  const fin: Point[] = [
    [r(0, 7), r(6, 20)], [nx, r(0, 5)], [nx + r(0.5, 2.5), r(9, 17)], [mx, r(7, 17)],
    [r(93, 100), r(0, 9)], [r(97, 100), ry], [r(92, 100), r(80, 95)],
    [bx, r(95, 100)], [r(0, 5), r(90, 100)], [r(2, 9), ly],
  ];
  const box: Point[] = [[0, 0], [nx, 0], [nx, 0], [mx, 0], [100, 0], [100, ry], [100, 100], [bx, 100], [0, 100], [0, ly]];
  const upTo = (k: number): Point[] => fin.map((p, i) => (i < k ? p : box[i]));
  const s = el.style;
  s.setProperty('--cr-paper-0', poly(box));
  s.setProperty('--cr-paper-1', poly(upTo(4)));
  s.setProperty('--cr-paper-2', poly(upTo(7)));
  s.setProperty('--cr-paper-3', poly(upTo(9)));
  s.setProperty('--cr-paper', poly(fin));
  s.setProperty('--cr-tilt', f(r(-3.5, 3.5)) + 'deg');
}

// Máscara: só o alfa conta, então o traço usa `black` (nenhum hex fora de tokens.ts).
function mask(w: number, h: number, lines: string, dots: string, lw: number, dw: number): string {
  const svg =
    "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 " + w + ' ' + h + "' preserveAspectRatio='none'>" +
    "<g fill='none' stroke='black' stroke-linecap='round'>" +
    "<path vector-effect='non-scaling-stroke' stroke-width='" + lw + "' d='" + lines + "'/>" +
    "<path vector-effect='non-scaling-stroke' stroke-width='" + dw + "' d='" + dots + "'/></g></svg>";
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
}
function draw(nodes: Point[], edges: [Point, Point][]): [string, string] {
  let lines = '', dots = '';
  for (const e of edges) lines += 'M' + f(e[0][0]) + ' ' + f(e[0][1]) + 'L' + f(e[1][0]) + ' ' + f(e[1][1]);
  for (const n of nodes) dots += 'M' + f(n[0]) + ' ' + f(n[1]) + 'h.01';
  return [lines, dots];
}

/* Sinapses do Card: nós na faixa que sobra por baixo e à direita do cartão
   (as margens abaixo espelham o inset de .cr-card::after), ligados em cadeia,
   com ramos que somem por baixo da face. */
const PAD = { t: 14, r: 18, b: 28, l: 14 };
function cardNet(el: HTMLElement): void {
  const w = el.offsetWidth + PAD.l + PAD.r, h = el.offsetHeight + PAD.t + PAD.b;
  if (w < 80 || h < 80) return;
  const edges: [Point, Point][] = [];
  const nb = Math.max(4, Math.round(w / r(55, 85)));
  const bottom: Point[] = [];
  for (let i = 0; i < nb; i++) bottom.push([(i + r(0.15, 0.85)) * w / nb, h - r(4, PAD.b - 5)]);
  const nr = Math.max(2, Math.round(h / r(70, 110)));
  const right: Point[] = [];
  for (let i = 0; i < nr; i++) right.push([w - r(3, PAD.r - 4), h - PAD.b - (i + r(0.2, 0.8)) * (h - PAD.b) / nr * 0.8]);
  const chain = bottom.concat(right);
  for (let i = 0; i < chain.length - 1; i++) edges.push([chain[i], chain[i + 1]]);
  chain.forEach((n, k) => {
    if (Math.random() < 0.55) {
      const inner: Point = k < nb ? [n[0] + r(-40, 40), n[1] - r(30, 70)] : [n[0] - r(30, 70), n[1] + r(-30, 30)];
      edges.push([n, inner]);
    }
    if (k < nb - 2 && Math.random() < 0.3) edges.push([n, chain[k + 2]]);
  });
  if (Math.random() < 0.6) {
    const left: Point = [r(3, PAD.l - 4), h - PAD.b - r(10, 60)];
    edges.push([left, bottom[0]]);
    chain.push(left);
  }
  const d = draw(chain, edges);
  el.style.setProperty('--cr-sinapse', mask(Math.round(w), Math.round(h), d[0], d[1], 1.5, 6));
}

/* Sinapse de seção: rede esparsa na metade direita, cada nó ligado aos dois vizinhos mais próximos. */
function fieldNet(el: HTMLElement): void {
  const w = el.offsetWidth, h = el.offsetHeight;
  if (w < 120 || h < 80) return;
  const n = Math.max(7, Math.min(22, Math.round(w * h / 26000)));
  const nodes: Point[] = [];
  const edges: [Point, Point][] = [];
  let tries = 0;
  while (nodes.length < n && tries < 400) {
    tries++;
    const p: Point = [r(0.46, 0.99) * w, r(0.06, 0.94) * h];
    if (nodes.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 46)) nodes.push(p);
  }
  nodes.forEach((a, ai) => {
    nodes
      .map((b, bi): [number, number] => [Math.hypot(a[0] - b[0], a[1] - b[1]), bi])
      .filter((x) => x[1] !== ai)
      .sort((x, y) => x[0] - y[0])
      .slice(0, 2)
      .forEach((x) => {
        if (x[1] > ai || Math.random() < 0.5) edges.push([a, nodes[x[1]]]);
      });
  });
  const d = draw(nodes, edges);
  el.style.setProperty('--cr-sinapse', mask(Math.round(w), Math.round(h), d[0], d[1], 1.25, 5));
}

function each(root: ParentNode | undefined, sel: string, fn: (el: HTMLElement) => void): void {
  (root ?? document).querySelectorAll<HTMLElement>(sel).forEach(fn);
}
function init(root?: ParentNode): void {
  each(root, '.cr-btn, .cr-link', paper);
  each(root, '.cr-card', cardNet);
  each(root, '.cr-sinapse', fieldNet);
}

const timers = new WeakMap<HTMLElement, number>();
function snip(el: HTMLElement): void {
  if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') return;
  paper(el);
  el.classList.remove('cr-is-snip');
  el.getBoundingClientRect(); // força o reflow para a animação recomeçar
  el.classList.add('cr-is-snip');
  clearTimeout(timers.get(el));
  timers.set(el, window.setTimeout(() => el.classList.remove('cr-is-snip'), 460));
}

function closest(target: EventTarget | null, sel: string): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>(sel) : null;
}

document.addEventListener('pointerdown', (e) => {
  const el = closest(e.target, '.cr-btn, .cr-link');
  if (el) snip(el);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = closest(e.target, '.cr-btn, .cr-link');
  if (el) snip(el);
});
document.addEventListener('pointerover', (e) => {
  const el = closest(e.target, '.cr-card');
  if (el && !(e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) cardNet(el);
});
let resizeTimer: number | undefined;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    each(document, '.cr-card', cardNet);
    each(document, '.cr-sinapse', fieldNet);
  }, 200);
});
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
else init();

declare global {
  interface Window {
    Corrente: {
      init: typeof init;
      paper: typeof paper;
      snip: typeof snip;
      cardNet: typeof cardNet;
      fieldNet: typeof fieldNet;
    };
  }
}
window.Corrente = { init, paper, snip, cardNet, fieldNet };

// Módulo ES: o global acima só vale com um export.
export {};
