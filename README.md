# PEDIDA MVP

Cardápio digital com pedidos pelo WhatsApp para restaurantes. Feito com Next.js e Supabase.

**Importante:** este código foi escrito mas ainda NÃO foi executado nem testado. Siga os testes no final deste arquivo antes de entregar a qualquer restaurante.

## O que já tem
- Login e criação de conta do restaurante, com recuperação de senha
- Painel: categorias, produtos (com link de foto), esgotado, loja aberta ou fechada
- Página pública `/r/seu-endereco` com carrinho e finalização
- Pedido salvo no banco e mensagem pronta aberta no WhatsApp
- Lista de pedidos em tempo real, com som e mudança de status
- Configurações: taxa de entrega, pedido mínimo, link e QR Code
- Segurança: um restaurante não enxerga dados de outro, e os preços são recalculados no servidor

## O que ainda NÃO tem
Adicionais dos produtos, envio de foto (hoje se cola um link), Pix, cupons, relatórios, WhatsApp oficial e cobrança da mensalidade.

## Como colocar no ar (passo a passo)

### 1. Banco de dados (Supabase)
1. Crie um projeto em https://supabase.com e anote a senha do banco.
2. No menu, abra **SQL Editor**, clique em **New query**, cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**. Deve aparecer "Success".
3. Em **Authentication > Providers > Email**, desligue **Confirm email** (só para testar; depois ligue de novo).
4. Em **Project Settings > API**, copie a **Project URL** e a chave **anon public**. Nunca use a chave `service_role`.

### 2. Código (GitHub)
1. Crie um repositório novo no GitHub.
2. Envie todos os arquivos desta pasta, exceto `node_modules` e `.env.local` (pelo botão **Add file > Upload files**).

### 3. Publicar (Vercel)
1. Em https://vercel.com, clique em **Add New > Project** e escolha o repositório.
2. Em **Environment Variables**, crie:
   - `NEXT_PUBLIC_SUPABASE_URL` com a Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` com a chave anon
3. Clique em **Deploy**. Se o deploy falhar, copie a mensagem de erro e envie para a IA.
4. Para usar seu domínio, vá em **Settings > Domains**.

### 4. Para rodar no seu computador (opcional)
Copie `.env.example` para `.env.local`, preencha os valores, e rode `npm install` e `npm run dev`. Abra http://localhost:3000.

## Testes obrigatórios antes de usar com clientes
1. Crie duas contas e dois restaurantes. Confirme que uma conta não vê os produtos e pedidos da outra no painel.
2. Faça um pedido de entrega, um de retirada e um no local. Confira os totais.
3. Marque um produto como esgotado e confirme que não dá para comprá-lo.
4. Feche a loja e confirme que o envio de pedidos é bloqueado.
5. Defina um pedido mínimo e confirme que um pedido menor é recusado.
6. Deixe o painel de pedidos aberto no computador, faça um pedido pelo celular e veja se ele aparece sozinho.
7. Mude o preço de um produto e confirme que os pedidos antigos não mudam.
8. Abra o cardápio num iPhone e num Android, no 4G.

## Estrutura
- `supabase/schema.sql`: tabelas, regras de segurança e a função que cria pedidos
- `app/painel/page.tsx`: painel do restaurante
- `app/r/[slug]/page.tsx`: cardápio público, carrinho e finalização
- `app/login/page.tsx`: login e cadastro
- `lib/supabase.ts`: conexão com o banco e funções de apoio
