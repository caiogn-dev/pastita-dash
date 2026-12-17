import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { DashboardPage } from '../DashboardPage';
import * as storesApi from '../../../services/storesApi';
import { dashboardService } from '../../../services';
import { getChecklist } from '../../../services/onboarding';

// O card de carrinhos abandonados tem teste próprio e busca a API ao montar.
jest.mock('../../../components/dashboard/CarrinhosAbandonadosCard', () => ({
  __esModule: true,
  CarrinhosAbandonadosCard: () => null,
}));
jest.mock('../../../components/dashboard/VigiasDoDiaCard', () => ({
  __esModule: true,
  VigiasDoDiaCard: () => null,
}));
// Lojas juntas tem teste próprio (DashboardPage.grupo.test.tsx).
jest.mock('../../../components/grupo/PainelDoGrupo', () => ({
  __esModule: true,
  PainelDoGrupo: () => null,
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
const mockedChecklist = getChecklist as jest.Mock;

/** Onde a página mandou o lojista (pathname + query). */
const Onde: React.FC = () => {
  const l = useLocation();
  return <output data-testid="onde">{`${l.pathname}${l.search}`}</output>;
};

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/']}>
      <DashboardPage />
      <Onde />
    </MemoryRouter>,
  );

const onde = () => screen.getByTestId('onde').textContent;

// Datas no fuso da loja, relativas a hoje (a página usa o relógio de verdade).
const FUSO = 'America/Sao_Paulo';
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: FUSO });
const maisDias = (n: number) => {
  const [a, m, d] = hoje.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n, 12)).toISOString().slice(0, 10);
};

const pedido = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  status: 'confirmed',
  payment_status: 'paid',
  payment_method: 'credit_card',
  delivery_method: 'delivery',
  created_at: new Date().toISOString(),
  customer_name: id,
  total: 10,
  ...extra,
});

const okOrders = { results: [] as unknown[] };
const okStats = { total_orders: 0, today_revenue: 0, by_status: {} };
const okOverview = { conversations: { by_status: { open: 0 } }, orders: { by_status: { pending: 0 } } };

const semClientes = () => ({
  data: { results: [], count: 0 },
  isLoading: false,
  isFetching: false,
  isError: false,
  refetch: jest.fn(),
});

beforeEach(() => {
  jest.clearAllMocks();
  mockClientes = semClientes();
});

describe('DashboardPage — estado de erro no carregamento', () => {
  it('mostra alerta de erro com botão de retry quando TODAS as chamadas falham', async () => {
    mockedApi.getOrders.mockRejectedValue(new Error('rede'));
    mockedApi.getOrderStats.mockRejectedValue(new Error('rede'));
    mockedDash.getOverview.mockRejectedValue(new Error('rede'));

    renderPage();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/não foi possível carregar/i);
    expect(screen.getByRole('button', { name: /tentar novamente/i })).toBeInTheDocument();
    // Um aviso só: os blocos não somam três vazios enganosos embaixo dele.
    expect(screen.queryByText(/nenhum pedido hoje/i)).toBeNull();
    expect(screen.queryByText(/tudo em dia/i)).toBeNull();
  });

  it('não mostra alerta de erro quando ao menos uma chamada é bem-sucedida', async () => {
    mockedApi.getOrders.mockResolvedValue(okOrders as never);
    mockedApi.getOrderStats.mockRejectedValue(new Error('rede'));
    mockedDash.getOverview.mockRejectedValue(new Error('rede'));

    renderPage();

    // O quadro voltou vazio => carga parcial concluída.
    await waitFor(() => expect(screen.getByText(/nenhum pedido hoje/i)).toBeInTheDocument());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('pinta o recebido assim que o /stats volta, SEM esperar overview nem o quadro', async () => {
    // Só o /stats resolve; overview e quadro ficam pendentes para sempre.
    mockedApi.getOrderStats.mockResolvedValue({
      total_orders: 7,
      today_revenue: 123.45,
      by_status: { pending: 2 },
    } as never);
    mockedApi.getOrders.mockReturnValue(new Promise(() => {}) as never);
    mockedDash.getOverview.mockReturnValue(new Promise(() => {}) as never);

    renderPage();

    await waitFor(() => expect(screen.getByText(/R\$\s?123,45/)).toBeInTheDocument());
    // As tarefas saem do quadro: enquanto ele não chega, esqueleto — nunca "tudo em dia".
    expect(screen.getByRole('list', { name: 'Para fazer agora' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText(/tudo em dia/i)).toBeNull();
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

  it('só o quadro caiu: "Seu dia" avisa com o botão, e nada afirma que o dia está vazio', async () => {
    mockedApi.getOrders.mockRejectedValue(new Error('rede'));
    mockedApi.getOrderStats.mockResolvedValue(okStats as never);
    mockedDash.getOverview.mockResolvedValue(okOverview as never);

    renderPage();

    expect(await screen.findByText('Não foi possível carregar os pedidos de hoje')).toBeInTheDocument();
    expect(screen.getByText('Não foi possível carregar as encomendas')).toBeInTheDocument();
    // Um botão para a mesma fonte, não um por bloco.
    expect(screen.getAllByRole('button', { name: /tentar novamente/i })).toHaveLength(1);
    expect(screen.queryByText(/nenhum pedido hoje/i)).toBeNull();
    expect(screen.queryByText(/tudo em dia/i)).toBeNull();
    expect(screen.queryByText(/nenhuma encomenda/i)).toBeNull();
  });

  it('overview que caiu (o serviço devolve zerado com timestamp null) não vira "ninguém esperando" nem R$ 0,00', async () => {
    mockedApi.getOrders.mockResolvedValue({ results: [pedido('a', { status: 'pending', total: 30 })] } as never);
    mockedApi.getOrderStats.mockRejectedValue(new Error('rede'));
    mockedDash.getOverview.mockResolvedValue({
      ...okOverview,
      orders: { by_status: {}, revenue_today: 0 },
      timestamp: null,
    } as never);

    renderPage();

    await screen.findByText('Para confirmar');
    expect(screen.queryByText(/R\$\s?0,00/)).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Seu dia' })).getByText('—')).toBeInTheDocument();
  });
});

describe('Início sem repetição (26/10 → redesign 14/12)', () => {
  it('pendente e conversa sem resposta aparecem UMA vez, como tarefa — sem cartão de indicador', async () => {
    mockedApi.getOrders.mockResolvedValue({ results: [pedido('a', { status: 'pending' })] } as never);
    mockedApi.getOrderStats.mockResolvedValue({ total_orders: 3, today_revenue: 0, by_status: { pending: 1 } } as never);
    mockedDash.getOverview.mockResolvedValue({ conversations: { waiting_reply: 4, by_status: { open: 9 } }, orders: { by_status: {} } } as never);

    renderPage();
    await screen.findByText('Para confirmar');

    expect(screen.queryByRole('navigation', { name: /acesso rápido/i })).toBeNull();
    const tarefas = screen.getByRole('list', { name: 'Para fazer agora' });
    expect(within(tarefas).getByRole('button', { name: 'Quadro: Para confirmar (1)' })).toBeInTheDocument();
    await waitFor(() =>
      expect(within(tarefas).getByRole('button', { name: 'Conversas: Clientes sem resposta (4)' })).toBeInTheDocument(),
    );
    // Os cartões antigos saíram: nenhum rótulo deles na tela.
    for (const rotulo of ['Pedidos hoje', 'Receita hoje', 'Aguardando', 'Esperando resposta']) {
      expect(screen.queryByText(rotulo)).toBeNull();
    }
    expect(screen.queryByText(/aguardando confirmação/i)).toBeNull();
  });

  // Varredura 30/11: "Entregues 622" eram todos desde sempre. As barras de
  // etapa saíram inteiras no redesign — repetiam o quadro.
  it('as barras "Onde estão seus pedidos" saíram, e o total histórico de entregues não aparece', async () => {
    mockedApi.getOrderStats.mockResolvedValue({
      total_orders: 3, today_revenue: 0, by_status: { delivered: 622 }, entregues_hoje: 9,
    } as never);
    mockedApi.getOrders.mockResolvedValue(okOrders as never);
    mockedDash.getOverview.mockResolvedValue(okOverview as never);
    renderPage();
    await screen.findByText(/nenhum pedido hoje/i);
    expect(screen.queryByRole('region', { name: 'Onde estão seus pedidos' })).toBeNull();
    expect(screen.queryByText('622')).toBeNull();
  });
});

describe('Início — redesign 14/12', () => {
  beforeEach(() => {
    mockedApi.getOrderStats.mockResolvedValue(okStats as never);
    mockedDash.getOverview.mockResolvedValue(okOverview as never);
  });

  it('sem pedidos não aparece cartão de "0": vazio com a ação de novo pedido', async () => {
    mockedApi.getOrders.mockResolvedValue(okOrders as never);

    renderPage();

    expect(await screen.findByText('Nenhum pedido hoje')).toBeInTheDocument();
    expect(screen.queryByText(/R\$\s?0,00/)).toBeNull();
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.getByText('Tudo em dia')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Novo pedido' }));
    expect(onde()).toBe('/stores/store-1/orders/novo');
  });

  it('com PIX pendente aparece a tarefa com a contagem, e o botão leva ao quadro em "Recebido"', async () => {
    mockedApi.getOrders.mockResolvedValue({
      results: [
        pedido('a', { status: 'pending', payment_method: 'pix', payment_status: 'pending', total: 40 }),
        pedido('b', { status: 'pending', payment_method: 'pix', payment_status: 'pending', total: 44 }),
      ],
    } as never);

    renderPage();

    const botao = await screen.findByRole('button', { name: 'Quadro: PIX pendente (2)' });
    const linha = botao.closest('li') as HTMLElement;
    expect(linha).toHaveTextContent('2');
    expect(linha).toHaveTextContent(/R\$\s?84,00/);
    // PIX não pago não tem "Confirmar" (trava do servidor): não conta duas vezes.
    expect(screen.queryByText('Para confirmar')).toBeNull();

    fireEvent.click(botao);
    expect(onde()).toBe('/stores/loja-x/orders?status=pending');
  });

  it('a cobrar na entrega leva à expedição, com as formas', async () => {
    mockedApi.getOrders.mockResolvedValue({
      results: [
        pedido('a', { status: 'preparing', payment_method: 'card_on_delivery', payment_status: 'pending' }),
        pedido('b', { status: 'preparing', payment_method: 'cash', payment_status: 'pending' }),
      ],
    } as never);

    renderPage();

    const botao = await screen.findByRole('button', { name: 'Expedição: A cobrar na entrega (2)' });
    expect(botao.closest('li')).toHaveTextContent('1 maquininha · 1 dinheiro');
    fireEvent.click(botao);
    expect(onde()).toBe('/stores/loja-x/expedicao');
  });

  it('produto escondido (alerta de saúde) vira tarefa que leva ao cardápio', async () => {
    mockedApi.getOrders.mockResolvedValue(okOrders as never);
    mockedChecklist.mockResolvedValueOnce({
      all_done: true, wizard_seen: true, alertas: [{ key: 'produto_escondido', quantidade: 3 }],
    });

    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Cardápio: Produtos escondidos (3)' }));
    expect(onde()).toBe('/stores/loja-x/products');
  });

  it('"Seu dia": recebido (do /stats) ao lado do agendado de hoje e quantos pedidos', async () => {
    mockedApi.getOrderStats.mockResolvedValue({ ...okStats, today_revenue: 50 } as never);
    mockedApi.getOrders.mockResolvedValue({
      results: [
        pedido('a', { total: 30 }),
        pedido('b', { status: 'delivered', total: 45.5 }),
        pedido('amanha', { scheduled_date: maisDias(1), total: 999 }),
      ],
    } as never);

    renderPage();

    const dia = await screen.findByRole('region', { name: 'Seu dia' });
    await waitFor(() => expect(within(dia).getByText(/R\$\s?75,50/)).toBeInTheDocument());
    expect(within(dia).getByText(/R\$\s?50,00/)).toBeInTheDocument();
    expect(within(dia).getByText('2 pedidos para hoje')).toBeInTheDocument();
    expect(within(dia).getByRole('group', { name: 'Linha do dia' })).toBeInTheDocument();
  });

  it('próximos 7 dias: sete barras clicáveis; a escolhida mostra as encomendas do dia e abre o pedido', async () => {
    mockedApi.getOrders.mockResolvedValue({
      results: [
        pedido('ana', { customer_name: 'Ana', scheduled_date: maisDias(1), scheduled_time: '11:00-12:00', total: 40 }),
        pedido('bruno', { customer_name: 'Bruno', scheduled_date: maisDias(3), total: 25 }),
      ],
    } as never);

    renderPage();

    const semana = await screen.findByRole('group', { name: 'Encomendas por dia' });
    const barras = within(semana).getAllByRole('button');
    expect(barras).toHaveLength(7);
    // Dia sem nada não é clicável.
    expect(barras[1]).toBeDisabled();
    // Abre no primeiro dia com encomenda.
    expect(barras[0]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Ana/ })).toBeInTheDocument();

    fireEvent.click(barras[2]);
    expect(barras[2]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: /Ana/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Bruno/ }));
    expect(mockOpenOrder).toHaveBeenCalledWith('bruno');
  });

  it('"Chame hoje": quem está parando de pedir, com o botão de chamar no WhatsApp', async () => {
    mockedApi.getOrders.mockResolvedValue(okOrders as never);
    mockClientes = {
      ...semClientes(),
      data: {
        results: [{ id: 'c1', user_name: 'Maria Lima', whatsapp: '(63) 99999-0000', phone: '', dias_sem_comprar: 38 }],
        count: 12,
      },
    };

    renderPage();

    const chame = await screen.findByRole('region', { name: 'Chame hoje' });
    expect(mockUseCustomers).toHaveBeenCalledWith('loja-x', '', 1, 5, 'em_risco');
    expect(within(chame).getByText('Maria Lima')).toBeInTheDocument();
    expect(within(chame).getByText('38 dias sem pedir')).toBeInTheDocument();
    expect(within(chame).getByText('(12)')).toBeInTheDocument();

    fireEvent.click(within(chame).getByRole('button', { name: 'Chamar Maria Lima no WhatsApp' }));
    expect(onde()).toBe('/inbox/whatsapp?search=63999990000');

    fireEvent.click(within(chame).getByRole('button', { name: /ver todos/i }));
    expect(onde()).toBe('/stores/loja-x/customers?segmento=em_risco');
  });

  it('"Chame hoje" que falhou diz que falhou — não "ninguém parando de pedir"', async () => {
    mockedApi.getOrders.mockResolvedValue(okOrders as never);
    const refetch = jest.fn();
    mockClientes = { data: undefined, isLoading: false, isFetching: false, isError: true, refetch };

    renderPage();

    const chame = await screen.findByRole('region', { name: 'Chame hoje' });
    expect(within(chame).getByRole('alert')).toHaveTextContent('Não foi possível carregar os clientes');
    expect(within(chame).queryByText(/ninguém parando/i)).toBeNull();
    fireEvent.click(within(chame).getByRole('button', { name: /tentar novamente/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
