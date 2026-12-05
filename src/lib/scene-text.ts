/** Utilidades de texto comuns às cenas da seção de projetos. Puras, para teste. */

/** Troca cada `{chave}` do texto pelo valor; chave sem valor fica como está. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replaceAll(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? `{${key}}`));
}

export interface SceneLink {
  label: string;
  href: string;
}

/**
 * Links do conteúdo da cena: a documentação da cena, os links do MDX e o
 * repositório, nessa ordem, sem repetir endereço (o primeiro rótulo fica).
 */
export function sceneLinks(
  docs: SceneLink,
  links: readonly SceneLink[],
  repo: SceneLink | undefined,
): SceneLink[] {
  const seen = new Set<string>();
  return [docs, ...links, ...(repo ? [repo] : [])].filter(({ href }) => {
    if (seen.has(href)) return false;
    seen.add(href);
    return true;
  });
}

/** Ids dos elementos de uma cena, únicos por slug. */
export function sceneIds(slug: string) {
  return {
    title: `scene-${slug}-title`,
    caption: `scene-${slug}-caption`,
    detail: `scene-${slug}-detail`,
    detailTitle: `scene-${slug}-detail-title`,
  };
}
