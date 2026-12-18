import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

// api.ts/logger.ts usam import.meta.env (Vite-only); mockar evita avaliação pelo ts-jest.
jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('../../../services/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));
jest.mock('../../../services/storesApi');
jest.mock('../../../services', () => ({ getErrorMessage: (e: unknown) => String(e) }));
jest.mock('../../../hooks', () => ({
  useStore: () => ({ storeId: 'loja-1', storeSlug: 'loja-1' }),
  useDebounce: (v: unknown) => v,
}));
jest.mock('../../../hooks/queries/useSaldoDoCliente', () => ({
  // O saldo alimenta um bloco de apoio na ficha. Mesma razão do RFM abaixo:
  // sem o mock, o `useQuery` real exigiria um QueryClientProvider aqui.
  useSaldoDoCliente: () => ({ data: null }),
}));
jest.mock('../../../hooks/queries/useReports', () => ({
  // O relatório de RFM alimenta um selo na ficha; estes testes são sobre o
  // estado de erro dos KPIs. Sem o mock, o `useQuery` real exigiria um
  // QueryClientProvider aqui só por causa de um dado de apoio.
  useAnalyticsReport: () => ({ data: undefined, isLoading: false }),
}));
jest.mock('../../../utils/avatar', () => ({ getAvatarColor: () => '#888', getInitials: () => 'MS' }));
jest.mock('react-router-dom', () => ({
  useSearchParams: () => [new URLSearchParams(), jest.fn()],
  useNavigate: () => jest.fn(),
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

// Lista de clientes sempre carregada (não é o alvo do teste); só variamos o stats.
// Desde o redesign (14/12) a lista é a base inteira (`useBaseDeClientes`).
const customersRefetch = jest.fn();
jest.mock('../useBaseDeClientes', () => ({
  LOTE_DA_BASE: 500,
  LOTES_NO_MAXIMO: 20,
  useBaseDeClientes: () => ({
    clientes: [], total: 0, temDados: true, buscando: false, falhou: false, cortada: false,
    pedidosDoQuadro: [], refetch: customersRefetch,
  }),
}));
jest.mock('../../../hooks/queries/useCustomerOrders', () => ({
  useCustomerOrders: () => ({ data: null, isLoading: false, fetchStatus: 'idle' }),
}));

// Controlável por teste: o estado do useCustomerStats.
const statsRefetch = jest.fn();
let statsState: { data: unknown; isError: boolean; isFetching: boolean } = {
  data: undefined,
  isError: false,
  isFetching: false,
};
jest.mock('../../../hooks/queries/useCustomerStats', () => ({
  useCustomerStats: () => ({ ...statsState, refetch: statsRefetch }),
}));

import { CustomersPage } from '../CustomersPage';

beforeEach(() => {
  statsRefetch.mockClear();
  customersRefetch.mockClear();
});

test('stats falha sem cache → mostra erro nos KPIs em vez de zeros enganosos', () => {
  statsState = { data: undefined, isError: true, isFetching: false };
  render(<CustomersPage />);

  // Não pode exibir os KPIs zerados (enganam o lojista a achar que perdeu tudo).
  expect(screen.queryByText('Receita total')).not.toBeInTheDocument();
  expect(screen.queryByText(/R\$ 0,00/)).not.toBeInTheDocument();

  // Mostra estado de erro acionável — na linha de resumo, que substituiu os
  // quatro cartões (redesign 14/12).
  expect(screen.getByText(/não foi possível carregar a receita/i)).toBeInTheDocument();
  const retry = screen.getByRole('button', { name: /tentar novamente/i });
  fireEvent.click(retry);
  expect(statsRefetch).toHaveBeenCalled();
});

test('stats com dados → renderiza os KPIs reais, sem estado de erro', () => {
  statsState = {
    data: { total: 42, active: 30, with_orders: 12, total_revenue: 1500 },
    isError: false,
    isFetching: false,
  };
  render(<CustomersPage />);

  // A receita do servidor (a régua de Pagamentos) é um dos números da faixa.
  expect(screen.getByTestId('resumo-da-base')).toHaveTextContent(/Em pedidos pagos\s*R\$\s*1\.500,00/);
  // "Ativos 30" (cadastro habilitado) saiu: tinha o mesmo nome da aba que
  // conta quem compra, com outro número.
  expect(screen.queryByText('Ativos')).not.toBeInTheDocument();
  expect(screen.queryByText(/não foi possível carregar a receita/i)).not.toBeInTheDocument();
});
