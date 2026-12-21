/**
 * A tela de avaliações é sobre PRODUTO primeiro.
 *
 * Decisão do dono (21/09): "prefiro a avaliação do produto do que a geral".
 * A nota geral da loja vira número de vitrine; o que muda decisão é saber
 * QUAL prato decepcionou. Por isso o ranking de produtos vem antes da lista,
 * e a lista existe para ler o que a pessoa escreveu.
 *
 * Onda 2 da paridade (21/12): os números do Prefiro (NPS com promotores,
 * neutros e detratores), abas com contagem e a lista inteira — até aqui o
 * painel mostrava só a 1ª página (20 de 102 na Cê) e a nota de 1 estrela,
 * a 30ª, nunca aparecia em "Todas".
 */
import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import AvaliacoesPage from '../AvaliacoesPage';

const listar = jest.fn();
const resumo = jest.fn();
const relatorio = jest.fn();

jest.mock('../../../services/storesApi', () => ({ getStore: jest.fn(), updateStore: jest.fn() }));
jest.mock('../../../services/avaliacoes', () => ({
  __esModule: true,
  avaliacoesService: {
    listar: (...a: unknown[]) => listar(...a),
    resumo: (...a: unknown[]) => resumo(...a),
  },
}));
jest.mock('../../../services/reports', () => ({
  __esModule: true,
  getAnalyticsReport: (...a: unknown[]) => relatorio(...a),
}));
jest.mock('../../../hooks/useStore', () => ({
  __esModule: true,
  useStore: () => ({ store: { slug: 'ce-saladas' }, isStoreSelected: true }),
}));

const RELATORIO = {
  summary: { avg_rating: 4.92, count: 77 },
  distribution: [{ rating: 5, count: 72 }, { rating: 2, count: 2 }],
  by_product: [
    { product_name: 'Salada Camarão', avg_rating: 2.5, count: 4 },
    { product_name: 'Salada Frango', avg_rating: 4.8, count: 20 },
  ],
  pilares: [
    { chave: 'entrega', rotulo: 'Tempo de entrega', media: 4.2, total: 31 },
    { chave: 'comida', rotulo: 'Qualidade da comida', media: 4.9, total: 40 },
  ],
};

const RESUMO = {
  total: 102, media: 4.9, nps: 92,
  promotores: 98, neutros: 0, detratores: 4, com_comentario: 3,
  por_nota: { 5: 98, 4: 0, 3: 3, 2: 0, 1: 1 },
};

const LISTA = [
  {
    id: 'a1', order: 'o1', order_number: 'CE-123', rating: 2, comment: 'Demorou demais',
    rating_comida: 5, rating_entrega: 1, rating_atendimento: 4,
    customer_name: 'Ana', created_at: '2026-09-20T12:00:00Z',
    items: [{ product_name: 'Salada Camarão', rating: 2 }],
  },
  {
    id: 'a2', order: 'o2', order_number: 'CE-124', rating: 5, comment: '',
    rating_comida: null, rating_entrega: null, rating_atendimento: null,
    customer_name: 'Bia', created_at: '2026-09-21T12:00:00Z', items: [],
  },
];

const pagina = (itens = LISTA, total = itens.length, temMais = false) => ({ itens, total, temMais });

const tela = () => render(<MemoryRouter><AvaliacoesPage /></MemoryRouter>);

beforeEach(() => {
  listar.mockReset().mockResolvedValue(pagina());
  resumo.mockReset().mockResolvedValue(RESUMO);
  relatorio.mockReset().mockResolvedValue(RELATORIO);
});

it('o produto pior avaliado vem primeiro, com a nota, o volume e o período', async () => {
  tela();

  await screen.findByText('Como cada prato foi avaliado');
  const ranking = screen.getByText('Como cada prato foi avaliado').closest('section') as HTMLElement;
  const nomes = [...ranking.querySelectorAll('li')].map((li) => li.textContent);
  expect(nomes[0]).toContain('Salada Camarão');
  expect(nomes[0]).toContain('2,5');
  expect(nomes[0]).toContain('4 avaliações');
  // O ranking vem do relatório de 30 dias; a lista é de sempre. Sem o rótulo
  // as duas contas parecem a mesma.
  expect(within(ranking).getByText('Últimos 30 dias')).toBeInTheDocument();
});

it('mostra o pilar mais fraco, que é o que dá para consertar', async () => {
  tela();

  expect(await screen.findByText(/Tempo de entrega/)).toBeInTheDocument();
});

it('os números do topo: nota, NPS, promotores e detratores, com a definição impressa', async () => {
  tela();

  const grade = (await screen.findByText('NPS')).closest('[data-celular="compacto"]') as HTMLElement;
  expect(grade).not.toBeNull();
  expect(within(grade).getByText('4,9')).toBeInTheDocument();
  expect(within(grade).getByText('92')).toBeInTheDocument();
  expect(within(grade).getByText('98')).toBeInTheDocument();
  expect(within(grade).getByText('% de 5 estrelas menos % de 1 a 3')).toBeInTheDocument();
  expect(within(grade).getByText('deram 5 estrelas')).toBeInTheDocument();
  expect(within(grade).getByText('deram de 1 a 3 estrelas')).toBeInTheDocument();
});

it('sem avaliação, nota e NPS ficam em traço, não em zero', async () => {
  resumo.mockResolvedValue({ ...RESUMO, total: 0, media: null, nps: null, promotores: 0, detratores: 0, com_comentario: 0 });
  listar.mockResolvedValue(pagina([]));
  tela();

  const grade = (await screen.findByText('NPS')).closest('[data-celular="compacto"]') as HTMLElement;
  expect(within(grade).getAllByText('—')).toHaveLength(2);
});

it('abas com contagem pelos segmentos do NPS, e a aba pede ao servidor o segmento', async () => {
  const user = userEvent.setup();
  tela();

  const abas = await screen.findByRole('tablist', { name: 'Segmentos' });
  expect(within(abas).getByRole('tab', { name: /Todas.*102/ })).toHaveAttribute('aria-selected', 'true');
  expect(within(abas).getByRole('tab', { name: /Detratores.*4/ })).toBeInTheDocument();
  expect(within(abas).getByRole('tab', { name: /Neutros.*0/ })).toBeInTheDocument();
  expect(within(abas).getByRole('tab', { name: /Promotores.*98/ })).toBeInTheDocument();
  expect(within(abas).getByRole('tab', { name: /Com comentário.*3/ })).toBeInTheDocument();

  await user.click(within(abas).getByRole('tab', { name: /Detratores/ }));
  expect(listar).toHaveBeenLastCalledWith('ce-saladas', { segmento: 'detratores' }, 1);

  await user.click(within(abas).getByRole('tab', { name: /Com comentário/ }));
  expect(listar).toHaveBeenLastCalledWith('ce-saladas', { segmento: 'com_comentario' }, 1);
});

it('lista cada avaliação com cliente, pedido, o que escreveram e a nota de cada prato', async () => {
  tela();

  expect(await screen.findByText('Demorou demais')).toBeInTheDocument();
  expect(screen.getByText('Ana')).toBeInTheDocument();
  expect(screen.getByText(/CE-123/)).toBeInTheDocument();
  const linha = screen.getByText('Demorou demais').closest('li') as HTMLElement;
  expect(within(linha).getByText('Salada Camarão')).toBeInTheDocument();
});

it('avaliação sem comentário não vira linha muda', async () => {
  tela();

  expect(await screen.findByText(/deu a nota e não escreveu/)).toBeInTheDocument();
});

it('filtrar por nota pede ao servidor só aquela nota', async () => {
  const user = userEvent.setup();
  tela();
  await screen.findByText('Demorou demais');

  await user.selectOptions(screen.getByLabelText('Filtrar por nota'), '2');

  expect(listar).toHaveBeenLastCalledWith('ce-saladas', { nota: 2 }, 1);
});

it('a lista não para na primeira página: "Ver mais" traz a próxima embaixo da que já está', async () => {
  const user = userEvent.setup();
  listar.mockResolvedValueOnce(pagina([LISTA[0]], 102, true));
  tela();
  await screen.findByText('Demorou demais');
  expect(screen.getByText('1 de 102')).toBeInTheDocument();

  listar.mockResolvedValueOnce(pagina([{ ...LISTA[1], id: 'a30', comment: 'Uma estrela, veio errado', rating: 1 }], 102, false));
  await user.click(screen.getByRole('button', { name: 'Ver mais' }));

  expect(await screen.findByText('Uma estrela, veio errado')).toBeInTheDocument();
  expect(screen.getByText('Demorou demais')).toBeInTheDocument();
  expect(listar).toHaveBeenLastCalledWith('ce-saladas', {}, 2);
  expect(screen.queryByRole('button', { name: 'Ver mais' })).not.toBeInTheDocument();
});

it('relatório recusado (plano sem relatórios avançados) não derruba a tela', async () => {
  relatorio.mockRejectedValue({ response: { status: 403 } });
  tela();

  expect(await screen.findByText('Demorou demais')).toBeInTheDocument();
  expect(screen.getByText('NPS')).toBeInTheDocument();
  expect(screen.queryByText('Como cada prato foi avaliado')).not.toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('números que falham viram aviso com tentar de novo, e a lista continua', async () => {
  const user = userEvent.setup();
  resumo.mockRejectedValueOnce(new Error('500'));
  tela();

  expect(await screen.findByText('Demorou demais')).toBeInTheDocument();
  expect(await screen.findByText('Não foi possível carregar os números.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
  expect(await screen.findByText('NPS')).toBeInTheDocument();
});

it('sem avaliação nenhuma, diz que ainda não há avaliação', async () => {
  listar.mockResolvedValue(pagina([]));
  relatorio.mockResolvedValue({ summary: { avg_rating: null, count: 0 }, distribution: [], by_product: [] });

  tela();

  expect(await screen.findByText(/Nenhuma avaliação ainda/)).toBeInTheDocument();
});

it('filtro sem resultado oferece limpar e volta para todas', async () => {
  const user = userEvent.setup();
  tela();
  await screen.findByText('Demorou demais');

  listar.mockResolvedValueOnce(pagina([]));
  await user.selectOptions(screen.getByLabelText('Filtrar por nota'), '3');
  expect(await screen.findByText('Nenhuma avaliação com esse filtro')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
  await waitFor(() => expect(listar).toHaveBeenLastCalledWith('ce-saladas', {}, 1));
  expect(screen.getByLabelText('Filtrar por nota')).toHaveValue('');
});

it('o link de avaliação do Google se configura aqui (saiu de Configurações → Geral)', async () => {
  tela();
  expect(await screen.findByRole('button', { name: /Link do Google/ })).toBeInTheDocument();
});

describe('cada avaliação leva ao pedido (26/10)', () => {
  it('"Ver pedido" abre o pedido avaliado — de lá se fala com o cliente', async () => {
    tela();
    const link = await screen.findByRole('link', { name: /ver pedido CE-123/i });
    expect(link).toHaveAttribute('href', '/stores/ce-saladas/orders/o1');
  });
});
