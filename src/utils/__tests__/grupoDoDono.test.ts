import { souDonoDe, temGrupo } from '../grupoDoDono';

const loja = (owner: number, status = 'active') => ({ owner, status } as { owner: number; status: 'active' | 'inactive' });

describe('grupo do dono', () => {
  it('é dono quando a loja é dele (id em texto ou número)', () => {
    expect(souDonoDe(loja(7), '7')).toBe(true);
    expect(souDonoDe(loja(7), 7)).toBe(true);
    expect(souDonoDe(loja(7), '8')).toBe(false);
    expect(souDonoDe(null, '7')).toBe(false);
    expect(souDonoDe(loja(7), null)).toBe(false);
  });

  it('tem grupo com 2 ou mais lojas ATIVAS dele — loja da equipe e loja desativada não contam', () => {
    expect(temGrupo([loja(7), loja(7)], '7')).toBe(true);
    expect(temGrupo([loja(7)], '7')).toBe(false);
    expect(temGrupo([loja(7), loja(9)], '7')).toBe(false);
    expect(temGrupo([loja(7), loja(7, 'inactive')], '7')).toBe(false);
  });
});
