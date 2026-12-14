// Extrai as curvas de validação de um grupo de réplicas multi-seed do
// VisionForge para a cena da seção de projetos.
//
// Só lê; nunca roda no build. Aponte para um clone local do repositório
// público marcus-vreis/VisionForge, pela variável de ambiente (e não por argumento):
//
//   VISIONFORGE_DIR=C:/caminho/VisionForge node scripts/extract-visionforge-replicates.mjs
//   (PowerShell: $env:VISIONFORGE_DIR='C:/caminho/VisionForge'; node scripts/...)
//
// Origem dos números: research/seed_variance/runs/<grupo>_s<seed>.json (o
// `history` de cada run.json, uma entrada por época) e
// research/seed_variance/results/<dataset>__<modelo>.json (agregado de teste
// calculado pelo próprio VisionForge). O commit gravado é o último que tocou
// esses arquivos. O git é chamado pelo caminho absoluto resolvido em
// scripts/resolve-git.mjs (GIT_EXECUTABLE, ou a primeira entrada absoluta do PATH).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { resolveGit } from './resolve-git.mjs';

const arg = process.env.VISIONFORGE_DIR;
if (!arg) {
  console.error('defina VISIONFORGE_DIR com o caminho do clone do VisionForge');
  process.exit(1);
}

// Raiz do clone: precisa existir e ser um repositório git. Todo arquivo lido
// vem de uma lista fixa de caminhos relativos, conferido contra essa raiz.
const ROOT = realpathSync(resolve(arg));
if (!existsSync(resolve(ROOT, '.git'))) {
  console.error(`${ROOT} não é um clone git do VisionForge`);
  process.exit(1);
}

function readInside(relative) {
  const full = resolve(ROOT, relative);
  if (!full.startsWith(ROOT + sep)) throw new Error(`${relative}: fora do clone`);
  return readFileSync(full, 'utf8');
}

const GROUP = 'seedvar_flowers102_convnext_tiny_baseline';
const RESULTS = 'research/seed_variance/results/flowers102__convnext_tiny.json';
const SEEDS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const OUT = 'src/data/visionforge-replicates.json';

const runFiles = SEEDS.map((s) => `research/seed_variance/runs/${GROUP}_s${s}.json`);
const round = (x) => Math.round(x * 1e4) / 1e4;

const seeds = runFiles.map((file, i) => {
  const run = JSON.parse(readInside(file));
  if (run.config.training.seed !== SEEDS[i]) throw new Error(`${file}: seed inesperada`);
  return { seed: SEEDS[i], valAccuracy: run.history.map((h) => round(h.val_accuracy)) };
});

const results = JSON.parse(readInside(RESULTS));
const acc = results.variants.baseline.aggregates.accuracy;

const GIT = resolveGit();
const commit = execFileSync(GIT, ['log', '-1', '--format=%H', '--', ...runFiles, RESULTS], {
  cwd: ROOT,
  encoding: 'utf8',
}).trim();

const data = {
  source: {
    repository: 'https://github.com/marcus-vreis/VisionForge',
    commit,
    files: [...runFiles, RESULTS],
    extractedBy: 'scripts/extract-visionforge-replicates.mjs',
    note: 'valAccuracy = history[].val_accuracy de cada run.json, arredondado a 4 casas; test = variants.baseline.aggregates.accuracy do arquivo de resultados.',
  },
  dataset: 'Oxford Flowers-102',
  model: 'convnext_tiny',
  variant: 'baseline',
  seeds,
  test: {
    metric: 'accuracy',
    n: acc.n,
    mean: round(acc.mean),
    ci95Low: round(acc.ci95_low),
    ci95High: round(acc.ci95_high),
  },
};

writeFileSync(OUT, `${JSON.stringify(data, null, 2)}\n`);
console.log(`ok ${OUT} (${seeds.length} seeds, commit ${commit.slice(0, 8)})`);
