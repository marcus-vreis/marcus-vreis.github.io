import { describe, expect, it } from 'vitest';
import { fill, sceneIds, sceneLinks } from '../../src/lib/scene-text';

describe('textos das cenas', () => {
  it('preenche os placeholders e deixa os desconhecidos como estão', () => {
    expect(fill('época {epoch} de {epochs}', { epoch: 3, epochs: 20 })).toBe('época 3 de 20');
    expect(fill('{n} seeds, {x}', { n: 10 })).toBe('10 seeds, {x}');
  });

  it('não repete o mesmo endereço nos links, e mantém a ordem e o primeiro rótulo', () => {
    const docs = { label: 'README', href: 'https://x/readme' };
    const repo = { label: 'Repositório', href: 'https://x' };
    expect(sceneLinks(docs, [{ label: 'GitHub', href: 'https://x' }], repo)).toEqual([
      docs,
      { label: 'GitHub', href: 'https://x' },
    ]);
    expect(sceneLinks(docs, [], undefined)).toEqual([docs]);
    expect(sceneLinks(docs, [{ label: 'a', href: 'https://a' }], repo).map((l) => l.href)).toEqual([
      'https://x/readme',
      'https://a',
      'https://x',
    ]);
  });

  it('os ids são únicos por cena', () => {
    expect(sceneIds('visionforge').title).toBe('scene-visionforge-title');
    expect(new Set(Object.values(sceneIds('custody-watch'))).size).toBe(4);
  });
});
