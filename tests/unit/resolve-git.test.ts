import { describe, expect, it } from 'vitest';
import { resolveGit } from '../../scripts/resolve-git.mjs';

const identity = (p: string) => p;

function fakeFs(files: string[]) {
  const set = new Set(files);
  return (p: string) => set.has(p);
}

describe('resolveGit', () => {
  it('usa GIT_EXECUTABLE quando é caminho absoluto existente', () => {
    const git = resolveGit({
      env: { GIT_EXECUTABLE: '/opt/git/bin/git', PATH: '/usr/bin' },
      platform: 'linux',
      fileExists: fakeFs(['/opt/git/bin/git', '/usr/bin/git']),
      realpath: identity,
    });
    expect(git).toBe('/opt/git/bin/git');
  });

  it('recusa GIT_EXECUTABLE relativo, sem cair no PATH', () => {
    expect(() =>
      resolveGit({
        env: { GIT_EXECUTABLE: 'git', PATH: '/usr/bin' },
        platform: 'linux',
        fileExists: fakeFs(['git', '/usr/bin/git']),
        realpath: identity,
      }),
    ).toThrow(/GIT_EXECUTABLE/);
  });

  it('recusa GIT_EXECUTABLE inexistente', () => {
    expect(() =>
      resolveGit({
        env: { GIT_EXECUTABLE: '/nao/existe/git', PATH: '/usr/bin' },
        platform: 'linux',
        fileExists: fakeFs(['/usr/bin/git']),
        realpath: identity,
      }),
    ).toThrow(/GIT_EXECUTABLE/);
  });

  it('no fallback ignora entradas vazias e relativas do PATH', () => {
    const git = resolveGit({
      env: { PATH: ':.:bin:/usr/local/bin:/usr/bin' },
      platform: 'linux',
      fileExists: fakeFs(['git', 'bin/git', '/usr/bin/git']),
      realpath: identity,
    });
    expect(git).toBe('/usr/bin/git');
  });

  it('no Windows procura git.exe em entradas absolutas do PATH', () => {
    const git = resolveGit({
      env: { PATH: '.;C:\\Tools;C:\\Program Files\\Git\\cmd' },
      platform: 'win32',
      fileExists: fakeFs(['git.exe', 'C:\\Program Files\\Git\\cmd\\git.exe']),
      realpath: identity,
    });
    expect(git).toBe('C:\\Program Files\\Git\\cmd\\git.exe');
  });

  it('devolve o caminho real (resolve links simbólicos)', () => {
    const git = resolveGit({
      env: { PATH: '/usr/bin' },
      platform: 'linux',
      fileExists: fakeFs(['/usr/bin/git']),
      realpath: (p: string) => (p === '/usr/bin/git' ? '/usr/lib/git-core/git' : p),
    });
    expect(git).toBe('/usr/lib/git-core/git');
  });

  it('falha com mensagem clara quando não há git em entrada absoluta', () => {
    expect(() =>
      resolveGit({
        env: { PATH: '.:bin' },
        platform: 'linux',
        fileExists: fakeFs(['git', 'bin/git']),
        realpath: identity,
      }),
    ).toThrow(/defina GIT_EXECUTABLE/);
  });
});
