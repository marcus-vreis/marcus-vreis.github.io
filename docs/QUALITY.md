# Metas de qualidade (spec da bancada §9)

| Meta | Como é medida hoje |
|---|---|
| JavaScript total ≤ 70 kB | Fora do CI automático; conferir o build antes de mudar scripts de cliente. |
| Acessibilidade 100 | `tests/e2e/a11y.spec.ts` roda o axe (`@axe-core/playwright`, a mesma engine do Lighthouse) em home pt e en, página de projeto pt e en, página 404 e painel aberto, nos modos claro e escuro, nos três navegadores. Qualquer violação reprova o `check`. |
| Contraste AA dos acentos | `tests/unit/project-accents.test.ts` mede cada acento de projeto (4.5:1) sobre o fundo (`bg`), a face do Card do Corrente (`surface`), a tinta a 4% sobre o fundo e o acento a 12% sobre o fundo (o campo de cor da cena), que são as superfícies onde ele aparece e onde o axe mede. `tests/unit/tokens.test.ts` faz o mesmo para `ink`, `ink-muted` e `accent` do Corrente sobre `bg`, `surface` e `surface-raised`; `tests/unit/scene-strings.test.ts`, para `ink` e `ink-muted` sobre o campo e a trama de cada cena. |
| Lighthouse performance ≥ 95 e boas práticas 100 | **Não medido no CI.** |

## Por que o Lighthouse ficou fora

Rodar o Lighthouse no CI sem serviço externo nem token é possível (pacote `lighthouse`
contra `astro preview`, com o Chromium do Playwright), mas exige uma devDependency
grande só para isso e dá pontuação de performance instável em runner compartilhado,
o que geraria falha intermitente no `check`. A parte determinística da meta
(acessibilidade) já é coberta pelo axe.

Para medir à mão:

```
npm run build
npx astro preview --port 4321
npx lighthouse http://localhost:4321/ --only-categories=performance,accessibility,best-practices --chrome-flags="--headless"
```

Para trazer ao CI no futuro: adicionar `lighthouse` como devDependency, rodar contra o
preview, exigir só acessibilidade e boas práticas (100) e tratar performance como aviso.
