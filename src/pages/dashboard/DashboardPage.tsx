/**
 * Início — a central de comando da loja (molde M1, redesign aprovado em 04/12).
 *
 *   Seu dia            recebido × agendado e a régua do dia, no topo
 *   Para fazer agora   tarefas com contagem, cada uma com o botão que leva lá
 *   Próximos 7 dias    as encomendas em barras clicáveis
 *   Chame hoje         clientes parando de pedir, com o botão de chamar
 *
 * Saíram: os quatro cartões grandes (às 8h todos diziam "0") e as barras
 * "Onde estão seus pedidos", que repetiam o quadro. A tabela de 10 pedidos
 * recentes já tinha saído em 04/12; com ela sai a busca que a alimentava.
 *
 * Esta página só busca e compõe. Os números novos moram em funções puras
 * (`paraFazerAgora`, `seuDia`, `proximosSeteDias`); os serviços são os de
 * sempre.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowPathIcon, BuildingStorefrontIcon, CheckCircleIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

import { Button, EmptyState, FalhaAoCarregar, ListaDeTarefas, PageShell, Secao } from '../../components/ui';
import OnboardingChecklist from '../../components/onboarding/OnboardingChecklist';
import OnboardingWizard from '../../components/onboarding/wizard/OnboardingWizard';
import { buildWizardSteps } from '../../components/onboarding/wizard/buildWizardSteps';
import { getChecklist, markWizardSeen } from '../../services/onboarding';
import { useStore, useOrderDetailModal } from '../../hooks';
import { useAuthStore } from '../../stores/authStore';
import { useOrderSound } from '../../hooks/useOrderSound';
import { getOrders, getOrderStats, type StoreOrder } from '../../services/storesApi';
import { dashboardService } from '../../services';
import { OrderDetailModal } from '../../components/orders/OrderDetailModal';
import { AiDailySummaryCard } from '../../components/dashboard/AiDailySummaryCard';
import { VigiasDoDiaCard } from '../../components/dashboard/VigiasDoDiaCard';
import ForecastPanel from '../../components/dashboard/ForecastPanel';
import { CarrinhosAbandonadosCard } from '../../components/dashboard/CarrinhosAbandonadosCard';
import { PainelDoGrupo } from '../../components/grupo/PainelDoGrupo';
import { useAiDailySummary } from '../../hooks/queries/useAiDailySummary';
import type { ProjectHealth } from '../../types/dashboard';
import { ACIMA_DA_BARRA_DE_BAIXO } from '../../mobile/acimaDaBarraDeBaixo';
import { cn } from '../../utils/cn';
import { separarAgenda } from '../orders/quadroDoDia';
import type { AlertaDeSaude } from './alertasDeSaude';
import { tarefasDoInicio } from './paraFazerAgora';
import { SeuDia } from './SeuDia';
import { ProximosDias } from './ProximosDias';
import { ChameHoje } from './ChameHoje';
import { AvaliacoesDoInicio } from './AvaliacoesDoInicio';
import { SaudeDoSistema } from './SaudeDoSistema';


type Comparativo = { variacao_pct: number | null; rotulo: string };

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { store, storeId, storeSlug } = useStore();
  const storeRoute = storeSlug || storeId || '';

  // Detalhe do pedido em modal (?pedido=<id>) — abre sem sair do Início.
  const { openOrder } = useOrderDetailModal();
  const recarregarRef = useRef<((silencioso?: boolean) => Promise<void>) | null>(null);
  // O que mudar dentro do modal muda os números e as tarefas: recarrega em
  // silêncio (antes ficavam velhos até o F5, 01/12). loadData vem depois: via ref.
  const handleOrderChanged = useCallback(() => {
    void recarregarRef.current?.(true);
  }, []);
  const [versaoDoChecklist, setVersaoDoChecklist] = useState(0);

  // Onboarding wizard: auto-abre 1× no 1º login de loja incompleta (derivado
  // do checklist + flag wizard_seen do backend; markWizardSeen garante 1 vez só).
  const [wizardOpen, setWizardOpen] = useState(false);
  const [alertasDeSaude, setAlertasDeSaude] = useState<AlertaDeSaude[]>([]);
  useEffect(() => {
    if (!storeSlug) return;
    getChecklist(storeSlug).then((c) => {
      setAlertasDeSaude(c.alertas ?? []);
      if (!c.all_done && !c.wizard_seen) {
        setWizardOpen(true);
        markWizardSeen(storeSlug).catch(() => {});
      }
    }).catch(() => {});
  }, [storeSlug]);

  const { checkAndNotify } = useOrderSound();

  // Recebido hoje (today_revenue do /stats). `null` = ainda não se sabe.
  const [recebido, setRecebido] = useState<number | null>(null);
  // Comparativo com ontem: número sozinho não diz se o dia é bom.
  const [cmpHoje, setCmpHoje] = useState<Comparativo | undefined>();
  // Últimos 14 dias da receita, do overview.
  const [serieDaReceita, setSerieDaReceita] = useState<number[]>([]);
  // Conversas esperando resposta. `null` = o overview não respondeu.
  const [conversasEsperando, setConversasEsperando] = useState<number | null>(null);
  // O quadro (em aberto de qualquer dia + entregues de hoje): fonte das
  // tarefas, do "agendado", da régua e dos próximos 7 dias. Uma busca só —
  // antes eram duas iguais (a página e o "Próximos 7 dias"), mais a dos 10
  // recentes, que nenhum bloco mostrava mais.
  const [quadro, setQuadro] = useState<StoreOrder[] | null>(null);
  const [quadroFalhou, setQuadroFalhou] = useState(false);
  const [projectHealth, setProjectHealth] = useState<ProjectHealth | null>(null);
  // Um gate por fonte: cada bloco pinta quando a SUA fonte volta. O /stats
  // (recebido) não espera o overview (18 queries) nem o quadro.
  const [kpisLoading, setKpisLoading] = useState(true);
  const [quadroLoading, setQuadroLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [healthLoading, setHealthLoading] = useState(true);
  const [refreshedAt, setRefreshedAt] = useState(new Date());
  // Bolinha de atualizar gira até a próxima rodada de dados chegar.
  const [atualizando, setAtualizando] = useState(false);
  useEffect(() => setAtualizando(false), [refreshedAt]);
  // Resposta velha não pinta por cima da nova (troca de loja, recarga
  // seguida depois de mexer em dois pedidos).
  const geracao = useRef(0);

  // Mesmo hook (e mesma queryKey) do AiDailySummaryCard: o react-query dedupa.
  const { data: aiSummary, isLoading: aiSummaryLoading } = useAiDailySummary(storeSlug || storeId);

  const loadData = useCallback(async (silencioso = false) => {
    if (!storeId) return;
    const minha = ++geracao.current;
    const atual = () => minha === geracao.current;
    // Silencioso = recarga depois de uma ação: os números trocam no lugar, sem
    // piscar esqueleto a cada pedido mexido.
    if (!silencioso) {
      setKpisLoading(true);
      setQuadroLoading(true);
    }
    setLoadError(false);

    // O card "Saúde do sistema" SÓ é renderizado p/ is_staff (admin). Pra dono de
    // loja comum ele nunca aparece — então NÃO buscar é o certo: era o request mais
    // caro do dashboard (~24 queries, ~4s no cache frio) sendo pago por todo mundo
    // p/ um widget que ninguém via. Staff: fica fora do caminho crítico.
    if (user?.is_staff) {
      setHealthLoading(true);
      dashboardService.getProjectHealth({ store: storeId })
        .then((h) => { if (atual()) setProjectHealth(h); })
        .catch(() => {})
        .finally(() => setHealthLoading(false));
    } else {
      setHealthLoading(false);
    }

    const quadroP = getOrders({ store: storeId, quadro: 1 });
    const statsP = getOrderStats(storeId);
    const overviewP = dashboardService.getOverview({ store: storeId });

    // ── Recebido: pinta assim que o /stats resolve.
    statsP
      .then((stats) => {
        if (!stats || !atual()) return;
        setRecebido(Number(stats.today_revenue || 0));
        setCmpHoje(stats.comparativo?.today);
        const pend = Number(stats.by_status?.pending || 0);
        checkAndNotify(pend);
      })
      .catch(() => {})
      .finally(() => { if (atual()) setKpisLoading(false); });

    // ── Quadro: tarefas, agendado, régua e próximos 7 dias.
    quadroP
      .then((r) => {
        if (!atual()) return;
        setQuadro(r.results);
        setQuadroFalhou(false);
      })
      .catch(() => { if (atual()) setQuadroFalhou(true); })
      .finally(() => { if (atual()) setQuadroLoading(false); });

    // ── Overview: conversas esperando + série da receita.
    //
    // O serviço NUNCA rejeita: na falha devolve um overview zerado com
    // `timestamp: null`. Ler esse zero como dado diria "ninguém esperando
    // resposta" com a conexão caída — por isso o null conta como falha aqui.
    const overviewValido = overviewP.then((o) => {
      if (o && o.timestamp === null) throw new Error('overview indisponível');
      return o;
    });
    overviewValido
      .then((overview) => {
        if (!atual()) return;
        const cv = overview?.conversations;
        // waiting_reply e não by_status.open: o status nasce 'open' e nada
        // nunca fecha, então `open` é o total histórico. Fallback p/ backend antigo.
        if (cv) setConversasEsperando(Number(cv.waiting_reply ?? cv.by_status?.open ?? cv.active ?? 0));
        const sk = (overview as { sparkline?: { revenue?: number[] } })?.sparkline;
        if (sk) setSerieDaReceita(sk.revenue ?? []);
      })
      .catch(() => {});

    // ── Fallback do recebido: o overview só assume quando o /stats FALHA.
    // Com stats OK, ele é a fonte (resolve primeiro, pinta antes).
    Promise.allSettled([statsP, overviewValido]).then(([s, o]) => {
      if (!atual()) return;
      if (s.status === 'rejected' && o.status === 'fulfilled') {
        const ov = o.value?.orders;
        if (ov) {
          setRecebido(Number(ov.revenue_today ?? 0));
          checkAndNotify(Number(ov.by_status?.pending ?? 0));
        }
      }
    });

    // ── Falha TOTAL (as 3 caíram): sem isto passaria por "loja vazia".
    Promise.allSettled([quadroP, statsP, overviewValido]).then((rs) => {
      if (!atual()) return;
      if (rs.every((r) => r.status === 'rejected')) {
        setLoadError(true);
        toast.error('Erro ao carregar dados');
      }
      setRefreshedAt(new Date());
    });
  }, [storeId]); // eslint-disable-line react-hooks/exhaustive-deps

  recarregarRef.current = loadData;
  useEffect(() => {
    // Loja trocada: nada da loja anterior pode aparecer como desta.
    setQuadro(null);
    setRecebido(null);
    setCmpHoje(undefined);
    setSerieDaReceita([]);
    setConversasEsperando(null);
    void loadData();
  }, [loadData]);

  const tarefas = useMemo(
    () =>
      tarefasDoInicio({
        // Encomenda de outro dia não pede nada hoje: ela mora em Próximos 7 dias.
        pedidos: quadro ? separarAgenda(quadro).doDia : [],
        conversasEsperando,
        alertasDeSaude,
        rotaDaLoja: storeRoute,
      }),
    [quadro, conversasEsperando, alertasDeSaude, storeRoute],
  );

  if (!storeId) {
    return (
      <PageShell titulo="Início">
        <EmptyState
          icone={<BuildingStorefrontIcon className="h-8 w-8" />}
          titulo="Nenhuma loja selecionada"
          acao={<Button onClick={() => navigate('/stores')}>Selecionar loja</Button>}
        />
      </PageShell>
    );
  }

  const novoPedido = () => navigate(`/stores/${storeId}/orders/novo`);
  const quadroSemDados = quadro === null && quadroFalhou;

  return (
    // Dono 15/12: sem cabeçalho ("tira esse cabeçalho boa tarde… esse espaço em
    // branco não gostei"). A loja já está no topo do painel; os dados se
    // atualizam pela bolinha do canto, sem recarregar a página.
    <PageShell titulo="Início" tituloOculto>
      <OnboardingWizard
        open={wizardOpen}
        steps={buildWizardSteps(storeId)}
        // Remontar o cartão refaz a busca: os passos feitos no assistente
        // ficavam "pendentes" no Início até o F5 (01/12).
        onClose={() => { setWizardOpen(false); setVersaoDoChecklist((v) => v + 1); }}
      />
      <OnboardingChecklist key={versaoDoChecklist} onContinue={() => setWizardOpen(true)} />

      {/* Detalhe do pedido em modal (aberto via ?pedido=<id>) */}
      <OrderDetailModal onOrderChanged={handleOrderChanged} />

      {/* Lojas juntas (17/12): só para dono de 2+ lojas, e NO TOPO — embaixo do
          dia da loja o dono não achava onde escolher as lojas. */}
      <PainelDoGrupo period="mes" />

      {loadError ? (
        // As três fontes caíram: um aviso só, com o botão. Os blocos abaixo
        // mostrariam três vazios enganosos ("nenhum pedido", "nada a fazer").
        <FalhaAoCarregar titulo="Não foi possível carregar os dados do dashboard" onTentarDeNovo={() => void loadData()} />
      ) : (
        <>
          <SeuDia
            recebido={recebido}
            recebidoCarregando={kpisLoading}
            comparativo={cmpHoje}
            serie={serieDaReceita}
            pedidos={quadro}
            pedidosCarregando={quadroLoading}
            pedidosFalharam={quadroFalhou}
            onTentarDeNovo={() => void loadData()}
            onAbrirPedido={openOrder}
            onNovoPedido={novoPedido}
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            <Secao
              titulo="Para fazer agora"
              className="md:col-span-2 xl:col-span-1"
              acoes={
                <Button size="sm" variant="ghost" onClick={() => navigate(`/stores/${storeRoute}/orders`)}>
                  Quadro
                </Button>
              }
            >
              <ListaDeTarefas
                rotulo="Para fazer agora"
                tarefas={tarefas.map((t) => ({ ...t, acao: { rotulo: t.acao.rotulo, onClick: () => navigate(t.acao.destino) } }))}
                carregando={quadro === null && quadroLoading}
                vazio={
                  quadroSemDados ? (
                    // Sem o quadro não dá para afirmar "tudo em dia". O aviso
                    // com o botão está no "Seu dia", logo acima.
                    <p className="py-6 text-center text-sm text-fg-muted-token">Pedidos indisponíveis</p>
                  ) : (
                    <EmptyState
                      className="py-6"
                      icone={<CheckCircleIcon className="h-8 w-8" />}
                      titulo="Tudo em dia"
                      acao={<Button size="sm" variant="outline" onClick={() => navigate(`/stores/${storeRoute}/orders`)}>Abrir quadro</Button>}
                    />
                  )
                }
              />
            </Secao>

            <ProximosDias
              pedidos={quadro}
              carregando={quadroLoading}
              falhou={quadroFalhou}
              onAbrir={openOrder}
              onNovoPedido={novoPedido}
            />

            <ChameHoje rotaDaLoja={storeRoute} />
          </div>
        </>
      )}

      {/* Um embaixo do outro, largura cheia: lado a lado, um cartão vazio ficava
          menor que o vizinho (dono, 04/12). */}
      <div className="flex flex-col gap-5">
        {/* Vigias: o que foi avisado no WhatsApp do dono. */}
        <VigiasDoDiaCard store={storeSlug || storeId} />
        <AiDailySummaryCard store={storeSlug || storeId} />
        {/* Mesma chamada do resumo (react-query dedupa pela queryKey). */}
        <ForecastPanel forecast={aiSummary?.forecast} loading={aiSummaryLoading} />
        {/* R$ 7.782,96 em 51 carrinhos numa semana (19/09), nunca mostrados. */}
        <CarrinhosAbandonadosCard storeSlug={storeSlug || undefined} />
        <AvaliacoesDoInicio loja={storeSlug || storeId} />
      </div>

      {user?.is_staff && (
        <SaudeDoSistema projectHealth={projectHealth} healthLoading={healthLoading} storeRoute={storeRoute} />
      )}

      <Button
        variant="outline"
        aria-label="Atualizar"
        title={`Atualizado às ${refreshedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}
        disabled={atualizando}
        onClick={() => {
          setAtualizando(true);
          void loadData();
        }}
        className={cn(
          'fixed bottom-5 right-5 z-40 h-11 w-11 rounded-full border-0 bg-surface p-0 shadow-flutuante disabled:cursor-wait disabled:opacity-100',
          ACIMA_DA_BARRA_DE_BAIXO,
        )}
      >
        <ArrowPathIcon className={cn('h-5 w-5', atualizando && 'animate-spin')} />
      </Button>
    </PageShell>
  );
};

export default DashboardPage;
