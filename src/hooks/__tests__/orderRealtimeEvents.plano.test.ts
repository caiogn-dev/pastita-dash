import { ehCompraDeCarteira, textoDaCompraDeCarteira } from '../orderRealtimeEvents';

const brl = (v: number) => `R$ ${v.toFixed(2).replace('.', ',')}`;

describe('venda de plano de saladas no tempo real (28/11)', () => {
  it('não é pedido de comida: não entra no quadro nem toca o bipe', () => {
    expect(ehCompraDeCarteira({ source: 'plano' })).toBe(true);
    expect(ehCompraDeCarteira({ source: 'site' })).toBe(false);
  });

  it('o aviso diz que é plano, não saldo', () => {
    const texto = textoDaCompraDeCarteira({ source: 'plano', customer_name: 'Ana', total: '508.50' }, brl);
    expect(texto).toContain('plano de saladas');
    expect(texto).toContain('R$ 508,50');
    expect(texto).not.toContain('saldo');
  });
});
