/**
 * Tela Entregas: abre com as rotas já sugeridas, o lojista envia, e a rota
 * aparece em "Na rua". O mapa é do Google e fica de fora (tem o próprio
 * contrato: desenha o que recebe).
 */
import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import '@testing-library/jest-dom';

import type { EntregasDoDia, PedidoDaEntrega, RotaDaCasa } from '../../../services/entregas';

jest.mock('../../../services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() },
  getErrorMessage: (e: unknown) => String(e),
}));
jest.mock('../../../services/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));
jest.mock('../../../hooks', () => ({
  useStore: () => ({ storeId: 'ce-saladas', storeSlug: 'ce-saladas' }),
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));
jest.mock('../MapaDasEntregas', () => ({ MapaDasEntregas: () => <div data-testid="mapa" /> }));

const servico = {
  doDia: jest.fn(), recomendar: jest.fn(), previa: jest.fn(), enviar: jest.fn(), cancelar: jest.fn(),
  iniciar: jest.fn(), entregue: jest.fn(), naoEntregue: jest.fn(), turno: jest.fn(), codigoDoApp: jest.fn(),
  reordenar: jest.fn(), editar: jest.fn(), tirarParada: jest.fn(),
};
jest.mock('../../../services/entregas', () => ({ entregasService: servico }));

import { EntregasPage } from '../EntregasPage';
import { useBotaoNoRodape } from '../../../components/ui/gavetaAberta';

const pedido = (id: string, extra: Partial<PedidoDaEntrega> = {}): PedidoDaEntrega => ({
  id, numero: `CE-${id}`, cliente: `Cliente ${id}`, telefone: '', bairro: `Bairro ${id}`, endereco: '',
  lat: -10.2, lng: -48.3, km: 2, cobranca: { cobrar: false, linhas: ['Pago · PIX — não cobrar'] },
  status: 'ready', em_preparo: false, janela: null, criado_em: '2026-12-09T13:00:00Z', voltou: false,
  sem_localizacao: false, casa: '',
  marca: { nome: 'Santa Parmê', sigla: 'SP', cor: '#9f1239', canal: 'ifood', numero_no_canal: `76${id}` },
  ...extra,
});

const felipe = { id: 'felipe', nome: 'Felipe', telefone: '5563999990000', no_turno: true, ocupado: false, app_ultimo_acesso: null };

const dia = (extra: Partial<EntregasDoDia> = {}): EntregasDoDia => ({
  dia: '2026-12-09', pode_enviar: true,
  loja_base: { slug: 'ce-saladas', nome: 'Cê Saladas', lat: -10.18, lng: -48.33 },
  fila: [pedido('a'), pedido('b', { cobranca: { cobrar: true, linhas: ['COBRAR R$ 38,90 — Cartão'] } })],
  levados_pelo_app: 3,
  entregadores: [felipe],
  rotas: [],
  recomendacao: {
    calculada_em: '2026-12-09T14:00:00Z', desatualizada: false, aviso: '', sem_localizacao: [],
    rotas: [{
      entregador: { id: 'felipe', nome: 'Felipe' }, polyline: '', distancia_m: 6200, duracao_s: 1500, aproximado: false,
      paradas: [
        { pedidos: ['a'], lat: 1, lng: 1, eta: '2026-12-09T14:10:00Z', km: 1.4, estimativa: '8.00' },
        { pedidos: ['b'], lat: 2, lng: 2, eta: '2026-12-09T14:25:00Z', km: 4.8, estimativa: '9.80' },
      ],
    }],
  },
  ...extra,
});

const rotaNaRua = (): RotaDaCasa => ({
  id: 'rota-1', numero: 1, dia: '2026-12-09', status: 'em_andamento',
  entregador: { id: 'felipe', nome: 'Felipe', telefone: '5563999990000' },
  polyline: '', distancia_m: 6200, duracao_s: 1500, aproximado: false, aviso_erro: '', texto: 'Rota 1 · 2 entregas',
  enviada_em: '2026-12-09T14:00:00Z', iniciada_em: '2026-12-09T14:02:00Z', concluida_em: null,
  posicao: null, sem_sinal: false, estimativa_total: '17.80',
  paradas: [
    { id: 'p1', ordem: 1, status: 'entregue', motivo: '', lat: 1, lng: 1, endereco: '', eta: null, resolvida_em: '2026-12-09T14:12:00Z', km: '1.40', estimativa: '8.00', pedidos: [pedido('a')] },
    { id: 'p2', ordem: 2, status: 'pendente', motivo: '', lat: 2, lng: 2, endereco: '', eta: '2026-12-09T14:25:00Z', resolvida_em: null, km: '4.80', estimativa: '9.80', pedidos: [pedido('b')] },
  ],
});

const renderizar = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><EntregasPage /></MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(() => {
  jest.clearAllMocks();
  servico.doDia.mockResolvedValue(dia());
});

test('abre com a rota já sugerida: fila marcada com rota·parada, cobrança à vista e quem o app leva', async () => {
  renderizar();
  const fila = await screen.findByRole('region', { name: 'Para sair' });
  expect(within(fila).getByText('1·1')).toBeInTheDocument();
  expect(within(fila).getByText('1·2')).toBeInTheDocument();
  expect(within(fila).getByText('Cobrar R$ 38,90 — Cartão')).toBeInTheDocument();
  expect(within(fila).getByText('Entregador do app')).toBeInTheDocument();
  const rotas = screen.getByRole('region', { name: 'Rotas para enviar' });
  expect(within(rotas).getByText('Rota 1')).toBeInTheDocument();
  // Comanda: palavra com ponto âmbar, não caixa-alta (17/12).
  expect(within(rotas).getByText('Cobrar')).toBeInTheDocument();
  expect(within(rotas).getByText(/R\$\s?17,80/)).toBeInTheDocument();
});

// O "Enviar as N rotas" mora no pé da coluna da direita, embaixo da bolinha
// do WhatsApp. A tela avisa: a bolinha sobe enquanto Entregas está aberta.
test('Entregas avisa que tem botão no rodapé enquanto está aberta', async () => {
  const Sonda: React.FC = () => <span data-testid="rodape">{String(useBotaoNoRodape())}</span>;
  const { unmount } = render(<Sonda />);
  expect(screen.getByTestId('rodape')).toHaveTextContent('false');
  const pagina = renderizar();
  await screen.findByRole('region', { name: 'Para sair' });
  expect(screen.getByTestId('rodape')).toHaveTextContent('true');
  pagina.unmount();
  expect(screen.getByTestId('rodape')).toHaveTextContent('false');
  unmount();
});

test('Enviar manda o entregador e as paradas na ordem da rota', async () => {
  servico.enviar.mockResolvedValue({ ...rotaNaRua(), status: 'enviada' });
  renderizar();
  const rotas = await screen.findByRole('region', { name: 'Rotas para enviar' });
  await userEvent.click(within(rotas).getByRole('button', { name: /^Enviar$/ }));
  await waitFor(() => expect(servico.enviar).toHaveBeenCalledWith('ce-saladas', 'felipe', [['a'], ['b']]));
});

test('rota sem entregador não sai: o botão diz por quê', async () => {
  const d = dia();
  d.recomendacao.rotas[0].entregador = null;
  servico.doDia.mockResolvedValue(d);
  renderizar();
  const rotas = await screen.findByRole('region', { name: 'Rotas para enviar' });
  const botao = within(rotas).getByRole('button', { name: /^Enviar$/ });
  expect(botao).toBeDisabled();
  expect(botao).toHaveAttribute('title', 'Escolha o entregador');
});

test('ninguém no turno: a lista de entregadores abre e ligar um refaz a sugestão', async () => {
  servico.doDia.mockResolvedValue(dia({
    entregadores: [{ ...felipe, no_turno: false }],
    recomendacao: { calculada_em: '2026-12-09T14:00:00Z', desatualizada: false, aviso: 'Ninguém no turno', sem_localizacao: [], rotas: [] },
  }));
  servico.turno.mockResolvedValue({ id: 'felipe', nome: 'Felipe', no_turno: true });
  servico.recomendar.mockResolvedValue(dia().recomendacao);
  renderizar();
  await userEvent.click(await screen.findByRole('switch', { name: 'Felipe no turno' }));
  await waitFor(() => expect(servico.turno).toHaveBeenCalledWith('ce-saladas', 'felipe', true));
  await waitFor(() => expect(servico.recomendar).toHaveBeenCalledWith('ce-saladas', 'hoje'));
});

test('Na rua mostra o progresso e marca entregue pelo painel', async () => {
  servico.doDia.mockResolvedValue(dia({ fila: [], rotas: [rotaNaRua()] }));
  servico.entregue.mockResolvedValue(rotaNaRua());
  renderizar();
  await userEvent.click(await screen.findByRole('radio', { name: /Na rua/ }));
  const rua = screen.getByRole('region', { name: 'Rotas na rua' });
  expect(within(rua).getByText('Rota 1 · 1 de 2 entregues')).toBeInTheDocument();
  await userEvent.click(within(rua).getByRole('button', { name: 'Parada 2 da Rota 1' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'Entregue' }));
  await waitFor(() => expect(servico.entregue).toHaveBeenCalledWith('ce-saladas', 'p2'));
});

test('Na rua: "Ainda sem rota" mostra a fila inteira, mesmo o que está no rascunho', async () => {
  servico.doDia.mockResolvedValue(dia({ rotas: [rotaNaRua()] }));
  renderizar();
  await userEvent.click(await screen.findByRole('radio', { name: /Na rua/ }));
  const fila = screen.getByRole('region', { name: 'Ainda sem rota' });
  expect(within(fila).getByText('Cliente a')).toBeInTheDocument();
  expect(within(fila).getByText('Cliente b')).toBeInTheDocument();
});

test('cancelar a rota pede confirmação antes', async () => {
  servico.doDia.mockResolvedValue(dia({ fila: [], rotas: [rotaNaRua()] }));
  servico.cancelar.mockResolvedValue({ ...rotaNaRua(), status: 'cancelada' });
  renderizar();
  await userEvent.click(await screen.findByRole('radio', { name: /Na rua/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Rota 1' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'Cancelar a rota' }));
  expect(servico.cancelar).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar a rota 1' }));
  await waitFor(() => expect(servico.cancelar).toHaveBeenCalledWith('ce-saladas', 'rota-1'));
});

// 11/12, pedido da Milla: lançado à mão no PDV, sem pino. A sugestão nunca o
// põe numa rota (não há onde no mapa), então o lojista põe pelo ⋮. Atualizar a
// página (F5) jogava o rascunho fora e o pedido "saía da rota sozinho".
describe('rascunho sobrevive a atualizar a página', () => {
  beforeEach(() => window.sessionStorage.clear());

  const semPino = pedido('m', { cliente: 'Milla', lat: null, lng: null, km: null, sem_localizacao: true, status: 'preparing', em_preparo: true });

  test('pedido sem pino posto na rota pelo ⋮ continua lá depois do F5', async () => {
    const d = dia({ fila: [pedido('a'), pedido('b'), semPino] });
    d.recomendacao.sem_localizacao = ['m'];
    servico.doDia.mockResolvedValue(d);
    servico.previa.mockResolvedValue({ polyline: '', distancia_m: 7000, duracao_s: 1800, aproximado: false, paradas: [] });

    const primeira = renderizar();
    const fila = await screen.findByRole('region', { name: 'Para sair' });
    await userEvent.click(within(fila).getByRole('button', { name: /Pôr o pedido .* numa rota/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Rota 1 · Felipe' }));
    expect(within(fila).getByText('1·3')).toBeInTheDocument();
    primeira.unmount();

    renderizar();
    const denovo = await screen.findByRole('region', { name: 'Para sair' });
    await waitFor(() => expect(within(denovo).getByText('1·3')).toBeInTheDocument());
  });

  test('sem mexer em nada, atualizar traz a sugestão nova (nada guardado)', async () => {
    servico.doDia.mockResolvedValue(dia());
    const primeira = renderizar();
    await screen.findByRole('region', { name: 'Para sair' });
    primeira.unmount();
    expect(window.sessionStorage.length).toBe(0);
  });

  test('o rascunho de outro dia não volta', async () => {
    window.sessionStorage.setItem('entregas:rascunho:ce-saladas:2026-12-08', JSON.stringify({
      dia: '2026-12-08',
      rotas: [{ chave: 'r1', entregadorId: 'felipe', paradas: [{ pedidos: ['b'], eta: null, km: null, estimativa: null, atrasa: false }, { pedidos: ['a'], eta: null, km: null, estimativa: null, atrasa: false }], polyline: '', distancia_m: null, duracao_s: null, aproximado: false, mexida: true }],
    }));
    renderizar();
    const fila = await screen.findByRole('region', { name: 'Para sair' });
    // Vale a sugestão de hoje (a = 1·1), não a ordem guardada de ontem (b primeiro).
    await waitFor(() => expect(within(within(fila).getByText('Cliente a').closest('li') as HTMLElement).getByText('1·1')).toBeInTheDocument());
  });
});

// 11/12: rota da Polliana, Master Técnica e Danielly. O cliente pediu para ser o
// primeiro e a loja só conseguia cancelar a rota inteira e refazer.
describe('mexer numa rota que já foi enviada', () => {
  const guilhermy = { id: 'guilhermy', nome: 'Guilhermy', telefone: '5563999990001', no_turno: true, ocupado: true, app_ultimo_acesso: null };
  const paradaDe = (id: string, ordem: number, p: PedidoDaEntrega) => ({
    id, ordem, status: 'pendente' as const, motivo: '', lat: 1, lng: 1, endereco: '', eta: null, resolvida_em: null,
    km: '2.00', estimativa: '8.00', pedidos: [p],
  });
  const enviada = (): RotaDaCasa => ({
    ...rotaNaRua(), id: 'rota-7', numero: 7, status: 'enviada', iniciada_em: null,
    entregador: { id: 'guilhermy', nome: 'Guilhermy', telefone: '5563999990001' },
    paradas: [
      paradaDe('p-pol', 1, pedido('pol', { cliente: 'Polliana' })),
      paradaDe('p-mas', 2, pedido('mas', { cliente: 'Master Técnica' })),
      paradaDe('p-dan', 3, pedido('dan', { cliente: 'Danielly' })),
    ],
  });
  const outra = (): RotaDaCasa => ({
    ...enviada(), id: 'rota-8', numero: 8, entregador: { id: 'felipe', nome: 'Felipe', telefone: '5563999990000' },
    paradas: [paradaDe('p-mar', 1, pedido('mar', { cliente: 'Mariana' }))],
  });

  const abrirNaRua = async () => {
    renderizar();
    await userEvent.click(await screen.findByRole('radio', { name: /Na rua/ }));
    return screen.getByRole('region', { name: 'Rotas na rua' });
  };

  beforeEach(() => {
    servico.doDia.mockResolvedValue(dia({ fila: [pedido('x', { cliente: 'Fila' })], entregadores: [felipe, guilhermy], rotas: [enviada(), outra()] }));
    servico.reordenar.mockResolvedValue(enviada());
    servico.editar.mockResolvedValue(enviada());
    servico.tirarParada.mockResolvedValue(undefined);
  });

  test('"Fazer agora" põe a Master Técnica na frente', async () => {
    const rua = await abrirNaRua();
    await userEvent.click(within(rua).getByRole('button', { name: 'Parada 2 da Rota 7' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Fazer agora' }));
    await waitFor(() => expect(servico.reordenar).toHaveBeenCalledWith('ce-saladas', 'rota-7', ['p-mas', 'p-pol', 'p-dan']));
  });

  test('descer troca com a de baixo', async () => {
    const rua = await abrirNaRua();
    await userEvent.click(within(rua).getByRole('button', { name: 'Parada 1 da Rota 7' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Descer' }));
    await waitFor(() => expect(servico.reordenar).toHaveBeenCalledWith('ce-saladas', 'rota-7', ['p-mas', 'p-pol', 'p-dan']));
  });

  test('tirar um pedido da rota sem cancelar a rota inteira', async () => {
    const rua = await abrirNaRua();
    await userEvent.click(within(rua).getByRole('button', { name: 'Parada 3 da Rota 7' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Tirar da rota' }));
    await waitFor(() => expect(servico.tirarParada).toHaveBeenCalledWith('ce-saladas', 'p-dan'));
    expect(servico.cancelar).not.toHaveBeenCalled();
  });

  test('mover o pedido para outra rota que ainda não saiu', async () => {
    const rua = await abrirNaRua();
    await userEvent.click(within(rua).getByRole('button', { name: 'Parada 3 da Rota 7' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Mover para a Rota 8 · Felipe' }));
    await waitFor(() => expect(servico.editar).toHaveBeenCalledWith('ce-saladas', 'rota-8', { paradas: [['mar'], ['dan']] }));
  });

  test('passar a rota para outro entregador', async () => {
    const rua = await abrirNaRua();
    await userEvent.click(within(rua).getByRole('button', { name: 'Rota 7' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Passar para Felipe' }));
    await waitFor(() => expect(servico.editar).toHaveBeenCalledWith('ce-saladas', 'rota-7', { entregador: 'felipe' }));
  });

  test('pedido da fila entra numa rota já enviada', async () => {
    await abrirNaRua();
    const fila = screen.getByRole('region', { name: 'Ainda sem rota' });
    await userEvent.click(within(fila).getByRole('button', { name: /Pôr o pedido .* numa rota/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Rota 7 · Guilhermy (enviada)' }));
    await waitFor(() => expect(servico.editar).toHaveBeenCalledWith('ce-saladas', 'rota-7', { paradas: [['pol'], ['mas'], ['dan'], ['x']] }));
  });

  test('rota já na rua: tirar avisa que volta para a fila e não oferece mover', async () => {
    servico.doDia.mockResolvedValue(dia({ fila: [], entregadores: [felipe, guilhermy], rotas: [{ ...enviada(), status: 'em_andamento', iniciada_em: '2026-12-09T14:02:00Z' }, outra()] }));
    const rua = await abrirNaRua();
    await userEvent.click(within(rua).getByRole('button', { name: 'Parada 3 da Rota 7' }));
    expect(screen.getByRole('menuitem', { name: 'Tirar da rota (volta para a fila)' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Mover para/ })).not.toBeInTheDocument();
  });
});
