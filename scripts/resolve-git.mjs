// Resolve o executável do git para um caminho absoluto, uma vez, antes de
// qualquer chamada. Os scripts de desenvolvimento chamam o git por esse
// caminho, nunca pelo nome solto: no Windows a busca pelo nome olha primeiro o
// diretório atual (o clone lido), e entradas relativas no PATH deixariam outro
// binário responder no lugar do git.
//
// Ordem:
//   1. GIT_EXECUTABLE, se definida: precisa ser caminho absoluto de um arquivo
//      existente (senão falha, sem cair no PATH).
//   2. Fallback: a primeira entrada ABSOLUTA do PATH que contém o git
//      (git.exe no Windows). Entradas vazias ou relativas são ignoradas.
import { existsSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';

/** @param {string} p */
const isFile = (p) => existsSync(p) && statSync(p).isFile();
/** @param {string} p */
const realFile = (p) => realpathSync(p);

/**
 * @param {{
 *   env?: Record<string, string | undefined>,
 *   platform?: string,
 *   fileExists?: (p: string) => boolean,
 *   realpath?: (p: string) => string,
 * }} [options]
 * @returns {string}
 */
export function resolveGit({
  env = process.env,
  platform = process.platform,
  fileExists = isFile,
  realpath = realFile,
} = {}) {
  const p = platform === 'win32' ? path.win32 : path.posix;

  const explicit = env.GIT_EXECUTABLE;
  if (explicit) {
    if (!p.isAbsolute(explicit) || !fileExists(explicit)) {
      throw new Error(`GIT_EXECUTABLE precisa ser o caminho absoluto do git: ${explicit}`);
    }
    return realpath(explicit);
  }

  const name = platform === 'win32' ? 'git.exe' : 'git';
  const dirs = (env.PATH ?? env.Path ?? '').split(p.delimiter);
  for (const dir of dirs) {
    if (!dir || !p.isAbsolute(dir)) continue;
    const candidate = p.join(dir, name);
    if (fileExists(candidate)) return realpath(candidate);
  }
  throw new Error('git não encontrado em nenhuma entrada absoluta do PATH; defina GIT_EXECUTABLE');
}
