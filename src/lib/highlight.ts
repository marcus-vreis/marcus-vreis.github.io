/**
 * O Recorte do Corrente destaca de uma a três palavras dentro de um título.
 * O título e a expressão destacada vivem em ui-strings; esta função só acha
 * a expressão dentro do título. Ela quebra o build se a expressão não estiver
 * lá, para que uma edição de texto não apague o destaque em silêncio.
 */
export interface HighlightParts {
  before: string;
  match: string;
  after: string;
}

export function splitHighlight(text: string, highlight: string): HighlightParts {
  const words = highlight.trim().split(/\s+/).filter(Boolean);
  if (words.length < 1 || words.length > 3) {
    throw new Error(`Recorte precisa de uma a três palavras: "${highlight}"`);
  }
  const at = text.indexOf(highlight);
  if (at < 0) {
    throw new Error(`Recorte "${highlight}" não aparece no título "${text}"`);
  }
  return {
    before: text.slice(0, at),
    match: highlight,
    after: text.slice(at + highlight.length),
  };
}
