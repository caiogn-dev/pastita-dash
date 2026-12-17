/** Início com as lojas juntas (17/12): aparece com 2+ lojas, some calado sem o endpoint. */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import api from '../../../services/api';
import { DEZEMBRO } from '../../../components/grupo/__tests__/fixtures';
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

// O painel do grupo é o de verdade; só a rede é falsa.
jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), put: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));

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

const mockOpenOrder = jest.fn();
jest.mock('../../../hooks', () => ({
  useStore: () => ({ storeId: 'store-1', storeSlug: 'loja-x' }),
  useOrderDetailModal: () => ({ openOrder: mockOpenOrder }),
}));

jest.mock('../../../stores/authStore', () => ({
  useAuthStore: () => ({ user: { is_staff: false } }),
}));

jest.mock('../../../hooks/useOrderSound', () => ({
  useOrderSound: () => ({ checkAndNotify: jest.fn() }),
}));

// "Chame hoje" lê a lista de Clientes (segmento em risco) pelo hook da tela de
// Clientes; aqui ele é controlável por teste.
let mockClientes: { data: unknown; isLoading: boolean; isFetching: boolean; isError: boolean; refetch: jest.Mock };
const mockUseCustomers = jest.fn();
jest.mock('../../../hooks/queries/useCustomers', () => ({
  useCustomers: (...args: unknown[]) => {
    mockUseCustomers(...args);
    return mockClientes;
  },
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
const mockedGet = api.get as jest.Mock;

const renderPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={['/']}>
      <QueryClientProvider client={client}>
        <DashboardPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  mockClientes = { data: { results: [], count: 0 }, isLoading: false, isFetching: false, isError: false, refetch: jest.fn() };
  mockedApi.getOrders.mockResolvedValue({ results: [] } as never);
  mockedApi.getOrderStats.mockResolvedValue({ total_orders: 0, today_revenue: 0, by_status: {} } as never);
  mockedDash.getOverview.mockResolvedValue({ conversations: { by_status: { open: 0 } }, orders: { by_status: { pending: 0 } } } as never);
});

describe('DashboardPage — lojas juntas', () => {
  it('Início mostra o painel do grupo quando o dono tem 2+ lojas', async () => {
    mockedGet.mockImplementation((url: string) =>
      url === '/stores/grupo/numeros/'
        ? Promise.resolve({ data: JSON.parse(JSON.stringify(DEZEMBRO)) })
        : Promise.reject({ response: { status: 404 } }));
    renderPage();
    expect(await screen.findByRole('region', { name: 'Lojas selecionadas' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Por marca' })).toBeInTheDocument();
    expect(mockedGet).toHaveBeenCalledWith('/stores/grupo/numeros/', { params: { period: 'mes' } });
  });

  it('o seletor de lojas é a PRIMEIRA coisa do Início, antes do dia da loja (dono 17/12: "aonde eu seleciono?")', async () => {
    mockedGet.mockImplementation((url: string) =>
      url === '/stores/grupo/numeros/'
        ? Promise.resolve({ data: JSON.parse(JSON.stringify(DEZEMBRO)) })
        : Promise.reject({ response: { status: 404 } }));
    renderPage();
    const seletor = await screen.findByRole('region', { name: 'Lojas selecionadas' });
    const dia = await screen.findByRole('heading', { name: 'Para fazer agora' });
    // eslint-disable-next-line no-bitwise
    expect(seletor.compareDocumentPosition(dia) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('Início não mostra nada e não avisa erro quando a API devolve 404', async () => {
    mockedGet.mockRejectedValue({ response: { status: 404 } });
    renderPage();
    await waitFor(() => expect(mockedGet).toHaveBeenCalledWith('/stores/grupo/numeros/', expect.anything()));
    expect(screen.queryByRole('region', { name: 'Lojas selecionadas' })).not.toBeInTheDocument();
    const toast = jest.requireMock('react-hot-toast').default;
    expect(toast.error).not.toHaveBeenCalled();
  });
});
