import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseInlineLinks, UI, type CharacterId } from '../../src/lib/ui-strings';

const PROJECTS_DIR = join(process.cwd(), 'src/content/projects/pt');

function extractCharacter(filePath: string): string | null {
  const raw = readFileSync(filePath, 'utf-8');
  const match = /^character:\s*['"]?([a-z-]+)['"]?\s*$/m.exec(raw);
  return match ? match[1] : null;
}

describe('UI strings & schematics parity', () => {
  it('PT e EN possuem o mesmo conjunto de chaves de esquemático', () => {
    expect(Object.keys(UI.en.schematics).sort()).toEqual(
      Object.keys(UI.pt.schematics).sort(),
    );
  });

  it('PT e EN possuem a mesma quantidade de itens em todas as seções do dossiê', () => {
    expect(UI.en.intro).toHaveLength(UI.pt.intro.length);
    expect(UI.en.researchAreas).toHaveLength(UI.pt.researchAreas.length);
    expect(UI.en.pillars).toHaveLength(UI.pt.pillars.length);
    expect(UI.en.publications).toHaveLength(UI.pt.publications.length);
    expect(UI.en.trajectory).toHaveLength(UI.pt.trajectory.length);
    expect(UI.en.bioFields).toHaveLength(UI.pt.bioFields.length);
    expect(UI.en.indicators).toHaveLength(UI.pt.indicators.length);
    expect(UI.en.experience).toHaveLength(UI.pt.experience.length);
    expect(UI.en.education).toHaveLength(UI.pt.education.length);
    expect(UI.en.academicProjects).toHaveLength(UI.pt.academicProjects.length);
    expect(UI.en.awards).toHaveLength(UI.pt.awards.length);
    expect(UI.en.events).toHaveLength(UI.pt.events.length);
    expect(UI.en.skillGroups).toHaveLength(UI.pt.skillGroups.length);
    expect(UI.en.languages).toHaveLength(UI.pt.languages.length);
    expect(UI.en.contact).toHaveLength(UI.pt.contact.length);
  });

  it('nomes de idioma do alternador são endônimos idênticos em PT e EN', () => {
    expect(UI.pt.localeNames).toEqual({ pt: 'Português', en: 'English' });
    expect(UI.en.localeNames).toEqual(UI.pt.localeNames);
  });

  it('a 404 tem título e mensagem próprios em cada idioma', () => {
    for (const key of ['title', 'body'] as const) {
      expect(UI.pt.notFound[key].trim()).not.toBe('');
      expect(UI.en.notFound[key].trim()).not.toBe('');
      expect(UI.en.notFound[key]).not.toBe(UI.pt.notFound[key]);
    }
    // Os textos saem daqui: a página não traz nenhum fixo.
    const src = readFileSync(join(process.cwd(), 'src/pages/404.astro'), 'utf-8');
    for (const locale of ['pt', 'en'] as const) {
      const { notFound, backLabel } = UI[locale];
      for (const text of [notFound.title, notFound.body, backLabel]) expect(src).not.toContain(text);
    }
  });

  it('LocaleToggle não carrega rótulos de idioma fixos', () => {
    const src = readFileSync(join(process.cwd(), 'src/components/LocaleToggle.astro'), 'utf-8');
    expect(src).not.toMatch(/Português|English/);
  });

  it('todas as publicações possuem DOI e link direto para o artigo', () => {
    for (const locale of ['pt', 'en'] as const) {
      for (const pub of UI[locale].publications) {
        expect(pub.doi).toMatch(/^10\.\d{4,9}\//);
        expect(pub.href).toMatch(/^https:\/\/doi\.org\/10\./);
      }
    }
  });

  it('o DOI de uma publicação não vira link de bolsa ou de projeto que não é ela', () => {
    // A bolsa FAPESP e o projeto SFI2 apontavam para o capítulo Springer; o
    // link do título tem de levar ao que o título diz. O capítulo segue citado
    // no texto do projeto e na nota da própria publicação.
    for (const locale of ['pt', 'en'] as const) {
      const t = UI[locale];
      const fapesp = [
        ...t.awards.filter((a) => a.venue.includes('2024/08973-2')),
        ...t.academicProjects.filter((p) => p.code.includes('2024/08973-2')),
      ];
      expect(fapesp, locale).toHaveLength(2);
      for (const item of fapesp) expect(item.href, `${locale}: ${item.title}`).toBeUndefined();
    }
  });

  it('a ficha do VisionForge não atribui o IC das réplicas ao bootstrap', () => {
    // core/replicates.py: `ci95` é t de Student; o bootstrap vem ao lado.
    for (const locale of ['pt', 'en'] as const) {
      const mdx = readFileSync(join(process.cwd(), `src/content/projects/${locale}/visionforge.mdx`), 'utf-8');
      expect(mdx, locale).not.toMatch(/intervalos de confiança por bootstrap|bootstrap confidence interval/i);
      expect(mdx, locale).toMatch(/t de Student|Student-t/);
    }
  });

  it('a ficha do CoffeeBean não promete os pesos, que o repositório não tem', () => {
    // O repositório público traz cadernos, gráficos e o artigo: nenhum .pth/.pt, nenhuma release.
    for (const locale of ['pt', 'en'] as const) {
      const mdx = readFileSync(join(process.cwd(), `src/content/projects/${locale}/coffeebean.mdx`), 'utf-8');
      expect(mdx, locale).not.toMatch(/\bpesos\b|\bweights\b|checkpoints?/i);
    }
  });

  it('nenhum texto traz marcação que o site mostraria crua', () => {
    // InlineText só converte links: crase apareceria literal na página.
    const strings = (value: unknown): string[] =>
      typeof value === 'string'
        ? [value]
        : value && typeof value === 'object'
          ? Object.values(value).flatMap(strings)
          : [];
    expect(strings(UI).filter((s) => s.includes('`'))).toEqual([]);

    // O build não tem plugin de matemática: LaTeX nos MDX sairia com os cifrões.
    for (const locale of ['pt', 'en'] as const) {
      const dir = join(process.cwd(), 'src/content/projects', locale);
      for (const file of readdirSync(dir)) {
        const mdx = readFileSync(join(dir, file), 'utf-8');
        expect(mdx.match(/\$[^$\n]+\$/g) ?? [], `${locale}/${file}`).toEqual([]);
      }
    }
  });

  it('parseInlineLinks extrai links internos e externos preservando o texto ao redor', () => {
    const parsed = parseInlineLinks(
      'Estudo na [UFSCar](https://www.ppgcc.dc.ufscar.br/) sobre o [VisionForge](/projeto/visionforge).',
    );
    expect(parsed).toEqual([
      { text: 'Estudo na ' },
      { text: 'UFSCar', href: 'https://www.ppgcc.dc.ufscar.br/', external: true },
      { text: ' sobre o ' },
      { text: 'VisionForge', href: '/projeto/visionforge', external: false },
      { text: '.' },
    ]);
  });

  for (const file of readdirSync(PROJECTS_DIR).filter((f) => f.endsWith('.mdx')).sort()) {
    it(`${file}: character aponta para um esquemático definido em PT e EN`, () => {
      const ch = extractCharacter(join(PROJECTS_DIR, file));
      expect(ch, `${file} sem campo character`).not.toBeNull();
      const key = ch as CharacterId;
      expect(UI.pt.schematics[key]).toBeDefined();
      expect(UI.en.schematics[key]).toBeDefined();
      expect(UI.pt.schematics[key].stages).toHaveLength(3);
      expect(UI.en.schematics[key].stages).toHaveLength(3);
    });
  }
});
