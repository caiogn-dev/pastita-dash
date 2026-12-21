import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AbrirProdutoNaLista } from '../AbrirProdutoNaLista';

const Onde: React.FC = () => {
  const l = useLocation();
  return <span data-testid="onde">{l.pathname + l.search}</span>;
};

// A página do produto (15/12) saiu em 18/12; link salvo, aba aberta e
// favorito com `/products/<id>` caem na lista com o editor daquele item.
test('/products/<id> vira /products?abrir=<id>', () => {
  render(
    <MemoryRouter initialEntries={['/stores/ce/products/p1']}>
      <Routes>
        <Route path="/stores/:storeId/products/:productId" element={<AbrirProdutoNaLista />} />
        <Route path="/stores/:storeId/products" element={<Onde />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByTestId('onde')).toHaveTextContent('/stores/ce/products?abrir=p1');
});
