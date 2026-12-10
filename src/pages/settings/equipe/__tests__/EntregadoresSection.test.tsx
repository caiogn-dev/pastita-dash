/**
 * Cadastro de entregadores — Configurações → Equipe desde 26/10 (antes morava
 * no fim de um relatório, em Pedidos → Equipe e entregas).
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, act } from '@testing-library/react';

const entregadores = jest.fn();
const criarEntregador = jest.fn();
const mudarEntregador = jest.fn();
jest.mock('../../../../services/operacao', () => ({
  __esModule: true,
  operacaoService: {
    entregadores: (...a: unknown[]) => entregadores(...a),
    criarEntregador: (...a: unknown[]) => criarEntregador(...a),
    mudarEntregador: (...a: unknown[]) => mudarEntregador(...a),
  },
}));
const codigoDoApp = jest.fn();
jest.mock('../../../../services/entregas', () => ({
  __esModule: true,
  entregasService: { codigoDoApp: (...a: unknown[]) => codigoDoApp(...a) },
}));
jest.mock('../../../../services', () => ({ getErrorMessage: (e: unknown) => String(e) }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));

import { EntregadoresSection } from '../EntregadoresSection';

beforeEach(() => {
  entregadores.mockReset().mockResolvedValue([{ id: 'e1', nome: 'João', telefone: '63999990000', is_active: true }]);
});

it('lista, cadastra e liga/desliga entregador', async () => {
  criarEntregador.mockResolvedValue({ id: 'e2', nome: 'Carlos', telefone: '', is_active: true });
  mudarEntregador.mockResolvedValue({ id: 'e1', nome: 'João', telefone: '63999990000', is_active: false });
  render(<EntregadoresSection loja="ce-saladas" />);
  expect((await screen.findAllByText('João')).length).toBeGreaterThan(0);

  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Carlos' } });
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar entregador' }));
  await waitFor(() => expect(criarEntregador).toHaveBeenCalledWith('ce-saladas', { nome: 'Carlos', telefone: '' }));
  expect((await screen.findAllByText('Carlos')).length).toBeGreaterThan(0);

  fireEvent.click(screen.getAllByRole('switch', { name: 'João ativo' })[0]);
  await waitFor(() => expect(mudarEntregador).toHaveBeenCalledWith('ce-saladas', 'e1', { is_active: false }));
});

it('falha ao carregar não vira "nenhum entregador"', async () => {
  entregadores.mockRejectedValue(new Error('500'));
  render(<EntregadoresSection loja="ce-saladas" />);
  expect(await screen.findByRole('alert')).toBeInTheDocument();
});

it('gera o código do app do entregador (6 dígitos, vale 30 min) e mostra na linha', async () => {
  codigoDoApp.mockResolvedValue({ codigo: '482913', expira_em: new Date(Date.now() + 30 * 60_000).toISOString() });
  render(<EntregadoresSection loja="ce-saladas" />);
  fireEvent.click((await screen.findAllByRole('button', { name: 'Código do app de João' }))[0]);
  await waitFor(() => expect(codigoDoApp).toHaveBeenCalledWith('ce-saladas', 'e1'));
  expect((await screen.findAllByText('482 913')).length).toBeGreaterThan(0);
});

it('mostra até que horas o código vale e, vencido, volta o botão (10/12: o dono passou um código já vencido)', async () => {
  jest.useFakeTimers({ now: new Date('2026-12-10T18:00:00Z') });
  try {
    codigoDoApp.mockResolvedValue({ codigo: '482913', expira_em: '2026-12-10T18:30:00Z' });
    render(<EntregadoresSection loja="ce-saladas" />);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Código do app de João' }))[0]);
    expect((await screen.findAllByText('482 913')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('até 15:30').length).toBeGreaterThan(0);
    act(() => { jest.advanceTimersByTime(31 * 60_000); });
    expect(screen.queryByText('482 913')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Código do app de João' }).length).toBeGreaterThan(0);
  } finally {
    jest.useRealTimers();
  }
});
