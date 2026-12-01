import { useRootStore, lojaGravada } from '../rootStore';
import type { Store } from '../../types';

// 01/12: salvar nome/logo/domínio em Configurações ou Aparência atualizava a
// página, mas o seletor de loja, o menu da conta e os links do cardápio liam a
// cópia do topo (rootStore) — velha até o F5. Loja nova nem aparecia no seletor.
const loja = (id: string, extra: Partial<Store> = {}) => ({ id, slug: id, name: id, ...extra }) as Store;

beforeEach(() => useRootStore.setState({ stores: [loja('a', { name: 'Velho' }), loja('b')], selectedStoreId: 'a' }));

test('loja editada substitui a cópia do topo, mantendo o resto', () => {
  lojaGravada(loja('a', { name: 'Novo', logo_url: 'x.png' } as Partial<Store>));
  const { stores, selectedStoreId } = useRootStore.getState();
  expect(stores.find((s) => s.id === 'a')?.name).toBe('Novo');
  expect(stores).toHaveLength(2);
  expect(selectedStoreId).toBe('a');
});

test('loja nova entra no topo sem trocar a selecionada', () => {
  lojaGravada(loja('c'));
  const { stores, selectedStoreId } = useRootStore.getState();
  expect(stores.map((s) => s.id)).toEqual(['c', 'a', 'b']);
  expect(selectedStoreId).toBe('a');
});
