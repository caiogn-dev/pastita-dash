import { lerNumeroBr } from '../numeroBr';

describe('lerNumeroBr', () => {
  it.each([
    ['25000', 25000],
    ['25.000', 25000],
    ['25.000,50', 25000.5],
    ['R$ 25.000', 25000],
    ['25 mil', 25000],
    ['25k', 25000],
    ['1,5 mil', 1500],
    ['  30 MIL ', 30000],
    ['1.250.000', 1250000],
  ])('%s → %s', (texto, esperado) => {
    expect(lerNumeroBr(texto)).toBe(esperado);
  });

  it('vazio é null', () => {
    expect(lerNumeroBr('')).toBeNull();
    expect(lerNumeroBr('   ')).toBeNull();
  });

  it('lixo é NaN', () => {
    expect(lerNumeroBr('abc')).toBeNaN();
    expect(lerNumeroBr('25 reais e pouco')).toBeNaN();
    expect(lerNumeroBr('1,2,3')).toBeNaN();
  });
});
