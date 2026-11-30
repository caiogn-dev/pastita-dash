import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DashboardPage } from '../DashboardPage';
import * as storesApi from '../../../services/storesApi';
import { dashboardService } from '../../../services';

// O card de carrinhos abandonados tem teste próprio e busca a API ao montar.
jest.mock('../../../components/dashboard/CarrinhosAbandonadosCard', () => ({
  __esModule: true,
  CarrinhosAbandonadosCard: () => null,
}));
jest.mock('../../../components/dashboard/VigiasDoDiaCard', () => ({
  __esModule: true,
  VigiasDoDiaCard: () => null,
}));

// ── Mocks das dependências pesadas do dashboard ──────────────────────────────
jest.mock('../../../services/storesApi', () => ({
  getOrders: jest.fn(),
  getOrderStats: jest.fn(),
  updateOrderStatus: jest.fn(),
}));

jest.mock('../../../services', () => ({
  dashboardService: {
    getOverview: jest.fn(),
    getProjectHealth: jest.fn(),
  },
}));

jest.mock('../../../services/onboarding', () => ({
  getChecklist: jest.fn().mockResolvedValue({ all_done: true, wizard_seen: true }),
  markWizardSeen: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../../hooks', () => ({
  useStore: () => ({ storeId: 'store-1', storeSlug: 'loja-x' }),
  useOrderDetailModal: () => ({ openOrder: jest.fn() }),
}));

jest.mock('../../../stores/authStore', () => ({
  useAuthStore: () => ({ user: { is_staff: false } }),
}));

jest.mock('../../../hooks/useOrderSound', () => ({
  useOrderSound: () => ({ checkAndNotify: jest.fn() }),
}));

// Componentes filhos pesados renderizam nada — foco é o estado de erro da página.
// useAiDailySummary -> services/ai -> services/api, que lê import.meta.env e
// quebra no jest. O painel de previsão é testado à parte (ForecastPanel).
// A home passou a mostrar as avaliações.
jest.mock('../../../hooks/queries/useAvaliacoesDaLoja', () => ({
  useAvaliacoesDaLoja: () => ({ data: undefined, isLoading: false }),
}));

jest.mock('../../../hooks/queries/useAiDailySummary', () => ({
  useAiDailySummary: () => ({ data: undefined, isLoading: false }),
  aiDailySummaryQueryKey: () => ['ai-daily-summary'],
}));
jest.mock('../../../components/dashboard/ForecastPanel', () => ({ __esModule: true, default: () => null }));
jest.mock('../../../components/onboarding/OnboardingChecklist', () => ({ __esModule: true, default: () => null }));
jest.mock('../../../components/onboarding/wizard/OnboardingWizard', () => ({ __esModule: true, default: () => null }));
jest.mock('../../../components/onboarding/wizard/buildWizardSteps', () => ({ buildWizardSteps: () => [] }));
jest.mock('../../../components/orders/OrderDetailModal', () => ({ __esModule: true, OrderDetailModal: () => null }));
// Resumo IA usa react-query + services/api (import.meta) — fora do foco deste teste.
jest.mock('../../../components/dashboard/AiDailySummaryCard', () => ({ __esModule: true, AiDailySummaryCard: () => null }));

const mockedApi = storesApi as jest.Mocked<typeof storesApi>;
const mockedDash = dashboardService as jest.Mocked<typeof dashboardService>;

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/']}>
      <DashboardPage />
    </MemoryRouter>,
  );

const okOrders = { results: [] as unknown[] };
const okStats = { total_orders: 0, today_revenue: 0, by_status: {} };
const okOverview = { conversations: { by_status: { open: 0 } }, orders: { by_status: { pending: 0 } } };

describe('DashboardPage — estado de erro no carregamento', () => {
  beforeEach(() => jest.clearAllMocks());

  it('mostra alerta de erro com botão de retry quando TODAS as chamadas falham', async () => {
    mockedApi.getOrders.mockRejectedValue(new Error('rede'));
    mockedApi.getOrderStats.mockRejectedValue(new Error('rede'));
    mockedDash.getOverview.mockRejectedValue(new Error('rede'));

    renderPage();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/não foi possível carregar/i);
    expect(screen.getByRole('button', { name: /tentar novamente/i })).toBeInTheDocument();
  });

  it('não mostra alerta de erro quando ao menos uma chamada é bem-sucedida', async () => {
    mockedApi.getOrders.mockResolvedValue(okOrders as never);
    mockedApi.getOrderStats.mockRejectedValue(new Error('rede'));
    mockedDash.getOverview.mockRejectedValue(new Error('rede'));

    renderPage();

    // A tabela sai do loading (render dos pedidos) => carga parcial concluída.
    await waitFor(() => expect(screen.getByText(/nenhum pedido ainda/i)).toBeInTheDocument());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('pinta os KPIs assim que o /stats volta, SEM esperar overview nem a lista', async () => {
    // Só o /stats resolve; overview e lista ficam pendentes para sempre.
    // Antes, o Promise.allSettled prendia os 3 números até o mais lento dos três.
    mockedApi.getOrderStats.mockResolvedValue({
      total_orders: 7,
      today_revenue: 123.45,
      by_status: { pending: 2 },
    } as never);
    mockedApi.getOrders.mockReturnValue(new Promise(() => {}) as never);
    mockedDash.getOverview.mockReturnValue(new Promise(() => {}) as never);

    renderPage();

    // Receita hoje já formatada e "Aguardando" já preenchidos, mesmo com os
    // outros dois requests ainda pendentes.
    await waitFor(() => expect(screen.getByText(/R\$\s?123,45/)).toBeInTheDocument());
    expect(screen.getByText('7')).toBeInTheDocument();
    // pending=2 aparece no card "Aguardando" E no pipeline "Pendentes" — os dois
    // saem do /stats, então ambos já pintados sem overview/lista.
    expect(screen.getAllByText('2').length).toBeGreaterThanOrEqual(2);
  });

  it('o botão "Tentar novamente" refaz as chamadas de carregamento', async () => {
    mockedApi.getOrders.mockRejectedValue(new Error('rede'));
    mockedApi.getOrderStats.mockRejectedValue(new Error('rede'));
    mockedDash.getOverview.mockRejectedValue(new Error('rede'));

    renderPage();

    await screen.findByRole('alert');
    const callsBefore = mockedApi.getOrders.mock.calls.length;

    // Na nova tentativa, deixa uma chamada passar para o erro sumir.
    mockedApi.getOrders.mockResolvedValue(okOrders as never);
    mockedApi.getOrderStats.mockResolvedValue(okStats as never);
    mockedDash.getOverview.mockResolvedValue(okOverview as never);

    fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));

    await waitFor(() => expect(mockedApi.getOrders.mock.calls.length).toBeGreaterThan(callsBefore));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });
});

describe('Início sem repetição (26/10)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sem faixa "Acesso rápido" (o menu já é por tarefa) e pendente não vira 4º bloco', async () => {
    mockedApi.getOrders.mockResolvedValue(okOrders as never);
    mockedApi.getOrderStats.mockResolvedValue({ total_orders: 3, today_revenue: 0, by_status: { pending: 2, preparing: 1 } } as never);
    mockedDash.getOverview.mockResolvedValue({ conversations: { by_status: { open: 4 } }, orders: { by_status: {} } } as never);

    renderPage();
    await waitFor(() => expect(screen.getByText(/nenhum pedido ainda/i)).toBeInTheDocument());

    expect(screen.queryByRole('navigation', { name: /acesso rápido/i })).toBeNull();
    // Pendente e conversa sem resposta já são cartões clicáveis no topo; o
    // "Precisa de você" fica para o que não aparece em outro lugar.
    expect(screen.queryByText(/aguardando confirmação/i)).toBeNull();
    expect(screen.queryByText(/clientes? esperando resposta/i)).toBeNull();
    expect(screen.queryByText(/pedidos? em preparo/i)).toBeNull();
  });
});


describe('DashboardPage — "Onde estão seus pedidos"', () => {
  beforeEach(() => jest.clearAllMocks());

  // Varredura 30/11: "Entregues 622" eram todos desde sempre.
  it('Entregues conta só os de hoje (entregues_hoje), não o total histórico', async () => {
    mockedApi.getOrderStats.mockResolvedValue({
      total_orders: 3, today_revenue: 0, by_status: { delivered: 622 }, entregues_hoje: 9,
    } as never);
    mockedApi.getOrders.mockReturnValue(new Promise(() => {}) as never);
    mockedDash.getOverview.mockReturnValue(new Promise(() => {}) as never);
    renderPage();
    expect(await screen.findByLabelText('Entregues hoje: 9')).toBeInTheDocument();
    expect(screen.queryByText('622')).toBeNull();
  });
});
