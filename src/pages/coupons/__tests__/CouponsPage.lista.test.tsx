/**
 * Lista de cupons no molde da paridade (Onda 2, 21/12).
 *
 * Achados na bancada com cupons de verdade:
 * - o NATAL25 (começa em dois dias) aparecia "Expirado" em vermelho;
 * - o cupom de frete grátis da roleta aparecia com desconto "R$ 0,00";
 * - no celular, cada cupom era uma ficha de seis rótulos e os quatro números
 *   ocupavam uma tela cada (dono, 18/12: "desktop espremido").
 */
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter } from 'react-router-dom';

import { CouponsPage } from '../CouponsPage';
import { couponsService } from '../../../services/coupons';

jest.mock('../../../services/storesApi', () => ({
  getCategories: jest.fn().mockResolvedValue({ results: [] }),
}));
jest.mock('../../../services/logger', () => ({
  __esModule: true,
  default: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock('../../../services/coupons', () => ({
  couponsService: {
    getCoupons: jest.fn(), getStats: jest.fn(), createCoupon: jest.fn(),
    updateCoupon: jest.fn(), deleteCoupon: jest.fn(), toggleActive: jest.fn(),
  },
}));
jest.mock('../../../hooks', () => ({
  useStore: () => ({ storeId: 'store-1', stores: [{ id: 'store-1', slug: 'loja-teste', name: 'Loja Teste' }] }),
}));

const svc = couponsService as jest.Mocked<typeof couponsService>;
const DIA = 24 * 3600 * 1000;
const em = (dias: number) => new Date(Date.now() + dias * DIA).toISOString();

const cupom = (code: string, extra: Record<string, unknown> = {}) => ({
  id: code, code, description: '', discount_type: 'percentage', discount_value: 10,
  min_purchase: 0, usage_limit: null, used_count: 0, is_active: true, is_valid_now: true,
  valid_from: em(-30), valid_until: em(30), ...extra,
});

function renderLista() {
  svc.getStats.mockResolvedValue({ total: 3, active: 2, inactive: 0, expired: 0, total_usage: 12 } as never);
  svc.getCoupons.mockResolvedValue({
    count: 3, next: null, previous: null,
    results: [
      cupom('VOLTA20', { discount_value: 20, used_count: 12, usage_limit: 50 }),
      cupom('FRETEZERO', { discount_type: 'free_delivery', discount_value: 0, min_purchase: 50 }),
      cupom('NATAL25', { discount_value: 25, is_valid_now: false, valid_from: em(2), valid_until: em(60) }),
    ],
  } as never);
  return render(<MemoryRouter><CouponsPage /></MemoryRouter>);
}

const cartoes = () => screen.getByTestId('tabela-cartoes');
/** A linha da tabela do desktop (o cartão do celular vem antes no DOM). */
const linhaDe = async (code: string) =>
  (await screen.findAllByText(code)).map((e) => e.closest('tr')).find(Boolean) as HTMLElement;

test('cupom de frete grátis diz "Frete grátis", não um desconto de R$ 0,00', async () => {
  renderLista();
  const linha = await linhaDe('FRETEZERO');
  expect(within(linha).getByText('Frete grátis')).toBeInTheDocument();
  expect(within(linha).queryByText(/R\$\s*0,00/)).toBeNull();
});

test('cupom que ainda vai começar aparece Agendado, não Expirado', async () => {
  renderLista();
  const linha = await linhaDe('NATAL25');
  expect(within(linha).getByText('Agendado')).toBeInTheDocument();
  expect(within(linha).queryByText('Expirado')).toBeNull();
});

test('os números têm definição impressa e no celular dividem a tela em duas colunas', async () => {
  renderLista();
  expect(await screen.findByText('vezes que um cupom entrou num pedido')).toBeInTheDocument();
  const grade = document.querySelector('[data-celular="compacto"]') as HTMLElement;
  expect(grade).not.toBeNull();
  expect(within(grade).getByText('Usos')).toBeInTheDocument();
});

test('no celular cada cupom é uma linha de app: código, desconto, uso e estado, sem ficha de rótulos', async () => {
  renderLista();
  await screen.findAllByText('VOLTA20');
  const cartao = within(cartoes()).getByText('VOLTA20').closest('.superficie') as HTMLElement;
  expect(within(cartao).getByText('20%')).toBeInTheDocument();
  expect(within(cartao).getByText('12 de 50 usos')).toBeInTheDocument();
  expect(within(cartao).getByText('Ativo')).toBeInTheDocument();
  expect(within(cartao).getByRole('button', { name: 'Ações do cupom VOLTA20' })).toBeInTheDocument();
  expect(cartoes().querySelector('dt')).toBeNull();
});

test('no celular status e tipo ficam atrás do botão Filtros', async () => {
  renderLista();
  const botao = await screen.findByRole('button', { name: 'Filtros' });
  expect(botao).toHaveClass('md:hidden');
  const caixa = document.getElementById(botao.getAttribute('aria-controls') as string) as HTMLElement;
  expect(within(caixa).getByLabelText('Filtrar por status')).toBeInTheDocument();
  expect(within(caixa).getByLabelText('Filtrar por tipo de desconto')).toBeInTheDocument();
  expect(caixa).toHaveClass('max-md:hidden');
});

test('dá para filtrar só os cupons de frete grátis', async () => {
  renderLista();
  const tipo = await screen.findByLabelText('Filtrar por tipo de desconto');
  expect(within(tipo).getByRole('option', { name: 'Frete grátis' })).toBeInTheDocument();
});
