/**
 * O aviso de alergênico leva à revisão em lote.
 *
 * A revisão (`RevisaoDeAlergenicos`) existia desde 12/08 e nenhuma tela a
 * montava: a página só dizia "N ingredientes sem revisão" e parava ali. E o
 * número contava só ingrediente DA LOJA — o caso comum (alface, cebola da
 * TACO usados em receita, nunca revisados) nem acendia o aviso. Sem revisão,
 * nenhuma etiqueta declara alergênico (RDC 26).
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
  getErrorMessage: () => 'erro',
  normalizePaginatedResponse: (d: unknown) => {
    if (d && typeof d === 'object' && 'results' in (d as Record<string, unknown>)) {
      return (d as { results: unknown[] }).results;
    }
    return Array.isArray(d) ? d : [];
  },
}));
jest.mock('../../../services/storesApi', () => ({
  __esModule: true,
  getStores: jest.fn().mockResolvedValue({ results: [{ id: 's1', slug: 'loja' }] }),
  getProducts: jest.fn().mockResolvedValue({ results: [] }),
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

import api from '../../../services/api';
import IngredientsPage from '../IngredientsPage';

const apiGet = api.get as jest.Mock;
const apiPost = api.post as jest.Mock;
const apiPatch = api.patch as jest.Mock;

// Tudo o que é da loja já foi revisado: o aviso antigo ficava apagado.
const queijo = {
  id: 'i1', store: 's1', display_name: 'Queijo', canonical_name: 'Queijo', category: 'Laticínios',
  source: 'manual', default_unit: 'g', allergens: ['leite'], may_contain: [], allergens_reviewed: true,
};
// Alimento oficial usado em receita, nunca revisado — o caso dos 51.
const alface = {
  id: 'taco-1', store: null, display_name: 'Alface crespa', source: 'taco', allergens: [], may_contain: [],
};

let pendentes: unknown[];

beforeEach(() => {
  pendentes = [alface];
  apiGet.mockReset();
  apiPost.mockReset().mockResolvedValue({ data: { id: 'copia-1' } });
  apiPatch.mockReset().mockResolvedValue({ data: {} });
  apiGet.mockImplementation((url: string, cfg?: { params?: { escopo?: string } }) => {
    if (url === '/nutrition/ingredients/pendentes/') return Promise.resolve({ data: pendentes });
    if (url === '/nutrition/alergenicos/') {
      return Promise.resolve({ data: { alergenicos: [{ valor: 'leite', rotulo: 'Leite', gluten: false }] } });
    }
    if (url === '/nutrition/ingredients/' && cfg?.params?.escopo === 'loja') return Promise.resolve({ data: { results: [queijo] } });
    return Promise.resolve({ data: { results: [], count: 0 } });
  });
});

const abrirPagina = (url = '/stores/loja/ingredientes') => render(
  <MemoryRouter initialEntries={[url]}>
    <Routes><Route path="/stores/:storeId/ingredientes" element={<IngredientsPage />} /></Routes>
  </MemoryRouter>,
);

test('o aviso conta o que está nas receitas (inclusive o oficial) e abre a revisão', async () => {
  abrirPagina();

  const aviso = await screen.findByText('1 ingrediente das receitas sem revisão de alergênico');
  expect(aviso).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Revisar alergênicos' }));

  const revisao = await screen.findByRole('dialog', { name: 'Revisar alergênicos' });
  expect(await within(revisao).findByText('Alface crespa')).toBeInTheDocument();
  expect(within(revisao).getByRole('group', { name: 'Alergênicos de Alface crespa' })).toBeInTheDocument();
});

test('confirmar "sem alergênico" adota o oficial, grava revisado e o aviso some', async () => {
  abrirPagina('/stores/loja/ingredientes?revisar=alergenicos');
  const revisao = await screen.findByRole('dialog', { name: 'Revisar alergênicos' });
  await within(revisao).findByText('Alface crespa');

  pendentes = [];
  fireEvent.click(within(revisao).getByRole('button', { name: 'Confirmar 1 sem alergênico' }));

  await waitFor(() => expect(apiPatch).toHaveBeenCalledWith(
    '/nutrition/ingredients/copia-1/', { allergens: [], allergens_reviewed: true },
  ));
  expect(apiPost).toHaveBeenCalledWith('/nutrition/ingredients/taco-1/adotar/', { store: 's1' });
  expect(await within(revisao).findByText('Alergênicos em dia')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText(/sem revisão de alergênico/)).toBeNull());
});

test('lista que não carregou não vira "Alergênicos em dia"', async () => {
  apiGet.mockImplementation((url: string, cfg?: { params?: { escopo?: string } }) => {
    if (url === '/nutrition/ingredients/pendentes/') return Promise.reject(new Error('caiu'));
    if (url === '/nutrition/ingredients/' && cfg?.params?.escopo === 'loja') return Promise.resolve({ data: { results: [queijo] } });
    return Promise.resolve({ data: { results: [], count: 0, alergenicos: [] } });
  });
  abrirPagina('/stores/loja/ingredientes?revisar=alergenicos');

  const revisao = await screen.findByRole('dialog', { name: 'Revisar alergênicos' });
  expect(await within(revisao).findByRole('alert')).toHaveTextContent('Não foi possível carregar os ingredientes a revisar');
  expect(within(revisao).queryByText('Alergênicos em dia')).toBeNull();
});

test('no celular a barra de filtros encolhe até a tela (a categoria não corta à direita)', async () => {
  // Medido a 390 (22/12): o <select> tem a largura do nome de categoria mais
  // longo da TACO e empurrava a barra para 423px; o mobile shell cortava em
  // silêncio. A barra e a categoria precisam poder encolher (min-w-0).
  abrirPagina();
  const origem = await screen.findByRole('radiogroup', { name: 'Origem do ingrediente' });
  expect(origem.parentElement?.className).toContain('min-w-0');
  const categoria = screen.getByRole('combobox', { name: 'Categoria' });
  expect(categoria.closest('.min-w-0')).not.toBeNull();
  expect(categoria.closest('.min-w-0')).not.toBe(origem.parentElement);
});
