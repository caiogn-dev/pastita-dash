/**
 * Perguntas prontas do Dex e o recorde (dono, 22/12: "faz as perguntas prontas
 * do dex e o recorde"). Tudo sai dos números que o resumo do dia já traz —
 * nenhuma conta nova no servidor, nenhuma chamada de IA.
 *
 * Resposta = linhas rótulo → valor, não frase (dono, 22/12: "menos texto,
 * mais resumo estruturado e claro"). Frase só no aviso, quando não há número.
 */
import {
  PERGUNTAS_DO_DEX,
  responder,
  responderQuemSumiu,
  recordeDeOntem,
} from '../perguntasDoDex';
import type { AiDailySummary, AiForecast } from '../../../../services/ai';
import { formatCurrency } from '../../../../utils/formatters';

/** 28 dias terminando ontem (22/12/2026 → ontem = 21/12, uma segunda). */
function serie(receitas: number[], fim = '2026-12-21'): AiForecast['daily'] {
  const ultimo = new Date(`${fim}T12:00:00Z`);
  return receitas.map((revenue, i) => {
    const d = new Date(ultimo);
    d.setUTCDate(ultimo.getUTCDate() - (receitas.length - 1 - i));
    const js = d.getUTCDay(); // 0=domingo
    return {
      date: d.toISOString().slice(0, 10),
      orders: revenue > 0 ? Math.max(1, Math.round(revenue / 50)) : 0,
      revenue,
      weekday: (js + 6) % 7, // 0=segunda, como o servidor
    };
  });
}

function previsao(over: Partial<AiForecast> = {}): AiForecast {
  return {
    daily: serie(Array.from({ length: 28 }, (_, i) => 400 + (i % 7) * 50)),
    window_days: 28,
    daily_avg_revenue: 550,
    recent_avg_revenue: 600,
    trend_pct: 12.4,
    trend_reliable: true,
    days_with_sale: 28,
    month_realized: 11234.5,
    month_projection: 17890,
    days_left_in_month: 10,
    best_weekday: 'sexta',
    worst_weekday: 'segunda',
    weekday_avg: { segunda: 400, sexta: 700 },
    days_without_sale: 0,
    ...over,
  };
}

function resumo(over: Partial<AiDailySummary> = {}, stats: Partial<AiDailySummary['stats']> = {}): AiDailySummary {
  return {
    stats: {
      date: '2026-12-21', orders: 23, revenue: 1184.5, avg_ticket: 51.5,
      orders_prev_day: 20, revenue_prev_day: 1000,
      top_products: [
        { name: 'Salada Caesar', qty: 7, total: 245 },
        { name: 'Suco verde', qty: 5, total: 60 },
        { name: 'Pudim', qty: 3, total: 36 },
        { name: 'Água', qty: 2, total: 8 },
      ],
      peak_hour: 12, cancelled: 0,
      ...stats,
    },
    forecast: previsao(),
    referencia: { receita: 1057.6, janela: 'últimos 28 dias', dias: [], variacao_pct: 12 },
    summary: '', source: 'template', cached: false,
    ...over,
  };
}

// "R$" nunca fica sozinho no fim da linha: espaço inquebrável depois do símbolo.
const R = (v: number) => formatCurrency(v).replace(/^R\$\s/, 'R$\u00a0');

describe('as perguntas', () => {
  it('cinco, curtas — "quanto vendi ontem" saiu: os números de ontem já estão no cartão, logo acima', () => {
    expect(PERGUNTAS_DO_DEX.map((p) => p.id)).toEqual(['mais_saiu', 'mes', 'semana', 'crescendo', 'sumiu']);
    for (const p of PERGUNTAS_DO_DEX) {
      expect(p.rotulo.endsWith('?')).toBe(true);
      expect(p.rotulo.length).toBeLessThanOrEqual(20);
    }
  });
});

const L = (rotulo: string, valor: string, tom?: 'bom' | 'ruim') => (tom ? { rotulo, valor, tom } : { rotulo, valor });

describe('O que mais saiu?', () => {
  it('os três primeiros, com a quantidade', () => {
    expect(responder('mais_saiu', resumo()).linhas).toEqual([
      L('Salada Caesar', '7×'), L('Suco verde', '5×'), L('Pudim', '3×'),
    ]);
  });

  it('nada vendido', () => {
    expect(responder('mais_saiu', resumo({}, { top_products: [] }))).toEqual({ linhas: [], aviso: 'Nada vendido ontem.' });
  });
});

describe('Como fecha o mês?', () => {
  it('realizado até ontem e a previsão', () => {
    expect(responder('mes', resumo())).toEqual({
      linhas: [L('Dezembro até ontem', R(11234.5)), L('Previsão do mês', R(17890))],
    });
  });

  it('pouca venda: não prevê', () => {
    const r = responder('mes', resumo({ forecast: previsao({ trend_reliable: false, days_with_sale: 3, month_realized: 300 }) }));
    expect(r).toEqual({ linhas: [L('Dezembro até ontem', R(300))], aviso: 'Pouca venda para prever.' });
  });

  it('ontem foi o último dia do mês', () => {
    const f = previsao({ daily: serie(Array(28).fill(500), '2026-11-30'), days_left_in_month: 0, month_realized: 15000 });
    expect(responder('mes', resumo({ forecast: f }))).toEqual({ linhas: [L('Novembro fechou', R(15000))] });
  });

  it('mês sem venda', () => {
    expect(responder('mes', resumo({ forecast: previsao({ month_realized: 0 }) }))).toEqual({ linhas: [], aviso: 'Dezembro sem venda até agora.' });
  });

  it('sem a previsão (backend falhou nessa parte)', () => {
    expect(responder('mes', resumo({ forecast: undefined }))).toEqual({ linhas: [], aviso: 'Sem as contas do mês ainda.' });
  });
});

describe('Qual o melhor dia?', () => {
  it('melhor e mais fraco, com a média por dia', () => {
    expect(responder('semana', resumo()).linhas).toEqual([
      L('Melhor: sexta', `${R(700)}/dia`, 'bom'),
      L('Mais fraco: segunda', `${R(400)}/dia`),
    ]);
  });

  it('pouca venda: cedo demais', () => {
    const r = responder('semana', resumo({ forecast: previsao({ trend_reliable: false, days_with_sale: 5 }) }));
    expect(r).toEqual({ linhas: [], aviso: 'Cedo para dizer: 5 dias com venda em 4 semanas.' });
  });
});

describe('Estou crescendo?', () => {
  it('subindo', () => {
    expect(responder('crescendo', resumo()).linhas).toEqual([L('Últimas 2 semanas', '+12%', 'bom')]);
  });

  it('caindo', () => {
    expect(responder('crescendo', resumo({ forecast: previsao({ trend_pct: -8.6 }) })).linhas).toEqual([L('Últimas 2 semanas', '−9%', 'ruim')]);
  });

  it('parado', () => {
    expect(responder('crescendo', resumo({ forecast: previsao({ trend_pct: 1.2 }) })).linhas).toEqual([L('Últimas 2 semanas', 'Estável')]);
  });

  it('pouca venda', () => {
    const r = responder('crescendo', resumo({ forecast: previsao({ trend_reliable: false, days_with_sale: 1 }) }));
    expect(r.aviso).toBe('Cedo para dizer: 1 dia com venda em 4 semanas.');
  });
});

describe('Quem sumiu?', () => {
  it('até três nomes com os dias sem pedir, e quantos mais', () => {
    const r = responderQuemSumiu([{ nome: 'Ana', dias: 38 }, { nome: 'João', dias: 31 }], 5);
    expect(r).toEqual({ linhas: [L('Ana', '38 dias'), L('João', '31 dias')], mais: 3 });
  });

  it('um dia é "1 dia"', () => {
    expect(responderQuemSumiu([{ nome: 'Ana', dias: 1 }], 1).linhas).toEqual([L('Ana', '1 dia')]);
  });

  it('ninguém', () => {
    expect(responderQuemSumiu([], 0)).toEqual({ linhas: [], aviso: 'Ninguém sumindo agora.' });
  });
});

describe('o valor nunca quebra entre o R$ e o número', () => {
  it('espaço inquebrável depois do R$', () => {
    const valor = responder('mes', resumo()).linhas[0].valor;
    expect(valor).toMatch(/^R\$\u00a0\d/);
  });
});

describe('recorde de ontem', () => {
  it('ontem vendeu mais que qualquer outro dia das 4 semanas', () => {
    const receitas = Array.from({ length: 28 }, (_, i) => 400 + (i % 7) * 50);
    receitas[10] = 1540; // 2026-12-04, sexta
    receitas[27] = 1920;
    const r = recordeDeOntem(previsao({ daily: serie(receitas) }));
    expect(r).toEqual({ valor: 1920, anterior: 1540, diaAnterior: 'sex 04/12' });
  });

  it('sábado abreviado', () => {
    const receitas = Array(28).fill(500);
    receitas[11] = 1500; // 2026-12-05, sábado
    receitas[27] = 1800;
    expect(recordeDeOntem(previsao({ daily: serie(receitas) }))?.diaAnterior).toBe('sáb 05/12');
  });

  it('empate com o melhor não é recorde', () => {
    const receitas = Array(28).fill(500);
    receitas[5] = 900;
    receitas[27] = 900;
    expect(recordeDeOntem(previsao({ daily: serie(receitas) }))).toBeNull();
  });

  it('loja com pouca venda não comemora toda hora', () => {
    const receitas = Array(28).fill(0);
    receitas[27] = 80;
    receitas[3] = 40;
    expect(recordeDeOntem(previsao({ daily: serie(receitas), days_with_sale: 2 }))).toBeNull();
  });

  it('sem previsão, sem recorde', () => {
    expect(recordeDeOntem(undefined)).toBeNull();
  });
});
