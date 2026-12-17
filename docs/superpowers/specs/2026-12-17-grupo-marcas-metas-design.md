# Lojas juntas, marcas do delivery e metas — design

Data: 17/12/2026 · Aprovado pelo dono no desenho
(https://claude.ai/artifact/YYJ7HeDEjrJbLg4vxJi1LU) com uma mudança: o bloco de
metas não tem caixinha de formulário — a meta se edita no próprio número, com a
barra andando na hora (otimista).

## Por quê

O dono tem um grupo: Ivoneth, Agrião, Cê Saladas e Pastita (mesmo dono no
sistema). A Agrião ainda carrega 8 marcas que só existem no iFood e no 99
(Santa Parmê, Escondidão, Estro Delivery, Pasta 2 Go, GoPoke, MK Salgados,
Leve com Sabor, Las Quecas) — mesmo CNPJ, mesma cozinha. Hoje o painel só
mostra uma loja por vez e não separa marca. Ele quer:

1. escolher várias lojas e ver tudo somado, com pizza do faturamento por loja
   e por marca;
2. pedidos × faturamento e ticket médio de cada loja/marca;
3. metas do mês (OKR: um objetivo + resultados-chave) por grupo, por loja e
   por marca, com o "no ritmo de hoje fecha em X".

O que os números já mostram (1–17/12): Ivoneth = 5% dos pedidos e 46% do
faturamento; Agrião = 70% dos pedidos e 36%. Sem essa leitura o dono decide
no escuro onde pôr esforço.

## Metas, não-metas, anti-metas

**Metas**
- Seleção de várias lojas do dono nos números do grupo (Início e Relatórios).
- Marca do delivery como cadastro dentro da loja: logo, cor, os códigos da
  loja no iFood/99 e se entra nos relatórios.
- Pizza por loja e por marca, faturamento ↔ pedidos.
- Tabela pedidos × faturamento × ticket médio × % de cada.
- Metas do mês: faturamento, pedidos e ticket médio, por grupo/loja/marca;
  objetivo em texto; progresso, marca "hoje" na régua e ritmo.

**Não-metas (agora)**
- Os 19 relatórios atuais de Relatórios continuam de UMA loja. O grupo ganha
  a aba própria "Lojas juntas" em Relatórios (mesmos blocos do Início, com
  período). Somar cada relatório antigo fica para depois, se ele pedir.
- Pedidos, WhatsApp, Cardápio, Quadro: continuam de uma loja.
- "Salvar como grupo" (grupos com nome) e indicadores extras (clientes novos,
  recompra) saem desta entrega. O grupo é "as lojas que você marcou".
- Clientes únicos não entra como indicador: o iFood esconde o telefone.

**Anti-metas**
- Número do grupo que não bate com o da loja sozinha. Tudo sai da régua única
  `apps/stores/metrics` (pago, não cancelado, não teste, venda = total −
  frete + desconto do app, dia do pedido).
- Marca decidida pelo NOME do app. O nome muda ("Santa Parmê" no iFood,
  "Santa Parmê - Palmas" no 99); o código não.
- Formulário no bloco de metas. Edita no número.
- Texto explicativo na tela (regra do painel).

## Restrições

- Só lojas do MESMO dono (`owner_id`) e ativas; pedido de outra pessoa nunca
  soma. Quem não é dono (equipe) vê só a loja dele — o seletor nem aparece.
- `teste-ifood` e qualquer loja inativa ficam fora; Kero-Kero aparece se estiver
  ativa (é do dono), mas não é tema desta entrega.
- server2: Django 4 + DRF; migração nova em `apps/stores`. Deploy pelo
  `deploy_server2.sh` (o dono roda o `--subir`).
- Painel: React 18 + react-query 5 + zustand + jest. Push na `main` = produção
  (timer local publica em 2 min). Identidade "Comanda" (DESIGN.md).

## Abordagens consideradas

1. **Marcas como lojas novas** (uma `Store` por marca). Separaria tudo de
   graça, mas a cozinha, o CNPJ, o cardápio e a integração são um só; pedidos
   já caem na Agrião. Recusada pelo dono (17/12).
2. **Marca como etiqueta no pedido** (coluna `marca_id` no `StoreOrder`,
   gravada ao receber). Rápido de consultar, mas exige reprocessar histórico e
   mexer no recebimento do iFood/99, que está estável.
3. **Marca como cadastro + resolução na consulta (escolhida).** O pedido já
   guarda `metadata.ifood.merchant_id` e `metadata.99food.app_shop_id`. A
   consulta agrupa por loja + código (poucas linhas) e o Python mapeia código
   → marca. Vale para o histórico todo sem migrar dado, e trocar logo/cor/
   código reflete na hora.

## Como fica

### server2

**Modelo `MarcaDaLoja`** (`stores_marcas_da_loja`): `store` FK, `nome`, `logo`
(ImageField `stores/marcas/`), `cor` (#hex), `codigos` (JSON: lista de
códigos — merchant_id do iFood e app_shop_id do 99), `ordem`, timestamps.
Tirar uma marca da conta é escolha da TELA (seletor), não do cadastro. Pedido sem código de marca (site, PDV, WhatsApp, o
restaurante principal do iFood) cai na **própria loja** como marca
"principal": nome, logo e cor da loja — não precisa de linha.

**Modelo `MetaDoMes`** (`stores_metas_do_mes`): `dono` FK User, `store` FK
nulo, `marca` FK nulo, `mes` (dia 1), `faturamento` (decimal nulo), `pedidos`
(int nulo), `ticket_medio` (decimal nulo), `objetivo` (texto curto). Único por
(dono, store, marca, mes). `store` e `marca` nulos = meta do grupo. Meta do
grupo sem valor = soma das metas das lojas da seleção (ticket = Σfat ÷ Σped).

**Serviço `numeros_do_grupo(dono, lojas, janela)`** — usa
`pedidos_de_receita` + `valor_de_venda`, agrega por `store_id` e código
(`Coalesce` dos dois caminhos do metadata), mapeia para marca e devolve:
totais; por loja; por marca (com loja, logo, cor); `ritmo` (projeção do mês
quando a janela é o mês corrente: valor ÷ dias passados × dias do mês, com o
dia de hoje contado pela fração decorrida); metas do mês e progresso.

**Endpoints** (todos `IsAuthenticated`, só lojas do dono):
- `GET /api/v1/stores/grupo/numeros/?lojas=slug,slug&periodo=mes|hoje|7d|30d|…`
  (ou `start_date`/`end_date`). Sem `lojas` = todas as do dono.
- `GET/POST/PATCH/DELETE /api/v1/stores/marcas-do-delivery/` (`?store=`),
  logo em multipart; `GET .../sugestoes/?store=` devolve os códigos que a
  integração conhece (merchants da rede do iFood, `rede_99`) e ainda não têm
  marca, com o nome visto nos pedidos.
- `GET /api/v1/stores/metas/?mes=2026-12` e `PUT /api/v1/stores/metas/`
  (upsert de UMA meta: escopo + campo + valor). Validação: valores ≥ 0,
  loja/marca do próprio dono.

**Carga inicial** (comando `semear_marcas_do_delivery --loja agriao-comida-saudavel`):
cria as 9 marcas com os códigos já medidos (iFood `merchants_da_rede`, 99
`rede_99`) e as logos enviadas pelo dono; idempotente.

### Painel

- **Estado** `lojasDoGrupo: string[]` (slugs) no `rootStore`, persistido; vazio
  = todas. Só aparece para quem tem 2+ lojas como dono.
- **`SeletorDeLojas`**: chips com logo + popover com as lojas e, dentro de
  cada uma, as marcas (contagem/valor do período). Aplica na hora.
- **`PainelDoGrupo`** (Início, abaixo do "Seu dia" e das tarefas; e a aba nova
  `Relatórios › Lojas juntas` com período): KPIs (faturamento, pedidos, ticket
  médio, ritmo, meta), duas pizzas (loja / marca) com alternância faturamento
  ↔ pedidos usando o `DonutChart` existente com cores das marcas, tabela
  pedidos × faturamento, bloco de metas.
- **Bloco de metas sem formulário**: cada linha mostra "R$ 14.852 de
  **25.000**". O número da meta é um botão; ao tocar vira um campo no mesmo
  lugar, mesmo tamanho e fonte (Enter/fora salva, Esc desfaz), com atalhos
  "no ritmo", "+10%" e "mês passado". Ao confirmar, a barra e o % mudam na hora
  (react-query `onMutate`), a linha mostra um pontinho de "salvando" discreto;
  se o servidor recusar, volta ao valor anterior com animação e um aviso.
  Sem meta: a linha mostra só "Definir meta" no lugar do número.
- **Tela `Relatórios › Metas`** (`/metas`): mês com setas, objetivo por escopo
  (texto editável no lugar, mesmo padrão), as três metas do grupo e da loja/
  marca escolhida na coluna, tabelas por loja e por marca com o mesmo número
  clicável.
- **Tela `Configurações › Marcas do delivery`** (`/stores/:loja/marcas-do-delivery`):
  cartões com logo, cor e os apps ligados; painel lateral para editar (logo,
  nome, cor — sugerida da logo —, códigos). Botão que
  traz as sugestões da integração.

## Decidido por mim (o dono pode corrigir)

- Ivoneth veio com 2 logos (Congelados e Banqueteria). Fica UMA marca (a loja),
  com a logo de Congelados; se ele quiser separar, cadastra a 2ª marca quando
  houver um código de app que a distinga.
- Las Quecas entra cadastrada sem código (nenhum pedido visto); aparece
  "nenhum app ligado" até ele ligar.
- Cor padrão da marca: tirada da logo na carga inicial (valores fixos medidos
  à mão nas imagens); a tela permite trocar.
- Meta do grupo sem valor próprio = soma das lojas selecionadas.
- Código de app que não bate com nenhuma marca cadastrada (marca nova, ainda
  sem cadastro) cai na loja (marca principal): a pizza por marca SEMPRE soma o
  total da loja. O merchant principal do iFood não vira marca.
- Um código pertence a uma marca só, dentro das lojas do dono (validação no
  salvar).
- Aninhamento das metas: meta da loja = a loja inteira (marcas dentro). Meta da
  marca = só os pedidos com o código dela. A soma de reserva do grupo usa só as
  metas das LOJAS, nunca as das marcas (senão conta duas vezes).
- Ritmo: só quando a janela é o mês corrente. Pedidos e faturamento projetam
  igual (valor ÷ dias decorridos × dias do mês, hoje contado pela fração do
  relógio); ticket no ritmo = ticket atual (é razão). Fora do mês, sem ritmo.
- O bloco de metas compara SEMPRE com o mês corrente, qualquer que seja o
  período escolhido no painel (as metas são do mês).
- Seleção parcial (ex.: 2 de 4 lojas): a meta mostrada é a soma das metas
  daquelas lojas e não é editável ali; a meta própria do grupo só aparece e só
  se edita com todas as lojas marcadas (e na tela Metas).
- Apagar a meta = mandar `null` (volta "Definir meta"). Meta tem de ser > 0.
- Grupo, seletor e metas são do DONO (`owner_id` = usuário). Equipe não vê; se
  só existe 1 loja do dono, nada aparece.
- Carga inicial: logos em `~/WORK/docs/grupo-e-metas-2026-12-17/logos/`
  (copiadas para `server2/apps/stores/management/commands/marcas_do_delivery/`),
  cores medidas nas logos: Santa Parmê #8E1111, Escondidão #1C1917, Estro
  #E07B39, Pasta 2 Go #1E4D2B, GoPoke #FF5C6A, MK Salgados #4A2511, Leve com
  Sabor #0F3D1C, Las Quecas #F4D90B, Agrião (loja) #0F6B1E. Códigos: iFood
  `merchants_da_rede` da integração da Agrião + `rede_99` da loja; GoPoke só
  no 99; Las Quecas sem código.

## Fica para quem constrói

Nomes internos, divisão de componentes, formato exato do JSON, cache (o
endpoint do grupo pode usar cache de 60 s por dono+seleção+janela), testes
(TDD: serviço de números com pedidos de várias lojas/marcas/canais, isolamento
por dono, upsert de meta, otimista com rollback no painel).
