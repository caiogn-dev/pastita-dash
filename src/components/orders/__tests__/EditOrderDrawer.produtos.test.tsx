/**
 * Seletor "Adicionar produto" da edição do pedido traz o cardápio inteiro.
 *
 * Dono, 21/12: "tentei pesquisar a parmegiana mas não apareceu… só aparece até
 * palmito". A edição pedia UMA página de 40 produtos em ordem alfabética:
 * tudo depois do 40º ("Palmito") sumia. O Novo pedido já tinha o mesmo defeito
 * e foi consertado em out/26 (`useProdutosDaLoja`, Ivoneth perdia 18 de 58).
 */
import { render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';

import { EditOrderDrawer } from '../EditOrderDrawer';
import { productsService } from '../../../services/products';

jest.mock('../../../services/orders', () => ({
  ordersService: { updateOrder: jest.fn(), adjustOrder: jest.fn() },
}));
jest.mock('../../../services/products', () => ({
  productsService: { getProducts: jest.fn() },
}));
jest.mock('../../../services/storesApi', () => ({
  getCombos: jest.fn().mockResolvedValue({ results: [] }),
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

const produto = (i: number, name: string) => ({ id: `p${i}`, name, price: 10 });

test('produto da segunda página aparece no seletor (Parmegiana depois de Palmito)', async () => {
  const primeira = Array.from({ length: 39 }, (_, i) => produto(i, `Produto ${String(i).padStart(2, '0')}`));
  (productsService.getProducts as jest.Mock).mockImplementation(({ page = 1 }: { page?: number }) =>
    Promise.resolve(page === 1
      ? { results: [...primeira, produto(39, 'Palmito')], next: 'pagina-2' }
      : { results: [produto(40, 'Parmegiana de frango')], next: null }),
  );

  render(<EditOrderDrawer order={{ id: 'o1', customer_name: 'Ana', store: 'loja-1' } as never} onClose={jest.fn()} onSaved={jest.fn()} />);

  const seletor = await screen.findByLabelText('Adicionar produto');
  expect(await within(seletor).findByRole('option', { name: 'Parmegiana de frango' })).toBeInTheDocument();
  expect(within(seletor).getByRole('option', { name: 'Palmito' })).toBeInTheDocument();
});
