import { separarAgenda } from '../../quadroDoDia';
import { agendaDoPeriodo, atrasadosDoDia, ehPeriodoDaAgenda } from '../periodoDoQuadro';

/**
 * O filtro do topo do quadro (pedido do dono, 04/12): Atrasados · Hoje ·
 * Amanhã · 7 dias. Hoje e Atrasados são o fluxo do dia; Amanhã e 7 dias são a
 * agenda, agrupada por dia, fora das colunas de trabalho.
 */

const AGORA = new Date('2026-12-04T10:26:00-03:00'); // sexta

const p = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  status: 'confirmed',
  created_at: '2026-12-01T09:00:00-03:00',
  confirmed_at: '2026-12-04T10:20:00-03:00',
  customer_name: id,
  total: 10,
  ...extra,
});

describe('agendaDoPeriodo', () => {
  const { agenda } = separarAgenda([
    p('sab', { scheduled_date: '2026-12-05', scheduled_time: '12:00' }),
    p('qui', { scheduled_date: '2026-12-10' }),
    p('sex-que-vem', { scheduled_date: '2026-12-11' }),
    p('natal', { scheduled_date: '2026-12-24' }),
  ], AGORA);

  it('Amanhã: só o dia seguinte', () => {
    const r = agendaDoPeriodo(agenda, 'amanha', AGORA);
    expect(r.dias.map((d) => d.dia)).toEqual(['2026-12-05']);
    expect(r.depois).toEqual([]);
  });

  it('7 dias: de amanhã até daqui a uma semana; o resto vem à parte, sem sumir', () => {
    const r = agendaDoPeriodo(agenda, 'semana', AGORA);
    expect(r.dias.map((d) => d.dia)).toEqual(['2026-12-05', '2026-12-10', '2026-12-11']);
    expect(r.depois.map((d) => d.dia)).toEqual(['2026-12-24']);
  });

  it('fora da agenda não devolve nada', () => {
    expect(agendaDoPeriodo(agenda, 'hoje', AGORA)).toEqual({ dias: [], depois: [] });
  });
});

describe('atrasadosDoDia', () => {
  it('só o que passou da faixa ou do limite da etapa — e nunca o entregue', () => {
    const lista = [
      p('13h', { scheduled_date: '2026-12-04', scheduled_time: '13:00-14:00' }),
      p('9h', { scheduled_date: '2026-12-04', scheduled_time: '09:00-10:00' }),
      p('balcao-velho', { status: 'pending', created_at: '2026-12-04T09:00:00-03:00' }),
      p('entregue', { status: 'delivered', scheduled_date: '2026-12-03' }),
    ];
    expect(atrasadosDoDia(lista, AGORA).map((x) => x.id)).toEqual(['9h', 'balcao-velho']);
  });
});

describe('ehPeriodoDaAgenda', () => {
  it('Amanhã e 7 dias são agenda; Hoje e Atrasados são o fluxo do dia', () => {
    expect(ehPeriodoDaAgenda('amanha')).toBe(true);
    expect(ehPeriodoDaAgenda('semana')).toBe(true);
    expect(ehPeriodoDaAgenda('hoje')).toBe(false);
    expect(ehPeriodoDaAgenda('atrasados')).toBe(false);
  });
});
