import {
  separarAgenda,
  rotuloDoDiaDaAgenda,
  ordenarPorHorario,
  numeroCurto,
  linhaDoDia,
  janelaDoPedido,
} from '../quadroDoDia';

/**
 * Encomenda de outro dia aparecia em "Confirmado" com botão "Preparar", no
 * meio do trabalho de hoje (Ivoneth, 04/12). O quadro é do DIA; o que é de
 * amanhã em diante vive numa coluna de agenda, agrupada por dia.
 */

const AGORA = new Date('2026-12-04T10:26:00-03:00'); // sexta

const p = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  status: 'confirmed',
  created_at: '2026-12-01T09:00:00-03:00',
  customer_name: id,
  total: 10,
  ...extra,
});

describe('separarAgenda', () => {
  it('encomenda de amanhã sai do quadro e vai para a agenda', () => {
    const r = separarAgenda([p('hoje', { scheduled_date: '2026-12-04', scheduled_time: '11:00-12:00' }), p('amanha', { scheduled_date: '2026-12-05' })], AGORA);
    expect(r.doDia.map((x) => x.id)).toEqual(['hoje']);
    expect(r.agenda).toHaveLength(1);
    expect(r.agenda[0].dia).toBe('2026-12-05');
    expect(r.agenda[0].pedidos.map((x) => x.id)).toEqual(['amanha']);
  });

  it('pedido sem agendamento fica no quadro', () => {
    const r = separarAgenda([p('balcao')], AGORA);
    expect(r.doDia).toHaveLength(1);
    expect(r.agenda).toHaveLength(0);
  });

  it('agendado de ontem que ninguém fez continua no quadro (atrasado não some)', () => {
    const r = separarAgenda([p('ontem', { scheduled_date: '2026-12-03' })], AGORA);
    expect(r.doDia).toHaveLength(1);
  });

  it('encomenda de amanhã que JÁ entrou em preparo fica no quadro (a cozinha adiantou)', () => {
    const r = separarAgenda([p('adiantado', { status: 'preparing', scheduled_date: '2026-12-05' })], AGORA);
    expect(r.doDia).toHaveLength(1);
    expect(r.agenda).toHaveLength(0);
  });

  it('cancelado não vai para a agenda', () => {
    const r = separarAgenda([p('x', { status: 'cancelled', scheduled_date: '2026-12-06' })], AGORA);
    expect(r.agenda).toHaveLength(0);
  });

  it('agrupa por dia em ordem, horário dentro do dia, e soma o dia', () => {
    const r = separarAgenda([
      p('sab-tarde', { scheduled_date: '2026-12-06', scheduled_time: '15:00-16:00', total: 100 }),
      p('sex', { scheduled_date: '2026-12-05', scheduled_time: '12:00-13:00', total: 45 }),
      p('sab-manha', { scheduled_date: '2026-12-06', scheduled_time: '09:00-10:00', total: '399.5' }),
    ], AGORA);
    expect(r.agenda.map((d) => d.dia)).toEqual(['2026-12-05', '2026-12-06']);
    expect(r.agenda[1].pedidos.map((x) => x.id)).toEqual(['sab-manha', 'sab-tarde']);
    expect(r.agenda[1].soma).toBeCloseTo(499.5);
  });
});

describe('rotuloDoDiaDaAgenda', () => {
  it('amanhã leva o nome, o resto leva dia da semana e data', () => {
    expect(rotuloDoDiaDaAgenda('2026-12-05', AGORA)).toBe('Amanhã · sáb 05');
    expect(rotuloDoDiaDaAgenda('2026-12-08', AGORA)).toBe('ter 08');
  });
});

describe('ordenarPorHorario', () => {
  it('o próximo a sair vem primeiro: janela agendada pelo início, sem agendamento pela chegada', () => {
    const ordem = ordenarPorHorario([
      p('17h', { scheduled_date: '2026-12-04', scheduled_time: '17:00-18:00' }),
      p('chegou-9h', { created_at: '2026-12-04T09:00:00-03:00' }),
      p('11h', { scheduled_date: '2026-12-04', scheduled_time: '11:00:00' }),
    ]).map((x) => x.id);
    expect(ordem).toEqual(['chegou-9h', '11h', '17h']);
  });
});

describe('janelaDoPedido', () => {
  it('lê faixa e hora cheia', () => {
    expect(janelaDoPedido(p('a', { scheduled_date: '2026-12-04', scheduled_time: '11:00-12:00' }))).toBe('11:00–12:00');
    expect(janelaDoPedido(p('b', { scheduled_date: '2026-12-04', scheduled_time: '14:30:00' }))).toBe('14:30');
    expect(janelaDoPedido(p('c'))).toBe('');
  });
});

describe('numeroCurto', () => {
  it('o balcão fala os 4 últimos dígitos', () => {
    expect(numeroCurto('IVO2612033615')).toBe('3615');
    expect(numeroCurto('4410')).toBe('4410');
    expect(numeroCurto('')).toBe('');
  });
});

describe('linhaDoDia', () => {
  it('põe cada agendado de hoje na sua hora e marca agora', () => {
    const l = linhaDoDia([
      p('w', { scheduled_date: '2026-12-04', scheduled_time: '11:00-12:00', customer_name: 'Wanny T.' }),
      p('a', { scheduled_date: '2026-12-04', scheduled_time: '17:00-18:00', customer_name: 'Priscilla N.' }),
      p('b', { scheduled_date: '2026-12-04', scheduled_time: '17:00-18:00', customer_name: 'Mariana C.' }),
      p('semhora'),
      p('amanha', { scheduled_date: '2026-12-05', scheduled_time: '09:00' }),
    ], AGORA);
    expect(l.de).toBe(8);
    expect(l.ate).toBe(20);
    expect(l.faixas.map((f) => [f.hora, f.pedidos.length])).toEqual([[11, 1], [17, 2]]);
    expect(l.faixas[0].rotulo).toBe('Wanny');
    expect(l.faixas[1].rotulo).toBe('2 pedidos');
    expect(l.agoraPct).toBeCloseTo(((10 + 26 / 60) - 8) / 12 * 100, 1);
  });

  it('abre a régua para caber pedido cedo ou tarde', () => {
    const l = linhaDoDia([p('x', { scheduled_date: '2026-12-04', scheduled_time: '06:00' }), p('y', { scheduled_date: '2026-12-04', scheduled_time: '21:30' })], AGORA);
    expect(l.de).toBe(6);
    expect(l.ate).toBe(22);
  });

  it('sem agendado hoje, faixas vazias', () => {
    expect(linhaDoDia([p('x')], AGORA).faixas).toEqual([]);
  });
});
