import { prazoDoCartao, tempoCurto } from '../prazoDoCartao';

/**
 * Vermelho só quando passou da faixa (pedido do dono, 04/12): às 10h26 o
 * quadro pintava "1h 6min" de vermelho num pedido marcado para as 13h.
 */

const AGORA = new Date('2026-12-04T10:26:00-03:00');

const pedido = (extra: Record<string, unknown> = {}) => ({
  status: 'confirmed',
  created_at: '2026-12-04T09:20:00-03:00',
  confirmed_at: '2026-12-04T09:20:00-03:00',
  ...extra,
});

describe('prazoDoCartao — encomenda (com faixa)', () => {
  it('antes da faixa não é vermelho, por mais tempo que esteja no quadro', () => {
    const p = prazoDoCartao(pedido({ scheduled_date: '2026-12-04', scheduled_time: '13:00-14:00' }), AGORA);
    expect(p.urgencia).toBe('ok');
    expect(p.quanto).toBe('em 2h34');
  });

  it('fica amarelo a 45 min do começo da faixa', () => {
    const p = prazoDoCartao(pedido({ scheduled_date: '2026-12-04', scheduled_time: '11:00-12:00' }), AGORA);
    expect(p.urgencia).toBe('warning');
    expect(p.quanto).toBe('em 34 min');
  });

  it('dentro da faixa é atenção, não atraso', () => {
    const p = prazoDoCartao(pedido({ scheduled_date: '2026-12-04', scheduled_time: '10:00-11:00' }), AGORA);
    expect(p.urgencia).toBe('warning');
    expect(p.quanto).toBe('na janela agora');
  });

  it('vermelho só depois do FIM da faixa', () => {
    const p = prazoDoCartao(pedido({ scheduled_date: '2026-12-04', scheduled_time: '09:00-10:00' }), AGORA);
    expect(p.urgencia).toBe('critical');
    expect(p.quanto).toBe('atrasado 26 min');
  });

  it('encomenda já em preparo segue a faixa, não a previsão de cozinha', () => {
    // A cozinha adiantou às 9h a encomenda das 13h; a previsão de pronto
    // (9h30) passou, mas a cliente só vem às 13h — não há atraso.
    const p = prazoDoCartao(pedido({
      status: 'preparing',
      preparing_at: '2026-12-04T09:00:00-03:00',
      prep_due_at: '2026-12-04T09:30:00-03:00',
      scheduled_date: '2026-12-04',
      scheduled_time: '13:00:00',
    }), AGORA);
    expect(p.urgencia).toBe('ok');
    expect(p.quanto).toBe('em 2h34');
  });

  it('encomenda com dia e sem hora vale o dia todo: não fica vermelha de manhã', () => {
    const p = prazoDoCartao(pedido({ scheduled_date: '2026-12-04', scheduled_time: null }), AGORA);
    expect(p.urgencia).toBe('ok');
    expect(p.quanto).toBe('');
  });

  it('encomenda de ontem sem hora que ninguém fez é atraso', () => {
    const p = prazoDoCartao(pedido({ scheduled_date: '2026-12-03', scheduled_time: '' }), AGORA);
    expect(p.urgencia).toBe('critical');
  });

  it('hora ilegível também vale o dia todo, e não cai no "há 1h" do balcão', () => {
    const p = prazoDoCartao(pedido({ scheduled_date: '2026-12-04', scheduled_time: 'manhã' }), AGORA);
    expect(p.urgencia).toBe('ok');
  });
});

describe('prazoDoCartao — pedido para agora (sem faixa)', () => {
  it('em preparo com previsão: vermelho só depois da previsão', () => {
    const noPrazo = prazoDoCartao(pedido({ status: 'preparing', prep_due_at: '2026-12-04T10:50:00-03:00' }), AGORA);
    expect(noPrazo.urgencia).toBe('ok');
    expect(noPrazo.quanto).toBe('pronto às 10:50');

    const passou = prazoDoCartao(pedido({ status: 'preparing', prep_due_at: '2026-12-04T10:10:00-03:00' }), AGORA);
    expect(passou.urgencia).toBe('critical');
    expect(passou.quanto).toBe('atrasado 16 min');
  });

  it('sem previsão: conta da etapa atual (20 min atenção, 40 min atraso)', () => {
    expect(prazoDoCartao(pedido({ confirmed_at: '2026-12-04T10:16:00-03:00' }), AGORA).urgencia).toBe('ok');
    expect(prazoDoCartao(pedido({ confirmed_at: '2026-12-04T10:00:00-03:00' }), AGORA).urgencia).toBe('warning');
    const velho = prazoDoCartao(pedido({ confirmed_at: '2026-12-04T09:40:00-03:00' }), AGORA);
    expect(velho.urgencia).toBe('critical');
    expect(velho.quanto).toBe('há 46 min');
  });

  it('entregue e cancelado não têm prazo', () => {
    expect(prazoDoCartao(pedido({ status: 'delivered' }), AGORA)).toEqual({ urgencia: 'ok', quanto: '' });
    expect(prazoDoCartao(pedido({ status: 'cancelled', scheduled_date: '2026-12-01' }), AGORA)).toEqual({ urgencia: 'ok', quanto: '' });
  });
});

describe('tempoCurto', () => {
  it('minutos, horas e dias', () => {
    expect(tempoCurto(0)).toBe('agora');
    expect(tempoCurto(34)).toBe('34 min');
    expect(tempoCurto(154)).toBe('2h34');
    expect(tempoCurto(120)).toBe('2h');
    expect(tempoCurto(60 * 50)).toBe('2 dias');
  });
});
