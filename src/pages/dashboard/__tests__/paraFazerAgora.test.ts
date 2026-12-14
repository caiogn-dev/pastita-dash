import { tarefasDoInicio } from '../paraFazerAgora';
import type { StoreOrder } from '../../../services/storesApi';

/**
 * "Para fazer agora" (redesign do Início, 14/12): tarefa com contagem e o
 * lugar onde se resolve. A regra é a do quadro — mesmo próximo passo, mesmo
 * "cobrar" — para a home e o quadro nunca discordarem.
 */

const pedido = (id: string, extra: Partial<StoreOrder> = {}): StoreOrder =>
  ({
    id,
    status: 'confirmed',
    payment_status: 'paid',
    payment_method: 'credit_card',
    delivery_method: 'delivery',
    created_at: '2026-12-14T09:00:00-03:00',
    customer_name: id,
    total: 10,
    ...extra,
  }) as StoreOrder;

const entrada = (pedidos: StoreOrder[], extra: Partial<Parameters<typeof tarefasDoInicio>[0]> = {}) =>
  tarefasDoInicio({ pedidos, conversasEsperando: 0, alertasDeSaude: [], rotaDaLoja: 'loja-x', ...extra });

const porChave = (tarefas: ReturnType<typeof tarefasDoInicio>) =>
  Object.fromEntries(tarefas.map((t) => [t.chave, t]));

describe('tarefasDoInicio', () => {
  it('sem nada pendente, nenhuma tarefa — não existe "0 para confirmar"', () => {
    expect(entrada([pedido('a', { status: 'delivered' })])).toEqual([]);
  });

  it('PIX não pago conta em "PIX pendente", com o valor, e NÃO em "para confirmar"', () => {
    const t = porChave(entrada([
      pedido('a', { status: 'pending', payment_method: 'pix', payment_status: 'pending', total: 40 }),
      pedido('b', { status: 'pending', payment_method: 'pix', payment_status: 'pending', total: 44.5 }),
      pedido('c', { status: 'pending', payment_method: 'credit_card', payment_status: 'paid' }),
    ]));
    expect(t.pix.contagem).toBe(2);
    expect(t.pix.detalhe).toMatch(/R\$\s?84,50/);
    expect(t.pix.acao.destino).toBe('/stores/loja-x/orders?status=pending');
    expect(t.confirmar.contagem).toBe(1);
  });

  it('para preparar = o botão "Preparar" do quadro, e leva à coluna Confirmado', () => {
    const t = porChave(entrada([pedido('a'), pedido('b', { status: 'paid' }), pedido('c', { status: 'preparing' })]));
    expect(t.preparar.contagem).toBe(2);
    expect(t.preparar.acao.destino).toBe('/stores/loja-x/orders?status=confirmed');
  });

  it('a cobrar na entrega: pago em mãos e não recebido, com as formas', () => {
    const t = porChave(entrada([
      pedido('a', { payment_method: 'card_on_delivery', payment_status: 'pending' }),
      pedido('b', { payment_method: 'card_on_delivery', payment_status: 'pending' }),
      pedido('c', { payment_method: 'cash', payment_status: 'pending' }),
      pedido('d', { payment_method: 'cash', payment_status: 'paid' }),
    ]));
    expect(t.cobrar.contagem).toBe(3);
    expect(t.cobrar.detalhe).toBe('2 maquininha · 1 dinheiro');
    expect(t.cobrar.acao.destino).toBe('/stores/loja-x/expedicao');
  });

  it('pedido encerrado não pede nada', () => {
    expect(entrada([
      pedido('a', { status: 'cancelled', payment_method: 'pix', payment_status: 'pending' }),
      pedido('b', { status: 'delivered', payment_method: 'cash', payment_status: 'pending' }),
    ])).toEqual([]);
  });

  it('conversa esperando vira tarefa; desconhecida (null) não', () => {
    expect(porChave(entrada([], { conversasEsperando: 4 })).responder.contagem).toBe(4);
    expect(porChave(entrada([], { conversasEsperando: 4 })).responder.acao.destino).toBe('/inbox/whatsapp');
    expect(entrada([], { conversasEsperando: null })).toEqual([]);
  });

  it('o que impede a loja de vender vem depois do que o cliente está esperando', () => {
    const t = entrada([pedido('a', { status: 'pending' })], {
      alertasDeSaude: [{ key: 'produto_escondido', quantidade: 3 }],
    });
    expect(t.map((x) => x.chave)).toEqual(['confirmar', 'produto_escondido']);
  });
});
