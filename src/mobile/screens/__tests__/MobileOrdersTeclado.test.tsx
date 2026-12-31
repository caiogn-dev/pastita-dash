import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn() } }));
jest.mock('../../../services/storesApi', () => ({ updateOrderStatus: jest.fn().mockResolvedValue({}) }));
jest.mock('../../PushOptInBanner', () => ({ PushOptInBanner: () => null }));
jest.mock('../../MobileOrderDetailSheet', () => ({
  MobileOrderDetailSheet: ({ order }: { order: { order_number: string } | null }) =>
    order ? <div data-testid="detalhe">detalhe {order.order_number}</div> : null,
}));
jest.mock('../../MobileOrdersContext', () => ({
  useMobileOrders: () => ({
    orders: [
      { id: 'o1', order_number: 'PED-1', status: 'pending', total: '30', customer_name: 'Ana', created_at: new Date().toISOString() },
    ],
    loading: false,
    error: null,
    refetch: jest.fn(),
  }),
}));

import { MobileOrdersScreen } from '../MobileOrdersScreen';

describe('MobileOrdersScreen — teclado', () => {
  it('Enter no cartão do pedido abre o detalhe', () => {
    render(<MobileOrdersScreen />);
    const cartao = screen.getByRole('listitem');
    expect(cartao).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(cartao, { key: 'Enter' });
    expect(screen.getByTestId('detalhe')).toBeInTheDocument();
  });

  it('Enter no botão de avançar não abre o detalhe', () => {
    render(<MobileOrdersScreen />);
    const botao = screen.getAllByRole('button')[0];
    fireEvent.keyDown(botao, { key: 'Enter' });
    expect(screen.queryByTestId('detalhe')).not.toBeInTheDocument();
  });
});
