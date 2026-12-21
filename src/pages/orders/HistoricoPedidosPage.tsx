/**
 * Histórico de pedidos — a tela que faltava entre o kanban e o detalhe.
 *
 * O painel tinha a operação do dia (kanban, arrasta e solta) e o detalhe de um
 * pedido. Não tinha onde responder as perguntas que aparecem DEPOIS do
 * serviço: "o que vendi semana passada", "cadê o pedido da moça que ligou
 * reclamando", "quanto entrou em PIX no mês".
 *
 * QUATRO DECISÕES QUE MOLDAM ESTA TELA:
 *
 * 1. Os totais vêm do MESMO recorte da lista (`/orders/resumo/` recebe os
 *    mesmos filtros). Um resumo calculado por outro caminho mostraria R$ 900
 *    acima de linhas que somam R$ 850 — e duas verdades na mesma tela derrubam
 *    a confiança nas duas.
 *
 * 2. Cancelado APARECE. É justamente o pedido que se vai investigar. Ele conta
 *    como pedido e não conta como dinheiro, e a tela diz isso por escrito.
 *
 * 3. Os filtros vivem na URL. Fechar o mês é trabalho de várias sessões: dá
 *    para mandar "olha esse recorte" por link e voltar onde parou.
 *
 * 4. Tabela densa, não cards. Aqui se VARRE em busca de um pedido; card por
 *    pedido cabe cinco na tela e transforma a busca em rolagem.
 */
import React, { useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AdjustmentsHorizontalIcon,
  ArrowDownTrayIcon,
  ReceiptPercentIcon,
} from '@heroicons/react/24/outline';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { dadosDoApp } from './pedidoDeApp';
import { MarcaDoApp } from '../../components/orders/MarcaDoApp';

import { AbasDeVisao, Card, Button, PageShell, KpiGrid, EmptyState, FiltroRapido, Tabela, SearchInput, Select, SeloDeEstado, estadoDePedido } from '../../components/ui';
import { comparativoDe, rotuloDoAnterior } from './comparativoDoHistorico';
import { cn } from '../../utils/cn';
import { PageLoading } from '../../components/common';
import { OrderDetailModal } from '../../components/orders/OrderDetailModal';
import { useStore, useDebounce } from '../../hooks';
import { getOrders, getOrdersResumo, type SegmentoDePedido, type StoreOrder } from '../../services/storesApi';
import {
  janelaDePeriodo,
  janelaInvertida,
  rotuloDaJanela,
  PERIODOS_DE_HISTORICO,
  type ChaveDePeriodo,
  type JanelaDeDatas,
} from './janelaDePeriodo';
import { baixarCsv, pedidosParaCsv } from './exportarPedidos';
import {
  STATUS_LABELS as STATUS_LABEL,
  OPCOES_DE_STATUS,
  FORMAS_NO_FILTRO,
  rotuloDePagamento,
} from '../../utils/rotulosDeEstado';
import { formatCurrency, formatPhone } from '../../utils/formatters';
import { manterDaMesmaLoja } from '../../utils/manterDaMesmaLoja';

const PAGE_SIZE = 50;


const CANAL_LABEL: Record<string, string> = {
  web: 'Site', whatsapp: 'WhatsApp', pdv: 'Balcão (PDV)', '99food': '99Food', ifood: 'iFood',
  instagram: 'Instagram', nao_informado: 'Não informado',
};

/** Cancelado e estornado ficam legíveis mas apagados — existem, não pesam. */
const tonalidadeDaLinha = (status: string) =>
  status === 'cancelled' || status === 'refunded' || status === 'failed'
    ? 'opacity-60'
    : '';

/* Pedaços da linha do pedido: a mesma leitura na coluna (desktop) e no
   cartão (celular). */
type PedidoDaLista = Awaited<ReturnType<typeof getOrders>>['results'][number];

const canalDoPedido = (p: PedidoDaLista): React.ReactNode => {
  const doApp = dadosDoApp(p as Parameters<typeof dadosDoApp>[0]);
  if (doApp) return <MarcaDoApp app={doApp.app} numero={doApp.numero} />;
  return CANAL_LABEL[p.source ?? ''] ?? p.source ?? '—';
};

const pagamentoDoPedido = (p: PedidoDaLista): string =>
  `${rotuloDePagamento(p.payment_method)}${p.payment_status === 'paid' ? '' : ' (não pago)'}`;

// Estado = ponto + palavra, no tom do quadro (Comanda).
const seloDoPedido = (p: PedidoDaLista): React.ReactNode => (
  <SeloDeEstado tone={estadoDePedido(p.status).tone}>{STATUS_LABEL[p.status] ?? p.status}</SeloDeEstado>
);

// Riscado quando cancelado: o valor existiu e não virou dinheiro — esconder
// faria a linha parecer uma venda a menos, e mostrar normal infla a soma que
// o olho faz.
const totalDoPedido = (p: PedidoDaLista): React.ReactNode => (
  <span className={cn('shrink-0 font-bold tabular-nums', p.status === 'cancelled' && 'text-fg-muted-token line-through')}>
    {formatCurrency(p.total)}
  </span>
);

/** Atalhos da lista, como no Prefiro. A contagem vem do resumo. */
type Atalho = 'todos' | SegmentoDePedido;
const ATALHOS: { id: Atalho; rotulo: string }[] = [
  { id: 'todos', rotulo: 'Todos' },
  { id: 'primeiro_pedido', rotulo: '1º pedido' },
  { id: 'com_cupom', rotulo: 'Com cupom' },
  { id: 'vip', rotulo: 'VIP' },
];

/** A loja vive dentro do objeto de filtros, no 2º item da chave. */
const lojaDoFiltro = (chave: readonly unknown[]) => (chave[1] as { store?: string } | undefined)?.store;

export const HistoricoPedidosPage: React.FC = () => {
  const { storeId, storeSlug } = useStore();
  const storeQuery = storeSlug || storeId || undefined;
  const navigate = useNavigate();

  const [params, setParams] = useSearchParams();

  const periodo = (params.get('periodo') ?? '30d') as ChaveDePeriodo;
  const status = params.get('status') ?? '';
  const pagamento = params.get('pagamento') ?? '';
  const canal = params.get('canal') ?? '';
  const segmentoDaUrl = params.get('segmento') ?? '';
  const segmento = (ATALHOS.some((a) => a.id === segmentoDaUrl) ? segmentoDaUrl : 'todos') as Atalho;
  const pagina = Math.max(1, parseInt(params.get('pagina') ?? '1', 10));

  const [busca, setBusca] = useState(params.get('busca') ?? '');
  const buscaDebounced = useDebounce(busca.trim(), 400);

  // Datas do período personalizado ficam na URL como estão: recalcular a
  // janela apagaria o que o operador acabou de digitar.
  const janela: JanelaDeDatas = useMemo(() => {
    if (periodo === 'personalizado') {
      return {
        date_from: params.get('de') || undefined,
        date_to: params.get('ate') || undefined,
      };
    }
    return janelaDePeriodo(periodo) ?? {};
  }, [periodo, params]);

  const mudar = (chave: string, valor: string) => {
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (valor) p.set(chave, valor); else p.delete(chave);
      // Mudar filtro sempre volta à primeira página: senão o operador filtra
      // "cancelados" e vê "nenhum pedido" porque continuava na página 4.
      if (chave !== 'pagina') p.delete('pagina');
      return p;
    }, { replace: true });
  };

  // "Limpar" tira o que recorta a lista e mantém o período: quem limpa a
  // busca quer ver o período inteiro de novo, não voltar para "30 dias".
  const hoje = periodo === 'hoje';
  // Celular: status, pagamento e canal ficam atrás do botão "Filtros".
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const filtrosAtivos = [status, pagamento, canal].filter(Boolean).length;
  const temFiltro = Boolean(status || pagamento || canal || busca.trim() || segmento !== 'todos');
  const limpar = () => {
    setBusca('');
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      ['status', 'pagamento', 'canal', 'busca', 'segmento', 'pagina'].forEach((k) => p.delete(k));
      return p;
    }, { replace: true });
  };

  const filtros = {
    store: storeQuery,
    ...janela,
    ...(status ? { status } : {}),
    ...(pagamento ? { payment_method: pagamento } : {}),
    ...(canal ? { source: canal } : {}),
    ...(segmento !== 'todos' ? { segmento } : {}),
    ...(buscaDebounced ? { search: buscaDebounced } : {}),
  };

  const listaQuery = useQuery({
    queryKey: ['historico-pedidos', filtros, pagina],
    queryFn: () => getOrders({ ...filtros, page: pagina, page_size: PAGE_SIZE }),
    enabled: Boolean(storeQuery),
    placeholderData: manterDaMesmaLoja(storeQuery, lojaDoFiltro),
  });

  const resumoQuery = useQuery({
    queryKey: ['historico-resumo', filtros],
    queryFn: () => getOrdersResumo(filtros),
    enabled: Boolean(storeQuery),
    placeholderData: manterDaMesmaLoja(storeQuery, lojaDoFiltro),
  });

  const pedidos = listaQuery.data?.results ?? [];
  const total = listaQuery.data?.count ?? 0;
  const resumo = resumoQuery.data;

  /* Soma as linhas que estão na tela, em centavos. Somar os `number` de cada
     linha acumularia erro de ponto flutuante e mostraria um total que não é a
     soma visível — o defeito que este bloco existe para consertar. */
  const totalRecebido =
    (resumo?.por_pagamento ?? []).reduce(
      (centavos, q) => centavos + Math.round(Number(q.total) * 100),
      0,
    ) / 100;
  /* Sem frete no período (só retirada/balcão), a subtração seria uma linha de
     zero e o "=" sugeriria um desconto que não existe. */
  const temFrete = Math.round(Number(resumo?.frete ?? 0) * 100) > 0;
  /* Desconto que a 99/iFood paga ao cliente: é venda da loja e não entra no
     caixa. Sem esta linha, "310,14 − 3,98 = 716,46" (Cê Saladas, 24/11). */
  const temDescontoApp = Math.round(Number(resumo?.desconto_app ?? 0) * 100) > 0;
  const temAjuste = temFrete || temDescontoApp;
  const invertida = janelaInvertida(janela);

  // Anterior/próximo dentro do modal seguem a ORDEM DA LISTA filtrada. Sem
  // isso, conferir dez pedidos do mês custa dez idas e voltas à tabela.
  const idsDaPagina = useMemo(() => pedidos.map((p) => p.id), [pedidos]);

  const abrirPedido = (pedido: StoreOrder) => {
    // Mesma convenção do kanban: o detalhe é um modal em `?pedido=`, e o
    // histórico continua atrás — sair do detalhe não perde o recorte.
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('pedido', pedido.id);
      return p;
    });
  };

  if (!storeQuery) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <p className="text-fg-muted-token">Selecione uma loja para ver o histórico.</p>
        <Button onClick={() => navigate('/stores')}>Selecionar loja</Button>
      </div>
    );
  }

  if (listaQuery.isLoading) return <PageLoading />;

  // Falha ao carregar a lista SEM nenhum dado em cache: mostrar erro acionável
  // em vez de cair no EmptyState "Nenhum pedido neste recorte", que leria como
  // "você não vendeu nada" quando na verdade a requisição falhou (rede/500) —
  // o mesmo engano de "zeros" já corrigido em Pagamentos e Clientes. Com dado
  // em cache (falha só ao atualizar), `keepPreviousData` mantém a tabela.
  if (listaQuery.isError && listaQuery.data === undefined) {
    return (
      <PageShell
        titulo="Histórico de pedidos"
        descricao="Todos os pedidos do período."
      >
        <Card>
          <EmptyState
            icone={<ReceiptPercentIcon className="h-8 w-8 text-[var(--warning)]" />}
            titulo="Não foi possível carregar o histórico"
            descricao="Houve um erro ao buscar os pedidos deste período. Verifique a conexão e tente novamente."
            acao={
              <Button
                onClick={() => {
                  listaQuery.refetch();
                  resumoQuery.refetch();
                }}
              >
                Tentar novamente
              </Button>
            }
          />
        </Card>
      </PageShell>
    );
  }

  const selectCls =
    'h-9 superficie px-3 text-sm text-fg-token outline-none focus:ring-2 focus:ring-brand';

  return (
    <PageShell
      titulo="Histórico de pedidos"
      acoes={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            leftIcon={<ArrowDownTrayIcon className="h-4 w-4" />}
            disabled={pedidos.length === 0}
            onClick={() => baixarCsv(pedidosParaCsv(pedidos), `pedidos-${janela.date_from ?? 'tudo'}.csv`)}
          >
            <span className="max-sm:sr-only">Baixar CSV</span>
          </Button>
        </div>
      }
      filtros={
        <div className="space-y-3">
          {/* Desktop: os sete períodos à vista. Celular: o select nativo (a roda
              do aparelho) — sete botões em 390px eram uma régua cortada. */}
          <div className="max-w-full overflow-x-auto max-md:hidden">
            <FiltroRapido<ChaveDePeriodo>
              rotulo="Período"
              opcoes={PERIODOS_DE_HISTORICO.map((p) => ({ valor: p.value, rotulo: p.label }))}
              valor={periodo}
              onChange={(v) => mudar('periodo', v)}
            />
          </div>
          <div className="md:hidden">
            <Select
              rotuloOculto="Período"
              valor={periodo}
              onMudar={(v) => mudar('periodo', v)}
              opcoes={PERIODOS_DE_HISTORICO.map((p) => ({ valor: p.value, rotulo: p.label }))}
            />
          </div>

          {periodo === 'personalizado' && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-sm text-fg-muted-token" htmlFor="hist-de">De</label>
              <input
                id="hist-de"
                type="date"
                className={selectCls}
                // `max` deixa o próprio navegador barrar parte do intervalo
                // invertido, antes de virar uma lista vazia inexplicável.
                max={params.get('ate') || undefined}
                value={params.get('de') ?? ''}
                onChange={(e) => mudar('de', e.target.value)}
              />
              <label className="text-sm text-fg-muted-token" htmlFor="hist-ate">até</label>
              <input
                id="hist-ate"
                type="date"
                className={selectCls}
                min={params.get('de') || undefined}
                value={params.get('ate') ?? ''}
                onChange={(e) => mudar('ate', e.target.value)}
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              className="w-80 max-md:w-auto max-md:min-w-0 max-md:flex-1"
              aria-label="Buscar pedido"
              placeholder="Número do pedido, nome ou telefone…"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                mudar('busca', e.target.value);
              }}
            />

            <Button
              variant="secondary"
              className="md:hidden"
              leftIcon={<AdjustmentsHorizontalIcon className="h-4 w-4" />}
              aria-expanded={filtrosAbertos}
              aria-controls="historico-filtros"
              onClick={() => setFiltrosAbertos((v) => !v)}
            >
              Filtros
              {filtrosAtivos > 0 && (
                <span className="ml-1 font-display font-bold tabular-nums">{filtrosAtivos}</span>
              )}
            </Button>

            <div
              id="historico-filtros"
              className={cn(
                'flex flex-wrap items-center gap-2 max-md:w-full max-md:flex-col max-md:items-stretch',
                !filtrosAbertos && 'max-md:hidden',
              )}
            >
            <Select
              rotuloOculto="Status"
              vazio="Todos os status"
              valor={status}
              onMudar={(v) => mudar('status', v)}
              opcoes={OPCOES_DE_STATUS}
            />

            <Select
              rotuloOculto="Forma de pagamento"
              vazio="Qualquer pagamento"
              valor={pagamento}
              onMudar={(v) => mudar('pagamento', v)}
              opcoes={FORMAS_NO_FILTRO.map((valor) => ({
                valor,
                rotulo: rotuloDePagamento(valor),
              }))}
            />

            <Select
              rotuloOculto="Canal"
              vazio="Todos os canais"
              valor={canal}
              onMudar={(v) => mudar('canal', v)}
              opcoes={['web', 'whatsapp', 'pdv', '99food', 'ifood'].map((valor) => ({
                valor,
                rotulo: CANAL_LABEL[valor],
              }))}
            />
            </div>

            {temFiltro && (
              <Button variant="ghost" onClick={limpar}>
                Limpar
              </Button>
            )}
          </div>
        </div>
      }
    >
      {/* Indicadores em cima, "como entrou o dinheiro" embaixo e na horizontal.
          Lado a lado (até 09/12) os dois esticavam na altura do bloco de
          pagamento e sobrava um buraco embaixo dos indicadores. */}
      <div className="mb-5 flex flex-col gap-4">
      {resumoQuery.isError && resumoQuery.data === undefined ? (
        /* Resumo falhou SEM cache: a lista pode ter vindo, mas os indicadores
           não. Some-los em silêncio faria o operador ler "período sem resumo"
           quando na verdade a requisição falhou — mesmo engano dos "zeros".
           Mostra um aviso curto e acionável no lugar dos KPIs. */
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-fg-muted-token">
              Não foi possível carregar os indicadores do período.
            </p>
            <Button variant="secondary" onClick={() => resumoQuery.refetch()}>
              Tentar novamente
            </Button>
          </div>
        </Card>
      ) : resumo ? (
        <>
        {resumo.periodo_anterior && resumo.variacao && (
          <p className="sm:hidden -mb-2 text-caption text-fg-muted-token">{rotuloDoAnterior(resumo.periodo_anterior)}</p>
        )}
        <KpiGrid
          celular="compacto"
          itens={[
            {
              label: 'Pedidos',
              value: resumo.pedidos,
              definicao: 'tudo que entrou no período, inclusive cancelado e não pago',
              comparativo: comparativoDe(resumo, 'pedidos', { diaEmCurso: hoje }),
            },
            {
              label: 'Pagos',
              value: resumo.pedidos_faturados,
              definicao: 'pedidos que entraram no faturamento',
              comparativo: comparativoDe(resumo, 'pedidos_faturados', { diaEmCurso: hoje }),
            },
            {
              label: 'Faturamento',
              value: formatCurrency(resumo.faturamento),
              tone: 'brand',
              definicao: resumo.definicoes?.faturamento ?? 'soma dos pedidos pagos',
              comparativo: comparativoDe(resumo, 'faturamento', { diaEmCurso: hoje }),
            },
            {
              label: 'Ticket médio',
              // "R$ 0,00" leria como venda de graça; sem venda, não há ticket.
              value: resumo.ticket_medio === null ? '—' : formatCurrency(resumo.ticket_medio),
              definicao: resumo.definicoes?.ticket_medio ?? 'faturamento sem frete ÷ pedidos que faturaram',
              comparativo: comparativoDe(resumo, 'ticket_medio', { diaEmCurso: hoje }),
            },
            {
              label: 'Cancelados e reembolsados',
              value: resumo.cancelados + (resumo.reembolsados ?? 0),
              definicao: 'aparecem na lista e não entram no faturamento',
              comparativo: comparativoDe(resumo, 'cancelados_e_reembolsados', { menorEMelhor: true }),
            },
            // Servidor antigo não manda os de cliente: some o card, não vira "0".
            ...(resumo.clientes_unicos === undefined ? [] : [
              {
                label: 'Clientes únicos',
                value: resumo.clientes_unicos,
                definicao: 'quem comprou no período, contado uma vez',
                comparativo: comparativoDe(resumo, 'clientes_unicos', { diaEmCurso: hoje }),
              },
              {
                label: 'Clientes novos',
                value: resumo.clientes_novos ?? 0,
                definicao: resumo.definicoes?.clientes_novos ?? 'primeira compra paga na loja caiu no período',
                comparativo: comparativoDe(resumo, 'clientes_novos', { diaEmCurso: hoje }),
              },
              {
                label: 'Pagos com cupom',
                value: resumo.com_cupom ?? 0,
                definicao: 'pedidos pagos que usaram cupom',
                comparativo: comparativoDe(resumo, 'com_cupom', { diaEmCurso: hoje }),
              },
            ]),
          ]}
        />
        </>
      ) : null}

      {resumo && resumo.por_pagamento.length > 0 && (
        <Card className="p-4">
          <p className="mb-3 text-sm font-semibold text-fg-token">
            Como entrou o dinheiro
          </p>
          <div className="xl:flex xl:items-start xl:gap-8">
          <div className="flex flex-wrap gap-x-8 gap-y-3 xl:flex-1">
            {resumo.por_pagamento.map((q) => (
              <div key={q.chave}>
                <p className="text-sm text-fg-muted-token">
                  {rotuloDePagamento(q.chave)}
                </p>
                <p className="font-display text-xl font-bold leading-tight tabular-nums text-fg-token">
                  {formatCurrency(q.total)}
                </p>
                <p className="text-xs text-fg-muted-token">
                  {q.pedidos} {q.pedidos === 1 ? 'pedido' : 'pedidos'}
                </p>
              </div>
            ))}
          </div>

          {/* O fecho da conta. Sem ele a tela mostrava duas somas que não
              batiam — caixa R$ 5.277,59 aqui, faturamento R$ 4.626,75 no card
              ao lado — e escondia a única peça que as liga: o frete. Duas
              verdades sem a conta à vista leem como erro do sistema, e foi
              exatamente essa a dúvida do dono em 17/set. */}
          <div className="mt-4 pt-3 border-t border-border-token space-y-1.5 xl:mt-0 xl:pt-0 xl:border-t-0 xl:border-l xl:pl-6 xl:w-80 xl:shrink-0">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm text-fg-muted-token">Total recebido</span>
              <span className="text-sm font-semibold text-fg-token tabular-nums">
                {formatCurrency(totalRecebido)}
              </span>
            </div>
            {temFrete && (
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-sm text-fg-muted-token">
                  &minus; Frete <span className="text-xs">(repasse ao entregador)</span>
                </span>
                <span className="text-sm text-fg-muted-token tabular-nums">
                  {formatCurrency(resumo.frete)}
                </span>
              </div>
            )}
            {temDescontoApp && (
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-sm text-fg-muted-token">
                  + Desconto <span className="text-xs">(pago pelo app de entrega)</span>
                </span>
                <span className="text-sm text-fg-muted-token tabular-nums">
                  {formatCurrency(resumo.desconto_app)}
                </span>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-semibold text-fg-token">
                {temAjuste ? '= Faturamento' : 'Faturamento'}
              </span>
              <span className="font-display text-lg font-bold tabular-nums text-fg-token">
                {formatCurrency(resumo.faturamento)}
              </span>
            </div>
          </div>
          </div>
        </Card>
      )}
      </div>

      <Card className="overflow-hidden">
        {resumo?.segmentos && (
          <AbasDeVisao<Atalho>
            ariaLabel="Atalhos"
            className="px-2"
            idDoPainel="historico-lista"
            abas={ATALHOS.map((a) => ({ ...a, contagem: resumo.segmentos?.[a.id] }))}
            ativa={segmento}
            onMudar={(id) => mudar('segmento', id === 'todos' ? '' : id)}
          />
        )}
        <div id="historico-lista">
        {pedidos.length === 0 ? (
          invertida ? (
            /* "Nenhum pedido neste recorte" seria verdade e inútil: manda o
               operador procurar um pedido que não sumiu, em vez de olhar para
               as duas datas. */
            <EmptyState
              icone={<ReceiptPercentIcon className="h-8 w-8 text-[var(--warning)]" />}
              titulo="As datas estão invertidas"
              descricao={`A data inicial (${rotuloDaJanela({ date_from: janela.date_from })}) vem depois da final. Nenhum período existe entre elas.`}
              acao={
                <Button
                  onClick={() => {
                    setParams((prev) => {
                      const p = new URLSearchParams(prev);
                      const de = p.get('de');
                      p.set('de', p.get('ate') ?? '');
                      p.set('ate', de ?? '');
                      return p;
                    }, { replace: true });
                  }}
                >
                  Trocar as datas de lugar
                </Button>
              }
            />
          ) : (
          <EmptyState
            icone={<ReceiptPercentIcon className="h-8 w-8 text-fg-muted-token" />}
            titulo="Nenhum pedido neste recorte"
            descricao={`Não há pedidos entre ${rotuloDaJanela(janela)} com os filtros escolhidos.`}
            acao={
              <Button
                variant="secondary"
                onClick={() => {
                  // Com filtro, limpa como o "Limpar" da barra (o período fica).
                  // Sem filtro, o vazio é do período: volta ao padrão.
                  if (temFiltro) { limpar(); return; }
                  setBusca('');
                  setParams(new URLSearchParams(), { replace: true });
                }}
              >
                Limpar filtros
              </Button>
            }
          />
          )
        ) : (
          <Tabela<(typeof pedidos)[number]>
            itens={pedidos}
            chave={(p) => String(p.id)}
            rotuloDaLinha={(p) => `Abrir pedido ${p.order_number}`}
            onAbrir={abrirPedido}
            classeDaLinha={(p) => tonalidadeDaLinha(p.status)}
            cartao={(p) => (
              // Celular: linha de app. Quem é e quanto; depois qual pedido e
              // em que pé está; por fim de onde veio e como paga.
              <div className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 truncate font-semibold text-fg-token">{p.customer_name || '—'}</p>
                  {totalDoPedido(p)}
                </div>
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-caption text-fg-muted-token">
                    <span className="font-display font-bold tabular-nums text-fg-token">#{p.order_number}</span>
                    {' · '}
                    {format(new Date(p.created_at), "dd/MM 'às' HH:mm", { locale: ptBR })}
                  </p>
                  {seloDoPedido(p)}
                </div>
                <p className="truncate text-caption text-fg-muted-token">
                  {canalDoPedido(p)} · {pagamentoDoPedido(p)}
                </p>
              </div>
            )}
            paginacao={{
              pagina,
              porPagina: PAGE_SIZE,
              total,
              onPagina: (n) => mudar('pagina', String(n)),
              rotulo: 'pedidos',
            }}
            colunas={[
              {
                chave: 'data',
                cabecalho: 'Data',
                render: (p) =>
                  format(new Date(p.created_at), "dd/MM/yy 'às' HH:mm", { locale: ptBR }),
              },
              {
                chave: 'numero',
                cabecalho: 'Pedido',
                render: (p) => (
                  <span className="font-display text-sm font-bold tabular-nums">#{p.order_number}</span>
                ),
              },
              {
                chave: 'cliente',
                cabecalho: 'Cliente',
                render: (p) => (
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-fg-token">{p.customer_name || '—'}</p>
                    <p className="text-xs text-fg-muted-token">{formatPhone(p.customer_phone)}</p>
                  </div>
                ),
              },
              {
                chave: 'itens',
                cabecalho: 'Itens',
                alinhamento: 'centro',
                classe: 'max-lg:hidden',
                render: (p) => (p.items?.length ?? 0) + (p.combo_items?.length ?? 0),
              },
              {
                chave: 'canal',
                cabecalho: 'Canal',
                classe: 'max-xl:hidden',
                render: canalDoPedido,
              },
              {
                chave: 'pagamento',
                cabecalho: 'Pagamento',
                classe: 'max-md:hidden',
                render: pagamentoDoPedido,
              },
              {
                chave: 'status',
                cabecalho: 'Status',
                render: seloDoPedido,
              },
              {
                chave: 'total',
                cabecalho: 'Total',
                alinhamento: 'direita',
                render: totalDoPedido,
              },
            ]}
          />
        )}
        </div>
      </Card>

      {/* O detalhe é o MESMO modal do kanban: uma tela de pedido só, e sair
          dela devolve o operador ao recorte que ele montou. */}
      <OrderDetailModal
        siblings={idsDaPagina}
        onOrderChanged={() => { listaQuery.refetch(); resumoQuery.refetch(); }}
      />
    </PageShell>
  );
};

export default HistoricoPedidosPage;
