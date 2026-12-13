/**
 * Marketing › Roleta de descontos (desenho aprovado em 11/12):
 * Configuração, Prêmios e Resultados, com a prévia da roda ao lado.
 *
 * A API é a do server2 (apps/stores/api/views/roleta_views.py), mockada no
 * serviço. Ligar a roleta pede confirmação: o dono escolhe em que loja liga.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@testing-library/jest-dom';

import type { ConfigDaRoleta, PremioDaRoleta, ResultadosDaRoleta } from '../../../../services/roleta';

jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));
const toast = jest.requireMock('react-hot-toast').default as { success: jest.Mock; error: jest.Mock };

// O utilitário de erro do painel (getErrorMessage) tem teste próprio; aqui
// basta provar que a tela entrega a ele o erro que não é de campo.
jest.mock('../../../../services/api', () => ({
  __esModule: true,
  default: {},
  getErrorMessage: (e: { message?: string }) => `getErrorMessage:${e?.message}`,
}));

const ler = jest.fn();
const salvar = jest.fn();
const usarSugestoes = jest.fn();
const resultados = jest.fn();
jest.mock('../../../../services/roleta', () => ({
  __esModule: true,
  roletaService: {
    ler: (...a: unknown[]) => ler(...a),
    salvar: (...a: unknown[]) => salvar(...a),
    usarSugestoes: (...a: unknown[]) => usarSugestoes(...a),
    resultados: (...a: unknown[]) => resultados(...a),
  },
}));
const AGRIAO = { id: 's1', slug: 'agriao', name: 'Agrião', primary_color: '#125419', secondary_color: '#f97316' };
let mockLoja = AGRIAO;
jest.mock('../../../../hooks/useStore', () => ({
  __esModule: true,
  useStore: () => ({ storeId: mockLoja.id, storeSlug: mockLoja.slug, store: mockLoja }),
}));

import { RoletaPage } from '../RoletaPage';

const PREMIOS: PremioDaRoleta[] = [
  { id: 'a', tipo: 'percentual', valor: 5, texto_fatia: '5% OFF', pedido_minimo: null, desconto_maximo: null, peso: 30, ativo: true },
  { id: 'b', tipo: 'frete', valor: 0, texto_fatia: 'Frete grátis', pedido_minimo: 40, desconto_maximo: null, peso: 10, ativo: true },
  { id: 'c', tipo: 'nada', valor: 0, texto_fatia: 'Quase!', pedido_minimo: null, desconto_maximo: null, peso: 60, ativo: false },
];

const CONFIG: ConfigDaRoleta = {
  ativo: false, abrir_depois_min: 2, cupom_dias: 1, girar_de_novo_dias: 7, publico: 'todos',
  titulo: 'Gire e ganhe um desconto', texto: 'Todo giro pode valer um prêmio. Boa sorte!', premios: PREMIOS,
};

const RESULTADOS: ResultadosDaRoleta = {
  apareceu: 120, giros: 45, sem_premio: 12, cupons_ganhos: 33, cupons_usados: 9,
  vendas: 512.4, conversao: 27.3, taxa_de_giro: 37.5,
};

/** jsdom não tem structuredClone; o dado aqui é JSON puro. */
const copia = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** O servidor: grava o que veio por cima do que tinha e devolve tudo. */
let noServidor: ConfigDaRoleta;
const servidorGrava = async (_loja: string, dados: Partial<ConfigDaRoleta>) => {
  noServidor = {
    ...noServidor,
    ...dados,
    premios: (dados.premios ?? noServidor.premios).map((p, i) => ({ ...p, id: p.id ?? `novo-${i}` })),
  };
  return noServidor;
};

const arvore = (cliente: QueryClient, aba?: string) => (
  <QueryClientProvider client={cliente}>
    <MemoryRouter initialEntries={[`/stores/agriao/roleta${aba ? `?aba=${aba}` : ''}`]}>
      <Routes>
        <Route path="/stores/:storeId/roleta" element={<RoletaPage />} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>
);
const novoCliente = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const renderizar = (aba?: string) => render(arvore(novoCliente(), aba));

const previa = () => screen.getByRole('complementary', { name: 'Prévia da roleta' });
const barra = () => screen.getByRole('region', { name: 'Alterações não salvas' });
const tabela = () => screen.getByRole('table');
const abrirMenuDo = async (texto: string) => {
  fireEvent.click(within(tabela()).getByRole('button', { name: `Ações do prêmio ${texto}` }));
  return screen.findByRole('menu');
};

beforeEach(() => {
  jest.clearAllMocks();
  mockLoja = AGRIAO;
  noServidor = copia(CONFIG);
  ler.mockImplementation(async () => copia(noServidor));
  salvar.mockImplementation(servidorGrava);
  resultados.mockResolvedValue(RESULTADOS);
});

describe('Configuração', () => {
  it('abre com o estado gravado e a prévia mostrando só as fatias ativas', async () => {
    renderizar();
    expect(await screen.findByRole('tab', { name: /Configuração/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Desligada')).toBeInTheDocument();
    expect(within(previa()).getByRole('img', { name: 'Roleta com 2 fatias: 5% OFF, Frete grátis' })).toBeInTheDocument();
    expect(within(previa()).getByText('Gire e ganhe um desconto')).toBeInTheDocument();
    expect(ler).toHaveBeenCalledWith('agriao');
  });

  it('o título digitado aparece na prévia na hora; Salvar manda só o que mudou', async () => {
    renderizar();
    const titulo = await screen.findByLabelText(/^Título/);
    fireEvent.change(titulo, { target: { value: 'Roda da sorte' } });
    fireEvent.change(screen.getByLabelText('Girar de novo'), { target: { value: '30' } });

    expect(within(previa()).getByText('Roda da sorte')).toBeInTheDocument();
    expect(within(barra()).getByText('2 alterações')).toBeInTheDocument();

    fireEvent.click(within(barra()).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(salvar).toHaveBeenCalledWith('agriao', { titulo: 'Roda da sorte', girar_de_novo_dias: 30 }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Alterações não salvas' })).not.toBeInTheDocument());
    expect(toast.success).toHaveBeenCalled();
    // A tela fica com o que o servidor devolveu, sem F5.
    expect(within(previa()).getByText('Roda da sorte')).toBeInTheDocument();
  });

  it('Descartar volta ao que está gravado', async () => {
    renderizar();
    fireEvent.change(await screen.findByLabelText(/^Título/), { target: { value: 'Outra coisa' } });
    fireEvent.click(within(barra()).getByRole('button', { name: 'Descartar' }));
    expect(screen.getByLabelText(/^Título/)).toHaveValue('Gire e ganhe um desconto');
    expect(salvar).not.toHaveBeenCalled();
  });

  it('ligar pede confirmação com o nome da loja; cancelar não grava nada', async () => {
    renderizar();
    fireEvent.click(await screen.findByRole('switch', { name: 'Roleta ligada no cardápio' }));
    fireEvent.click(within(barra()).getByRole('button', { name: 'Salvar' }));

    const dialogo = await screen.findByRole('dialog');
    expect(dialogo).toHaveTextContent('Agrião');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(salvar).not.toHaveBeenCalled();

    fireEvent.click(within(barra()).getByRole('button', { name: 'Salvar' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Ligar roleta' }));
    await waitFor(() => expect(salvar).toHaveBeenCalledWith('agriao', { ativo: true }));
    expect(await screen.findByText('Ligada')).toBeInTheDocument();
  });

  it('desligar não pede confirmação', async () => {
    noServidor = { ...noServidor, ativo: true };
    renderizar();
    fireEvent.click(await screen.findByRole('switch', { name: 'Roleta ligada no cardápio' }));
    fireEvent.click(within(barra()).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(salvar).toHaveBeenCalledWith('agriao', { ativo: false }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sem prêmio ativo não liga: o erro aparece no interruptor e nada é gravado', async () => {
    noServidor = { ...noServidor, premios: PREMIOS.map((p) => ({ ...p, ativo: false })) };
    renderizar();
    fireEvent.click(await screen.findByRole('switch', { name: 'Roleta ligada no cardápio' }));
    fireEvent.click(within(barra()).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Ative ao menos um prêmio para ligar a roleta')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(salvar).not.toHaveBeenCalled();
  });

  it('erro de campo que o servidor devolve em error.details aparece no campo e o rascunho fica', async () => {
    salvar.mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 400, data: { error: { code: 'validation_error', message: 'Invalid data provided.', details: { texto: 'Até 140 letras' } } } },
    });
    renderizar();
    fireEvent.change(await screen.findByLabelText(/^Texto/), { target: { value: 'Um texto novo' } });
    fireEvent.click(within(barra()).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Até 140 letras')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Texto/)).toHaveValue('Um texto novo');
    expect(barra()).toBeInTheDocument();
  });

  it('queda de conexão: a mensagem é a do utilitário de erro do painel', async () => {
    salvar.mockRejectedValueOnce({ isAxiosError: true, message: 'Network Error' });
    renderizar();
    fireEvent.change(await screen.findByLabelText(/^Título/), { target: { value: 'Roda' } });
    fireEvent.click(within(barra()).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('getErrorMessage:Network Error'));
    expect(barra()).toBeInTheDocument();
  });
});

describe('troca de loja', () => {
  it('o rascunho de uma loja não vai para a outra', async () => {
    const cliente = novoCliente();
    const { rerender } = render(arvore(cliente));
    fireEvent.change(await screen.findByLabelText(/^Título/), { target: { value: 'Só da Agrião' } });
    expect(barra()).toBeInTheDocument();

    ler.mockImplementation(async (loja: string) => (loja === 'pastita' ? { ...copia(CONFIG), titulo: 'Roleta da Pastita' } : copia(noServidor)));
    mockLoja = { ...AGRIAO, id: 's2', slug: 'pastita', name: 'Pastita' };
    rerender(arvore(cliente));

    expect(await screen.findByDisplayValue('Roleta da Pastita')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Alterações não salvas' })).not.toBeInTheDocument();
    expect(salvar).not.toHaveBeenCalled();
  });
});

describe('carregamento', () => {
  it('se a roleta não carrega, diz que falhou e deixa tentar de novo — nunca uma tela vazia', async () => {
    ler.mockRejectedValueOnce(new Error('rede'));
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: /Tentar novamente/ }));
    expect(await screen.findByRole('tab', { name: /Prêmios/ })).toBeInTheDocument();
    expect(ler).toHaveBeenCalledTimes(2);
  });
});

describe('Prêmios', () => {
  it('lista os prêmios com a chance calculada pelos pesos dos ativos', async () => {
    renderizar('premios');
    const linhas = await screen.findAllByRole('row');
    const texto = linhas.map((l) => l.textContent);
    expect(texto.find((t) => t?.includes('5% OFF'))).toMatch(/75%/);
    expect(texto.find((t) => t?.includes('Frete grátis'))).toMatch(/25%/);
    expect(texto.find((t) => t?.includes('Quase!'))).toMatch(/—/);
    expect(within(tabela()).getByText('Frete grátis · pedido a partir de R$ 40,00')).toBeInTheDocument();
  });

  it('adicionar: a fatia nova aparece na prévia enquanto digita e "Salvar prêmio" grava', async () => {
    renderizar('premios');
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar prêmio' }));
    const editor = screen.getByRole('region', { name: 'Novo prêmio' });
    fireEvent.change(within(editor).getByLabelText(/^Texto na fatia/), { target: { value: 'Dez off' } });

    expect(within(previa()).getByRole('img', { name: 'Roleta com 3 fatias: 5% OFF, Frete grátis, Dez off' })).toBeInTheDocument();

    fireEvent.click(within(editor).getByRole('button', { name: 'Salvar prêmio' }));
    await waitFor(() => expect(salvar).toHaveBeenCalled());
    const [loja, dados] = salvar.mock.calls[0];
    expect(loja).toBe('agriao');
    expect(dados.premios.map((p: PremioDaRoleta) => p.id)).toEqual(['a', 'b', 'c', undefined]);
    expect(dados.premios[3]).toEqual({
      tipo: 'percentual', valor: 10, texto_fatia: 'Dez off', pedido_minimo: null, desconto_maximo: null, peso: 10, ativo: true,
    });
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Novo prêmio' })).not.toBeInTheDocument());
    expect(within(tabela()).getByText('Dez off')).toBeInTheDocument();
  });

  it('cancelar o editor devolve o foco para "Adicionar prêmio"', async () => {
    renderizar('premios');
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar prêmio' }));
    fireEvent.click(within(screen.getByRole('region', { name: 'Novo prêmio' })).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Adicionar prêmio' })).toHaveFocus());
  });

  it('texto da fatia com mais de 16 letras não sai da tela', async () => {
    renderizar('premios');
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar prêmio' }));
    const editor = screen.getByRole('region', { name: 'Novo prêmio' });
    fireEvent.change(within(editor).getByLabelText(/^Texto na fatia/), { target: { value: 'x'.repeat(17) } });
    fireEvent.click(within(editor).getByRole('button', { name: 'Salvar prêmio' }));
    expect(await within(editor).findByText('Até 16 letras')).toBeInTheDocument();
    expect(salvar).not.toHaveBeenCalled();
  });

  it('editar pelo menu da linha grava o prêmio com o mesmo id', async () => {
    renderizar('premios');
    await screen.findByRole('table');
    fireEvent.click(within(await abrirMenuDo('5% OFF')).getByRole('menuitem', { name: 'Editar' }));
    const editor = screen.getByRole('region', { name: 'Editar prêmio' });
    expect(within(editor).getByLabelText(/^Texto na fatia/)).toHaveValue('5% OFF');
    fireEvent.change(within(editor).getByLabelText(/^Peso no sorteio/), { target: { value: '50' } });
    fireEvent.click(within(editor).getByRole('button', { name: 'Salvar prêmio' }));
    await waitFor(() => expect(salvar).toHaveBeenCalled());
    expect(salvar.mock.calls[0][1].premios[0]).toMatchObject({ id: 'a', peso: 50, texto_fatia: '5% OFF' });
  });

  it('o interruptor da linha liga e desliga o prêmio na hora', async () => {
    renderizar('premios');
    await screen.findByRole('table');
    fireEvent.click(within(tabela()).getByRole('switch', { name: 'Prêmio Frete grátis ativo' }));
    await waitFor(() => expect(salvar).toHaveBeenCalled());
    expect(salvar.mock.calls[0][1].premios.map((p: PremioDaRoleta) => p.ativo)).toEqual([true, false, false]);
  });

  it('desligar o último prêmio ativo com a roleta ligada avisa que ela sai do cardápio', async () => {
    noServidor = { ...noServidor, ativo: true, premios: [PREMIOS[0], PREMIOS[2]] };
    renderizar('premios');
    await screen.findByRole('table');
    fireEvent.click(within(tabela()).getByRole('switch', { name: 'Prêmio 5% OFF ativo' }));
    const dialogo = await screen.findByRole('dialog');
    expect(dialogo).toHaveTextContent(/sai do cardápio/);
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Desligar prêmio' }));
    await waitFor(() => expect(salvar).toHaveBeenCalled());
  });

  it('excluir pede confirmação e tira a fatia', async () => {
    renderizar('premios');
    await screen.findByRole('table');
    fireEvent.click(within(await abrirMenuDo('Quase!')).getByRole('menuitem', { name: 'Excluir' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(salvar).toHaveBeenCalled());
    expect(salvar.mock.calls[0][1].premios.map((p: PremioDaRoleta) => p.id)).toEqual(['a', 'b']);
  });

  it('sem prêmio nenhum, mostra as sugestões e "Usar estas sugestões" grava as 6', async () => {
    noServidor = { ...noServidor, premios: [] };
    usarSugestoes.mockImplementation(async () => servidorGrava('agriao', {
      premios: [
        { tipo: 'percentual', valor: 5, texto_fatia: '5% OFF', pedido_minimo: null, desconto_maximo: null, peso: 30, ativo: true },
        { tipo: 'frete', valor: 0, texto_fatia: 'Frete grátis', pedido_minimo: 40, desconto_maximo: null, peso: 15, ativo: true },
        { tipo: 'valor', valor: 5, texto_fatia: 'R$ 5 OFF', pedido_minimo: 40, desconto_maximo: null, peso: 20, ativo: true },
        { tipo: 'percentual', valor: 10, texto_fatia: '10% OFF', pedido_minimo: 40, desconto_maximo: null, peso: 15, ativo: true },
        { tipo: 'nada', valor: 0, texto_fatia: 'Quase!', pedido_minimo: null, desconto_maximo: null, peso: 15, ativo: true },
        { tipo: 'percentual', valor: 15, texto_fatia: '15% OFF', pedido_minimo: 60, desconto_maximo: 20, peso: 5, ativo: true },
      ] as PremioDaRoleta[],
    }));
    renderizar('premios');
    const sugestoes = await screen.findByRole('list', { name: 'Sugestões de prêmios' });
    expect(within(sugestoes).getAllByRole('listitem')).toHaveLength(6);
    expect(within(previa()).getByRole('img', { name: 'Roleta sem prêmio ativo' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Usar estas sugestões' }));
    await waitFor(() => expect(usarSugestoes).toHaveBeenCalledWith('agriao'));
    expect(await within(await screen.findByRole('table')).findByText('R$ 5 OFF')).toBeInTheDocument();
    expect(within(previa()).getByRole('img', { name: /Roleta com 6 fatias/ })).toBeInTheDocument();
  });
});

describe('Resultados', () => {
  it('mostra os 6 números de 30 dias e troca para 7', async () => {
    renderizar('resultados');
    expect(await screen.findByText('120')).toBeInTheDocument();
    expect(resultados).toHaveBeenCalledWith('agriao', 30);
    expect(screen.getByText('37,5% giraram')).toBeInTheDocument();
    expect(screen.getByText('12 sem prêmio')).toBeInTheDocument();
    expect(screen.getByText('33')).toBeInTheDocument();
    expect(screen.getByText('9')).toBeInTheDocument();
    expect(screen.getByText('R$ 512,40')).toBeInTheDocument();
    expect(screen.getByText('27,3%')).toBeInTheDocument();
    // A prévia não disputa largura com os números.
    expect(screen.queryByRole('complementary', { name: 'Prévia da roleta' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: '7 dias' }));
    await waitFor(() => expect(resultados).toHaveBeenCalledWith('agriao', 7));
  });

  it('período sem giro nenhum diz isso, em vez de seis zeros; desligada, leva a ligar', async () => {
    resultados.mockResolvedValue({ ...RESULTADOS, apareceu: 0, giros: 0, sem_premio: 0, cupons_ganhos: 0, cupons_usados: 0, vendas: 0, conversao: 0, taxa_de_giro: 0 });
    renderizar('resultados');
    expect(await screen.findByText('Ninguém girou a roleta nestes 30 dias')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ligar a roleta' }));
    // Liga no rascunho e mostra onde salvar; a confirmação continua no Salvar.
    expect(await screen.findByRole('switch', { name: 'Roleta ligada no cardápio' })).toHaveAttribute('aria-checked', 'true');
    expect(within(barra()).getByText('1 alteração')).toBeInTheDocument();
    expect(salvar).not.toHaveBeenCalled();
  });

  it('resultado que não carrega diz que falhou e deixa tentar de novo', async () => {
    resultados.mockRejectedValueOnce(new Error('rede'));
    renderizar('resultados');
    fireEvent.click(await screen.findByRole('button', { name: /Tentar novamente/ }));
    expect(await screen.findByText('120')).toBeInTheDocument();
  });
});
