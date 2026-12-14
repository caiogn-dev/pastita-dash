/**
 * Lixeirinha em cada endereço da ficha do cliente (10/12).
 *
 * O dono não conseguia apagar endereço repetido: a ficha só mostrava, e o
 * "Remover" ficava escondido dentro de "Editar". Agora cada endereço da ficha
 * tem a lixeira; confirma, apaga só aquele e a ficha se atualiza na hora.
 */
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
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
jest.mock('../../../hooks/useOrderDetailModal', () => ({
  useOrderDetailModal: () => ({ openOrder: jest.fn() }),
}));
jest.mock('../../../utils/avatar', () => ({ getAvatarColor: () => '#888', getInitials: () => 'FL' }));
jest.mock('react-router-dom', () => ({
  useSearchParams: () => [new URLSearchParams('cliente=c1'), jest.fn()],
  useNavigate: () => jest.fn(),
}));
jest.mock('../../../services/reports', () => ({ downloadBlob: jest.fn() }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

const CASA = { id: 'e1', street: 'Quadra 602 Sul', number: '9', complement: 'Hospital IOP', neighborhood: 'Plano Diretor Sul', city: 'Palmas', state: 'TO', is_default: true };
const COPIA = { ...CASA, id: 'e2', complement: 'Hospital iop! IOP', is_default: false };
const VAZIO = { id: 'e3', street: '', number: '', complement: '', neighborhood: '', city: 'Palmas', state: 'TO', is_default: false };
const FLAVIA = {
  id: 'c1', user_name: 'Flávia', user_email: 'f@x.com', phone: '5563999990000', whatsapp: '5563999990000',
  gasto_real: 100, pedidos_reais: 3, perfil: 'regular', dias_sem_comprar: 2, tags: [], is_active: true,
  created_at: '2026-01-01T00:00:00Z', address_list: [CASA, COPIA, VAZIO],
};
const refetch = jest.fn();
// `?cliente=c1` é o endereço antigo da ficha (hoje `?abrir=`): continua abrindo.
jest.mock('../useBaseDeClientes', () => ({
  LOTE_DA_BASE: 500,
  LOTES_NO_MAXIMO: 20,
  useBaseDeClientes: () => ({
    clientes: [FLAVIA], total: 1, temDados: true, buscando: false, falhou: false, cortada: false,
    pedidosDoQuadro: [], refetch,
  }),
}));

import { CustomersPage } from '../CustomersPage';
import { excluirEnderecoDoCliente } from '../../../services/storesApi';

const ficha = () => screen.getByRole('dialog', { name: /Ficha de Flávia/ });

it('cada endereço da ficha tem lixeira, inclusive o vazio', () => {
  render(<CustomersPage />);
  expect(within(ficha()).getAllByRole('button', { name: /^Excluir endereço/ })).toHaveLength(3);
});

it('confirma, apaga só aquele endereço e a ficha atualiza na hora', async () => {
  (excluirEnderecoDoCliente as jest.Mock).mockResolvedValue({ ...FLAVIA, address_list: [CASA, VAZIO] });
  render(<CustomersPage />);
  const lixeiras = within(ficha()).getAllByRole('button', { name: /^Excluir endereço/ });
  fireEvent.click(lixeiras[1]);
  fireEvent.click(await screen.findByRole('button', { name: 'Excluir endereço' }));
  await waitFor(() => expect(excluirEnderecoDoCliente).toHaveBeenCalledWith('c1', 'e2'));
  await waitFor(() => expect(within(ficha()).getAllByRole('button', { name: /^Excluir endereço/ })).toHaveLength(2));
  expect(within(ficha()).getByText('Endereços (2)')).toBeInTheDocument();
  expect(refetch).toHaveBeenCalled();
});

it('cancelar não apaga nada', async () => {
  (excluirEnderecoDoCliente as jest.Mock).mockClear();
  render(<CustomersPage />);
  fireEvent.click(within(ficha()).getAllByRole('button', { name: /^Excluir endereço/ })[0]);
  fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
  expect(excluirEnderecoDoCliente).not.toHaveBeenCalled();
});
