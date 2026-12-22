---
# gstack: design-md-format=spec
name: Cardapidex — painel do lojista ("Comanda")
description: O balcão da loja — papel branco, tinta preta, e só o pedido da vez chamando; toda conta escrita como a comanda impressa.
colors:
  balcao: "#F3F3F1"
  papel: "#FFFFFF"
  rebaixado: "#ECECE8"
  fio: "#E3E3DF"
  fio-forte: "#CFCFC9"
  borda-de-campo: "#8E8E96"
  tinta: "#1C1917"
  tinta-2: "#5E5E59"
  on-tinta: "#FFFFFF"
  asfalto: "#13233F"
  lima: "#C6F432"
  acento: "#4D7300"
  folha: "#1B7045"
  ambar: "#A14E0B"
  tomate: "#C02E22"
  azul: "#2D5CC8"
typography:
  display:
    fontFamily: Sofia Sans Condensed
    fontWeight: 700
    fontSize: 1.75rem
    letterSpacing: 0em
  hero:
    fontFamily: Sofia Sans Condensed
    fontWeight: 800
    fontSize: 2.5rem
    letterSpacing: 0em
  body:
    fontFamily: Instrument Sans
    fontSize: 0.875rem
    lineHeight: 1.45
  meta:
    fontFamily: Instrument Sans
    fontSize: 0.8125rem
    lineHeight: 1.4
  label:
    fontFamily: Instrument Sans
    fontWeight: 500
    fontSize: 0.75rem
    letterSpacing: 0em
rounded:
  chip: 6px
  controle: 8px
  papel: 12px
  gaveta: 16px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
components:
  button-primary:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.on-tinta}"
    rounded: "{rounded.controle}"
  button-secondary:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta}"
    borderColor: "{colors.fio-forte}"
    rounded: "{rounded.controle}"
  input:
    borderColor: "{colors.borda-de-campo}"
    rounded: "{rounded.controle}"
  card:
    backgroundColor: "{colors.papel}"
    borderColor: "{colors.fio}"
    rounded: "{rounded.papel}"
  nav-link:
    textColor: "{colors.tinta-2}"
  nav-link-active:
    textColor: "{colors.tinta}"
    backgroundColor: "{colors.rebaixado}"
    iconColor: "{colors.acento}"
---

> **22/12/2026 — marca final.** Onde este documento diz "ouro", leia lima (#C6F432, acento e botão no escuro) e folha escura (#4D7300, acento como texto no claro). O botão principal do claro é asfalto (#13233F), não preto. Logo = wordmark `public/brand/wordmark-*.svg`; mascote = Dex (`public/dex/`). Cinzel saiu. Fonte da verdade: `src/styles/tokens.css` + `src/styles/__tests__/marcaFinal.test.ts`.

# Cardapidex — painel do lojista ("Comanda")

## Overview

**Creative North Star:** o painel é o balcão da loja. A página é o balcão cinza-claro; o que se pega
na mão (pedido, gaveta, tabela, menu) é papel branco com tinta preta; só o pedido da vez chama.
Tudo o que é conta — itens, total, troco, caixa — se escreve como a comanda que sai da impressora.

**Product context:** painel de operação multi-loja (Cê Saladas, Agrião, Pastita, Ivoneth) para dono,
balconista e cozinha: quadro de pedidos, gaveta do pedido, PDV, cardápio, clientes, atendimento no
WhatsApp, relatórios. Usado em pé, no balcão, num PC ou celular, o dia inteiro.

**Mode per surface:** Operate (quadro, gaveta, PDV, conversas) · Read (relatórios, histórico) ·
Configure (configurações, cardápio).

**Origem:** aprovado pelo dono em 15/12/2026 a partir das referências dele (Dribbble "Abom orders",
gestor do iFood) e da comanda Epson que as lojas imprimem. Prévia:
https://claude.ai/artifact/NbBVEcUBhUhFhjrys3Qhzh · decisão: `~/WORK/docs/redesign-painel-2026-12-04/IDENTIDADE.md`.

**Key characteristics:**
- Neutro quase inteiro; cor forte só avisa, e cada cor avisa uma coisa.
- Um botão preto por tela: é o próximo passo.
- Número grande, estreito, na letra da comanda; "R$" pequeno e cinza.
- Sem manual: botão diz o que faz, tela não explica.

## Colors

**Strategy:** Restrained — tinta + neutros; ouro é um fio, não uma cor de superfície.
**Light or dark:** CLARO é o padrão (escolha do dono, 15/12). O escuro (grafite `#141517` + ouro
`#DEBE79`, receita própria em `.dark` de `src/styles/tokens.css`) continua para quem escolher.

Os valores vivem em `src/styles/tokens.css` (`:root` = claro). Papel de cada um:
- **Balcão** `--canvas` — fundo da página e do quadro.
- **Papel** `--surface` — pedido, gaveta, tabela, menu, modal.
- **Rebaixado** `--surface-2` (e `--brand-soft`, que no claro é o mesmo cinza) — campo, trilho de abas,
  caixinha de quantidade, item de menu ativo.
- **Fio** `--border` / **fio forte** `--border-strong` — divisória e borda de papel / borda de botão.
  Campo de formulário usa `--border-input` (3:1, WCAG 1.4.11).
- **Tinta** `--fg` = `--brand` no claro — texto e o ÚNICO botão preto da tela.
- **Tinta 2** `--fg-muted` — legenda, metadado.
- **Ouro** `--brand-ink` — marca *a vez*: etapa atual da régua, ícone do item de menu atual, pedido
  aberto, anel de foco. **Nunca fundo, nunca enfeite, nunca borda de cartão.**
- **Folha** `--success` — pago, pronto, no ritmo. **Âmbar** `--warning` — falta algo, perto do prazo,
  hora de pedir, parando. **Tomate** `--danger` — atrasado / agir agora, e só. **Azul** `--info` — link,
  informação; raro.
- Os `*-soft` existem para UM aviso por tela (faixa de alerta), nunca para pílula de status.

Contraste (catracas em `src/styles/__tests__/contraste.test.ts` e `temaClaro.test.ts`): todo texto
≥ 4,5:1 sobre papel, balcão E rebaixado.

## Typography

- **Sofia Sans Condensed** 500–800 (Google Fonts) — a letra da comanda: número do pedido, total,
  hora, título de página, número-herói. Classe `font-display`. Sem tracking negativo.
- **Instrument Sans** 400–700 — tudo que se lê e clica. Números com `tabular-nums`.
- **Cinzel** só no logotipo.
- Escala: 12 rótulo · 13 meta · 14 corpo · 16 destaque · 20 seção · 28 título · 40 herói.
  Nada abaixo de 12px em texto corrido (11px só em contador dentro de etiqueta).
- Rótulo é frase em minúscula, peso 500, tinta 2. Nunca caixa alta com tracking.
- Dinheiro: `R$` em 0,6–0,7 do tamanho, tinta 2; dígitos na letra da comanda quando é o número da tela.

## Layout

- Desktop primeiro (1536×960 é a referência da vitrine); celular 390.
- Chassi: `PageShell` (trilha → título → ações → filtros → conteúdo). Navegação só em
  `src/components/layout/navSections.tsx`.
- Página = balcão; conteúdo direto na página, seções separadas por espaço + fio. Caixa (papel) só para
  o que se pega: pedido, gaveta, tabela, menu, modal, linha clicável em lista de cartões.
- Densidade de trabalho: linha de tabela 44–48px, corpo 14, meta 13; gutter 24 desktop / 16 celular.

## Elevation & Depth

- Papel parado: fio, **sem sombra** (`--elev-repouso` é transparente no claro).
- Papel clicável no hover: `--elev-hover` curto.
- Flutuante (gaveta, menu, dropdown, modal): `--elev-flutuante`, sem fio.
- Nunca borda E sombra no mesmo objeto parado. Nunca brilho, degradê ou grão.

## Shapes

chip 6 (`rounded-sm`) · controle 8 (`rounded-md`) · papel 12 (`rounded-lg`, a classe `.superficie`) ·
destaque/gaveta/modal 16 (`rounded-xl`; `rounded-2xl/3xl` também caem aqui) · pílula só em avatar, ponto e contador (`rounded-full`).
O `Card` é o cartão comum: 12. O `rounded` sem sufixo é o controle: 8. Não existe 10 nem 20 (dono, 22/12: "12 nos comuns e 16 nos destaques").
Raio interno = raio externo − folga.

## Components

- **Botão** (`components/ui/Button`): primário = tinta cheia, texto branco, UM por tela (no quadro:
  "Novo pedido"; na gaveta: o rodapé). Secundário = papel + fio forte. Terciário = só texto tinta 2.
  Perigo = texto tomate; cheio só dentro da confirmação. Rótulo diz o que faz; sem "→".
- **Estado** (`SeloDeEstado`): ponto 7px + palavra na cor do estado. Sem fundo, sem borda, sem pílula.
- **Número do pedido**: caixinha com fio forte, raio 6, letra da comanda.
- **Item de comanda** (`pages/orders/detalhe/ItensDoPedido`): quantidade na caixinha rebaixada, nome,
  preço à direita; picote tracejado entre itens; total grande.
- **Cartão do quadro**: papel com fio; número + total; nome; meta; estado do pagamento (ponto+palavra);
  ação de contorno. Atraso = a hora em tomate com ponto, o cartão NÃO muda de cor nem de borda.
- **Abas/visões** (`AbasDeVisao`, `Segmentado`, `FiltroRapido`): trilho rebaixado, aba ativa em papel;
  contador em tinta 2, sem cor.
- **Avatar**: iniciais em tinta 2 sobre rebaixado. Sem dourado, sem degradê.
- **Tabela** (`Tabela`, `TabelaIndexada`): cabeçalho em tinta 2 peso 500, linhas com fio, um estado
  por linha, ações na última célula.
- **Foco visível**: anel ouro 2px; alvo de toque ≥ 40px.
- Todo componente tem carregando (esqueleto no formato), vazio (frase + botão) e falha ("Tentar de
  novo") — via `estadoDaLista`.

## Do's and Don'ts

- Do: um botão preto por tela; o resto contorno ou texto.
- Do: estado = ponto + palavra; tomate só para atraso/agir agora.
- Do: número da tela na letra da comanda, "R$" pequeno.
- Do: conta (itens, total, troco, caixa) no formato de comanda.
- Do: testar nome longo, valor grande e lista vazia na vitrine (`vitrine/foto.mjs --light`).
- Don't: pílula colorida de status, cartão com borda/fundo colorido, ouro como fundo.
- Don't: caixa dentro de caixa, cartão-mosaico como primeira impressão, sombra em papel parado.
- Don't: parágrafo explicando a tela ou o número; caixa alta com tracking; emoji como ícone.
- Don't: ícone em quadradinho colorido; "→" em botão; texto < 12px.

## Motion

- **Approach:** minimal-functional — movimento só responde a uma ação.
- **Easing:** ease-out `cubic-bezier(0.16, 1, 0.3, 1)` para entrar/sair (`--desliza` no código);
  nunca ease-in em UI.
- **Duration:** 100–150ms hover/press; 150–250ms controles; 250–300ms gaveta e modal.
- **The one authored moment:** pedido novo pisca uma vez no quadro.

## Decisions Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-12-14 | Direção "Passe" (escuro grafite + ouro) | dono: "tá horrível"; DIRECAO.md |
| 2026-12-15 | Detalhe do pedido = gaveta corrida | dono escolheu entre 3 moldes |
| 2026-12-15 | Tema CLARO como padrão | dono escolheu a opção "A · Claro" |
| 2026-12-15 | Identidade "Comanda" aprovada ("ok top") | /design-consultation a partir das refs do dono (Abom, iFood Gestor) e da comanda impressa |
| 2026-12-15 | Sofia Sans Condensed substitui Bricolage Grotesque | letra estreita da comanda; cabe grande no cartão do quadro |
| 2026-12-15 | `--brand-ink` #846828 → #7D6225; verde/âmbar/tomate escurecidos | 4,5:1 sobre o rebaixado #ECECE8 |
