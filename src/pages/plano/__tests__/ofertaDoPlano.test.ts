import {
  ofertaDoPlano,
  quantoOMarketplaceLevaria,
  formatarReais,
  type PlanoComOferta,
} from '../ofertaDoPlano';

// Catálogo de 22/12 (server2 05c4b681): adesão de 500 em 10× de 50 somadas
// à mensalidade; o anual sai sem adesão.
const PRO: PlanoComOferta = {
  key: 'pro',
  name: 'Loja + WhatsApp',
  monthly_price: 249,
  annual_price: 2490,
  adesao_no_mensal: 500,
  adesao_no_anual: 0,
  economia_no_anual: 998,
  parcela_da_adesao: 50,
  parcelas_da_adesao: 10,
  primeiro_mes_com_adesao: 299,
};

describe('oferta do plano', () => {
  it('no mensal o primeiro pagamento é o mês + UMA parcela da adesão', () => {
    // Antes da diluição a tela somava a adesão inteira (249 + 500 = 749).
    // Hoje o servidor cobra 249 + 50 por 10 meses.
    const o = ofertaDoPlano(PRO, 'monthly');
    expect(o.primeiroPagamento).toBe(299);
    expect(o.explicacao).toBe('R$ 249,00 + R$ 50,00 da adesão nos 10 primeiros meses.');
    expect(o.explicacao).not.toMatch(/implantação/);
    expect(o.selo).toBe('');
  });

  it('backend antigo, sem parcela: a adesão inteira no primeiro pagamento', () => {
    const antigo: PlanoComOferta = {
      key: 'pro', name: 'Loja + WhatsApp', monthly_price: 249, adesao_no_mensal: 500,
    };
    const o = ofertaDoPlano(antigo, 'monthly');
    expect(o.primeiroPagamento).toBe(749);
    expect(o.explicacao).toBe('R$ 500,00 de adesão + R$ 249,00 do primeiro mês.');
  });

  it('no anual o número grande é por mês, não o total', () => {
    // O dono compara mensalidade com mensalidade. Mostrar R$ 2.490 ao lado de
    // R$ 249 faz o anual parecer dez vezes mais caro.
    const o = ofertaDoPlano(PRO, 'annual');
    expect(o.valorPorMes).toBeCloseTo(207.5);
    expect(o.primeiroPagamento).toBe(2490);
    expect(o.selo).toBe('Adesão inclusa');
  });

  it('não promete adesão grátis em plano que nunca cobrou adesão', () => {
    const semAdesao = { ...PRO, adesao_no_mensal: 0 };
    expect(ofertaDoPlano(semAdesao, 'annual').selo).toBe('');
  });

  it('plano sem preço anual cai no mensal sem quebrar', () => {
    const gratis: PlanoComOferta = { key: 'free', name: 'Grátis', monthly_price: 0 };
    const o = ofertaDoPlano(gratis, 'annual');
    expect(o.primeiroPagamento).toBe(0);
    expect(o.valorPorMes).toBe(0);
  });

  it('a tela NUNCA recalcula a economia — usa a do backend', () => {
    expect(ofertaDoPlano(PRO, 'annual').economia).toBe(998);
  });
});

describe('âncora do marketplace', () => {
  it('uma loja de R$ 9.000/mês entrega R$ 2.385 de comissão', () => {
    expect(quantoOMarketplaceLevaria(9000)).toBeCloseTo(2385);
  });
});

describe('formato', () => {
  it('usa vírgula decimal e ponto de milhar', () => {
    expect(formatarReais(1449)).toBe('R$ 1.449,00');
    expect(formatarReais(207.5)).toBe('R$ 207,50');
  });
});
