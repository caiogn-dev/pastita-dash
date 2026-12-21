/**
 * Montar rotas no painel: a sugestão do servidor vira um rascunho que o
 * lojista mexe (arrasta parada, troca entregador, põe pedido novo) antes de
 * enviar. As regras aqui são o que impede pedido duplicado em duas rotas,
 * pedido sumido da tela e rota enviada sem entregador.
 */
import type { PedidoDaEntrega, Recomendacao, RotaDaCasa } from '../../../services/entregas';
import {
  COR_DO_TOM, aplicarPrevia, conciliar, marcasDaFila, moverParada, notaDoPedido, novaRota, ondeEsta,
  paraEnviar, pendentesComPrimeiro, pendentesTrocadas, porNaRota, proximoRascunho, rascunhoDaRecomendacao, semRota, sinalDaRota,
  filtrarFila, tirarParada, totalAoEntregador, trocarEntregador, progressoDaRota,
} from '../montagem';

const pedido = (id: string, extra: Partial<PedidoDaEntrega> = {}): PedidoDaEntrega => ({
  id, numero: `CE-${id}`, cliente: `Cliente ${id}`, telefone: '', bairro: 'Plano Diretor Sul', endereco: 'Qd 405 Sul',
  lat: -10.2, lng: -48.3, km: 2, cobranca: { cobrar: false, linhas: ['Pago · PIX — não cobrar'] },
  status: 'ready', em_preparo: false, janela: null, criado_em: '2026-12-09T13:00:00Z', voltou: false,
  sem_localizacao: false, casa: '',
  marca: { nome: 'Cê Saladas', sigla: 'CS', cor: '#4d7c0f', canal: 'proprio', numero_no_canal: `CE-${id}` },
  ...extra,
});

const recomendacao = (): Recomendacao => ({
  calculada_em: '2026-12-09T14:00:00Z', desatualizada: false, aviso: '', sem_localizacao: [],
  rotas: [
    {
      entregador: { id: 'felipe', nome: 'Felipe' }, polyline: 'abc', distancia_m: 9000, duracao_s: 1800, aproximado: false,
      paradas: [
        { pedidos: ['a'], lat: 1, lng: 1, eta: '2026-12-09T14:10:00Z', km: 1.4, estimativa: '8.00' },
        { pedidos: ['b', 'c'], lat: 2, lng: 2, eta: '2026-12-09T14:25:00Z', km: 4.8, estimativa: '9.80' },
      ],
    },
    {
      entregador: null, polyline: 'def', distancia_m: 3000, duracao_s: 600, aproximado: true,
      paradas: [{ pedidos: ['d'], lat: 3, lng: 3, eta: '2026-12-09T14:12:00Z', km: 3.1, estimativa: '8.10' }],
    },
  ],
});

describe('rascunho a partir da sugestão', () => {
  test('cada rota sugerida vira uma rota do rascunho, com o entregador e as paradas na ordem', () => {
    const r = rascunhoDaRecomendacao(recomendacao());
    expect(r).toHaveLength(2);
    expect(r[0].entregadorId).toBe('felipe');
    expect(r[0].paradas.map((p) => p.pedidos)).toEqual([['a'], ['b', 'c']]);
    expect(r[1].entregadorId).toBeNull();
    expect(r[0].mexida).toBe(false);
    expect(new Set(r.map((x) => x.chave)).size).toBe(2);
  });

  test('onde está cada pedido: rota e parada contadas a partir de 1', () => {
    const r = rascunhoDaRecomendacao(recomendacao());
    expect(ondeEsta(r, 'c')).toEqual({ rota: 1, parada: 2, chave: r[0].chave });
    expect(ondeEsta(r, 'd')).toEqual({ rota: 2, parada: 1, chave: r[1].chave });
    expect(ondeEsta(r, 'x')).toBeNull();
  });
});

describe('mexer no rascunho', () => {
  test('mover parada para outra rota tira de uma e põe na outra, na posição pedida', () => {
    const r = rascunhoDaRecomendacao(recomendacao());
    const novo = moverParada(r, { rota: r[0].chave, indice: 1 }, { rota: r[1].chave, indice: 0 });
    expect(novo[0].paradas.map((p) => p.pedidos)).toEqual([['a']]);
    expect(novo[1].paradas.map((p) => p.pedidos)).toEqual([['b', 'c'], ['d']]);
    expect(novo[0].mexida && novo[1].mexida).toBe(true);
    // o rascunho de antes não muda (estado do React)
    expect(r[0].paradas).toHaveLength(2);
  });

  test('reordenar na mesma rota', () => {
    const r = rascunhoDaRecomendacao(recomendacao());
    const novo = moverParada(r, { rota: r[0].chave, indice: 0 }, { rota: r[0].chave, indice: 1 });
    expect(novo[0].paradas.map((p) => p.pedidos)).toEqual([['b', 'c'], ['a']]);
    expect(novo[0].mexida).toBe(true);
    expect(novo[1].mexida).toBe(false);
  });

  test('mexida apaga os horários: eles só valem para a ordem que o servidor calculou', () => {
    const r = rascunhoDaRecomendacao(recomendacao());
    const novo = moverParada(r, { rota: r[0].chave, indice: 0 }, { rota: r[0].chave, indice: 1 });
    expect(novo[0].paradas.every((p) => p.eta === null)).toBe(true);
    // a estimativa ao entregador depende só da distância da parada: fica
    expect(totalAoEntregador(novo[0])).toBe(17.8);
  });

  test('tirar parada devolve o pedido para os sem rota', () => {
    const r = rascunhoDaRecomendacao(recomendacao());
    const fila = ['a', 'b', 'c', 'd'].map((id) => pedido(id));
    const novo = tirarParada(r, r[0].chave, 0);
    expect(semRota(fila, novo).map((p) => p.id)).toEqual(['a']);
    expect(semRota(fila, r)).toEqual([]);
  });

  test('pôr pedido numa rota cria parada no fim; pedido que já está noutra rota sai de lá', () => {
    const r = rascunhoDaRecomendacao(recomendacao());
    const novo = porNaRota(porNaRota(r, r[1].chave, 'e'), r[1].chave, 'a');
    expect(novo[1].paradas.map((p) => p.pedidos)).toEqual([['d'], ['e'], ['a']]);
    expect(novo[0].paradas.map((p) => p.pedidos)).toEqual([['b', 'c']]);
  });

  test('rota nova começa vazia e sem entregador; trocar entregador marca a rota', () => {
    const r = novaRota(rascunhoDaRecomendacao(recomendacao()));
    expect(r).toHaveLength(3);
    expect(r[2].paradas).toEqual([]);
    const t = trocarEntregador(r, r[2].chave, 'guilhermy');
    expect(t[2].entregadorId).toBe('guilhermy');
  });
});

describe('fila muda enquanto o lojista monta', () => {
  test('pedido que saiu da fila (cancelado, foi noutra rota) some do rascunho e parada vazia cai', () => {
    const r = rascunhoDaRecomendacao(recomendacao());
    const novo = conciliar(r, new Set(['a', 'c', 'd']));
    expect(novo[0].paradas.map((p) => p.pedidos)).toEqual([['a'], ['c']]);
    expect(novo[0].mexida).toBe(true);
    const sem = conciliar(r, new Set(['d']));
    expect(sem[0].paradas).toEqual([]);
  });

  test('sem mexida do lojista, a sugestão nova substitui o rascunho', () => {
    const r = rascunhoDaRecomendacao(recomendacao());
    const outra = { ...recomendacao(), calculada_em: '2026-12-09T14:05:00Z' };
    outra.rotas = [outra.rotas[1]];
    const fila = ['a', 'b', 'c', 'd'].map((id) => pedido(id));
    expect(proximoRascunho(r, outra, fila, false)).toHaveLength(1);
  });

  test('sugestão em cache que ainda traz pedido já enviado: o pedido não volta e a rota vazia some', () => {
    // O servidor não recalcula a sugestão mais rápido que 20 s: logo depois de
    // enviar a rota 1, o GET ainda devolve a sugestão antiga.
    const fila = ['d'].map((id) => pedido(id));
    const novo = proximoRascunho([], recomendacao(), fila, false);
    expect(novo.map((x) => x.paradas.map((p) => p.pedidos))).toEqual([[['d']]]);
    expect(novo[0].mexida).toBe(false);
  });

  test('com mexida, o rascunho fica (só perde o que saiu da fila)', () => {
    const r = moverParada(rascunhoDaRecomendacao(recomendacao()), { rota: 'r1', indice: 0 }, { rota: 'r2', indice: 0 });
    const outra = { ...recomendacao(), rotas: [] };
    const fila = ['a', 'b', 'd'].map((id) => pedido(id));
    const novo = proximoRascunho(r, outra, fila, true);
    expect(novo.map((x) => x.paradas.map((p) => p.pedidos))).toEqual([[['b']], [['a'], ['d']]]);
  });
});

describe('enviar', () => {
  test('rota sem entregador ou sem parada não sai, e diz por quê', () => {
    const r = novaRota(rascunhoDaRecomendacao(recomendacao()));
    expect(paraEnviar(r[1])).toEqual({ motivo: 'Escolha o entregador' });
    expect(paraEnviar(trocarEntregador(r, r[2].chave, 'g')[2])).toEqual({ motivo: 'Sem paradas' });
    expect(paraEnviar(r[0])).toEqual({ entregador: 'felipe', paradas: [['a'], ['b', 'c']] });
  });

  test('a prévia do servidor devolve horários e traçado e tira a marca de mexida', () => {
    const r = moverParada(rascunhoDaRecomendacao(recomendacao()), { rota: 'r1', indice: 0 }, { rota: 'r1', indice: 1 });
    const novo = aplicarPrevia(r[0], {
      polyline: 'xyz', distancia_m: 9100, duracao_s: 1900, aproximado: false,
      paradas: [
        { pedidos: ['b', 'c'], eta: '2026-12-09T14:15:00Z', km: 4.8, estimativa: '9.80' },
        { pedidos: ['a'], eta: '2026-12-09T14:30:00Z', km: 1.4, estimativa: '8.00' },
      ],
    });
    expect(novo.mexida).toBe(false);
    expect(novo.polyline).toBe('xyz');
    expect(novo.paradas[1].eta).toBe('2026-12-09T14:30:00Z');
  });
});

describe('fila', () => {
  test('a nota diz o que importa na porta: preparo, cobrar ou pago', () => {
    // Em tinta, como o "Preparando" do quadro (estados.ts: preparing → brand);
    // azul é "confirmado, na fila" lá — aqui dizia outra coisa (18/12).
    expect(notaDoPedido(pedido('a', { em_preparo: true }))).toEqual({ texto: 'em preparo', tom: 'preparo' });
    expect(COR_DO_TOM.preparo).toBe('text-fg-token');
    expect(notaDoPedido(pedido('a', { cobranca: { cobrar: true, linhas: ['COBRAR R$ 52,00 — Dinheiro', 'Troco para R$ 100,00 — levar R$ 48,00'] } })))
      .toEqual({ texto: 'Cobrar R$ 52,00 — Dinheiro · Troco para R$ 100,00 — levar R$ 48,00', tom: 'aviso' });
    expect(notaDoPedido(pedido('a'))).toEqual({ texto: 'Pago · PIX', tom: 'neutro' });
    expect(notaDoPedido(pedido('a', { sem_localizacao: true }))).toEqual({ texto: 'sem localização no mapa', tom: 'aviso' });
    // Pedido lançado à mão sem pino e já em preparo (Milla, 11/12): o aviso do
    // mapa é o que explica por que ele não aparece nem entra na sugestão.
    expect(notaDoPedido(pedido('a', { sem_localizacao: true, em_preparo: true }))).toEqual({ texto: 'sem localização no mapa', tom: 'aviso' });
  });

  test('busca por número, número do app, cliente ou bairro, sem acento', () => {
    const fila = [
      pedido('a', { cliente: 'Marinês Souza' }),
      pedido('b', { bairro: 'Aureny III' }),
      pedido('c', { marca: { nome: 'Santa Parmê', sigla: 'SP', cor: '#9f1239', canal: 'ifood', numero_no_canal: '7657' } }),
    ];
    expect(filtrarFila(fila, 'marines', '').map((p) => p.id)).toEqual(['a']);
    expect(filtrarFila(fila, 'aureny', '').map((p) => p.id)).toEqual(['b']);
    expect(filtrarFila(fila, '7657', '').map((p) => p.id)).toEqual(['c']);
    expect(filtrarFila(fila, '', 'Santa Parmê').map((p) => p.id)).toEqual(['c']);
  });

  test('marcas da fila com contagem, na ordem em que aparecem', () => {
    const fila = [pedido('a'), pedido('b', { marca: { nome: 'Santa Parmê', sigla: 'SP', cor: '#9f1239', canal: 'ifood', numero_no_canal: '1' } }), pedido('c')];
    expect(marcasDaFila(fila)).toEqual([
      { nome: 'Cê Saladas', sigla: 'CS', cor: '#4d7c0f', n: 2 },
      { nome: 'Santa Parmê', sigla: 'SP', cor: '#9f1239', n: 1 },
    ]);
  });
});

describe('na rua', () => {
  const rota = (extra: Partial<RotaDaCasa>): RotaDaCasa => ({
    id: 'r', numero: 1, dia: '2026-12-09', status: 'em_andamento',
    entregador: { id: 'f', nome: 'Felipe', telefone: '' }, polyline: '', distancia_m: null, duracao_s: null,
    aproximado: false, aviso_erro: '', texto: '', enviada_em: null, iniciada_em: null, concluida_em: null,
    posicao: null, sem_sinal: false, estimativa_total: null,
    paradas: [
      { id: 'p1', ordem: 1, status: 'entregue', motivo: '', lat: null, lng: null, endereco: '', eta: null, resolvida_em: null, km: null, estimativa: null, pedidos: [] },
      { id: 'p2', ordem: 2, status: 'pendente', motivo: '', lat: null, lng: null, endereco: '', eta: null, resolvida_em: null, km: null, estimativa: null, pedidos: [] },
    ],
    ...extra,
  });

  test('progresso conta entregue e não entregue como resolvidas', () => {
    expect(progressoDaRota(rota({}))).toEqual({ feitas: 1, total: 2 });
  });

  test('sinal: ainda não saiu, posição recente, sem sinal, sem GPS', () => {
    const agora = new Date('2026-12-09T14:00:30Z');
    expect(sinalDaRota(rota({ status: 'enviada' }), agora)).toEqual({ texto: 'ainda não saiu', tom: 'neutro' });
    const pos = { lat: 1, lng: 1, precisao_m: 10, em: '2026-12-09T14:00:24Z', recebida_em: '2026-12-09T14:00:25Z' };
    expect(sinalDaRota(rota({ posicao: pos }), agora)).toEqual({ texto: 'posição há 6 s', tom: 'ok' });
    const velha = { ...pos, em: '2026-12-09T13:56:00Z' };
    expect(sinalDaRota(rota({ posicao: velha, sem_sinal: true }), agora)).toEqual({ texto: 'sem sinal há 4 min', tom: 'aviso' });
    expect(sinalDaRota(rota({}), agora)).toEqual({ texto: 'sem GPS — acompanhe pelo WhatsApp', tom: 'neutro' });
  });
});

// 11/12: a loja e o entregador mexem na ordem do que FALTA; o que já foi
// resolvido fica onde está (o servidor exige a lista exata das pendentes).
describe('ordem do que falta numa rota que já saiu da montagem', () => {
  const parada = (id: string, ordem: number, status: 'pendente' | 'entregue' = 'pendente') =>
    ({ id, ordem, status, motivo: '', lat: null, lng: null, endereco: '', eta: null, resolvida_em: null, km: null, estimativa: null, pedidos: [] });
  const rota = { paradas: [parada('a', 1, 'entregue'), parada('b', 2), parada('c', 3), parada('d', 4)] } as never;

  it('fazer agora põe a parada na frente das outras pendentes', () => {
    expect(pendentesComPrimeiro(rota, 'd')).toEqual(['d', 'b', 'c']);
  });

  it('subir e descer trocam com a vizinha pendente, sem passar da ponta', () => {
    expect(pendentesTrocadas(rota, 'c', -1)).toEqual(['c', 'b', 'd']);
    expect(pendentesTrocadas(rota, 'c', 1)).toEqual(['b', 'd', 'c']);
    expect(pendentesTrocadas(rota, 'b', -1)).toBeNull();
    expect(pendentesTrocadas(rota, 'd', 1)).toBeNull();
  });
});
