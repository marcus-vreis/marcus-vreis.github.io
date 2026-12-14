import { describe, expect, it } from 'vitest';
import { splitHighlight } from '../../src/lib/highlight';
import { UI } from '../../src/lib/ui-strings';

describe('splitHighlight', () => {
  it('separa o texto em antes, destaque e depois', () => {
    expect(splitHighlight('Visão que adapta ao domínio', 'adapta')).toEqual({
      before: 'Visão que ',
      match: 'adapta',
      after: ' ao domínio',
    });
  });

  it('quebra se o destaque não estiver no título', () => {
    expect(() => splitHighlight('Projetos públicos', 'Pesquisa')).toThrow('não aparece');
  });

  it('quebra se o destaque tiver mais de três palavras', () => {
    expect(() => splitHighlight('um dois três quatro cinco', 'um dois três quatro')).toThrow(
      'uma a três palavras',
    );
  });
});

describe('Recortes declarados em ui-strings', () => {
  for (const locale of ['pt', 'en'] as const) {
    const t = UI[locale];
    const pairs: [string, string, string][] = [
      ['thesis', t.thesis, t.thesisHighlight],
      ['projectsHeading', t.projectsHeading, t.projectsHeadingHighlight],
      ['aboutHeading', t.aboutHeading, t.aboutHeadingHighlight],
    ];
    for (const [key, text, highlight] of pairs) {
      it(`${locale}: o Recorte de ${key} aparece no título`, () => {
        expect(splitHighlight(text, highlight).match).toBe(highlight);
      });
    }
  }
});
