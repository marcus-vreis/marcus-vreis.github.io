import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { contrastRatio } from '../../src/lib/contrast';
import { PALETTE, type Mode } from '../../src/lib/tokens';

/** `color-mix(in srgb, a p%, b)` em hex, canal a canal. */
function mixHex(a: string, p: number, b: string): string {
  const ch = (hex: string, i: number) => Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return (
    '#' +
    [0, 1, 2]
      .map((i) => Math.round(ch(a, i) * p + ch(b, i) * (1 - p)).toString(16).padStart(2, '0'))
      .join('')
  );
}

/**
 * Superfícies onde o acento do projeto de fato aparece: o fundo (ficha, cena sob a curva), a
 * face do Card do Corrente (`surface`, esquemático e marcador no índice e na pesquisa), o
 * cartão medido antes do Corrente (tinta a 4% sobre o fundo) e o acento a 12% sobre o fundo
 * (a pílula de antes; hoje é o campo de cor da cena, `FIELD_MIX`). O axe mede contra elas;
 * medir só contra o fundo deixava passar 4,0:1.
 */
function surfacesFor(accent: string, mode: Mode): string[] {
  const { bg, surface, ink } = PALETTE[mode];
  return [bg, surface, mixHex(ink, 0.04, bg), mixHex(accent, 0.12, bg)];
}

// Os acentos vivem no frontmatter dos MDX, não em TypeScript. Este teste lê
// os arquivos de verdade em vez de uma lista hardcoded, para nunca divergir
// do que é publicado e para cobrir automaticamente um 11º projeto.
const PROJECTS_DIR = join(process.cwd(), 'src/content/projects');
const LOCALES = ['pt', 'en'] as const;
type Locale = (typeof LOCALES)[number];

interface Accents {
  accent: string;
  accentLight: string;
}

/**
 * Extrai `accent` e `accentLight` do frontmatter YAML de um MDX sem
 * depender de um parser YAML: nestes arquivos os dois campos são sempre
 * uma linha simples `chave: 'valor'`.
 */
function readAccents(filePath: string): Accents {
  const raw = readFileSync(filePath, 'utf-8');
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
  if (!frontmatter) {
    throw new Error(`Frontmatter não encontrado em ${filePath}`);
  }
  const body = frontmatter[1];

  const extract = (key: string): string => {
    const line = new RegExp(`^${key}:\\s*['"]?(#[0-9A-Fa-f]{6})['"]?\\s*$`, 'm').exec(body);
    if (!line) {
      throw new Error(`Campo "${key}" ausente ou mal formatado em ${filePath}`);
    }
    return line[1];
  };

  return { accent: extract('accent'), accentLight: extract('accentLight') };
}

/** Extrai `order` do frontmatter YAML de um MDX (linha simples `order: N`). */
function readOrder(filePath: string): number {
  const raw = readFileSync(filePath, 'utf-8');
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
  if (!frontmatter) {
    throw new Error(`Frontmatter não encontrado em ${filePath}`);
  }
  const line = /^order:\s*(\d+)\s*$/m.exec(frontmatter[1]);
  if (!line) {
    throw new Error(`Campo "order" ausente ou mal formatado em ${filePath}`);
  }
  return Number(line[1]);
}

/** Lê um campo escalar simples do frontmatter, ou `null` se ausente. */
function readScalar(filePath: string, key: string): string | null {
  const raw = readFileSync(filePath, 'utf-8');
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
  if (!frontmatter) {
    throw new Error(`Frontmatter não encontrado em ${filePath}`);
  }
  const line = new RegExp(`^${key}:\\s*['"]?([^'"\\r\\n]+?)['"]?\\s*$`, 'm').exec(frontmatter[1]);
  return line ? line[1] : null;
}

function listSlugs(locale: Locale): string[] {
  return readdirSync(join(PROJECTS_DIR, locale))
    .filter((name) => name.endsWith('.mdx'))
    .map((name) => name.replace(/\.mdx$/, ''))
    .sort();
}

describe('acentos por projeto atingem AA nos dois modos', () => {
  for (const locale of LOCALES) {
    for (const slug of listSlugs(locale)) {
      const filePath = join(PROJECTS_DIR, locale, `${slug}.mdx`);
      const { accent, accentLight } = readAccents(filePath);
      const relPath = `src/content/projects/${locale}/${slug}.mdx`;

      it(`${locale}/${slug}: accent (modo escuro) atinge 4.5:1 sobre --bg escuro`, () => {
        const ratio = contrastRatio(accent, PALETTE.dark.bg);
        expect(
          ratio,
          `${relPath}: accent ${accent} sobre ${PALETTE.dark.bg} (dark bg) = ${ratio.toFixed(2)}:1, abaixo do mínimo AA de 4.5:1`,
        ).toBeGreaterThanOrEqual(4.5);
      });

      it(`${locale}/${slug}: accentLight (modo claro) atinge 4.5:1 sobre --bg claro`, () => {
        const ratio = contrastRatio(accentLight, PALETTE.light.bg);
        expect(
          ratio,
          `${relPath}: accentLight ${accentLight} sobre ${PALETTE.light.bg} (light bg) = ${ratio.toFixed(2)}:1, abaixo do mínimo AA de 4.5:1`,
        ).toBeGreaterThanOrEqual(4.5);
      });

      // Nos cartões do índice e da pesquisa o esquemático é desenhado sobre
      // surface (a face do Card). Ali o acento é só traço e preenchimento,
      // então vale o mínimo AA de componentes gráficos (WCAG 1.4.11, 3:1).
      for (const mode of ['dark', 'light'] as const) {
        it(`${locale}/${slug}: acento do modo ${mode} atinge 3:1 sobre --surface (esquemático no cartão)`, () => {
          const color = mode === 'dark' ? accent : accentLight;
          const ratio = contrastRatio(color, PALETTE[mode].surface);
          expect(
            ratio,
            `${relPath}: ${color} sobre ${PALETTE[mode].surface} (${mode} surface) = ${ratio.toFixed(2)}:1, abaixo de 3:1`,
          ).toBeGreaterThanOrEqual(3);
        });
      }
    }
  }

  for (const locale of LOCALES) {
    for (const slug of listSlugs(locale)) {
      const { accent, accentLight } = readAccents(join(PROJECTS_DIR, locale, `${slug}.mdx`));
      for (const [mode, color] of [['dark', accent], ['light', accentLight]] as const) {
        it(`${locale}/${slug}: acento do modo ${mode} atinge 4.5:1 também sobre surface, cartão e campo da cena`, () => {
          for (const surface of surfacesFor(color, mode)) {
            const ratio = contrastRatio(color, surface);
            expect(ratio, `${color} sobre ${surface} = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
          }
        });
      }
    }
  }

  for (const slug of listSlugs('pt')) {
    it(`${slug}: PT e EN declaram o mesmo par de acentos`, () => {
      const ptPath = join(PROJECTS_DIR, 'pt', `${slug}.mdx`);
      const enPath = join(PROJECTS_DIR, 'en', `${slug}.mdx`);
      const pt = readAccents(ptPath);
      const en = readAccents(enPath);
      expect(
        en,
        `${slug}: en/${slug}.mdx (${JSON.stringify(en)}) diverge de pt/${slug}.mdx (${JSON.stringify(pt)})`,
      ).toEqual(pt);
    });

    it(`${slug}: PT e EN declaram o mesmo order`, () => {
      const ptPath = join(PROJECTS_DIR, 'pt', `${slug}.mdx`);
      const enPath = join(PROJECTS_DIR, 'en', `${slug}.mdx`);
      const ptOrder = readOrder(ptPath);
      const enOrder = readOrder(enPath);
      expect(
        enOrder,
        `${slug}: en/${slug}.mdx tem order ${enOrder}, mas pt/${slug}.mdx tem order ${ptOrder}`,
      ).toBe(ptOrder);
    });

    it(`${slug}: PT e EN declaram os mesmos kind, status, github e character`, () => {
      const keys = ['kind', 'status', 'github', 'character'] as const;
      const pick = (path: string) => Object.fromEntries(keys.map((k) => [k, readScalar(path, k)]));
      const pt = pick(join(PROJECTS_DIR, 'pt', `${slug}.mdx`));
      const en = pick(join(PROJECTS_DIR, 'en', `${slug}.mdx`));
      expect(
        en,
        `${slug}: en/${slug}.mdx (${JSON.stringify(en)}) diverge de pt/${slug}.mdx (${JSON.stringify(pt)})`,
      ).toEqual(pt);
    });
  }

  for (const locale of LOCALES) {
    it(`${locale}: os valores de order formam 1..N sem duplicatas`, () => {
      const slugs = listSlugs(locale);
      const entries = slugs.map((slug) => ({
        slug,
        order: readOrder(join(PROJECTS_DIR, locale, `${slug}.mdx`)),
      }));
      const orders = entries.map((e) => e.order).sort((a, b) => a - b);
      const expected = Array.from({ length: entries.length }, (_, i) => i + 1);
      const describeOrders = entries
        .map((e) => `${locale}/${e.slug}.mdx=${e.order}`)
        .join(', ');
      expect(
        orders,
        `${locale}: valores de order não formam 1..${entries.length} sem duplicatas — ${describeOrders}`,
      ).toEqual(expected);
    });
  }
});
