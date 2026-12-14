import { describe, expect, it } from 'vitest';
import snapshot from '../../src/data/github-snapshot.json';
import { schematicMetric } from '../../src/lib/schematic';
import { UI } from '../../src/lib/ui-strings';

const LOCALES = ['pt', 'en'] as const;

describe('schematicMetric', () => {
  it('troca {version} pela versão do instantâneo', () => {
    expect(schematicMetric('5 famílias · {version}', 'v0.23.0')).toBe('5 famílias · v0.23.0');
  });

  it('sem {version}, devolve o texto como está, com ou sem versão', () => {
    expect(schematicMetric('6 módulos puros', null)).toBe('6 módulos puros');
    expect(schematicMetric('6 módulos puros', 'v1.0.0')).toBe('6 módulos puros');
  });

  it('quebra o build quando o texto pede a versão e o repositório não tem tag', () => {
    expect(() => schematicMetric('x · {version}', null)).toThrow('{version}');
    expect(() => schematicMetric('x · {version}', undefined)).toThrow('{version}');
  });
});

describe('números dos esquemáticos não envelhecem à mão', () => {
  it('nenhum esquemático escreve uma versão à mão', () => {
    for (const locale of LOCALES) {
      for (const [character, spec] of Object.entries(UI[locale].schematics)) {
        expect(spec.metric, `${locale}/${character}`).not.toMatch(/\bv\d+\.\d+/);
      }
    }
  });

  it('o VisionForge mostra a versão do instantâneo, não uma escrita à mão', () => {
    const tag = snapshot.repos['marcus-vreis/VisionForge'].latestTag;
    for (const locale of LOCALES) {
      const metric = UI[locale].schematics.lente.metric;
      expect(metric).toContain('{version}');
      expect(schematicMetric(metric, tag)).toContain(tag);
    }
  });

  it('nenhum esquemático crava uma contagem de ADRs ou de testes', () => {
    for (const locale of LOCALES) {
      for (const [character, spec] of Object.entries(UI[locale].schematics)) {
        expect(spec.metric, `${locale}/${character}`).not.toMatch(/\d+\s*(ADRs?|testes|tests)\b/);
      }
    }
  });
});

describe('método do IC 95 % do VisionForge', () => {
  // core/replicates.py (aggregate_replicates): `ci95` é o intervalo t de
  // Student; o bootstrap percentil (`boot95`) vem ao lado (ADR-061).
  it('o esquemático e a nota de reprodutibilidade dizem t, com o bootstrap ao lado', () => {
    for (const locale of LOCALES) {
      const formulas = [
        UI[locale].schematics.lente.formula,
        UI[locale].pillars.find((p) => p.id === 'rigor')!.formula,
      ];
      for (const formula of formulas) {
        expect(formula).toContain('CI₉₅(t');
        expect(formula).not.toMatch(/Bootstrap CI₉₅|CI₉₅\(bootstrap/i);
      }
    }
  });
});
