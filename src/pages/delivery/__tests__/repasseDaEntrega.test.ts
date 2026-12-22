/**
 * O que o entregador recebe contra o que o cliente paga.
 *
 * 22/12: a Cê cobrava base R$ 7 do cliente e pagava base R$ 8 ao entregador —
 * R$ 1 de prejuízo em toda entrega, e a tela do preço não mostrava o repasse.
 */
import type { FormulaDeEntrega } from '../precoDaEntrega';
import { lerRepasse, prejuizoDoRepasse, repasseParaDistancia } from '../repasseDaEntrega';

const REPASSE = { base: 8, porKm: 1, kmIncluidos: 3 };
const formula = (o: Partial<FormulaDeEntrega> = {}): FormulaDeEntrega => ({
  taxaBase: 8, raioPlanoKm: 3, porKm: 1, raioMaximoKm: 15, ...o,
});

describe('repasseParaDistancia', () => {
  it('base até os km incluídos, depois por km', () => {
    expect(repasseParaDistancia(REPASSE, 2)).toBe(8);
    expect(repasseParaDistancia(REPASSE, 6.76)).toBe(11.76);
  });
});

describe('prejuizoDoRepasse', () => {
  it('Cê 22/12: cliente base 7 contra entregador 8 perde R$ 1 em toda entrega', () => {
    expect(prejuizoDoRepasse(formula({ taxaBase: 7 }), REPASSE))
      .toEqual({ perdaMaxima: 1, deKm: 0, ateKm: 15, sempre: true });
  });

  it('com a mesma regra não há prejuízo', () => {
    expect(prejuizoDoRepasse(formula(), REPASSE)).toBeNull();
  });

  it('Pastita: R$ 7 até 2 km perde só abaixo de 3 km', () => {
    const p = prejuizoDoRepasse(formula({ taxaBase: 7, raioPlanoKm: 2 }), REPASSE);
    expect(p).toMatchObject({ perdaMaxima: 1, deKm: 0, sempre: false });
    expect(p?.ateKm).toBeCloseTo(2.9, 5);
  });

  it('distância que a loja não atende não conta', () => {
    expect(prejuizoDoRepasse(formula({ raioMaximoKm: 5 }), { base: 8, porKm: 3, kmIncluidos: 3 }))
      .toMatchObject({ ateKm: 5 });
  });
});

describe('lerRepasse', () => {
  it('converte a resposta do servidor', () => {
    expect(lerRepasse({ base: '8.00', por_km: '1.00', km_incluidos: '3' })).toEqual(REPASSE);
  });

  it('loja sem entregador próprio não tem repasse', () => {
    expect(lerRepasse(null)).toBeNull();
    expect(lerRepasse(undefined)).toBeNull();
  });
});
