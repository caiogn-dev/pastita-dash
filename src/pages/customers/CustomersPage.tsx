import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  ArrowPathIcon,
  PhoneIcon,
  UserGroupIcon,
  ChatBubbleLeftRightIcon,
  BuildingOffice2Icon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { PageLoading } from '../../components/common';
import {
  Button, Badge, RowActions,
  PageShell, KpiGrid, InsightList, Tabela, SearchInput, PeriodChips,
  FalhaAoCarregar, SeloDeEstado,
  estadoDeCliente,
} from '../../components/ui';
import { insightsDeClientes } from './insightsDeClientes';
import { abasDeSegmento, regraDoSegmento, segmentoDaUrl, type Segmento } from './abasDeSegmento';
import { ritmoDoCliente, rotuloDePerfil } from './rotulosDeCrm';
import { getErrorMessage } from '../../services';
import { StoreCustomer, StoreCustomerAddress, deleteCustomer, excluirEnderecoDoCliente, exportarClientes, getCustomer } from '../../services/storesApi';
import { downloadBlob } from '../../services/reports';
import { useStore, useDebounce } from '../../hooks';
import { useCustomers } from '../../hooks/queries/useCustomers';
import { useCustomerStats } from '../../hooks/queries/useCustomerStats';
import { useConfirm } from '../../hooks/useConfirm';
import { getAvatarColor, getInitials } from '../../utils/avatar';
import { publicEmail } from '../../utils/internalEmail';
import { buscaInicialDaUrl } from './buscaPelaUrl';
import { segmentoPorTelefone } from './segmentoDoCliente';
import { useAnalyticsReport } from '../../hooks/queries/useReports';
import type { RfmReport, DateRange } from '../../services/reports';
import { useSaldoDoCliente } from '../../hooks/queries/useSaldoDoCliente';
import { OrderDetailModal } from '../../components/orders/OrderDetailModal';
import { formatCurrency, formatPhone } from '../../utils/formatters';
import { formatarDocumento } from '../../utils/documento';
import { complementoDoEndereco, linhaDoEndereco } from './enderecoDoCliente';
import { formatDate } from './formatoDeClientes';
import { CustomerDrawer } from './FichaDoCliente';
import { CustomerFormDrawer } from './FormularioDoCliente';

// As gavetas moraram aqui até 14/12 (1.590 linhas num arquivo). Continuam
// exportadas por este caminho para quem já as importa.
export { CustomerFormDrawer, type CustomerFormDrawerProps } from './FormularioDoCliente';
export { CustomerDrawer } from './FichaDoCliente';

// ─── Constants ───────────────────────────────────────────────────────────────

const PAGE_SIZE = 30;

/**
 * Janela do relatório de RFM usada na ficha: 90 dias.
 *
 * O segmento precisa de HISTÓRIA. Com 30 dias, todo cliente que não pediu no
 * mês vira "perdido" — inclusive quem compra a cada 45, que é ritmo normal
 * numa saladeria. 90d é o maior preset abaixo de um ano e dá margem para
 * distinguir "sumiu" de "ainda não voltou".
 */
const PERIODO_DO_SEGMENTO: DateRange = { period: '90d' };

// ─── Sub-components ───────────────────────────────────────────────────────────


// ─── Main Component ───────────────────────────────────────────────────────────

export const CustomersPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { storeId, storeSlug } = useStore();

  const pageParam = parseInt(searchParams.get('page') ?? '1', 10);
  const page = Math.max(1, pageParam);

  const setPage = (p: number) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (p > 1) next.set('page', String(p)); else next.delete('page');
      return next;
    });
  };

  // A busca nasce da URL: é o que faz o link do relatório ("Fulana, em risco")
  // chegar aqui JÁ filtrado. Sem isso o link cai na lista inteira e a pessoa
  // apontada some no meio da base — o dono procura na mão de novo, que é
  // exatamente o trabalho que o link deveria ter eliminado.
  //
  // De quebra, o filtro passa a sobreviver ao F5 e a ser compartilhável.
  const [search, setSearch] = useState(() => buscaInicialDaUrl(searchParams));
  const debouncedSearch = useDebounce(search.trim(), 400);

  // Espelha o termo na URL depois do debounce — não a cada tecla, senão o
  // histórico do navegador vira uma entrada por letra digitada.
  useEffect(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (debouncedSearch) next.set('busca', debouncedSearch);
      else next.delete('busca');
      return next;
    }, { replace: true });
  }, [debouncedSearch, setSearchParams]);

  const storeQuery = storeSlug || storeId;

  // Exporta o que está na tela: a aba e a busca vão junto.
  const [exportando, setExportando] = useState(false);
  const exportar = async () => {
    if (!storeQuery) return;
    setExportando(true);
    try {
      const params: { store: string; search?: string; segmento?: string } = { store: storeQuery };
      if (debouncedSearch) params.search = debouncedSearch;
      const seg = segmentoDaUrl(searchParams);
      if (seg !== 'todos') params.segmento = seg;
      downloadBlob(await exportarClientes(params), `clientes-${params.segmento ?? 'todos'}.csv`);
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setExportando(false);
    }
  };

  // Aba de segmento na URL, como a busca: o link "107 em risco" do topo
  // chega aqui já filtrado e sobrevive ao F5.
  const segmento = segmentoDaUrl(searchParams);
  const mudarSegmento = (s: Segmento) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (s === 'todos') next.delete('segmento'); else next.set('segmento', s);
      next.delete('page');
      return next;
    });
  };

  // Lista paginada + busca server-side (count/results vêm do backend).
  const customersQuery = useCustomers(
    storeQuery, debouncedSearch, page, PAGE_SIZE, segmento === 'todos' ? undefined : segmento,
  );

  const customers = customersQuery.data?.results ?? [];
  const totalCount = customersQuery.data?.count ?? 0;

  // KPIs agregados pelo backend (sem reduce/filter sobre a página).
  const statsQuery = useCustomerStats(storeQuery);
  const kpis = {
    total: statsQuery.data?.total ?? 0,
    active: statsQuery.data?.active ?? 0,
    withOrders: statsQuery.data?.with_orders ?? 0,
    totalRevenue: Number(statsQuery.data?.total_revenue ?? 0),
  };

  // Os segmentos são o que transforma a lista em ferramenta de reengajamento:
  // "12 em risco, 30 a 45 dias sem comprar" dá para agir hoje; "2.386
  // cadastrados" não.
  const insights = useMemo(
    () => insightsDeClientes(statsQuery.data?.segmentos),
    [statsQuery.data?.segmentos]
  );

  // Erro isolado da seção de KPIs: sem isto, uma falha do endpoint de stats
  // deixava os cards com zeros ("Total 0", "Receita total R$ 0,00"), enganando
  // o lojista a achar que perdeu todos os clientes/faturamento. Só tratamos como
  // falha quando NÃO há dado em cache — com cache, mantemos os números anteriores.
  const statsFailed = statsQuery.isError && statsQuery.data === undefined;

  useEffect(() => {
    if (customersQuery.error) toast.error(getErrorMessage(customersQuery.error));
  }, [customersQuery.error]);

  const refreshing = customersQuery.isFetching || statsQuery.isFetching;
  const refresh = () => {
    customersQuery.refetch();
    statsQuery.refetch();
  };

  const navigate = useNavigate();
  const [selectedCustomer, setSelectedCustomer] = useState<StoreCustomer | null>(null);
  /**
   * A ficha tem endereço: `?cliente=<id>`. Link colado no WhatsApp, vindo de um
   * relatório ou de um pedido abre a pessoa direto, e o "voltar" do navegador
   * fecha a ficha em vez de sair da página.
   */
  const abrirFicha = useCallback((c: StoreCustomer | null) => {
    setSelectedCustomer(c);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (c) next.set('cliente', c.id); else next.delete('cliente');
      return next;
    });
  }, [setSearchParams]);
  const clienteDaUrl = searchParams.get('cliente');
  useEffect(() => {
    if (!clienteDaUrl) { setSelectedCustomer(null); return; }
    if (selectedCustomer?.id === clienteDaUrl) return;
    const lista = (customersQuery.data as { results?: StoreCustomer[] } | undefined)?.results ?? [];
    const naLista = lista.find((c) => c.id === clienteDaUrl);
    if (naLista) { setSelectedCustomer(naLista); return; }
    getCustomer(clienteDaUrl).then(setSelectedCustomer).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clienteDaUrl]);

  const [ConfirmDialog, confirmar] = useConfirm();
  const excluirCliente = useCallback(async (c: StoreCustomer) => {
    const ok = await confirmar({
      title: `Excluir ${c.user_name || 'este cliente'}?`,
      message: 'Sai da lista de clientes da loja, junto com os endereços salvos. Pedidos, cashback e fidelidade continuam no histórico.',
      confirmText: 'Excluir cliente',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await deleteCustomer(c.id);
      toast.success('Cliente excluído');
      abrirFicha(null);
      customersQuery.refetch();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmar, abrirFicha]);
  const excluirEndereco = useCallback(async (c: StoreCustomer, endereco: StoreCustomerAddress) => {
    const ok = await confirmar({
      title: 'Excluir este endereço?',
      message: [linhaDoEndereco(endereco), complementoDoEndereco(endereco)].filter(Boolean).join(' · ') || 'Endereço sem rua',
      // A ficha já tem um "Excluir" — o do cliente inteiro.
      confirmText: 'Excluir endereço',
      variant: 'danger',
    });
    if (!ok || !endereco.id) return;
    try {
      const atualizado = await excluirEnderecoDoCliente(c.id, endereco.id);
      setSelectedCustomer(atualizado);
      toast.success('Endereço excluído');
      customersQuery.refetch();
    } catch (e) {
      toast.error(getErrorMessage(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmar]);
  // RFM buscado UMA vez para a página, e só quando existe ficha aberta: é o
  // único lugar que usa o segmento, e a lista não deve pagar a consulta.
  const rfm = useAnalyticsReport<RfmReport>(
    'rfm', PERIODO_DO_SEGMENTO, Boolean(selectedCustomer),
  );
  // O cashback vinha só na tela de Fidelidade: para saber o saldo de alguém o
  // dono saía da ficha, abria outra página e procurava o telefone na lista.
  const saldoQuery = useSaldoDoCliente(
    storeSlug ?? storeId,
    selectedCustomer?.whatsapp || selectedCustomer?.phone || null,
  );
  const saldoDoSelecionado = saldoQuery.data ?? null;

  const segmentoDoSelecionado = segmentoPorTelefone(
    rfm.data?.customers ?? [],
    selectedCustomer?.phone || selectedCustomer?.whatsapp || '',
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<StoreCustomer | null>(null);

  if (customersQuery.isLoading) return <PageLoading />;

  return (
    <>
    <PageShell
      titulo="Clientes"
      acoes={
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            aria-label="Atualizar clientes"
            className="w-10 px-0"
            onClick={refresh}
            disabled={refreshing}
          >
            <ArrowPathIcon className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          </Button>
          <Button variant="outline" onClick={exportar} disabled={exportando || !storeQuery}>
            {exportando ? 'Exportando…' : 'Exportar'}
          </Button>
          <Button onClick={() => { setEditingCustomer(null); setFormOpen(true); }}>
            Novo cliente
          </Button>
        </div>
      }
      filtros={
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            className="w-72 max-sm:w-full"
            placeholder="Buscar por nome, e-mail ou telefone…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (page !== 1) setPage(1);
            }}
          />
          <PeriodChips<Segmento>
            ariaLabel="Grupo de clientes"
            options={abasDeSegmento(statsQuery.data?.segmentos)}
            value={segmento}
            onChange={mudarSegmento}
          />
        </div>
      }
    >

      {/* ── KPIs ── */}
      {statsFailed ? (
        <FalhaAoCarregar
          titulo="Não foi possível carregar os indicadores"
          descricao="Os totais de clientes e receita não puderam ser carregados. Tente novamente."
          onTentarDeNovo={refresh}
        />
      ) : (
        // Sem tom: nenhum destes números pede ação sozinho. O dourado em
        // "Ativos" e "Receita" era cor por métrica, não informação.
        <KpiGrid
          itens={[
            { label: 'Total', value: kpis.total, definicao: 'cadastros nesta loja, comprando ou não' },
            { label: 'Ativos', value: kpis.active, definicao: 'cadastro habilitado a pedir' },
            { label: 'Com pedidos', value: kpis.withOrders, definicao: 'já fizeram ao menos uma compra' },
            {
              label: 'Receita total',
              value: formatCurrency(kpis.totalRevenue),
              definicao: 'soma dos pedidos pagos de todos os clientes',
            },
          ]}
        />
      )}

      {insights.length > 0 && (
        <InsightList
          titulo="Sua base agora"
         
          tom={insights.some((i) => i.direcao === 'baixa') ? 'alerta' : 'neutro'}
          itens={insights.map((i) => ({
            direcao: i.direcao,
            titulo: i.titulo,
            valor: i.valor,
            recomendacao: i.recomendacao,
            // "107 em risco" abre a aba com os 107 — antes mandava criar
            // cupom sem mostrar para quem, e o número morria em texto.
            acao:
              i.chave === 'saudavel'
                ? undefined
                : { rotulo: 'Ver quem são', onClick: () => mudarSegmento(i.chave as Segmento) },
          }))}
        />
      )}

      <Tabela<(typeof customers)[number]>
        itens={customers}
        chave={(c) => String(c.id)}
        rotuloDaLinha={(c) => `Abrir ${c.user_name || 'cliente'}`}
        onAbrir={abrirFicha}
        carregando={customersQuery.isFetching}
        vazio={{
          titulo: segmento !== 'todos' ? 'Ninguém neste grupo' : 'Nenhum cliente encontrado',
          descricao: debouncedSearch
            ? `Nenhum cadastro bate com "${debouncedSearch}". Confira a grafia ou busque pelo telefone.`
            : segmento !== 'todos'
              ? (regraDoSegmento(statsQuery.data?.segmentos, segmento) ?? '')
              : 'Clientes entram aqui no primeiro pedido, ou pelo botão Novo cliente.',
          icone: <UserGroupIcon className="h-8 w-8" />,
        }}
        paginacao={{
          pagina: page,
          porPagina: PAGE_SIZE,
          total: totalCount,
          onPagina: setPage,
          rotulo: 'clientes',
        }}
        colunas={[
          {
            chave: 'cliente',
            cabecalho: 'Cliente',
            render: (c) => (
              <div className="flex items-center gap-3">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: getAvatarColor(c.user_name || c.user_email || '') }}
                >
                  {getInitials(c.user_name, c.whatsapp || c.phone)}
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-2 truncate font-semibold text-fg-token">
                    <span className="truncate">{c.user_name || '—'}</span>
                    {!c.is_active && (
                      <SeloDeEstado tone={estadoDeCliente(c.is_active).tone}>{estadoDeCliente(c.is_active).rotulo}</SeloDeEstado>
                    )}
                  </p>
                  <p className="flex items-center gap-1.5 truncate text-xs text-fg-muted-token tabular-nums">
                    {(c.whatsapp || c.phone) && <PhoneIcon className="h-3 w-3 shrink-0" aria-hidden />}
                    {c.whatsapp || c.phone ? formatPhone(c.whatsapp || c.phone) : (c.email || publicEmail(c.user_email) || '')}
                    {c.tipo_pessoa === 'pj' && c.documento && (
                      <span className="flex items-center gap-1"><BuildingOffice2Icon className="h-3 w-3 shrink-0" aria-hidden />{formatarDocumento(c.documento)}</span>
                    )}
                  </p>
                </div>
              </div>
            ),
          },
          {
            // Ritmo: a distância do último pedido, em barra. Quem está no
            // vermelho é quem recebe mensagem hoje — a barra acha em um olhar.
            chave: 'sem_comprar',
            cabecalho: 'Ritmo',
            classe: 'max-md:hidden w-[220px]',
            render: (c) => {
              const ritmo = ritmoDoCliente(c.dias_sem_comprar, c.intervalo_de_costume);
              if (!ritmo) return <span className="text-xs text-fg-muted-token">Nunca comprou</span>;
              const cor = ritmo.tom === 'perigo' ? 'bg-danger-token' : ritmo.tom === 'atencao' ? 'bg-warning-token' : 'bg-success-token';
              const texto = ritmo.tom === 'perigo' ? 'text-danger-token' : ritmo.tom === 'atencao' ? 'text-warning-token' : 'text-success-token';
              return (
                <div className="flex flex-col gap-1" title={`Último pedido: ${formatDate(c.last_order_at)}`}>
                  <span className="flex items-baseline gap-2 text-xs">
                    <span className={`font-semibold ${texto}`}>{ritmo.rotulo}</span>
                    <span className="text-fg-muted-token tabular-nums">
                      {c.dias_sem_comprar}d{c.intervalo_de_costume ? ` · pede a cada ${c.intervalo_de_costume}d` : ''}
                    </span>
                  </span>
                  {/* O traço no meio é o dia em que ele costuma pedir. */}
                  <span className="relative h-1.5 w-full overflow-hidden rounded-pill bg-surface-2" aria-hidden>
                    <span className={`block h-full rounded-pill ${cor}`} style={{ width: `${ritmo.pct}%` }} />
                    {c.intervalo_de_costume ? <span className="absolute inset-y-0 left-1/2 w-px bg-fg-muted-token" /> : null}
                  </span>
                </div>
              );
            },
          },
          {
            chave: 'pedidos',
            cabecalho: 'Pedidos',
            alinhamento: 'direita',
            classe: 'max-lg:hidden',
            // Campos derivados dos pedidos: os contadores gravados por signal
            // divergiram em 12 dos 78 clientes da Cê Saladas. `??` e não `||`.
            render: (c) => <span className="tabular-nums text-fg-token">{c.pedidos_reais ?? c.total_orders ?? 0}</span>,
          },
          {
            chave: 'gasto',
            cabecalho: 'Gasto total',
            alinhamento: 'direita',
            classe: 'max-lg:hidden',
            render: (c) => {
              const gasto = c.gasto_real ?? Number(c.total_spent ?? 0);
              // Ouro, não verde: gasto alto não é estado, é o cliente que vale mais.
              return (
                <span className={`font-bold tabular-nums ${Number(gasto) > 500 ? 'text-brand-ink' : 'text-fg-token'}`}>
                  {formatCurrency(gasto)}
                </span>
              );
            },
          },
          {
            chave: 'perfil',
            cabecalho: 'Perfil',
            alinhamento: 'centro',
            classe: 'max-lg:hidden',
            render: (c) => {
              const perfil = rotuloDePerfil(c.perfil);
              return (
                <Badge tone={c.perfil === 'vip' ? 'success' : 'neutral'} title={perfil.definicao}>
                  {perfil.texto}
                </Badge>
              );
            },
          },
          {
            chave: 'acoes',
            cabecalho: '',
            alinhamento: 'direita',
            render: (c) => {
              const tel = (c.whatsapp || c.phone || '').replace(/\D/g, '');
              return (
                // Uma ação na linha: chamar. O resto fica no ⋯.
                <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                  {tel && (
                    <Button size="xs" variant="outline" leftIcon={<ChatBubbleLeftRightIcon className="h-3.5 w-3.5" />}
                      onClick={() => navigate(`/inbox/whatsapp?search=${tel}`)}>
                      Chamar
                    </Button>
                  )}
                  <RowActions
                    rotulo={`Ações de ${c.user_name || 'cliente'}`}
                    acoes={[
                      { rotulo: 'Ver detalhes', onClick: () => abrirFicha(c) },
                      { rotulo: 'Editar', onClick: () => { setEditingCustomer(c); setFormOpen(true); } },
                      { rotulo: 'Falar no WhatsApp', desabilitada: !tel, onClick: () => navigate(`/inbox/whatsapp?search=${tel}`) },
                      { rotulo: 'Excluir', onClick: () => excluirCliente(c) },
                    ]}
                  />
                </div>
              );
            },
          },
        ]}
      />

    </PageShell>

    {ConfirmDialog}
    <CustomerDrawer
      customer={selectedCustomer}
      onClose={() => abrirFicha(null)}
      onDelete={excluirCliente}
      onExcluirEndereco={excluirEndereco}
      onEdit={(c) => { setEditingCustomer(c); setFormOpen(true); }}
      segmento={segmentoDoSelecionado}
      saldo={saldoDoSelecionado}
      // O crédito acabou de ser lançado: sem refazer a consulta o bloco
      // continuaria mostrando o saldo de antes do ajuste.
      onAjustado={() => saldoQuery.refetch()}
    />
    {formOpen && (
      <CustomerFormDrawer
        storeSlug={storeSlug ?? storeId ?? undefined}
        customer={editingCustomer}
        onClose={() => setFormOpen(false)}
        onSaved={(salvo) => {
          setFormOpen(false);
          // A ficha que estava aberta mostra o que acabou de ser salvo, sem
          // fechar e procurar o cliente de novo na lista.
          if (salvo) {
            setSelectedCustomer((aberto) => (aberto && aberto.id === salvo.id ? { ...aberto, ...salvo } : aberto));
          }
          customersQuery.refetch();
          statsQuery.refetch();
        }}
      />
    )}

    {/* O MESMO modal do kanban. A linha do histórico na ficha abre por
        `?pedido=<id>`; sem renderizar o modal aqui, o clique só mexeria na
        URL e nada apareceria. */}
    <OrderDetailModal />
    </>
  );
};

export default CustomersPage;
