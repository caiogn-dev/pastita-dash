import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockDesfazer = jest.fn();
jest.mock('../../../services', () => ({
  __esModule: true,
  ordersService: { desfazerPagamento: (...a: unknown[]) => mockDesfazer(...a) },
  getErrorMessage: (e: unknown) => String((e as Error)?.message ?? e),
}));

const mockToast = { success: jest.fn(), error: jest.fn() };
jest.mock('react-hot-toast', () => ({ __esModule: true, default: mockToast }));

import { DesfazerLancamento } from '../DesfazerLancamento';

beforeEach(() => jest.clearAllMocks());

it('pede confirmação na própria linha antes de desfazer', () => {
  render(<DesfazerLancamento orderId="o1" paymentId="p1" onDesfeito={jest.fn()} />);

  fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));

  expect(mockDesfazer).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Sim' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Não' })).toBeInTheDocument();
});

it('"Não" volta ao botão sem chamar o servidor', () => {
  render(<DesfazerLancamento orderId="o1" paymentId="p1" onDesfeito={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));

  fireEvent.click(screen.getByRole('button', { name: 'Não' }));

  expect(mockDesfazer).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Desfazer' })).toBeInTheDocument();
});

it('"Sim" desfaz e entrega o pedido atualizado', async () => {
  const atualizado = { id: 'o1', payment_status: 'paid', payment_method: 'credit_card' };
  mockDesfazer.mockResolvedValue({ order: atualizado });
  const onDesfeito = jest.fn();
  render(<DesfazerLancamento orderId="o1" paymentId="p1" storeSlug="ce-saladas" onDesfeito={onDesfeito} />);

  fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sim' }));

  await waitFor(() => expect(onDesfeito).toHaveBeenCalledWith(atualizado));
  expect(mockDesfazer).toHaveBeenCalledWith('o1', 'p1', 'ce-saladas');
  expect(mockToast.success).toHaveBeenCalled();
});

it('enquanto desfaz, "Sim" trava — duplo toque não chama duas vezes', async () => {
  let soltar: (v: unknown) => void = () => {};
  mockDesfazer.mockReturnValue(new Promise((r) => { soltar = r; }));
  render(<DesfazerLancamento orderId="o1" paymentId="p1" onDesfeito={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));

  const sim = screen.getByRole('button', { name: 'Sim' });
  fireEvent.click(sim);
  fireEvent.click(sim);

  expect(mockDesfazer).toHaveBeenCalledTimes(1);
  expect(sim).toBeDisabled();
  soltar({ order: { id: 'o1' } });
  await waitFor(() => expect(mockToast.success).toHaveBeenCalled());
});

it('servidor recusa: mostra o motivo e volta ao botão', async () => {
  mockDesfazer.mockRejectedValue(new Error('Este lançamento já foi desfeito.'));
  const onDesfeito = jest.fn();
  render(<DesfazerLancamento orderId="o1" paymentId="p1" onDesfeito={onDesfeito} />);
  fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));

  fireEvent.click(screen.getByRole('button', { name: 'Sim' }));

  await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith('Este lançamento já foi desfeito.'));
  expect(onDesfeito).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Desfazer' })).toBeInTheDocument();
});
