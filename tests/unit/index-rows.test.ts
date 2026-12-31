import { describe, expect, it } from 'vitest';
import { buildIndexRows, commits90dText, latestRelease, type ProjectLike } from '../../src/lib/index-rows';
import type { Snapshot } from '../../src/lib/github/snapshot';

// generatedAt 2026-09-22: forge a 24 dias, knn a 672, stale a 264.
const snapshot: Snapshot = {
  generatedAt: '2026-09-22T00:00:00Z',
  repos: {
    'o/forge': { repo: 'o/forge', lastCommitAt: '2026-08-29T00:00:00Z', commits90d: 147, latestTag: 'v0.10.0', stars: 0 },
    'o/knn': { repo: 'o/knn', lastCommitAt: '2024-11-19T00:00:00Z', commits90d: 0, latestTag: null, stars: 0 },
    'o/stale': { repo: 'o/stale', lastCommitAt: '2026-01-01T00:00:00Z', commits90d: 0, latestTag: null, stars: 0 },
  },
};

function entry(id: string, order: number, data: Partial<ProjectLike['data']>): ProjectLike {
  return {
    id,
    data: {
      title: id.split('/')[1],
      accent: '#6EE7A8',
      accentLight: '#157C46',
      order,
      kind: 'projeto',
      ...data,
    },
  };
}

const all: ProjectLike[] = ['pt', 'en'].flatMap((l) => [
  entry(`${l}/knn`, 3, { status: 'concluido', github: 'o/knn' }),
  entry(`${l}/forge`, 1, { status: 'ativo', github: 'o/forge' }),
  entry(`${l}/pesquisa`, 2, { kind: 'pesquisa' }),
  entry(`${l}/stale`, 4, { status: 'ativo', github: 'o/stale' }),
]);

describe('latestRelease', () => {
  const row = (slug: string, latestTag: string | null, latestTagAt?: string | null) => ({ slug, latestTag, latestTagAt });

  it('é a tag mais nova, não a do primeiro projeto da lista', () => {
    const rows = [
      row('velho', 'v0.24.0', '2026-12-22T17:55:29Z'),
      row('sem-tag', null, null),
      row('novo', 'v0.3.0', '2026-12-30T10:00:00Z'),
    ];
    expect(latestRelease(rows)?.slug).toBe('novo');
  });

  it('instantâneo ainda sem data de tag: a primeira linha com tag', () => {
    expect(latestRelease([row('sem-tag', null), row('a', 'v1'), row('b', 'v2')])?.slug).toBe('a');
  });

  it('sem nenhuma tag, nenhuma release', () => {
    expect(latestRelease([row('sem-tag', null)])).toBeUndefined();
  });

  it('as linhas do índice levam a data da tag do instantâneo', () => {
    const dated: Snapshot = {
      ...snapshot,
      repos: {
        ...snapshot.repos,
        'o/forge': { ...snapshot.repos['o/forge'], latestTagAt: '2026-08-01T00:00:00Z' },
        'o/stale': { ...snapshot.repos['o/stale'], latestTag: 'v9', latestTagAt: '2026-08-02T00:00:00Z' },
      },
    };
    expect(latestRelease(buildIndexRows(all, dated, 'pt').rows)?.slug).toBe('stale');
  });
});

describe('commits90dText', () => {
  it('um commit fica no singular; os demais valores, no plural', () => {
    expect(commits90dText(1, 'pt')).toBe('1 commit / 90d');
    expect(commits90dText(1, 'en')).toBe('1 commit / 90d');
    expect(commits90dText(0, 'pt')).toBe('0 commits / 90d');
    expect(commits90dText(340, 'en')).toBe('340 commits / 90d');
  });
});

describe('buildIndexRows', () => {
  it('só projetos, na ordem do conteúdo', () => {
    expect(buildIndexRows(all, snapshot, 'pt').rows.map((r) => r.slug)).toEqual(['forge', 'knn', 'stale']);
  });

  it('o link segue o idioma', () => {
    expect(buildIndexRows(all, snapshot, 'pt').rows[0].href).toBe('/projeto/forge');
    expect(buildIndexRows(all, snapshot, 'en').rows[0].href).toBe('/en/project/forge');
  });

  it('humor e rótulo em português', () => {
    const [forge] = buildIndexRows(all, snapshot, 'pt').rows;
    expect(forge.mood).toBe('a-todo-vapor');
    expect(forge.moodLabel).toBe('a todo vapor');
  });

  it('rótulo em inglês', () => {
    expect(buildIndexRows(all, snapshot, 'en').rows[0].moodLabel).toBe('full steam');
  });

  it('o detalhe junta tempo e versão', () => {
    expect(buildIndexRows(all, snapshot, 'pt').rows[0].detail).toBe('último commit há 24 dias · v0.10.0');
  });

  it('o tempo do detalhe é em dias de calendário: commit da véspera é "ontem", não "hoje"', () => {
    const eve: Snapshot = {
      ...snapshot,
      repos: { ...snapshot.repos, 'o/forge': { ...snapshot.repos['o/forge'], lastCommitAt: '2026-09-21T01:14:48Z' } },
    };
    expect(buildIndexRows(all, eve, 'pt').rows[0].detail).toBe('último commit ontem · v0.10.0');
  });

  it('sem versão, o detalhe é só o tempo', () => {
    const knn = buildIndexRows(all, snapshot, 'pt').rows[1];
    expect(knn.mood).toBe('formado');
    expect(knn.detail).toBe('último commit há 22 meses');
  });

  it('avisa quando um projeto "ativo" está parado', () => {
    const { rows, warnings } = buildIndexRows(all, snapshot, 'pt');
    expect(rows[2].mood).toBe('dormindo');
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('o/stale');
    expect(warnings[0]).toContain('264 dias');
  });

  it('o grupo do filtro segue o status efetivo: pausado não entra em "em operação"', () => {
    const paused: Snapshot = {
      generatedAt: '2026-12-13T00:00:00Z',
      repos: {
        // O caso do ritmo: pausado, último commit há 53 dias, 3 commits em 90 dias.
        'o/ritmo': { repo: 'o/ritmo', lastCommitAt: '2026-10-20T17:25:24Z', commits90d: 3, latestTag: 'v0.2.0', stars: 0 },
        'o/forge': { repo: 'o/forge', lastCommitAt: '2026-12-12T00:00:00Z', commits90d: 840, latestTag: 'v0.23.0', stars: 1 },
        'o/knn': { repo: 'o/knn', lastCommitAt: '2024-11-19T00:00:00Z', commits90d: 0, latestTag: null, stars: 0 },
        'o/stale': { repo: 'o/stale', lastCommitAt: '2026-01-01T00:00:00Z', commits90d: 0, latestTag: null, stars: 0 },
      },
    };
    const entries = [
      entry('pt/forge', 1, { status: 'ativo', github: 'o/forge' }),
      entry('pt/ritmo', 2, { status: 'pausado', github: 'o/ritmo' }),
      entry('pt/knn', 3, { status: 'concluido', github: 'o/knn' }),
      entry('pt/stale', 4, { status: 'ativo', github: 'o/stale' }),
    ];
    const { rows } = buildIndexRows(entries, paused, 'pt');
    expect(rows.map((r) => [r.slug, r.mood, r.group])).toEqual([
      ['forge', 'a-todo-vapor', 'active'],
      ['ritmo', 'bocejando', 'paused'],
      ['knn', 'formado', 'graduated'],
      // "ativo" no MDX, mas parado há mais de 180 dias: o dado manda.
      ['stale', 'dormindo', 'paused'],
    ]);
  });

  it('falha alto quando o repositório não está no instantâneo', () => {
    const broken = [...all, entry('pt/novo', 5, { status: 'ativo', github: 'o/novo' })];
    expect(() => buildIndexRows(broken, snapshot, 'pt')).toThrow('refresh:github');
  });
});
