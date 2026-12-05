// Extrai a ablação por princípio do custody-watch para a cena da seção de
// projetos, e copia do README as linhas da tabela que o dono aprovou, para o
// teste conferir os números exibidos contra o texto publicado.
//
// Só lê; nunca roda no build. Aponte para um clone local do repositório
// público marcus-vreis/custody-watch, pela variável de ambiente (e não por
// argumento). Os arquivos são lidos de uma referência do git (padrão
// `origin/main`) com `git show`, sem tocar na árvore de trabalho do clone:
//
//   CUSTODY_WATCH_DIR=C:/caminho/custody-watch node scripts/extract-custody-watch-ablation.mjs
//   (PowerShell: $env:CUSTODY_WATCH_DIR='C:/caminho/custody-watch'; node scripts/...)
//   CUSTODY_WATCH_REF=<ref> troca a referência.
//
// Origem dos números: validation/cenarios-ablacao-2026-12-03.json, agregados
// `agregados.ablacao` (uma célula por variante, balde, fps e ruído), os mesmos
// que tests/test_readme_ablacao.py recalcula no custody-watch. Os valores são
// copiados sem arredondar. O commit gravado é o último que tocou o arquivo na
// referência. O git é chamado pelo caminho absoluto resolvido em
// scripts/resolve-git.mjs.
import { execFileSync } from 'node:child_process';
import { existsSync, realpathSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resolveGit } from './resolve-git.mjs';

const arg = process.env.CUSTODY_WATCH_DIR;
if (!arg) {
  console.error('defina CUSTODY_WATCH_DIR com o caminho do clone do custody-watch');
  process.exit(1);
}
const ROOT = realpathSync(resolve(arg));
if (!existsSync(resolve(ROOT, '.git'))) {
  console.error(`${ROOT} não é um clone git do custody-watch`);
  process.exit(1);
}
const REF = process.env.CUSTODY_WATCH_REF ?? 'origin/main';
if (!/^[\w./-]+$/.test(REF)) throw new Error(`referência inválida: ${REF}`);

const GIT = resolveGit();
const git = (...args) => execFileSync(GIT, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const FILE = 'validation/cenarios-ablacao-2026-12-03.json';
const README = 'README.md';
const OUT = 'src/data/custody-watch-ablation.json';
const FIXTURE = 'tests/fixtures/custody-watch-readme-ablation.json';

// O recorte da cena é o da tabela do README: 10 fps, as três variantes que o
// texto chama de "sem P1/P2/P3", no balde do próprio princípio e no total.
const FPS = 10;
const VARIANTS = [
  { variant: 'sem_p1', principle: 'P1' },
  { variant: 'sem_p2', principle: 'P2' },
  { variant: 'sem_p3_no_raio', principle: 'P3' },
];
const NOISE = ['sem_ruido', 'leve', 'moderado', 'forte'];

const raw = JSON.parse(git('show', `${REF}:${FILE}`));
const cells = raw.agregados.ablacao;
const cellOf = (variant, bucket, noise) => {
  const found = cells.filter(
    (c) => c.variante === variant && c.principio === bucket && c.fps === FPS && c.ruido === noise,
  );
  if (found.length !== 1) throw new Error(`${variant}/${bucket}/${noise}: ${found.length} células`);
  return found[0];
};

const buckets = {};
for (const c of raw.cenarios) buckets[c.invariant] = (buckets[c.invariant] ?? 0) + 1;

const variants = VARIANTS.map(({ variant, principle }) => ({
  variant,
  principle,
  cells: [principle, 'total'].flatMap((bucket) =>
    NOISE.map((noise) => {
      const c = cellOf(variant, bucket, noise);
      if (c.principio_desligado !== principle) throw new Error(`${variant}: princípio inesperado`);
      return {
        bucket,
        noise,
        system: c.taxa_sistema,
        variant: c.taxa_variante,
        drop: c.queda_media,
        ciLow: c.ic_inf,
        ciHigh: c.ic_sup,
        nSeeds: c.n_seeds,
      };
    }),
  ),
}));

const commit = git('log', '-1', '--format=%H', REF, '--', FILE).trim();
const repository = 'https://github.com/marcus-vreis/custody-watch';

const data = {
  source: {
    repository,
    commit,
    file: FILE,
    extractedBy: 'scripts/extract-custody-watch-ablation.mjs',
    note: 'Células de agregados.ablacao a 10 fps, sem arredondar: system = taxa_sistema, variant = taxa_variante, drop = queda_media, ciLow/ciHigh = ic_inf/ic_sup (IC 95 % t de Student sobre as diferenças pareadas; null com 1 execução).',
  },
  benchmark: {
    schemaVersion: raw.schema_version,
    mode: raw.modo,
    producedAt: raw.commit.sha,
    scenarios: raw.cenarios.length,
    buckets: { P1: buckets.P1, P2: buckets.P2, P3: buckets.P3 },
    seeds: raw.seeds.length,
    fps: FPS,
  },
  noise: NOISE,
  variants,
};

// As linhas da tabela "Ablation by principle" do README, como publicadas.
const readme = git('show', `${REF}:${README}`);
const start = readme.indexOf('#### Ablation by principle');
const end = readme.indexOf('\n## Stack', start);
if (start < 0 || end < 0) throw new Error('seção da ablação não encontrada no README');
const lines = readme
  .slice(start, end)
  .split(/\r?\n/)
  .filter((line) => line.startsWith('| `sem_'));
const readmeCommit = git('log', '-1', '--format=%H', REF, '--', README).trim();

const fixture = {
  source: {
    repository,
    commit: readmeCommit,
    file: README,
    section: 'Ablation by principle',
    extractedBy: 'scripts/extract-custody-watch-ablation.mjs',
  },
  lines,
};

writeFileSync(OUT, `${JSON.stringify(data, null, 2)}\n`);
writeFileSync(FIXTURE, `${JSON.stringify(fixture, null, 2)}\n`);
console.log(`ok ${OUT} (commit ${commit.slice(0, 8)}) e ${FIXTURE} (${lines.length} linhas, commit ${readmeCommit.slice(0, 8)})`);
