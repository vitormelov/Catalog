# Catalog

Catálogo de animes e mangás, com uma conta para cada pessoa e amigos que veem os rankings e as listas um do outro: notas, progresso, resenhas, episódios, arcos, personagens (seleção estilo jogo de luta, ranking, tier list), cenas favoritas, listas livres e gastos com mangá.

## Rodar

Na primeira vez, copie `.env.example` para `.env` e rode:

```
npm install
npx prisma migrate deploy
```

Depois:

```
npm run dev
```

Abra http://localhost:3000

Para colocar online, veja [PUBLICAR.md](PUBLICAR.md).

## Dados

- Banco local SQLite em `prisma/dev.db`. Para backup, copie esse arquivo e a pasta `uploads/` (imagens de corpo inteiro que você enviou).
- Online, o banco é Postgres (Supabase). `prisma/online` é gerado a partir de `prisma/schema.prisma`
- Depois de alterar `prisma/schema.prisma`: `npx prisma migrate dev --name <nome>` e `npm run banco:online -- <nome>`
- Ver/editar o banco direto: `npx prisma studio`

## Contas e amigos

- Obras, episódios e personagens (`Media`, `Episode`, `Character`) são iguais para todos. O que cada pessoa registra fica em tabelas com `userId`.
- Toda tela e toda ação com dados pessoais começa por `requireUser()` (`src/lib/auth.ts`) e filtra por `userId`.
- `src/app/entrar`: criar conta (e-mail, usuário e senha) e entrar com usuário ou e-mail. `src/app/conta`: nome, e-mail, senha e sair.
- `src/app/amigos`: pedidos de amizade. `src/app/u/[username]`: o que o amigo vê (rankings, tier lists e listas; nunca gastos, resenhas ou anotações).
- Imagens enviadas: só o dono e os amigos abrem (`src/app/api/imagem`).

## APIs

- AniList (GraphQL, gratuita, sem chave): busca e dados das obras.
- Jikan (MyAnimeList): lista de episódios com título, filler e nota do MAL.
- Kitsu: reserva para a lista de episódios, e miniaturas de cada episódio.
- A quantidade de episódios é limitada ao que já foi lançado, segundo a AniList.

## Estrutura

- `src/lib/anilist.ts`: cliente da AniList
- `src/app/actions.ts`: ações que gravam no banco
- `src/app/page.tsx`: biblioteca
- `src/app/buscar`: busca e adicionar
- `src/app/obra/[id]`: página da obra com nota, progresso, resenha, episódios e arcos
- `src/app/rankings`: melhores episódios e arcos de todas as obras
- `src/app/page.tsx`: Biblioteca, com estante, ranking e tier list de obras. O tier das obras sai da nota (`scoreTier`), e o x1 desempata notas iguais (`src/components/tiers` é compartilhado com os personagens)
- `src/app/personagens` e `src/components/personagens`: seleção estilo jogo de luta, ranking, e tier list, onde você arrasta para definir tier e posição. Personagens não têm nota, só tier (S a D) ou Lixo, que os esconde do resto do site
- `src/app/api/personagens/[id]/imagem`: envio de imagem (arquivo ou link), salva em `uploads/`
- `src/app/gastos`: painel de gastos (por mês, série, loja, editora)
- `src/components/CollectionPanel.tsx`: coleção e compras na página do mangá
- `src/app/cenas`: cenas favoritas (print ou YouTube no minuto certo)
- `src/app/listas`: listas livres ordenáveis de qualquer tipo
- `src/lib/episodes.ts`: busca de episódios (Jikan + Kitsu)
- `src/components/ObraTracker.tsx`: lista de episódios, gráfico e arcos

## Visual

O site inteiro usa um só design, inspirado numa locadora de bairro, com as cores de um céu noturno (estrelas e cometa em `public/`). Cores, fontes e peças ficam em `src/app/globals.css`:

- `.paper`: ficha de papel (formulários, listas, tabelas)
- `.screen`: tela do fliperama (Personagens)
- `.shelf` e `.spines`: estante de capas e lombadas dos volumes
- `.btn`, `.chip`, `.sticker`: botão, filtro e adesivo de nota
