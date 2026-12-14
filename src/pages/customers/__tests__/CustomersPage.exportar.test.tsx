/**
 * Exportar clientes respeita a aba e a busca.
 *
 * Desde o redesign (14/12) as abas são por ritmo, que o servidor não filtra:
 * a planilha sai das mesmas linhas que a tabela mostra.
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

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
jest.mock('../../../hooks/queries/useSaldoDoCliente', () => ({ useSaldoDoCliente: () => ({ data: null }) }));
jest.mock('../../../hooks/queries/useReports', () => ({
  useAnalyticsReport: () => ({ data: undefined, isLoading: false }),
}));
jest.mock('../../../hooks/queries/useCustomerStats', () => ({
  useCustomerStats: () => ({ data: undefined, isError: false, isFetching: false, refetch: jest.fn() }),
}));
jest.mock('../../../hooks/queries/useCustomerOrders', () => ({
  useCustomerOrders: () => ({ data: null, isLoading: false, fetchStatus: 'idle' }),
}));
jest.mock('../../../utils/avatar', () => ({ getAvatarColor: () => '#888', getInitials: () => 'AN' }));
jest.mock('react-router-dom', () => ({
  useSearchParams: () => [new URLSearchParams('aba=parando&busca=ana'), jest.fn()],
  useNavigate: () => jest.fn(),
}));
jest.mock('../../../services/reports', () => ({ downloadBlob: jest.fn() }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

// Ana Paula: parando e bate com "ana". Juliana: bate com "ana", mas está no
// ritmo. Leani: parando, mas não bate com a busca.
const CLIENTES = [
  { id: 'c1', user_name: 'Ana Paula', user_email: 'a@x.com', phone: '5511975373744',
    whatsapp: '5511975373744', gasto_real: 1152.33, pedidos_reais: 32, perfil: 'vip',
    dias_sem_comprar: 20, intervalo_de_costume: 7, tags: [], is_active: true, created_at: '2026-01-01T00:00:00Z' },
  { id: 'c2', user_name: 'Juliana', user_email: 'j@x.com', phone: '5563999190000',
    whatsapp: '5563999190000', gasto_real: 300, pedidos_reais: 9, perfil: 'vip',
    dias_sem_comprar: 2, intervalo_de_costume: 7, tags: [], is_active: true, created_at: '2026-01-01T00:00:00Z' },
  { id: 'c3', user_name: 'Leani', user_email: 'l@x.com', phone: '5563999192628',
    whatsapp: '5563999192628', gasto_real: 89.9, pedidos_reais: 9, perfil: 'vip',
    dias_sem_comprar: 25, intervalo_de_costume: 7, tags: [], is_active: true, created_at: '2026-01-01T00:00:00Z' },
];
jest.mock('../useBaseDeClientes', () => ({
  LOTE_DA_BASE: 500,
  LOTES_NO_MAXIMO: 20,
  useBaseDeClientes: () => ({
    clientes: CLIENTES, total: 3, temDados: true, buscando: false, falhou: false, cortada: false,
    pedidosDoQuadro: [], refetch: jest.fn(),
  }),
}));

const textoDoBlob = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result));
    leitor.readAsText(blob);
  });

import { CustomersPage } from '../CustomersPage';
import { exportarClientes } from '../../../services/storesApi';
import { downloadBlob } from '../../../services/reports';

/** Do admin do Prefiro: a aba que o lojista está vendo vira planilha. */
it('exporta a aba e a busca da tela', async () => {
  render(<CustomersPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Exportar' }));
  await waitFor(() => expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'clientes-parando.csv'));
  const planilha = await textoDoBlob((downloadBlob as jest.Mock).mock.calls[0][0]);
  expect(planilha).toContain('Ana Paula');
  expect(planilha).not.toContain('Juliana');
  expect(planilha).not.toContain('Leani');
  // A exportação do servidor filtra pela régua fixa, não pelo ritmo.
  expect(exportarClientes).not.toHaveBeenCalled();
});
