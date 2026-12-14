import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// O painel renderiza `repo` (rótulo `repoLabel`) e depois `links`. Um href repetido entre os
// dois aparece como dois links para o mesmo destino. Lê os MDX de verdade, como o teste de acentos.
const ROOT = join(process.cwd(), 'src/content/projects');

function hrefsOf(file: string): string[] {
  const front = readFileSync(file, 'utf8').split(/^---\r?$/m)[1] ?? '';
  const urls: string[] = [];
  for (const m of front.matchAll(/^\s*(?:repo|-?\s*href):\s*['"]?([^'"\r\n]+?)['"]?\s*$/gm)) {
    urls.push(m[1]);
  }
  return urls;
}

describe('links do painel de projeto', () => {
  for (const locale of readdirSync(ROOT)) {
    for (const name of readdirSync(join(ROOT, locale)).filter((n) => n.endsWith('.mdx'))) {
      it(`${locale}/${name}: nenhum href repetido`, () => {
        const hrefs = hrefsOf(join(ROOT, locale, name));
        expect(hrefs.filter((h, i) => hrefs.indexOf(h) !== i)).toEqual([]);
      });
    }
  }
});
