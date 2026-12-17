# Lojas juntas, marcas do delivery e metas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O dono escolhe várias lojas dele e vê, no Início e em Relatórios, os números somados com pizza por loja e por marca (marcas do iFood/99 dentro da Agrião), pedidos × faturamento e metas do mês editáveis no próprio número.

**Architecture:** server2 ganha dois modelos (`MarcaDaLoja`, `MetaDoMes`), um serviço que agrega receita pela régua única `apps/stores/metrics` agrupando por loja + código de app (`metadata.ifood.merchant_id` / `metadata.99food.app_shop_id`) e mapeia código → marca em Python, e endpoints REST só do dono. O painel ganha estado de seleção persistido, um serviço + hooks react-query (meta com atualização otimista e rollback) e componentes reutilizados em Início, `Relatórios › Lojas juntas`, `Relatórios › Metas` e `Configurações › Marcas do delivery`.

**Tech Stack:** Django 4 + DRF + Postgres (server2, branch `development`); React 18 + TypeScript + react-query 5 + zustand 4 + Tailwind + jest/RTL (pastita-dash, branch `main`).

**Spec:** `pastita-dash/docs/superpowers/specs/2026-12-17-grupo-marcas-metas-design.md` (leia junto). Desenho aprovado: https://claude.ai/artifact/YYJ7HeDEjrJbLg4vxJi1LU

## Global Constraints

- Dinheiro só pela régua: `pedidos_de_receita()` + `soma_de_venda()`/`valor_de_venda()` de `apps/stores/metrics` (pago, não cancelado/estornado/falho, não teste; venda = total − frete + desconto do app; dia = `created_at` no fuso). Nunca `total` cru.
- Escopo = lojas com `owner_id == request.user.id` e `status='active'`. Nada de equipe, nada de loja alheia. Slug pedido que não é do dono é ignorado (não 403 no painel todo).
- Marca pelo CÓDIGO, nunca pelo nome. Pedido sem código, com o merchant principal do iFood, ou com código sem marca cadastrada → bucket da loja, chave `loja:<slug>`. Marca real → chave `marca:<id>`.
- Meta > 0; `null` apaga. Meta do grupo = `store` e `marca` nulos. Reserva do grupo = Σ metas das LOJAS selecionadas (ticket = Σfat ÷ Σped), nunca das marcas.
- Ritmo só na janela do mês corrente e só a partir de 1 dia decorrido; `projecao = valor ÷ dias_decorridos × dias_do_mes`, com `dias_decorridos = (agora − início do mês) em dias (fração)`; ticket no ritmo = ticket atual.
- Painel: identidade "Comanda" (`pastita-dash/DESIGN.md`): um botão preto por tela, número grande condensado com "R$" pequeno cinza, sem texto explicativo, sem a palavra "acessibilidade" na tela. Navegação só em `src/components/layout/navSections.tsx`. Página nova usa `PageShell`. Lista usa `estadoDaLista`.
- Kero-Kero não é tema; `teste-ifood` só entra se estiver ativa e for do dono (não filtrar por slug no código).
- Testes server2 com banco próprio (`TEST_DB_HOST`, ver memória `feedback_suite_server2_banco_unico`); jest do dash só os arquivos afetados, `--maxWorkers=1`.

## Review Focus

1. Mês com loja sem pedido nenhum no período → pizza pula fatia zero, ticket mostra "—" (sem divisão por zero) — Task 2 e Task 9.
2. Seleção salva no navegador com slug que deixou de ser do dono (loja desativada) → é ignorado, o resto aparece — Task 3 e Task 8.
3. Dia 1 do mês, 00h30 → ritmo não explode (sem ritmo antes de 1 dia decorrido) — Task 2.
4. Dono digita "25 mil", "25.000,50" ou letras na meta → pt-BR aceito, inválido não envia e o campo continua aberto — Task 10.
5. Painel publicado antes do servidor (endpoint 404) ou dono com 1 loja → bloco do grupo some sem toast de erro — Task 7 e Task 11.

---

## Parte A — server2 (`/home/graco/WORK/server2`, branch `development`)

Rodar testes (banco próprio; suba uma vez):

```bash
docker run -d --name pastita_test_db_grupo --network sdd_test_net -e POSTGRES_USER=test -e POSTGRES_PASSWORD=test -e POSTGRES_DB=test postgres:15-alpine
T() { docker run --rm --network sdd_test_net -v "$PWD:/app" -w /app --entrypoint /opt/venv/bin/python \
  -e DJANGO_SETTINGS_MODULE=config.settings.test --env-file .env -e TEST_DB_HOST=pastita_test_db_grupo \
  pastita_backend:latest -m pytest "$@" -q --no-header -p no:randomly; }
```

### Task 1: Modelos `MarcaDaLoja` e `MetaDoMes`

**Files:**
- Create: `apps/stores/models/grupo.py`
- Modify: `apps/stores/models/__init__.py` (exportar os dois)
- Create: `apps/stores/migrations/0117_marcas_e_metas.py` (via `makemigrations stores -n marcas_e_metas` no container descartável)
- Test: `apps/stores/tests/test_grupo_modelos.py`

**Interfaces:**
- Produces: `MarcaDaLoja(store FK Store related_name='marcas_do_delivery', nome CharField(80), logo ImageField(upload_to='stores/marcas/', null, blank), cor CharField(7, default='#7D6225'), codigos JSONField(default=list), ordem PositiveIntegerField(default=0), created_at, updated_at)`, `db_table='stores_marcas_da_loja'`, `ordering=('ordem','nome')`, método `logo_url() -> str` (via `build_absolute_media_url`, `''` sem logo), `chave` property → `f'marca:{self.pk}'`.
- Produces: `MetaDoMes(dono FK User, store FK Store null, marca FK MarcaDaLoja null on_delete CASCADE, mes DateField, faturamento Decimal(12,2) null, pedidos PositiveIntegerField null, ticket_medio Decimal(10,2) null, objetivo CharField(140, blank), updated_at)`, `db_table='stores_metas_do_mes'`, `UniqueConstraint(fields=['dono','store','marca','mes'], name='meta_unica_por_escopo', nulls_distinct=False)`.

- [ ] **Step 1: Write the failing tests** — `test_meta_do_grupo_e_unica_por_mes` (2ª `MetaDoMes(dono, store=None, marca=None, mes=2026-12-01)` → `IntegrityError`); `test_logo_url_vazia_sem_logo` (`== ''`); `test_chave_da_marca` (`== f'marca:{m.pk}'`).
- [ ] **Step 2: Run** `T apps/stores/tests/test_grupo_modelos.py` → FAIL (import).
- [ ] **Step 3: Implement models + migration.** `nulls_distinct=False` exige Django ≥ 4.1/PG15; se o Django do projeto não aceitar, use dois `UniqueConstraint` condicionais (`condition=Q(store__isnull=True, marca__isnull=True)` em `(dono, mes)`; e os outros dois escopos).
- [ ] **Step 4: Run** → PASS. Também `T apps/stores/tests/test_minhas_marcas.py` (vizinho) → PASS.
- [ ] **Step 5: Commit** `feat(grupo): modelos de marca do delivery e meta do mês`

### Task 2: Serviço `numeros_do_grupo`

**Files:**
- Create: `apps/stores/services/grupo.py`
- Test: `apps/stores/tests/test_numeros_do_grupo.py`

**Interfaces:**
- Consumes: Task 1; `apps.stores.metrics` (`pedidos_de_receita`, `valor_de_venda`, `Janela`, `mes_corrente`, `agora_local`).
- Produces:
  - `lojas_do_grupo(user) -> QuerySet[Store]` (dono, ativas, ordem por nome).
  - `chave_do_pedido(store, source, metadata, mapa: dict[str,str]) -> str` — mapa = código.lower() → chave de marca da loja.
  - `ritmo(valor: Decimal|int, janela: Janela, agora: datetime) -> Decimal|None`.
  - `numeros_do_grupo(user, slugs: list[str]|None, janela: Janela, marcas_fora: list[str]|None = None, agora: datetime|None = None) -> dict` com o formato:

```json
{"grupo": true, "janela": {"inicio": "2026-12-01", "fim": "2026-12-17", "mes_corrente": true},
 "lojas_disponiveis": [{"slug","nome","logo_url","cor","marcas":[{"chave","nome","logo_url","cor"}]}],
 "lojas": ["agriao-comida-saudavel", "..."],
 "totais": {"faturamento": "32497.00", "pedidos": 369, "ticket_medio": "88.07", "ritmo_faturamento": "61091.00"|null, "ritmo_pedidos": 694|null},
 "por_loja": [{"slug","nome","logo_url","cor","faturamento","pedidos","ticket_medio"|null}],
 "por_marca": [{"chave","loja","nome","logo_url","cor","faturamento","pedidos","ticket_medio"|null}],
 "metas": {"mes": "2026-12-01", "grupo": {...}, "lojas": {"<slug>": {...}}, "marcas": {"marca:<id>": {...}}}}
```
  Cada meta: `{"faturamento","pedidos","ticket_medio","objetivo","feito_faturamento","feito_pedidos","feito_ticket","ritmo_faturamento","ritmo_pedidos","propria": bool}`; `metas` SEMPRE do mês corrente (independe de `janela`). `grupo.propria=false` e valores = Σ lojas selecionadas quando não há meta própria ou quando a seleção não é o grupo inteiro. `grupo: false` (resto vazio) quando o dono tem < 2 lojas.

- [ ] **Step 1: Write the failing tests** (factory local: dono, 3 lojas do dono + 1 alheia; pedidos via `StoreOrder.objects.create(..., payment_status='paid', status='delivered', source=..., metadata=...)`; marca Santa Parmê com `codigos=['ifood-sp','99-sp']`):
  - `test_soma_por_loja_e_marca_pela_regua` — pedido iFood merchant `ifood-sp` total 50 frete 5 + pedido 99 `app_shop_id='99-sp'` total 30 → marca Santa Parmê faturamento `75.00`, pedidos 2; pedido site 40 → `loja:agriao` 40; cancelado e `metadata.is_test` fora; loja alheia nunca aparece.
  - `test_codigo_sem_cadastro_cai_na_loja` — merchant `ifood-novo` → chave `loja:agriao`; Σ por_marca da loja == por_loja.
  - `test_marcas_fora_saem_dos_totais` — `marcas_fora=['marca:<sp>']` → totais e por_loja sem os 75.
  - `test_ticket_sem_pedido_e_none` — loja sem pedido: `ticket_medio is None`, `pedidos == 0`.
  - `test_ritmo` — janela 1–17/12, agora 17/12 12:00 (16,5 dias), valor 1650 → `3100.00`; agora 01/12 00:30 → `None`; janela de 7 dias → `None`.
  - `test_meta_do_grupo_soma_lojas_quando_nao_tem_propria` — metas 25000 e 13000 → grupo faturamento `38000`, `propria False`; com meta própria 60000 e todas as lojas → 60000, `propria True`; seleção parcial → soma, `propria False`.
  - `test_slug_alheio_ignorado` — `slugs=['alheia','ce']` → `lojas == ['ce']`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Uma consulta: `pedidos_de_receita(inicio, fim).filter(store__in=lojas).annotate(venda=valor_de_venda(), cod=Coalesce(KeyTextTransform('merchant_id', KeyTextTransform('ifood','metadata')), KeyTextTransform('app_shop_id', KeyTextTransform('99food','metadata')), Value(''))).values('store_id','cod').annotate(fat=Sum('venda'), n=Count('id'))`; mapear em Python. Merchant principal do iFood (`StoreIfoodIntegration.merchant_id`) e `app_shop_id(store)` nunca estão no mapa → caem na loja. Cor da loja = `store.primary_color` (se `#000000`, `#7D6225`). Metas: uma consulta `MetaDoMes.objects.filter(dono=user, mes=primeiro_dia)` + feito do mês via a mesma agregação com `mes_corrente()`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(grupo): números do grupo por loja e marca pela régua única`

### Task 3: Endpoint `GET /api/v1/stores/grupo/numeros/`

**Files:**
- Create: `apps/stores/api/grupo_views.py`
- Modify: `apps/stores/urls.py` (perto de `minhas-marcas/`, linha ~569)
- Test: `apps/stores/tests/test_grupo_api.py`

**Interfaces:**
- Consumes: Task 2; `BaseExportView.get_date_range` (mesmos `period`/`start_date`/`end_date`: `hoje`,`ontem`,`7d`,`30d`,`90d`,`mes`; padrão `mes`).
- Produces: `GET grupo/numeros/?lojas=a,b&marcas_fora=marca:1,loja:b&period=mes` → JSON da Task 2. `IsAuthenticated`; usuário sem loja própria → 200 `{"grupo": false}`. Cache 60 s por (user, lojas, marcas_fora, janela) com `django.core.cache`; Tasks 4 e 5 apagam pela chave-prefixo do dono (`grupo:<user_id>:*` via versão: `cache.incr` de `grupo:versao:<user_id>`).

- [ ] **Step 1: Failing tests** — `test_anonimo_401`; `test_dono_com_uma_loja_grupo_false`; `test_periodo_7d_sem_ritmo`; `test_lojas_alheias_ignoradas`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(grupo): endpoint dos números do grupo`

### Task 4: Marcas do delivery — CRUD e sugestões

**Files:**
- Create: `apps/stores/services/marcas_do_delivery.py`, `apps/stores/api/marcas_do_delivery_views.py`
- Modify: `apps/stores/urls.py`
- Test: `apps/stores/tests/test_marcas_do_delivery.py`

**Interfaces:**
- Produces:
  - `GET marcas-do-delivery/?store=<slug>` → `{"loja": {...como lojas_disponiveis}, "marcas": [{"id","chave","nome","logo_url","cor","codigos","ordem","apps": [{"app":"ifood"|"99","codigo","nome_visto"}]}]}`. `nome_visto` = último `metadata.<source>.marca` dos pedidos com aquele código (uma consulta `DISTINCT ON`).
  - `POST` (multipart ou JSON: `nome`, `cor`, `codigos` JSON-string ou lista, `logo` arquivo, `ordem`) → 201 marca; `PATCH marcas-do-delivery/<id>/` mesmos campos; `DELETE` → 204.
  - `GET marcas-do-delivery/sugestoes/?store=` → `[{"app","codigo","nome"}]` = `merchants_da_rede` do iFood (`{"id","nome"}`) + `store.metadata['rede_99']` (nome visto nos pedidos ou `''`) sem marca cadastrada.
  - Serviço: `validar_codigos(dono, codigos: list[str], marca_id: int|None) -> list[str]` (strip, lower-insensível, sem vazio, ≤ 20; código já usado por outra marca de qualquer loja do dono → `MarcasErro('Esse código já é da marca X')`); `cor` deve casar `^#[0-9A-Fa-f]{6}$`; logo ≤ 2 MB, png/jpg/webp.
  - Toda escrita invalida o cache do grupo do dono (Task 3).
- [ ] **Step 1: Failing tests** — `test_lista_as_marcas_com_nome_visto`; `test_cria_com_logo_multipart` (SimpleUploadedFile png 1×1 → `logo_url` termina em `.png`); `test_codigo_repetido_400`; `test_loja_alheia_404`; `test_equipe_403` (usuário com `user_can_access_store` mas não dono); `test_sugestoes_tiram_codigos_ja_cadastrados`; `test_cor_invalida_400`.
- [ ] **Step 2–4:** Run FAIL → implement (`MultiPartParser, FormParser, JSONParser`) → PASS.
- [ ] **Step 5: Commit** `feat(grupo): cadastro das marcas do delivery`

### Task 5: Metas — GET do mês e PUT de uma meta

**Files:**
- Create: `apps/stores/api/metas_views.py` (+ funções em `services/grupo.py`: `salvar_meta(user, escopo: dict, campo: str, valor) -> MetaDoMes|None`)
- Modify: `apps/stores/urls.py`
- Test: `apps/stores/tests/test_metas_api.py`

**Interfaces:**
- Produces: `GET metas/?mes=2026-12` → `metas` da Task 2 (todas as lojas do dono e as marcas delas, mês pedido). `PUT metas/` body `{"mes":"2026-12","loja": slug|null,"marca": "marca:<id>"|null,"campo":"faturamento"|"pedidos"|"ticket_medio"|"objetivo","valor": number|string|null}` → 200 com a meta do escopo no formato da Task 2. `valor null` zera o campo; linha sem nenhum campo e sem objetivo é apagada. Valor ≤ 0 → 400. Marca de outra loja que não a `loja` → 400.
- [ ] **Step 1: Failing tests** — `test_upsert_cria_e_altera`; `test_null_apaga_e_remove_linha_vazia`; `test_zero_400`; `test_loja_alheia_400`; `test_marca_de_outra_loja_400`; `test_salvar_meta_invalida_o_cache` (GET numeros → PUT → GET numeros mostra a meta nova).
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(grupo): metas do mês por grupo, loja e marca`

### Task 6: Carga inicial das marcas da Agrião

**Files:**
- Create: `apps/stores/management/commands/semear_marcas_do_delivery.py`
- Create: `apps/stores/management/commands/marcas_do_delivery/*.jpg` (copiar de `~/WORK/docs/grupo-e-metas-2026-12-17/logos/`: santa-parme, escondidao, estro-delivery, pasta-2-go, gopoke, mk-salgados, leve-com-sabor, las-quecas)
- Test: `apps/stores/tests/test_semear_marcas.py`

**Interfaces:**
- Produces: `manage.py semear_marcas_do_delivery --loja <slug> [--dry-run]`. Tabela fixa no comando: nome, arquivo, cor (spec, seção "Decidido por mim") e códigos = ids do iFood casados pelo nome normalizado em `merchants_da_rede` (`Mk Salgados` ≈ `MK Salgados`) + ids do 99 da tabela abaixo. Idempotente por (loja, nome): só preenche o que falta, nunca sobrescreve logo/cor/código editado.

| Marca | 99 app_shop_id |
|---|---|
| Pasta 2 Go | 5764616356784507278 |
| Escondidão | 5764616371909166230 |
| Estro Delivery | 5764616372601227629 |
| MK Salgados | 5764616419778758979 |
| Leve com Sabor | 5764616500506528115 |
| Santa Parmê | 5764616521264138598 |
| GoPoke | 5764616574519216512 |
| Las Quecas | — |

- [ ] **Step 1: Failing tests** — `test_cria_as_8_com_codigos` (loja com integração iFood `merchants_da_rede` de 2 marcas → Santa Parmê tem `[ifood_id, '5764616521264138598']`); `test_rodar_duas_vezes_nao_duplica_nem_sobrescreve` (muda cor entre as rodadas → cor mantida).
- [ ] **Step 2–4:** FAIL → implement → PASS. Depois: `T apps/stores/tests/ apps/core/tests/ -x` (suíte do app) → PASS.
- [ ] **Step 5: Commit** `feat(grupo): comando que semeia as marcas do delivery` e `git push origin development` (backup). **Deploy é do dono** (`deploy_server2.sh --subir`); depois do deploy: `docker exec pastita_web python manage.py semear_marcas_do_delivery --loja agriao-comida-saudavel` e conferir `GET grupo/numeros/` com o token do dono contra a soma do relatório de Vendas de cada loja no mês (têm de bater).

---

## Parte B — pastita-dash (`/home/graco/WORK/pastita-dash`, branch `main`)

Rodar: `npx jest <arquivos> --maxWorkers=1`, `npx tsc --noEmit`, `npx eslint <arquivos>`. Não tocar `src/utils/variaveisDeMensagem*` (outra sessão).

### Task 7: Serviço, tipos e hooks do grupo (com meta otimista)

**Files:**
- Create: `src/services/grupo.ts`, `src/hooks/queries/useGrupo.ts`
- Test: `src/hooks/queries/__tests__/useGrupo.test.tsx`

**Interfaces:**
- Produces (`src/services/grupo.ts`): tipos `NumerosDoGrupo`, `LojaDoGrupo`, `MarcaDoGrupo`, `LinhaDeNumeros`, `MetaDoEscopo`, `MarcaDoDelivery`, `Escopo = { loja: string|null; marca: string|null }`, `CampoDaMeta = 'faturamento'|'pedidos'|'ticket_medio'|'objetivo'`; funções `getNumerosDoGrupo({lojas, marcasFora, period}) `, `getMetas(mes)`, `salvarMeta({mes, ...escopo, campo, valor})`, `listarMarcasDoDelivery(loja)`, `sugestoesDeMarcas(loja)`, `criarMarca(loja, FormData)`, `editarMarca(id, FormData)`, `apagarMarca(id)`. Números chegam como string decimal; converter para `number` no serviço.
- Produces (`useGrupo.ts`): `chaveDosNumeros(params)` = `['grupo','numeros', lojas.join(','), marcasFora.join(','), period]`; `useNumerosDoGrupo(params)` (staleTime 60 s, `retry: false`; 404 ⇒ `data = { grupo: false }`); `useSalvarMeta()` — `onMutate`: `cancelQueries(['grupo'])`, aplica o valor novo em TODO cache `['grupo','numeros',…]` e `['grupo','metas',mes]` (recalcula `grupo` quando `propria=false` = Σ lojas), devolve snapshots; `onError`: restaura snapshots + `toast.error`; `onSettled`: `invalidateQueries(['grupo'])`.
- [ ] **Step 1: Failing tests** — `aplica a meta na hora e mantém depois do sucesso`; `volta ao valor anterior quando o servidor recusa` (toast chamado); `404 vira grupo false sem toast`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(grupo): serviço e hooks dos números e metas do grupo`

### Task 8: Seleção de lojas — estado e `SeletorDeLojas`

**Files:**
- Modify: `src/stores/rootStore.ts` (estado novo, persistido em `localStorage` chave `painel:lojas-do-grupo`)
- Create: `src/components/grupo/SeletorDeLojas.tsx`
- Test: `src/components/grupo/__tests__/SeletorDeLojas.test.tsx`

**Interfaces:**
- Produces: `rootStore` → `lojasDoGrupo: string[]` (vazio = todas), `marcasFora: string[]`, `setLojasDoGrupo(slugs)`, `alternarMarca(chave)`. Helper puro `selecaoValida(disponiveis: LojaDoGrupo[], lojas: string[]): string[]` (remove slug desconhecido; vazio ⇒ todas).
- Produces: `<SeletorDeLojas disponiveis={LojaDoGrupo[]} numeros?={NumerosDoGrupo} />` — chips (logo 32, nome, ✓; desmarcada tracejada) + botão "Trocar" que abre popover (desktop) / gaveta (celular) com checkboxes de loja e, aninhadas, das marcas (valor do período ao lado; "sem venda" quando 0); atalhos "Todas" e "Só a loja aberta". Aplica ao marcar (sem botão Aplicar). Não deixa desmarcar a última loja.
- [ ] **Step 1: Failing tests** — `marca e desmarca loja grava no store`; `não desmarca a última loja`; `slug desconhecido some da seleção`; `desmarcar marca vai para marcasFora`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(grupo): seletor de lojas e marcas`

### Task 9: `PainelDoGrupo` — KPIs, pizzas e pedidos × faturamento

**Files:**
- Modify: `src/components/reports/DonutChart.tsx` (`DonutSlice` ganha `cor?: string`; usa `cor ?? CORES[i]`; contrato atual intacto)
- Create: `src/components/grupo/PainelDoGrupo.tsx`, `src/components/grupo/leituraDoGrupo.ts`
- Test: `src/components/grupo/__tests__/PainelDoGrupo.test.tsx`, `src/components/grupo/__tests__/leituraDoGrupo.test.ts`

**Interfaces:**
- Consumes: Tasks 7, 8, 10 (`BlocoDeMetas`).
- Produces: `<PainelDoGrupo period: string titulo?: string mostrarMetas?: boolean />` — busca com `useNumerosDoGrupo` (seleção do rootStore). Some (render `null`) com `grupo === false`. Ordem: `SeletorDeLojas`; `KpiGrid` (Faturamento, Pedidos, Ticket médio, No ritmo [só mês corrente], Meta do mês [% do grupo]); alternância Faturamento | Pedidos (estado local) e duas `DonutChart` com `cor` de cada loja/marca e legenda com logo; tabela `Tabela` com Marca, Loja, Pedidos, Faturamento, Ticket médio e as duas barrinhas (% pedidos cinza `#8E8E96`, % faturamento ouro `#7D6225`), rodapé "Grupo". Acima da tabela, até 2 frases de leitura (`leituraDoGrupo`).
- Produces (`leituraDoGrupo.ts`): `frasesDoGrupo(n: NumerosDoGrupo): string[]` — loja com maior (pct_fat − pct_ped) ≥ 20 pp → `"Ivoneth: 5% dos pedidos, 46% do faturamento"`; a de menor diferença ≤ −20 pp → mesma forma; ticket do grupo sem a loja de maior ticket quando ela tem ticket ≥ 3× o do grupo → `"Ticket do grupo sem a Ivoneth: R$ 50,56"`. Percentuais arredondados.
- [ ] **Step 1: Failing tests** — leitura: com os números de 1–17/12 do spec gera as 3 frases; sem desequilíbrio → `[]`. Painel: `mostra as duas pizzas e troca para pedidos` (legenda passa de "R$ 14.852" para "20"); `ticket "—" para loja sem pedido`; `some com grupo false`.
- [ ] **Step 2–4:** FAIL → implement → PASS (+ `DonutChart.contrato.test.tsx` continua PASS).
- [ ] **Step 5: Commit** `feat(grupo): painel do grupo com pizzas por loja e por marca`

### Task 10: Meta editável no número (`MetaEditavel`) e `BlocoDeMetas`

**Files:**
- Create: `src/components/grupo/MetaEditavel.tsx`, `src/components/grupo/BlocoDeMetas.tsx`, `src/components/grupo/numeroBr.ts`
- Test: `src/components/grupo/__tests__/MetaEditavel.test.tsx`, `src/components/grupo/__tests__/numeroBr.test.ts`

**Interfaces:**
- Produces: `lerNumeroBr(texto: string): number|null` — aceita `25000`, `25.000`, `25.000,50`, `R$ 25.000`, `25 mil`, `25k`, `1,5 mil`; vazio → `null`; lixo → `NaN`.
- Produces: `<MetaEditavel valor: number|null formato: 'dinheiro'|'inteiro' sugestoes?: {rotulo: string; valor: number}[] editavel?: boolean onSalvar(v: number|null): void rotulo: string />` — mostra o número como `<button>` (mesma fonte do número ao lado, sublinhado pontilhado ao passar o mouse, sem caixa); sem valor mostra "Definir meta". Toque → vira `<input inputMode="decimal">` no MESMO lugar e tamanho, já selecionado, com até 2 sugestões em chips logo abaixo ("No ritmo", "+10%"). Enter/blur salva; Esc volta; `NaN` → treme (classe `animate-[tremer]`), não chama `onSalvar`, campo segue aberto. `editavel=false` → texto puro.
- Produces: `<BlocoDeMetas metas: NumerosDoGrupo['metas'] lojas: LojaDoGrupo[] selecaoCompleta: boolean />` — uma linha por escopo (Grupo + cada loja selecionada): nome/logo, barra (`transition-[width] duration-500`, cor folha `#1B7045` se ritmo ≥ meta, âmbar `#A14E0B` se ≥ 90%, tomate `#C02E22` abaixo), marcador "hoje" na fração do mês, texto "R$ 14.852 de [25.000]" com o `[25.000]` = `MetaEditavel`, e "no ritmo: R$ 27,9 mil" ou "faltam R$ 1.619". Pontinho pulsante discreto enquanto `useSalvarMeta` está pendente naquela linha. Grupo só editável com `selecaoCompleta`. Sugestões: ritmo do escopo (quando houver) e +10% da meta atual (quando houver).
- [ ] **Step 1: Failing tests** — `lerNumeroBr` com as 7 formas + lixo; `clica no número, digita 30 mil e Enter: a barra anda na hora` (mock do mutate; `style.width` muda antes de resolver); `Esc não salva`; `texto inválido não envia e mantém aberto`; `sem meta mostra Definir meta`; `grupo com seleção parcial não é botão`; `erro do servidor volta a barra` (via hook real da Task 7 com api mockada rejeitando).
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(grupo): meta editável no próprio número, otimista`

### Task 11: Início e `Relatórios › Lojas juntas`

**Files:**
- Modify: `src/pages/dashboard/DashboardPage.tsx` (entre a grade "Para fazer agora / Próximos / Chame hoje" e a coluna de Vigias: `<PainelDoGrupo period="mes" />`)
- Modify: `src/pages/reports/AnalyticsPage.tsx` (relatório `grupo`: `PeriodChips` existente + `<PainelDoGrupo period={periodo} />`)
- Modify: `src/components/layout/navSections.tsx` (Relatórios: `{ name: 'Lojas juntas', href: '/analytics/grupo', icon: ChartPieIcon, tambem: ['grupo','marcas','pizza'] }` logo após "Visão geral")
- Test: `src/pages/dashboard/__tests__/DashboardPage.grupo.test.tsx`, ajuste no teste da navegação que lista os itens de Relatórios

**Interfaces:** Consumes Task 9.
- [ ] **Step 1: Failing tests** — `Início mostra o painel do grupo quando o dono tem 2+ lojas`; `Início não mostra nada e não avisa erro quando a API devolve 404`; `menu Relatórios tem Lojas juntas`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(grupo): lojas juntas no Início e em Relatórios`

### Task 12: Tela `Relatórios › Metas`

**Files:**
- Create: `src/pages/metas/MetasPage.tsx`
- Modify: `src/App.tsx` (rota `metas`, lazy), `navSections.tsx` (Relatórios: `{ name: 'Metas', href: '/metas', icon: FlagIcon, tambem: ['okr','objetivo','meta do mês'] }`)
- Test: `src/pages/metas/__tests__/MetasPage.test.tsx`

**Interfaces:** Consumes Tasks 7, 10.
- Produces: `PageShell titulo="Metas"` com mês (setas ‹ ›, `?mes=AAAA-MM`), coluna de escopos (Grupo, lojas, marcas da loja com marcas — % feito ao lado, cor pela situação), e o escopo aberto: objetivo como texto editável no lugar (mesmo padrão: botão → input; vazio mostra "Escrever objetivo"), três cartões (Faturamento, Pedidos, Ticket médio) com número grande, `MetaEditavel` no "de X", barra e ritmo; abaixo, `BlocoDeMetas`-tabela por loja e, se a loja tiver marcas, por marca. Sem botão "Salvar" (cada edição salva sozinha).
- [ ] **Step 1: Failing tests** — `trocar de mês busca o mês novo`; `escrever objetivo salva com campo objetivo`; `escolher Agrião na coluna mostra as marcas dela`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(grupo): tela de metas do mês`

### Task 13: Tela `Configurações › Marcas do delivery`

**Files:**
- Create: `src/pages/stores/MarcasDoDeliveryPage.tsx`
- Modify: `src/App.tsx` (rota `stores/:storeId/marcas-do-delivery`), `navSections.tsx` (Configurações, após "Aparência da loja": `{ name: 'Marcas do delivery', href: storeHref('marcas-do-delivery'), icon: SwatchIcon, tambem: ['ifood','99','santa parmê','marca','logo'] }`)
- Test: `src/pages/stores/__tests__/MarcasDoDeliveryPage.test.tsx`

**Interfaces:** Consumes Task 7.
- Produces: grade de cartões (logo 56, nome, bolinha da cor, chips "iFood <nome visto>" / "99 <nome visto>", venda do mês; "nenhum app ligado" em âmbar quando sem código); cartão escolhido abre painel lateral (celular: embaixo) com logo 96 + "Trocar logo" (input file oculto), Nome, Cor (6 amostras + a atual), Códigos nos apps (lista com app e nome visto, remover; adicionar a partir de `sugestoesDeMarcas` em chips "＋ Pasta 2 Go (99)"), Salvar (preto) e Apagar (contorno, confirma). Edição otimista na grade (cartão muda na hora; rollback no erro). `estadoDaLista` para carregar/falhou/vazio.
- [ ] **Step 1: Failing tests** — `lista as marcas com os apps`; `salvar manda FormData com logo`; `sugestão vira código ao tocar`; `erro do servidor volta o cartão e avisa`; `vazio mostra EmptyState com as sugestões`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(grupo): cadastro das marcas do delivery no painel`

### Task 14: Prévia, ordem de subida e fechamento

- [ ] **Step 1:** `npx tsc --noEmit` exit 0; jest de `src/components/grupo src/hooks/queries/__tests__/useGrupo.test.tsx src/pages/metas src/pages/stores/__tests__/MarcasDoDeliveryPage.test.tsx src/pages/dashboard src/components/layout src/components/reports` → PASS; eslint nos arquivos novos sem erro.
- [ ] **Step 2:** Prévia para o dono: `bash ~/WORK/vitrine/previa.sh` (gui.pastita.com.br/absproxy/5193/) com o painel apontando para a API de produção depois do deploy do server2.
- [ ] **Step 3:** Ordem: server2 commitado e pushado → dono roda `deploy_server2.sh --subir` → `semear_marcas_do_delivery` → conferir números contra Vendas → dono aprova a prévia → push da `main` do pastita-dash (= produção).
- [ ] **Step 4:** Atualizar memória `project_grupo_marcas_metas_dez17.md` e o rodapé NO AR / ESPERANDO VOCÊ / SÓ NO PC.
