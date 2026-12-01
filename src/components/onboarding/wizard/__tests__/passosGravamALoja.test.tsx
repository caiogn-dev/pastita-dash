import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

jest.mock('../../../whatsapp/ConnectWhatsAppButton', () => ({ __esModule: true, ConnectWhatsAppButton: () => null }));
const updateStore = jest.fn();
jest.mock('../../../../services/storesApi', () => ({
  __esModule: true,
  updateStore: (...a: unknown[]) => updateStore(...a),
  updateStoreWithFiles: jest.fn(),
}));

import StepWhatsApp from '../steps/StepWhatsApp';
import { useRootStore } from '../../../../stores/rootStore';

// 01/12: o número salvo no "Primeiros passos" não chegava à cópia do topo —
// a comanda impressa saía sem o telefone da loja até o F5.
it('número salvo no assistente chega à loja do topo', async () => {
  useRootStore.setState({ stores: [{ id: 's1', slug: 's1', name: 'Loja' } as never], selectedStoreId: 's1' });
  updateStore.mockResolvedValue({ id: 's1', slug: 's1', name: 'Loja', whatsapp_number: '63999998888' });
  const onSaved = jest.fn();
  render(<StepWhatsApp storeId="s1" onSaved={onSaved} />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '63999998888' } });
  fireEvent.click(screen.getByRole('button', { name: /salvar número/i }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect((useRootStore.getState().stores[0] as { whatsapp_number?: string }).whatsapp_number).toBe('63999998888');
});
