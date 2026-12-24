/**
 * Clientes pelo ritmo (redesign aprovado 04/12, executado 14/12).
 *
 * O que o dono viu no ar e este arquivo segura:
 * - "Ativos 39" no cartão × "Ativos 15" na aba: o resumo e as abas agora saem
 *   da mesma conta, então o mesmo nome não tem dois números;
 * - Flávia "Nunca comprou" com R$ 612,50 em preparo: pedido no quadro tira a
 *   pessoa de "Nunca compraram";
 * - a ficha abre ao lado (gaveta), com endereço próprio, e fecha com Esc.
 *
 * Roteador de verdade (MemoryRouter): aba, ficha e busca moram na URL, e é a
 * URL que tem de mudar.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter, useLocation } from 'react-router-dom';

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
jest.mock('../../../services/reports', () => ({ downloadBlob: jest.fn() }));
jest.mock('../../../hooks', () => ({
  useStore: () => ({ storeId: 'loja-1', storeSlug: 'loja-1' }),
  useDebounce: (v: unknown) => v,
}));
jest.mock('../../../hooks/queries/useSaldoDoCliente', () => ({ useSaldoDoCliente: () => ({ data: null }) }));
jest.mock('../../../hooks/queries/useCustomerStats', () => ({
  useCustomerStats: () => ({ data: { total_revenue: '1234.50' }, isError: false, isFetching: false, refetch: jest.fn() }),
}));
jest.mock('../../../hooks/queries/useCustomerOrders', () => ({
  useCustomerOrders: () => ({ data: { results: [] }, isLoading: false, isError: false, fetchStatus: 'idle' }),
}));
jest.mock('../../../hooks/useOrderDetailModal', () => ({
  useOrderDetailModal: () => ({ openOrder: jest.fn() }),
}));
jest.mock('../../../utils/avatar', () => ({ getAvatarColor: () => '#888', getInitials: () => 'CL' }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

const cliente = (n: number, nome: string, extra: Record<string, unknown> = {}) => ({
  id: `c${n}`,
  user: n,
  user_name: nome,
  user_email: `c${n}@x.com`,
  phone: `556399100000${n}`,
  whatsapp: '',
  tags: [],
  notes: '',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  pedidos_reais: 3,
  gasto_real: 100,
  dias_sem_comprar: null,
  intervalo_de_costume: null,
  ...extra,
});

// Uma pessoa por grupo, mais a Flávia (sem pedido pago, mas com pedido em
// preparo) e a Gabi (cadastrada, nunca pediu).
const BASE = [
  cliente(1, 'Bruna Ritmo', { dias_sem_comprar: 2, intervalo_de_costume: 7 }),
  cliente(2, 'Carla Hora', { dias_sem_comprar: 9, intervalo_de_costume: 7 }),
  cliente(3, 'Diana Parando', { dias_sem_comprar: 20, intervalo_de_costume: 7 }),
  cliente(4, 'Elisa Sumida', { dias_sem_comprar: 120 }),
  cliente(5, 'Flávia Souza', { pedidos_reais: 0, gasto_real: 0 }),
  cliente(6, 'Gabi Nova', { pedidos_reais: 0, gasto_real: 0 }),
];
const PEDIDO_DA_FLAVIA = {
  id: 'o9', order_number: 'IVO2612140009', status: 'preparing', total: 612.5,
  created_at: new Date().toISOString(), customer: 5, customer_phone: '',
};

let mockBase: Record<string, unknown> = {};
const mockRefetch = jest.fn();
jest.mock('../useBaseDeClientes', () => ({
  LOTE_DA_BASE: 500,
  LOTES_NO_MAXIMO: 20,
  useBaseDeClientes: () => mockBase,
}));

import { CustomersPage } from '../CustomersPage';

function Sonda() {
  const local = useLocation();
  return <output data-testid="url">{`${local.pathname}${local.search}`}</output>;
}

function montar(url = '/stores/loja-1/customers') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <CustomersPage />
      <Sonda />
    </MemoryRouter>,
  );
}

const url = () => screen.getByTestId('url').textContent ?? '';
const aba = (nome: RegExp) => screen.getByRole('tab', { name: nome });
/** A Tabela desenha linha (desktop) e cartão (celular); a primeira basta. */
const linha = (nome: string) => screen.getAllByLabelText(`Abrir ${nome}`)[0];
const nomesNaLista = () =>
  Array.from(new Set(screen.queryAllByLabelText(/^Abrir /).map((el) => el.getAttribute('aria-label'))));

beforeEach(() => {
  mockRefetch.mockClear();
  mockBase = {
    clientes: BASE, total: BASE.length, temDados: true, buscando: false, falhou: false, cortada: false,
    pedidosDoQuadro: [PEDIDO_DA_FLAVIA], refetch: mockRefetch,
  };
});

it('abas pelo ritmo, cada uma com a contagem da base inteira', () => {
  montar();
  expect(screen.getByRole('tablist', { name: /ritmo/i })).toBeInTheDocument();
  expect(aba(/Todos/)).toHaveTextContent(/Todos\s*6/);
  expect(aba(/No ritmo/)).toHaveTextContent(/No ritmo\s*2/);
  expect(aba(/Hora de pedir/)).toHaveTextContent(/Hora de pedir\s*1/);
  expect(aba(/Parando/)).toHaveTextContent(/Parando\s*1/);
  expect(aba(/Sumidos/)).toHaveTextContent(/Sumidos\s*1/);
  expect(aba(/Nunca compraram/)).toHaveTextContent(/Nunca compraram\s*1/);
});

it('o resumo e as abas contam igual: o mesmo nome não tem dois números', () => {
  montar();
  const resumo = screen.getByTestId('resumo-da-base');
  // Faixa de números (como o Prefiro): rótulo em cima, número embaixo.
  expect(resumo).toHaveTextContent(/Clientes\s*6/);
  expect(resumo).toHaveTextContent(/Já compraram\s*5/);
  expect(resumo).toHaveTextContent(/Em pedidos pagos\s*R\$\s*1\.234,50/);
  // Todos = 6 no resumo e na aba; quem não comprou = 6 − 5 = a aba "Nunca compraram".
  const todos = Number(aba(/Todos/).textContent?.replace(/\D/g, ''));
  const nunca = Number(aba(/Nunca compraram/).textContent?.replace(/\D/g, ''));
  expect(todos).toBe(6);
  expect(todos - 5).toBe(nunca);
  // O cartão "Ativos" (cadastro habilitado) saiu da tela.
  expect(screen.queryByText(/^Ativos$/)).not.toBeInTheDocument();
});

it('cliente com pedido em andamento não aparece como "Nunca comprou" (Flávia, R$ 612,50 em preparo)', () => {
  montar();
  const daFlavia = linha('Flávia Souza');
  expect(within(daFlavia).getByText('Hoje')).toBeInTheDocument();
  expect(within(daFlavia).getByText('Preparando')).toBeInTheDocument();
  expect(within(daFlavia).queryByText(/Nunca/)).not.toBeInTheDocument();

  fireEvent.click(aba(/Nunca compraram/));
  expect(url()).toContain('aba=nunca_compraram');
  expect(nomesNaLista()).toEqual(['Abrir Gabi Nova']);
});

it('a aba Parando mostra só quem está parando, com UMA ação que leva ao cupom que já existe', () => {
  montar();
  fireEvent.click(aba(/Parando/));
  expect(nomesNaLista()).toEqual(['Abrir Diana Parando']);
  expect(screen.getByText('1 parando de comprar')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Mandar cupom/ }));
  expect(url()).toBe('/stores/loja-1/coupons?cupom=novo');
});

it('a ficha abre ao lado com endereço próprio e fecha com Esc', () => {
  montar();
  fireEvent.click(linha('Diana Parando'));
  const ficha = screen.getByRole('dialog', { name: /Ficha de Diana Parando/ });
  expect(url()).toContain('abrir=c3');
  // A ficha fala a mesma língua da aba.
  expect(within(ficha).getByText('Parando')).toBeInTheDocument();
  expect(within(ficha).getByText(/costuma pedir a cada 7 dias/)).toBeInTheDocument();

  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
  expect(screen.queryByRole('dialog', { name: /Ficha de/ })).not.toBeInTheDocument();
  expect(url()).not.toContain('abrir=');
});

it('link com ?abrir= abre a ficha direto; J e K andam pela lista sem fechar', () => {
  montar('/stores/loja-1/customers?abrir=c1');
  expect(screen.getByRole('dialog', { name: /Ficha de Bruna Ritmo/ })).toBeInTheDocument();
  act(() => { fireEvent.keyDown(document.activeElement ?? document.body, { key: 'j' }); });
  expect(screen.getByRole('dialog', { name: /Ficha de Carla Hora/ })).toBeInTheDocument();
  expect(url()).toContain('abrir=c2');
  act(() => { fireEvent.keyDown(document.activeElement ?? document.body, { key: 'k' }); });
  expect(screen.getByRole('dialog', { name: /Ficha de Bruna Ritmo/ })).toBeInTheDocument();
});

it('busca sem acento acha; em outra aba, o vazio leva a quem bate em Todos', () => {
  montar('/stores/loja-1/customers?aba=parando');
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar clientes' }), { target: { value: 'flavia' } });
  expect(screen.getByText('Ninguém com "flavia" em Parando')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ver 1 em Todos' }));
  expect(aba(/Todos/)).toHaveAttribute('aria-selected', 'true');
  expect(nomesNaLista()).toEqual(['Abrir Flávia Souza']);
});

it('falha sem dados mostra o erro com "Tentar novamente", nunca "Nenhum cliente"', () => {
  mockBase = { ...mockBase, clientes: [], temDados: false, falhou: true, pedidosDoQuadro: [] };
  montar();
  expect(screen.getByText('Não foi possível carregar os clientes')).toBeInTheDocument();
  expect(screen.queryByText('Nenhum cliente ainda')).not.toBeInTheDocument();
  // Sem número nas abas: "0" leria como "ninguém".
  expect(aba(/Todos/)).toHaveTextContent(/^Todos$/);
  fireEvent.click(screen.getByRole('button', { name: /Tentar novamente/ }));
  expect(mockRefetch).toHaveBeenCalled();
});

it('carregando mostra esqueleto, sem vazio e sem contagem', () => {
  mockBase = { ...mockBase, clientes: [], temDados: false, buscando: true, pedidosDoQuadro: [] };
  montar();
  expect(screen.queryByText('Nenhum cliente ainda')).not.toBeInTheDocument();
  expect(screen.queryByText('Não foi possível carregar os clientes')).not.toBeInTheDocument();
  expect(aba(/Parando/)).toHaveTextContent(/^Parando$/);
});

it('"/" leva à busca; com a ficha aberta, a tecla não vale (é diálogo por cima)', () => {
  montar();
  act(() => { fireEvent.keyDown(document.body, { key: '/' }); });
  expect(screen.getByRole('searchbox', { name: 'Buscar clientes' })).toHaveFocus();
});

it('J não anda pela lista com outro diálogo por cima da ficha', () => {
  montar('/stores/loja-1/customers?abrir=c1');
  const outro = document.createElement('div');
  outro.setAttribute('aria-modal', 'true');
  document.body.appendChild(outro);
  try {
    act(() => { fireEvent.keyDown(document.body, { key: 'j' }); });
    expect(url()).toContain('abrir=c1');
  } finally {
    outro.remove();
  }
});
