# Invariantes do projeto

Este é o portfólio de Marcus Vinicius Diniz dos Reis: um site estático Astro 7,
bilíngue (PT/EN), em que cada projeto público do GitHub é documentado como uma
ficha técnica com esquemático arquitetural vetorial, invariante de engenharia e
estado operacional calculado dos dados reais do GitHub. A linguagem visual é o
**Corrente**, o sistema de design do Marcus: um corte diagonal por peça (sempre
o mesmo ângulo, posições variadas), cor e forma escorrendo da esquerda,
tipografia grande e uma cor de identidade por tema (azul no claro, vermelho no
escuro). Antes de mudar algo, confira se a mudança respeita o que segue — são
decisões deliberadas, não acidentes de implementação.

- **IDs de conteúdo são `<locale>/<slug>`.** Vêm de `generateId` em
  `src/content.config.ts`. `src/lib/projects.ts` (`slugOf`, `entriesFor`) é o
  único lugar que deve parsear esse formato; não reintroduza `id.split('/')[1]`
  em páginas ou componentes.
- **Nenhum texto de exibição fica hardcoded em componente ou página.** Todo
  texto visível vive em `src/lib/ui-strings.ts` (`UI`, por idioma) ou no
  frontmatter/corpo dos MDX. Se um texto novo aparecer na tela (incluindo
  rótulos de esquemáticos, publicações, prêmios ou telemetria), ele entra ali
  primeiro.
- **Cores só vêm de dois lugares:** os tokens do Corrente em
  `src/lib/tokens.ts` (`bg`, `surface`, `ink`, `accent`... nos dois temas,
  emitidos como custom properties com os nomes que o CSS do Corrente lê), e o
  acento por projeto no frontmatter do MDX (`accent`, `accentLight`). Nunca
  hardcode um hex em CSS ou SVG de componente; o favicon também sai de
  `tokens.ts` (`src/pages/favicon.svg.ts`).
- **Uma cor por tema.** O acento do site (links, ações, linhas d'água, marca,
  Recorte) é só o `accent` do Corrente. O acento do projeto fica restrito ao
  esquemático e ao marcador quadrado da ficha daquele projeto
  (`--project-accent`). `tests/unit/tokens.test.ts` exige AA de `ink`,
  `ink-muted` e `accent` sobre `bg`, `surface` e `surface-raised` nos dois
  temas, e de `on-accent` sobre `accent`.
- **Todo acento de projeto precisa de `accent` (escuro) e `accentLight`
  (claro), e os dois precisam passar WCAG AA (4.5:1)** contra o `bg` do tema
  correspondente. Na ficha o esquemático tem moldura própria sobre `bg`;
  dentro de um Card (índice e pesquisa) ele é parte do cartão, sem caixa
  própria, e fica sobre `surface`, como o marcador. Ali o acento é só traço e
  preenchimento e vale o mínimo de componentes gráficos (3:1, WCAG 1.4.11):
  dois acentos escuros ficam entre 4.3 e 4.5:1 sobre `surface`, então nunca
  use o acento do projeto em texto. `tests/unit/project-accents.test.ts` cobre
  os dois fundos lendo os MDX de verdade — não mantenha uma lista paralela.
- **O tema é `data-theme="light|dark"` no `<html>`.** Um script inline no
  `<head>` grava o atributo a partir de `prefers-color-scheme` antes da
  primeira pintura e acompanha a mudança; sem JavaScript, a media query de
  `themeCss()` faz o mesmo. Não misture temas na mesma tela (o hero não é mais
  um palco escuro).
- **O CSS e o JS do Corrente são cópias adaptadas, não desenho local.**
  `src/styles/corrente.css` é o `components/bundle.css` do sistema sem o
  `@import` do Google Fonts e com máscaras em `black`;
  `src/scripts/corrente.ts` é o `bundle.js` (papel e sinapses sorteados).
  Mudança de desenho volta para o Corrente. As fontes (Archivo 500/700/800,
  Instrument Sans 400/500/600, JetBrains Mono 400/700) são auto-hospedadas via
  `@fontsource` em `Base.astro`: o site não chama terceiros em runtime.
- **Regras do Corrente que o site segue.** `display` uma vez por página; no
  máximo um Recorte por título, de uma a três palavras, que vêm de
  `*Highlight` em `ui-strings.ts` (`splitHighlight` quebra o build se a
  expressão sumir do título) e nunca quebram linha; uma ação primária
  (`cr-btn`) por tela; Tag só para estado (corte `esq`) e versão (`topo`):
  tecnologias, competências e linhas de atuação são texto (`.tech-list` em
  `global.css`), para a Tag não virar parede; categoria longa vira rótulo;
  caixa alta só em `t-label` (rótulo, cabeçalho, numeração), nunca em
  período, regime ou outro valor; sombra só no que flutua; ambiente (a
  sinapse da capa) só no hero; Recorte em título de várias linhas ganha
  margem vertical para não cobrir acentos e descendentes da linha vizinha.
  `tests/e2e/corrente-layout.spec.ts` mede essas regras de acabamento.
- **Paridade PT/EN é imposta no build.** `src/lib/parity.ts` quebra o build se
  um slug existir num idioma e não no outro, e também se a coleção vier vazia.
  Os campos `accent`, `accentLight`, `order`, `kind`, `status`, `github` e
  `character` precisam ser iguais entre PT e EN — o teste de frontmatter cobre.
- **O build nunca acessa a rede.** Os dados do GitHub vêm de
  `src/data/github-snapshot.json`, gravado por `npm run refresh:github` e
  atualizado todo dia por um Action. O "hoje" do humor é o `generatedAt` do
  instantâneo, nunca o relógio — o build é reproduzível. Projeto novo exige
  rodar a coleta; `tests/unit/snapshot-coverage.test.ts` avisa se esquecerem.
- **Humor é função pura.** `src/lib/mood.ts` cruza o `status` escrito no MDX
  com o instantâneo. Concluído não é abandonado: `concluido` vira "formado", e
  só projeto inacabado e parado dorme.
- **Todo projeto e pesquisa tem um esquemático vetorial em `Schematic.astro`.**
  O campo `character` do frontmatter seleciona o diagrama arquitetural e a
  costura matemática correspondente em `UI[locale].schematics`. Sem bonequinho
  de palito e sem arte que dependa de captura ausente.
- **Apenas repositórios públicos de autoria própria entram no índice.** Projetos
  do empregador nunca aparecem no site: "Pix Force" só é citada como
  empregadora no "Sobre" e na linha do tempo profissional.
- **JavaScript é aprimoramento progressivo.** O site é completo e navegável sem
  ele (abas de costuras no hero e filtros de estado no índice degradam para HTML
  semântico), e o teto é de 70 kB de JS minificado no total.
