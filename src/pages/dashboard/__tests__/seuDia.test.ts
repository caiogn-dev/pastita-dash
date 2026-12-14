import { diaDoPedido, leituraDoComparativo, linhaComTodosOsPedidos, resumoDoDia } from '../seuDia';
import { proximosSeteDias } from '../proximosSeteDias';

const AGORA = new Date('2026-12-14T10:26:00-03:00'); // segunda

const p = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  status: 'confirmed',
  created_at: '2026-12-14T09:10:00-03:00',
  customer_name: id,
  total: 10,
  ...extra,
});

describe('resumoDoDia — o "agendado" de hoje', () => {
  it('soma os pedidos de hoje, entregues inclusive, e conta quantos', () => {
    const r = resumoDoDia([
      p('agora', { total: 30 }),
      p('entregue', { status: 'delivered', total: 20 }),
      p('encomenda', { scheduled_date: '2026-12-14', scheduled_time: '17:00', created_at: '2026-12-10T08:00:00-03:00', total: '50.5' }),
    ], AGORA);
    expect(r).toEqual({ quantidade: 3, agendado: 100.5 });
  });

  it('cancelado e encomenda de amanhã ficam fora', () => {
    const r = resumoDoDia([
      p('cancelado', { status: 'cancelled', total: 99 }),
      p('amanha', { scheduled_date: '2026-12-15', total: 99 }),
    ], AGORA);
    expect(r).toEqual({ quantidade: 0, agendado: 0 });
  });

  it('pedido de ontem parado no quadro é trabalho, não é valor de hoje', () => {
    const r = resumoDoDia([p('ontem', { created_at: '2026-12-13T19:00:00-03:00', total: 70 })], AGORA);
    expect(r.agendado).toBe(0);
  });

  it('o dia é o do fuso da loja: 22h de domingo no Brasil ainda é domingo', () => {
    expect(diaDoPedido({ created_at: '2026-12-14T01:00:00Z' })).toBe('2026-12-13');
  });
});

describe('linhaComTodosOsPedidos', () => {
  it('o pedido "para agora" entra na hora em que chegou; o agendado, na janela', () => {
    const l = linhaComTodosOsPedidos([
      p('Ana Souza', { created_at: '2026-12-14T09:40:00-03:00' }),
      p('Bia', { scheduled_date: '2026-12-14', scheduled_time: '17:00-18:00', created_at: '2026-12-12T08:00:00-03:00' }),
      p('ontem', { created_at: '2026-12-13T09:00:00-03:00' }),
    ], AGORA);
    expect(l.faixas.map((f) => [f.hora, f.rotulo])).toEqual([[9, 'Ana'], [17, 'Bia']]);
  });
});

describe('leituraDoComparativo', () => {
  const cmp = (variacao_pct: number | null) => ({ variacao_pct, rotulo: 'vs ontem' });

  it('subiu/caiu com seta e tom', () => {
    expect(leituraDoComparativo(100, cmp(12))).toEqual({ texto: '▲ 12,0% vs ontem', tom: 'success' });
    expect(leituraDoComparativo(100, cmp(-8))).toEqual({ texto: '▼ 8,0% vs ontem', tom: 'danger' });
  });

  it('cala quando o percentual mentiria', () => {
    expect(leituraDoComparativo(100, undefined)).toBeNull();
    expect(leituraDoComparativo(100, cmp(null))).toBeNull();
    // 8h, nada entrou ainda: −100% não é queda, é o dia que não começou.
    expect(leituraDoComparativo(0, cmp(-100))).toBeNull();
    // Base pequena: +4.900% não diz nada.
    expect(leituraDoComparativo(100, cmp(4900))).toBeNull();
  });
});

describe('proximosSeteDias', () => {
  it('sete barras, de amanhã a +7, inclusive os dias vazios', () => {
    const dias = proximosSeteDias([
      p('a', { scheduled_date: '2026-12-15', total: 40 }),
      p('b', { scheduled_date: '2026-12-15', total: 60 }),
      p('c', { scheduled_date: '2026-12-18', total: 25 }),
    ], AGORA);
    expect(dias.map((d) => d.dia)).toEqual([
      '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21',
    ]);
    expect(dias[0]).toMatchObject({ rotulo: 'Amanhã · ter 15', semana: 'ter', numero: '15', soma: 100 });
    expect(dias[0].pedidos.map((x) => x.id)).toEqual(['a', 'b']);
    expect(dias[1].pedidos).toEqual([]);
    expect(dias[3].soma).toBe(25);
  });

  it('o oitavo dia não entra, nem às 23h (antes o corte era em UTC)', () => {
    const noite = new Date('2026-12-14T23:30:00-03:00');
    const dias = proximosSeteDias([p('oitavo', { scheduled_date: '2026-12-22' })], noite);
    expect(dias.every((d) => d.pedidos.length === 0)).toBe(true);
  });

  it('o que já começou não é agenda: fica no quadro de hoje', () => {
    const dias = proximosSeteDias([p('preparando', { status: 'preparing', scheduled_date: '2026-12-15' })], AGORA);
    expect(dias[0].pedidos).toEqual([]);
  });
});
