# CLAUDE.md — Cardapidex Dashboard

Admin dashboard for the Cardapidex multi-tenant SaaS. Pastita branding is retired.

## Source Of Truth

- Frontend: this repository.
- Backend/API: `/home/graco/WORK/server2`.
- Product alignment: `docs/CARDAPIDEX_SAAS_ALIGNMENT.md`.
- Roadmap: `docs/CARDAPIDEX_PRODUCT_ROADMAP.md`.

## Commands

```bash
npm run dev
npm run build
npm run lint
npm test
```

## Runtime Contract

- Auth: DRF Token auth via `Authorization: Token <token>`.
- API base: `VITE_API_URL`.
- WebSocket base: `VITE_WS_URL`, base origin only. Do not include `/ws` in the env value.
- Storefront base: `VITE_STOREFRONT_BASE_URL`, default `https://cardapidex.com.br`.

Current production API may still use `backend.pastita.com.br` until DNS/backend migration is complete. That is infra state, not product branding.

## Multi-Tenant Rules

- Do not hardcode tenant slugs as runtime fallbacks.
- Use selected store from `useStore()`.
- Treat `VITE_STORE_SLUG` as optional local/test config only.
- Store-specific reports or pages must be genericized before entering main navigation.

## Navegação (CRÍTICO)

- **A árvore de navegação é `src/components/layout/navSections.tsx`** (`buildNavSections`). É a ÚNICA fonte: item novo entra aí e aparece sozinho nos três consumidores.
- Três consumidores, via o hook `useNavSections()`:
  - `Sidebar.tsx` — coluna lateral acordeão do desktop (é ela que o `MainLayout` renderiza).
  - `CommandPalette.tsx` — Ctrl+K.
  - `trilhaDoCaminho()` — o breadcrumb do `PageShell`.
- `Navbar.tsx` continua na tela, mas só como **cromo**: identidade da loja, busca, tema, notificações, conta. No desktop ela recebe `semNavegacaoDesktop` e NÃO desenha seções — duas navegações para os mesmos destinos ensinam o operador duas vezes. No celular ela mantém o drawer.
- Não adicione item de menu direto na `Sidebar.tsx` nem na `Navbar.tsx`.

> Antes de 07/ago a navegação era a navbar horizontal e a `Sidebar.tsx` era código morto. Inverteu: a navbar media a largura e empurrava o excedente para um dropdown "Mais", então funções sumiam conforme o tamanho da janela.

## Design System
Read DESIGN.md before visual or UI work: it defines the fonts, colors, spacing, and
aesthetic direction. Ask the user before departing from it. When reviewing or QA-ing
UI, flag code that doesn't match DESIGN.md.

Identidade "Comanda" (dono, 15/12) com a MARCA FINAL (22/12: asfalto #13233F + lima #C6F432, texto de acento em folha escura #4D7300, wordmark SVG, mascote Dex em `public/dex`; o ouro saiu): tema claro padrão, um botão asfalto por tela, lima só
marca a vez (nunca fundo), estado = ponto + palavra (nada de pílula colorida), conta escrita
como comanda, números em Sofia Sans Condensed (`font-display`).

## Chassi de página

Toda página usa `PageShell` (`src/components/ui`): trilha → título → descrição → ações → filtros → conteúdo. Não monte cabeçalho à mão.

Companheiros, no mesmo barrel: `KpiGrid` (definição do indicador é obrigatória e impressa, não em tooltip), `InsightList` (alerta que termina em botão), `EmptyState` (variante `ativacao` vende a feature desligada), `PhonePreview` (iframe da página pública real), `RowActions` + `linhaClicavel` (kebab e linha clicável acessível).

## Moldes e peças (redesign, Onda 0 — 14/12)

Toda tela do redesign é um dos 8 moldes de `/home/graco/WORK/docs/redesign-painel-2026-12-04/PLANO.md` §3, com a cara de `DIRECAO.md`. As peças abaixo estão no barrel `src/components/ui` (os hooks também); a API completa e um exemplo de uso estão no JSDoc de cada arquivo. Monte a tela com elas, não à mão:

- `TabelaIndexada` (M3): abas de visão com contagem, uma barra (busca com `/`, `filtros`, densidade), tabela plana de 44px, seleção com barra de ações em massa (`acoesEmMassa`), linha que abre. Coluna numérica: `numero: true`. Lista com ficha ao lado: Clientes, Cupons, Campanhas.
- `GavetaDeDetalhe` + `useDetalheNaUrl()`: a ficha ao lado da tabela, com `?abrir=<id>` (link direto, F5, Voltar fecha), J/K pela lista da tela, Esc fecha, carregando/falhou no corpo. Use no lugar de modal de detalhe.
- `ColunaDeContexto` (M4/M5): aside grudado com título, selo, linhas `Propriedade` clicáveis e o botão principal embaixo; abaixo de lg vira barra fixa com resumo + botão. Grade: `lg:grid-cols-[minmax(0,1fr)_22rem]`.
- `BotaoQueDizOQueFalta` + `useOQueFalta(regras)`: o botão principal diz "Falta: escolha o cliente" e leva até lá em vez de ficar cinza. Regras = `{ falta, rotulo, focar? }` na ordem em que a pessoa resolve; `focarCampo(ref)` faz o `focar`.
- `Trilha` (M5): passos com o que cada um decidiu; volta a passo feito (`navegacao="livre"` deixa pular). O botão que segue mora na `ColunaDeContexto`.
- `BarraDeSalvar` (M6/M7, antes `BarraDeAlteracoes`, que segue como apelido): aparece só com alteração, Ctrl/⌘+S salva, sair com alteração pergunta no modal do kit (`ProtecaoDeSaida`). No `BrowserRouter` de hoje segura clique em link interno + `beforeunload`; com roteador de dados usa `useBlocker`.
- `EsqueletoDe molde="tabela|quadro|editor|central|configuracoes|mestre-detalhe|gaveta"`: o carregando com a forma da tela. Nada de `<Loading/>` de página.
- `useAtalho(tecla, acao, { descricao })`: todo atalho de tela passa por aqui (`'j'`, `'/'`, `'mod+s'`, `'mod+Enter'`). Tecla simples não vale com cursor em campo; atalho de página cala com diálogo aberto; `camada: ref` faz o atalho valer dentro de uma gaveta. O `?` (`CentralDeAtalhos`, montada uma vez no `MainLayout`) lista os atalhos da tela sozinho. Não escreva `addEventListener('keydown')` em página.
- `Propriedade`: com `children` é a linha do painel de propriedades (editor); sem `children` é a linha de leitura rótulo · valor, clicável com `onClick`.

## Lista que carrega: use `estadoDaLista`

Toda tela de lista escolhe entre quatro telas — `carregando`, `falhou`, `vazio`,
`lista` — e a escolha tem uma armadilha com nome: **vazio enganoso**. Quando a
busca falha, a lista fica em `[]` e a tabela mostra "Nenhum cliente cadastrado":
um vazio confiante, que diz ao lojista que ninguém comprou quando a conexão é
que caiu.

A decisão mora em `src/utils/estadoDaLista.ts`. **Não escreva `erro && lista.length === 0`
na página.** A regra já estava copiada à mão em cinco telas (Cardápio, Clientes,
Sessões, Agendadas, Direct), cada uma com a sua versão do comentário — a sexta
cópia era questão de tempo, e basta errar a ordem uma vez para o vazio enganoso
voltar.

```ts
const estado = estadoDaLista({
  temDados: carregouAlgumaVez,   // uma busca já deu certo alguma vez
  buscando: loading,
  falhou: erro,
  quantidade: itens.length,
});
```

`temDados` é o que separa "vazio de verdade" de "vazio porque caiu": sem ele a
tela adivinha. Com react-query, é `query.data !== undefined`.

## Important Areas

- `src/pages/stores/StorefrontPage.tsx`: store branding, public menu template, colors and domain.
- `src/utils/storefrontUrl.ts`: public menu URL builder.
- `src/pages/orders/OrdersPage.tsx`: daily order operation.
- `src/pages/inbox/InboxPage.tsx` (aba `whatsapp` → `src/pages/whatsapp/WhatsAppInboxPage.tsx`): main WhatsApp workflow. (Os antigos `WhatsAppChatPage.tsx`, `ChatWindow.tsx` e `ContactList.tsx` foram removidos — o inbox unificado os substituiu.)
- `src/services/storesApi.ts`: canonical frontend service for store management.

## Message Rendering

Media message `content` can be an object. Never render `message.content` directly unless `typeof content === 'string'`.

Use `crossOrigin="anonymous"` on cross-origin media elements where needed.

## Registro do loop diário — um arquivo por dia

**Não anexe ao `EVOLUCAO_DASH.md`.** Cada execução do loop escreve o seu relato em
`docs/evolucao/AAAA-MM-DD.md` (crie a pasta se não existir).

O motivo é concreto: enquanto todo loop anexava no mesmo arquivo, **dois PRs
abertos nunca mergeavam limpos** — o conflito era garantido por construção, e
sobrava para quem fosse mergear resolver um changelog à mão. Medido em 22/09:
dos 6 PRs abertos, 5 conflitavam, e 4 deles SÓ no changelog.

O `EVOLUCAO_DASH.md` permanece como índice e história até 23/09/2026. Não o edite;
leia-o se precisar de contexto antigo.

