import { describe, expect, it } from 'vitest';
import {
  snapshotDate,
  toRepoSnapshot,
  windowStart,
  type RepoQueryResult,
} from '../../src/lib/github/collect';

function result(overrides: Partial<RepoQueryResult> = {}): RepoQueryResult {
  return {
    stargazerCount: 0,
    defaultBranchRef: { target: { history: { totalCount: 0 } } },
    refs: {
      nodes: [{ name: 'main', target: { committedDate: '2026-06-12T09:00:00Z' } }],
      pageInfo: { hasNextPage: false },
    },
    tags: { nodes: [] },
    ...overrides,
  };
}

describe('snapshotDate', () => {
  it('zera a hora em UTC — duas coletas no mesmo dia dão o mesmo valor', () => {
    expect(snapshotDate(new Date('2026-09-22T15:30:00Z'))).toBe('2026-09-22T00:00:00Z');
  });
});

describe('windowStart', () => {
  it('volta 90 dias a partir do instantâneo', () => {
    expect(windowStart('2026-09-22T00:00:00Z')).toBe('2026-06-24T00:00:00.000Z');
  });
});

describe('toRepoSnapshot', () => {
  it('usa o commit mais recente entre todas as branches', () => {
    const snap = toRepoSnapshot(
      'marcus-vreis/VisionForge',
      result({
        refs: {
          nodes: [
            { name: 'main', target: { committedDate: '2026-06-12T09:00:00Z' } },
            { name: 'sensor-deterministico', target: { committedDate: '2026-09-02T18:30:00Z' } },
          ],
          pageInfo: { hasNextPage: false },
        },
      }),
    );
    expect(snap.lastCommitAt).toBe('2026-09-02T18:30:00Z');
  });

  it('ignora referência que não aponta para commit', () => {
    const snap = toRepoSnapshot(
      'o/r',
      result({
        refs: {
          nodes: [
            { name: 'estranha', target: {} },
            { name: 'main', target: { committedDate: '2026-06-12T09:00:00Z' } },
          ],
          pageInfo: { hasNextPage: false },
        },
      }),
    );
    expect(snap.lastCommitAt).toBe('2026-06-12T09:00:00Z');
  });

  it('falha alto quando nenhuma branch tem commit', () => {
    expect(() =>
      toRepoSnapshot('o/vazio', result({ refs: { nodes: [], pageInfo: { hasNextPage: false } } })),
    ).toThrow('o/vazio');
  });

  it('falha alto quando há mais de 100 branches', () => {
    expect(() =>
      toRepoSnapshot('o/r', result({ refs: { nodes: [], pageInfo: { hasNextPage: true } } })),
    ).toThrow('mais de 100 branches');
  });

  it('conta commits da branch padrão', () => {
    const snap = toRepoSnapshot(
      'o/r',
      result({ defaultBranchRef: { target: { history: { totalCount: 147 } } } }),
    );
    expect(snap.commits90d).toBe(147);
  });

  it('sem branch padrão, zero commits', () => {
    expect(toRepoSnapshot('o/r', result({ defaultBranchRef: null })).commits90d).toBe(0);
  });

  it('sem tag, selo nulo; com tag, a primeira', () => {
    expect(toRepoSnapshot('o/r', result()).latestTag).toBeNull();
    expect(toRepoSnapshot('o/r', result({ tags: { nodes: [{ name: 'v0.10.0' }] } })).latestTag).toBe(
      'v0.10.0',
    );
  });

  it('a data da tag é a do commit, com tag leve ou anotada', () => {
    const at = (target?: RepoQueryResult['tags']['nodes'][number]['target']) =>
      toRepoSnapshot('o/r', result({ tags: { nodes: [{ name: 'v1', target }] } })).latestTagAt;
    expect(at({ committedDate: '2026-10-20T17:25:24Z' })).toBe('2026-10-20T17:25:24Z');
    expect(at({ target: { committedDate: '2026-12-22T17:55:29Z' } })).toBe('2026-12-22T17:55:29Z');
    // Tag que não aponta para commit: sem data, sem quebrar a coleta.
    expect(at({ target: {} })).toBeNull();
    expect(toRepoSnapshot('o/r', result()).latestTagAt).toBeNull();
  });
});
