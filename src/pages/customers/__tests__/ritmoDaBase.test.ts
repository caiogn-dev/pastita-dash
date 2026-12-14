/**
 * Ritmo da base (redesign de Clientes, aprovado 04/12).
 *
 * As abas No ritmo · Hora de pedir · Parando · Sumidos · Nunca compraram saem
 * de UMA conta — dias sem pedir ÷ intervalo de costume — para que a aba, a
 * barra da linha e a linha de resumo nunca contem histórias diferentes. Foi
 * isso que o dono pegou no ar: "Ativos 39" no cartão e "Ativos 15" na aba,
 * dois números com o mesmo nome.
 */
import {
  COSTUME_PADRAO,
  abaDaUrl,
  acaoDoGrupo,
  fichaDaUrl,
  grupoDoCliente,
  indiceDeBusca,
  bateComBusca,
  pedidosEmAndamentoPorCliente,
  razaoDoRitmo,
  ritmoDaBase,
  rotuloDoCostume,
  ultimoPedido,
  vizinhoNaLista,
} from '../ritmoDaBase';
import { ritmoDoCliente } from '../rotulosDeCrm';

const cliente = (extra: Record<string, unknown> = {}) => ({
  id: 'c1',
  user: 10,
  user_name: 'Flávia Souza',
  user_email: 'flavia@x.com',
  email: '',
  phone: '5563999990000',
  whatsapp: '',
  documento: '',
  razao_social: '',
  nome_fantasia: '',
  dias_sem_comprar: null as number | null,
  intervalo_de_costume: null as number | null,
  pedidos_reais: 0,
  ...extra,
});

const pedido = (extra: Record<string, unknown> = {}) => ({
  id: 'o1',
  order_number: 'IVO2612140001',
  status: 'preparing',
  total: 612.5,
  created_at: '2026-12-14T10:00:00-03:00',
  customer: 10,
  customer_phone: '5563999990000',
  ...extra,
});

const AGORA = new Date('2026-12-14T15:00:00-03:00');

describe('razão do ritmo', () => {
  it('é dias sem pedir dividido pelo costume do próprio cliente', () => {
    expect(razaoDoRitmo(14, 7)).toBe(2);
    expect(razaoDoRitmo(15, 30)).toBe(0.5);
  });

  it('sem costume (1 pedido só), mede contra um mês', () => {
    expect(razaoDoRitmo(30, null)).toBe(1);
    expect(razaoDoRitmo(60, undefined)).toBe(60 / COSTUME_PADRAO);
  });

  it('quem nunca comprou não tem razão — não é "zero dias"', () => {
    expect(razaoDoRitmo(null, 7)).toBeNull();
    expect(razaoDoRitmo(undefined, null)).toBeNull();
  });
});

describe('grupo do cliente', () => {
  it('reparte pelo costume: 20 dias é normal para quem pede todo mês e alarme para quem pede toda semana', () => {
    expect(grupoDoCliente(cliente({ dias_sem_comprar: 20, intervalo_de_costume: 30 }))).toBe('no_ritmo');
    expect(grupoDoCliente(cliente({ dias_sem_comprar: 9, intervalo_de_costume: 7 }))).toBe('hora_de_pedir');
    expect(grupoDoCliente(cliente({ dias_sem_comprar: 20, intervalo_de_costume: 7 }))).toBe('parando');
    expect(grupoDoCliente(cliente({ dias_sem_comprar: 60, intervalo_de_costume: 7 }))).toBe('sumidos');
  });

  it('os cortes ficam do lado de dentro: no dia do costume ainda está no ritmo', () => {
    expect(grupoDoCliente(cliente({ dias_sem_comprar: 7, intervalo_de_costume: 7 }))).toBe('no_ritmo');
    expect(grupoDoCliente(cliente({ dias_sem_comprar: 45, intervalo_de_costume: null }))).toBe('hora_de_pedir');
    expect(grupoDoCliente(cliente({ dias_sem_comprar: 90, intervalo_de_costume: null }))).toBe('parando');
    expect(grupoDoCliente(cliente({ dias_sem_comprar: 91, intervalo_de_costume: null }))).toBe('sumidos');
  });

  it('sem pedido pago é "nunca comprou"', () => {
    expect(grupoDoCliente(cliente())).toBe('nunca_compraram');
  });

  it('com pedido em andamento NUNCA é "nunca comprou" (Flávia, R$ 612,50 em preparo)', () => {
    expect(grupoDoCliente(cliente(), true)).toBe('no_ritmo');
  });

  it('quem sumiu e está pedindo agora voltou: não recebe cupom de volta com o pedido no forno', () => {
    expect(grupoDoCliente(cliente({ dias_sem_comprar: 80, intervalo_de_costume: 7 }), true)).toBe('no_ritmo');
  });

  it('a barra da linha usa os mesmos cortes da aba', () => {
    const casos: Array<[number, number | null]> = [[5, 7], [9, 7], [20, 7], [60, 7], [20, 30], [40, null], [80, null], [200, null]];
    const rotuloDaAba = { no_ritmo: 'No ritmo', hora_de_pedir: 'Hora de pedir', parando: 'Parando', sumidos: 'Sumiu' } as const;
    for (const [dias, costume] of casos) {
      const grupo = grupoDoCliente(cliente({ dias_sem_comprar: dias, intervalo_de_costume: costume }));
      expect(ritmoDoCliente(dias, costume)?.rotulo).toBe(rotuloDaAba[grupo as keyof typeof rotuloDaAba]);
    }
  });
});

describe('pedidos em andamento por cliente', () => {
  it('casa pelo usuário do pedido, como o servidor faz', () => {
    const mapa = pedidosEmAndamentoPorCliente([cliente()], [pedido({ customer_phone: '' })]);
    expect(mapa.get('c1')?.numero).toBe('IVO2612140001');
  });

  it('sem usuário, casa pelo telefone com e sem DDI e nono dígito', () => {
    const mapa = pedidosEmAndamentoPorCliente(
      [cliente({ phone: '63 99999-0000' })],
      [pedido({ customer: null, customer_phone: '+55 (63) 9 9999-0000' })],
    );
    expect(mapa.has('c1')).toBe(true);
  });

  it('telefone que serve a dois cadastros não escolhe um no chute', () => {
    const mapa = pedidosEmAndamentoPorCliente(
      [cliente(), cliente({ id: 'c2', user: 11 })],
      [pedido({ customer: null })],
    );
    expect(mapa.size).toBe(0);
  });

  it('cancelado não conta como compra', () => {
    expect(pedidosEmAndamentoPorCliente([cliente()], [pedido({ status: 'cancelled' })]).size).toBe(0);
  });

  it('fica com o pedido mais recente', () => {
    const mapa = pedidosEmAndamentoPorCliente([cliente()], [
      pedido({ id: 'velho', created_at: '2026-12-10T10:00:00-03:00' }),
      pedido({ id: 'novo', created_at: '2026-12-14T11:00:00-03:00' }),
    ]);
    expect(mapa.get('c1')?.id).toBe('novo');
  });
});

describe('ritmo da base', () => {
  const base = [
    cliente({ id: 'a', user: 1, phone: '5563900000001', dias_sem_comprar: 2, intervalo_de_costume: 7 }),
    cliente({ id: 'b', user: 2, phone: '5563900000002', dias_sem_comprar: 9, intervalo_de_costume: 7 }),
    cliente({ id: 'c', user: 3, phone: '5563900000003', dias_sem_comprar: 20, intervalo_de_costume: 7 }),
    cliente({ id: 'd', user: 4, phone: '5563900000004', dias_sem_comprar: 120, intervalo_de_costume: null }),
    cliente({ id: 'e', user: 5, phone: '5563900000005' }),
    cliente({ id: 'f', user: 6, phone: '5563900000006' }),
  ];

  it('conta cada grupo e Todos é a soma — o resumo e as abas leem daqui', () => {
    const { contagem, grupoDe } = ritmoDaBase(base, new Map());
    expect(contagem).toEqual({ todos: 6, no_ritmo: 1, hora_de_pedir: 1, parando: 1, sumidos: 1, nunca_compraram: 2 });
    expect(grupoDe.get('e')).toBe('nunca_compraram');
  });

  it('pedido em andamento tira o cliente de "Nunca compraram"', () => {
    const emAndamento = pedidosEmAndamentoPorCliente(base, [pedido({ customer: 5, customer_phone: '' })]);
    const { contagem, grupoDe } = ritmoDaBase(base, emAndamento);
    expect(grupoDe.get('e')).toBe('no_ritmo');
    expect(contagem.nunca_compraram).toBe(1);
    expect(contagem.todos).toBe(6);
  });
});

describe('último pedido', () => {
  it('pedido em andamento manda: Flávia aparece "Hoje", com o estado do pedido', () => {
    const p = pedidosEmAndamentoPorCliente([cliente()], [pedido()]).get('c1');
    expect(ultimoPedido(cliente(), p, AGORA)).toMatchObject({ texto: 'Hoje', status: 'preparing' });
  });

  it('sem pedido em andamento, conta os dias desde a última compra', () => {
    expect(ultimoPedido(cliente({ dias_sem_comprar: 0 }), undefined, AGORA).texto).toBe('Hoje');
    expect(ultimoPedido(cliente({ dias_sem_comprar: 1 }), undefined, AGORA).texto).toBe('Ontem');
    expect(ultimoPedido(cliente({ dias_sem_comprar: 12 }), undefined, AGORA).texto).toBe('há 12 dias');
    expect(ultimoPedido(cliente({ dias_sem_comprar: 95 }), undefined, AGORA).texto).toBe('há 3 meses');
  });

  it('quem nunca pediu diz "Nunca", não "0 dias"', () => {
    expect(ultimoPedido(cliente(), undefined, AGORA)).toMatchObject({ texto: 'Nunca', quando: null });
  });

  it('compra paga mais nova que o pedido em aberto ganha', () => {
    const p = pedidosEmAndamentoPorCliente([cliente()], [pedido({ created_at: '2026-12-01T10:00:00-03:00' })]).get('c1');
    const ultimo = ultimoPedido(cliente({ dias_sem_comprar: 1 }), p, AGORA);
    expect(ultimo.texto).toBe('Ontem');
    expect(ultimo.status).toBeUndefined();
  });
});

describe('costuma pedir', () => {
  it('escreve o intervalo como gente fala', () => {
    expect(rotuloDoCostume(7, 4)).toBe('a cada 7 dias');
    expect(rotuloDoCostume(1, 9)).toBe('todo dia');
  });

  it('um pedido só ainda não tem costume', () => {
    expect(rotuloDoCostume(null, 1)).toBe('1 pedido');
    expect(rotuloDoCostume(null, 0)).toBe('—');
  });
});

describe('busca', () => {
  const c = cliente({ documento: '12345678909', razao_social: 'Buffet Ivoneth LTDA' });

  it('acha por nome sem acento, e-mail, razão social e telefone', () => {
    const i = indiceDeBusca(c);
    expect(bateComBusca(i, 'flavia')).toBe(true);
    expect(bateComBusca(i, 'FLÁVIA sou')).toBe(true);
    expect(bateComBusca(i, 'flavia@x')).toBe(true);
    expect(bateComBusca(i, 'buffet')).toBe(true);
    expect(bateComBusca(i, '99999-0000')).toBe(true);
  });

  it('acha pelos dígitos do documento com máscara', () => {
    expect(bateComBusca(indiceDeBusca(c), '123.456.789')).toBe(true);
  });

  it('busca vazia passa todo mundo; termo sem par não passa', () => {
    expect(bateComBusca(indiceDeBusca(c), '  ')).toBe(true);
    expect(bateComBusca(indiceDeBusca(c), 'marinete')).toBe(false);
  });
});

describe('endereço da tela', () => {
  it('lê a aba e ignora valor desconhecido', () => {
    expect(abaDaUrl(new URLSearchParams('aba=parando'))).toBe('parando');
    expect(abaDaUrl(new URLSearchParams('aba=vip'))).toBe('todos');
    expect(abaDaUrl(new URLSearchParams(''))).toBe('todos');
  });

  it('a ficha abre por ?abrir= e o link antigo ?cliente= continua valendo', () => {
    expect(fichaDaUrl(new URLSearchParams('abrir=c9'))).toBe('c9');
    expect(fichaDaUrl(new URLSearchParams('cliente=c7'))).toBe('c7');
    expect(fichaDaUrl(new URLSearchParams(''))).toBeNull();
  });
});

describe('ação de cada grupo', () => {
  it('parando vira cupom, no fluxo de cupom que já existe', () => {
    const a = acaoDoGrupo('parando', 4, 'ivoneth');
    expect(a.frase).toBe('4 parando de comprar');
    expect(a.rotulo).toBe('Mandar cupom');
    expect(a.destino).toBe('/stores/ivoneth/coupons?cupom=novo');
  });

  it('cada grupo tem uma ação, com singular e plural certos', () => {
    expect(acaoDoGrupo('sumidos', 1, 'l').frase).toBe('1 cliente sumido');
    expect(acaoDoGrupo('nunca_compraram', 3, 'l').frase).toBe('3 nunca compraram');
    expect(acaoDoGrupo('hora_de_pedir', 2, 'l').destino).toBe('/marketing/whatsapp/new');
    expect(acaoDoGrupo('no_ritmo', 5, 'l').destino).toBe('/stores/l/fidelidade');
  });
});

describe('vizinho na lista (J/K na ficha)', () => {
  const lista = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('anda para frente e para trás sem dar a volta', () => {
    expect(vizinhoNaLista(lista, 'b', 1)?.id).toBe('c');
    expect(vizinhoNaLista(lista, 'b', -1)?.id).toBe('a');
    expect(vizinhoNaLista(lista, 'c', 1)).toBeNull();
    expect(vizinhoNaLista(lista, 'a', -1)).toBeNull();
  });

  it('ficha de quem não está na lista visível não anda', () => {
    expect(vizinhoNaLista(lista, 'z', 1)).toBeNull();
  });
});
