/**
 * O projeto de uma cena e o que toda cena tira dele: o MDX do idioma, os links
 * do conteúdo, o endereço do "Saber mais" e os ids. Usa `astro:content`, então
 * só roda no build (a parte pura está em `scene-text.ts`).
 */
import { getCollection } from 'astro:content';
import { buildPath, type Locale } from './i18n';
import { entriesFor, slugOf } from './projects';
import { sceneIds, sceneLinks } from './scene-text';
import { UI, type SceneSlug } from './ui-strings';

export async function loadScene<S extends SceneSlug>(slug: S, locale: Locale) {
  const t = UI[locale];
  const strings = t.scenes[slug];
  const entry = entriesFor(await getCollection('projects'), locale).find((e) => slugOf(e.id) === slug);
  if (!entry) throw new Error(`cena sem projeto: ${slug}`);
  const d = entry.data;
  const links = sceneLinks(
    { label: strings.docsLabel, href: strings.docsHref },
    d.links,
    d.repo ? { label: t.repoLabel, href: d.repo } : undefined,
  );
  return {
    entry,
    strings,
    links,
    moreHref: buildPath({ kind: 'project', slug }, locale),
    ids: sceneIds(slug),
  };
}
