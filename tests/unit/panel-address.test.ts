import { describe, expect, it } from 'vitest';
import {
  arrivedState,
  isPanelState,
  leaveBy,
  panelSlugOf,
  panelState,
  returnLinkSelectors,
} from '../../src/lib/panel/address';

describe('estado do painel no histórico', () => {
  it('reconhece o estado gravado para o mesmo projeto', () => {
    expect(isPanelState(panelState('custody-watch'), 'custody-watch')).toBe(true);
    expect(isPanelState(panelState('custody-watch', true), 'custody-watch')).toBe(true);
  });

  it('diz qual projeto está aberto, ou nenhum', () => {
    expect(panelSlugOf(panelState('airwatch'))).toBe('airwatch');
    expect(panelSlugOf(panelState('airwatch', true))).toBe('airwatch');
    expect(panelSlugOf(null)).toBeUndefined();
    expect(panelSlugOf({ sceneDetail: 'visionforge' })).toBeUndefined();
    expect(panelSlugOf({ projectPanel: 42 })).toBeUndefined();
  });

  it('o estado sobrevive à clonagem do histórico', () => {
    const cloned = structuredClone(panelState('imagelab', true));
    expect(panelSlugOf(cloned)).toBe('imagelab');
    expect(leaveBy(cloned)).toBe('back');
  });

  it('não confunde com outro projeto, com o detalhe da cena nem com estado vazio', () => {
    expect(isPanelState(panelState('airwatch'), 'custody-watch')).toBe(false);
    expect(isPanelState({ sceneDetail: 'visionforge' }, 'visionforge')).toBe(false);
    expect(isPanelState(null, 'visionforge')).toBe(false);
    expect(isPanelState(undefined, 'visionforge')).toBe(false);
    expect(isPanelState('visionforge', 'visionforge')).toBe(false);
  });
});

describe('como sair do endereço do projeto ao fechar', () => {
  it('aberto por clique na home: volta uma entrada, e o avançar reabre', () => {
    expect(leaveBy(panelState('custody-watch', true))).toBe('back');
  });

  it('aberto pelo endereço direto: não há home antes, então empilha a home', () => {
    expect(leaveBy(panelState('custody-watch'))).toBe('push');
  });

  it('fora de um estado de painel nunca volta (não sai do site por engano)', () => {
    expect(leaveBy(null)).toBe('push');
    expect(leaveBy({ pushed: true })).toBe('push');
    expect(leaveBy({ sceneDetail: 'visionforge' })).toBe('push');
  });
});

describe('página que chega com o painel aberto', () => {
  it('recarregada depois de um clique, guarda que a entrada anterior é a home', () => {
    expect(arrivedState(panelState('airwatch', true), 'airwatch')).toEqual(panelState('airwatch', true));
  });

  it('pelo endereço direto, ou com o estado de outro painel, não há home antes', () => {
    expect(arrivedState(null, 'airwatch')).toEqual(panelState('airwatch'));
    expect(arrivedState(panelState('airwatch'), 'airwatch')).toEqual(panelState('airwatch'));
    expect(arrivedState(panelState('imagelab', true), 'airwatch')).toEqual(panelState('airwatch'));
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
