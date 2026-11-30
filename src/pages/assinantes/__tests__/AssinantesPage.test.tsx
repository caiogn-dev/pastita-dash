/**
 * Assinantes do plano de saladas: quem assinou, quanto falta, quando vence —
 * e as ações que antes eram feitas no shell (estender, creditar, cancelar).
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

jest.mock('../../../hooks/useStore', () => ({
  useStore: () => ({ storeSlug: 'ce-saladas', storeId: '1', storeName: 'Cê' }),
}));
jest.mock('../../../services/planos', () => ({
  planosService: { assinantes: jest.fn(), ajustar: jest.fn(), excluir: jest.fn() },
}));

import { planosService } from '../../../services/planos';
import AssinantesPage from '../AssinantesPage';

const ana = {
  id: 'p1', nome: 'Ana Souza', phone: '5563999990001', plano: 'Mensal Clássico',
  saladas: 15, restantes: 12, entregas: 10, entregas_restantes: 7, valor: '508.50',
  status: 'ativo', pago_em: '2026-11-28T12:00:00Z', vence_em: '2026-12-28T12:00:00Z',
  usos: [{ pedido: 'CE-1', pedido_id: 'o1', quantidade: 3, devolvido: false, em: '2026-11-29T12:00:00Z' }],
  ajustes: [],
};
const lista = {
  resumo: { ativos: 1, saladas_a_entregar: 12, vencendo: 0, vendido_no_mes: '508.50' },
  assinantes: [ana],
};

const abrir = () => render(<MemoryRouter><AssinantesPage /></MemoryRouter>);

beforeEach(() => {
  (planosService.assinantes as jest.Mock).mockReset().mockResolvedValue(lista);
  (planosService.ajustar as jest.Mock).mockReset().mockResolvedValue({ ...ana, restantes: 14 });
});

it('lista quem assinou com o que falta e quando vence', async () => {
  abrir();
  expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
  expect(screen.getByText('Mensal Clássico')).toBeInTheDocument();
  expect(screen.getByText('12 de 15')).toBeInTheDocument();
  expect(screen.getByText(/28\/12/)).toBeInTheDocument();
  expect(planosService.assinantes).toHaveBeenCalledWith('ce-saladas', 'ativos');
});

it('troca o filtro', async () => {
  abrir();
  await screen.findByText('Ana Souza');
  fireEvent.click(screen.getByRole('radio', { name: /vencendo/i }));
  await waitFor(() => expect(planosService.assinantes).toHaveBeenLastCalledWith('ce-saladas', 'vencendo'));
});

it('creditar pede motivo e manda a quantidade', async () => {
  abrir();
  fireEvent.click(await screen.findByText('Ana Souza'));
  fireEvent.click(await screen.findByRole('button', { name: /creditar/i }));
  fireEvent.change(screen.getByLabelText('Saladas'), { target: { value: '2' } });
  const confirmar = screen.getByRole('button', { name: /confirmar/i });
  expect(confirmar).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/motivo/i), { target: { value: 'salada errada' } });
  fireEvent.click(confirmar);
  await waitFor(() => expect(planosService.ajustar).toHaveBeenCalledWith(
    'ce-saladas', 'p1', { acao: 'creditar', saladas: 2, motivo: 'salada errada' },
  ));
});

it('mostra os pedidos que usaram o plano', async () => {
  abrir();
  fireEvent.click(await screen.findByText('Ana Souza'));
  expect(await screen.findByText(/CE-1/)).toBeInTheDocument();
});

it('lista vazia', async () => {
  (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [] });
  abrir();
  expect(await screen.findByText(/nenhum assinante/i)).toBeInTheDocument();
});

it('plano da maquininha: mostra a bandeira e confirma o pagamento com um toque', async () => {
  const yuri = {
    ...ana, id: 'p2', nome: 'Yuri', status: 'pendente', restantes: 0, pago_em: null, vence_em: null,
    usos: [], forma_pagamento: 'maquininha', bandeira: 'LeCard',
  };
  (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [yuri] });
  (planosService.ajustar as jest.Mock).mockResolvedValue({ ...yuri, status: 'ativo', restantes: 15 });
  abrir();
  expect(await screen.findByText(/maquininha · LeCard/i)).toBeInTheDocument();
  fireEvent.click(screen.getByText('Yuri'));
  fireEvent.click(await screen.findByRole('button', { name: /confirmar pagamento/i }));
  await waitFor(() => expect(planosService.ajustar).toHaveBeenCalledWith(
    'ce-saladas', 'p2', { acao: 'confirmar_pagamento' },
  ));
});

it('pendente no Pix não tem botão de confirmar', async () => {
  const pix = { ...ana, id: 'p3', nome: 'Bia', status: 'pendente', forma_pagamento: 'pix', bandeira: '' };
  (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [pix] });
  abrir();
  fireEvent.click(await screen.findByText('Bia'));
  await screen.findByRole('button', { name: /fechar/i });
  expect(screen.queryByRole('button', { name: /confirmar pagamento/i })).toBeNull();
});

it('cartão pendente aparece como em análise, não como Pix', async () => {
  const cartao = { ...ana, id: 'p4', nome: 'Caio', status: 'pendente', forma_pagamento: 'cartao', bandeira: 'visa' };
  (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [cartao] });
  abrir();
  expect(await screen.findByText('Cartão em análise')).toBeInTheDocument();
  expect(screen.queryByText('Pix pendente')).toBeNull();
});


describe('pendentes: cancelar e excluir', () => {
  const pendente = {
    ...ana, id: 'p9', nome: 'Wanny', status: 'pendente', forma_pagamento: 'pix',
    pago_em: null, vence_em: null, restantes: 0, usos: [],
  };
  beforeEach(() => {
    (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [pendente] });
    (planosService.excluir as jest.Mock).mockReset().mockResolvedValue(undefined);
  });

  it('cancela pendente sem pedir motivo', async () => {
    (planosService.ajustar as jest.Mock).mockResolvedValue({ ...pendente, status: 'cancelado' });
    abrir();
    fireEvent.click(await screen.findByText('Wanny'));
    fireEvent.click(await screen.findByRole('button', { name: /^cancelar$/i }));
    await waitFor(() => expect(planosService.ajustar).toHaveBeenCalledWith('ce-saladas', 'p9', { acao: 'cancelar' }));
  });

  it('exclui pendente com confirmação e tira da lista', async () => {
    abrir();
    fireEvent.click(await screen.findByText('Wanny'));
    fireEvent.click(await screen.findByRole('button', { name: /^excluir$/i }));
    expect(planosService.excluir).not.toHaveBeenCalled();
    (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [] });
    fireEvent.click(screen.getByRole('button', { name: /excluir de vez/i }));
    await waitFor(() => expect(planosService.excluir).toHaveBeenCalledWith('ce-saladas', 'p9'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('cancelado nunca pago também se exclui; plano pago não', async () => {
    const cancelado = { ...pendente, status: 'cancelado' };
    const pagoCancelado = { ...ana, id: 'p8', nome: 'Pago', status: 'cancelado' };
    (planosService.assinantes as jest.Mock).mockResolvedValue({ ...lista, assinantes: [cancelado, pagoCancelado] });
    abrir();
    fireEvent.click(await screen.findByText('Wanny'));
    expect(await screen.findByRole('button', { name: /^excluir$/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /fechar/i }));
    fireEvent.click(await screen.findByText('Pago'));
    await screen.findByRole('dialog');
    expect(screen.queryByRole('button', { name: /^excluir$/i })).toBeNull();
  });
});
