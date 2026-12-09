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
};
jest.mock('../../../services/entregas', () => ({ entregasService: servico }));

import { EntregasPage } from '../EntregasPage';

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
  expect(within(rotas).getByText('COBRAR')).toBeInTheDocument();
  expect(within(rotas).getByText(/R\$\s?17,80/)).toBeInTheDocument();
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
  await userEvent.click(await screen.findByRole('tab', { name: /Na rua/ }));
  const rua = screen.getByRole('region', { name: 'Rotas na rua' });
  expect(within(rua).getByText('Rota 1 · 1 de 2 entregues')).toBeInTheDocument();
  await userEvent.click(within(rua).getByRole('button', { name: 'Parada 2' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'Entregue' }));
  await waitFor(() => expect(servico.entregue).toHaveBeenCalledWith('ce-saladas', 'p2'));
});

test('Na rua: "Ainda sem rota" mostra a fila inteira, mesmo o que está no rascunho', async () => {
  servico.doDia.mockResolvedValue(dia({ rotas: [rotaNaRua()] }));
  renderizar();
  await userEvent.click(await screen.findByRole('tab', { name: /Na rua/ }));
  const fila = screen.getByRole('region', { name: 'Ainda sem rota' });
  expect(within(fila).getByText('Cliente a')).toBeInTheDocument();
  expect(within(fila).getByText('Cliente b')).toBeInTheDocument();
});

test('cancelar a rota pede confirmação antes', async () => {
  servico.doDia.mockResolvedValue(dia({ fila: [], rotas: [rotaNaRua()] }));
  servico.cancelar.mockResolvedValue({ ...rotaNaRua(), status: 'cancelada' });
  renderizar();
  await userEvent.click(await screen.findByRole('tab', { name: /Na rua/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Rota 1' }));
  await userEvent.click(screen.getByRole('menuitem', { name: 'Cancelar a rota' }));
  expect(servico.cancelar).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar a rota 1' }));
  await waitFor(() => expect(servico.cancelar).toHaveBeenCalledWith('ce-saladas', 'rota-1'));
});
