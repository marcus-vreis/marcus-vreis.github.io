import { describe, expect, it } from 'vitest';
import { isPanelState, panelState, returnLinkSelectors } from '../../src/lib/panel/address';

describe('estado do painel no histórico', () => {
  it('reconhece o estado gravado para o mesmo projeto', () => {
    expect(isPanelState(panelState('custody-watch'), 'custody-watch')).toBe(true);
  });

  it('não confunde com outro projeto, com o detalhe da cena nem com estado vazio', () => {
    expect(isPanelState(panelState('airwatch'), 'custody-watch')).toBe(false);
    expect(isPanelState({ sceneDetail: 'visionforge' }, 'visionforge')).toBe(false);
    expect(isPanelState(null, 'visionforge')).toBe(false);
    expect(isPanelState(undefined, 'visionforge')).toBe(false);
    expect(isPanelState('visionforge', 'visionforge')).toBe(false);
  });
});

describe('para onde o foco volta', () => {
  it('prefere a linha do índice e cai para qualquer link do projeto na página', () => {
    expect(returnLinkSelectors('uda-ovd', '/projeto/uda-ovd')).toEqual([
      '#projetos a[data-slug="uda-ovd"]',
      'main a[href="/projeto/uda-ovd"]',
    ]);
  });

  it('escapa aspas e barras invertidas nos valores', () => {
    const [row, link] = returnLinkSelectors('a"b', '/p\\"q');
    expect(row).toBe('#projetos a[data-slug="a\\"b"]');
    expect(link).toBe('main a[href="/p\\\\\\"q"]');
  });
});
