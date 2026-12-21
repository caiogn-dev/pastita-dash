import { renderHook } from '@testing-library/react';

let lojaAberta: Record<string, unknown> | null = null;

jest.mock('../../../hooks/useStore', () => ({
  useStore: () => ({ store: lojaAberta, stores: lojaAberta ? [lojaAberta] : [] }),
}));
jest.mock('../../../stores/chatStore', () => ({ useTotalUnreadCount: () => 0 }));
jest.mock('../../../hooks/useAutomationEnabled', () => ({ useAutomationEnabled: () => false }));
jest.mock('../../../stores/authStore', () => ({
  useAuthStore: (seletor: (s: { user: { id: number } }) => unknown) => seletor({ user: { id: 1 } }),
}));

import { useNavSections } from '../useNavSections';

const itens = () =>
  renderHook(() => useNavSections()).result.current.flatMap((s) => s.items.map((i) => i.name));

const loja = (extra: Record<string, unknown>) => ({
  id: 'l1', slug: 'loja', owner: 99, status: 'active', metadata: {}, ...extra,
});

describe('useNavSections lê o papel da loja aberta', () => {
  it('visualizador não vê a venda no balcão', () => {
    lojaAberta = loja({ meu_papel: 'viewer' });
    expect(itens()).not.toContain('Venda no balcão');
    expect(itens()).toContain('Histórico');
  });

  it('operador vê', () => {
    lojaAberta = loja({ meu_papel: 'operator' });
    expect(itens()).toContain('Venda no balcão');
  });

  it('servidor antigo (sem meu_papel) mostra tudo', () => {
    lojaAberta = loja({});
    expect(itens()).toContain('Venda no balcão');
  });
});
