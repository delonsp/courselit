# CourseLit: manutenção dos tipos — 14/09/2026

## Escopo e bases

Branch `maintenance/courselit-types` nos dois repositórios, baseada em principal
`custom/d515c4db` e CourseLit `ded41139`. O workshop permanece separado em
`feat/workshop-tireoide`: este pacote não altera prazos de venda/acesso nem incorpora
os commits do workshop. Nenhum push, merge, deploy ou acesso aos bancos de produção.

## Diagnóstico e correções

Uma instalação independente com o lockfile de `ded41139` reproduziu **311 erros**
na aplicação. O número 307 da revisão anterior pertencia à branch do workshop,
que já continha quatro correções na concessão WooCommerce; não era esta mesma base.

- TypeScript pedido como 5.8, mas forçado para 4.9 por `pnpm.overrides`.
  Fixado em 5.8.3 no monorepo. Next.js permanece na versão 15.5.15 já presente no
  lockfile; não houve atualização geral do framework.
- O aplicativo usa ES2017 e módulos isolados, incluindo testes. `declaration` e
  `declarationMap` ficam desligados somente no aplicativo Next, que não publica
  arquivos de declarações. Os pacotes continuam gerando suas declarações e sendo
  verificados no build. `strictNullChecks`, testes e código permanecem no check.
- Modelos públicos, documentos Mongo, respostas parciais e argumentos GraphQL
  ajustados. Sem `any`, `ts-ignore` ou exclusão de arquivos para silenciar erros.
- Perfis ainda não carregados deixam de derrubar componentes. Exclusão de blog
  envia o identificador consultado; o botão de configurações de e-mail navega.
- Conteúdo de broadcast é interpretado como JSON, como no editor de sequências.
  Sequências inexistentes retornam o resultado nulo previsto. Pausar sequência
  exige autenticação e permissão `manageUsers` antes de consultar/gravar o banco.
- Edição de aula preserva o objeto de entrada. Texto/embed são discriminados antes
  de renderizar; arquivos sem URL não geram links inválidos. Quizzes antigos sem
  metadados de nota continuam exibidos. Marca d'água e regras de acesso preservadas.
- Dependências ausentes no checkout limpo corrigidas: UUID usa `node:crypto`;
  `autoprefixer` e plugin/parser ESLint declarados. O lint do Next roda a partir
  de `apps/web`, onde suas dependências Babel estão instaladas.
- `ignoreBuildErrors` removido. `pnpm typecheck` reconstrói dependências e verifica
  o site e a fila. Build Next também verifica os contratos de páginas/rotas.
- `pnpm test` executa mídia, regressões desta manutenção e suíte geral. Os testes
  novos têm configuração própria e não são executados duas vezes pela suíte geral.
  O hook de commit formata/verifica somente os arquivos preparados para commit.

## Correção após a revisão independente

A revisão do candidato CourseLit `5067c483` reproduziu três erros na fila com
TypeScript 5.8.3; o mesmo código passava com 4.9.5. A validação anterior cobria
somente o site e suas dependências, portanto não detectava essa regressão.

O modelo `OngoingSequence` agora distingue os dados armazenados do documento
com métodos Mongoose (`HydratedDocument`). O schema e a recuperação/criação do
modelo usam o mesmo tipo; `domain` é `Types.ObjectId` na interface. Campos,
valores padrão, coleção e índices continuam iguais. Não se desativaram checks
nem a geração de declarações para obter sucesso.

`pnpm typecheck` reconstrói as dependências dos dois serviços e verifica também
`@courselit/queue`. Os workflows do CourseLit e do principal executam o build
da fila além do build web. O erro que passou despercebido agora bloqueia o CI.

A execução dos testes depois do build também reproduziu colisões de nomes de
pacotes dentro de `.next/standalone`. As quatro configurações Jest agora
excluem somente `.next` do mapa de módulos; os testes-fonte continuam incluídos.
A validação mantém o build existente para comprovar a correção desse cenário.

As revisões completas e os logs anteriores ficam em
`~/migracao/courselit-types-20260914/full-review/`; a verificação desta correção
fica em `~/migracao/courselit-types-20260914/queue-fix/`. Os alertas de segurança
preexistentes continuam separados: esta correção não atualiza dependências nem
representa aprovação geral de segurança ou autorização para deploy.

## Comparação com o projeto original

Upstream consultado: `codelitdev/courselit`, `main/62b5abb5` (v0.74.4).
A aplicação local continua 0.63.5; não foi feito merge dessa atualização maior.
O histórico local atribui `ignoreBuildErrors` a `915530f5b` (2022) e o override
TypeScript 4.9 a `92a53a282` (2025). O upstream atual usa TypeScript 5 e também
removeu o GraphQL de widgets antigo. Os ajustes locais WooCommerce/Bunny têm
origem própria; os erros não eram exclusivamente do projeto original.

## APIs antigas retiradas — atenção na revisão

Os diretórios `graphql/menus` e `graphql/widgets` ainda eram registrados, mas
referiam-se a modelos inexistentes ou chamavam operações de banco em um Schema.
Não há consumidores no repositório; o editor atual usa páginas e sharedWidgets.
Foram removidas estas operações GraphQL:

- Consultas: `getWidgetSettings`, `getWidgetData`, `getSiteWidgetsSettings`.
- Mutações: `saveLink`, `deleteLink`, `saveWidgetSettings`, `saveWidgetData`,
  `clearWidgetData`.

Um teste monta o schema real e confirma a preservação das operações atuais de
páginas. A ausência de consumidores internos não prova ausência de integrações
externas: conferir isso antes de publicar/aplicar. A remoção de menus é decisão
local; o upstream ainda conserva esse código com tipos permissivos.

O diretório `apps/web/payments` não tinha consumidores; foi retirado. Pagamentos
ativos usam `payments-new`, que continua presente e testado. Não houve migração
nem alteração de dados, volumes, Compose ou credenciais.

## Validação local

Node **20.20.2** (mesma versão da imagem), pnpm **10.17.0**, TypeScript **5.8.3**.
Node foi obtido de nodejs.org e seu arquivo conferido contra SHA256 oficial.

- Instalação independente e `pnpm install --frozen-lockfile`.
- `pnpm typecheck`: aprovado para site e fila, incluindo arquivos gerados pelo Next.
- `pnpm lint`: zero erros; avisos preexistentes de hooks, imagens e estilo mantidos.
- `pnpm test`: 29 testes de mídia, 40 regressões desta manutenção e 270 da suíte
  geral aprovados (339 execuções). A suíte geral já inclui parte dos casos de mídia.
- `pnpm --filter @courselit/web build`: aprovado, 49 páginas geradas.
- `pnpm --filter @courselit/queue build`: aprovado, incluindo declarações de tipos.
- `pnpm test` também passou com `.next/standalone` existente após o ajuste Jest.
- Regressões novas verificam lógica/componentes reais; falhas anteriores foram
  registradas para perfil, exclusão, navegação, conteúdo, sequência e autorização.
- Revisão independente dos caminhos de download/concessão Woo e do visualizador;
  5 testes do visualizador cobrem texto, embed/marca d'água, arquivo com/sem URL e
  quiz legado. Esta manutenção não recebeu nova revisão externa Fable.

Logs completos e diffs em `~/migracao/courselit-types-20260914/`. Bancos efêmeros
usados pelo Jest foram encerrados; nenhum container de produção foi executado.

## CI e ordem de publicação futura

No CourseLit, `Code Quality` e `Types, tests and build` rodam em pushes de branches
e PRs, usando versões fixas, lockfile congelado e permissões somente de leitura.
O segundo exige tipos do site e da fila, testes e build dos dois serviços.
Não contém publicação/deploy.

No principal, `Validate CourseLit revision` verifica o commit do submódulo em PRs
para `custom` e pushes em `custom` quando o ponteiro ou o workflow mudar. Executa
lint, tipos do site e da fila, testes e build dos dois serviços; não faz deploy.
Proteção de branch remota não foi
alterada; selecionar os checks como obrigatórios é uma configuração separada.

Os workflows antigos de publicação de pacotes/documentação continuam ligados a
`main`, e imagens Docker a tags. Não publicar esta manutenção em `main` nem enviar
tags inadvertidamente. A branch própria não aciona esses workflows.

Quando houver autorização: publicar primeiro os commits CourseLit, confirmar que
estão acessíveis no remoto e só depois publicar o principal que aponta para eles.
Revisar/mesclar cada pacote antes de planejar qualquer deploy. CI remoto ainda não
executado porque nada desta manutenção foi enviado.

## Pendências fora desta manutenção

- `updateSequence` atribui `from.email = fromName`; deveria usar o endereço.
- `deleteMailFromSequence` usa um filtro que compara a variável com ela mesma e
  pode esvaziar toda a ordem de e-mails. O upstream já corrige esse filtro.
- Avisos de hooks/imagens e migração das regras ESLint antigas merecem rodada
  própria; não foram desativados para produzir resultado verde.

Esses achados não são erros de tipos e não foram incluídos silenciosamente nesta
rodada. Priorizar os dois bugs de sequência se esse recurso for utilizado.

## Referências técnicas

- [TypeScript: detecção de módulos](https://www.typescriptlang.org/tsconfig/moduleDetection.html).
- [Next.js: verificação de tipos](https://nextjs.org/docs/app/api-reference/config/typescript).
- [Next.js: contratos de páginas](https://nextjs.org/docs/app/api-reference/file-conventions/page).
- [Next.js: rastreamento em monorepos](https://nextjs.org/docs/app/api-reference/config/next-config-js/output).
- [Mongoose: interfaces e HydratedDocument](https://mongoosejs.com/docs/typescript.html).
- [Google: reCAPTCHA v3](https://developers.google.com/recaptcha/docs/v3).
- [Node: UUID nativo](https://nodejs.org/docs/latest-v20.x/api/crypto.html#cryptorandomuuidoptions).
