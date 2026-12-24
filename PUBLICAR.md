# Colocar o Catalog online

O site fica na **Vercel** e os dados no **Supabase**. Os dois têm plano gratuito.

Enquanto as variáveis do passo 3 não existirem, o build na Vercel falha de propósito e a versão que já estava no ar continua lá.

## 1. Supabase

1. Crie um projeto em https://supabase.com, na região **South America (São Paulo)**. Guarde a senha do banco.
2. Em **Storage**, crie um bucket chamado `imagens`, **privado** (limite de 4 MB, só imagens).
3. Anote:
   - Em **Connect**: a conexão do **Transaction pooler** (porta 6543) e a do **Session pooler** (porta 5432).
   - Em **Project Settings**: a URL do projeto e, em **API Keys**, a chave secreta (**Secret key**, começa com `sb_secret_`). Essa chave dá acesso a tudo: nunca a coloque no código.

## 2. Vercel

Se o repositório já está ligado a um projeto na Vercel, use o mesmo. Senão, importe em https://vercel.com/new. O `vercel.json` já define o resto.

## 3. Variáveis

Em **Settings > Environment Variables**, para **Production**:

| Nome | Valor |
|---|---|
| `DATABASE_URL` | Transaction pooler (o site acrescenta sozinho as opções que ele exige) |
| `DIRECT_URL` | Session pooler |
| `SUPABASE_URL` | URL do projeto |
| `SUPABASE_SERVICE_ROLE_KEY` | chave secreta |
| `CODIGO_CONVITE` | opcional: só cria conta quem souber este código |

Se a senha do banco tiver símbolos como `@`, `#` ou `/`, use a versão codificada para URL.

As prévias (Preview) também rodam a migração do banco. Se quiser usá-las, dê a elas outro projeto do Supabase.

## 4. Publicar

Clique em **Redeploy**. O build cria as tabelas sozinho. Depois abra o site e crie sua conta.

## Bom saber

- O banco online começa vazio: nada do computador vai junto.
- Online, cada imagem pode ter até 4 MB (limite da Vercel).
- Não há "esqueci a senha": para isso o site precisaria enviar e-mails.
- O plano gratuito do Supabase pausa projetos parados por um tempo. Confira os limites atuais no site deles.

## Quando mudar o banco

Depois de alterar `prisma/schema.prisma`, crie as duas migrações:

```
npx prisma migrate dev --name nome_da_mudanca
npm run banco:online -- nome_da_mudanca
```
